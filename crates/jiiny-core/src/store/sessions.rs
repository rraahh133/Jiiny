use rusqlite::{params, OptionalExtension, Row};

use crate::error::{Error, Result};
use crate::store::Store;
use crate::types::{Message, MessageRole, SessionInfo, SessionStatus, ToolCall};

fn map_session(row: &Row<'_>) -> rusqlite::Result<SessionInfo> {
    let status_str: String = row.get(5)?;
    Ok(SessionInfo {
        id: row.get(0)?,
        parent_id: row.get(1)?,
        title: row.get(2)?,
        role: row.get(3)?,
        workspace: row.get(4)?,
        status: SessionStatus::parse(&status_str),
        created_at: row.get(6)?,
    })
}

fn map_message(row: &Row<'_>) -> rusqlite::Result<Message> {
    let role_str: String = row.get(2)?;
    let tool_calls_json: Option<String> = row.get(4)?;
    let tool_calls = match tool_calls_json {
        Some(raw) => serde_json::from_str::<Vec<ToolCall>>(&raw).ok(),
        None => None,
    };
    Ok(Message {
        id: row.get(0)?,
        session_id: row.get(1)?,
        role: MessageRole::parse(&role_str),
        content: row.get(3)?,
        tool_calls,
        tool_call_id: row.get(5)?,
        created_at: row.get(6)?,
    })
}

impl Store {
    pub async fn insert_session(&self, info: SessionInfo) -> Result<SessionInfo> {
        self.run(move |conn| {
            conn.execute(
                "INSERT INTO sessions (id, parent_id, title, role, workspace, status, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
                params![
                    info.id,
                    info.parent_id,
                    info.title,
                    info.role,
                    info.workspace,
                    info.status.as_str(),
                    info.created_at,
                ],
            )?;
            Ok(info)
        })
        .await
    }

    pub async fn get_session(&self, id: String) -> Result<SessionInfo> {
        self.run(move |conn| {
            conn.query_row(
                "SELECT id, parent_id, title, role, workspace, status, created_at
                 FROM sessions WHERE id = ?1",
                params![id],
                map_session,
            )
            .optional()?
            .ok_or_else(|| Error::NotFound(format!("session {id}")))
        })
        .await
    }

    pub async fn list_top_level_sessions(&self) -> Result<Vec<SessionInfo>> {
        self.run(|conn| {
            let mut stmt = conn.prepare(
                "SELECT id, parent_id, title, role, workspace, status, created_at
                 FROM sessions WHERE parent_id IS NULL ORDER BY created_at DESC",
            )?;
            let rows = stmt.query_map([], map_session)?;
            let mut out = Vec::new();
            for row in rows {
                out.push(row?);
            }
            Ok(out)
        })
        .await
    }

    pub async fn list_subagent_tree(&self, parent_id: String) -> Result<Vec<SessionInfo>> {
        self.run(move |conn| {
            let mut stmt = conn.prepare(
                "WITH RECURSIVE tree(id, parent_id, title, role, workspace, status, created_at) AS (
                     SELECT id, parent_id, title, role, workspace, status, created_at
                     FROM sessions WHERE parent_id = ?1
                     UNION ALL
                     SELECT s.id, s.parent_id, s.title, s.role, s.workspace, s.status, s.created_at
                     FROM sessions s INNER JOIN tree t ON s.parent_id = t.id
                 )
                 SELECT id, parent_id, title, role, workspace, status, created_at
                 FROM tree ORDER BY created_at ASC",
            )?;
            let rows = stmt.query_map(params![parent_id], map_session)?;
            let mut out = Vec::new();
            for row in rows {
                out.push(row?);
            }
            Ok(out)
        })
        .await
    }

    pub async fn update_session_status(&self, id: String, status: SessionStatus) -> Result<()> {
        self.run(move |conn| {
            conn.execute(
                "UPDATE sessions SET status = ?1 WHERE id = ?2",
                params![status.as_str(), id],
            )?;
            Ok(())
        })
        .await
    }

    pub async fn delete_session(&self, id: String) -> Result<()> {
        self.run(move |conn| {
            let mut stmt = conn.prepare(
                "WITH RECURSIVE tree(id) AS (
                     SELECT id FROM sessions WHERE id = ?1
                     UNION ALL
                     SELECT s.id FROM sessions s INNER JOIN tree t ON s.parent_id = t.id
                 )
                 SELECT id FROM tree",
            )?;
            let ids: Vec<String> = stmt
                .query_map(params![id], |row| row.get(0))?
                .collect::<rusqlite::Result<Vec<_>>>()?;
            if ids.is_empty() {
                return Err(Error::NotFound(format!("session {id}")));
            }
            for sid in ids {
                conn.execute("DELETE FROM sessions WHERE id = ?1", params![sid])?;
            }
            Ok(())
        })
        .await
    }

    pub async fn insert_message(&self, msg: Message) -> Result<Message> {
        self.run(move |conn| {
            let next_seq: i64 = conn.query_row(
                "SELECT COALESCE(MAX(seq), 0) + 1 FROM messages WHERE session_id = ?1",
                params![msg.session_id],
                |row| row.get(0),
            )?;
            let tc_json = match &msg.tool_calls {
                Some(tcs) => Some(serde_json::to_string(tcs)?),
                None => None,
            };
            conn.execute(
                "INSERT INTO messages (id, session_id, seq, role, content, tool_calls, tool_call_id, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                params![
                    msg.id,
                    msg.session_id,
                    next_seq,
                    msg.role.as_str(),
                    msg.content,
                    tc_json,
                    msg.tool_call_id,
                    msg.created_at,
                ],
            )?;
            Ok(msg)
        })
        .await
    }

    pub async fn list_messages(&self, session_id: String) -> Result<Vec<Message>> {
        self.run(move |conn| {
            let mut stmt = conn.prepare(
                "SELECT id, session_id, role, content, tool_calls, tool_call_id, created_at
                 FROM messages WHERE session_id = ?1 ORDER BY seq ASC",
            )?;
            let rows = stmt.query_map(params![session_id], map_message)?;
            let mut out = Vec::new();
            for row in rows {
                out.push(row?);
            }
            Ok(out)
        })
        .await
    }
}
