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
    <div ref={wrapRef} style={{ position: "relative" }}>
      <button
        type="button"
        className="btn btn-sm"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <ActivityIcon size={14} />
        Run metrics
      </button>

      {open ? (
        <div className="metrics-popover" role="dialog" aria-label="Run metrics">
          <div className="metrics-title">
            <span>Run metrics</span>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={load}
              title="Refresh metrics"
              disabled={loading}
            >
              <RefreshIcon size={13} />
            </button>
          </div>

          {err ? (
            <div style={{ color: "var(--err)", fontSize: 12 }}>{err}</div>
          ) : loading && !metrics ? (
            <div style={{ color: "var(--text-muted)", fontSize: 12 }}>Loading...</div>
          ) : metrics ? (
            <div className="metrics-grid">
              <div className="metric-cell">
                <div className="metric-label">Wall time</div>
                <div className="metric-value">{formatDuration(metrics.wallMs)}</div>
              </div>
              <div className="metric-cell">
                <div className="metric-label">Status</div>
                <div className="metric-value" style={{ color: metrics.ok ? "var(--ok)" : "var(--err)" }}>
                  {metrics.ok ? "OK" : "Error"}
                </div>
              </div>
              <div className="metric-cell">
                <div className="metric-label">Prompt tokens</div>
                <div className="metric-value">{metrics.promptTokens.toLocaleString()}</div>
              </div>
              <div className="metric-cell">
                <div className="metric-label">Completion</div>
                <div className="metric-value">{metrics.completionTokens.toLocaleString()}</div>
              </div>
              <div className="metric-cell">
                <div className="metric-label">Tool calls</div>
                <div className="metric-value">{metrics.toolCalls}</div>
              </div>
              <div className="metric-cell">
                <div className="metric-label">Subagents</div>
                <div className="metric-value">{metrics.subagents}</div>
              </div>
              <div className="metric-cell" style={{ gridColumn: "1 / -1" }}>
                <div className="metric-label">Path conflicts</div>
                <div
                  className="metric-value"
                  style={{ color: metrics.pathConflicts > 0 ? "var(--warn)" : "var(--text-primary)" }}
                >
                  {metrics.pathConflicts}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
