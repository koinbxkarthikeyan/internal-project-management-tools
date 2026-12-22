"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import FilterBar, { DateRangeFilter, FilterPill, FilterSegments } from "@/components/ui/FilterBar";
import HeaderCreate from "@/components/ui/HeaderCreate";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { todayISO } from "@/features/backlog/utils";
import { getErrorMessage } from "@/lib/apiClient";
import { getItems } from "@/services/backlogService";
import { getOwners } from "@/services/ownerService";
import { getSprints } from "@/services/sprintService";
import { duration } from "@/features/timetracking/format";
import { getTimeReport, type TimeReport } from "@/services/timeTrackingService";
import { deleteTimesheetEntry, getTimesheet } from "@/services/timesheetService";
import type { BacklogItemData, Owner, Sprint } from "@/types/backlog";
import type { TimesheetData, TimesheetEntry } from "@/types/timesheet";
import EveningReminder from "./EveningReminder";
import DailyTable, { dayRows } from "./DailyTable";
import MonthCalendar from "./MonthCalendar";
import PeopleSummary from "./PeopleSummary";
import WeekStrip from "./WeekStrip";
import TimesheetForm from "./TimesheetForm";
import TimesheetSummary from "./TimesheetSummary";
import { groupByPerson, pendingUpdates, MONTH_NAMES, monthYear, rangeFor, rangeLabel, shiftAnchor, updatesText, withMonthYear, type TimesheetView } from "./utils";

const VIEWS = [{ value: "day", label: "Today" }, { value: "week", label: "Week" }, { value: "month", label: "Month" }] as const;
type Filters = { userId: string; team: string; projectId: string; sprintId: string; taskId: string; from: string; to: string };
const NO_FILTERS: Filters = { userId: "", team: "", projectId: "", sprintId: "", taskId: "", from: "", to: "" };
const nav = "grid h-9 w-9 place-items-center rounded-lg border border-border text-muted transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent";

/**
 * Team Daily Timesheet: the work update each person posts every day. Day, Week and Month views; a table whose rows open to the day's updates; filters for person, dates, project, sprint and task.
 * Everyone posts, changes and sees their own; a Super Admin and an enabled Admin also see the whole team's.
 */
