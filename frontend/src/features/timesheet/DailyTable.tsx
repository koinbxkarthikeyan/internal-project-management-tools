"use client";

import { Fragment, useState } from "react";
import { ChevronRightIcon, EditIcon, TrashIcon } from "@/components/ui/icons";
import type { TimesheetEntry } from "@/types/timesheet";
import StatusPill from "./StatusPill";
import { longDate, shortDate, updatesText, weekdayName } from "./utils";

/** One person's updates on one day: the row of the table; the updates open under it. */
export type DayRow = { key: string; userId: string; person: string; date: string; entries: TimesheetEntry[] };

/** Rows (a person and a day each) from updates, newest day first, then by person. */
export const dayRows = (list: readonly TimesheetEntry[]): DayRow[] => {
  const map = new Map<string, DayRow>();
  for (const e of list) {
    const key = `${e.userId}|${e.date}`;
    const row = map.get(key) ?? { key, userId: e.userId, person: e.person, date: e.date, entries: [] };
    row.entries.push(e);
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => b.date.localeCompare(a.date) || a.person.localeCompare(b.person));
};

const NO_TEAM = "No team";
/** The rows under their person's team, teams in name order and "No team" last. */
const groupByTeam = (rows: readonly DayRow[], teamOf: Readonly<Record<string, string | undefined>>) => {
  const map = new Map<string, DayRow[]>();
  for (const r of rows) map.set(teamOf[r.userId] || NO_TEAM, [...(map.get(teamOf[r.userId] || NO_TEAM) ?? []), r]);
  return [...map].map(([team, list]) => ({ team, rows: list })).sort((a, b) => (a.team === NO_TEAM ? 1 : b.team === NO_TEAM ? -1 : a.team.localeCompare(b.team)));
};

const statusCounts = (entries: readonly TimesheetEntry[]) => {
  const out = new Map<TimesheetEntry["status"], number>();
  for (const e of entries) out.set(e.status, (out.get(e.status) ?? 0) + 1);
  return [...out];
};

