#![cfg_attr(not(test), deny(clippy::unwrap_used, clippy::expect_used))]

pub mod agent;
pub mod board;
pub mod config;
pub mod engine;
pub mod error;
pub mod events;
pub mod llm;
pub mod memory;
pub mod metrics;
pub mod orchestrator;
pub mod prompts;
pub mod scheduler;
pub mod store;
pub mod tools;
pub mod types;

pub use config::{Config, ProviderConfig};
pub use engine::Engine;
pub use error::{Error, Result};
pub use events::EngineEvent;
pub use llm::{
    LlmChunk, LlmClient, LlmMessage, LlmRequest, LlmStream, OpenAiClient, ScriptedClient,
    ScriptedResponse, ToolDefinition,
};
pub use types::{
    MemoryItem, Message, MessageRole, RunMetrics, Schedule, SessionInfo, SessionStatus, Settings,
    Task, TaskStatus, ToolCall,
};

#[cfg(test)]
mod tests {
    use std::sync::Arc;
    use std::time::Duration;

    use serde_json::json;
    use tempfile::TempDir;
    use tokio::sync::broadcast;

    use super::*;

    async fn wait_events_until<F>(
        rx: &mut broadcast::Receiver<EngineEvent>,
        mut pred: F,
    ) -> Vec<EngineEvent>
    where
        F: FnMut(&EngineEvent) -> bool,
    {
        let mut seen = Vec::new();
        let fut = async {
            loop {
                match rx.recv().await {
                    Ok(ev) => {
                        let done = pred(&ev);
                        seen.push(ev);
                        if done {
                            break;
                        }
                    }
                    Err(broadcast::error::RecvError::Lagged(_)) => continue,
                    Err(broadcast::error::RecvError::Closed) => break,
                }
            }
        };
        tokio::time::timeout(Duration::from_secs(10), fut)
            .await
            .expect("timed out waiting for engine event");
        seen
    }

    fn test_cfg(dir: &TempDir, max_concurrent: usize) -> Config {
        Config {
            data_dir: dir.path().join("data"),
            provider: ProviderConfig::default(),
            max_concurrent,
        }
    }

    #[tokio::test]
    async fn turn_write_then_read_file() {
        let dir = TempDir::new().unwrap();
        let ws = dir.path().join("ws");
        std::fs::create_dir_all(&ws).unwrap();

        let llm = Arc::new(ScriptedClient::from_responses([
            ScriptedResponse::with_tool_calls(vec![ToolCall {
                id: "c1".into(),
                name: "write_file".into(),
                arguments: json!({"path": "notes.txt", "content": "hello jiiny"}).to_string(),
            }]),
            ScriptedResponse::with_tool_calls(vec![ToolCall {
                id: "c2".into(),
                name: "read_file".into(),
                arguments: json!({"path": "notes.txt"}).to_string(),
            }]),
            ScriptedResponse::text("Read back: hello jiiny"),
        ]));

        let engine = Engine::open_with_llm(test_cfg(&dir, 3), llm).await.unwrap();
        let mut rx = engine.subscribe();
        let session = engine
            .create_session(Some("Files".into()), ws.clone())
            .await
            .unwrap();
        engine
            .send(&session.id, "Write and read notes.txt".into())
            .await
            .unwrap();

        let events = wait_events_until(&mut rx, |ev| {
            matches!(ev, EngineEvent::TurnFinished { session_id, .. } if session_id == &session.id)
        })
        .await;

        assert!(events.iter().any(|e| matches!(
            e,
            EngineEvent::TurnFinished { session_id, status: SessionStatus::Done } if session_id == &session.id
        )));
        assert_eq!(
            std::fs::read_to_string(ws.join("notes.txt")).unwrap(),
            "hello jiiny"
        );

        let transcript = engine.transcript(&session.id).await.unwrap();
        assert!(transcript
            .iter()
            .any(|m| m.role == MessageRole::Tool && m.content == "hello jiiny"));
        assert_eq!(transcript.last().unwrap().content, "Read back: hello jiiny");
    }

    #[tokio::test]
    async fn delegate_foreground_emits_events_and_returns_answer() {
        let dir = TempDir::new().unwrap();
        let ws = dir.path().join("ws");
        std::fs::create_dir_all(&ws).unwrap();

        let llm = Arc::new(ScriptedClient::from_fn(|req| {
            let sys = &req.messages[0].content;
            if sys.contains("Assigned role: Researcher") {
                return Ok(ScriptedResponse::text("Child answer: 42"));
            }
            let has_tool_result = req.messages.iter().any(|m| m.role == MessageRole::Tool);
            if !has_tool_result {
                Ok(ScriptedResponse::with_tool_calls(vec![ToolCall {
                    id: "d1".into(),
                    name: "delegate".into(),
                    arguments: json!({
                        "role": "Researcher",
                        "task": "compute answer",
                        "background": false
                    })
                    .to_string(),
                }]))
            } else {
                let child_out = req
                    .messages
                    .iter()
                    .rev()
                    .find(|m| m.role == MessageRole::Tool)
                    .map(|m| m.content.clone())
                    .unwrap_or_default();
                Ok(ScriptedResponse::text(format!(
                    "Parent received: {child_out}"
                )))
            }
        }));

        let engine = Engine::open_with_llm(test_cfg(&dir, 3), llm).await.unwrap();
        let mut rx = engine.subscribe();
        let parent = engine
            .create_session(Some("Parent".into()), ws)
            .await
            .unwrap();
        engine
            .send(&parent.id, "Delegate task".into())
            .await
            .unwrap();

        let events = wait_events_until(&mut rx, |ev| {
            matches!(ev, EngineEvent::TurnFinished { session_id, .. } if session_id == &parent.id)
        })
        .await;

        assert!(events.iter().any(|e| matches!(
            e,
            EngineEvent::SubagentSpawned { parent_id, role, .. }
                if parent_id == &parent.id && role == "Researcher"
        )));
        assert!(events.iter().any(|e| matches!(
            e,
            EngineEvent::SubagentFinished { parent_id, ok: true, summary, .. }
                if parent_id == &parent.id && summary == "Child answer: 42"
        )));

        let children = engine.subagents(&parent.id).await.unwrap();
        assert_eq!(children.len(), 1);
        assert_eq!(children[0].status, SessionStatus::Done);
        let transcript = engine.transcript(&parent.id).await.unwrap();
        assert_eq!(
            transcript.last().unwrap().content,
            "Parent received: Child answer: 42"
        );
    }

