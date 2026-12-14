use std::path::{Component, Path, PathBuf};

use crate::error::{Error, Result};

#[derive(Debug, Clone)]
pub struct ResolvedPath {
    pub abs: PathBuf,
    pub rel: String,
    pub claim_key: String,
}

fn canonicalize_workspace(workspace: &Path) -> Result<PathBuf> {
    if workspace.exists() {
        Ok(std::fs::canonicalize(workspace)?)
    } else {
        Ok(workspace.to_path_buf())
    }
}

fn check_symlink_escape(canon_ws: &Path, target: &Path, raw: &str) -> Result<()> {
    let mut probe = target.to_path_buf();
    while !probe.exists() {
        if !probe.pop() {
            break;
        }
    }
    if probe.exists() {
        let canon_probe = std::fs::canonicalize(&probe)?;
        if !canon_probe.starts_with(canon_ws) {
            return Err(Error::PathEscape(raw.to_string()));
        }
    }
    Ok(())
}

fn make_claim_key(canon_ws: &Path, rel: &str) -> String {
    let ws_str = canon_ws.to_string_lossy().replace('\\', "/");
    let combined = if rel.is_empty() {
        ws_str
    } else {
        format!("{ws_str}/{rel}")
    };
    if cfg!(windows) {
        combined.to_lowercase()
    } else {
        combined
    }
}

pub fn resolve_workspace_path(
    workspace: &Path,
    raw: &str,
    allow_root: bool,
) -> Result<ResolvedPath> {
    let trimmed = raw.trim();
    if trimmed.is_empty() && !allow_root {
        return Err(Error::InvalidInput("path must not be empty".into()));
    }

    let canon_ws = canonicalize_workspace(workspace)?;
    let input = if trimmed.is_empty() {
        Path::new(".")
    } else {
        Path::new(trimmed)
    };

    let rel_parts: Vec<String> = if input.is_absolute() {
        let mut norm = PathBuf::new();
        for comp in input.components() {
            match comp {
                Component::Prefix(p) => norm.push(p.as_os_str()),
                Component::RootDir => norm.push(comp.as_os_str()),
                Component::CurDir => {}
                Component::ParentDir => {
                    if !norm.pop() {
                        return Err(Error::PathEscape(raw.to_string()));
                    }
                }
                Component::Normal(seg) => norm.push(seg),
            }
        }
        let compare_target = if norm.exists() {
            std::fs::canonicalize(&norm)?
        } else {
            norm
        };
        let stripped = compare_target
            .strip_prefix(&canon_ws)
            .map_err(|_| Error::PathEscape(raw.to_string()))?;
        stripped
            .components()
            .filter_map(|c| match c {
                Component::Normal(s) => Some(s.to_string_lossy().into_owned()),
                _ => None,
            })
            .collect()
    } else {
        let mut parts: Vec<String> = Vec::new();
        for comp in input.components() {
            match comp {
                Component::CurDir => {}
                Component::Normal(seg) => parts.push(seg.to_string_lossy().into_owned()),
                Component::ParentDir => {
                    if parts.pop().is_none() {
                        return Err(Error::PathEscape(raw.to_string()));
                    }
                }
                Component::RootDir | Component::Prefix(_) => {
                    return Err(Error::PathEscape(raw.to_string()));
                }
            }
        }
        parts
    };

    let mut abs = canon_ws.clone();
    for seg in &rel_parts {
        abs.push(seg);
    }

    check_symlink_escape(&canon_ws, &abs, raw)?;

    let rel = rel_parts.join("/");
    let claim_key = make_claim_key(&canon_ws, &rel);
    Ok(ResolvedPath {
        abs,
        rel,
        claim_key,
    })
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;
    use std::time::Duration;

    use serde_json::json;
    use tempfile::TempDir;

    use crate::{
        Config, Engine, EngineEvent, ProviderConfig, ScriptedClient, ScriptedResponse, ToolCall,
    };

    #[tokio::test]
    async fn path_escape_is_rejected() {
        let dir = TempDir::new().unwrap();
        let ws = dir.path().join("ws");
        std::fs::create_dir_all(&ws).unwrap();

        let llm = Arc::new(ScriptedClient::from_responses([
            ScriptedResponse::with_tool_calls(vec![ToolCall {
                id: "esc".into(),
                name: "write_file".into(),
                arguments: json!({"path": "../x", "content": "nope"}).to_string(),
            }]),
            ScriptedResponse::text("blocked"),
        ]));

        let cfg = Config {
            data_dir: dir.path().join("data"),
            provider: ProviderConfig::default(),
            max_concurrent: 3,
        };
        let engine = Engine::open_with_llm(cfg, llm).await.unwrap();
        let mut rx = engine.subscribe();
        let session = engine
            .create_session(Some("Escape".into()), ws)
            .await
            .unwrap();
        engine.send(&session.id, "try escape".into()).await.unwrap();

        let mut rejected = false;
        tokio::time::timeout(Duration::from_secs(5), async {
            while let Ok(ev) = rx.recv().await {
                match ev {
                    EngineEvent::ToolResult {
                        call_id,
                        ok: false,
                        output,
                        ..
                    } if call_id == "esc" && output.contains("escapes workspace") => {
                        rejected = true;
                    }
                    EngineEvent::TurnFinished { session_id, .. } if session_id == session.id => {
                        break
                    }
                    _ => {}
                }
            }
        })
        .await
        .unwrap();

        assert!(rejected);
        assert!(!dir.path().join("x").exists());
    }
}
