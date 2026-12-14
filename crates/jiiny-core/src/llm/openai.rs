use std::collections::BTreeMap;
use std::time::Duration;

use async_trait::async_trait;
use futures::{stream, StreamExt};
use reqwest::{Client, StatusCode};
use serde_json::{json, Value};

use crate::error::{Error, Result};
use crate::llm::{LlmChunk, LlmClient, LlmMessage, LlmRequest, LlmStream, ToolDefinition};
use crate::types::{MessageRole, ToolCall};

const MAX_RETRIES: u32 = 3;

#[derive(Clone)]
pub struct OpenAiClient {
    http: Client,
}

impl OpenAiClient {
    pub fn new() -> Result<Self> {
        let http = Client::builder()
            .connect_timeout(Duration::from_secs(30))
            .timeout(Duration::from_secs(300))
            .build()?;
        Ok(Self { http })
    }
}

#[derive(Default)]
struct PartialToolCall {
    id: String,
    name: String,
    arguments: String,
}

fn format_messages(messages: &[LlmMessage]) -> Vec<Value> {
    messages
        .iter()
        .map(|m| {
            let mut obj = json!({
                "role": m.role.as_str(),
                "content": m.content,
            });
            if m.role == MessageRole::Assistant {
                if let Some(tcs) = &m.tool_calls {
                    if !tcs.is_empty() {
                        let arr: Vec<Value> = tcs
                            .iter()
                            .map(|tc| {
                                json!({
                                    "id": tc.id,
                                    "type": "function",
                                    "function": {
                                        "name": tc.name,
                                        "arguments": tc.arguments,
                                    }
                                })
                            })
                            .collect();
                        obj["tool_calls"] = Value::Array(arr);
                        if m.content.is_empty() {
                            obj["content"] = Value::Null;
                        }
                    }
                }
            }
            if m.role == MessageRole::Tool {
                if let Some(id) = &m.tool_call_id {
                    obj["tool_call_id"] = Value::String(id.clone());
                }
            }
            obj
        })
        .collect()
}

fn format_tools(tools: &[ToolDefinition]) -> Vec<Value> {
    tools
        .iter()
        .map(|t| {
            json!({
                "type": "function",
                "function": {
                    "name": t.name,
                    "description": t.description,
                    "parameters": t.parameters,
                }
            })
        })
        .collect()
}

fn build_body(req: &LlmRequest) -> Value {
    let mut body = json!({
        "model": req.model,
        "messages": format_messages(&req.messages),
        "stream": true,
        "stream_options": { "include_usage": true },
    });
    if !req.tools.is_empty() {
        body["tools"] = Value::Array(format_tools(&req.tools));
    }
    body
}

fn parse_retry_after(resp: &reqwest::Response) -> Option<Duration> {
    let raw = resp.headers().get("retry-after")?.to_str().ok()?;
    let secs: u64 = raw.trim().parse().ok()?;
    Some(Duration::from_secs(secs.min(60)))
}

fn is_retryable(status: StatusCode) -> bool {
    status == StatusCode::TOO_MANY_REQUESTS || status.is_server_error()
}

fn process_sse_data(
    data: &str,
    partials: &mut BTreeMap<usize, PartialToolCall>,
    out: &mut Vec<Result<LlmChunk>>,
) {
    let parsed: Value = match serde_json::from_str(data) {
        Ok(v) => v,
        Err(e) => {
            tracing::warn!("ignoring malformed SSE chunk: {e}");
            return;
        }
    };

    if let Some(usage) = parsed.get("usage").and_then(Value::as_object) {
        let prompt = usage
            .get("prompt_tokens")
            .and_then(Value::as_u64)
            .unwrap_or(0);
        let completion = usage
            .get("completion_tokens")
            .and_then(Value::as_u64)
            .unwrap_or(0);
        if prompt > 0 || completion > 0 {
            out.push(Ok(LlmChunk::Usage {
                prompt_tokens: prompt,
                completion_tokens: completion,
            }));
        }
    }

    let Some(delta) = parsed
        .pointer("/choices/0/delta")
        .and_then(Value::as_object)
    else {
        return;
    };

    if let Some(text) = delta.get("content").and_then(Value::as_str) {
        if !text.is_empty() {
            out.push(Ok(LlmChunk::TextDelta(text.to_string())));
        }
    }

    if let Some(tcs) = delta.get("tool_calls").and_then(Value::as_array) {
        for tc in tcs {
            let idx = tc
                .get("index")
                .and_then(Value::as_u64)
                .and_then(|n| usize::try_from(n).ok())
                .unwrap_or(0);
            let entry = partials.entry(idx).or_default();
            if let Some(id) = tc.get("id").and_then(Value::as_str) {
                entry.id.push_str(id);
            }
            if let Some(func) = tc.get("function").and_then(Value::as_object) {
                if let Some(name) = func.get("name").and_then(Value::as_str) {
                    entry.name.push_str(name);
                }
                if let Some(args) = func.get("arguments").and_then(Value::as_str) {
                    entry.arguments.push_str(args);
                }
            }
        }
    }
}

