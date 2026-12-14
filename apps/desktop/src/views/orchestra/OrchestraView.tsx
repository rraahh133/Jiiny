import { useEffect, useMemo, useState } from "react";
import { api } from "../../api";
import { EmptyState } from "../../components/EmptyState";
import { OrchestraIcon, RefreshIcon } from "../../components/Icons";
import { StatusChip } from "../../components/StatusChip";
import type { LiveToolCall, Message, PathConflictRecord, SessionInfo } from "../../types";
import { MessageList } from "../chat/MessageList";
import { AgentGraph } from "./AgentGraph";
import { ClaimsStrip } from "./ClaimsStrip";

interface OrchestraViewProps {
  sessions: SessionInfo[];
  selectedSession: SessionInfo | null;
  subagents: SessionInfo[];
  claims: Record<string, string[]>;
  conflicts: PathConflictRecord[];
  streamingBySession: Record<string, string>;
  liveToolsBySession: Record<string, LiveToolCall[]>;
  onSelectRootSession: (id: string) => void;
  onRefreshSubagents: (parentId: string) => void;
}

export function OrchestraView({
  sessions,
  selectedSession,
  subagents,
  claims,
  conflicts,
  streamingBySession,
  liveToolsBySession,
  onSelectRootSession,
  onRefreshSubagents,
}: OrchestraViewProps) {
  const [focusedId, setFocusedId] = useState<string | null>(selectedSession?.id ?? null);
  const [transcript, setTranscript] = useState<Message[]>([]);

  useEffect(() => {
    if (!selectedSession) {
      setFocusedId(null);
      return;
    }
    const validIds = new Set([selectedSession.id, ...subagents.map((s) => s.id)]);
    if (!focusedId || !validIds.has(focusedId)) {
      setFocusedId(selectedSession.id);
    }
  }, [selectedSession?.id, subagents, focusedId]);

  useEffect(() => {
    if (!focusedId) {
      setTranscript([]);
      return;
    }
    let cancelled = false;
    api
      .getTranscript(focusedId)
      .then((msgs) => {
        if (!cancelled) setTranscript(msgs);
      })
      .catch(() => {
        if (!cancelled) setTranscript([]);
      });
    return () => {
      cancelled = true;
    };
  }, [focusedId, subagents]);

  const allNodes = useMemo(
    () => (selectedSession ? [selectedSession, ...subagents] : []),
    [selectedSession, subagents]
  );

  const focusedNode = allNodes.find((n) => n.id === focusedId) ?? selectedSession;

  const sessionLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const n of allNodes) {
      map[n.id] = n.parentId ? n.role || "Subagent" : "Coordinator";
    }
    return map;
  }, [allNodes]);

  const treeIds = useMemo(() => new Set(allNodes.map((n) => n.id)), [allNodes]);
  const relevantClaims = useMemo(() => {
    const out: Record<string, string[]> = {};
    for (const [sid, paths] of Object.entries(claims)) {
      if (treeIds.has(sid)) out[sid] = paths;
    }
    return out;
  }, [claims, treeIds]);

  const relevantConflicts = useMemo(
    () => conflicts.filter((c) => treeIds.has(c.sessionId) || treeIds.has(c.heldBy)),
    [conflicts, treeIds]
  );

  return (
    <div className="orchestra-shell">
      <header className="page-header">
        <div>
          <h1 className="page-title">Orchestra</h1>
          <p className="page-subtitle">Live agent hierarchy, transcripts, and exclusive write claims</p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <select
            className="select"
            style={{ width: 240 }}
            value={selectedSession?.id ?? ""}
            onChange={(e) => onSelectRootSession(e.target.value)}
            aria-label="Select parent session"
          >
            {sessions.length === 0 ? <option value="">No sessions</option> : null}
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>

          {selectedSession ? (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onRefreshSubagents(selectedSession.id)}
            >
              <RefreshIcon size={13} />
              Refresh
            </button>
          ) : null}
        </div>
      </header>

      {selectedSession ? (
        <>
          <div className="orchestra-split">
            <div className="orchestra-graph-pane">
              <AgentGraph
                root={selectedSession}
                subagents={subagents}
                selectedId={focusedNode?.id ?? selectedSession.id}
                onSelect={setFocusedId}
              />
            </div>

            <div className="orchestra-detail-pane">
              {focusedNode ? (
                <>
                  <div className="orchestra-detail-head">
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                        {focusedNode.parentId ? focusedNode.role || "Subagent" : "Coordinator"}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{focusedNode.title}</div>
                    </div>
                    <StatusChip status={focusedNode.status} />
                  </div>

                  <MessageList
                    messages={transcript}
                    streamingText={streamingBySession[focusedNode.id] ?? ""}
                    liveTools={liveToolsBySession[focusedNode.id] ?? []}
                    isRunning={focusedNode.status === "running"}
                    emptyTitle="No messages yet"
                    emptyDescription="This agent has not produced transcript messages yet."
                  />
                </>
              ) : null}
            </div>
          </div>

          <ClaimsStrip
            claims={relevantClaims}
            conflicts={relevantConflicts}
            sessionLabels={sessionLabels}
          />
        </>
      ) : (
        <EmptyState
          icon={<OrchestraIcon size={30} />}
          title="No session to inspect"
          description="Create a session in Chat to view delegated subagents and path claims here."
        />
      )}
    </div>
  );
}
