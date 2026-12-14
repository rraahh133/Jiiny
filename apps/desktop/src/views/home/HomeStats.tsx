import { useCallback, useEffect, useState } from "react";
import { api } from "../../api";
import { useEngineEvents } from "../../events";
import {
  ActivityIcon,
  BoardIcon,
  ChatIcon,
  MemoryIcon,
  ScheduleIcon,
} from "../../components/Icons";
import type { SessionInfo, Task } from "../../types";

type Target = "orchestra" | "board" | "memory" | "schedules";

interface HomeStatsProps {
  sessions: SessionInfo[];
  tasks: Task[];
  subagentsByParent: Record<string, SessionInfo[]>;
  onNavigate: (tab: Target) => void;
}

export function HomeStats({ sessions, tasks, subagentsByParent, onNavigate }: HomeStatsProps) {
  const [memories, setMemories] = useState<number | null>(null);
  const [schedules, setSchedules] = useState<number | null>(null);

  const refresh = useCallback(() => {
    api
      .memorySearch("", 500)
      .then((items) => setMemories(items.length))
      .catch(() => setMemories(null));
    api
      .scheduleList()
      .then((items) => setSchedules(items.length))
      .catch(() => setSchedules(null));
  }, []);

  useEffect(refresh, [refresh]);

  useEngineEvents((event) => {
    if (event.type === "turnFinished" || event.type === "toolResult") refresh();
  });

  const children = Object.values(subagentsByParent).flat();
  const running =
    sessions.filter((s) => s.status === "running").length +
    children.filter((s) => s.status === "running").length;
  const openTasks = tasks.filter((t) => t.status === "todo" || t.status === "doing").length;

  const stats: {
    label: string;
    value: number | null;
    hint: string;
    icon: JSX.Element;
    target?: Target;
    live?: boolean;
  }[] = [
    { label: "Sessions", value: sessions.length, hint: "conversations", icon: <ChatIcon size={16} /> },
    {
      label: "Running agents",
      value: running,
      hint: running > 0 ? "working now" : "all idle",
      icon: <ActivityIcon size={16} />,
      target: "orchestra",
      live: running > 0,
    },
    { label: "Open tasks", value: openTasks, hint: "on the board", icon: <BoardIcon size={16} />, target: "board" },
    { label: "Memories", value: memories, hint: "shared facts", icon: <MemoryIcon size={16} />, target: "memory" },
    {
      label: "Schedules",
      value: schedules,
      hint: "recurring runs",
      icon: <ScheduleIcon size={16} />,
      target: "schedules",
    },
  ];

  return (
    <section className="stat-row" aria-label="Workspace overview">
      {stats.map((stat) => {
        const body = (
          <>
            <div className="stat-card-top">
              <div className="icon-tile icon-tile-sm">{stat.icon}</div>
              {stat.live ? <span className="home-live-dot" aria-label="live" /> : null}
            </div>
            <span className="stat-card-value">{stat.value ?? "–"}</span>
            <span className="stat-card-label">{stat.label}</span>
            <span className="stat-card-hint mono">{stat.hint}</span>
          </>
        );
        return stat.target ? (
          <button
            type="button"
            key={stat.label}
            className="stat-card card is-link"
            onClick={() => onNavigate(stat.target as Target)}
          >
            {body}
          </button>
        ) : (
          <div key={stat.label} className="stat-card card">
            {body}
          </div>
        );
      })}
    </section>
  );
}
