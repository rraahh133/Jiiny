use thiserror::Error;

pub type Result<T> = std::result::Result<T, Error>;

#[derive(Debug, Error)]
pub enum Error {
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),

    #[error("database error: {0}")]
    Db(#[from] rusqlite::Error),

    #[error("json error: {0}")]
    Json(#[from] serde_json::Error),

    #[error("http error: {0}")]
    Http(#[from] reqwest::Error),

    #[error("not found: {0}")]
    NotFound(String),

    #[error("invalid input: {0}")]
    InvalidInput(String),

    #[error("path escapes workspace: {0}")]
    PathEscape(String),

    #[error("path conflict on {paths:?}: held by session {held_by}")]
    PathConflict {
        paths: Vec<String>,
        held_by: String,
    },

    #[error("turn cancelled")]
    Cancelled,

    #[error("llm error: {0}")]
    Llm(String),

    #[error("tool error: {0}")]
    Tool(String),

    #[error("internal error: {0}")]
    Internal(String),
}
