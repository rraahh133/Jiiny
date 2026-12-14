use serde_json::json;

use crate::llm::ToolDefinition;

pub fn tool_definitions(allow_delegate: bool) -> Vec<ToolDefinition> {
    let mut defs = vec![
        ToolDefinition {
            name: "read_file".into(),
            description: "Read a UTF-8 text file inside the session workspace.".into(),
            parameters: json!({
                "type": "object",
                "properties": {
                    "path": { "type": "string", "description": "Workspace-relative file path" }
                },
                "required": ["path"]
            }),
        },
        ToolDefinition {
            name: "write_file".into(),
            description: "Write UTF-8 text to a file inside the session workspace.".into(),
            parameters: json!({
                "type": "object",
                "properties": {
                    "path": { "type": "string", "description": "Workspace-relative file path" },
                    "content": { "type": "string", "description": "Full file content" }
                },
                "required": ["path", "content"]
            }),
        },
        ToolDefinition {
            name: "list_dir".into(),
            description: "List files and directories inside a workspace directory.".into(),
            parameters: json!({
                "type": "object",
                "properties": {
                    "path": { "type": "string", "description": "Directory path (default '.')" }
                },
                "required": ["path"]
            }),
        },
        ToolDefinition {
            name: "search".into(),
            description: "Search for a plain substring in workspace files (max 200 hits).".into(),
            parameters: json!({
                "type": "object",
                "properties": {
                    "pattern": { "type": "string", "description": "Substring to search for" },
                    "path": { "type": "string", "description": "Optional subpath inside workspace" }
                },
                "required": ["pattern"]
            }),
        },
        ToolDefinition {
            name: "run_shell".into(),
            description: "Run a shell command in the session workspace.".into(),
            parameters: json!({
                "type": "object",
                "properties": {
                    "command": { "type": "string", "description": "Shell command to run" },
                    "timeoutSec": { "type": "integer", "description": "Timeout in seconds (default 60)" }
                },
                "required": ["command"]
            }),
        },
        ToolDefinition {
            name: "fetch_url".into(),
            description: "Fetch text content from an HTTP or HTTPS URL (64 KB cap).".into(),
            parameters: json!({
                "type": "object",
                "properties": {
                    "url": { "type": "string", "description": "HTTP/HTTPS URL" }
                },
                "required": ["url"]
            }),
        },
        ToolDefinition {
            name: "memory_add".into(),
            description: "Persist a durable fact or note to Jiiny memory.".into(),
            parameters: json!({
                "type": "object",
                "properties": {
                    "text": { "type": "string", "description": "Fact or note to store" },
                    "scope": { "type": "string", "description": "Optional scope label" }
                },
                "required": ["text"]
            }),
        },
        ToolDefinition {
            name: "memory_search".into(),
            description: "Search stored Jiiny memory items.".into(),
            parameters: json!({
                "type": "object",
                "properties": {
                    "query": { "type": "string", "description": "Search query" }
                },
                "required": ["query"]
            }),
        },
        ToolDefinition {
            name: "claim_paths".into(),
            description: "Acquire exclusive write claims on workspace file paths.".into(),
            parameters: json!({
                "type": "object",
                "properties": {
                    "paths": {
                        "type": "array",
                        "items": { "type": "string" },
                        "description": "Paths to claim"
                    }
                },
                "required": ["paths"]
            }),
        },
        ToolDefinition {
            name: "release_paths".into(),
            description: "Release previously claimed workspace file paths.".into(),
            parameters: json!({
                "type": "object",
                "properties": {
                    "paths": {
                        "type": "array",
                        "items": { "type": "string" },
                        "description": "Paths to release"
                    }
                },
                "required": ["paths"]
            }),
        },
    ];

    if allow_delegate {
        defs.push(ToolDefinition {
            name: "delegate".into(),
            description: "Spawn a subagent with a role and task.".into(),
            parameters: json!({
                "type": "object",
                "properties": {
                    "role": { "type": "string", "description": "Subagent role title" },
                    "task": { "type": "string", "description": "Clear task description" },
                    "background": { "type": "boolean", "description": "Run in background if true" }
                },
                "required": ["role", "task"]
            }),
        });
        defs.push(ToolDefinition {
            name: "subagent_wait".into(),
            description: "Wait for background subagents and return their final summaries.".into(),
            parameters: json!({
                "type": "object",
                "properties": {
                    "childIds": {
                        "type": "array",
                        "items": { "type": "string" },
                        "description": "Optional child session IDs to wait for"
                    },
                    "timeoutSec": { "type": "integer", "description": "Timeout in seconds" }
                }
            }),
        });
    }

    defs
}
