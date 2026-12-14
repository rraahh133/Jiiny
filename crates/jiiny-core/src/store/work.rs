use rusqlite::{params, OptionalExtension, Row};

use crate::error::{Error, Result};
use crate::store::Store;
use crate::types::{Schedule, Task, TaskStatus};

fn map_task(row: &Row<'_>) -> rusqlite::Result<Task> {
    let status_str: String = row.get(3)?;
    Ok(Task {
        id: row.get(0)?,
        title: row.get(1)?,
        description: row.get(2)?,
        status: TaskStatus::parse(&status_str),
        session_id: row.get(4)?,
        created_at: row.get(5)?,
        updated_at: row.get(6)?,
    })
}

fn map_schedule(row: &Row<'_>) -> rusqlite::Result<Schedule> {
    let every: i64 = row.get(3)?;
    Ok(Schedule {
        id: row.get(0)?,
        name: row.get(1)?,
        prompt: row.get(2)?,
        every_minutes: u32::try_from(every).unwrap_or(1),
        workspace: row.get(4)?,
        last_run: row.get(5)?,
        next_run: row.get(6)?,
    })
}

impl Store {
    pub async fn insert_task(&self, task: Task) -> Result<Task> {
        self.run(move |conn| {
            conn.execute(
                "INSERT INTO tasks (id, title, description, status, session_id, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
                params![
                    task.id,
                    task.title,
                    task.description,
                    task.status.as_str(),
                    task.session_id,
                    task.created_at,
                    task.updated_at,
                ],
            )?;
            Ok(task)
        })
        .await
    }

    pub async fn get_task(&self, id: String) -> Result<Task> {
        self.run(move |conn| {
            conn.query_row(
                "SELECT id, title, description, status, session_id, created_at, updated_at
                 FROM tasks WHERE id = ?1",
                params![id],
                map_task,
            )
            .optional()?
            .ok_or_else(|| Error::NotFound(format!("task {id}")))
        })
        .await
    }

    pub async fn list_tasks(&self) -> Result<Vec<Task>> {
        self.run(|conn| {
            let mut stmt = conn.prepare(
                "SELECT id, title, description, status, session_id, created_at, updated_at
                 FROM tasks ORDER BY created_at DESC",
            )?;
            let rows = stmt.query_map([], map_task)?;
            let mut out = Vec::new();
            for row in rows {
                out.push(row?);
            }
            Ok(out)
        })
        .await
    }

    pub async fn update_task(
        &self,
        id: String,
        status: TaskStatus,
        session_id: Option<Option<String>>,
        updated_at: String,
    ) -> Result<Task> {
        self.run(move |conn| {
            let affected = match session_id {
                Some(sid) => conn.execute(
                    "UPDATE tasks SET status = ?1, session_id = ?2, updated_at = ?3 WHERE id = ?4",
                    params![status.as_str(), sid, updated_at, id],
                )?,
                None => conn.execute(
                    "UPDATE tasks SET status = ?1, updated_at = ?2 WHERE id = ?3",
                    params![status.as_str(), updated_at, id],
                )?,
            };
            if affected == 0 {
                return Err(Error::NotFound(format!("task {id}")));
            }
            conn.query_row(
                "SELECT id, title, description, status, session_id, created_at, updated_at
                 FROM tasks WHERE id = ?1",
                params![id],
                map_task,
            )
            .map_err(Error::from)
        })
        .await
    }

    pub async fn insert_schedule(&self, sched: Schedule) -> Result<Schedule> {
        self.run(move |conn| {
            conn.execute(
                "INSERT INTO schedules (id, name, prompt, every_minutes, workspace, last_run, next_run)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
                params![
                    sched.id,
                    sched.name,
                    sched.prompt,
                    i64::from(sched.every_minutes),
                    sched.workspace,
                    sched.last_run,
                    sched.next_run,
                ],
            )?;
            Ok(sched)
        })
        .await
    }

    pub async fn list_schedules(&self) -> Result<Vec<Schedule>> {
        self.run(|conn| {
            let mut stmt = conn.prepare(
                "SELECT id, name, prompt, every_minutes, workspace, last_run, next_run
                 FROM schedules ORDER BY next_run ASC",
            )?;
            let rows = stmt.query_map([], map_schedule)?;
            let mut out = Vec::new();
            for row in rows {
                out.push(row?);
            }
            Ok(out)
        })
        .await
    }

    pub async fn delete_schedule(&self, id: String) -> Result<()> {
        self.run(move |conn| {
            let affected = conn.execute("DELETE FROM schedules WHERE id = ?1", params![id])?;
            if affected == 0 {
                return Err(Error::NotFound(format!("schedule {id}")));
            }
            Ok(())
        })
        .await
    }

    pub async fn update_schedule_run(
        &self,
        id: String,
        last_run: String,
        next_run: String,
    ) -> Result<()> {
        self.run(move |conn| {
            conn.execute(
                "UPDATE schedules SET last_run = ?1, next_run = ?2 WHERE id = ?3",
                params![last_run, next_run, id],
            )?;
            Ok(())
        })
        .await
    }
}
