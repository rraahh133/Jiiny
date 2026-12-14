import { EmptyState } from "../../components/EmptyState";
import { FolderIcon, OrchestraIcon } from "../../components/Icons";
import { StatusChip } from "../../components/StatusChip";
import type { LiveToolCall, Message, SessionInfo } from "../../types";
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
}: ChatViewProps) {
  return (
    <div className="chat-layout">
      <SessionList
        sessions={sessions}
        selectedId={selectedSession?.id ?? null}
        onSelect={onSelectSession}
        onCreate={onCreateSession}
        onDelete={onDeleteSession}
      />

      <section className="chat-main" aria-label="Active session">
        {selectedSession ? (
          <>
            <header className="top-bar glass">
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
          <EmptyState
            icon={<FolderIcon size={22} />}
            title="No session selected"
            description="Pick a workspace folder to start an agent session with Jiiny Kroombox."
            action={
              <button type="button" className="btn btn-primary" onClick={onCreateSession}>
                New Session
              </button>
            }
          />
        )}
      </section>
    </div>
  );
}
