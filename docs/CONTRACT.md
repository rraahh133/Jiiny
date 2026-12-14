# Jiiny Kroombox — API contract (source of truth for core ⇄ desktop)

Jiiny Kroombox is a lightweight agentic AI harness (Tauri v2 + Rust) for the thesis
"Jiiny: Platform Agentic AI Harness dan Orkestrasi Multi-Agent untuk Otomatisasi Alur Kerja Cerdas".
It has ONE built-in agent that calls an OpenAI-compatible `/chat/completions` API directly
(no external agent CLIs). Subagents are instances of the same agent with their own session,
role prompt and task.

Layout:
- `crates/jiiny-core` — all logic, no Tauri dependency, unit-testable.
- `apps/desktop/src-tauri` — thin Tauri v2 shell: commands below call `jiiny_core::Engine`.
- `apps/desktop/` (frontend) — React + TypeScript + Vite, talks only through `invoke` + the event.

## Rust API (`jiiny_core`)

```rust
pub struct ProviderConfig { pub base_url: String, pub api_key: Option<String>, pub model: String }
pub struct Config { pub data_dir: PathBuf, pub provider: ProviderConfig, pub max_concurrent: usize }

impl Engine {
    pub async fn open(cfg: Config) -> Result<Arc<Engine>>;            // opens <data_dir>/jiiny.db
    pub async fn open_with_llm(cfg: Config, llm: Arc<dyn LlmClient>) -> Result<Arc<Engine>>; // tests
    pub fn subscribe(&self) -> tokio::sync::broadcast::Receiver<EngineEvent>;

    pub async fn settings(&self) -> Result<Settings>;
    pub async fn update_settings(&self, s: Settings) -> Result<()>;

    pub async fn create_session(&self, title: Option<String>, workspace: PathBuf) -> Result<SessionInfo>;
    pub async fn list_sessions(&self) -> Result<Vec<SessionInfo>>;      // top-level only (parent_id None)
    pub async fn delete_session(&self, id: &str) -> Result<()>;
    pub async fn transcript(&self, id: &str) -> Result<Vec<Message>>;
    pub async fn send(&self, id: &str, text: String) -> Result<()>;     // spawns the turn, returns at once
    pub async fn cancel(&self, id: &str) -> Result<()>;
    pub async fn subagents(&self, parent_id: &str) -> Result<Vec<SessionInfo>>; // whole tree below parent

    pub async fn memory_add(&self, text: String, scope: Option<String>) -> Result<MemoryItem>;
    pub async fn memory_search(&self, query: String, limit: usize) -> Result<Vec<MemoryItem>>;
    pub async fn memory_delete(&self, id: &str) -> Result<()>;

    pub async fn task_create(&self, title: String, description: String) -> Result<Task>;
    pub async fn task_list(&self) -> Result<Vec<Task>>;
    pub async fn task_update(&self, id: &str, status: TaskStatus) -> Result<Task>;
    pub async fn task_run(&self, id: &str, workspace: PathBuf) -> Result<SessionInfo>; // agent works the task, status doing→done/failed

    pub async fn schedule_create(&self, name: String, prompt: String, every_minutes: u32, workspace: PathBuf) -> Result<Schedule>;
    pub async fn schedule_list(&self) -> Result<Vec<Schedule>>;
    pub async fn schedule_delete(&self, id: &str) -> Result<()>;

    pub async fn metrics(&self, session_id: &str) -> Result<RunMetrics>; // for the thesis evaluation
}
```

## Types (serde `rename_all = "camelCase"`, ids are uuid v4 strings, times RFC3339)

- `Settings { baseUrl, apiKey: Option<String>, model, maxConcurrent: u32, nestedSubagents: bool }`
  (`apiKey` is returned to the UI masked as `"••••last4"`; an update carrying the masked value keeps the stored key)
- `SessionInfo { id, parentId: Option, title, role: Option<String>, workspace, status: "idle"|"running"|"done"|"failed"|"cancelled", createdAt }`
- `Message { id, sessionId, role: "user"|"assistant"|"tool"|"system", content, toolCalls: Option<Vec<ToolCall>>, toolCallId: Option, createdAt }`
- `ToolCall { id, name, arguments: String /* JSON text */ }`
- `MemoryItem { id, text, scope: Option, createdAt }`
- `Task { id, title, description, status: "todo"|"doing"|"done"|"failed", sessionId: Option, createdAt, updatedAt }`
- `Schedule { id, name, prompt, everyMinutes, workspace, lastRun: Option, nextRun }`
- `RunMetrics { sessionId, wallMs, promptTokens, completionTokens, toolCalls, subagents, pathConflicts, ok }` — aggregated over the session and its subagent tree

## Event (Tauri event name `jiiny://event`, payload = `EngineEvent`, serde `tag = "type"`, camelCase)

```
turnStarted     { sessionId }
textDelta       { sessionId, text }
toolCall        { sessionId, callId, name, arguments }
toolResult      { sessionId, callId, ok, output }
turnFinished    { sessionId, status }                 // done | failed | cancelled
subagentSpawned { parentId, childId, role, task }
subagentFinished{ parentId, childId, ok, summary }
pathsClaimed    { sessionId, paths }
pathConflict    { sessionId, paths, heldBy }
taskUpdated     { task }
error           { sessionId: Option, message }
```

## Agent tools (exposed to the LLM as OpenAI function tools)

Workspace tools (paths resolved inside the session workspace; reject escapes with `..`/absolute outside):
`read_file{path}`, `write_file{path,content}` (fails with a conflict if another session holds a claim on the path),
`list_dir{path}`, `search{pattern, path?}` (plain substring, max 200 hits), `run_shell{command, timeoutSec?}`
(default 60 s, output truncated to 16 KB; `cmd /C` on Windows, `sh -c` elsewhere), `fetch_url{url}` (text, 64 KB cap).

Memory tools: `memory_add{text}`, `memory_search{query}`.

Orchestration tools (only on top-level sessions unless `nestedSubagents`):
`delegate{role, task, background?}` → creates a child session with a role system prompt, runs it;
foreground waits and returns its final answer, background returns `{childId}`.
`subagent_wait{childIds?, timeoutSec?}` → final answers of finished children.
`claim_paths{paths}` / `release_paths{paths}` → exclusive write claims; a claim held by another session
emits `pathConflict` and returns an error to the caller. Claims are released when a session's turn ends.
Concurrency: at most `maxConcurrent` child sessions run at once (tokio Semaphore); extra ones queue.

## Tauri commands (snake_case names, args camelCase on the JS side)

`get_settings`, `update_settings{settings}`, `create_session{title?, workspace}`, `list_sessions`,
`delete_session{id}`, `get_transcript{id}`, `send_message{id, text}`, `cancel{id}`, `list_subagents{parentId}`,
`memory_add{text, scope?}`, `memory_search{query, limit}`, `memory_delete{id}`,
`task_create{title, description}`, `task_list`, `task_update{id, status}`, `task_run{id, workspace}`,
`schedule_create{name, prompt, everyMinutes, workspace}`, `schedule_list`, `schedule_delete{id}`,
`get_metrics{sessionId}`, `pick_folder` (native folder dialog → path or null).
Errors return as a string.
