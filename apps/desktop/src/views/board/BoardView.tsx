import { useState } from "react";
import { api } from "../../api";
import { EmptyState } from "../../components/EmptyState";
import { BoardIcon, ChatIcon, PlayIcon, PlusIcon } from "../../components/Icons";
import { Modal } from "../../components/Modal";
import type { SessionInfo, Task, TaskStatus } from "../../types";
import { formatDateTime } from "../../utils/format";

interface BoardViewProps {
  tasks: Task[];
  onTasksChange: (tasks: Task[]) => void;
  onSessionStarted: (session: SessionInfo) => void;
  onOpenSession: (sessionId: string) => void;
  onError: (message: string) => void;
}

const COLUMNS: Array<{ status: TaskStatus; label: string }> = [
  { status: "todo", label: "To Do" },
  { status: "doing", label: "Doing" },
  { status: "done", label: "Done" },
  { status: "failed", label: "Failed" },
];

export function BoardView({
  tasks,
  onTasksChange,
  onSessionStarted,
  onOpenSession,
  onError,
}: BoardViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const createTask = async () => {
    if (!title.trim()) return;
    try {
      const created = await api.taskCreate(title.trim(), description.trim());
      onTasksChange([created, ...tasks.filter((t) => t.id !== created.id)]);
      setTitle("");
      setDescription("");
      setModalOpen(false);
    } catch (e) {
      onError(String(e));
    }
  };

  const moveStatus = async (task: Task, status: TaskStatus) => {
    try {
      const updated = await api.taskUpdate(task.id, status);
      onTasksChange(tasks.map((t) => (t.id === updated.id ? updated : t)));
    } catch (e) {
      onError(String(e));
    }
  };

  const runWithAgent = async (task: Task) => {
    try {
      const folder = await api.pickFolder();
      if (!folder) return;
      setBusyId(task.id);
      const session = await api.taskRun(task.id, folder);
      onSessionStarted(session);
      const refreshed = await api.taskList();
      onTasksChange(refreshed);
    } catch (e) {
      onError(String(e));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <header className="top-bar glass">
        <div className="top-bar-info">
          <h1 className="top-bar-title">Board</h1>
          <p className="top-bar-meta">
            {tasks.length} {tasks.length === 1 ? "task" : "tasks"} · autonomous agent queue
          </p>
        </div>
        <div className="top-bar-actions">
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <PlusIcon />
            New Task
          </button>
        </div>
      </header>

      <div className="page-body">
        {tasks.length === 0 ? (
          <EmptyState
            icon={<BoardIcon size={22} />}
            title="No tasks yet"
            description="Create a task card and launch it with Jiiny against any local workspace."
            action={
              <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
                Create Task
              </button>
            }
          />
        ) : (
          <div className="board-columns">
            {COLUMNS.map((col) => {
              const items = tasks.filter((t) => t.status === col.status);
              return (
                <section key={col.status} className="board-col glass" aria-label={col.label}>
                  <div className="board-col-head">
                    <span className="board-col-title">
                      <span className={`board-col-dot ${col.status}`} aria-hidden="true" />
                      <span className="eyebrow">{col.label}</span>
                    </span>
                    <span className="board-col-count">{items.length}</span>
                  </div>
                  <div className="board-col-body">
                    {items.length === 0 ? (
                      <div className="board-col-empty">No items</div>
                    ) : (
                      items.map((task) => (
                        <article key={task.id} className="task-card">
                          <div className="task-card-title">{task.title}</div>
                          {task.description ? (
                            <div className="task-card-desc">{task.description}</div>
                          ) : null}
                          <div className="task-card-meta">Updated {formatDateTime(task.updatedAt)}</div>

                          <div className="task-card-actions">
                            {task.status !== "doing" ? (
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={busyId === task.id}
                                onClick={() => runWithAgent(task)}
                              >
                                <PlayIcon size={11} />
                                {busyId === task.id ? "Starting..." : "Run"}
                              </button>
                            ) : null}

                            {task.sessionId ? (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => onOpenSession(task.sessionId!)}
                              >
                                <ChatIcon size={13} />
                                Session
                              </button>
                            ) : null}

                            <select
                              className="select task-status-select"
                              value={task.status}
                              aria-label={`Change status of ${task.title}`}
                              onChange={(e) => moveStatus(task, e.target.value as TaskStatus)}
                            >
                              {COLUMNS.map((opt) => (
                                <option key={opt.status} value={opt.status}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </article>
                      ))
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      <Modal
        title="Create Task"
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!title.trim()}
              onClick={createTask}
            >
              Create
            </button>
          </>
        }
      >
        <label className="field">
          <span className="field-label">Title</span>
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Add retry tests for HTTP client"
            autoFocus
          />
        </label>
        <label className="field">
          <span className="field-label">Description</span>
          <textarea
            className="textarea"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Instructions or acceptance criteria for the agent..."
          />
        </label>
      </Modal>
    </>
  );
}
