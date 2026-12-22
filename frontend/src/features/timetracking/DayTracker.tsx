"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ClockIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getErrorMessage } from "@/lib/apiClient";
import { duration } from "./format";
import { useDayLive } from "./useDayLive";
import { useDayStore } from "./dayStore";

const WIDTH = 340;
const clock = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "–");
const TONE = { WORKING: "bg-emerald-500/15 text-emerald-600", BREAK: "bg-amber-400/20 text-amber-600", PAUSED: "bg-amber-400/20 text-amber-600", OFF: "bg-hover text-muted" } as const;
const LABEL = { WORKING: "Working", BREAK: "On break", PAUSED: "Paused", OFF: "Off hours" } as const;

/**
 * The working-day clock in the top bar: your actual work today against the 8-hour target. Tracking is automatic (the server starts it at 10 AM, pauses it for the break and stops it at 7 PM,
 * whether or not this page is open). One click opens the panel: the figures (work, break, extra pauses, remaining, completion), an extra Pause / Resume, and the day's stretches.
 */
export default function DayTracker() {
  const { user, settingsOnly } = useAuth();
  const toast = useToast();
  const day = useDayStore((s) => s.day);
  const live = useDayLive(day);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, width: WIDTH });
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const me = useRef(useId());
  const enabled = !!user && !settingsOnly;

  // Read the day now, then every minute while the page is showing and when it comes back into view.
  useEffect(() => {
    if (!enabled) return;
    const load = () => document.visibilityState === "visible" && void useDayStore.getState().load();
    load();
    const id = setInterval(load, 60_000);
    document.addEventListener("visibilitychange", load);
    return () => (clearInterval(id), document.removeEventListener("visibilitychange", load));
  }, [enabled]);

  // The top bar has two of these (the mobile bar and the sidebar): only one panel is open at a time.
  useEffect(() => {
    if (open) window.dispatchEvent(new CustomEvent("day-tracker-opened", { detail: me.current }));
    const other = (e: Event) => (e as CustomEvent).detail !== me.current && setOpen(false);
    window.addEventListener("day-tracker-opened", other);
    return () => window.removeEventListener("day-tracker-opened", other);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !button.current?.contains(t)) setOpen(false);
    };
    const keys = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", keys);
    return () => (document.removeEventListener("pointerdown", away), document.removeEventListener("keydown", keys));
  }, [open]);

  if (!enabled) return null;

  function toggle() {
    if (!open && button.current) {
      const r = button.current.getBoundingClientRect();
      const width = Math.min(WIDTH, window.innerWidth - 16);
      setPos({ top: Math.max(8, r.bottom + 8), left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)), width });
    }
    setOpen((o) => !o);
  }

  async function act(mode: "pause" | "resume" | "start" | "stop") {
    setBusy(true);
    try {
      await useDayStore.getState().act(mode);
      toast.show(mode === "start" ? "Working time started." : mode === "stop" ? "Working time stopped." : mode === "pause" ? "Paused: this time is not counted in your working day." : "Resumed: working time is counting again.", mode === "pause" || mode === "stop" ? "info" : "success");
    } catch (e) {
      toast.show(getErrorMessage(e), "danger");
    } finally {
      setBusy(false);
    }
  }

  const status = day?.status ?? "OFF";
  const target = day?.targetMs ?? 8 * 3_600_000;
  const pct = Math.min(100, Math.round((live / target) * 100));
  const stat = "flex items-center justify-between gap-2 text-[11.5px]";
  const btn = "rounded-lg border border-border px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-hover disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent";

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Working day: ${LABEL[status]}, ${duration(live)} of ${duration(target)}`}
        title="Working time today"
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-semibold tabular-nums transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"
      >
        <span className={`h-2 w-2 rounded-full ${status === "WORKING" ? "bg-emerald-500" : status === "BREAK" ? "bg-amber-400" : "bg-slate-400"}`} aria-hidden="true" />
        <ClockIcon width={14} height={14} aria-hidden="true" />
        <span>{day ? duration(live, true).replace(/^(\d+:\d{2}):\d{2}$/, "$1") : "–"}</span>
      </button>
      {open &&
        createPortal(
          <div ref={panel} role="dialog" aria-label="Working day" style={{ top: pos.top, left: pos.left, width: pos.width }} className="anim-fade-up card shadow-menu fixed z-[60] flex max-h-[min(34rem,calc(100vh-5rem))] flex-col overflow-y-auto p-4">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">Working day</h2>
              <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-medium ${TONE[status]}`}>{LABEL[status]}</span>
              <span className="ml-auto text-[11.5px] text-muted">Office {day?.office.start ?? "10:00"} – {day?.office.end ?? "19:00"}</span>
            </div>
            <p className="mt-3 text-2xl font-semibold tabular-nums">
              {duration(live, true)} <span className="text-sm font-medium text-muted">/ {duration(target)}</span>
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-hover" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Daily completion">
              <div className={`h-full rounded-full ${pct >= 100 ? "bg-emerald-500" : "bg-accent"}`} style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1 text-[11.5px] text-muted">{pct >= 100 ? "8h / 8h completed" : `${pct}% of the daily target`}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {day?.manual ? (
                status === "WORKING" ? (
                  <button type="button" disabled={busy} onClick={() => act("stop")} className={btn}>Stop</button>
                ) : (
                  <button type="button" disabled={busy} onClick={() => act("start")} className={`${btn} bg-accent text-white hover:bg-accent`}>Start working</button>
                )
              ) : status === "PAUSED" ? (
                <button type="button" disabled={busy} onClick={() => act("resume")} className={`${btn} bg-accent text-white hover:bg-accent`}>Resume</button>
              ) : (
                <button type="button" disabled={busy || status !== "WORKING"} onClick={() => act("pause")} className={btn}>Pause</button>
              )}
              <span className="self-center text-[11.5px] text-muted">{day?.manual ? "Weekend: not tracked unless you start it." : day?.scheduled === false ? "No working day today." : `Break ${day?.office.breakStart ?? "13:00"} for ${day?.office.breakMinutes ?? 60} min`}</span>
            </div>
            {day && (
              <>
                <dl className="mt-3 flex flex-col gap-1.5 border-t border-border pt-3">
                  <div className={stat}><dt className="text-muted">Actual working time</dt><dd className="tabular-nums">{duration(live)}</dd></div>
                  <div className={stat}><dt className="text-muted">Remaining</dt><dd className="tabular-nums">{duration(Math.max(0, target - live))}</dd></div>
                  <div className={stat}>
                    <dt className="text-muted">Break</dt>
                    <dd className={`tabular-nums `}>{duration(day.breakMs)} of {duration(day.breakAllowanceMs)}</dd>
                  </div>
                  <div className={stat}><dt className="text-muted">Started</dt><dd>{clock(day.firstOnAt)}</dd></div>
                  <div className={stat}><dt className="text-muted">Stopped</dt><dd>{clock(day.lastOffAt)}</dd></div>
                  <div className={stat}><dt className="text-muted">Extra pauses</dt><dd className="tabular-nums">{duration(day.pausedMs)}</dd></div>
                  <div className={stat}><dt className="text-muted">Sessions</dt><dd className="tabular-nums">{day.sessions}</dd></div>
                </dl>
                <p className="mt-2 text-[11.5px] text-muted">Working time = office hours − break − extra pauses, at most 8 hours. Nothing is counted before tracking began or on leave; weekends count only when you start working time yourself. A task timer starts and stops with its status at any hour, but only working time is counted in it.</p>
                {day.history.length > 0 && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-[11.5px] font-medium text-accent">Today&apos;s history ({day.history.length})</summary>
                    <ul className="mt-1.5 flex flex-col gap-1">
                      {day.history.map((h) => (
                        <li key={h.startedAt + h.kind} className="flex items-center justify-between gap-2 text-[11.5px] text-muted">
                          <span>{h.kind === "WORK" ? "Working" : h.kind === "BREAK" ? "Break" : "Paused"} · {clock(h.startedAt)} → {h.endedAt ? clock(h.endedAt) : "now"}</span>
                          <span className="tabular-nums">{duration(h.durationMs)}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
