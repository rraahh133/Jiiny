import { invoke } from "@tauri-apps/api/core";
import { mockBackend } from "./mock/backend";
import type {
  MemoryItem,
  Message,
  RunMetrics,
  Schedule,
  SessionInfo,
  Settings,
  Task,
  TaskStatus,
} from "./types";

declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown;
  }
}

export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window && window.__TAURI_INTERNALS__ !== undefined;
}

function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (isTauri()) {
    return invoke<T>(cmd, args);
  }
  const fn = (mockBackend as unknown as Record<string, (a?: Record<string, unknown>) => Promise<unknown>>)[cmd];
  if (!fn) {
    return Promise.reject(new Error(`Unknown mock command: ${cmd}`));
  }
  return fn(args) as Promise<T>;
}

export const api = {
  getSettings: () => call<Settings>("get_settings"),
  updateSettings: (settings: Settings) => call<void>("update_settings", { settings }),

  createSession: (workspace: string, title?: string) =>
    call<SessionInfo>("create_session", title ? { title, workspace } : { workspace }),
  listSessions: () => call<SessionInfo[]>("list_sessions"),
  deleteSession: (id: string) => call<void>("delete_session", { id }),
  getTranscript: (id: string) => call<Message[]>("get_transcript", { id }),
  sendMessage: (id: string, text: string) => call<void>("send_message", { id, text }),
  cancel: (id: string) => call<void>("cancel", { id }),
  listSubagents: (parentId: string) => call<SessionInfo[]>("list_subagents", { parentId }),

  memoryAdd: (text: string, scope?: string) =>
    call<MemoryItem>("memory_add", scope ? { text, scope } : { text }),
  memorySearch: (query: string, limit = 50) =>
    call<MemoryItem[]>("memory_search", { query, limit }),
  memoryDelete: (id: string) => call<void>("memory_delete", { id }),

  taskCreate: (title: string, description: string) =>
    call<Task>("task_create", { title, description }),
  taskList: () => call<Task[]>("task_list"),
  taskUpdate: (id: string, status: TaskStatus) => call<Task>("task_update", { id, status }),
  taskRun: (id: string, workspace: string) => call<SessionInfo>("task_run", { id, workspace }),

  scheduleCreate: (name: string, prompt: string, everyMinutes: number, workspace: string) =>
    call<Schedule>("schedule_create", { name, prompt, everyMinutes, workspace }),
  scheduleList: () => call<Schedule[]>("schedule_list"),
  scheduleDelete: (id: string) => call<void>("schedule_delete", { id }),

  getMetrics: (sessionId: string) => call<RunMetrics>("get_metrics", { sessionId }),
  pickFolder: () => call<string | null>("pick_folder"),
};
