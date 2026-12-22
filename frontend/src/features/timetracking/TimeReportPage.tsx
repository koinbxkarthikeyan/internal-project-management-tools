"use client";

import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import { DateRangeFilter, FilterPill } from "@/components/ui/FilterBar";
import EmptyState from "@/components/ui/EmptyState";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { todayISO } from "@/features/backlog/utils";
import { useUsers } from "@/features/users/hooks/useUsers";
import { getErrorMessage } from "@/lib/apiClient";
import { getTimeReport, type TimeReport } from "@/services/timeTrackingService";
import { duration } from "./format";

const LEVEL = { BACKLOG: "Backlog", SUBTASK: "Subtask", TICKET: "Ticket" } as const;
const shift = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const mondayOf = (iso: string) => shift(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));
const shortDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000) + 1;
const hours = (ms: number) => (ms / 3_600_000).toFixed(2);

const PRESETS = [
  { id: "today", label: "Today", range: (t: string) => [t, t] },
  { id: "week", label: "This week", range: (t: string) => [mondayOf(t), t] },
  { id: "7", label: "Last 7 days", range: (t: string) => [shift(t, -6), t] },
  { id: "month", label: "This month", range: (t: string) => [`${t.slice(0, 8)}01`, t] },
] as const;

/** How this period compares with the one before it. */
const delta = (now: number, was: number | undefined) => (was === undefined ? "Overlapping items count once" : was === 0 ? (now === 0 ? "No change" : "New this period") : `${now >= was ? "▲" : "▼"} ${Math.abs(Math.round(((now - was) / was) * 100))}% vs the period before`);

const th = "px-3 py-2 text-left text-[11.5px] font-medium uppercase tracking-wide text-muted";
const td = "px-3 py-2";

/** A row of a ranking: the name, a bar as long as its share of the largest, and the time. */
function Bar({ ms, max }: { ms: number; max: number }) {
  return <span aria-hidden="true" className="block h-1.5 rounded-full bg-hover"><span className="block h-full rounded-full bg-accent" style={{ width: `${max ? Math.max(2, Math.round((ms / max) * 100)) : 0}%` }} /></span>;
}

function Panel({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="card flex min-h-0 flex-col overflow-hidden">
      <header className="flex items-baseline justify-between gap-2 border-b border-border px-4 py-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{title}</h2>
        {note && <span className="text-[11.5px] text-muted">{note}</span>}
      </header>
      {children}
    </section>
  );
}

