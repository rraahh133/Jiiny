import React from "react";
import type { NavTab, ThemeMode } from "../types";
import {
  BoardIcon,
  ChatIcon,
  MemoryIcon,
  MoonIcon,
  OrchestraIcon,
  ScheduleIcon,
  SettingsIcon,
  SunIcon,
} from "./Icons";
import { JiinyMark } from "./Logo";

interface RailProps {
  active: NavTab;
  onSelect: (tab: NavTab) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  hasRunning: boolean;
  mockMode: boolean;
}

const ITEMS: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
  { id: "chat", label: "Chat", icon: <ChatIcon /> },
  { id: "orchestra", label: "Orchestra", icon: <OrchestraIcon /> },
  { id: "board", label: "Board", icon: <BoardIcon /> },
  { id: "memory", label: "Memory", icon: <MemoryIcon /> },
  { id: "schedules", label: "Schedules", icon: <ScheduleIcon /> },
  { id: "settings", label: "Settings", icon: <SettingsIcon /> },
];

export function Rail({ active, onSelect, theme, onToggleTheme, hasRunning, mockMode }: RailProps) {
  return (
    <aside className="rail glass" aria-label="Primary navigation">
      <div className="rail-brand" title="Jiiny Kroombox">
        <JiinyMark size={36} className="rail-brand-mark" />
        <span className="rail-brand-label">Jiiny</span>
      </div>

      <nav className="rail-nav">
        {ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`rail-btn${active === item.id ? " active" : ""}`}
            onClick={() => onSelect(item.id)}
            title={item.label}
            aria-current={active === item.id ? "page" : undefined}
          >
            {item.icon}
            <span className="rail-btn-label">{item.label}</span>
            {hasRunning && (item.id === "chat" || item.id === "orchestra") ? (
              <span className="rail-badge" aria-label="Running" />
            ) : null}
          </button>
        ))}
      </nav>

      <div className="rail-footer">
        {mockMode ? (
          <span className="mock-pill" title="Browser mock backend active">
            Mock
          </span>
        ) : null}
        <button
          type="button"
          className="rail-btn"
          onClick={onToggleTheme}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
          aria-label="Toggle theme"
        >
          {theme === "dark" ? <SunIcon /> : <MoonIcon />}
          <span className="rail-btn-label">{theme === "dark" ? "Light" : "Dark"}</span>
        </button>
      </div>
    </aside>
  );
}
