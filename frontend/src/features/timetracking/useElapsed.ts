"use client";

import { useEffect, useState } from "react";
import type { BacklogItemData } from "@/types/backlog";

/**
 * The time on a task, live. The server works out the total at `time.now`; while people are working this adds the time since this page read it (so a refresh, a new sign-in or a
 * new browser all show the same, as the number comes from the server's stored sessions, not from a timer here). Ticks once a second only while something is running.
 */
export function useElapsed(time: BacklogItemData["time"]): number {
  const [passed, setPassed] = useState<{ since: string; ms: number }>({ since: "", ms: 0 });
  const running = time?.state === "running";
  const since = time?.now ?? "";
  useEffect(() => {
    if (!running) return;
    const start = Date.now();
    const id = setInterval(() => setPassed({ since, ms: Date.now() - start }), 1000);
    return () => clearInterval(id);
  }, [running, since, time?.totalMs]);
  if (!time) return 0;
  return time.totalMs + (running && passed.since === since ? time.running * passed.ms : 0);
}
