import { useCallback, useEffect, useState } from "react";
import { api } from "../../api";
import { useEngineEvents } from "../../events";
import type { SessionInfo, Task } from "../../types";

interface HomeStatsProps {
  sessions: SessionInfo[];
  tasks: Task[];
  subagentsByParent: Record<string, SessionInfo[]>;
}

export function HomeStats({ sessions, tasks, subagentsByParent }: HomeStatsProps) {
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

  const stats = [
    { label: "Sessions", value: sessions.length, live: false },
    { label: "Running agents", value: running, live: running > 0 },
    { label: "Open tasks", value: openTasks, live: false },
    { label: "Memories", value: memories, live: false },
    { label: "Schedules", value: schedules, live: false },
  ];

  return (
    <section className="home-stats card" aria-label="Workspace overview">
      {stats.map((stat) => (
        <div className="stat-block home-stat" key={stat.label}>
          <span className="stat-number">
            {stat.value ?? "–"}
            {stat.live ? <span className="home-live-dot" aria-label="live" /> : null}
          </span>
          <span className="stat-label">{stat.label}</span>
        </div>
      ))}
    </section>
  );
}
