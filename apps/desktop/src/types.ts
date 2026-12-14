export type SessionStatus = "idle" | "running" | "done" | "failed" | "cancelled";
export type MessageRole = "user" | "assistant" | "tool" | "system";
export type TaskStatus = "todo" | "doing" | "done" | "failed";
export type NavTab = "chat" | "orchestra" | "board" | "memory" | "schedules" | "settings";
export type ThemeMode = "dark" | "light";

export interface Settings {
  baseUrl: string;
  apiKey: string | null;
  model: string;
  maxConcurrent: number;
  nestedSubagents: boolean;
}

export interface SessionInfo {
  id: string;
  parentId: string | null;
  title: string;
  role: string | null;
  workspace: string;
  status: SessionStatus;
  createdAt: string;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: string;
}

export interface Message {
  id: string;
  sessionId: string;
  role: MessageRole;
  content: string;
  toolCalls: ToolCall[] | null;
  toolCallId: string | null;
  createdAt: string;
}

export interface MemoryItem {
  id: string;
  text: string;
  scope: string | null;
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  sessionId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Schedule {
  id: string;
  name: string;
  prompt: string;
  everyMinutes: number;
  workspace: string;
  lastRun: string | null;
  nextRun: string;
}

export interface RunMetrics {
  sessionId: string;
  wallMs: number;
  promptTokens: number;
  completionTokens: number;
  toolCalls: number;
  subagents: number;
  pathConflicts: number;
  ok: boolean;
}

export type EngineEvent =
  | { type: "turnStarted"; sessionId: string }
  | { type: "textDelta"; sessionId: string; text: string }
  | { type: "toolCall"; sessionId: string; callId: string; name: string; arguments: string }
  | { type: "toolResult"; sessionId: string; callId: string; ok: boolean; output: string }
  | { type: "turnFinished"; sessionId: string; status: "done" | "failed" | "cancelled" }
  | { type: "subagentSpawned"; parentId: string; childId: string; role: string; task: string }
  | { type: "subagentFinished"; parentId: string; childId: string; ok: boolean; summary: string }
  | { type: "pathsClaimed"; sessionId: string; paths: string[] }
  | { type: "pathConflict"; sessionId: string; paths: string[]; heldBy: string }
  | { type: "taskUpdated"; task: Task }
  | { type: "error"; sessionId: string | null; message: string };

export interface LiveToolCall {
  callId: string;
  name: string;
  arguments: string;
  status: "running" | "ok" | "error";
  output: string;
}

export interface PathConflictRecord {
  id: string;
  sessionId: string;
  paths: string[];
  heldBy: string;
  at: string;
}