export default function TimesheetPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const today = todayISO();
  const [view, setView] = useState<TimesheetView>("week");
  const [anchor, setAnchor] = useState(today);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  // "Group": the rows under a heading for each team, or not grouped.
  const [group, setGroup] = useState("");
  const [data, setData] = useState<TimesheetData | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Time recorded by automatic time tracking for the same period (left out if it can't be read); `fetching` dims the old numbers while new ones load.
  const [time, setTime] = useState<TimeReport | null>(null);
  const [fetching, setFetching] = useState(false);
  const [lists, setLists] = useState<{ owners: Owner[]; sprints: Sprint[]; tasks: BacklogItemData[] }>({ owners: [], sprints: [], tasks: [] });
  const [form, setForm] = useState<{ editing: TimesheetEntry | null } | null>(null);
  const [version, setVersion] = useState(0);

  const customRange = filters.from && filters.to ? { from: filters.from, to: filters.to } : null;
  const range = customRange ?? rangeFor(view, anchor);

  useEffect(() => {
    Promise.all([getOwners(), getSprints(), getItems()]).then(([owners, sprints, tasks]) => setLists({ owners, sprints, tasks })).catch(() => undefined);
  }, []);

  useEffect(() => {
    let current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFetching(true);
    getTimeReport({ from: range.from, to: range.to, ...(filters.userId ? { userId: Number(filters.userId) } : {}) }).then((r) => current && setTime(r), () => current && setTime(null));
    getTimesheet({ from: range.from, to: range.to, userId: filters.userId, projectId: filters.projectId, sprintId: filters.sprintId, taskId: filters.taskId })
      .then((d) => current && (setData(d), setError(null)))
      .catch((err) => current && setError(getErrorMessage(err)))
      .finally(() => current && setFetching(false));
    return () => {
      current = false;
    };
  }, [range.from, range.to, filters.userId, filters.projectId, filters.sprintId, filters.taskId, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const team = data?.canViewTeam ?? isAdmin;
  // A team narrows the people (and so their updates) to that team's members.
  const members = useMemo(() => (data?.members ?? []).filter((m) => (!filters.userId || m.id === filters.userId) && (!filters.team || m.team === filters.team)), [data, filters.userId, filters.team]);
  const entries = useMemo(() => (filters.team ? (data?.entries ?? []).filter((e) => members.some((m) => m.id === e.userId)) : (data?.entries ?? [])), [data, filters.team, members]);
  const teamOf = useMemo(() => Object.fromEntries((data?.members ?? []).map((m) => [m.id, m.team])), [data]);
  const teams = useMemo(() => [...new Set((data?.members ?? []).flatMap((m) => (m.team ? [m.team] : [])))].sort((a, b) => a.localeCompare(b)), [data]);
  const people = useMemo(() => groupByPerson(entries, members), [entries, members]);
  const loading = data === null && error === null;
  // Tracked time of the people shown (a team filter narrows to that team's members).
  const trackedBy = useMemo(() => (time ? new Map(time.users.map((u) => [String(u.userId), duration(u.totalMs)])) : undefined), [time]);
  const trackedMs = time ? time.users.filter((u) => !filters.team || members.some((m) => m.id === String(u.userId))).reduce((n, u) => n + u.totalMs, 0) : 0;
  const workFiltered = !!(filters.projectId || filters.sprintId || filters.taskId);

  const posted = people.filter((p) => p.entries.length > 0);
  const pending = useMemo(() => (workFiltered ? [] : pendingUpdates(entries, members, range.from, range.to, today)), [workFiltered, entries, members, range.from, range.to, today]);
  const pendingDays = pending.reduce((n, p) => n + p.days.length, 0);
  const second = team ? { title: "People posted", value: `${posted.length} of ${members.length}`, note: "with at least one update" } : { title: "Days updated", value: String(people[0]?.days ?? 0), note: "days you posted an update" };

  const activeCount = [filters.userId, filters.team, filters.projectId, filters.sprintId, filters.taskId].filter(Boolean).length + (customRange ? 1 : 0);
  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));
  const openDay = (day: string) => (set({ from: "", to: "" }), setAnchor(day), setView("day"));
  const taskOptions = lists.tasks.filter((t) => t.apiId !== undefined && !t.hidden).map((t) => ({ value: String(t.apiId), label: `${t.id} · ${t.title}` }));

  /** One update a day: if today's is already posted, "Add update" opens it to change. */
  async function openAdd() {
    try {
      const mine = (await getTimesheet({ from: today, to: today })).entries.find((e) => e.userId === (data?.meId ?? ""));
      setForm({ editing: mine ?? null });
    } catch {
      setForm({ editing: null });
    }
  }

  async function remove(entry: TimesheetEntry) {
    try {
      await deleteTimesheetEntry(entry.id);
      toast.show("Update deleted", "delete");
      reload();
    } catch (err) {
      toast.show(getErrorMessage(err), "danger");
    }
  }

  /** The updates on screen as a spreadsheet file. */
  function exportCsv() {
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [["Date", "Employee", "Status", "Tasks", "Update"], ...entries.map((e) => [e.date, e.person, e.status, e.tasks.map((t) => t.code).join(" "), e.description])];
    const url = URL.createObjectURL(new Blob([lines.map((l) => l.map(cell).join(",")).join("\n")], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: `timesheet-${range.from}-to-${range.to}.csv` }).click();
    URL.revokeObjectURL(url);
  }

  const updatesPerDay = new Map<string, number>();
  for (const e of entries) updatesPerDay.set(e.date, (updatesPerDay.get(e.date) ?? 0) + 1);
  const detail = <DailyTable rows={dayRows(entries)} meId={data?.meId ?? ""} showPerson={team} teamOf={team && group === "team" ? teamOf : undefined} onEdit={(e) => setForm({ editing: e })} onDelete={remove} />;
  const empty = (
    <section className="card">
      <EmptyState title="No work updates" description={activeCount ? "Nothing matches these filters in this period." : "Nothing is posted for this period yet."} action={<button type="button" onClick={() => void openAdd()} className="btn-brand h-9 rounded-lg px-3 text-sm font-semibold">Add work update</button>} />
    </section>
  );

  return (
    <div aria-busy={fetching} className={`flex flex-col gap-4 transition-opacity ${fetching && data ? "opacity-70" : ""}`}>
      <PageHeader title="Daily Timesheet" description={team ? "Everyone's daily work updates." : "Your daily work updates."} actions={<div className="flex items-center gap-2">{entries.length > 0 && <button type="button" onClick={exportCsv} className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-xs font-semibold hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent">Export CSV</button>}<HeaderCreate label="Add update" onClick={() => void openAdd()} /></div>} />

      <EveningReminder version={version} />

      <TimesheetSummary team={team} total={entries.length} second={second} completed={entries.filter((e) => e.status === "Completed").length} pending={pendingDays} tracked={time ? { value: duration(trackedMs), note: "working time" } : undefined} pendingNote={workFiltered ? "not counted while filtering by work" : pendingDays ? `${pending.length} ${pending.length === 1 ? "person" : "people"} · ${pendingDays} ${pendingDays === 1 ? "day" : "days"}` : "everyone is up to date"} loading={loading} />

      <div className="flex flex-wrap items-center gap-2">
        {customRange ? (
          <p className="text-sm font-medium">{rangeLabel("day", customRange.from).replace(/^\w+, /, "")} – {rangeLabel("day", customRange.to).replace(/^\w+, /, "")}</p>
        ) : (
          <>
            <FilterSegments label="View" value={view} onChange={(v) => (setView(v), v === "day" && setAnchor(today))} options={VIEWS} />
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setAnchor((a) => shiftAnchor(view, a, -1))} aria-label={`Previous ${view}`} className={nav}><ChevronLeftIcon width={16} height={16} /></button>
              <button type="button" onClick={() => setAnchor((a) => shiftAnchor(view, a, 1))} aria-label={`Next ${view}`} className={nav}><ChevronRightIcon width={16} height={16} /></button>
            </div>
            {view === "month" ? (
              <div className="flex items-center gap-1.5" aria-live="polite">
                <select aria-label="Month" value={monthYear(anchor).month} onChange={(e) => setAnchor(withMonthYear(anchor, monthYear(anchor).year, Number(e.target.value)))} className="field h-9 w-auto rounded-lg px-2 text-sm font-semibold">
                  {MONTH_NAMES.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
                </select>
                <select aria-label="Year" value={monthYear(anchor).year} onChange={(e) => setAnchor(withMonthYear(anchor, Number(e.target.value), monthYear(anchor).month))} className="field h-9 w-auto rounded-lg px-2 text-sm font-semibold">
                  {Array.from({ length: 7 }, (_, i) => monthYear(today).year - 5 + i).map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            ) : (
              <p className="min-w-0 text-sm font-semibold" aria-live="polite">{rangeLabel(view, anchor)}</p>
            )}
          </>
        )}
        {!loading && <p className="ml-auto text-sm text-muted">{updatesText(entries.length)}</p>}
      </div>

      <FilterBar
        activeCount={activeCount}
        onClear={() => setFilters(NO_FILTERS)}
        advanced={<DateRangeFilter label="Dates" from={filters.from} to={filters.to} onChange={({ from, to }) => set({ from, to })} />}
        advancedCount={customRange ? 1 : 0}
      >
        {team && <FilterPill label="Group" value={group} onChange={setGroup} options={[{ value: "team", label: "Team" }]} />}
        {team && teams.length > 0 && <FilterPill label="Team" value={filters.team} onChange={(v) => set({ team: v, userId: "" })} options={teams.map((t) => ({ value: t, label: t }))} />}
        {team && <FilterPill label="Employee" value={filters.userId} onChange={(v) => set({ userId: v })} options={(data?.members ?? []).filter((m) => !filters.team || m.team === filters.team).map((m) => ({ value: m.id, label: m.name }))} />}
        <FilterPill label="Project" value={filters.projectId} onChange={(v) => set({ projectId: v })} options={lists.owners.map((o) => ({ value: o.id, label: o.name }))} />
        <FilterPill label="Sprint" value={filters.sprintId} onChange={(v) => set({ sprintId: v })} options={lists.sprints.map((s) => ({ value: s.id, label: s.name }))} />
        <FilterPill label="Task" value={filters.taskId} onChange={(v) => set({ taskId: v })} options={taskOptions} />
      </FilterBar>

      {error ? (
        <section role="alert" className="card flex min-h-40 flex-col items-center justify-center gap-3 text-center">
          <p className="text-sm text-muted">{error}</p>
          <button type="button" onClick={reload} className="btn-brand h-9 rounded-lg px-3 text-sm font-semibold">Try again</button>
        </section>
      ) : loading ? (
        <div role="status" aria-label="Loading the timesheet" className="card flex animate-pulse flex-col gap-3 p-4">{[0, 1, 2, 3].map((n) => <div key={n} className="h-8 rounded-lg bg-hover" />)}</div>
      ) : !customRange && view === "month" ? (
        <>
          <MonthCalendar anchor={anchor} entries={entries} today={today} missing={new Set(pending.flatMap((p) => p.days))} onOpenDay={openDay} />
          {entries.length === 0 ? empty : <PeopleSummary people={people.filter((p) => p.entries.length > 0 || team)} tracked={trackedBy} />}
        </>
      ) : !customRange && view === "week" ? (
        <>
          <WeekStrip from={range.from} to={range.to} today={today} counts={updatesPerDay} missing={new Set(pending.flatMap((p) => p.days))} />
          {entries.length === 0 ? empty : detail}
        </>
      ) : (
        <>
          {!customRange && team && pending.length > 0 && !workFiltered && range.from <= today && (
            <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-200"><span className="font-medium">Waiting for an update:</span> {pending.map((p) => p.member.name).join(", ")}</p>
          )}
          {entries.length === 0 ? empty : detail}
        </>
      )}

      {form && <TimesheetForm today={today} editing={form.editing} tasks={lists.tasks} onClose={() => setForm(null)} onSaved={reload} />}
    </div>
  );
}
