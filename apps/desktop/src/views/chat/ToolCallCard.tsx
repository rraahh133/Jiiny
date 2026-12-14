import { useState } from "react";
import { ChevronIcon } from "../../components/Icons";
import { prettyJson } from "../../utils/format";

interface ToolCallCardProps {
  name: string;
  argumentsJson: string;
  output?: string;
  status: "running" | "ok" | "error";
}

export function ToolCallCard({ name, argumentsJson, output, status }: ToolCallCardProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="tool-card">
      <button
        type="button"
        className="tool-card-head"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className="tool-card-left">
          <ChevronIcon open={open} />
          <span className="tool-name">{name}</span>
        </span>
        <span className={`status-chip status-${status === "ok" ? "done" : status === "error" ? "failed" : "running"}`}>
          {status === "running" ? <span className="spinner" /> : <span className="status-dot" />}
          {status === "running" ? "running" : status}
        </span>
      </button>

      {open ? (
        <div className="tool-card-body">
          <div>
            <div className="tool-section-label">Arguments</div>
            <pre className="tool-pre">{prettyJson(argumentsJson)}</pre>
          </div>
          {output !== undefined ? (
            <div>
              <div className="tool-section-label">Result</div>
              <pre className="tool-pre">{output || "(empty output)"}</pre>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
