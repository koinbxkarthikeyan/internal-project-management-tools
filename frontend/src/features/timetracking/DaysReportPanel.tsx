"use client";

import { useEffect, useMemo, useState } from "react";
import { getErrorMessage } from "@/lib/apiClient";
import { getDaysReport, type DaysReport } from "@/services/timeTrackingService";
import { duration } from "./format";

type Mode = "day" | "week" | "month";
const clock = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "–");
const dayLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const monday = (d: string) => {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
  return x.toISOString().slice(0, 10);
};
/** Monday to Friday days between two dates, both included. */
function weekdays(a: string, b: string): number {
  let n = 0;
  for (let t = Date.parse(`${a}T00:00:00Z`); t <= Date.parse(`${b}T00:00:00Z`); t += 86_400_000) {
    const w = new Date(t).getUTCDay();
    if (w !== 0 && w !== 6) n += 1;
  }
  return n;
}

/** Each person's actual working time against the 8-hour daily target, by day, week or month (the weekly and monthly targets are 8 hours for each weekday in the period, up to today). */
export default function DaysReportPanel({ from, to, userId, today }: { from: string; to: string; userId: string; today: string }) {
  const [data, setData] = useState<DaysReport | null>(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<Mode>("day");
  useEffect(() => {
    let live = true;
    getDaysReport({ from, to, ...(userId ? { userId: Number(userId) } : {}) }).then((r) => live && (setData(r), setError("")), (e) => live && setError(getErrorMessage(e)));
    return () => {
      live = false;
    };
  }, [from, to, userId]);

  const rows = useMemo(() => {
    if (!data) return [];
    if (mode === "day") return data.rows.map((r) => ({ key: `${r.userId}|${r.date}`, name: r.name, label: dayLabel(r.date), workMs: r.workMs, breakMs: r.breakMs, pausedMs: r.pausedMs, targetMs: data.targetMs, sessions: r.sessions, first: r.firstOnAt, last: r.running ? null : r.lastOffAt }));
    const groups = new Map<string, { name: string; label: string; workMs: number; breakMs: number; pausedMs: number; sessions: number; a: string; b: string }>();
    for (const r of data.rows) {
      const start = mode === "week" ? monday(r.date) : `${r.date.slice(0, 7)}-01`;
      const end = mode === "week" ? new Date(Date.parse(`${start}T00:00:00Z`) + 6 * 86_400_000).toISOString().slice(0, 10) : new Date(Date.UTC(+r.date.slice(0, 4), +r.date.slice(5, 7), 0)).toISOString().slice(0, 10);
      const key = `${r.userId}|${start}`;
      const g = groups.get(key) ?? { name: r.name, label: mode === "week" ? `Week of ${dayLabel(start)}` : new Date(`${start}T00:00:00Z`).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" }), workMs: 0, breakMs: 0, pausedMs: 0, sessions: 0, a: start < from ? from : start, b: end > to ? to : end > today ? today : end };
      g.workMs += r.workMs;
      g.breakMs += r.breakMs;
      g.pausedMs += r.pausedMs;
      g.sessions += r.sessions;
      groups.set(key, g);
    }
    return [...groups].map(([key, g]) => ({ key, name: g.name, label: g.label, workMs: g.workMs, breakMs: g.breakMs, pausedMs: g.pausedMs, targetMs: weekdays(g.a, g.b) * data.targetMs, sessions: g.sessions, first: null as string | null, last: null as string | null })).sort((x, y) => y.key.split("|")[1].localeCompare(x.key.split("|")[1]) || x.name.localeCompare(y.name));
  }, [data, mode, from, to, today]);

  return (
    <section aria-label="Daily working time" className="card">
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
        <h2 className="text-sm font-semibold">Working time vs 8h target</h2>
        <span className="text-[11.5px] text-muted">Office 10 AM – 7 PM, break and pauses excluded, automatic</span>
        <div role="group" aria-label="Group by" className="ml-auto flex overflow-hidden rounded-lg border border-border">
          {(["day", "week", "month"] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`h-8 px-3 text-xs font-medium focus-visible:outline-2 focus-visible:outline-accent ${mode === m ? "bg-accent-soft text-accent" : "text-muted hover:bg-hover"}`}>
              {m === "day" ? "Daily" : m === "week" ? "Weekly" : "Monthly"}
            </button>
          ))}
        </div>
      </div>
      {error ? <p role="alert" className="p-4 text-sm text-red-600">{error}</p> : !data ? <div role="status" aria-label="Loading" className="m-4 h-20 animate-pulse rounded-lg bg-hover" /> : rows.length === 0 ? <p className="p-4 text-sm text-muted">No working time recorded in this range.</p> : (
        <div className="max-h-96 overflow-auto">
          <table className="w-full min-w-[40rem] text-left text-[11.5px]">
            <thead className="sticky top-0 bg-surface text-[11.5px] uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Person</th>
                <th className="px-2 py-2 font-medium">{mode === "day" ? "Day" : mode === "week" ? "Week" : "Month"}</th>
                {mode === "day" && <><th className="px-2 py-2 font-medium">Started</th><th className="px-2 py-2 font-medium">Stopped</th></>}
                <th className="px-2 py-2 font-medium">Sessions</th>
                <th className="px-2 py-2 font-medium">Break</th>
                <th className="px-2 py-2 font-medium">Paused</th>
                <th className="px-2 py-2 font-medium">Worked</th>
                <th className="px-4 py-2 font-medium">Against target</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const pct = r.targetMs ? Math.min(100, Math.round((r.workMs / r.targetMs) * 100)) : 0;
                return (
                  <tr key={r.key} className="border-t border-border">
                    <td className="px-4 py-2">{r.name}</td>
                    <td className="px-2 py-2">{r.label}</td>
                    {mode === "day" && <><td className="px-2 py-2">{clock(r.first)}</td><td className="px-2 py-2">{clock(r.last)}</td></>}
                    <td className="px-2 py-2 tabular-nums">{r.sessions}</td>
                    <td className="px-2 py-2 tabular-nums">{duration(r.breakMs)}</td>
                    <td className="px-2 py-2 tabular-nums">{duration(r.pausedMs)}</td>
                    <td className="px-2 py-2 font-medium tabular-nums">{duration(r.workMs)}</td>
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-hover"><div className={`h-full rounded-full ${pct >= 100 ? "bg-emerald-500" : "bg-accent"}`} style={{ width: `${pct}%` }} /></div>
                        <span className="tabular-nums text-muted">{duration(r.workMs)} / {duration(r.targetMs)}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
