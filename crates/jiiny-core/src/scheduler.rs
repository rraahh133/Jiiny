use std::path::PathBuf;
use std::sync::Weak;
use std::time::Duration;

use chrono::{DateTime, Duration as ChronoDuration, Utc};
use tokio::sync::watch;
use uuid::Uuid;

use crate::engine::Engine;
use crate::error::{Error, Result};
use crate::store::Store;
use crate::types::Schedule;

const TICK_INTERVAL_SECS: u64 = 30;

pub async fn create(
    store: &Store,
    name: String,
    prompt: String,
    every_minutes: u32,
    workspace: PathBuf,
) -> Result<Schedule> {
    if name.trim().is_empty() {
        return Err(Error::InvalidInput(
            "schedule name must not be empty".into(),
        ));
    }
    if prompt.trim().is_empty() {
        return Err(Error::InvalidInput(
            "schedule prompt must not be empty".into(),
        ));
    }
    if every_minutes == 0 {
        return Err(Error::InvalidInput(
            "every_minutes must be at least 1".into(),
        ));
    }

    let next_run = (Utc::now() + ChronoDuration::minutes(i64::from(every_minutes))).to_rfc3339();
    let sched = Schedule {
        id: Uuid::new_v4().to_string(),
        name: name.trim().to_string(),
        prompt,
        every_minutes,
        workspace: workspace.to_string_lossy().into_owned(),
        last_run: None,
        next_run,
    };
    store.insert_schedule(sched).await
}

pub async fn list(store: &Store) -> Result<Vec<Schedule>> {
    store.list_schedules().await
}

pub async fn delete(store: &Store, id: &str) -> Result<()> {
    store.delete_schedule(id.to_string()).await
}

pub fn spawn_loop(engine_weak: Weak<Engine>, mut shutdown_rx: watch::Receiver<bool>) {
    tokio::spawn(async move {
        let mut interval = tokio::time::interval(Duration::from_secs(TICK_INTERVAL_SECS));
        interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
        interval.tick().await;

        loop {
            tokio::select! {
                _ = interval.tick() => {
                    let Some(engine) = engine_weak.upgrade() else {
                        break;
                    };
                    if let Err(err) = run_due_schedules(&engine).await {
                        tracing::warn!("scheduler tick error: {err}");
                    }
                }
                _ = wait_shutdown(&mut shutdown_rx) => {
                    break;
                }
            }
        }
    });
}

async fn wait_shutdown(rx: &mut watch::Receiver<bool>) {
    loop {
        if *rx.borrow() {
            return;
        }
        if rx.changed().await.is_err() {
            return;
        }
    }
}

pub async fn run_due_schedules(engine: &Engine) -> Result<()> {
    let now = Utc::now();
    let schedules = engine.store.list_schedules().await?;
    for sched in schedules {
        let Ok(due_at) = DateTime::parse_from_rfc3339(&sched.next_run) else {
            continue;
        };
        if due_at.with_timezone(&Utc) <= now {
            let last_run = now.to_rfc3339();
            let next_run =
                (now + ChronoDuration::minutes(i64::from(sched.every_minutes.max(1)))).to_rfc3339();
            engine
                .store
                .update_schedule_run(sched.id.clone(), last_run, next_run)
                .await?;

            let title = format!("[Schedule] {}", sched.name);
            let session = engine
                .create_session(Some(title), PathBuf::from(&sched.workspace))
                .await?;
            if let Err(err) = engine.send(&session.id, sched.prompt).await {
                tracing::warn!("failed to start scheduled session {}: {err}", session.id);
            }
        }
    }
    Ok(())
}
