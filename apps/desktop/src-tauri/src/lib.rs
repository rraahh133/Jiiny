mod commands;

use std::sync::Arc;

use jiiny_core::{Config, Engine, ProviderConfig};
use tauri::{Emitter, Manager};
use tokio::sync::broadcast::error::RecvError;

pub struct AppState {
    pub engine: Arc<Engine>,
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let data_dir = app
                .path()
                .app_data_dir()
                .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e.to_string()))?;
            std::fs::create_dir_all(&data_dir)?;

            let cfg = Config {
                data_dir,
                provider: ProviderConfig {
                    base_url: "https://api.openai.com/v1".to_string(),
                    api_key: None,
                    model: "gpt-4o-mini".to_string(),
                },
                max_concurrent: 4,
            };

            let engine = tauri::async_runtime::block_on(Engine::open(cfg))
                .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e.to_string()))?;

            let mut rx = engine.subscribe();
            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                loop {
                    match rx.recv().await {
                        Ok(event) => {
                            let _ = handle.emit("jiiny://event", &event);
                        }
                        Err(RecvError::Lagged(_)) => continue,
                        Err(RecvError::Closed) => break,
                    }
                }
            });

            app.manage(AppState { engine });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_settings,
            commands::update_settings,
            commands::create_session,
            commands::list_sessions,
            commands::delete_session,
            commands::get_transcript,
            commands::send_message,
            commands::cancel,
            commands::list_subagents,
            commands::memory_add,
            commands::memory_search,
            commands::memory_delete,
            commands::task_create,
            commands::task_list,
            commands::task_update,
            commands::task_run,
            commands::schedule_create,
            commands::schedule_list,
            commands::schedule_delete,
            commands::get_metrics,
            commands::pick_folder,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Jiiny Kroombox");
}
