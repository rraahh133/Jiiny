use std::collections::VecDeque;
use std::sync::{Arc, Mutex};
use std::time::Duration;

use async_trait::async_trait;
use futures::stream;

use crate::error::{Error, Result};
use crate::llm::{LlmChunk, LlmClient, LlmRequest, LlmStream};
use crate::types::ToolCall;

#[derive(Debug, Clone, Default)]
pub struct ScriptedResponse {
    pub text_deltas: Vec<String>,
    pub tool_calls: Vec<ToolCall>,
    pub prompt_tokens: u64,
    pub completion_tokens: u64,
    pub delay_ms: u64,
    pub error: Option<String>,
}

impl ScriptedResponse {
    pub fn text(content: impl Into<String>) -> Self {
        Self {
            text_deltas: vec![content.into()],
            prompt_tokens: 10,
            completion_tokens: 5,
            ..Self::default()
        }
    }

    pub fn with_tool_calls(calls: Vec<ToolCall>) -> Self {
        Self {
            tool_calls: calls,
            prompt_tokens: 15,
            completion_tokens: 10,
            ..Self::default()
        }
    }

    pub fn with_delay(mut self, delay_ms: u64) -> Self {
        self.delay_ms = delay_ms;
        self
    }

    pub fn with_tokens(mut self, prompt: u64, completion: u64) -> Self {
        self.prompt_tokens = prompt;
        self.completion_tokens = completion;
        self
    }
}

type HandlerFn = dyn Fn(&LlmRequest) -> Result<ScriptedResponse> + Send + Sync;

enum ScriptMode {
    Queue(Mutex<VecDeque<ScriptedResponse>>),
    Dynamic(Arc<HandlerFn>),
}

pub struct ScriptedClient {
    mode: ScriptMode,
}

impl ScriptedClient {
    pub fn from_responses(responses: impl IntoIterator<Item = ScriptedResponse>) -> Self {
        Self {
            mode: ScriptMode::Queue(Mutex::new(responses.into_iter().collect())),
        }
    }

    pub fn from_fn<F>(handler: F) -> Self
    where
        F: Fn(&LlmRequest) -> Result<ScriptedResponse> + Send + Sync + 'static,
    {
        Self {
            mode: ScriptMode::Dynamic(Arc::new(handler)),
        }
    }
}

#[async_trait]
impl LlmClient for ScriptedClient {
    async fn stream_chat(&self, req: LlmRequest) -> Result<LlmStream> {
        let resp = match &self.mode {
            ScriptMode::Queue(q) => {
                let mut guard = q
                    .lock()
                    .map_err(|_| Error::Internal("scripted queue poisoned".into()))?;
                guard
                    .pop_front()
                    .ok_or_else(|| Error::Llm("scripted client has no more responses".into()))?
            }
            ScriptMode::Dynamic(f) => f(&req)?,
        };

        if resp.delay_ms > 0 {
            tokio::time::sleep(Duration::from_millis(resp.delay_ms)).await;
        }

        if let Some(err) = resp.error {
            return Err(Error::Llm(err));
        }

        let mut chunks: Vec<Result<LlmChunk>> = Vec::new();
        for delta in resp.text_deltas {
            chunks.push(Ok(LlmChunk::TextDelta(delta)));
        }
        for tc in resp.tool_calls {
            chunks.push(Ok(LlmChunk::ToolCall(tc)));
        }
        if resp.prompt_tokens > 0 || resp.completion_tokens > 0 {
            chunks.push(Ok(LlmChunk::Usage {
                prompt_tokens: resp.prompt_tokens,
                completion_tokens: resp.completion_tokens,
            }));
        }

        Ok(Box::pin(stream::iter(chunks)))
    }
}
