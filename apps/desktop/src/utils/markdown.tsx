import React from "react";

function renderInline(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("`")) {
      tokens.push(
        <code key={key++} className="md-inline-code">
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("**")) {
      tokens.push(<strong key={key++}>{token.slice(2, -2)}</strong>);
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

function renderProseBlock(block: string, blockKey: number): React.ReactNode {
  const lines = block.split("\n");
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];
  let ordered = false;
  let idx = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    const Tag = ordered ? "ol" : "ul";
    elements.push(
      <Tag key={`${blockKey}-list-${idx++}`} className="md-list">
        {listItems.map((item, i) => (
          <li key={i}>{renderInline(item)}</li>
        ))}
      </Tag>
    );
    listItems = [];
  };

  for (const line of lines) {
    const bullet = line.match(/^\s*[-*]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+\.\s+(.*)$/);
    if (bullet) {
      if (listItems.length > 0 && ordered) flushList();
      ordered = false;
      listItems.push(bullet[1]);
      continue;
    }
    if (numbered) {
      if (listItems.length > 0 && !ordered) flushList();
      ordered = true;
      listItems.push(numbered[1]);
      continue;
    }

    flushList();
    const trimmed = line.trim();
    if (!trimmed) continue;

    const heading = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      elements.push(
        <div key={`${blockKey}-h-${idx++}`} className={`md-h${heading[1].length}`}>
          {renderInline(heading[2])}
        </div>
      );
    } else {
      elements.push(
        <p key={`${blockKey}-p-${idx++}`} className="md-p">
          {renderInline(line)}
        </p>
      );
    }
  }

  flushList();
  return <React.Fragment key={blockKey}>{elements}</React.Fragment>;
}

export function MarkdownText({ content }: { content: string }) {
  const segments: React.ReactNode[] = [];
  const fence = /```([\w-]*)\n?([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = fence.exec(content)) !== null) {
    if (match.index > lastIndex) {
      segments.push(renderProseBlock(content.slice(lastIndex, match.index), key++));
    }
    const lang = match[1];
    const code = match[2].replace(/\n$/, "");
    segments.push(
      <div key={key++} className="md-code-block">
        {lang ? <div className="md-code-lang">{lang}</div> : null}
        <pre>
          <code>{code}</code>
        </pre>
      </div>
    );
    lastIndex = fence.lastIndex;
  }

  if (lastIndex < content.length) {
    segments.push(renderProseBlock(content.slice(lastIndex), key++));
  }

  return <div className="md-body">{segments}</div>;
}
