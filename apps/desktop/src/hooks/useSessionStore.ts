import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { useEngineEvents } from "../events";
import type {
  EngineEvent,
  LiveToolCall,
  Message,
  PathConflictRecord,
  SessionInfo,
  Task,
} from "../types";

export function useSessionStore(reportError: (message: string) => void) {
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [transcripts, setTranscripts] = useState<Record<string, Message[]>>({});
  const [streamingBySession, setStreamingBySession] = useState<Record<string, string>>({});
  const [liveToolsBySession, setLiveToolsBySession] = useState<Record<string, LiveToolCall[]>>({});
  const [subagentsByParent, setSubagentsByParent] = useState<Record<string, SessionInfo[]>>({});
  const [claims, setClaims] = useState<Record<string, string[]>>({});
  const [conflicts, setConflicts] = useState<PathConflictRecord[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);

  const refreshTranscript = useCallback(
    async (sessionId: string) => {
      try {
        const msgs = await api.getTranscript(sessionId);
        setTranscripts((prev) => ({ ...prev, [sessionId]: msgs }));
      } catch (e) {
        reportError(String(e));
      }
    },
    [reportError]
  );

  const refreshSubagents = useCallback(
    async (parentId: string) => {
      try {
        const list = await api.listSubagents(parentId);
        setSubagentsByParent((prev) => ({ ...prev, [parentId]: list }));
      } catch (e) {
        reportError(String(e));
      }
    },
    [reportError]
  );

  useEffect(() => {
    api
      .listSessions()
      .then((list) => {
        setSessions(list);
        if (list.length > 0) setSelectedSessionId((cur) => cur ?? list[0].id);
      })
      .catch((e) => reportError(String(e)));

    api
      .taskList()
      .then(setTasks)
      .catch((e) => reportError(String(e)));
  }, [reportError]);

  useEffect(() => {
    if (!selectedSessionId) return;
    refreshTranscript(selectedSessionId);
    refreshSubagents(selectedSessionId);
  }, [selectedSessionId, refreshTranscript, refreshSubagents]);

  useEngineEvents((event: EngineEvent) => {
    switch (event.type) {
      case "turnStarted":
        setSessions((prev) =>
          prev.map((s) => (s.id === event.sessionId ? { ...s, status: "running" } : s))
        );
        setStreamingBySession((prev) => ({ ...prev, [event.sessionId]: "" }));
        setLiveToolsBySession((prev) => ({ ...prev, [event.sessionId]: [] }));
        refreshTranscript(event.sessionId);
        break;

      case "textDelta":
        setStreamingBySession((prev) => ({
          ...prev,
          [event.sessionId]: (prev[event.sessionId] ?? "") + event.text,
        }));
        break;

      case "toolCall":
        setLiveToolsBySession((prev) => ({
          ...prev,
          [event.sessionId]: [
            ...(prev[event.sessionId] ?? []),
            {
              callId: event.callId,
              name: event.name,
              arguments: event.arguments,
              status: "running",
              output: "",
            },
          ],
        }));
        break;

      case "toolResult":
        setLiveToolsBySession((prev) => ({
          ...prev,
          [event.sessionId]: (prev[event.sessionId] ?? []).map((t) =>
            t.callId === event.callId
              ? { ...t, status: event.ok ? "ok" : "error", output: event.output }
              : t
          ),
        }));
        break;

      case "turnFinished":
        setSessions((prev) =>
          prev.map((s) => (s.id === event.sessionId ? { ...s, status: event.status } : s))
        );
        setStreamingBySession((prev) => ({ ...prev, [event.sessionId]: "" }));
        setLiveToolsBySession((prev) => ({ ...prev, [event.sessionId]: [] }));
        setClaims((prev) => {
          const next = { ...prev };
          delete next[event.sessionId];
          return next;
        });
        refreshTranscript(event.sessionId);
        if (selectedSessionId) refreshSubagents(selectedSessionId);
        break;

      case "subagentSpawned": {
        if (selectedSessionId) refreshSubagents(selectedSessionId);
        setSubagentsByParent((prev) => {
          const current = prev[event.parentId] ?? [];
          if (current.some((s) => s.id === event.childId)) return prev;
          const parentSess = sessions.find((s) => s.id === event.parentId);
          return {
            ...prev,
            [event.parentId]: [
              ...current,
              {
                id: event.childId,
                parentId: event.parentId,
                title: event.task,
                role: event.role,
                workspace: parentSess?.workspace ?? "",
                status: "running",
                createdAt: new Date().toISOString(),
              },
            ],
          };
        });
        break;
      }

      case "subagentFinished":
        setClaims((prev) => {
          const next = { ...prev };
          delete next[event.childId];
          return next;
        });
        if (selectedSessionId) refreshSubagents(selectedSessionId);
        break;

      case "pathsClaimed":
        setClaims((prev) => ({
          ...prev,
          [event.sessionId]: Array.from(
            new Set([...(prev[event.sessionId] ?? []), ...event.paths])
          ),
        }));
        break;

      case "pathConflict":
        setConflicts((prev) => [
          ...prev.slice(-24),
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            sessionId: event.sessionId,
            paths: event.paths,
            heldBy: event.heldBy,
            at: new Date().toISOString(),
          },
        ]);
        break;

      case "taskUpdated":
        setTasks((prev) => {
          const exists = prev.some((t) => t.id === event.task.id);
          return exists
            ? prev.map((t) => (t.id === event.task.id ? event.task : t))
            : [event.task, ...prev];
        });
        break;

      case "error":
        reportError(event.message);
        break;
    }
  });

  return {
    sessions,
    setSessions,
    selectedSessionId,
    setSelectedSessionId,
    transcripts,
    streamingBySession,
    liveToolsBySession,
    subagentsByParent,
    claims,
    conflicts,
    tasks,
    setTasks,
    refreshTranscript,
    refreshSubagents,
  };
}
