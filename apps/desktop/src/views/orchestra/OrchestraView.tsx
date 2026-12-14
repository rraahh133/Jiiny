import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../../api";
import { EmptyState } from "../../components/EmptyState";
import { OrchestraIcon, RefreshIcon } from "../../components/Icons";
import { StatusChip } from "../../components/StatusChip";
import type {
  LiveToolCall,
  Message,
  PathConflictRecord,
  RunMetrics,
  SessionInfo,
} from "../../types";
import { formatDuration } from "../../utils/format";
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
  const [metrics, setMetrics] = useState<RunMetrics | null>(null);

  const loadMetrics = useCallback((sessionId: string) => {
    api
      .getMetrics(sessionId)
      .then((m) => setMetrics(m))
      .catch(() => setMetrics(null));
  }, []);

  useEffect(() => {
    if (!selectedSession) {
      setFocusedId(null);
      setMetrics(null);
      return;
    }
    const validIds = new Set([selectedSession.id, ...subagents.map((s) => s.id)]);
    if (!focusedId || !validIds.has(focusedId)) {
      setFocusedId(selectedSession.id);
    }
  }, [selectedSession?.id, subagents, focusedId]);

  useEffect(() => {
    if (!selectedSession) return;
    loadMetrics(selectedSession.id);
  }, [selectedSession?.id, selectedSession?.status, subagents.length, conflicts.length, loadMetrics]);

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

  const totalTokens = metrics ? metrics.promptTokens + metrics.completionTokens : 0;
  const subagentCount = Math.max(metrics?.subagents ?? 0, subagents.length);
  const conflictCount = Math.max(metrics?.pathConflicts ?? 0, relevantConflicts.length);

  return (
    <div className="orchestra-shell">
      <header className="top-bar glass">
        <div className="top-bar-info">
          <h1 className="top-bar-title">Orchestra</h1>
          <p className="top-bar-meta">
            {selectedSession ? selectedSession.workspace : "live agent hierarchy & exclusive write claims"}
          </p>
        </div>

        <div className="top-bar-actions">
          <select
            className="select orchestra-select"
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
              className="btn btn-secondary btn-sm"
              onClick={() => {
                onRefreshSubagents(selectedSession.id);
                loadMetrics(selectedSession.id);
              }}
            >
              <RefreshIcon size={13} />
              Refresh
            </button>
          ) : null}
        </div>
      </header>

      {selectedSession ? (
        <>
          <section className="orchestra-stats" aria-label="Session metrics">
            <div className="stat-block">
              <div className="stat-number">{metrics ? formatDuration(metrics.wallMs) : "0 ms"}</div>
              <div className="stat-label">Wall Time</div>
            </div>
            <div className="stat-block">
              <div className="stat-number">{totalTokens.toLocaleString()}</div>
              <div className="stat-label">Tokens</div>
            </div>
            <div className="stat-block">
              <div className="stat-number">{metrics?.toolCalls ?? 0}</div>
              <div className="stat-label">Tool Calls</div>
            </div>
            <div className="stat-block">
              <div className="stat-number">{subagentCount}</div>
              <div className="stat-label">Subagents</div>
            </div>
            <div className="stat-block">
              <div className={`stat-number${conflictCount > 0 ? " stat-coral" : ""}`}>
                {conflictCount}
              </div>
              <div className="stat-label">Conflicts</div>
            </div>
          </section>

          <div className="orchestra-split">
            <div className="orchestra-graph-pane">
              <div className="orchestra-graph-head">
                <span className="eyebrow-pill">Subagents</span>
                <span className="eyebrow">{allNodes.length} active nodes</span>
              </div>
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
                      <div className="orchestra-detail-title">
                        {focusedNode.parentId ? focusedNode.role || "Subagent" : "Coordinator"}
                      </div>
                      <div className="orchestra-detail-sub">{focusedNode.title}</div>
                    </div>
                    <StatusChip status={focusedNode.status} />
                  </div>

                  <MessageList
                    messages={transcript}
                    streamingText={streamingBySession[focusedNode.id] ?? ""}
                    liveTools={liveToolsBySession[focusedNode.id] ?? []}
                    isRunning={focusedNode.status === "running"}
                    compact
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
          icon={<OrchestraIcon size={22} />}
          title="No session to inspect"
          description="Create a session in Chat to inspect delegated subagents and exclusive write claims."
        />
      )}
    </div>
  );
}
