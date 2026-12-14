use serde::{Deserialize, Serialize};

use crate::types::{SessionStatus, Task};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum EngineEvent {
    #[serde(rename_all = "camelCase")]
    TurnStarted { session_id: String },

    #[serde(rename_all = "camelCase")]
    TextDelta { session_id: String, text: String },

    #[serde(rename_all = "camelCase")]
    ToolCall {
        session_id: String,
        call_id: String,
        name: String,
        arguments: String,
    },

    #[serde(rename_all = "camelCase")]
    ToolResult {
        session_id: String,
        call_id: String,
        ok: bool,
        output: String,
    },

    #[serde(rename_all = "camelCase")]
    TurnFinished {
        session_id: String,
        status: SessionStatus,
    },

    #[serde(rename_all = "camelCase")]
    SubagentSpawned {
        parent_id: String,
        child_id: String,
        role: String,
        task: String,
    },

    #[serde(rename_all = "camelCase")]
    SubagentFinished {
        parent_id: String,
        child_id: String,
        ok: bool,
        summary: String,
    },

    #[serde(rename_all = "camelCase")]
    PathsClaimed {
        session_id: String,
        paths: Vec<String>,
    },

    #[serde(rename_all = "camelCase")]
    PathConflict {
        session_id: String,
        paths: Vec<String>,
        held_by: String,
    },

    #[serde(rename_all = "camelCase")]
    TaskUpdated { task: Task },

    #[serde(rename_all = "camelCase")]
    Error {
        session_id: Option<String>,
        message: String,
    },
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn event_json_matches_contract_camel_case() {
        let ev = EngineEvent::SubagentSpawned {
            parent_id: "p1".into(),
            child_id: "c1".into(),
            role: "Tester".into(),
            task: "verify".into(),
        };
        let v = serde_json::to_value(&ev).unwrap();
        assert_eq!(v["type"], "subagentSpawned");
        assert_eq!(v["parentId"], "p1");
        assert_eq!(v["childId"], "c1");
    }
}
