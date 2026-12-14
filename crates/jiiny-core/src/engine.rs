use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex, OnceLock, Weak};

use chrono::Utc;
use tokio::sync::{broadcast, watch};
use uuid::Uuid;

use crate::agent;
use crate::board;
use crate::config::{Config, DEFAULT_BASE_URL, DEFAULT_MAX_CONCURRENT, DEFAULT_MODEL};
use crate::error::{Error, Result};
use crate::events::EngineEvent;
use crate::llm::{LlmClient, OpenAiClient};
use crate::memory;
use crate::metrics;
use crate::orchestrator::Orchestrator;
use crate::prompts::{render_subagent_prompt, SYSTEM_PROMPT};
use crate::scheduler;
use crate::store::Store;
use crate::types::{
    is_masked_key, MemoryItem, Message, MessageRole, RunMetrics, Schedule, SessionInfo,
    SessionStatus, Settings, Task, TaskStatus,
};

const EVENT_CHANNEL_CAPACITY: usize = 512;

pub struct Engine {
    pub(crate) store: Store,
    pub(crate) llm: Arc<dyn LlmClient>,
    pub(crate) orchestrator: Orchestrator,
    events: broadcast::Sender<EngineEvent>,
    active_turns: Mutex<HashMap<String, watch::Sender<bool>>>,
    self_weak: OnceLock<Weak<Engine>>,
    shutdown_tx: watch::Sender<bool>,
}

impl Drop for Engine {
    fn drop(&mut self) {
        let _ = self.shutdown_tx.send(true);
    }
}

fn initial_settings_from_config(cfg: &Config) -> Settings {
    let base_url = if cfg.provider.base_url.trim().is_empty() {
        DEFAULT_BASE_URL.to_string()
    } else {
        cfg.provider.base_url.clone()
    };
    let model = if cfg.provider.model.trim().is_empty() {
        DEFAULT_MODEL.to_string()
    } else {
        cfg.provider.model.clone()
    };
    let max_concurrent = if cfg.max_concurrent == 0 {
        DEFAULT_MAX_CONCURRENT
    } else {
        u32::try_from(cfg.max_concurrent).unwrap_or(DEFAULT_MAX_CONCURRENT)
    };
    Settings {
        base_url,
        api_key: cfg.provider.api_key.clone().filter(|k| !k.is_empty()),
        model,
        max_concurrent,
        nested_subagents: false,
    }
}

impl Engine {
    pub async fn open(cfg: Config) -> Result<Arc<Engine>> {
        let llm = Arc::new(OpenAiClient::new()?);
        Self::open_with_llm(cfg, llm).await
    }

    pub async fn open_with_llm(cfg: Config, llm: Arc<dyn LlmClient>) -> Result<Arc<Engine>> {
        let initial = initial_settings_from_config(&cfg);
        let db_path = cfg.data_dir.join("jiiny.db");
        let store = tokio::task::spawn_blocking(move || Store::open(&db_path, &initial))
            .await
            .map_err(|e| Error::Internal(format!("open db failed: {e}")))??;

        let current_settings = store.get_settings_raw().await?;
        let (events, _) = broadcast::channel(EVENT_CHANNEL_CAPACITY);
        let (shutdown_tx, shutdown_rx) = watch::channel(false);

        let engine = Arc::new(Self {
            store,
            llm,
            orchestrator: Orchestrator::new(current_settings.max_concurrent as usize),
            events,
            active_turns: Mutex::new(HashMap::new()),
            self_weak: OnceLock::new(),
            shutdown_tx,
        });

        let weak = Arc::downgrade(&engine);
        let _ = engine.self_weak.set(weak.clone());
        scheduler::spawn_loop(weak, shutdown_rx);
        Ok(engine)
    }

    pub fn subscribe(&self) -> broadcast::Receiver<EngineEvent> {
        self.events.subscribe()
    }

    pub(crate) fn emit(&self, event: EngineEvent) {
        let _ = self.events.send(event);
    }

    pub(crate) fn arc_self(&self) -> Result<Arc<Engine>> {
        self.self_weak
            .get()
            .and_then(Weak::upgrade)
            .ok_or_else(|| Error::Internal("engine reference unavailable".into()))
    }

    pub(crate) fn register_turn(&self, session_id: &str) -> Result<watch::Receiver<bool>> {
        let mut guard = self
            .active_turns
            .lock()
            .map_err(|_| Error::Internal("active_turns lock poisoned".into()))?;
        if guard.contains_key(session_id) {
            return Err(Error::InvalidInput(format!(
                "session {session_id} already has a running turn"
            )));
        }
        let (tx, rx) = watch::channel(false);
        guard.insert(session_id.to_string(), tx);
        Ok(rx)
    }

    pub(crate) fn unregister_turn(&self, session_id: &str) {
        if let Ok(mut guard) = self.active_turns.lock() {
            guard.remove(session_id);
        }
    }

    pub async fn settings(&self) -> Result<Settings> {
        let raw = self.store.get_settings_raw().await?;
        Ok(raw.masked())
    }

