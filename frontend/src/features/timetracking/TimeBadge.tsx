"use client";

import { ClockIcon } from "@/components/ui/icons";
import type { BacklogItemData } from "@/types/backlog";
import { duration } from "./format";
import { useElapsed } from "./useElapsed";

const TITLE = { running: "Timer running (In progress)", paused: "Timer paused", done: "Time spent (Done)", idle: "" } as const;

/** A compact timer on a list row or board card: the live time while In progress (green), the time so far when paused, the total when Done. Nothing before work starts. */
export default function TimeBadge({ time }: { time: BacklogItemData["time"] }) {
  const ms = useElapsed(time);
  if (!time || time.state === "idle") return null;
  const running = time.state === "running";
  return (
    <span title={`${TITLE[time.state]} · ${duration(ms)}`} className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] tabular-nums ${running ? "bg-emerald-500/15 font-medium text-emerald-600" : "bg-hover text-muted"}`}>
      <ClockIcon width={11} height={11} aria-hidden="true" />
      {duration(ms, running)}
    </span>
  );
}
