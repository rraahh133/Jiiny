import { PlusIcon, TrashIcon } from "../../components/Icons";
import { HomeIcon } from "../home/HomeIcons";
import { ServerStack } from "../home/illustrations";
import { StatusChip } from "../../components/StatusChip";
import type { SessionInfo } from "../../types";
import { folderName } from "../../utils/format";

interface SessionListProps {
  sessions: SessionInfo[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
  onGoHome: () => void;
  homeActive: boolean;
}

export function SessionList({ sessions, selectedId, onSelect, onCreate, onDelete, onGoHome, homeActive }: SessionListProps) {
  return (
    <aside className="session-sidebar glass" aria-label="Sessions">
      <div className="session-sidebar-head">
        <span className="eyebrow-pill">Sessions</span>
        <button
          type="button"
          className={`btn btn-ghost btn-icon session-home${homeActive ? " active" : ""}`}
          aria-label="Home"
          title="Home"
          onClick={onGoHome}
        >
          <HomeIcon size={15} />
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={onCreate}>
          <PlusIcon size={13} />
          New
        </button>
      </div>

      <div className="session-list">
        {sessions.length === 0 ? (
          <div className="session-guide">
            <ServerStack className="session-guide-art" />
            {[
              ["Pick a workspace", "Click New and choose the folder agents may work in."],
              ["Ask or pick a workflow", "Describe a goal on Home or start from a template."],
              ["Watch subagents", "Open Orchestra to see delegated agents live."],
            ].map(([title, text], i) => (
              <div className="session-guide-step" key={title}>
                <span className="session-guide-num">{i + 1}</span>
                <span>
                  <b>{title}</b>
                  {text}
                </span>
              </div>
            ))}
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
