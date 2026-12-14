use chrono::Utc;
use uuid::Uuid;

use crate::error::{Error, Result};
use crate::store::Store;
use crate::types::MemoryItem;

pub async fn add(store: &Store, text: String, scope: Option<String>) -> Result<MemoryItem> {
    let trimmed = text.trim();
    if trimmed.is_empty() {
        return Err(Error::InvalidInput("memory text must not be empty".into()));
    }
    let item = MemoryItem {
        id: Uuid::new_v4().to_string(),
        text: trimmed.to_string(),
        scope: scope.and_then(|s| {
            let t = s.trim();
            if t.is_empty() {
                None
            } else {
                Some(t.to_string())
            }
        }),
        created_at: Utc::now().to_rfc3339(),
    };
    store.insert_memory(item).await
}

pub async fn search(store: &Store, query: String, limit: usize) -> Result<Vec<MemoryItem>> {
    store.search_memories(query, limit).await
}

pub async fn delete(store: &Store, id: &str) -> Result<()> {
    store.delete_memory(id.to_string()).await
}
