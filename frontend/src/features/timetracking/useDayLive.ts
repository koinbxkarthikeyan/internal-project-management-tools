"use client";

import { useEffect, useState } from "react";
import type { DaySummary } from "@/services/timeTrackingService";

/** Today's counted work, live: the server's figure at `day.now` plus the time since, while ON and below the target and inside office hours (the server says for how long, `liveMs`). */
export function useDayLive(day: DaySummary | null): number {
  const [passed, setPassed] = useState<{ since: string; ms: number }>({ since: "", ms: 0 });
  const ticking = day?.status === "WORKING" && day.liveMs > 0;
  const since = day?.now ?? "";
  useEffect(() => {
    if (!ticking) return;
    const start = Date.now();
    const id = setInterval(() => setPassed({ since, ms: Date.now() - start }), 1000);
    return () => clearInterval(id);
  }, [ticking, since]);
  if (!day) return 0;
  return day.workMs + (ticking && passed.since === since ? Math.min(passed.ms, day.liveMs) : 0);
}
