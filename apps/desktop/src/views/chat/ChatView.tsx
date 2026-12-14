import { OrchestraIcon } from "../../components/Icons";
import { StatusChip } from "../../components/StatusChip";
import type { LiveToolCall, Message, SessionInfo, Task } from "../../types";
import { HomeIcon } from "../home/HomeIcons";
import { HomeView } from "../home/HomeView";
import { Composer } from "./Composer";
import { MessageList } from "./MessageList";
import { MetricsPopover } from "./MetricsPopover";
import { SessionList } from "./SessionList";

interface ChatViewProps {
  sessions: SessionInfo[];
  selectedSession: SessionInfo | null;
  messages: Message[];
  streamingText: string;
  liveTools: LiveToolCall[];
  onSelectSession: (id: string) => void;
  onCreateSession: () => void;
  onDeleteSession: (id: string) => void;
  onSendMessage: (id: string, text: string) => void;
  onCancel: (id: string) => void;
  onOpenOrchestra: () => void;
  tasks: Task[];
  subagentsByParent: Record<string, SessionInfo[]>;
  onGoHome: () => void;
  onStart: (prompt: string) => Promise<void>;
  onNavigate: (tab: "schedules" | "board" | "orchestra" | "memory") => void;
}

export function ChatView({
  sessions,
  selectedSession,
  messages,
  streamingText,
  liveTools,
  onSelectSession,
  onCreateSession,
  onDeleteSession,
  onSendMessage,
  onCancel,
  onOpenOrchestra,
  tasks,
  subagentsByParent,
  onGoHome,
  onStart,
  onNavigate,
}: ChatViewProps) {
  return (
    <div className="chat-layout">
      <SessionList
        sessions={sessions}
        selectedId={selectedSession?.id ?? null}
        onSelect={onSelectSession}
        onCreate={onCreateSession}
        onDelete={onDeleteSession}
        onGoHome={onGoHome}
        homeActive={!selectedSession}
      />

      <section className="chat-main" aria-label="Active session">
        {selectedSession ? (
          <>
            <header className="top-bar glass">
              <button
                type="button"
                className="btn btn-ghost btn-icon top-bar-home"
                aria-label="Back to home"
                title="Home"
                onClick={onGoHome}
              >
                <HomeIcon />
              </button>
              <div className="top-bar-info">
                <h1 className="top-bar-title">{selectedSession.title}</h1>
                <div className="top-bar-meta">{selectedSession.workspace}</div>
              </div>
              <div className="top-bar-actions">
                <StatusChip status={selectedSession.status} />
                <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenOrchestra}>
                  <OrchestraIcon size={14} />
                  Orchestra
                </button>
                <MetricsPopover sessionId={selectedSession.id} />
              </div>
            </header>

            <div className="chat-pane">
              <MessageList
                messages={messages}
                streamingText={streamingText}
                liveTools={liveTools}
                isRunning={selectedSession.status === "running"}
              />

              <Composer
                status={selectedSession.status}
                disabled={false}
                onSend={(text) => onSendMessage(selectedSession.id, text)}
                onCancel={() => onCancel(selectedSession.id)}
              />
            </div>
          </>
        ) : (
          <HomeView
            sessions={sessions}
            tasks={tasks}
            subagentsByParent={subagentsByParent}
            onStart={onStart}
            onOpenSession={onSelectSession}
            onNavigate={onNavigate}
          />
        )}
      </section>
    </div>
  );
}