function Lines({ row, meId, onEdit, onDelete }: { row: DayRow; meId: string; onEdit: (e: TimesheetEntry) => void; onDelete: (e: TimesheetEntry) => Promise<void> }) {
  const [asking, setAsking] = useState<string | null>(null);
  return (
    <ul className="divide-y divide-border border-t border-border bg-background/50">
      {[...row.entries].sort((a, b) => Number(a.id) - Number(b.id)).map((e) => (
        <li key={e.id} className="grid gap-x-4 gap-y-1 px-4 py-2.5 pl-10 text-sm @3xl:grid-cols-[minmax(0,1fr)_auto] @3xl:items-start">
          <div className="min-w-0">
            <p className="break-words">{e.description}</p>
            <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-muted">
              {e.tasks.map((t) => <span key={t.id} className="font-medium text-foreground/80">{t.code} · {t.title}</span>)}
              {e.projects.length > 0 && <span>Project: {e.projects.map((o) => o.name).join(", ")}</span>}
              {e.sprints.length > 0 && <span>{e.sprints.map((x) => x.name).join(", ")}</span>}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 @3xl:justify-end">
            <StatusPill status={e.status} />
            {e.userId === meId && (
              asking === e.id ? (
                <span className="flex items-center gap-1 text-xs">
                  <button type="button" onClick={() => void onDelete(e).finally(() => setAsking(null))} className="rounded-md bg-red-600 px-2 py-1 font-medium text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-accent">Delete</button>
                  <button type="button" onClick={() => setAsking(null)} className="rounded-md px-2 py-1 text-muted hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent">Keep</button>
                </span>
              ) : (
                <>
                  <button type="button" onClick={() => onEdit(e)} aria-label={`Edit update: ${e.description.slice(0, 30)}`} title="Edit" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"><EditIcon width={15} height={15} /></button>
                  <button type="button" onClick={() => setAsking(e.id)} aria-label={`Delete update: ${e.description.slice(0, 30)}`} title="Delete" className="grid size-8 place-items-center rounded-lg text-muted hover:bg-hover hover:text-red-600 focus-visible:outline-2 focus-visible:outline-accent"><TrashIcon width={15} height={15} /></button>
                </>
              )
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

const COLS = "@3xl:grid-cols-[minmax(10rem,1.3fr)_10rem_7rem_minmax(8rem,1fr)_1.5rem]";

/**
 * The timesheet as a table: a row for each person and day (the day, how many updates and their statuses), each opening to its updates with the work done, the task, the project and the status.
 * Your own updates can be changed here; the rest are read-only. On a small screen a row folds into two lines.
 */
export default function DailyTable({ rows, meId, showPerson, teamOf, onEdit, onDelete }: { rows: readonly DayRow[]; meId: string; showPerson: boolean; /** Each person's team (by user id): with it, the rows sit under a heading for each team. */ teamOf?: Readonly<Record<string, string | undefined>>; onEdit: (e: TimesheetEntry) => void; onDelete: (e: TimesheetEntry) => Promise<void> }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const toggle = (key: string) => setOpen((s) => { const n = new Set(s); if (!n.delete(key)) n.add(key); return n; });
  const groups = teamOf ? groupByTeam(rows, teamOf) : [{ team: "", rows: [...rows] }];
  const allOpen = rows.length > 0 && rows.every((r) => open.has(r.key));
  return (
    <div className="@container card overflow-hidden">
      <div className={`hidden items-center gap-3 border-b border-border bg-background/60 px-4 py-2 text-[11.5px] font-semibold uppercase tracking-wider text-muted @3xl:grid ${COLS}`}>
        <span>{showPerson ? "Employee" : "Day"}</span><span>Date</span><span>Updates</span><span>Status</span>
        <button type="button" onClick={() => setOpen(allOpen ? new Set() : new Set(rows.map((r) => r.key)))} aria-label={allOpen ? "Collapse all" : "Expand all"} title={allOpen ? "Collapse all" : "Expand all"} className="grid size-6 place-items-center rounded text-muted hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"><ChevronRightIcon width={14} height={14} className={allOpen ? "rotate-90" : ""} /></button>
      </div>
      <ul>
        {groups.map((g) => (
          <Fragment key={g.team}>
            {teamOf && <li className="flex items-center gap-2 border-b border-border bg-background/60 px-4 py-1.5 text-[11.5px] font-semibold uppercase tracking-wide text-muted"><span>{g.team}</span><span className="font-normal tabular-nums">· {new Set(g.rows.map((r) => r.userId)).size} {new Set(g.rows.map((r) => r.userId)).size === 1 ? "person" : "people"}</span></li>}
            {g.rows.map((r) => {
          const on = open.has(r.key);
          return (
            <li key={r.key} className="border-b border-border last:border-b-0">
              <button type="button" onClick={() => toggle(r.key)} aria-expanded={on} className={`grid w-full items-center gap-x-3 gap-y-1 px-4 py-2 text-left text-[13px] transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent grid-cols-[1.25rem_minmax(0,1fr)_auto] ${COLS}`}>
                {/* Wide: one cell per column. Narrow: the name and the count on the first line, the rest under them. */}
                <ChevronRightIcon width={14} height={14} className={`shrink-0 text-muted transition-transform @3xl:hidden ${on ? "rotate-90" : ""}`} />
                <span className="min-w-0 truncate font-medium @3xl:col-start-1">{showPerson ? r.person : weekdayName(r.date)}</span>
                <span className="text-xs font-medium text-muted @3xl:hidden">{updatesText(r.entries.length)}</span>
                <span className="col-span-3 flex flex-wrap items-center gap-x-3 gap-y-1 pl-5 text-xs text-muted @3xl:hidden">
                  <span>{shortDate(r.date)}</span>
                  {statusCounts(r.entries).map(([s]) => <StatusPill key={s} status={s} />)}
                </span>
                <span className="hidden text-[11.5px] tabular-nums text-muted @3xl:block">{longDate(r.date).replace(/, \d{4}$/, "")}</span>
                <span className="hidden font-medium tabular-nums @3xl:block">{r.entries.length}</span>
                <span className="hidden flex-wrap gap-1 @3xl:flex">{statusCounts(r.entries).map(([s, n]) => <span key={s} className="inline-flex items-center gap-1"><StatusPill status={s} />{n > 1 && <span className="text-xs text-muted">×{n}</span>}</span>)}</span>
                <ChevronRightIcon width={14} height={14} className={`hidden text-muted transition-transform @3xl:block ${on ? "rotate-90" : ""}`} />
              </button>
              {on && <Lines row={r} meId={meId} onEdit={onEdit} onDelete={onDelete} />}
            </li>
          );
            })}
          </Fragment>
        ))}
      </ul>
    </div>
  );
}
