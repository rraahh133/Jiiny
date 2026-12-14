mod claims;

use std::collections::HashMap;
use std::path::Path;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use chrono::Utc;
use serde::Serialize;
use serde_json::json;
use tokio::sync::{watch, Semaphore};
use uuid::Uuid;

use crate::agent;
use crate::engine::Engine;
use crate::error::{Error, Result};
use crate::events::EngineEvent;
use crate::orchestrator::claims::PathClaims;
use crate::prompts::render_subagent_prompt;
use crate::types::{Message, MessageRole, SessionInfo, SessionStatus};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SubagentOutcome {
    pub child_id: String,
    pub ok: bool,
    pub summary: String,
}

struct ChildEntry {
    child_id: String,
    rx: watch::Receiver<Option<SubagentOutcome>>,
}

pub struct Orchestrator {
    semaphore: Mutex<(usize, Arc<Semaphore>)>,
    claims: PathClaims,
    children: Mutex<HashMap<String, Vec<ChildEntry>>>,
}

impl Orchestrator {
    pub fn new(max_concurrent: usize) -> Self {
        let cap = max_concurrent.max(1);
        Self {
            semaphore: Mutex::new((cap, Arc::new(Semaphore::new(cap)))),
            claims: PathClaims::new(),
            children: Mutex::new(HashMap::new()),
        }
    }

    pub fn update_limit(&self, max_concurrent: usize) {
        let cap = max_concurrent.max(1);
        if let Ok(mut guard) = self.semaphore.lock() {
            if guard.0 != cap {
                *guard = (cap, Arc::new(Semaphore::new(cap)));
            }
        }
    }

    fn current_semaphore(&self) -> Result<Arc<Semaphore>> {
        let guard = self
            .semaphore
            .lock()
            .map_err(|_| Error::Internal("semaphore lock poisoned".into()))?;
        Ok(Arc::clone(&guard.1))
    }

    pub async fn claim_paths(
        &self,
        engine: &Engine,
        session_id: &str,
        workspace: &Path,
        paths: Vec<String>,
    ) -> Result<Vec<String>> {
        self.claims
            .claim(engine, session_id, workspace, paths)
            .await
    }

    pub async fn check_write_access(
        &self,
        engine: &Engine,
        session_id: &str,
        workspace: &Path,
        raw_path: &str,
    ) -> Result<()> {
        self.claims
            .check_write_access(engine, session_id, workspace, raw_path)
            .await
    }

    pub fn release_paths(
        &self,
        session_id: &str,
        workspace: &Path,
        paths: Vec<String>,
    ) -> Result<()> {
        self.claims.release(session_id, workspace, paths)
    }

    pub fn release_all(&self, session_id: &str) {
        self.claims.release_all(session_id);
    }

