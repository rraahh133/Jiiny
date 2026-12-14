import { AgentWorkerIcon, OrchestraIcon } from "../../components/Icons";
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
    const running = node.status === "running";
    const classes = ["agent-node", active ? "selected" : "", running ? "running" : ""]
      .filter(Boolean)
      .join(" ");

    return (
      <div key={node.id} className="agent-branch">
        <button type="button" className={classes} onClick={() => onSelect(node.id)}>
          <span className="icon-tile" aria-hidden="true">
            {isRoot ? <OrchestraIcon size={18} /> : <AgentWorkerIcon size={18} />}
          </span>
          <div className="agent-node-body">
            <div className="agent-node-top">
              <div className="agent-node-role-wrap">
                <span className="agent-node-role">
                  {isRoot ? "Coordinator" : node.role || "Subagent"}
                </span>
                <span className="agent-node-id">{node.id.slice(0, 12)}</span>
              </div>
              <StatusChip status={node.status} />
            </div>
            <div className="agent-node-task">{node.title}</div>
          </div>
        </button>

        {children.length > 0 ? (
          <div className="agent-children">{children.map((c) => renderBranch(c, false))}</div>
        ) : null}
      </div>
    );
  };

  return <div className="agent-tree">{renderBranch(root, true)}</div>;
}
