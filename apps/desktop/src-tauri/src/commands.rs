use std::path::PathBuf;

use jiiny_core::{
    MemoryItem, Message, RunMetrics, Schedule, SessionInfo, Settings, Task, TaskStatus,
};
use tauri::State;
use tauri_plugin_dialog::DialogExt;

use crate::AppState;

fn map_err(err: impl std::fmt::Display) -> String {
    err.to_string()
}

#[tauri::command]
pub async fn get_settings(state: State<'_, AppState>) -> Result<Settings, String> {
    state.engine.settings().await.map_err(map_err)
}

#[tauri::command]
pub async fn update_settings(
    state: State<'_, AppState>,
    settings: Settings,
) -> Result<(), String> {
    state.engine.update_settings(settings).await.map_err(map_err)
}

#[tauri::command]
pub async fn create_session(
    state: State<'_, AppState>,
    title: Option<String>,
    workspace: String,
) -> Result<SessionInfo, String> {
    state
        .engine
        .create_session(title, PathBuf::from(workspace))
        .await
        .map_err(map_err)
}

#[tauri::command]
pub async fn list_sessions(state: State<'_, AppState>) -> Result<Vec<SessionInfo>, String> {
    state.engine.list_sessions().await.map_err(map_err)
}

#[tauri::command]
pub async fn delete_session(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.engine.delete_session(&id).await.map_err(map_err)
}

#[tauri::command]
pub async fn get_transcript(
    state: State<'_, AppState>,
    id: String,
) -> Result<Vec<Message>, String> {
    state.engine.transcript(&id).await.map_err(map_err)
}

#[tauri::command]
pub async fn send_message(
    state: State<'_, AppState>,
    id: String,
    text: String,
) -> Result<(), String> {
    state.engine.send(&id, text).await.map_err(map_err)
}

#[tauri::command]
pub async fn cancel(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.engine.cancel(&id).await.map_err(map_err)
}

#[tauri::command]
pub async fn list_subagents(
    state: State<'_, AppState>,
    parent_id: String,
) -> Result<Vec<SessionInfo>, String> {
    state.engine.subagents(&parent_id).await.map_err(map_err)
}

#[tauri::command]
pub async fn memory_add(
    state: State<'_, AppState>,
    text: String,
    scope: Option<String>,
) -> Result<MemoryItem, String> {
    state.engine.memory_add(text, scope).await.map_err(map_err)
}

#[tauri::command]
pub async fn memory_search(
    state: State<'_, AppState>,
    query: String,
    limit: usize,
) -> Result<Vec<MemoryItem>, String> {
    state
        .engine
        .memory_search(query, limit)
        .await
        .map_err(map_err)
}

#[tauri::command]
pub async fn memory_delete(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.engine.memory_delete(&id).await.map_err(map_err)
}

#[tauri::command]
pub async fn task_create(
    state: State<'_, AppState>,
    title: String,
    description: String,
) -> Result<Task, String> {
    state
        .engine
        .task_create(title, description)
        .await
        .map_err(map_err)
}

#[tauri::command]
pub async fn task_list(state: State<'_, AppState>) -> Result<Vec<Task>, String> {
    state.engine.task_list().await.map_err(map_err)
}

#[tauri::command]
pub async fn task_update(
    state: State<'_, AppState>,
    id: String,
    status: TaskStatus,
) -> Result<Task, String> {
    state
        .engine
        .task_update(&id, status)
        .await
        .map_err(map_err)
}

#[tauri::command]
pub async fn task_run(
    state: State<'_, AppState>,
    id: String,
    workspace: String,
) -> Result<SessionInfo, String> {
    state
        .engine
        .task_run(&id, PathBuf::from(workspace))
        .await
        .map_err(map_err)
}

#[tauri::command]
pub async fn schedule_create(
    state: State<'_, AppState>,
    name: String,
    prompt: String,
    every_minutes: u32,
    workspace: String,
) -> Result<Schedule, String> {
    state
        .engine
        .schedule_create(name, prompt, every_minutes, PathBuf::from(workspace))
        .await
        .map_err(map_err)
}

#[tauri::command]
pub async fn schedule_list(state: State<'_, AppState>) -> Result<Vec<Schedule>, String> {
    state.engine.schedule_list().await.map_err(map_err)
}

#[tauri::command]
pub async fn schedule_delete(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.engine.schedule_delete(&id).await.map_err(map_err)
}

#[tauri::command]
pub async fn get_metrics(
    state: State<'_, AppState>,
    session_id: String,
) -> Result<RunMetrics, String> {
    state.engine.metrics(&session_id).await.map_err(map_err)
}

#[tauri::command]
pub async fn pick_folder(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog().file().pick_folder(move |folder| {
        let path = folder
            .and_then(|f| f.into_path().ok())
            .map(|p| p.to_string_lossy().into_owned());
        let _ = tx.send(path);
    });
    rx.await.map_err(map_err)
}