function Ranking({ rows, empty, onPick }: { rows: { key: string; label: string; ms: number }[]; empty: string; onPick?: (key: string) => void }) {
  const max = Math.max(0, ...rows.map((r) => r.ms));
  if (rows.length === 0) return <p className="px-4 py-4 text-xs text-muted">{empty}</p>;
  return (
    <ul className="max-h-80 divide-y divide-border overflow-auto">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 px-4 py-2.5 text-sm">
          {onPick ? <button type="button" onClick={() => onPick(r.key)} title={`Show only ${r.label}`} className="truncate text-left hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent">{r.label}</button> : <span className="truncate">{r.label}</span>}
          <span className="text-right font-medium tabular-nums">{duration(r.ms)}</span>
          <span className="col-span-2"><Bar ms={r.ms} max={max} /></span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Time Report: the time recorded by automatic time tracking, by person, day, week and task. Everyone sees their own; an admin sees the team's and may pick one person.
 * Working time counts a person's overlapping items once (nobody works more than 24 hours a day); task time is each item's own, so a task's time never includes its Subtasks'.
 */
export default function TimeReportPage() {
  const { isAdmin } = useAuth();
  const users = useUsers();
  const today = todayISO();
  const [from, setFrom] = useState(shift(today, -6));
  const [to, setTo] = useState(today);
  const [userId, setUserId] = useState("");
  const [level, setLevel] = useState<"" | keyof typeof LEVEL>("");
  const [find, setFind] = useState("");
  const [report, setReport] = useState<TimeReport | null>(null);
  const [before, setBefore] = useState<TimeReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // The report and the period just before it (the same number of days) are read together; the old numbers stay on the screen, dimmed, while the new ones load.
  useEffect(() => {
    let live = true;
    const who = userId ? { userId: Number(userId) } : {};
    const n = daysBetween(from, to);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    Promise.all([getTimeReport({ from, to, ...who }), getTimeReport({ from: shift(from, -n), to: shift(from, -1), ...who }).catch(() => null)]).then(
      ([r, p]) => live && (setReport(r), setBefore(p), setError(""), setLoading(false)),
      (e) => live && (setError(getErrorMessage(e)), setLoading(false)),
    );
    return () => {
      live = false;
    };
  }, [from, to, userId]);

  // Every day of the range, with 0 for the days nothing was recorded (up to 62 columns).
  const columns = useMemo(() => {
    if (!report) return [];
    const by = new Map(report.days.map((d) => [d.date, d.totalMs]));
    const n = Math.min(daysBetween(report.from, report.to), 62);
    return Array.from({ length: n }, (_, i) => { const date = shift(report.from, i); return { date, ms: by.get(date) ?? 0 }; });
  }, [report]);

  const q = find.trim().toLowerCase();
  const tasks = useMemo(() => (report?.items ?? []).filter((i) => (!level || i.level === level) && (!q || `${i.code} ${i.title} ${i.parentCode ?? ""}`.toLowerCase().includes(q))), [report, level, q]);

  function exportCsv() {
    if (!report) return;
    const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [["Level", "Parent", "Code", "Title", "Hours"], ...report.items.map((i) => [LEVEL[i.level], i.parentCode ?? "", i.code, i.title, hours(i.totalMs)])];
    const url = URL.createObjectURL(new Blob([lines.map((l) => l.map(cell).join(",")).join("\n")], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `time-report-${from}-to-${to}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  }

  const empty = report !== null && report.totalMs === 0 && report.items.length === 0;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Time Report" description="Time recorded automatically while tasks are In progress." actions={report && !empty ? <button type="button" onClick={exportCsv} className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-xs font-semibold hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent">Export CSV</button> : undefined} />
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Date range" className="flex overflow-hidden rounded-lg border border-border">
          {PRESETS.map((p) => {
            const [a, b] = p.range(today);
            const on = a === from && b === to;
            return <button key={p.id} type="button" aria-pressed={on} onClick={() => (setFrom(a), setTo(b))} className={`h-9 px-3 text-xs font-medium focus-visible:outline-2 focus-visible:outline-accent ${on ? "bg-accent-soft text-accent" : "text-muted hover:bg-hover"}`}>{p.label}</button>;
          })}
        </div>
        <DateRangeFilter label="Dates" from={from} to={to} onChange={(r) => (r.from && setFrom(r.from), r.to && setTo(r.to))} />
        {isAdmin && <FilterPill label="Person" value={userId} onChange={setUserId} options={users.map((u) => ({ value: String(u.id), label: u.name }))} />}
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {!report ? (
        !error && <div role="status" aria-label="Loading" className="grid animate-pulse grid-cols-2 gap-3 lg:grid-cols-4">{[0, 1, 2, 3].map((n) => <div key={n} className="h-24 rounded-xl bg-hover" />)}</div>
      ) : empty ? (
        <EmptyState title="No time recorded" description="Time is recorded while a task, Subtask or Ticket is In progress." />
      ) : (
        <div aria-busy={loading} className={`flex flex-col gap-5 transition-opacity ${loading ? "opacity-60" : ""}`}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="card p-4">
              <p className="text-xs text-muted">Time on tasks</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">{duration(report.totalMs)}</p>
              <p className="mt-0.5 text-[11.5px] text-muted">
                {delta(report.totalMs, before?.totalMs)}{report.days.length ? ` · avg ${duration(report.totalMs / report.days.length)} per active day` : ""}
              </p>
            </div>
            {(Object.keys(LEVEL) as (keyof typeof LEVEL)[]).map((k) => (
              <div key={k} className="card p-4"><p className="text-xs text-muted">{LEVEL[k]} time</p><p className="mt-1 text-xl font-semibold tabular-nums">{duration(report.levels[k])}</p><p className="mt-0.5 text-[11.5px] text-muted">{report.taskMs ? `${Math.round((report.levels[k] / report.taskMs) * 100)}% of task time` : "–"}</p></div>
            ))}
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title="By person" note="Time on their tasks"><Ranking rows={report.users.map((u) => ({ key: String(u.userId), label: u.name, ms: u.totalMs }))} empty="No time recorded in this range." onPick={isAdmin && !userId ? setUserId : undefined} /></Panel>
            <Panel title="By day" note="Working time">
              <div className="flex h-52 items-end gap-1 px-4 pb-3 pt-6" role="img" aria-label={`Working time per day, ${columns.length} days`}>
                {columns.map((c) => {
                  const max = Math.max(1, ...columns.map((x) => x.ms));
                  return (
                    <div key={c.date} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end" title={`${shortDay(c.date)} · ${duration(c.ms)}`}>
                      <span className="block w-full rounded-t bg-accent/80 transition-colors group-hover:bg-accent" style={{ height: `${c.ms ? Math.max(3, Math.round((c.ms / max) * 100)) : 0}%` }} />
                      {columns.length <= 14 && <span className="mt-1 truncate text-center text-[11.5px] text-muted">{new Date(`${c.date}T00:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" })}</span>}
                    </div>
                  );
                })}
              </div>
            </Panel>
            <Panel title="By week" note="Weeks start on Monday"><Ranking rows={report.weeks.map((w) => ({ key: w.weekStart, label: `Week of ${shortDay(w.weekStart)}`, ms: w.totalMs }))} empty="No time recorded in this range." /></Panel>
            <Panel title="By task" note={`${tasks.length} of ${report.items.length} · task time`}>
              <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2">
                <div role="group" aria-label="Level" className="flex overflow-hidden rounded-lg border border-border">
                  {([["", "All"], ...Object.entries(LEVEL)] as [string, string][]).map(([v, l]) => <button key={v} type="button" aria-pressed={level === v} onClick={() => setLevel(v as "" | keyof typeof LEVEL)} className={`h-8 px-2.5 text-[11.5px] font-medium focus-visible:outline-2 focus-visible:outline-accent ${level === v ? "bg-accent-soft text-accent" : "text-muted hover:bg-hover"}`}>{l}</button>)}
                </div>
                <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search tasks" aria-label="Search tasks" className="field h-8 min-w-[8rem] flex-1 rounded-lg px-2 text-[11.5px]" />
              </div>
              {tasks.length === 0 ? <p className="px-4 py-4 text-xs text-muted">No tasks match.</p> : (
                <div className="max-h-80 overflow-auto">
                  <table className="w-full text-[11.5px]">
                    <thead className="sticky top-0 bg-surface"><tr><th className={th}>Level</th><th className={th}>Task</th><th className={`${th} text-right`}>Time</th></tr></thead>
                    <tbody className="divide-y divide-border">
                      {tasks.map((i) => (
                        <tr key={i.itemId}>
                          <td className={`${td} whitespace-nowrap text-muted`}>{LEVEL[i.level]}</td>
                          <td className={`${td} max-w-0 truncate`} title={i.title}>{i.parentCode ? <span className="text-muted">{i.parentCode} → </span> : null}<span className="font-mono text-muted">{i.code}</span> {i.title}</td>
                          <td className={`${td} text-right font-medium tabular-nums`}>{duration(i.totalMs)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
