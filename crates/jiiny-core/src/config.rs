use std::fmt;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};

pub const DEFAULT_BASE_URL: &str = "https://api.openai.com/v1";
pub const DEFAULT_MODEL: &str = "gpt-4o-mini";
pub const DEFAULT_MAX_CONCURRENT: u32 = 3;
pub const DEFAULT_NESTED_SUBAGENTS: bool = false;

#[derive(Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ProviderConfig {
    pub base_url: String,
    pub api_key: Option<String>,
    pub model: String,
}

impl Default for ProviderConfig {
    fn default() -> Self {
        Self {
            base_url: DEFAULT_BASE_URL.to_string(),
            api_key: None,
            model: DEFAULT_MODEL.to_string(),
        }
    }
}

impl fmt::Debug for ProviderConfig {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.debug_struct("ProviderConfig")
            .field("base_url", &self.base_url)
            .field("api_key", &self.api_key.as_ref().map(|_| "<redacted>"))
            .field("model", &self.model)
            .finish()
    }
}

#[derive(Debug, Clone)]
pub struct Config {
    pub data_dir: PathBuf,
    pub provider: ProviderConfig,
    pub max_concurrent: usize,
}

impl Config {
    pub fn new(data_dir: PathBuf) -> Self {
        Self {
            data_dir,
            provider: ProviderConfig::default(),
            max_concurrent: DEFAULT_MAX_CONCURRENT as usize,
        }
    }
}

#[cfg(test)]
mod tests {
    use std::sync::{Arc, Mutex};
    use std::time::Duration;

    use tempfile::TempDir;

    use crate::{Config, Engine, EngineEvent, ProviderConfig, ScriptedClient, ScriptedResponse};

    #[tokio::test]
    async fn settings_mask_keeps_stored_key() {
        let dir = TempDir::new().unwrap();
        let ws = dir.path().join("ws");
        std::fs::create_dir_all(&ws).unwrap();

        let observed_key: Arc<Mutex<Option<String>>> = Arc::new(Mutex::new(None));
        let key_cap = Arc::clone(&observed_key);
        let llm = Arc::new(ScriptedClient::from_fn(move |req| {
            *key_cap.lock().unwrap() = req.api_key.clone();
            Ok(ScriptedResponse::text("ok"))
        }));

        let cfg = Config {
            data_dir: dir.path().join("data"),
            provider: ProviderConfig::default(),
            max_concurrent: 3,
        };
        let engine = Engine::open_with_llm(cfg, llm).await.unwrap();
        let mut s = engine.settings().await.unwrap();
        s.api_key = Some("sk-live-secret-9876".into());
        engine.update_settings(s).await.unwrap();

        let masked = engine.settings().await.unwrap();
        assert_eq!(masked.api_key.as_deref(), Some("••••9876"));

        let mut updated = masked.clone();
        updated.model = "gpt-4.1-mini".into();
        engine.update_settings(updated).await.unwrap();

        let after = engine.settings().await.unwrap();
        assert_eq!(after.api_key.as_deref(), Some("••••9876"));
        assert_eq!(after.model, "gpt-4.1-mini");

        let mut rx = engine.subscribe();
        let session = engine.create_session(None, ws).await.unwrap();
        engine.send(&session.id, "ping".into()).await.unwrap();
        tokio::time::timeout(Duration::from_secs(5), async {
            while let Ok(ev) = rx.recv().await {
                if matches!(ev, EngineEvent::TurnFinished { ref session_id, .. } if session_id == &session.id) {
                    break;
                }
            }
        })
        .await
        .unwrap();
        assert_eq!(
            observed_key.lock().unwrap().as_deref(),
            Some("sk-live-secret-9876")
        );
    }
}