fn drain_tool_calls(
    partials: &mut BTreeMap<usize, PartialToolCall>,
    out: &mut Vec<Result<LlmChunk>>,
) {
    let items = std::mem::take(partials);
    for (idx, tc) in items {
        let id = if tc.id.is_empty() {
            format!("call_{idx}")
        } else {
            tc.id
        };
        if !tc.name.is_empty() {
            out.push(Ok(LlmChunk::ToolCall(ToolCall {
                id,
                name: tc.name,
                arguments: if tc.arguments.is_empty() {
                    "{}".to_string()
                } else {
                    tc.arguments
                },
            })));
        }
    }
}

#[async_trait]
impl LlmClient for OpenAiClient {
    async fn stream_chat(&self, req: LlmRequest) -> Result<LlmStream> {
        let url = format!("{}/chat/completions", req.base_url.trim_end_matches('/'));
        let body = build_body(&req);
        let mut attempt = 0u32;

        let response = loop {
            let mut builder = self.http.post(&url).json(&body);
            if let Some(key) = req.api_key.as_deref().filter(|k| !k.is_empty()) {
                builder = builder.bearer_auth(key);
            }
            match builder.send().await {
                Ok(resp) if resp.status().is_success() => break resp,
                Ok(resp) if is_retryable(resp.status()) && attempt < MAX_RETRIES => {
                    let wait = parse_retry_after(&resp)
                        .unwrap_or_else(|| Duration::from_millis(500 * 2u64.pow(attempt)));
                    attempt += 1;
                    tokio::time::sleep(wait).await;
                }
                Ok(resp) => {
                    let status = resp.status();
                    let text = resp.text().await.unwrap_or_default();
                    return Err(Error::Llm(format!("HTTP {status}: {text}")));
                }
                Err(err) if attempt < MAX_RETRIES => {
                    let wait = Duration::from_millis(500 * 2u64.pow(attempt));
                    tracing::warn!("transient llm request error (retrying): {err}");
                    attempt += 1;
                    tokio::time::sleep(wait).await;
                }
                Err(err) => return Err(Error::Http(err)),
            }
        };

        let state = (
            response.bytes_stream(),
            String::new(),
            BTreeMap::<usize, PartialToolCall>::new(),
            false,
        );

        let chunk_stream = stream::unfold(
            state,
            |(mut bytes, mut buf, mut partials, done)| async move {
                if done {
                    return None;
                }
                loop {
                    match bytes.next().await {
                        Some(Ok(b)) => {
                            buf.push_str(&String::from_utf8_lossy(&b));
                            let mut out = Vec::new();
                            while let Some(pos) = buf.find('\n') {
                                let line = buf[..pos].trim_end_matches('\r').to_string();
                                buf.drain(..=pos);
                                if let Some(data) = line.strip_prefix("data:") {
                                    let trimmed = data.trim();
                                    if trimmed == "[DONE]" {
                                        drain_tool_calls(&mut partials, &mut out);
                                        return Some((
                                            stream::iter(out),
                                            (bytes, buf, partials, true),
                                        ));
                                    }
                                    if !trimmed.is_empty() {
                                        process_sse_data(trimmed, &mut partials, &mut out);
                                    }
                                }
                            }
                            if !out.is_empty() {
                                return Some((stream::iter(out), (bytes, buf, partials, false)));
                            }
                        }
                        Some(Err(e)) => {
                            let out = vec![Err(Error::Http(e))];
                            return Some((stream::iter(out), (bytes, buf, partials, true)));
                        }
                        None => {
                            let mut out = Vec::new();
                            if let Some(data) = buf.trim().strip_prefix("data:") {
                                let trimmed = data.trim();
                                if !trimmed.is_empty() && trimmed != "[DONE]" {
                                    process_sse_data(trimmed, &mut partials, &mut out);
                                }
                            }
                            drain_tool_calls(&mut partials, &mut out);
                            if out.is_empty() {
                                return None;
                            }
                            return Some((stream::iter(out), (bytes, buf, partials, true)));
                        }
                    }
                }
            },
        )
        .flatten();

        Ok(Box::pin(chunk_stream))
    }
}
