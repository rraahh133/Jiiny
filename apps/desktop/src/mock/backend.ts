import type {
  EngineEvent,
  MemoryItem,
  Message,
  RunMetrics,
  Schedule,
  SessionInfo,
  Settings,
  Task,
  TaskStatus,
} from "../types";
import { clearMockTimers, runMockTurn } from "./runner";
import {
  createInitialMemories,
  createInitialMetrics,
  createInitialSchedules,
  createInitialSessions,
  createInitialTasks,
  createInitialTranscripts,
} from "./seed";

type Listener = (event: EngineEvent) => void;

const listeners = new Set<Listener>();

let storedApiKey = "sk-demo-jiiny-94f2";
let settings: Settings = {
  baseUrl: "https://api.openai.com/v1",
  apiKey: "••••94f2",
  model: "gpt-4o-mini",
  maxConcurrent: 4,
  nestedSubagents: false,
};

let sessions: SessionInfo[] = createInitialSessions();
const transcripts: Record<string, Message[]> = createInitialTranscripts();
let memories: MemoryItem[] = createInitialMemories();
let tasks: Task[] = createInitialTasks();
let schedules: Schedule[] = createInitialSchedules();
const metricsMap: Record<string, RunMetrics> = createInitialMetrics();

function uid(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}

function maskKey(key: string): string {
  const trimmed = key.trim();
  return trimmed ? `••••${trimmed.slice(-4)}` : "";
}

function emit(event: EngineEvent) {
  listeners.forEach((fn) => fn(event));
}

function runtime() {
  return { sessions, transcripts, metricsMap, uid, emit };
}

export function subscribeMockEvents(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const mockBackend = {
  async get_settings(): Promise<Settings> {
    return { ...settings };
  },
  async update_settings(args: { settings: Settings }): Promise<void> {
    const next = args.settings;
    if (next.apiKey === null || next.apiKey === "") {
      storedApiKey = "";
    } else if (!next.apiKey.startsWith("••••")) {
      storedApiKey = next.apiKey;
    }
    settings = {
      ...next,
      apiKey: storedApiKey ? maskKey(storedApiKey) : null,
    };
  },
  async create_session(args: { title?: string; workspace: string }): Promise<SessionInfo> {
    const s: SessionInfo = {
      id: uid("sess"),
      parentId: null,
      title: args.title?.trim() || "New session",
      role: null,
      workspace: args.workspace,
      status: "idle",
      createdAt: new Date().toISOString(),
    };
    sessions = [s, ...sessions];
    transcripts[s.id] = [];
    return { ...s };
  },
  async list_sessions(): Promise<SessionInfo[]> {
    return sessions.filter((s) => s.parentId === null).map((s) => ({ ...s }));
  },
  async delete_session(args: { id: string }): Promise<void> {
    clearMockTimers(args.id);
    sessions = sessions.filter((s) => s.id !== args.id && s.parentId !== args.id);
    delete transcripts[args.id];
  },
  async get_transcript(args: { id: string }): Promise<Message[]> {
    return (transcripts[args.id] ?? []).map((m) => ({ ...m }));
  },
  async send_message(args: { id: string; text: string }): Promise<void> {
    runMockTurn(runtime(), args.id, args.text);
  },
  async cancel(args: { id: string }): Promise<void> {
    clearMockTimers(args.id);
    const s = sessions.find((item) => item.id === args.id);
    if (s) s.status = "cancelled";
    emit({ type: "turnFinished", sessionId: args.id, status: "cancelled" });
  },
  async list_subagents(args: { parentId: string }): Promise<SessionInfo[]> {
    const result: SessionInfo[] = [];
    const queue = [args.parentId];
    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const s of sessions) {
        if (s.parentId === current) {
          result.push({ ...s });
          queue.push(s.id);
        }
      }
    }
    return result;
  },
  async memory_add(args: { text: string; scope?: string }): Promise<MemoryItem> {
    const item: MemoryItem = {
      id: uid("mem"),
      text: args.text,
      scope: args.scope?.trim() || null,
      createdAt: new Date().toISOString(),
    };
    memories = [item, ...memories];
    return item;
  },
  async memory_search(args: { query: string; limit: number }): Promise<MemoryItem[]> {
    const q = args.query.trim().toLowerCase();
    const filtered = q
      ? memories.filter(
          (m) => m.text.toLowerCase().includes(q) || (m.scope ?? "").toLowerCase().includes(q)
        )
      : memories;
    return filtered.slice(0, args.limit);
  },
  async memory_delete(args: { id: string }): Promise<void> {
    memories = memories.filter((m) => m.id !== args.id);
  },
  async task_create(args: { title: string; description: string }): Promise<Task> {
    const nowIso = new Date().toISOString();
    const task: Task = {
      id: uid("task"),
      title: args.title,
      description: args.description,
      status: "todo",
      sessionId: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    tasks = [task, ...tasks];
    emit({ type: "taskUpdated", task });
    return task;
  },
  async task_list(): Promise<Task[]> {
    return tasks.map((t) => ({ ...t }));
  },
  async task_update(args: { id: string; status: TaskStatus }): Promise<Task> {
    const target = tasks.find((t) => t.id === args.id);
    if (!target) throw new Error(`Task not found: ${args.id}`);
    target.status = args.status;
    target.updatedAt = new Date().toISOString();
    emit({ type: "taskUpdated", task: { ...target } });
    return { ...target };
  },
  async task_run(args: { id: string; workspace: string }): Promise<SessionInfo> {
    const target = tasks.find((t) => t.id === args.id);
    if (!target) throw new Error(`Task not found: ${args.id}`);
    const sess = await mockBackend.create_session({ title: target.title, workspace: args.workspace });
    target.status = "doing";
    target.sessionId = sess.id;
    target.updatedAt = new Date().toISOString();
    emit({ type: "taskUpdated", task: { ...target } });
    runMockTurn(runtime(), sess.id, `${target.title}\n\n${target.description}`, (ok) => {
      target.status = ok ? "done" : "failed";
      target.updatedAt = new Date().toISOString();
      emit({ type: "taskUpdated", task: { ...target } });
    });
    return sess;
  },
  async schedule_create(args: {
    name: string;
    prompt: string;
    everyMinutes: number;
    workspace: string;
  }): Promise<Schedule> {
    const item: Schedule = {
      id: uid("sched"),
      name: args.name,
      prompt: args.prompt,
      everyMinutes: args.everyMinutes,
      workspace: args.workspace,
      lastRun: null,
      nextRun: new Date(Date.now() + args.everyMinutes * 60_000).toISOString(),
    };
    schedules = [item, ...schedules];
    return item;
  },
  async schedule_list(): Promise<Schedule[]> {
    return schedules.map((s) => ({ ...s }));
  },
  async schedule_delete(args: { id: string }): Promise<void> {
    schedules = schedules.filter((s) => s.id !== args.id);
  },
  async get_metrics(args: { sessionId: string }): Promise<RunMetrics> {
    return (
      metricsMap[args.sessionId] ?? {
        sessionId: args.sessionId,
        wallMs: 0,
        promptTokens: 0,
        completionTokens: 0,
        toolCalls: 0,
        subagents: 0,
        pathConflicts: 0,
        ok: true,
      }
    );
  },
  async pick_folder(): Promise<string | null> {
    const entered = window.prompt("Workspace folder path (mock mode):", "D:\\Projects\\jiiny-demo");
    return entered && entered.trim() ? entered.trim() : null;
  },
};
