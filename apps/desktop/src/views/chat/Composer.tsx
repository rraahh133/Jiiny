import { useState } from "react";
import { SendIcon, StopIcon } from "../../components/Icons";
import { StatusChip } from "../../components/StatusChip";
import type { SessionStatus } from "../../types";

interface ComposerProps {
  status: SessionStatus;
  disabled: boolean;
  onSend: (text: string) => void;
  onCancel: () => void;
}

export function Composer({ status, disabled, onSend, onCancel }: ComposerProps) {
  const [text, setText] = useState("");
  const running = status === "running";

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed || running || disabled) return;
    setText("");
    onSend(trimmed);
  };

  return (
    <div className="composer-float">
      <div className="composer-box glass">
        <textarea
          className="composer-input"
          placeholder="Message Jiiny... (Enter to send, Shift+Enter for newline)"
          value={text}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          rows={2}
        />
        <div className="composer-footer">
          <div className="composer-meta">
            <StatusChip status={status} />
            <span className="composer-hint">Enter send · Shift+Enter newline</span>
          </div>

          {running ? (
            <button
              type="button"
              className="btn btn-danger composer-send"
              onClick={onCancel}
              aria-label="Stop generation"
              title="Stop generation"
            >
              <StopIcon size={13} />
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary composer-send"
              disabled={disabled || !text.trim()}
              onClick={submit}
              aria-label="Send message"
              title="Send message"
            >
              <SendIcon size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