    pub async fn update_settings(&self, mut s: Settings) -> Result<()> {
        let existing = self.store.get_settings_raw().await?;
        s.api_key = match s.api_key {
            Some(ref incoming) if is_masked_key(incoming) => existing.api_key,
            Some(ref incoming) if incoming.trim().is_empty() => None,
            other => other,
        };
        if s.base_url.trim().is_empty() {
            s.base_url = DEFAULT_BASE_URL.to_string();
        }
        if s.model.trim().is_empty() {
            s.model = DEFAULT_MODEL.to_string();
        }
        if s.max_concurrent == 0 {
            s.max_concurrent = 1;
        }
        let limit = s.max_concurrent as usize;
        self.store.save_settings_raw(s).await?;
        self.orchestrator.update_limit(limit);
        Ok(())
    }

    pub async fn create_session(
        &self,
        title: Option<String>,
        workspace: PathBuf,
    ) -> Result<SessionInfo> {
        let clean_title = title
            .map(|t| t.trim().to_string())
            .filter(|t| !t.is_empty())
            .unwrap_or_else(|| "New Session".to_string());
        let info = SessionInfo {
            id: Uuid::new_v4().to_string(),
            parent_id: None,
            title: clean_title,
            role: None,
            workspace: workspace.to_string_lossy().into_owned(),
            status: SessionStatus::Idle,
            created_at: Utc::now().to_rfc3339(),
        };
        self.store.insert_session(info).await
    }

    pub async fn list_sessions(&self) -> Result<Vec<SessionInfo>> {
        self.store.list_top_level_sessions().await
    }

    pub async fn delete_session(&self, id: &str) -> Result<()> {
        let _ = self.cancel(id).await;
        self.orchestrator.release_all(id);
        self.store.delete_session(id.to_string()).await
    }

    pub async fn transcript(&self, id: &str) -> Result<Vec<Message>> {
        let _ = self.store.get_session(id.to_string()).await?;
        self.store.list_messages(id.to_string()).await
    }

    pub async fn send(&self, id: &str, text: String) -> Result<()> {
        let session = self.store.get_session(id.to_string()).await?;
        self.store
            .insert_message(Message {
                id: Uuid::new_v4().to_string(),
                session_id: id.to_string(),
                role: MessageRole::User,
                content: text.clone(),
                tool_calls: None,
                tool_call_id: None,
                created_at: Utc::now().to_rfc3339(),
            })
            .await?;

        let prompt = match &session.role {
            Some(role) => render_subagent_prompt(role, &text),
            None => SYSTEM_PROMPT.to_string(),
        };
        agent::spawn_turn(self.arc_self()?, id.to_string(), prompt, None)
    }

    pub async fn cancel(&self, id: &str) -> Result<()> {
        let descendants = self
            .store
            .list_subagent_tree(id.to_string())
            .await
            .unwrap_or_default();
        let guard = self
            .active_turns
            .lock()
            .map_err(|_| Error::Internal("active_turns lock poisoned".into()))?;
        if let Some(tx) = guard.get(id) {
            let _ = tx.send(true);
        }
        for child in descendants {
            if let Some(tx) = guard.get(&child.id) {
                let _ = tx.send(true);
            }
        }
        Ok(())
    }

    pub async fn subagents(&self, parent_id: &str) -> Result<Vec<SessionInfo>> {
        self.store.list_subagent_tree(parent_id.to_string()).await
    }

    pub async fn memory_add(&self, text: String, scope: Option<String>) -> Result<MemoryItem> {
        memory::add(&self.store, text, scope).await
    }

    pub async fn memory_search(&self, query: String, limit: usize) -> Result<Vec<MemoryItem>> {
        memory::search(&self.store, query, limit).await
    }

    pub async fn memory_delete(&self, id: &str) -> Result<()> {
        memory::delete(&self.store, id).await
    }

    pub async fn task_create(&self, title: String, description: String) -> Result<Task> {
        board::create(self, title, description).await
    }

    pub async fn task_list(&self) -> Result<Vec<Task>> {
        board::list(self).await
    }

    pub async fn task_update(&self, id: &str, status: TaskStatus) -> Result<Task> {
        board::update(self, id, status).await
    }

    pub async fn task_run(&self, id: &str, workspace: PathBuf) -> Result<SessionInfo> {
        board::run(self.arc_self()?, id, workspace).await
    }

    pub async fn schedule_create(
        &self,
        name: String,
        prompt: String,
        every_minutes: u32,
        workspace: PathBuf,
    ) -> Result<Schedule> {
        scheduler::create(&self.store, name, prompt, every_minutes, workspace).await
    }

    pub async fn schedule_list(&self) -> Result<Vec<Schedule>> {
        scheduler::list(&self.store).await
    }

    pub async fn schedule_delete(&self, id: &str) -> Result<()> {
        scheduler::delete(&self.store, id).await
    }

    pub async fn metrics(&self, session_id: &str) -> Result<RunMetrics> {
        metrics::aggregate(&self.store, session_id).await
    }
}
