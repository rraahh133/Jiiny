import { useRef, useState } from "react";
import { SendIcon } from "../../components/Icons";
import { StatusChip } from "../../components/StatusChip";
import type { SessionInfo, Task } from "../../types";
import { folderName, formatDateTime } from "../../utils/format";
import { ArrowRightIcon } from "./HomeIcons";
import { HomeStats } from "./HomeStats";
import { HowItWorks } from "./HowItWorks";
import { HeroArt } from "./illustrations";
import { WORKFLOWS, type Workflow } from "./workflows";

interface HomeViewProps {
  sessions: SessionInfo[];
  tasks: Task[];
  subagentsByParent: Record<string, SessionInfo[]>;
  onStart: (prompt: string) => Promise<void>;
  onOpenSession: (id: string) => void;
  onNavigate: (tab: "schedules" | "board" | "orchestra") => void;
}

export function HomeView({
  sessions,
  tasks,
  subagentsByParent,
  onStart,
  onOpenSession,
  onNavigate,
}: HomeViewProps) {
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const submit = async () => {
    const text = prompt.trim();
    if (!text || busy) return;
    setBusy(true);
    try {
      await onStart(text);
      setPrompt("");
    } finally {
      setBusy(false);
    }
  };

  const pickWorkflow = (wf: Workflow) => {
    if (wf.action !== "prompt") {
      onNavigate(wf.action);
      return;
    }
    setPrompt(wf.prompt);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  };

  const recent = sessions.slice(0, 5);

  return (
    <div className="home">
      <section className="home-hero">
        <HeroArt />
        <div className="home-hero-inner">
          <span className="eyebrow-pill">Agentic workspace</span>
          <h1 className="home-title">What should your agents work on today?</h1>
          <p className="home-sub">
            Describe a goal. Jiiny plans it, uses tools in your workspace and hands parts to
            subagents that work in parallel.
          </p>

          <form
            className="home-prompt glass"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <textarea
              ref={inputRef}
              className="home-prompt-input"
              rows={2}
              placeholder="e.g. Audit the auth module and add missing tests"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void submit();
                }
              }}
              aria-label="Describe a goal for your agents"
            />
            <div className="home-prompt-foot">
              <span className="mono home-prompt-hint">Enter to start · you pick the workspace folder next</span>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={!prompt.trim() || busy}
              >
                <SendIcon size={14} />
                {busy ? "Starting…" : "Start"}
              </button>
            </div>
          </form>
        </div>
      </section>

      <HomeStats sessions={sessions} tasks={tasks} subagentsByParent={subagentsByParent} />

      <section aria-label="Quick-start workflows">
        <div className="home-section-head">
          <span className="eyebrow">Quick-start workflows</span>
        </div>
        <div className="workflow-grid">
          {WORKFLOWS.map((wf) => (
            <button type="button" key={wf.id} className="workflow-card card" onClick={() => pickWorkflow(wf)}>
              <div className="icon-tile">{wf.icon}</div>
              <div className="workflow-body">
                <div className="workflow-title">{wf.title}</div>
                <div className="workflow-desc">{wf.description}</div>
                <div className="workflow-hint mono">{wf.hint}</div>
              </div>
              <ArrowRightIcon className="workflow-arrow" />
            </button>
          ))}
        </div>
      </section>

      <div className="home-columns">
        <section className="card home-panel" aria-label="Recent sessions">
          <div className="home-panel-head">
            <span className="eyebrow">Recent sessions</span>
            <span className="mono home-count">{sessions.length}</span>
          </div>
          {recent.length === 0 ? (
            <p className="home-panel-empty">
              No sessions yet. Start one above or pick a workflow.
            </p>
          ) : (
            <ul className="recent-list">
              {recent.map((s) => (
                <li key={s.id}>
                  <button type="button" className="recent-row" onClick={() => onOpenSession(s.id)}>
                    <div className="recent-main">
                      <span className="recent-title">{s.title}</span>
                      <span className="mono recent-meta">
                        {folderName(s.workspace)} · {formatDateTime(s.createdAt)}
                      </span>
                    </div>
                    <StatusChip status={s.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <HowItWorks onOpenOrchestra={() => onNavigate("orchestra")} />
      </div>
    </div>
  );
}