    pub async fn delegate(
        &self,
        engine: Arc<Engine>,
        parent_id: String,
        role: String,
        task: String,
        background: bool,
    ) -> Result<String> {
        let parent = engine.store.get_session(parent_id.clone()).await?;
        let child_id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        let short_task: String = task.chars().take(48).collect();
        let child = SessionInfo {
            id: child_id.clone(),
            parent_id: Some(parent_id.clone()),
            title: format!("{role}: {short_task}"),
            role: Some(role.clone()),
            workspace: parent.workspace,
            status: SessionStatus::Idle,
            created_at: now.clone(),
        };
        engine.store.insert_session(child).await?;
        engine
            .store
            .insert_message(Message {
                id: Uuid::new_v4().to_string(),
                session_id: child_id.clone(),
                role: MessageRole::User,
                content: task.clone(),
                tool_calls: None,
                tool_call_id: None,
                created_at: now,
            })
            .await?;

        engine.emit(EngineEvent::SubagentSpawned {
            parent_id: parent_id.clone(),
            child_id: child_id.clone(),
            role: role.clone(),
            task: task.clone(),
        });

        let (tx, mut rx) = watch::channel::<Option<SubagentOutcome>>(None);
        {
            let mut map = self
                .children
                .lock()
                .map_err(|_| Error::Internal("children lock poisoned".into()))?;
            map.entry(parent_id.clone()).or_default().push(ChildEntry {
                child_id: child_id.clone(),
                rx: rx.clone(),
            });
        }

        let cancel_rx = engine.register_turn(&child_id)?;
        let sem = self.current_semaphore()?;
        let system_prompt = render_subagent_prompt(&role, &task);
        let child_engine = Arc::clone(&engine);
        let bg_parent_id = parent_id.clone();
        let bg_child_id = child_id.clone();

        tokio::spawn(async move {
            let mut cancel_watch = cancel_rx.clone();
            let permit = tokio::select! {
                res = sem.acquire_owned() => res.ok(),
                _ = wait_cancelled(&mut cancel_watch) => None,
            };

            let outcome = if let Some(_permit) = permit {
                let turn = agent::run_turn_boxed(
                    Arc::clone(&child_engine),
                    bg_child_id.clone(),
                    system_prompt,
                    cancel_rx,
                )
                .await;
                let ok = turn.status == SessionStatus::Done;
                let summary = if ok {
                    turn.final_text
                } else {
                    turn.error
                        .unwrap_or_else(|| turn.status.as_str().to_string())
                };
                SubagentOutcome {
                    child_id: bg_child_id.clone(),
                    ok,
                    summary,
                }
            } else {
                child_engine.unregister_turn(&bg_child_id);
                let _ = child_engine
                    .store
                    .update_session_status(bg_child_id.clone(), SessionStatus::Cancelled)
                    .await;
                child_engine.emit(EngineEvent::TurnFinished {
                    session_id: bg_child_id.clone(),
                    status: SessionStatus::Cancelled,
                });
                SubagentOutcome {
                    child_id: bg_child_id.clone(),
                    ok: false,
                    summary: "cancelled".into(),
                }
            };

            child_engine.emit(EngineEvent::SubagentFinished {
                parent_id: bg_parent_id,
                child_id: outcome.child_id.clone(),
                ok: outcome.ok,
                summary: outcome.summary.clone(),
            });
            let _ = tx.send(Some(outcome));
        });

        if background {
            return Ok(serde_json::to_string(&json!({ "childId": child_id }))?);
        }

        let outcome = wait_for_outcome(&mut rx).await?;
        if outcome.ok {
            Ok(outcome.summary)
        } else {
            Err(Error::Tool(format!("subagent failed: {}", outcome.summary)))
        }
    }

    pub async fn subagent_wait(
        &self,
        parent_id: &str,
        child_ids: Option<Vec<String>>,
        timeout_sec: Option<u64>,
    ) -> Result<Vec<SubagentOutcome>> {
        let receivers: Vec<watch::Receiver<Option<SubagentOutcome>>> = {
            let map = self
                .children
                .lock()
                .map_err(|_| Error::Internal("children lock poisoned".into()))?;
            match map.get(parent_id) {
                Some(entries) => entries
                    .iter()
                    .filter(|e| match &child_ids {
                        Some(filter) if !filter.is_empty() => filter.contains(&e.child_id),
                        _ => true,
                    })
                    .map(|e| e.rx.clone())
                    .collect(),
                None => Vec::new(),
            }
        };

        let timeout = Duration::from_secs(timeout_sec.unwrap_or(300).clamp(1, 3600));
        let fut = async {
            let mut results = Vec::with_capacity(receivers.len());
            for mut rx in receivers {
                results.push(wait_for_outcome(&mut rx).await?);
            }
            Ok::<_, Error>(results)
        };

        tokio::time::timeout(timeout, fut)
            .await
            .map_err(|_| Error::Tool("subagent_wait timed out".into()))?
    }
}

async fn wait_cancelled(rx: &mut watch::Receiver<bool>) {
    loop {
        if *rx.borrow() {
            return;
        }
        if rx.changed().await.is_err() {
            return;
        }
    }
}

async fn wait_for_outcome(
    rx: &mut watch::Receiver<Option<SubagentOutcome>>,
) -> Result<SubagentOutcome> {
    loop {
        if let Some(outcome) = rx.borrow().clone() {
            return Ok(outcome);
        }
        if rx.changed().await.is_err() {
            return Err(Error::Internal(
                "subagent channel closed unexpectedly".into(),
            ));
        }
    }
}
