import { useEffect, useState } from "react";
import { api } from "../../api";
import type { Settings, ThemeMode } from "../../types";

interface SettingsViewProps {
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  onError: (message: string) => void;
}

export function SettingsView({ theme, onThemeChange, onError }: SettingsViewProps) {
  const [form, setForm] = useState<Settings>({
    baseUrl: "https://api.openai.com/v1",
    apiKey: null,
    model: "gpt-4o-mini",
    maxConcurrent: 4,
    nestedSubagents: false,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    api
      .getSettings()
      .then((s) => setForm(s))
      .catch((e) => onError(String(e)))
      .finally(() => setLoading(false));
  }, [onError]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      const payload: Settings = {
        ...form,
        baseUrl: form.baseUrl.trim(),
        model: form.model.trim(),
        apiKey: form.apiKey && form.apiKey.trim() ? form.apiKey.trim() : null,
        maxConcurrent: Math.max(1, Math.min(32, Math.floor(Number(form.maxConcurrent) || 1))),
      };
      await api.updateSettings(payload);
      const refreshed = await api.getSettings();
      setForm(refreshed);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2500);
    } catch (err) {
      onError(String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <header className="top-bar glass">
        <div className="top-bar-info">
          <h1 className="top-bar-title">Settings</h1>
          <p className="top-bar-meta">endpoint · orchestration limits · appearance</p>
        </div>
      </header>

      <div className="page-body">
        {loading ? (
          <div className="loading-note">Loading settings...</div>
        ) : (
          <form className="card card-floating settings-card" onSubmit={handleSave}>
            <div className="settings-section-head">
              <div>
                <span className="eyebrow-pill">Configuration</span>
              </div>
            </div>

            <label className="field">
              <span className="field-label">Base URL</span>
              <input
                className="input mono"
                type="url"
                required
                value={form.baseUrl}
                onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
                placeholder="https://api.openai.com/v1"
              />
              <span className="field-hint">
                Any OpenAI-compatible server exposing /chat/completions.
              </span>
            </label>

            <label className="field">
              <span className="field-label">Model</span>
              <input
                className="input mono"
                required
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                placeholder="gpt-4o-mini"
              />
            </label>

            <label className="field">
              <span className="field-label">API Key</span>
              <input
                className="input mono"
                type="password"
                value={form.apiKey ?? ""}
                onChange={(e) => setForm({ ...form, apiKey: e.target.value })}
                placeholder="sk-..."
                autoComplete="off"
              />
              <span className="field-hint">
                Stored key is returned masked (
                {form.apiKey?.startsWith("••••") ? form.apiKey : "not set"}). Leaving a masked value
                preserves the existing key.
              </span>
            </label>

            <label className="field">
              <span className="field-label">Max concurrent subagents</span>
              <input
                className="input mono"
                type="number"
                min={1}
                max={32}
                style={{ maxWidth: 140 }}
                value={form.maxConcurrent}
                onChange={(e) => setForm({ ...form, maxConcurrent: Number(e.target.value) })}
              />
              <span className="field-hint">
                Upper bound for parallel child sessions enforced by the core semaphore.
              </span>
            </label>

            <div className="settings-row-inline">
              <div>
                <div className="field-label">Nested subagents</div>
                <div className="field-hint">
                  Allow delegated subagents to spawn their own child sessions.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={form.nestedSubagents}
                aria-label="Toggle nested subagents"
                className={`switch${form.nestedSubagents ? " on" : ""}`}
                onClick={() => setForm({ ...form, nestedSubagents: !form.nestedSubagents })}
              >
                <span className="switch-knob" />
              </button>
            </div>

            <div className="settings-row-inline">
              <div>
                <div className="field-label">Theme</div>
                <div className="field-hint">Switch between light Kroombox and dark zinc palette.</div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className={`btn btn-sm${theme === "light" ? " btn-primary" : " btn-secondary"}`}
                  onClick={() => onThemeChange("light")}
                >
                  Light
                </button>
                <button
                  type="button"
                  className={`btn btn-sm${theme === "dark" ? " btn-primary" : " btn-secondary"}`}
                  onClick={() => onThemeChange("dark")}
                >
                  Dark
                </button>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 12, paddingTop: 4 }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? "Saving..." : "Save Settings"}
              </button>
              {savedNotice ? <span className="inline-notice">Settings saved</span> : null}
            </div>
          </form>
        )}
      </div>
    </>
  );
}
