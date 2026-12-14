pub mod path;
pub mod schema;
pub mod workspace;

use std::path::PathBuf;
use std::sync::Arc;

use serde_json::{json, Value};

use crate::engine::Engine;
use crate::error::{Error, Result};

pub use schema::tool_definitions;

pub struct ToolContext {
    pub engine: Arc<Engine>,
    pub session_id: String,
    pub workspace: PathBuf,
    pub allow_delegate: bool,
}

fn require_str<'a>(args: &'a Value, key: &str) -> Result<&'a str> {
    args.get(key)
        .and_then(Value::as_str)
        .ok_or_else(|| Error::InvalidInput(format!("missing string argument '{key}'")))
}

fn require_str_array(args: &Value, key: &str) -> Result<Vec<String>> {
    let arr = args
        .get(key)
        .and_then(Value::as_array)
        .ok_or_else(|| Error::InvalidInput(format!("missing array argument '{key}'")))?;
    let mut out = Vec::with_capacity(arr.len());
    for item in arr {
        let s = item
            .as_str()
            .ok_or_else(|| Error::InvalidInput(format!("'{key}' elements must be strings")))?;
        out.push(s.to_string());
    }
    Ok(out)
}

pub async fn execute_tool(ctx: &ToolContext, name: &str, raw_args: &str) -> Result<String> {
    let args: Value = if raw_args.trim().is_empty() {
        json!({})
    } else {
        serde_json::from_str(raw_args)
            .map_err(|e| Error::InvalidInput(format!("invalid tool arguments JSON: {e}")))?
    };

    match name {
        "read_file" => {
            let p = require_str(&args, "path")?;
            workspace::read_file(&ctx.workspace, p).await
        }
        "write_file" => {
            let p = require_str(&args, "path")?;
            let content = require_str(&args, "content")?;
            ctx.engine
                .orchestrator
                .check_write_access(&ctx.engine, &ctx.session_id, &ctx.workspace, p)
                .await?;
            workspace::write_file(&ctx.workspace, p, content).await
        }
        "list_dir" => {
            let p = args.get("path").and_then(Value::as_str).unwrap_or(".");
            workspace::list_dir(&ctx.workspace, p).await
        }
        "search" => {
            let pattern = require_str(&args, "pattern")?;
            let p = args.get("path").and_then(Value::as_str);
            workspace::search(&ctx.workspace, pattern, p).await
        }
        "run_shell" => {
            let cmd = require_str(&args, "command")?;
            let timeout = args.get("timeoutSec").and_then(Value::as_u64);
            workspace::run_shell(&ctx.workspace, cmd, timeout).await
        }
        "fetch_url" => {
            let url = require_str(&args, "url")?;
            workspace::fetch_url(url).await
        }
        "memory_add" => {
            let text = require_str(&args, "text")?.to_string();
            let scope = args.get("scope").and_then(Value::as_str).map(String::from);
            let item = ctx.engine.memory_add(text, scope).await?;
            Ok(serde_json::to_string(&item)?)
        }
        "memory_search" => {
            let query = require_str(&args, "query")?.to_string();
            let limit = args
                .get("limit")
                .and_then(Value::as_u64)
                .and_then(|n| usize::try_from(n).ok())
                .unwrap_or(10);
            let items = ctx.engine.memory_search(query, limit).await?;
            Ok(serde_json::to_string(&items)?)
        }
        "claim_paths" => {
            let paths = require_str_array(&args, "paths")?;
            let claimed = ctx
                .engine
                .orchestrator
                .claim_paths(&ctx.engine, &ctx.session_id, &ctx.workspace, paths)
                .await?;
            Ok(serde_json::to_string(&json!({ "claimed": claimed }))?)
        }
        "release_paths" => {
            let paths = require_str_array(&args, "paths")?;
            ctx.engine
                .orchestrator
                .release_paths(&ctx.session_id, &ctx.workspace, paths)?;
            Ok(serde_json::to_string(&json!({ "released": true }))?)
        }
        "delegate" => {
            if !ctx.allow_delegate {
                return Err(Error::Tool(
                    "nested subagent delegation is disabled".into(),
                ));
            }
            let role = require_str(&args, "role")?.to_string();
            let task = require_str(&args, "task")?.to_string();
            let background = args
                .get("background")
                .and_then(Value::as_bool)
                .unwrap_or(false);
            ctx.engine
                .orchestrator
                .delegate(
                    Arc::clone(&ctx.engine),
                    ctx.session_id.clone(),
                    role,
                    task,
                    background,
                )
                .await
        }
        "subagent_wait" => {
            if !ctx.allow_delegate {
                return Err(Error::Tool(
                    "nested subagent delegation is disabled".into(),
                ));
            }
            let child_ids = args
                .get("childIds")
                .and_then(Value::as_array)
                .map(|arr| {
                    arr.iter()
                        .filter_map(Value::as_str)
                        .map(String::from)
                        .collect::<Vec<_>>()
                });
            let timeout = args.get("timeoutSec").and_then(Value::as_u64);
            let outcomes = ctx
                .engine
                .orchestrator
                .subagent_wait(&ctx.session_id, child_ids, timeout)
                .await?;
            Ok(serde_json::to_string(&outcomes)?)
        }
        other => Err(Error::Tool(format!("unknown tool '{other}'"))),
    }
}
