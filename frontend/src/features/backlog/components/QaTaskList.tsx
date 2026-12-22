"use client";

import QuickComment from "./QuickComment";
import TimeBadge from "@/features/timetracking/TimeBadge";
import { TeamName } from "@/components/ui/NameWithIcon";
import { Fragment, useState } from "react";
import { useBacklog } from "../context/BacklogContext";
import { QuickTaskAssignee, QuickTaskPriority, QuickTaskStatus } from "./TicketQuickEdit";
import type { BacklogItemData } from "@/types/backlog";
import { CollapseRow } from "@/components/ui/Collapse";
import TaskCardMore, { RowArrow } from "./TaskCardMore";
import CreateTicketButton from "./CreateTicketButton";
import { STATUS_ROW } from "../statusCard";
import { type Sort, type SortKey } from "../qaWorkspace";

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "id", label: "Task ID" },
  { key: "title", label: "Task" },
  { key: "priority", label: "Priority" },
  { key: "status", label: "Status" },
  { key: "assignee", label: "Assigned To" },
  { key: "team", label: "Team" },
  { key: "tickets", label: "Subtasks" },
];

/** The QA tasks as a table: id, task, status, priority, assignee, team and Subtask count; click a heading to sort by it, click a row to open the task's full page. */
export default function QaTaskList({ tasks, sort, onSort, onSetSort, selectedId, onOpen, team, reopen, unreadFor }: { /** How many unread notices there are about a task: its row flashes while there are some. */ unreadFor?: (task: BacklogItemData) => number; tasks: readonly BacklogItemData[]; sort: Sort; onSort: (key: SortKey) => void; /** Sets the sort directly (the phone's "Sort by" control, where the header is hidden). */ onSetSort: (sort: Sort) => void; selectedId?: string; onOpen: (task: BacklogItemData) => void; assignee: (task: BacklogItemData) => string; team: (task: BacklogItemData) => string; /** Renders the Reopen button for a Done task the person may reopen. */ reopen: (task: BacklogItemData) => React.ReactNode }) {
  const { refreshItems } = useBacklog();
  // The tasks whose Subtasks and comments are open under their row.
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  // One row open at a time: opening another closes the open one.
  const toggle = (id: string) => setOpened((o) => (o.has(id) ? new Set() : new Set([id])));
  return (
    <div className="rt-box overflow-hidden card">
      {/* Where the table is a list of cards the header (and its sort buttons) is hidden, so the same sort is offered here (see .rt-only). */}
      <div className="rt-only items-center gap-2 border-b border-border px-3 py-2">
        <label htmlFor="qa-sort" className="text-[11.5px] text-muted">Sort by</label>
        <select
          id="qa-sort"
          value={sort?.key ?? ""}
          onChange={(e) => onSetSort(e.target.value ? { key: e.target.value as SortKey, dir: sort?.dir ?? "asc" } : null)}
          className="field h-9 min-w-0 flex-1 px-2 text-[11.5px]"
        >
          <option value="">Default order</option>
          {COLUMNS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
        <button
          type="button"
          disabled={!sort}
          onClick={() => sort && onSetSort({ key: sort.key, dir: sort.dir === "asc" ? "desc" : "asc" })}
          aria-label={sort ? `Sorted ${sort.dir === "asc" ? "ascending" : "descending"}, change direction` : "Choose what to sort by first"}
          className="btn btn-secondary btn-sm w-9 px-0"
        >
          {sort?.dir === "desc" ? "↓" : "↑"}
        </button>
      </div>
      <div className="overflow-x-auto">
      <table className="rt w-full min-w-[52rem] text-left text-[11.5px]">
        <thead className="border-b border-border text-[11.5px] uppercase tracking-wide text-muted">
          <tr>
            {COLUMNS.map((c) => (
              <th key={c.key} scope="col" aria-sort={sort?.key === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} className="px-3 py-2 font-medium">
                <button type="button" onClick={() => onSort(c.key)} className="inline-flex items-center gap-1 text-[11.5px] font-medium uppercase tracking-wide hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent">
                  {c.label}
                  <span aria-hidden="true" className={sort?.key === c.key ? "text-accent" : "opacity-30"}>{sort?.key === c.key ? (sort.dir === "asc" ? "↑" : "↓") : "↕"}</span>
                </button>
              </th>
            ))}
            <th scope="col" className="px-3 py-2 text-right font-medium">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {tasks.map((t) => {
            return (
              <Fragment key={t.id}>
              <tr onClick={() => onOpen(t)} aria-selected={selectedId === t.id} className={`cursor-pointer transition-colors ${unreadFor?.(t) ? "row-flash " : ""}${STATUS_ROW[t.status]}`}>
                <td data-label="Task ID" className="px-3 py-2 font-mono text-[11.5px] text-muted"><span className="inline-flex items-center gap-2"><RowArrow open={opened.has(t.id)} onToggle={() => toggle(t.id)} />{t.id}</span></td>
                <td data-primary className="max-w-72 px-3 py-2">
                  <button type="button" onClick={(e) => (e.stopPropagation(), onOpen(t))} className="title-tone break-words text-left font-medium focus-visible:outline-2 focus-visible:outline-accent">{t.title}</button> <QuickComment taskId={t.id} />
                </td>
                <td data-label="Priority" className="px-3 py-2" onClick={(e) => e.stopPropagation()}><QuickTaskPriority task={t} onSaved={refreshItems} /></td>
                <td data-label="Status" className="px-3 py-2"><span className="flex items-center gap-2"><span onClick={(e) => e.stopPropagation()}><QuickTaskStatus task={t} onSaved={refreshItems} /></span><TimeBadge time={t.time} /></span></td>
                <td data-label="Assigned To" className="px-3 py-2 text-[11.5px]" onClick={(e) => e.stopPropagation()}><QuickTaskAssignee task={t} onSaved={refreshItems} size={20} /></td>
                <td data-label="Team" className="px-3 py-2 text-[11.5px] text-muted">{team(t) ? <TeamName name={team(t)} /> : "–"}</td>
                <td data-label="Subtasks" className="px-3 py-2 text-[11.5px]">{t.ticketStats ? (t.ticketStats.total > 0 ? `${t.ticketStats.done}/${t.ticketStats.total} done` : "0") : "–"}</td>
                <td data-actions className="whitespace-nowrap px-3 py-2"><span className="flex items-center justify-end gap-2"><CreateTicketButton task={t} />{reopen(t)}</span></td>
              </tr>
              <CollapseRow open={opened.has(t.id)} colSpan={COLUMNS.length + 1} className={STATUS_ROW[t.status]}><TaskCardMore task={t} /></CollapseRow>
              </Fragment>
            );
          })}
        </tbody>
      </table>
      </div>
    </div>
  );
}
