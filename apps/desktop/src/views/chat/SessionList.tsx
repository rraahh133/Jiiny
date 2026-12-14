import { PlusIcon, TrashIcon } from "../../components/Icons";
import { StatusChip } from "../../components/StatusChip";
import type { SessionInfo } from "../../types";
import { folderName } from "../../utils/format";

interface SessionListProps {
  sessions: SessionInfo[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
}

export function SessionList({ sessions, selectedId, onSelect, onCreate, onDelete }: SessionListProps) {
  return (
    <aside className="session-sidebar" aria-label="Sessions">
      <div className="session-sidebar-head">
        <span className="session-sidebar-title">Sessions</span>
        <button type="button" className="btn btn-primary btn-sm" onClick={onCreate}>
          <PlusIcon size={13} />
          New
        </button>
      </div>

      <div className="session-list">
        {sessions.length === 0 ? (
          <div style={{ padding: "24px 12px", textAlign: "center", fontSize: 12, color: "var(--text-muted)" }}>
            No sessions yet. Click New to select a workspace.
          </div>
        ) : (
          sessions.map((s) => (
            <div
              key={s.id}
              role="button"
              tabIndex={0}
              className={`session-item${s.id === selectedId ? " active" : ""}`}
              onClick={() => onSelect(s.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(s.id);
                }
              }}
            >
              <div className="session-item-main">
                <div className="session-item-title">{s.title}</div>
                <div className="session-item-meta">
                  <span className="mono">{folderName(s.workspace)}</span>
                  <StatusChip status={s.status} />
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon session-del"
                title="Delete session"
                aria-label={`Delete ${s.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(s.id);
                }}
              >
                <TrashIcon />
              </button>
            </div>
          ))
        )}
      </div>
    </aside>
  );
}
