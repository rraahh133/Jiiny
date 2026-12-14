import { useEffect, useMemo, useRef } from "react";
import { EmptyState } from "../../components/EmptyState";
import { ChatIcon } from "../../components/Icons";
import { JiinyAvatar } from "../../components/Logo";
import type { LiveToolCall, Message } from "../../types";
import { formatTime } from "../../utils/format";
import { MarkdownText } from "../../utils/markdown";
import { ToolCallCard } from "./ToolCallCard";

interface MessageListProps {
  messages: Message[];
  streamingText: string;
  liveTools: LiveToolCall[];
  isRunning: boolean;
  compact?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}

export function MessageList({
  messages,
  streamingText,
  liveTools,
  isRunning,
  compact = false,
  emptyTitle = "Start a conversation",
  emptyDescription = "Ask Jiiny to inspect files, run shell commands, or delegate tasks to subagents.",
}: MessageListProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  const toolResultsById = useMemo(() => {
    const map = new Map<string, Message>();
    for (const msg of messages) {
      if (msg.role === "tool" && msg.toolCallId) {
        map.set(msg.toolCallId, msg);
      }
    }
    return map;
  }, [messages]);

  const persistedCallIds = useMemo(() => {
    const ids = new Set<string>();
    for (const msg of messages) {
      msg.toolCalls?.forEach((tc) => ids.add(tc.id));
    }
    return ids;
  }, [messages]);

  const unpersistedLiveTools = liveTools.filter((t) => !persistedCallIds.has(t.callId));

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, streamingText, unpersistedLiveTools.length]);

  const visibleMessages = messages.filter((m) => m.role !== "tool" && m.role !== "system");

  if (visibleMessages.length === 0 && !streamingText && unpersistedLiveTools.length === 0 && !isRunning) {
    return (
      <div className={`transcript${compact ? " transcript-compact" : ""}`}>
        <EmptyState icon={<ChatIcon size={22} />} title={emptyTitle} description={emptyDescription} />
      </div>
    );
  }

  return (
    <div className={`transcript${compact ? " transcript-compact" : ""}`}>
      {visibleMessages.map((msg) => {
        if (msg.role === "user") {
          return (
            <div key={msg.id} className="msg-row msg-row-user">
              {msg.content.trim() ? (
                <>
                  <div className="msg-bubble-user">
                    <div className="md-body" style={{ whiteSpace: "pre-wrap" }}>
                      {msg.content}
                    </div>
                  </div>
                  <span className="msg-user-time">{formatTime(msg.createdAt)}</span>
                </>
              ) : null}
            </div>
          );
        }

        return (
          <div key={msg.id} className="msg-row">
            {msg.content.trim() ? (
              <div className="msg-agent">
                <div className="msg-agent-head">
                  <JiinyAvatar size={28} />
                  <span className="eyebrow">Jiiny</span>
                  <span className="msg-agent-meta">{formatTime(msg.createdAt)}</span>
                </div>
                <div className="msg-agent-body">
                  <MarkdownText content={msg.content} />
                </div>
              </div>
            ) : null}

            {msg.toolCalls?.map((tc) => {
              const result = toolResultsById.get(tc.id);
              const isErr = result?.content.toLowerCase().startsWith("error:") ?? false;
              return (
                <ToolCallCard
                  key={tc.id}
                  name={tc.name}
                  argumentsJson={tc.arguments}
                  output={result?.content}
                  status={result ? (isErr ? "error" : "ok") : "running"}
                />
              );
            })}
          </div>
        );
      })}

      {unpersistedLiveTools.length > 0 ? (
        <div className="msg-row">
          {unpersistedLiveTools.map((tc) => (
            <ToolCallCard
              key={tc.callId}
              name={tc.name}
              argumentsJson={tc.arguments}
              output={tc.status === "running" ? undefined : tc.output}
              status={tc.status}
            />
          ))}
        </div>
      ) : null}

      {streamingText || isRunning ? (
        <div className="msg-row">
          <div className="msg-agent">
            <div className="msg-agent-head">
              <JiinyAvatar size={28} />
              <span className="eyebrow">Jiiny</span>
              <span className="msg-live-dot" aria-hidden="true" />
              <span className="msg-agent-meta">streaming</span>
            </div>
            <div className="msg-agent-body">
              {streamingText ? (
                <MarkdownText content={streamingText} />
              ) : (
                <div className="md-body" style={{ color: "var(--text-muted)" }}>
                  Thinking...
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <div ref={bottomRef} />
    </div>
  );
}
