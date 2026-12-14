import type { MemoryItem, Message, RunMetrics, Schedule, SessionInfo, Task } from "../types";

const now = Date.now();
const iso = (offsetMs: number) => new Date(now + offsetMs).toISOString();

export const DEMO_ROOT_ID = "sess-demo-root";
export const DEMO_SUB_A_ID = "sess-demo-sub-a";
export const DEMO_SUB_B_ID = "sess-demo-sub-b";

export function createInitialSessions(): SessionInfo[] {
  return [
    {
      id: DEMO_ROOT_ID,
      parentId: null,
      title: "Audit orchestrator scheduler",
      role: null,
      workspace: "D:\\Projects\\jiiny-demo",
      status: "done",
      createdAt: iso(-1800_000),
    },
    {
      id: DEMO_SUB_A_ID,
      parentId: DEMO_ROOT_ID,
      title: "Inspect scheduler loop and retry bounds",
      role: "Code Researcher",
      workspace: "D:\\Projects\\jiiny-demo",
      status: "done",
      createdAt: iso(-1740_000),
    },
    {
      id: DEMO_SUB_B_ID,
      parentId: DEMO_ROOT_ID,
      title: "Verify path claim contention tests",
      role: "Test Verifier",
      workspace: "D:\\Projects\\jiiny-demo",
      status: "done",
      createdAt: iso(-1720_000),
    },
  ];
}

export function createInitialTranscripts(): Record<string, Message[]> {
  return {
    [DEMO_ROOT_ID]: [
      {
        id: "msg-1",
        sessionId: DEMO_ROOT_ID,
        role: "user",
        content: "Review the task scheduler and check whether concurrent subagents respect path claims.",
        toolCalls: null,
        toolCallId: null,
        createdAt: iso(-1790_000),
      },
      {
        id: "msg-2",
        sessionId: DEMO_ROOT_ID,
        role: "assistant",
        content: "",
        toolCalls: [
          {
            id: "call-seed-1",
            name: "list_dir",
            arguments: JSON.stringify({ path: "src/orchestrator" }),
          },
        ],
        toolCallId: null,
        createdAt: iso(-1780_000),
      },
      {
        id: "msg-3",
        sessionId: DEMO_ROOT_ID,
        role: "tool",
        content: "scheduler.rs\nclaims.rs\nrunner.rs\nmod.rs",
        toolCalls: null,
        toolCallId: "call-seed-1",
        createdAt: iso(-1778_000),
      },
      {
        id: "msg-4",
        sessionId: DEMO_ROOT_ID,
        role: "assistant",
        content: [
          "Completed the audit with two delegated subagents (`Code Researcher` and `Test Verifier`).",
          "",
          "**Key findings:**",
          "- `claims.rs` rejects overlapping write claims and emits `pathConflict` before modifying disk.",
          "- Concurrency stays bounded by the semaphore configured in `maxConcurrent`.",
          "- Cleanup runs on turn exit, including `cancelled` turns.",
          "",
          "```rust",
          "let _permit = semaphore.acquire_owned().await?;",
          "claims.claim(&session_id, &paths)?;",
          "```",
        ].join("\n"),
        toolCalls: null,
        toolCallId: null,
        createdAt: iso(-1700_000),
      },
    ],
    [DEMO_SUB_A_ID]: [
      {
        id: "msg-sub-a-1",
        sessionId: DEMO_SUB_A_ID,
        role: "user",
        content: "Inspect scheduler loop and retry bounds in src/orchestrator/scheduler.rs",
        toolCalls: null,
        toolCallId: null,
        createdAt: iso(-1740_000),
      },
      {
        id: "msg-sub-a-2",
        sessionId: DEMO_SUB_A_ID,
        role: "assistant",
        content: "Verified `scheduler.rs`: interval ticks use `everyMinutes` and persist `lastRun` before starting a turn.",
        toolCalls: null,
        toolCallId: null,
        createdAt: iso(-1725_000),
      },
    ],
    [DEMO_SUB_B_ID]: [
      {
        id: "msg-sub-b-1",
        sessionId: DEMO_SUB_B_ID,
        role: "user",
        content: "Verify path claim contention tests",
        toolCalls: null,
        toolCallId: null,
        createdAt: iso(-1720_000),
      },
      {
        id: "msg-sub-b-2",
        sessionId: DEMO_SUB_B_ID,
        role: "assistant",
        content: "All 6 contention unit tests pass; duplicate claims return `Conflict` without mutating state.",
        toolCalls: null,
        toolCallId: null,
        createdAt: iso(-1705_000),
      },
    ],
  };
}

export function createInitialMemories(): MemoryItem[] {
  return [
    {
      id: "mem-1",
      text: "Project uses OpenAI-compatible /chat/completions endpoint with streaming tool calls.",
      scope: "architecture",
      createdAt: iso(-86400_000),
    },
    {
      id: "mem-2",
      text: "Exclusive write claims release automatically when a session turn finishes or is cancelled.",
      scope: "orchestra",
      createdAt: iso(-43200_000),
    },
  ];
}

export function createInitialTasks(): Task[] {
  return [
    {
      id: "task-1",
      title: "Benchmark multi-agent throughput",
      description: "Run 3 parallel workers on sample workspace and collect wall time + token metrics.",
      status: "todo",
      sessionId: null,
      createdAt: iso(-7200_000),
      updatedAt: iso(-7200_000),
    },
    {
      id: "task-2",
      title: "Audit orchestrator scheduler",
      description: "Check semaphore fairness and path conflict handling across subagents.",
      status: "done",
      sessionId: DEMO_ROOT_ID,
      createdAt: iso(-3600_000),
      updatedAt: iso(-1700_000),
    },
  ];
}

export function createInitialSchedules(): Schedule[] {
  return [
    {
      id: "sched-1",
      name: "Workspace health check",
      prompt: "Run cargo test --lib and summarize any regressions.",
      everyMinutes: 60,
      workspace: "D:\\Projects\\jiiny-demo",
      lastRun: iso(-2400_000),
      nextRun: iso(1200_000),
    },
  ];
}

export function createInitialMetrics(): Record<string, RunMetrics> {
  return {
    [DEMO_ROOT_ID]: {
      sessionId: DEMO_ROOT_ID,
      wallMs: 4820,
      promptTokens: 2140,
      completionTokens: 618,
      toolCalls: 3,
      subagents: 2,
      pathConflicts: 1,
      ok: true,
    },
  };
}
