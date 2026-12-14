use std::future::Future;
use std::path::PathBuf;
use std::pin::Pin;
use std::sync::Arc;
use std::time::Instant;

use chrono::Utc;
use futures::StreamExt;
use tokio::sync::{oneshot, watch};
use uuid::Uuid;

use crate::engine::Engine;
use crate::error::{Error, Result};
use crate::events::EngineEvent;
use crate::llm::{LlmChunk, LlmMessage, LlmRequest};
use crate::tools::{execute_tool, tool_definitions, ToolContext};
use crate::types::{Message, MessageRole, SessionStatus, ToolCall};

const MAX_ITERATIONS: usize = 50;

#[derive(Debug, Clone)]
pub struct TurnOutcome {
    pub status: SessionStatus,
    pub final_text: String,
    pub error: Option<String>,
}

pub fn spawn_turn(
    engine: Arc<Engine>,
    session_id: String,
    system_prompt: String,
    on_done: Option<oneshot::Sender<TurnOutcome>>,
) -> Result<()> {
    let cancel_rx = engine.register_turn(&session_id)?;
    tokio::spawn(async move {
        let outcome = run_turn(engine, session_id, system_prompt, cancel_rx).await;
        if let Some(tx) = on_done {
            let _ = tx.send(outcome);
        }
    });
    Ok(())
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

pub fn run_turn_boxed(
    engine: Arc<Engine>,
    session_id: String,
    system_prompt: String,
    cancel_rx: watch::Receiver<bool>,
) -> Pin<Box<dyn Future<Output = TurnOutcome> + Send>> {
    Box::pin(run_turn(engine, session_id, system_prompt, cancel_rx))
}

pub async fn run_turn(
    engine: Arc<Engine>,
    session_id: String,
    system_prompt: String,
    mut cancel_rx: watch::Receiver<bool>,
) -> TurnOutcome {
    let started = Instant::now();
    let _ = engine
        .store
        .update_session_status(session_id.clone(), SessionStatus::Running)
        .await;
    engine.emit(EngineEvent::TurnStarted {
        session_id: session_id.clone(),
    });

    let mut prompt_tokens = 0u64;
    let mut completion_tokens = 0u64;
    let mut tool_calls_total = 0u64;

    let loop_result = run_loop(
        &engine,
        &session_id,
        &system_prompt,
        &mut cancel_rx,
        &mut prompt_tokens,
        &mut completion_tokens,
        &mut tool_calls_total,
    )
    .await;

    let outcome = match loop_result {
        Ok(final_text) => TurnOutcome {
            status: SessionStatus::Done,
            final_text,
            error: None,
        },
        Err(Error::Cancelled) => TurnOutcome {
            status: SessionStatus::Cancelled,
            final_text: String::new(),
            error: Some("cancelled".into()),
        },
        Err(err) => TurnOutcome {
            status: SessionStatus::Failed,
            final_text: String::new(),
            error: Some(err.to_string()),
        },
    };

    engine.orchestrator.release_all(&session_id);
    engine.unregister_turn(&session_id);

    let wall_ms = u64::try_from(started.elapsed().as_millis()).unwrap_or(u64::MAX);
    let ok = outcome.status == SessionStatus::Done;
    let _ = engine
        .store
        .update_session_status(session_id.clone(), outcome.status)
        .await;
    let _ = engine
        .store
        .record_turn_metrics(
            session_id.clone(),
            wall_ms,
            prompt_tokens,
            completion_tokens,
            tool_calls_total,
            ok,
        )
        .await;

    if let Some(msg) = &outcome.error {
        if outcome.status == SessionStatus::Failed {
            engine.emit(EngineEvent::Error {
                session_id: Some(session_id.clone()),
                message: msg.clone(),
            });
        }
    }

    engine.emit(EngineEvent::TurnFinished {
        session_id,
        status: outcome.status,
    });

    outcome
}

async fn run_loop(
    engine: &Arc<Engine>,
    session_id: &str,
    system_prompt: &str,
    cancel_rx: &mut watch::Receiver<bool>,
    prompt_tokens: &mut u64,
    completion_tokens: &mut u64,
    tool_calls_total: &mut u64,
) -> Result<String> {
    let session = engine.store.get_session(session_id.to_string()).await?;
    let workspace = PathBuf::from(&session.workspace);

    for _ in 0..MAX_ITERATIONS {
        if *cancel_rx.borrow() {
            return Err(Error::Cancelled);
        }

        let settings = engine.store.get_settings_raw().await?;
        let allow_delegate = session.parent_id.is_none() || settings.nested_subagents;
        let history = engine.store.list_messages(session_id.to_string()).await?;

        let mut messages = Vec::with_capacity(history.len() + 1);
        messages.push(LlmMessage {
            role: MessageRole::System,
            content: system_prompt.to_string(),
            tool_calls: None,
            tool_call_id: None,
        });
        for m in &history {
            messages.push(LlmMessage::from(m));
        }

        let req = LlmRequest {
            base_url: settings.base_url,
            api_key: settings.api_key,
            model: settings.model,
            messages,
            tools: tool_definitions(allow_delegate),
        };

        let mut stream = tokio::select! {
            res = engine.llm.stream_chat(req) => res?,
            _ = wait_cancelled(cancel_rx) => return Err(Error::Cancelled),
        };

        let mut assistant_text = String::new();
        let mut assistant_calls: Vec<ToolCall> = Vec::new();

        loop {
            let next_item = tokio::select! {
                item = stream.next() => item,
                _ = wait_cancelled(cancel_rx) => return Err(Error::Cancelled),
            };
            let Some(chunk_res) = next_item else {
                break;
            };
            match chunk_res? {
                LlmChunk::TextDelta(delta) => {
                    assistant_text.push_str(&delta);
                    engine.emit(EngineEvent::TextDelta {
                        session_id: session_id.to_string(),
                        text: delta,
                    });
                }
                LlmChunk::ToolCall(tc) => {
                    assistant_calls.push(tc);
                }
                LlmChunk::Usage {
                    prompt_tokens: p,
                    completion_tokens: c,
                } => {
                    *prompt_tokens = prompt_tokens.saturating_add(p);
                    *completion_tokens = completion_tokens.saturating_add(c);
                }
            }
        }

        let stored_calls = if assistant_calls.is_empty() {
            None
        } else {
            Some(assistant_calls.clone())
        };
        engine
            .store
            .insert_message(Message {
                id: Uuid::new_v4().to_string(),
                session_id: session_id.to_string(),
                role: MessageRole::Assistant,
                content: assistant_text.clone(),
                tool_calls: stored_calls,
                tool_call_id: None,
                created_at: Utc::now().to_rfc3339(),
            })
            .await?;

        if assistant_calls.is_empty() {
            return Ok(assistant_text);
        }

        let tool_ctx = ToolContext {
            engine: Arc::clone(engine),
            session_id: session_id.to_string(),
            workspace: workspace.clone(),
            allow_delegate,
        };

        for tc in assistant_calls {
            if *cancel_rx.borrow() {
                return Err(Error::Cancelled);
            }
            *tool_calls_total = tool_calls_total.saturating_add(1);
            engine.emit(EngineEvent::ToolCall {
                session_id: session_id.to_string(),
                call_id: tc.id.clone(),
                name: tc.name.clone(),
                arguments: tc.arguments.clone(),
            });

            let exec_res = tokio::select! {
                res = execute_tool(&tool_ctx, &tc.name, &tc.arguments) => res,
                _ = wait_cancelled(cancel_rx) => return Err(Error::Cancelled),
            };

            let (ok, output) = match exec_res {
                Ok(out) => (true, out),
                Err(err) => (false, format!("error: {err}")),
            };

            engine.emit(EngineEvent::ToolResult {
                session_id: session_id.to_string(),
                call_id: tc.id.clone(),
                ok,
                output: output.clone(),
            });

            engine
                .store
                .insert_message(Message {
                    id: Uuid::new_v4().to_string(),
                    session_id: session_id.to_string(),
                    role: MessageRole::Tool,
                    content: output,
                    tool_calls: None,
                    tool_call_id: Some(tc.id),
                    created_at: Utc::now().to_rfc3339(),
                })
                .await?;
        }
    }

    Err(Error::Llm(format!(
        "agent exceeded maximum of {MAX_ITERATIONS} iterations"
    )))
}