    #[tokio::test]
    async fn two_sessions_claiming_same_path_triggers_conflict() {
        let dir = TempDir::new().unwrap();
        let ws = dir.path().join("ws");
        std::fs::create_dir_all(&ws).unwrap();

        let llm = Arc::new(ScriptedClient::from_fn(|req| {
            let user_msg = req
                .messages
                .iter()
                .find(|m| m.role == MessageRole::User)
                .map(|m| m.content.as_str())
                .unwrap_or("");
            let has_tool = req.messages.iter().any(|m| m.role == MessageRole::Tool);
            if !has_tool {
                Ok(ScriptedResponse::with_tool_calls(vec![ToolCall {
                    id: format!("claim-{user_msg}"),
                    name: "claim_paths".into(),
                    arguments: json!({"paths": ["shared.txt"]}).to_string(),
                }]))
            } else if user_msg == "session-a" {
                Ok(ScriptedResponse::text("A done").with_delay(250))
            } else {
                Ok(ScriptedResponse::text("B done"))
            }
        }));

        let engine = Engine::open_with_llm(test_cfg(&dir, 3), llm).await.unwrap();
        let mut rx = engine.subscribe();
        let sa = engine
            .create_session(Some("A".into()), ws.clone())
            .await
            .unwrap();
        let sb = engine.create_session(Some("B".into()), ws).await.unwrap();

        engine.send(&sa.id, "session-a".into()).await.unwrap();
        wait_events_until(
            &mut rx,
            |ev| matches!(ev, EngineEvent::PathsClaimed { session_id, .. } if session_id == &sa.id),
        )
        .await;

        engine.send(&sb.id, "session-b".into()).await.unwrap();
        let events = wait_events_until(
            &mut rx,
            |ev| matches!(ev, EngineEvent::TurnFinished { session_id, .. } if session_id == &sb.id),
        )
        .await;

        assert!(events.iter().any(|e| matches!(
            e,
            EngineEvent::PathConflict { session_id, held_by, .. }
                if session_id == &sb.id && held_by == &sa.id
        )));
        assert!(events.iter().any(|e| matches!(
            e,
            EngineEvent::ToolResult { session_id, ok: false, .. } if session_id == &sb.id
        )));
    }

    #[tokio::test]
    async fn max_concurrent_one_serializes_background_children() {
        let dir = TempDir::new().unwrap();
        let ws = dir.path().join("ws");
        std::fs::create_dir_all(&ws).unwrap();

        let llm = Arc::new(ScriptedClient::from_fn(|req| {
            let sys = &req.messages[0].content;
            if sys.contains("Assigned role: Worker") {
                return Ok(ScriptedResponse::text("worker ok").with_delay(90));
            }
            let tool_count = req
                .messages
                .iter()
                .filter(|m| m.role == MessageRole::Tool)
                .count();
            match tool_count {
                0 => Ok(ScriptedResponse::with_tool_calls(vec![
                    ToolCall {
                        id: "bg1".into(),
                        name: "delegate".into(),
                        arguments: json!({"role": "Worker", "task": "job 1", "background": true})
                            .to_string(),
                    },
                    ToolCall {
                        id: "bg2".into(),
                        name: "delegate".into(),
                        arguments: json!({"role": "Worker", "task": "job 2", "background": true})
                            .to_string(),
                    },
                ])),
                2 => Ok(ScriptedResponse::with_tool_calls(vec![ToolCall {
                    id: "wait".into(),
                    name: "subagent_wait".into(),
                    arguments: "{}".into(),
                }])),
                _ => Ok(ScriptedResponse::text("all workers finished")),
            }
        }));

        let engine = Engine::open_with_llm(test_cfg(&dir, 1), llm).await.unwrap();
        let mut rx = engine.subscribe();
        let parent = engine
            .create_session(Some("Boss".into()), ws)
            .await
            .unwrap();
        engine
            .send(&parent.id, "run two workers".into())
            .await
            .unwrap();

        let events = wait_events_until(&mut rx, |ev| {
            matches!(ev, EngineEvent::TurnFinished { session_id, .. } if session_id == &parent.id)
        })
        .await;

        let mut active_children = 0usize;
        let mut max_active_children = 0usize;
        let mut finished_children = 0usize;
        for ev in &events {
            match ev {
                EngineEvent::TurnStarted { session_id } if session_id != &parent.id => {
                    active_children += 1;
                    max_active_children = max_active_children.max(active_children);
                }
                EngineEvent::TurnFinished { session_id, status } if session_id != &parent.id => {
                    active_children = active_children.saturating_sub(1);
                    if *status == SessionStatus::Done {
                        finished_children += 1;
                    }
                }
                _ => {}
            }
        }
        assert_eq!(finished_children, 2);
        assert_eq!(max_active_children, 1);
    }
}
