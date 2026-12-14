use std::path::Path;
use std::time::Duration;

use tokio::process::Command;

use crate::error::{Error, Result};
use crate::tools::path::resolve_workspace_path;

const MAX_SEARCH_HITS: usize = 200;
const MAX_SHELL_BYTES: usize = 16 * 1024;
const MAX_FETCH_BYTES: usize = 64 * 1024;
const DEFAULT_SHELL_TIMEOUT_SEC: u64 = 60;
const SKIP_DIRS: &[&str] = &[".git", "target", "node_modules"];

fn truncate_utf8(input: &str, max_bytes: usize) -> String {
    if input.len() <= max_bytes {
        return input.to_string();
    }
    let mut end = max_bytes;
    while end > 0 && !input.is_char_boundary(end) {
        end -= 1;
    }
    let mut out = input[..end].to_string();
    out.push_str("\n...[truncated]");
    out
}

pub async fn read_file(workspace: &Path, raw_path: &str) -> Result<String> {
    let resolved = resolve_workspace_path(workspace, raw_path, false)?;
    let content = tokio::fs::read_to_string(&resolved.abs).await?;
    Ok(content)
}

pub async fn write_file(workspace: &Path, raw_path: &str, content: &str) -> Result<String> {
    let resolved = resolve_workspace_path(workspace, raw_path, false)?;
    if let Some(parent) = resolved.abs.parent() {
        tokio::fs::create_dir_all(parent).await?;
    }
    tokio::fs::write(&resolved.abs, content).await?;
    Ok(format!("wrote {} bytes to {}", content.len(), resolved.rel))
}

pub async fn list_dir(workspace: &Path, raw_path: &str) -> Result<String> {
    let resolved = resolve_workspace_path(workspace, raw_path, true)?;
    let abs = resolved.abs;
    tokio::task::spawn_blocking(move || -> Result<String> {
        let mut entries = Vec::new();
        for entry in std::fs::read_dir(&abs)? {
            let entry = entry?;
            let name = entry.file_name().to_string_lossy().into_owned();
            let is_dir = entry.file_type()?.is_dir();
            if is_dir {
                entries.push(format!("{name}/"));
            } else {
                entries.push(name);
            }
        }
        entries.sort();
        Ok(entries.join("\n"))
    })
    .await
    .map_err(|e| Error::Internal(format!("list_dir worker failed: {e}")))?
}

fn search_recursive(root: &Path, dir: &Path, pattern: &str, hits: &mut Vec<String>) -> Result<()> {
    if hits.len() >= MAX_SEARCH_HITS {
        return Ok(());
    }
    let mut entries: Vec<_> = std::fs::read_dir(dir)?.filter_map(|e| e.ok()).collect();
    entries.sort_by_key(|e| e.file_name());

    for entry in entries {
        if hits.len() >= MAX_SEARCH_HITS {
            break;
        }
        let path = entry.path();
        let Ok(ft) = entry.file_type() else {
            continue;
        };
        if ft.is_symlink() {
            continue;
        }
        if ft.is_dir() {
            let name = entry.file_name().to_string_lossy().into_owned();
            if SKIP_DIRS.contains(&name.as_str()) {
                continue;
            }
            search_recursive(root, &path, pattern, hits)?;
        } else if ft.is_file() {
            let Ok(bytes) = std::fs::read(&path) else {
                continue;
            };
            if bytes.len() > 2 * 1024 * 1024 || bytes.contains(&0) {
                continue;
            }
            let Ok(text) = std::str::from_utf8(&bytes) else {
                continue;
            };
            let rel = path
                .strip_prefix(root)
                .unwrap_or(&path)
                .to_string_lossy()
                .replace('\\', "/");
            for (idx, line) in text.lines().enumerate() {
                if line.contains(pattern) {
                    hits.push(format!("{rel}:{}: {line}", idx + 1));
                    if hits.len() >= MAX_SEARCH_HITS {
                        break;
                    }
                }
            }
        }
    }
    Ok(())
}

pub async fn search(workspace: &Path, pattern: &str, raw_path: Option<&str>) -> Result<String> {
    if pattern.is_empty() {
        return Err(Error::InvalidInput(
            "search pattern must not be empty".into(),
        ));
    }
    let resolved = resolve_workspace_path(workspace, raw_path.unwrap_or("."), true)?;
    let canon_ws = if workspace.exists() {
        std::fs::canonicalize(workspace)?
    } else {
        workspace.to_path_buf()
    };
    let pat = pattern.to_string();
    let target = resolved.abs;

    tokio::task::spawn_blocking(move || -> Result<String> {
        let mut hits = Vec::new();
        if target.is_file() {
            let text = std::fs::read_to_string(&target)?;
            let rel = target
                .strip_prefix(&canon_ws)
                .unwrap_or(&target)
                .to_string_lossy()
                .replace('\\', "/");
            for (idx, line) in text.lines().enumerate() {
                if line.contains(&pat) {
                    hits.push(format!("{rel}:{}: {line}", idx + 1));
                    if hits.len() >= MAX_SEARCH_HITS {
                        break;
                    }
                }
            }
        } else if target.is_dir() {
            search_recursive(&canon_ws, &target, &pat, &mut hits)?;
        } else {
            return Err(Error::NotFound(format!("path {}", target.display())));
        }
        Ok(hits.join("\n"))
    })
    .await
    .map_err(|e| Error::Internal(format!("search worker failed: {e}")))?
}

pub async fn run_shell(
    workspace: &Path,
    command: &str,
    timeout_sec: Option<u64>,
) -> Result<String> {
    if command.trim().is_empty() {
        return Err(Error::InvalidInput("command must not be empty".into()));
    }
    let timeout = Duration::from_secs(
        timeout_sec
            .unwrap_or(DEFAULT_SHELL_TIMEOUT_SEC)
            .clamp(1, 600),
    );
    let mut cmd = if cfg!(windows) {
        let mut c = Command::new("cmd");
        c.args(["/C", command]);
        c
    } else {
        let mut c = Command::new("sh");
        c.args(["-c", command]);
        c
    };
    cmd.current_dir(workspace);
    cmd.kill_on_drop(true);

    let output = tokio::time::timeout(timeout, cmd.output())
        .await
        .map_err(|_| Error::Tool(format!("command timed out after {}s", timeout.as_secs())))??;

    let mut combined = String::new();
    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);
    if !stdout.is_empty() {
        combined.push_str(&stdout);
    }
    if !stderr.is_empty() {
        if !combined.is_empty() && !combined.ends_with('\n') {
            combined.push('\n');
        }
        combined.push_str(&stderr);
    }
    let code = output.status.code().unwrap_or(-1);
    let body = truncate_utf8(&combined, MAX_SHELL_BYTES);
    Ok(format!("exit_code: {code}\n{body}"))
}

pub async fn fetch_url(url: &str) -> Result<String> {
    let trimmed = url.trim();
    if !(trimmed.starts_with("http://") || trimmed.starts_with("https://")) {
        return Err(Error::InvalidInput(
            "fetch_url requires an http:// or https:// URL".into(),
        ));
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .build()?;
    let resp = client.get(trimmed).send().await?;
    let status = resp.status();
    let text = resp.text().await?;
    let body = truncate_utf8(&text, MAX_FETCH_BYTES);
    if !status.is_success() {
        return Err(Error::Tool(format!("HTTP {status}: {body}")));
    }
    Ok(body)
}
