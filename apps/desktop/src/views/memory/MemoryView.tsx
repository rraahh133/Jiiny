import { useEffect, useMemo, useState } from "react";
import { api } from "../../api";
import { EmptyState } from "../../components/EmptyState";
import { LockIcon, MemoryIcon, PlusIcon, TrashIcon } from "../../components/Icons";
import type { MemoryItem } from "../../types";
import { formatDateTime } from "../../utils/format";

interface MemoryViewProps {
  onError: (message: string) => void;
}

const EXAMPLES = [
  { text: "This repo uses pnpm, never npm or yarn.", scope: "repo" },
  { text: "Run cargo fmt and clippy before every commit.", scope: "workflow" },
  { text: "API keys live in env vars only, never in files.", scope: "security" },
];

export function MemoryView({ onError }: MemoryViewProps) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<MemoryItem[]>([]);
  const [all, setAll] = useState<MemoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newText, setNewText] = useState("");
  const [newScope, setNewScope] = useState("");

  const search = async (q: string) => {
    setLoading(true);
    try {
      setItems(await api.memorySearch(q, 50));
    } catch (e) {
      onError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.memorySearch("", 500).then(setAll, (e) => onError(String(e)));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void search(query), 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  const scopes = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of all) {
      const key = item.scope || "global";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [all]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newText.trim()) return;
    try {
      const added = await api.memoryAdd(newText.trim(), newScope.trim() || undefined);
      setItems((prev) => [added, ...prev]);
      setAll((prev) => [added, ...prev]);
      setNewText("");
      setNewScope("");
    } catch (err) {
      onError(String(err));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.memoryDelete(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      setAll((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      onError(String(err));
    }
  };

  return (
    <>
      <header className="top-bar glass">
        <div className="top-bar-info">
          <h1 className="top-bar-title">Memory</h1>
          <p className="top-bar-meta">
            {all.length} indexed {all.length === 1 ? "fact" : "facts"} · shared across sessions
          </p>
        </div>
      </header>

      <div className="page-body">
        <div className="memory-layout">
          <aside className="memory-side">
            <form onSubmit={handleAdd} className="card card-floating memory-compose">
              <span className="eyebrow-pill">New memory</span>
              <textarea
                className="input memory-compose-text"
                rows={4}
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                placeholder="A fact your agents should remember across sessions…"
                aria-label="New memory text"
              />
              <input
                className="input mono"
                value={newScope}
                onChange={(e) => setNewScope(e.target.value)}
                placeholder="Scope (optional, e.g. repo)"
                aria-label="Memory scope"
              />
              <button type="submit" className="btn btn-primary" disabled={!newText.trim()}>
                <PlusIcon />
                Add memory
              </button>
            </form>

            <section className="card memory-panel" aria-label="Scopes">
              <div className="memory-panel-head">
                <span className="eyebrow">Scopes</span>
                <span className="mono home-count">{scopes.length}</span>
              </div>
              {scopes.length === 0 ? (
                <p className="memory-panel-empty">Scopes appear here as you add memories.</p>
              ) : (
                <div className="memory-scopes">
                  {scopes.map(([scope, count]) => (
                    <button
                      type="button"
                      key={scope}
                      className={`memory-scope${query === scope ? " active" : ""}`}
                      onClick={() => setQuery(query === scope ? "" : scope)}
                    >
                      <span>{scope}</span>
                      <span className="memory-scope-count">{count}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="card memory-panel" aria-label="How agents use memory">
              <span className="eyebrow">How agents use it</span>
              <ul className="memory-how">
                <li>
                  <code>memory_search</code> runs before a task so agents start with context.
                </li>
                <li>
                  <code>memory_add</code> saves durable findings, decisions and conventions.
                </li>
                <li>Every session and subagent reads the same store.</li>
              </ul>
              <div className="how-claims">
                <LockIcon size={13} />
                <span>Stored locally in SQLite. Nothing leaves your machine.</span>
              </div>
            </section>
          </aside>

          <section className="memory-main">
            <div className="memory-search glass">
              <input
                className="memory-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search memories by keyword or scope…"
                aria-label="Search memories"
              />
              <span className="mono home-count">
                {items.length} {items.length === 1 ? "result" : "results"}
              </span>
              {query ? (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQuery("")}>
                  Clear
                </button>
              ) : null}
            </div>

            {loading && items.length === 0 ? (
              <div className="loading-note">Searching memory index…</div>
            ) : items.length === 0 ? (
              <div className="memory-empty card">
                <EmptyState
                  icon={<MemoryIcon size={22} />}
                  title={query ? "No matching memories" : "Memory store is empty"}
                  description={
                    query
                      ? "Try a different keyword or clear the search filter."
                      : "Add durable facts on the left or let Jiiny store findings automatically."
                  }
                  action={
                    query ? (
                      <button type="button" className="btn btn-primary" onClick={() => setQuery("")}>
                        Clear search
                      </button>
                    ) : undefined
                  }
                />
                {query ? null : (
                  <div className="memory-examples">
                    <span className="eyebrow">Start with one of these</span>
                    <div className="memory-example-grid">
                      {EXAMPLES.map((ex) => (
                        <button
                          type="button"
                          key={ex.text}
                          className="memory-example"
                          onClick={() => {
                            setNewText(ex.text);
                            setNewScope(ex.scope);
                          }}
                        >
                          <span className="scope-tag">{ex.scope}</span>
                          <span>{ex.text}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="memory-grid">
                {items.map((item) => (
                  <article key={item.id} className="card memory-card">
                    <div className="memory-card-text">{item.text}</div>
                    <div className="memory-card-foot">
                      <div className="card-row-meta">
                        <span className="scope-tag">{item.scope || "global"}</span>
                        <span>{formatDateTime(item.createdAt)}</span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        title="Delete memory"
                        aria-label="Delete memory"
                        onClick={() => handleDelete(item.id)}
                      >
                        <TrashIcon />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
