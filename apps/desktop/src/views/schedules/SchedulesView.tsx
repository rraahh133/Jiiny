import { useEffect, useState } from "react";
import { api } from "../../api";
import { EmptyState } from "../../components/EmptyState";
import { FolderIcon, PlusIcon, ScheduleIcon, TrashIcon } from "../../components/Icons";
import { Modal } from "../../components/Modal";
import type { Schedule } from "../../types";
import { formatDateTime, formatRelativeFuture } from "../../utils/format";

interface SchedulesViewProps {
  onError: (message: string) => void;
}

export function SchedulesView({ onError }: SchedulesViewProps) {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [everyMinutes, setEveryMinutes] = useState(60);
  const [workspace, setWorkspace] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      setSchedules(await api.scheduleList());
    } catch (e) {
      onError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const pickWorkspace = async () => {
    try {
      const folder = await api.pickFolder();
      if (folder) setWorkspace(folder);
    } catch (e) {
      onError(String(e));
    }
  };

  const create = async () => {
    const mins = Math.max(1, Math.floor(Number(everyMinutes) || 1));
    if (!name.trim() || !prompt.trim() || !workspace.trim()) return;
    try {
      const item = await api.scheduleCreate(name.trim(), prompt.trim(), mins, workspace.trim());
      setSchedules((prev) => [item, ...prev]);
      setName("");
      setPrompt("");
      setEveryMinutes(60);
      setWorkspace("");
      setModalOpen(false);
    } catch (e) {
      onError(String(e));
    }
  };

  const remove = async (id: string) => {
    try {
      await api.scheduleDelete(id);
      setSchedules((prev) => prev.filter((s) => s.id !== id));
    } catch (e) {
      onError(String(e));
    }
  };

  return (
    <>
      <header className="top-bar glass">
        <div className="top-bar-info">
          <h1 className="top-bar-title">Schedules</h1>
          <p className="top-bar-meta">
            {schedules.length} recurring {schedules.length === 1 ? "job" : "jobs"} · automated timer prompts
          </p>
        </div>
        <div className="top-bar-actions">
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <PlusIcon />
            New Schedule
          </button>
        </div>
      </header>

      <div className="page-body">
        {loading && schedules.length === 0 ? (
          <div className="loading-note">Loading schedules...</div>
        ) : schedules.length === 0 ? (
          <EmptyState
            icon={<ScheduleIcon size={22} />}
            title="No recurring schedules"
            description="Schedule a recurring prompt to run checks, monitor logs, or summarize changes."
            action={
              <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
                Create Schedule
              </button>
            }
          />
        ) : (
          <div className="content-narrow">
            <div>
              <span className="eyebrow-pill">Scheduled Jobs</span>
            </div>
            <div className="list-stack">
              {schedules.map((s) => (
                <article key={s.id} className="card-row">
                  <div className="card-row-main">
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span className="card-row-title">{s.name}</span>
                      <span className="scope-tag">Every {s.everyMinutes}m</span>
                    </div>
                    <div className="card-row-text">{s.prompt}</div>
                    <div className="card-row-meta">
                      <span>{s.workspace}</span>
                      <span>·</span>
                      <span>
                        Next: {formatDateTime(s.nextRun)} ({formatRelativeFuture(s.nextRun)})
                      </span>
                      {s.lastRun ? (
                        <>
                          <span>·</span>
                          <span>Last: {formatDateTime(s.lastRun)}</span>
                        </>
                      ) : null}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    title="Delete schedule"
                    aria-label={`Delete ${s.name}`}
                    onClick={() => remove(s.id)}
                  >
                    <TrashIcon />
                  </button>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>

      <Modal
        title="New Schedule"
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
              disabled={!name.trim() || !prompt.trim() || !workspace.trim()}
              onClick={create}
            >
              Create
            </button>
          </>
        }
      >
        <label className="field">
          <span className="field-label">Name</span>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Hourly test check"
            autoFocus
          />
        </label>

        <label className="field">
          <span className="field-label">Prompt</span>
          <textarea
            className="textarea"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="What should Jiiny run each cycle?"
          />
        </label>

        <label className="field">
          <span className="field-label">Interval (minutes)</span>
          <input
            className="input mono"
            type="number"
            min={1}
            max={10080}
            value={everyMinutes}
            onChange={(e) => setEveryMinutes(Number(e.target.value))}
          />
        </label>

        <div className="field">
          <span className="field-label">Workspace folder</span>
          <div className="folder-picker-row">
            <input
              className="input mono"
              value={workspace}
              onChange={(e) => setWorkspace(e.target.value)}
              placeholder="Select workspace folder..."
            />
            <button type="button" className="btn btn-secondary" onClick={pickWorkspace}>
              <FolderIcon />
              Browse
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
