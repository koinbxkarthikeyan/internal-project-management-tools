"use client";

import { useEffect, useState } from "react";
import { ClockIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { getErrorMessage } from "@/lib/apiClient";
import { getTimeHistory, pauseTimer, resumeTimer, type TimeHistory } from "@/services/timeTrackingService";
import type { BacklogItemData } from "@/types/backlog";
import { duration } from "./format";
import { useElapsed } from "./useElapsed";

const STATE = { running: "Running", paused: "Paused", done: "Done", idle: "Not started" } as const;
const END: Record<string, string> = { OPEN: "To Do", READY_FOR_QA: "Ready for QA", TESTING: "Testing", BLOCKED: "Blocked", ON_HOLD: "On hold", COMPLETED: "Done", IN_PROGRESS: "In progress" };
const REASON: Record<string, string> = { MANUAL: "paused" };
const dayLabel = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** The time record in a task's details: state, live total, when it started, each person's time and every session (start, stop, how long). Read from the server's stored sessions. */
export default function TimePanel({ item }: { item: Pick<BacklogItemData, "apiId" | "status" | "updatedAt" | "time"> }) {
  const [history, setHistory] = useState<TimeHistory | null>(null);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  // The whole record (people, day by day, sessions) folds under its heading; the state, the buttons and the totals stay in view. It starts folded; a click opens it.
  const [expanded, setExpanded] = useState(false);
  const toast = useToast();
  const id = item.apiId;
  useEffect(() => {
    if (id === undefined) return;
    let live = true;
    getTimeHistory(id).then((h) => live && (setHistory(h), setFailed(false)), () => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [id, item.status, item.updatedAt, reload]);
  async function pauseOrResume(resume: boolean) {
    if (id === undefined) return;
    try {
      setHistory(await (resume ? resumeTimer(id) : pauseTimer(id)));
      setReload((n) => n + 1);
    } catch (e) {
      toast.show(getErrorMessage(e), "danger");
    }
  }
  const shown = history ? { state: history.state, totalMs: history.totalMs, running: history.running, now: history.now } : item.time;
  const total = useElapsed(shown);
  if (id === undefined) return null;
  const state = shown?.state ?? "idle";
  return (
    <section aria-label="Time tracking" className="rounded-xl border border-border bg-surface p-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded((e) => !e)} className="inline-flex items-center gap-1.5 rounded-md text-xs font-semibold focus-visible:outline-2 focus-visible:outline-accent">
          <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true" className={`shrink-0 text-muted transition-transform ${expanded ? "rotate-90" : ""}`}><path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <ClockIcon width={14} height={14} />Time tracking
        </button>
        <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-medium ${state === "running" ? "bg-emerald-500/15 text-emerald-600" : "bg-hover text-muted"}`}>{STATE[state]}</span>
        {history?.me?.canPause && <button type="button" onClick={() => pauseOrResume(false)} className="rounded-md border border-border px-2 py-0.5 text-[11.5px] font-medium hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent">Pause</button>}
        {history?.me?.canResume && <button type="button" onClick={() => pauseOrResume(true)} className="rounded-md border border-border px-2 py-0.5 text-[11.5px] font-medium hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent">Resume</button>}
        <span className="ml-auto flex items-baseline gap-3 text-sm font-semibold tabular-nums">
          {history && <span title="Working time today: each day starts again" className="text-[11.5px] font-medium text-muted">Today {duration((history.todayMs ?? 0) + (total - (shown?.totalMs ?? 0)))}</span>}
          <span title="Total: every earlier day plus today">Total {duration(total, state === "running")}</span>
        </span>
      </div>
      {failed && <p role="alert" className="mt-2 text-xs text-red-600">Could not load the time history.</p>}
      {history && expanded && (
        <>
          <p className="mt-1 text-[11.5px] text-muted">{history.firstStartedAt ? `Started ${when(history.firstStartedAt)}` : "The timer starts when the status is set to In progress, Ready for QA or Testing, and ends at Done."}</p>
          {history.users.length > 0 && (
            <ul className="mt-2 flex flex-col gap-1">
              {history.users.map((u) => (
                <li key={u.userId} className="flex items-center justify-between gap-2 text-[11.5px]">
                  <span className="truncate">{u.name}{u.running ? " · working now" : ""}</span>
                  <span className="shrink-0 tabular-nums text-muted">{duration(u.totalMs)}</span>
                </li>
              ))}
            </ul>
          )}
          {history.days.length > 0 && (
            <details className="mt-2" open>
              <summary className="cursor-pointer text-[11.5px] font-medium text-accent">Day by day ({history.days.length} {history.days.length === 1 ? "day" : "days"})</summary>
              <ul className="mt-1.5 flex flex-col gap-1">
                {history.days.map((d) => (
                  <li key={d.day} className="flex flex-wrap items-start justify-between gap-x-2 text-[11.5px]">
                    <span className="min-w-0 text-muted"><span className="font-medium text-foreground">{dayLabel(d.day)}</span>{d.people.length > 0 && ` · ${d.people.map((p) => `${p.name} ${duration(p.ms)}`).join(", ")}`}</span>
                    <span className="shrink-0 font-medium tabular-nums">{duration(d.totalMs)}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {history.sessions.length > 0 && (
            <details className="mt-2" open>
              <summary className="cursor-pointer text-[11.5px] font-medium text-accent">Sessions ({history.sessions.length} {history.sessions.length === 1 ? "session" : "sessions"})</summary>
              <ul className="mt-1.5 flex flex-col gap-1">
                {history.sessions.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-2 text-[11.5px] text-muted">
                    <span className="min-w-0">{s.userName} · {when(s.startedAt)} → {s.endedAt ? `${when(s.endedAt)}${s.endReason && REASON[s.endReason] ? ` (${REASON[s.endReason]})` : s.endStatus ? ` (${END[s.endStatus] ?? s.endStatus})` : ""}` : "running"}</span>
                    <span className="shrink-0 tabular-nums">{duration(s.durationMs)}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </section>
  );
}
