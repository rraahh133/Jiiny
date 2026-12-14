import { useEffect, useState } from "react";
import { api } from "../../api";
import { EmptyState } from "../../components/EmptyState";
import { MemoryIcon, PlusIcon, TrashIcon } from "../../components/Icons";
import type { MemoryItem } from "../../types";
import { formatDateTime } from "../../utils/format";

interface MemoryViewProps {
  onError: (message: string) => void;
}

export function MemoryView({ onError }: MemoryViewProps) {
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<MemoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newText, setNewText] = useState("");
  const [newScope, setNewScope] = useState("");

  const search = async (q: string) => {
    setLoading(true);
    try {
      const results = await api.memorySearch(q, 50);
      setItems(results);
    } catch (e) {
      onError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      search(query);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newText.trim()) return;
    try {
      const added = await api.memoryAdd(newText.trim(), newScope.trim() || undefined);
      setItems((prev) => [added, ...prev]);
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
    } catch (err) {
      onError(String(err));
    }
  };

  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-title">Memory</h1>
          <p className="page-subtitle">Persistent facts indexed for the agent across sessions</p>
        </div>
      </header>

      <div className="page-body">
        <form onSubmit={handleAdd} className="card-row" style={{ maxWidth: 840, marginBottom: 20 }}>
          <div className="card-row-main">
            <input
              className="input"
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder="Add a durable memory note..."
              aria-label="New memory text"
            />
            <div style={{ display: "flex", gap: 8 }}>
              <input
                className="input"
                style={{ maxWidth: 220 }}
                value={newScope}
                onChange={(e) => setNewScope(e.target.value)}
                placeholder="Scope (optional, e.g. repo)"
                aria-label="Memory scope"
              />
              <button type="submit" className="btn btn-primary" disabled={!newText.trim()}>
                <PlusIcon />
                Add Memory
              </button>
            </div>
          </div>
        </form>

        <div className="search-row">
          <input
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search memories by keyword or scope..."
            aria-label="Search memories"
          />
          {query ? (
            <button type="button" className="btn" onClick={() => setQuery("")}>
              Clear
            </button>
          ) : null}
        </div>

        {loading && items.length === 0 ? (
          <div style={{ color: "var(--text-muted)", fontSize: 13 }}>Searching...</div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<MemoryIcon size={30} />}
            title={query ? "No matching memories" : "Memory store is empty"}
            description={
              query
                ? "Try a different keyword or clear the search filter."
                : "Add facts or let the agent store findings using memory_add."
            }
          />
        ) : (
          <div className="list-stack">
            {items.map((item) => (
              <article key={item.id} className="card-row">
                <div className="card-row-main">
                  <div style={{ fontSize: 13.5, whiteSpace: "pre-wrap" }}>{item.text}</div>
                  <div className="card-row-meta">
                    {item.scope ? <span className="scope-tag">{item.scope}</span> : null}
                    <span>{formatDateTime(item.createdAt)}</span>
                  </div>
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
              </article>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
