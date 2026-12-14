# Jiiny Kroombox — Desktop App

Tauri v2 + React 18 + TypeScript + Vite desktop client for **Jiiny Kroombox**.

## Prerequisites

- **Rust** (stable toolchain)
- **Node.js** 20+
- **pnpm**
- **WebView2** (preinstalled on Windows 11; install Microsoft Edge WebView2 Runtime on Windows 10 if missing)

## Setup & Running

Install frontend dependencies inside `apps/desktop`:

```bash
cd apps/desktop
pnpm install
```

### Browser Mock Mode (No Rust Required)

```bash
pnpm dev
```

Opens the Vite dev server on `http://localhost:1420` using the built-in in-memory mock backend (`src/mock/`), which simulates streaming turns, tool calls, subagent delegation, path claims/conflicts, and run metrics.

### Full Desktop App (Tauri + `jiiny-core`)

```bash
pnpm tauri dev
```

Launches the native Tauri v2 window backed by `jiiny-core`.

### Frontend Production Build

```bash
pnpm build
```

Runs `tsc --noEmit` and builds the Vite bundle into `dist/`.

## Data Directory & Database

On startup, the Tauri shell opens `jiiny_core::Engine` in the platform app data directory for identifier `com.kroombox.jiiny`:

- **Windows**: `%APPDATA%\com.kroombox.jiiny\jiiny.db`
- **macOS**: `~/Library/Application Support/com.kroombox.jiiny/jiiny.db`
- **Linux**: `$XDG_DATA_HOME/com.kroombox.jiiny/jiiny.db` (default `~/.local/share/com.kroombox.jiiny/jiiny.db`)

All sessions, transcripts, memories, tasks, schedules, metrics, and settings are persisted in `jiiny.db`.

## Configuring an LLM Provider

Open **Settings** in the left navigation rail and set **Base URL**, **Model**, and **API Key** (all requests are sent from Rust to `<baseUrl>/chat/completions`):

| Provider | Base URL | Example Model | API Key |
| --- | --- | --- | --- |
| **OpenAI** | `https://api.openai.com/v1` | `gpt-4o-mini` | `sk-...` |
| **DeepSeek** | `https://api.deepseek.com/v1` | `deepseek-chat` | `sk-...` |
| **Ollama (local)** | `http://localhost:11434/v1` | `qwen2.5-coder:7b` | *(leave empty or any placeholder)* |

Stored API keys are returned to the UI masked (`••••last4`). Saving Settings while the masked value is unchanged preserves the stored key.
