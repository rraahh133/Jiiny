import type { SessionStatus, TaskStatus } from "../types";

export function StatusChip({ status }: { status: SessionStatus | TaskStatus }) {
  return (
    <span className={`status-chip status-${status}`}>
      <span className="status-dot" />
      {status}
    </span>
  );
}
