use rusqlite::{params, Connection, OptionalExtension, Row};

use crate::error::{Error, Result};
use crate::store::Store;
use crate::types::{MemoryItem, Settings};

#[derive(Debug, Clone, Default)]
pub struct RawMetricsRow {
    pub wall_ms: u64,
    pub prompt_tokens: u64,
    pub completion_tokens: u64,
    pub tool_calls: u64,
    pub path_conflicts: u64,
    pub ok: bool,
}

pub(crate) fn ensure_settings(conn: &Connection, initial: &Settings) -> Result<()> {
    let exists: Option<i64> = conn
        .query_row("SELECT id FROM settings WHERE id = 1", [], |row| row.get(0))
        .optional()?;
    if exists.is_none() {
        conn.execute(
            "INSERT INTO settings (id, base_url, api_key, model, max_concurrent, nested_subagents)
             VALUES (1, ?1, ?2, ?3, ?4, ?5)",
            params![
                initial.base_url,
                initial.api_key,
                initial.model,
                i64::from(initial.max_concurrent),
                i64::from(initial.nested_subagents),
            ],
        )?;
    }
    Ok(())
}

fn map_memory(row: &Row<'_>) -> rusqlite::Result<MemoryItem> {
    Ok(MemoryItem {
        id: row.get(0)?,
        text: row.get(1)?,
        scope: row.get(2)?,
        created_at: row.get(3)?,
    })
}

impl Store {
    pub async fn get_settings_raw(&self) -> Result<Settings> {
        self.run(|conn| {
            conn.query_row(
                "SELECT base_url, api_key, model, max_concurrent, nested_subagents
                 FROM settings WHERE id = 1",
                [],
                |row| {
                    let max_c: i64 = row.get(3)?;
                    let nested: i64 = row.get(4)?;
                    Ok(Settings {
                        base_url: row.get(0)?,
                        api_key: row.get(1)?,
                        model: row.get(2)?,
                        max_concurrent: u32::try_from(max_c).unwrap_or(3).max(1),
                        nested_subagents: nested != 0,
                    })
                },
            )
            .map_err(Error::from)
        })
        .await
    }

    pub async fn save_settings_raw(&self, s: Settings) -> Result<()> {
        self.run(move |conn| {
            conn.execute(
                "UPDATE settings SET base_url = ?1, api_key = ?2, model = ?3,
                 max_concurrent = ?4, nested_subagents = ?5 WHERE id = 1",
                params![
                    s.base_url,
                    s.api_key,
                    s.model,
                    i64::from(s.max_concurrent.max(1)),
                    i64::from(s.nested_subagents),
                ],
            )?;
            Ok(())
        })
        .await
    }

    pub async fn insert_memory(&self, item: MemoryItem) -> Result<MemoryItem> {
        self.run(move |conn| {
            conn.execute(
                "INSERT INTO memories (id, text, scope, created_at) VALUES (?1, ?2, ?3, ?4)",
                params![item.id, item.text, item.scope, item.created_at],
            )?;
            Ok(item)
        })
        .await
    }

    pub async fn search_memories(&self, query: String, limit: usize) -> Result<Vec<MemoryItem>> {
        self.run(move |conn| {
            let cap = i64::try_from(limit.max(1)).unwrap_or(100);
            let trimmed = query.trim();
            let mut out = Vec::new();
            if trimmed.is_empty() {
                let mut stmt = conn.prepare(
                    "SELECT id, text, scope, created_at FROM memories
                     ORDER BY created_at DESC LIMIT ?1",
                )?;
                let rows = stmt.query_map(params![cap], map_memory)?;
                for row in rows {
                    out.push(row?);
                }
            } else {
                let pattern = format!("%{}%", trimmed.to_lowercase());
                let mut stmt = conn.prepare(
                    "SELECT id, text, scope, created_at FROM memories
                     WHERE LOWER(text) LIKE ?1 OR LOWER(COALESCE(scope, '')) LIKE ?1
                     ORDER BY created_at DESC LIMIT ?2",
                )?;
                let rows = stmt.query_map(params![pattern, cap], map_memory)?;
                for row in rows {
                    out.push(row?);
                }
            }
            Ok(out)
        })
        .await
    }

    pub async fn delete_memory(&self, id: String) -> Result<()> {
        self.run(move |conn| {
            let affected = conn.execute("DELETE FROM memories WHERE id = ?1", params![id])?;
            if affected == 0 {
                return Err(Error::NotFound(format!("memory {id}")));
            }
            Ok(())
        })
        .await
    }

    pub async fn record_turn_metrics(
        &self,
        session_id: String,
        wall_ms: u64,
        prompt_tokens: u64,
        completion_tokens: u64,
        tool_calls: u64,
        ok: bool,
    ) -> Result<()> {
        self.run(move |conn| {
            conn.execute(
                "INSERT INTO metrics (session_id, wall_ms, prompt_tokens, completion_tokens, tool_calls, path_conflicts, ok)
                 VALUES (?1, ?2, ?3, ?4, ?5, 0, ?6)
                 ON CONFLICT(session_id) DO UPDATE SET
                    wall_ms = metrics.wall_ms + excluded.wall_ms,
                    prompt_tokens = metrics.prompt_tokens + excluded.prompt_tokens,
                    completion_tokens = metrics.completion_tokens + excluded.completion_tokens,
                    tool_calls = metrics.tool_calls + excluded.tool_calls,
                    ok = excluded.ok",
                params![
                    session_id,
                    i64::try_from(wall_ms).unwrap_or(i64::MAX),
                    i64::try_from(prompt_tokens).unwrap_or(i64::MAX),
                    i64::try_from(completion_tokens).unwrap_or(i64::MAX),
                    i64::try_from(tool_calls).unwrap_or(i64::MAX),
                    i64::from(ok),
                ],
            )?;
            Ok(())
        })
        .await
    }

    pub async fn record_path_conflict(&self, session_id: String) -> Result<()> {
        self.run(move |conn| {
            conn.execute(
                "INSERT INTO metrics (session_id, wall_ms, prompt_tokens, completion_tokens, tool_calls, path_conflicts, ok)
                 VALUES (?1, 0, 0, 0, 0, 1, 0)
                 ON CONFLICT(session_id) DO UPDATE SET
                    path_conflicts = metrics.path_conflicts + 1",
                params![session_id],
            )?;
            Ok(())
        })
        .await
    }

    pub async fn get_metrics_raw(&self, session_id: String) -> Result<RawMetricsRow> {
        self.run(move |conn| {
            let row = conn
                .query_row(
                    "SELECT wall_ms, prompt_tokens, completion_tokens, tool_calls, path_conflicts, ok
                     FROM metrics WHERE session_id = ?1",
                    params![session_id],
                    |r| {
                        Ok(RawMetricsRow {
                            wall_ms: u64::try_from(r.get::<_, i64>(0)?).unwrap_or(0),
                            prompt_tokens: u64::try_from(r.get::<_, i64>(1)?).unwrap_or(0),
                            completion_tokens: u64::try_from(r.get::<_, i64>(2)?).unwrap_or(0),
                            tool_calls: u64::try_from(r.get::<_, i64>(3)?).unwrap_or(0),
                            path_conflicts: u64::try_from(r.get::<_, i64>(4)?).unwrap_or(0),
                            ok: r.get::<_, i64>(5)? != 0,
                        })
                    },
                )
                .optional()?;
            Ok(row.unwrap_or_default())
        })
        .await
    }
}
