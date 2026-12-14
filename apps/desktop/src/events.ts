import { useEffect, useRef } from "react";
import { listen } from "@tauri-apps/api/event";
import { isTauri } from "./api";
import { subscribeMockEvents } from "./mock/backend";
import type { EngineEvent } from "./types";

export function useEngineEvents(handler: (event: EngineEvent) => void): void {
  const ref = useRef(handler);
  ref.current = handler;

  useEffect(() => {
    if (!isTauri()) {
      return subscribeMockEvents((event) => ref.current(event));
    }

    let cancelled = false;
    let unlisten: (() => void) | null = null;

    listen<EngineEvent>("jiiny://event", (ev) => {
      ref.current(ev.payload);
    }).then((fn) => {
      if (cancelled) {
        fn();
      } else {
        unlisten = fn;
      }
    });

    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);
}
