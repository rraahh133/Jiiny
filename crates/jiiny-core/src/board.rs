use std::path::PathBuf;
use std::sync::Arc;

use chrono::Utc;
use tokio::sync::oneshot;
use uuid::Uuid;

use crate::agent;
use crate::engine::Engine;
use crate::error::{Error, Result};
use crate::events::EngineEvent;
use crate::prompts::SYSTEM_PROMPT;
use crate::types::{Message, MessageRole, SessionInfo, SessionStatus, Task, TaskStatus};

pub async fn create(engine: &Engine, title: String, description: String) -> Result<Task> {
    let trimmed = title.trim();
    if trimmed.is_empty() {
        return Err(Error::InvalidInput("task title must not be empty".into()));
    }
    let now = Utc::now().to_rfc3339();
    let task = Task {
        id: Uuid::new_v4().to_string(),
        title: trimmed.to_string(),
        description,
        status: TaskStatus::Todo,
        session_id: None,
        created_at: now.clone(),
        updated_at: now,
    };
    let saved = engine.store.insert_task(task).await?;
    engine.emit(EngineEvent::TaskUpdated {
        task: saved.clone(),
    });
    Ok(saved)
}

pub async fn list(engine: &Engine) -> Result<Vec<Task>> {
    engine.store.list_tasks().await
}

pub async fn update(engine: &Engine, id: &str, status: TaskStatus) -> Result<Task> {
    let now = Utc::now().to_rfc3339();
    let updated = engine
        .store
        .update_task(id.to_string(), status, None, now)
        .await?;
    engine.emit(EngineEvent::TaskUpdated {
        task: updated.clone(),
    });
    Ok(updated)
}

pub async fn run(engine: Arc<Engine>, id: &str, workspace: PathBuf) -> Result<SessionInfo> {
    let task = engine.store.get_task(id.to_string()).await?;
    let session = engine
        .create_session(Some(task.title.clone()), workspace)
        .await?;

    let now = Utc::now().to_rfc3339();
    let doing = engine
        .store
        .update_task(
            task.id.clone(),
            TaskStatus::Doing,
            Some(Some(session.id.clone())),
            now.clone(),
        )
        .await?;
    engine.emit(EngineEvent::TaskUpdated { task: doing });

    let prompt = if task.description.trim().is_empty() {
        task.title.clone()
    } else {
        format!("{}\n\n{}", task.title, task.description)
    };
    engine
        .store
        .insert_message(Message {
            id: Uuid::new_v4().to_string(),
            session_id: session.id.clone(),
            role: MessageRole::User,
            content: prompt,
            tool_calls: None,
            tool_call_id: None,
            created_at: now,
        })
        .await?;

    let (done_tx, done_rx) = oneshot::channel();
    agent::spawn_turn(
        Arc::clone(&engine),
        session.id.clone(),
        SYSTEM_PROMPT.to_string(),
        Some(done_tx),
    )?;

    let task_id = task.id;
    let watcher_engine = Arc::clone(&engine);
    tokio::spawn(async move {
        let final_status = match done_rx.await {
            Ok(outcome) if outcome.status == SessionStatus::Done => TaskStatus::Done,
            _ => TaskStatus::Failed,
        };
        let ts = Utc::now().to_rfc3339();
        if let Ok(updated) = watcher_engine
            .store
            .update_task(task_id, final_status, None, ts)
            .await
        {
            watcher_engine.emit(EngineEvent::TaskUpdated { task: updated });
        }
    });

    Ok(session)
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;
    use std::time::Duration;

    use tempfile::TempDir;

    use crate::{
        Config, Engine, EngineEvent, ProviderConfig, ScriptedClient, ScriptedResponse, TaskStatus,
    };

    #[tokio::test]
    async fn task_run_moves_task_to_done() {
        let dir = TempDir::new().unwrap();
        let ws = dir.path().join("ws");
        std::fs::create_dir_all(&ws).unwrap();

        let llm = Arc::new(ScriptedClient::from_responses([ScriptedResponse::text(
            "Task completed",
        )]));
        let cfg = Config {
            data_dir: dir.path().join("data"),
            provider: ProviderConfig::default(),
            max_concurrent: 3,
        };
        let engine = Engine::open_with_llm(cfg, llm).await.unwrap();
        let mut rx = engine.subscribe();

        let task = engine
            .task_create("Draft chapter".into(), "Write intro".into())
            .await
            .unwrap();
        assert_eq!(task.status, TaskStatus::Todo);

        let session = engine.task_run(&task.id, ws).await.unwrap();
        let mut saw_doing = false;
        let mut saw_done = false;
        tokio::time::timeout(Duration::from_secs(5), async {
            while let Ok(ev) = rx.recv().await {
                if let EngineEvent::TaskUpdated { task: t } = ev {
                    if t.id == task.id {
                        if t.status == TaskStatus::Doing {
                            saw_doing = true;
                        }
                        if t.status == TaskStatus::Done {
                            saw_done = true;
                            break;
                        }
                    }
                }
            }
        })
        .await
        .unwrap();

        assert!(saw_doing);
        assert!(saw_done);
        let list = engine.task_list().await.unwrap();
        assert_eq!(list[0].status, TaskStatus::Done);
        assert_eq!(list[0].session_id.as_deref(), Some(session.id.as_str()));
    }
}
