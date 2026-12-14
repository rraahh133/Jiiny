import { useCallback, useEffect, useMemo, useState } from "react";
import { api, isTauri } from "./api";
import { CloseIcon } from "./components/Icons";
import { Rail } from "./components/Rail";
import { useSessionStore } from "./hooks/useSessionStore";
import type { NavTab, ThemeMode } from "./types";
import { BoardView } from "./views/board/BoardView";
import { ChatView } from "./views/chat/ChatView";
import { MemoryView } from "./views/memory/MemoryView";
import { OrchestraView } from "./views/orchestra/OrchestraView";
import { SchedulesView } from "./views/schedules/SchedulesView";
import { SettingsView } from "./views/settings/SettingsView";

function loadInitialTheme(): ThemeMode {
  const saved = window.localStorage.getItem("jiiny.theme");
  return saved === "dark" ? "dark" : "light";
}

export function App() {
  const [tab, setTab] = useState<NavTab>("chat");
  const [theme, setTheme] = useState<ThemeMode>(loadInitialTheme);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    window.localStorage.setItem("jiiny.theme", theme);
  }, [theme]);

  const reportError = useCallback((message: string) => {
    setErrorBanner(message);
  }, []);

  const store = useSessionStore(reportError);

  const handleCreateSession = async () => {
    try {
      const folder = await api.pickFolder();
      if (!folder) return;
      const created = await api.createSession(folder);
      store.setSessions((prev) => [created, ...prev]);
      store.setSelectedSessionId(created.id);
      setTab("chat");
    } catch (e) {
      reportError(String(e));
    }
  };

  const handleStart = async (prompt: string) => {
    try {
      const folder = await api.pickFolder();
      if (!folder) return;
      const title = prompt.length > 48 ? `${prompt.slice(0, 47).trimEnd()}…` : prompt;
      const created = await api.createSession(folder, title);
      store.setSessions((prev) => [created, ...prev]);
      store.setSelectedSessionId(created.id);
      setTab("chat");
      await api.sendMessage(created.id, prompt);
      store.refreshTranscript(created.id);
    } catch (e) {
      reportError(String(e));
    }
  };

  const handleDeleteSession = async (id: string) => {
    try {
      await api.deleteSession(id);
      store.setSessions((prev) => {
        const next = prev.filter((s) => s.id !== id);
        if (store.selectedSessionId === id) {
          store.setSelectedSessionId(next[0]?.id ?? null);
        }
        return next;
      });
    } catch (e) {
      reportError(String(e));
    }
  };

  const handleSendMessage = async (id: string, text: string) => {
    try {
      await api.sendMessage(id, text);
      store.refreshTranscript(id);
    } catch (e) {
      reportError(String(e));
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await api.cancel(id);
    } catch (e) {
      reportError(String(e));
    }
  };

  const selectedSession = useMemo(
    () => store.sessions.find((s) => s.id === store.selectedSessionId) ?? null,
    [store.sessions, store.selectedSessionId]
  );

  const hasRunning = useMemo(
    () => store.sessions.some((s) => s.status === "running"),
    [store.sessions]
  );

  return (
    <div className="app-shell">
      <Rail
        active={tab}
        onSelect={setTab}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        hasRunning={hasRunning}
        mockMode={!isTauri()}
      />

      <main className="main-area">
        {errorBanner ? (
          <div className="toast-banner glass" role="alert">
            <span>{errorBanner}</span>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              aria-label="Dismiss error"
              onClick={() => setErrorBanner(null)}
            >
              <CloseIcon size={14} />
            </button>
          </div>
        ) : null}

        {tab === "chat" ? (
          <ChatView
            sessions={store.sessions}
            selectedSession={selectedSession}
            messages={selectedSession ? store.transcripts[selectedSession.id] ?? [] : []}
            streamingText={
              selectedSession ? store.streamingBySession[selectedSession.id] ?? "" : ""
            }
            liveTools={selectedSession ? store.liveToolsBySession[selectedSession.id] ?? [] : []}
            onSelectSession={store.setSelectedSessionId}
            onCreateSession={handleCreateSession}
            onDeleteSession={handleDeleteSession}
            onSendMessage={handleSendMessage}
            onCancel={handleCancel}
            onOpenOrchestra={() => setTab("orchestra")}
            tasks={store.tasks}
            subagentsByParent={store.subagentsByParent}
            onGoHome={() => store.setSelectedSessionId(null)}
            onStart={handleStart}
            onNavigate={setTab}
          />
        ) : null}

        {tab === "orchestra" ? (
          <OrchestraView
            sessions={store.sessions}
            selectedSession={selectedSession}
            subagents={selectedSession ? store.subagentsByParent[selectedSession.id] ?? [] : []}
            claims={store.claims}
            conflicts={store.conflicts}
            streamingBySession={store.streamingBySession}
            liveToolsBySession={store.liveToolsBySession}
            onSelectRootSession={store.setSelectedSessionId}
            onRefreshSubagents={store.refreshSubagents}
          />
        ) : null}

        {tab === "board" ? (
          <BoardView
            tasks={store.tasks}
            onTasksChange={store.setTasks}
            onSessionStarted={(session) => {
              store.setSessions((prev) => [
                session,
                ...prev.filter((s) => s.id !== session.id),
              ]);
              store.setSelectedSessionId(session.id);
            }}
            onOpenSession={(sessionId) => {
              store.setSelectedSessionId(sessionId);
              setTab("chat");
            }}
            onError={reportError}
          />
        ) : null}

        {tab === "memory" ? <MemoryView onError={reportError} /> : null}
        {tab === "schedules" ? <SchedulesView onError={reportError} /> : null}
        {tab === "settings" ? (
          <SettingsView theme={theme} onThemeChange={setTheme} onError={reportError} />
        ) : null}
      </main>
    </div>
  );
}
