use std::collections::HashMap;
use std::path::Path;
use std::sync::Mutex;

use crate::engine::Engine;
use crate::error::{Error, Result};
use crate::events::EngineEvent;
use crate::tools::path::resolve_workspace_path;

pub struct PathClaims {
    claims: Mutex<HashMap<String, String>>,
}

impl PathClaims {
    pub fn new() -> Self {
        Self {
            claims: Mutex::new(HashMap::new()),
        }
    }

    pub async fn claim(
        &self,
        engine: &Engine,
        session_id: &str,
        workspace: &Path,
        paths: Vec<String>,
    ) -> Result<Vec<String>> {
        let mut resolved = Vec::with_capacity(paths.len());
        for p in &paths {
            resolved.push(resolve_workspace_path(workspace, p, false)?);
        }

        let conflict = {
            let mut guard = self
                .claims
                .lock()
                .map_err(|_| Error::Internal("claims lock poisoned".into()))?;
            let mut conflicting = Vec::new();
            let mut held_by: Option<String> = None;
            for item in &resolved {
                if let Some(owner) = guard.get(&item.claim_key) {
                    if owner != session_id {
                        conflicting.push(item.rel.clone());
                        if held_by.is_none() {
                            held_by = Some(owner.clone());
                        }
                    }
                }
            }
            if let Some(owner) = held_by {
                Some((conflicting, owner))
            } else {
                for item in &resolved {
                    guard.insert(item.claim_key.clone(), session_id.to_string());
                }
                None
            }
        };

        if let Some((conflicting, held_by)) = conflict {
            let _ = engine
                .store
                .record_path_conflict(session_id.to_string())
                .await;
            engine.emit(EngineEvent::PathConflict {
                session_id: session_id.to_string(),
                paths: conflicting.clone(),
                held_by: held_by.clone(),
            });
            return Err(Error::PathConflict {
                paths: conflicting,
                held_by,
            });
        }

        let rels: Vec<String> = resolved.into_iter().map(|r| r.rel).collect();
        engine.emit(EngineEvent::PathsClaimed {
            session_id: session_id.to_string(),
            paths: rels.clone(),
        });
        Ok(rels)
    }

    pub async fn check_write_access(
        &self,
        engine: &Engine,
        session_id: &str,
        workspace: &Path,
        raw_path: &str,
    ) -> Result<()> {
        let resolved = resolve_workspace_path(workspace, raw_path, false)?;
        let holder = {
            let guard = self
                .claims
                .lock()
                .map_err(|_| Error::Internal("claims lock poisoned".into()))?;
            guard
                .get(&resolved.claim_key)
                .filter(|owner| owner.as_str() != session_id)
                .cloned()
        };
        if let Some(held_by) = holder {
            let paths = vec![resolved.rel];
            let _ = engine
                .store
                .record_path_conflict(session_id.to_string())
                .await;
            engine.emit(EngineEvent::PathConflict {
                session_id: session_id.to_string(),
                paths: paths.clone(),
                held_by: held_by.clone(),
            });
            return Err(Error::PathConflict { paths, held_by });
        }
        Ok(())
    }

    pub fn release(&self, session_id: &str, workspace: &Path, paths: Vec<String>) -> Result<()> {
        let mut keys = Vec::with_capacity(paths.len());
        for p in &paths {
            keys.push(resolve_workspace_path(workspace, p, false)?.claim_key);
        }
        let mut guard = self
            .claims
            .lock()
            .map_err(|_| Error::Internal("claims lock poisoned".into()))?;
        for key in keys {
            if guard.get(&key).map(String::as_str) == Some(session_id) {
                guard.remove(&key);
            }
        }
        Ok(())
    }

    pub fn release_all(&self, session_id: &str) {
        if let Ok(mut guard) = self.claims.lock() {
            guard.retain(|_, owner| owner != session_id);
        }
    }
}
