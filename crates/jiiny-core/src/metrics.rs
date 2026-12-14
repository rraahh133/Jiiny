use crate::error::Result;
use crate::store::Store;
use crate::types::{RunMetrics, SessionStatus};

pub async fn aggregate(store: &Store, session_id: &str) -> Result<RunMetrics> {
    let root = store.get_session(session_id.to_string()).await?;
    let descendants = store.list_subagent_tree(session_id.to_string()).await?;
    let root_raw = store.get_metrics_raw(session_id.to_string()).await?;

    let mut prompt_tokens = root_raw.prompt_tokens;
    let mut completion_tokens = root_raw.completion_tokens;
    let mut tool_calls = root_raw.tool_calls;
    let mut path_conflicts = root_raw.path_conflicts;

    for child in &descendants {
        let row = store.get_metrics_raw(child.id.clone()).await?;
        prompt_tokens = prompt_tokens.saturating_add(row.prompt_tokens);
        completion_tokens = completion_tokens.saturating_add(row.completion_tokens);
        tool_calls = tool_calls.saturating_add(row.tool_calls);
        path_conflicts = path_conflicts.saturating_add(row.path_conflicts);
    }

    Ok(RunMetrics {
        session_id: root.id,
        wall_ms: root_raw.wall_ms,
        prompt_tokens,
        completion_tokens,
        tool_calls,
        subagents: u64::try_from(descendants.len()).unwrap_or(u64::MAX),
        path_conflicts,
        ok: root.status == SessionStatus::Done || root_raw.ok,
    })
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;
    use std::time::Duration;

    use serde_json::json;
    use tempfile::TempDir;

    use crate::{
        Config, Engine, EngineEvent, MessageRole, ProviderConfig, ScriptedClient, ScriptedResponse,
        ToolCall,
    };

    #[tokio::test]
    async fn metrics_counts_tool_calls_and_subagents() {
        let dir = TempDir::new().unwrap();
        let ws = dir.path().join("ws");
        std::fs::create_dir_all(&ws).unwrap();

        let llm = Arc::new(ScriptedClient::from_fn(|req| {
            let sys = &req.messages[0].content;
            let tool_results = req
                .messages
                .iter()
                .filter(|m| m.role == MessageRole::Tool)
                .count();
            if sys.contains("Assigned role: Reader") {
                if tool_results == 0 {
                    return Ok(ScriptedResponse::with_tool_calls(vec![ToolCall {
                        id: "c-read".into(),
                        name: "read_file".into(),
                        arguments: json!({"path": "m.txt"}).to_string(),
                    }])
                    .with_tokens(20, 10));
                }
                return Ok(ScriptedResponse::text("child read ok").with_tokens(15, 5));
            }
            match tool_results {
                0 => Ok(ScriptedResponse::with_tool_calls(vec![ToolCall {
                    id: "p-write".into(),
                    name: "write_file".into(),
                    arguments: json!({"path": "m.txt", "content": "abc"}).to_string(),
                }])
                .with_tokens(30, 12)),
                1 => Ok(ScriptedResponse::with_tool_calls(vec![ToolCall {
                    id: "p-del".into(),
                    name: "delegate".into(),
                    arguments: json!({"role": "Reader", "task": "read m.txt", "background": false})
                        .to_string(),
                }])
                .with_tokens(25, 11)),
                _ => Ok(ScriptedResponse::text("all done").with_tokens(10, 4)),
            }
        }));

        let cfg = Config {
            data_dir: dir.path().join("data"),
            provider: ProviderConfig::default(),
            max_concurrent: 3,
        };
        let engine = Engine::open_with_llm(cfg, llm).await.unwrap();
        let mut rx = engine.subscribe();
        let parent = engine
            .create_session(Some("Metrics".into()), ws)
            .await
            .unwrap();
        engine
            .send(&parent.id, "run workflow".into())
            .await
            .unwrap();

        tokio::time::timeout(Duration::from_secs(5), async {
            while let Ok(ev) = rx.recv().await {
                if matches!(ev, EngineEvent::TurnFinished { ref session_id, .. } if session_id == &parent.id) {
                    break;
                }
            }
        })
        .await
        .unwrap();

        let m = engine.metrics(&parent.id).await.unwrap();
        assert_eq!(m.session_id, parent.id);
        assert_eq!(m.subagents, 1);
        assert_eq!(m.tool_calls, 3);
        assert_eq!(m.prompt_tokens, 100);
        assert_eq!(m.completion_tokens, 42);
        assert!(m.ok);
    }
}
