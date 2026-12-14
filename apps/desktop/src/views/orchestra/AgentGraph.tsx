import { StatusChip } from "../../components/StatusChip";
import type { SessionInfo } from "../../types";

interface AgentGraphProps {
  root: SessionInfo;
  subagents: SessionInfo[];
  selectedId: string;
  onSelect: (id: string) => void;
}

export function AgentGraph({ root, subagents, selectedId, onSelect }: AgentGraphProps) {
  const byParent = new Map<string, SessionInfo[]>();
  for (const sub of subagents) {
    const pid = sub.parentId ?? root.id;
    const list = byParent.get(pid) ?? [];
    list.push(sub);
    byParent.set(pid, list);
  }

  const renderBranch = (node: SessionInfo, isRoot: boolean) => {
    const children = byParent.get(node.id) ?? [];
    const active = node.id === selectedId;
    return (
      <div key={node.id} className="agent-branch">
        <button
          type="button"
          className={`agent-node${active ? " selected" : ""}`}
          onClick={() => onSelect(node.id)}
        >
          <div className="agent-node-top">
            <span className="agent-node-role">
              {node.status === "running" ? <span className="spinner" /> : null}
              <span>{isRoot ? "Coordinator" : node.role || "Subagent"}</span>
              <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 400 }}>
                {node.id.slice(0, 12)}
              </span>
            </span>
            <StatusChip status={node.status} />
          </div>
          <div className="agent-node-task">{node.title}</div>
        </button>

        {children.length > 0 ? (
          <div className="agent-children">{children.map((c) => renderBranch(c, false))}</div>
        ) : null}
      </div>
    );
  };

  return <div className="agent-tree">{renderBranch(root, true)}</div>;
}
