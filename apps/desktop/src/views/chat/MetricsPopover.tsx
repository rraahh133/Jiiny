import { useEffect, useRef, useState } from "react";
import { api } from "../../api";
import { ActivityIcon, RefreshIcon } from "../../components/Icons";
import type { RunMetrics } from "../../types";
import { formatDuration } from "../../utils/format";

export function MetricsPopover({ sessionId }: { sessionId: string }) {
  const [open, setOpen] = useState(false);
  const [metrics, setMetrics] = useState<RunMetrics | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const load = async () => {
    setLoading(true);
    setErr(null);
    try {
      const data = await api.getMetrics(sessionId);
      setMetrics(data);
    } catch (e) {
      setErr(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) load();
  }, [open, sessionId]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  return (
    <div ref={wrapRef} className="metrics-wrap">
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <ActivityIcon size={14} />
        Metrics
      </button>

      {open ? (
        <div className="metrics-popover glass" role="dialog" aria-label="Run metrics">
          <div className="metrics-head">
            <span className="eyebrow-pill">Run Metrics</span>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={load}
              title="Refresh metrics"
              aria-label="Refresh metrics"
              disabled={loading}
            >
              <RefreshIcon size={13} />
            </button>
          </div>

          {err ? (
            <div style={{ color: "var(--text-coral-strong)", fontSize: 12.5 }}>{err}</div>
          ) : loading && !metrics ? (
            <div className="loading-note">Loading metrics...</div>
          ) : metrics ? (
            <div className="metrics-grid">
              <div className="metric-cell stat-block">
                <div className="stat-number">{formatDuration(metrics.wallMs)}</div>
                <div className="stat-label">Wall Time</div>
              </div>
              <div className="metric-cell stat-block">
                <div className={`stat-number${metrics.ok ? " stat-success" : " stat-coral"}`}>
                  {metrics.ok ? "OK" : "ERR"}
                </div>
                <div className="stat-label">Status</div>
              </div>
              <div className="metric-cell stat-block">
                <div className="stat-number">{metrics.promptTokens.toLocaleString()}</div>
                <div className="stat-label">Prompt Tok</div>
              </div>
              <div className="metric-cell stat-block">
                <div className="stat-number">{metrics.completionTokens.toLocaleString()}</div>
                <div className="stat-label">Output Tok</div>
              </div>
              <div className="metric-cell stat-block">
                <div className="stat-number">{metrics.toolCalls}</div>
                <div className="stat-label">Tool Calls</div>
              </div>
              <div className="metric-cell stat-block">
                <div className="stat-number">{metrics.subagents}</div>
                <div className="stat-label">Subagents</div>
              </div>
              <div className="metric-cell stat-block" style={{ gridColumn: "1 / -1" }}>
                <div className={`stat-number${metrics.pathConflicts > 0 ? " stat-coral" : ""}`}>
                  {metrics.pathConflicts}
                </div>
                <div className="stat-label">Path Conflicts</div>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
