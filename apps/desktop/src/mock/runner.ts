import type { EngineEvent, Message, RunMetrics, SessionInfo } from "../types";

export interface MockRuntime {
  sessions: SessionInfo[];
  transcripts: Record<string, Message[]>;
  metricsMap: Record<string, RunMetrics>;
  uid: (prefix: string) => string;
  emit: (event: EngineEvent) => void;
}

const timers = new Map<string, number[]>();

function scheduleStep(sessionId: string, delayMs: number, fn: () => void) {
  const list = timers.get(sessionId) ?? [];
  list.push(window.setTimeout(fn, delayMs));
  timers.set(sessionId, list);
}

export function clearMockTimers(sessionId: string) {
  const list = timers.get(sessionId);
  if (list) {
    list.forEach((id) => window.clearTimeout(id));
    timers.delete(sessionId);
  }
}

export function runMockTurn(
  rt: MockRuntime,
  sessionId: string,
  prompt: string,
  onDone?: (ok: boolean) => void
) {
  const session = rt.sessions.find((s) => s.id === sessionId);
  if (!session) return;

  clearMockTimers(sessionId);
  const start = Date.now();
  session.status = "running";
  const list = (rt.transcripts[sessionId] ??= []);
  list.push({
    id: rt.uid("msg"),
    sessionId,
    role: "user",
    content: prompt,
    toolCalls: null,
    toolCallId: null,
    createdAt: new Date().toISOString(),
  });

  rt.emit({ type: "turnStarted", sessionId });

  const callId = rt.uid("call");
  const childId = rt.uid("sub");
  const child2Id = rt.uid("sub");
  const toolArgs = JSON.stringify({ pattern: prompt.slice(0, 32), path: "src" });

  scheduleStep(sessionId, 320, () => {
    rt.emit({ type: "toolCall", sessionId, callId, name: "search", arguments: toolArgs });
  });

  scheduleStep(sessionId, 780, () => {
    const output = "src/engine.rs:42 matched\nsrc/claims.rs:19 matched";
    rt.emit({ type: "toolResult", sessionId, callId, ok: true, output });
    list.push({
      id: rt.uid("msg"),
      sessionId,
      role: "assistant",
      content: "",
      toolCalls: [{ id: callId, name: "search", arguments: toolArgs }],
      toolCallId: null,
      createdAt: new Date().toISOString(),
    });
    list.push({
      id: rt.uid("msg"),
      sessionId,
      role: "tool",
      content: output,
      toolCalls: null,
      toolCallId: callId,
      createdAt: new Date().toISOString(),
    });
  });

  scheduleStep(sessionId, 1150, () => {
    const childTask = `Analyze workspace files for: ${prompt.slice(0, 48)}`;
    rt.sessions.push({
      id: childId,
      parentId: sessionId,
      title: childTask,
      role: "Code Analyst",
      workspace: session.workspace,
      status: "running",
      createdAt: new Date().toISOString(),
    });
    rt.transcripts[childId] = [
      {
        id: rt.uid("msg"),
        sessionId: childId,
        role: "user",
        content: childTask,
        toolCalls: null,
        toolCallId: null,
        createdAt: new Date().toISOString(),
      },
    ];
    rt.emit({ type: "subagentSpawned", parentId: sessionId, childId, role: "Code Analyst", task: childTask });
    rt.emit({ type: "pathsClaimed", sessionId: childId, paths: ["src/engine.rs", "src/claims.rs"] });

    const verifierTask = "Cross-check invariants and conflict guards";
    rt.sessions.push({
      id: child2Id,
      parentId: sessionId,
      title: verifierTask,
      role: "Verifier",
      workspace: session.workspace,
      status: "running",
      createdAt: new Date().toISOString(),
    });
    rt.transcripts[child2Id] = [
      {
        id: rt.uid("msg"),
        sessionId: child2Id,
        role: "user",
        content: verifierTask,
        toolCalls: null,
        toolCallId: null,
        createdAt: new Date().toISOString(),
      },
    ];
    rt.emit({ type: "subagentSpawned", parentId: sessionId, childId: child2Id, role: "Verifier", task: verifierTask });
  });

  scheduleStep(sessionId, 1650, () => {
    rt.emit({ type: "pathConflict", sessionId: child2Id, paths: ["src/claims.rs"], heldBy: childId });
  });

  scheduleStep(sessionId, 2200, () => {
    const finishChild = (id: string, summary: string) => {
      const c = rt.sessions.find((s) => s.id === id);
      if (c) c.status = "done";
      rt.transcripts[id]?.push({
        id: rt.uid("msg"),
        sessionId: id,
        role: "assistant",
        content: summary,
        toolCalls: null,
        toolCallId: null,
        createdAt: new Date().toISOString(),
      });
      rt.emit({ type: "subagentFinished", parentId: sessionId, childId: id, ok: true, summary });
    };
    finishChild(childId, "Inspected `src/engine.rs` and confirmed clean isolation.");
    finishChild(child2Id, "Detected path conflict on `src/claims.rs` and waited safely.");
  });

  const chunks = [
    "I ran `search` on your workspace and delegated two subagents (**Code Analyst** and **Verifier**).\n\n",
    "**Summary:**\n",
    "- Found relevant modules in `src/engine.rs` and `src/claims.rs`.\n",
    "- Detected and resolved 1 write-claim conflict cleanly.\n\n",
    "```ts\nconst status = \"ready\";\nconsole.log(\"Jiiny Kroombox mock turn complete\", status);\n```",
  ];

  chunks.forEach((chunk, index) => {
    scheduleStep(sessionId, 2550 + index * 240, () => {
      rt.emit({ type: "textDelta", sessionId, text: chunk });
    });
  });

  scheduleStep(sessionId, 2550 + chunks.length * 240 + 180, () => {
    session.status = "done";
    list.push({
      id: rt.uid("msg"),
      sessionId,
      role: "assistant",
      content: chunks.join(""),
      toolCalls: null,
      toolCallId: null,
      createdAt: new Date().toISOString(),
    });
    const prev = rt.metricsMap[sessionId];
    rt.metricsMap[sessionId] = {
      sessionId,
      wallMs: (prev?.wallMs ?? 0) + (Date.now() - start),
      promptTokens: (prev?.promptTokens ?? 0) + 640 + prompt.length * 2,
      completionTokens: (prev?.completionTokens ?? 0) + 215,
      toolCalls: (prev?.toolCalls ?? 0) + 1,
      subagents: (prev?.subagents ?? 0) + 2,
      pathConflicts: (prev?.pathConflicts ?? 0) + 1,
      ok: true,
    };
    rt.emit({ type: "turnFinished", sessionId, status: "done" });
    onDone?.(true);
  });
}
