"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/layout/PageHeader";
import AssigneeStack, { assigneePeople } from "@/components/ui/AssigneeStack";
import { PriorityBadge, StatusBadge } from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import { useUsers } from "@/features/users/hooks/useUsers";
import { getErrorMessage } from "@/lib/apiClient";
import { onExternalChange } from "@/lib/localApi";
import { teamId } from "@/lib/auth/teams";
import * as backlogService from "@/services/backlogService";
import type { BacklogItemData } from "@/types/backlog";
import { useBacklog } from "../context/BacklogContext";
import SubtaskDialog from "./SubtaskDialog";
import { STATUS_ROW } from "../statusCard";
import TaskFilterBar, { NO_TASK_FILTERS, isTaskFiltering, type TaskFilters } from "./TaskFilterBar";
import { GivenPeople } from "./TicketQuickEdit";

type SortKey = "updated" | "id" | "title" | "parent" | "priority";
type Sort = { key: SortKey; dir: "asc" | "desc" };
const RANK: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3, "Not set": 4 };
const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "id", label: "Subtask ID" },
  { key: "title", label: "Subtask" },
  { key: "parent", label: "Backlog" },
  { key: "priority", label: "Priority" },
  { key: "updated", label: "Updated" },
];
const GRID = "@4xl:grid-cols-[6rem_minmax(10rem,1.6fr)_minmax(8rem,1.2fr)_8rem_7rem_8rem]";
const POLL_MS = 15000;

const stamp = (iso?: string) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "–";
};

/**
 * Ready for QA: a quick way to the Subtasks waiting for QA right now. Each row opens that Subtask's own page (where its Tickets are made). The list reads the server's answer
 * again when the page is opened or shown again, when shared data changes, and every few seconds, so a Subtask appears when it enters Ready for QA and leaves when it moves on.
 * The server decides which Subtasks this person may see.
 */
export default function ReadyForQaSubtasksPage() {
  const users = useUsers();
  const { items } = useBacklog();
  const [subtasks, setSubtasks] = useState<BacklogItemData[] | null>(null);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState<TaskFilters>(NO_TASK_FILTERS);
  const [open, setOpen] = useState<BacklogItemData | null>(null);
  const [sort, setSort] = useState<Sort>({ key: "updated", dir: "desc" });

  const load = useCallback(() => {
    backlogService.getReadyForQaSubtasks().then(
      (next) => (setSubtasks(next), setError("")),
      (err) => setError(getErrorMessage(err)),
    );
  }, []);
  useEffect(load, [load, items]);
  useEffect(() => onExternalChange(load), [load]);
  useEffect(() => {
    const tick = () => document.visibilityState === "visible" && load();
    const timer = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => (window.clearInterval(timer), document.removeEventListener("visibilitychange", tick), window.removeEventListener("focus", tick));
  }, [load]);

  const teamOf = useMemo(() => new Map(users.map((u) => [u.id, u.team ?? ""])), [users]);
  const people = useCallback((t: BacklogItemData) => (t.assigneeIds ?? []).map((id, i) => ({ id, name: (t.assignees ?? "").split(", ")[i] ?? "Someone", team: teamOf.get(id) ?? "" })), [teamOf]);
  const all = useMemo(() => subtasks ?? [], [subtasks]);
  const teams = [...new Map(all.flatMap((t) => people(t).filter((p) => p.team).map((p) => [teamId(p.team), p.team] as const))).entries()];
  const assignees = [...new Map(all.flatMap((t) => people(t).map((p) => [p.id, p.name] as const))).entries()];

  const shown = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    const rows = all.filter((t) =>
      (!q || t.id.toLowerCase().includes(q) || t.title.toLowerCase().includes(q) || (t.parent ?? "").toLowerCase().includes(q) || (t.parentTitle ?? "").toLowerCase().includes(q)) &&
      (!filters.priority || t.priority === filters.priority) &&
      (!filters.team || people(t).some((p) => p.team && teamId(p.team) === filters.team)) &&
      (!filters.assignee || (t.assigneeIds ?? []).includes(filters.assignee)));
    const by: Record<SortKey, (a: BacklogItemData, b: BacklogItemData) => number> = {
      updated: (a, b) => (a.updatedAt ?? "").localeCompare(b.updatedAt ?? ""),
      id: (a, b) => a.id.localeCompare(b.id),
      title: (a, b) => a.title.localeCompare(b.title),
      parent: (a, b) => (a.parent ?? "").localeCompare(b.parent ?? "", undefined, { numeric: true }),
      priority: (a, b) => (RANK[a.priority] ?? 9) - (RANK[b.priority] ?? 9),
    };
    return rows.sort((a, b) => (sort.dir === "asc" ? 1 : -1) * by[sort.key](a, b));
  }, [all, filters, people, sort]);

  const changeSort = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "updated" ? "desc" : "asc" }));
  const filtering = isTaskFiltering(filters);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Ready for QA" description="Subtasks waiting for QA. Click one to open it." />
      {error ? (
        <p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p>
      ) : subtasks === null ? (
        <div className="h-24 animate-pulse rounded-xl bg-hover" role="status" aria-label="Loading" />
      ) : (
        <>
          <TaskFilterBar hideStatus label="Filter Ready for QA Subtasks" filters={filters} onChange={setFilters} statuses={[]} teams={teams} assignees={assignees} />
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted" aria-label="Counts">
            <span className="inline-flex items-center gap-1.5"><StatusBadge status="Ready for QA" /> <strong className="text-sm text-foreground">{all.length}</strong> waiting for QA</span>
            {filtering && <span role="status">Showing {shown.length} of {all.length}</span>}
          </p>
          {all.length === 0 ? (
            <EmptyState title="No Subtasks are waiting for QA" description="A Subtask shows up here when its status is set to Ready for QA." />
          ) : shown.length === 0 ? (
            <EmptyState title="No Subtasks match" description="Try other filters or clear them." />
          ) : (
            <div className="@container card overflow-hidden">
              <div className="flex items-center gap-2 border-b border-border px-3 py-2 @4xl:hidden">
                <label htmlFor="qa-sub-sort" className="text-xs text-muted">Sort by</label>
                <select id="qa-sub-sort" value={sort.key} onChange={(e) => changeSort(e.target.value as SortKey)} className="field h-9 min-w-0 flex-1 px-2 text-sm">
                  {COLUMNS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                </select>
                <button type="button" onClick={() => setSort((s) => ({ ...s, dir: s.dir === "asc" ? "desc" : "asc" }))} className="h-9 rounded-lg border border-border px-3 text-xs font-medium hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent">{sort.dir === "asc" ? "Ascending" : "Descending"}</button>
              </div>
              <div className={`hidden gap-x-3 border-b border-border px-4 py-2.5 text-xs font-medium uppercase tracking-wide text-muted @4xl:grid ${GRID}`}>
                {COLUMNS.slice(0, 3).map((c) => <HeadButton key={c.key} col={c} sort={sort} onSort={changeSort} />)}
                <span>Assigned to</span>
                {COLUMNS.slice(3).map((c) => <HeadButton key={c.key} col={c} sort={sort} onSort={changeSort} />)}
              </div>
              <ul className="divide-y divide-border">
                {shown.map((t) => (
                  <li key={t.id} className={`transition-colors ${STATUS_ROW[t.status]}`}>
                    <button type="button" onClick={() => setOpen(t)} aria-label={`Open ${t.id} ${t.title}`} className={`grid w-full text-left grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-3 text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent @4xl:py-2.5 @4xl:grid-cols-[6rem_minmax(10rem,1.6fr)_minmax(8rem,1.2fr)_8rem_7rem_8rem]`}>
                      <span className="col-start-2 row-start-1 justify-self-end font-mono text-xs text-muted @4xl:col-start-auto @4xl:row-start-auto @4xl:justify-self-start">{t.id}</span>
                      <span className="col-start-1 row-start-1 min-w-0 break-words font-medium @4xl:col-start-auto @4xl:row-start-auto @4xl:truncate">{t.title}</span>
                      <span className="col-span-2 min-w-0 truncate text-muted @4xl:col-auto"><span className="font-mono text-xs">{t.parent}</span>{t.parentTitle ? ` ${t.parentTitle}` : ""}</span>
                      <span className="col-span-2 flex items-center @4xl:col-auto">{t.assignees ? <AssigneeStack passive people={assigneePeople(t.assignees, users)} size={24} /> : <span className="text-xs text-muted">Unassigned</span>}</span>
                      <span className="col-span-2 @4xl:col-auto"><span className="inline-flex items-center gap-1"><PriorityBadge priority={t.priority} /><GivenPeople given={t.userPriorities} /></span></span>
                      <span className="col-span-2 text-xs text-muted @4xl:col-auto"><span className="@4xl:hidden">Updated </span>{stamp(t.updatedAt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
      {open && <SubtaskDialog subtask={open} onClose={() => setOpen(null)} onChanged={load} />}
    </div>
  );
}

function HeadButton({ col, sort, onSort }: { col: { key: SortKey; label: string }; sort: Sort; onSort: (k: SortKey) => void }) {
  const on = sort.key === col.key;
  return (
    <button type="button" onClick={() => onSort(col.key)} aria-label={`Sort by ${col.label}${on ? `, ${sort.dir === "asc" ? "ascending" : "descending"}` : ""}`} className="flex items-center gap-1 text-left uppercase hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent">
      {col.label}<span aria-hidden="true" className={on ? "text-accent" : "opacity-40"}>{on ? (sort.dir === "asc" ? "↑" : "↓") : "↕"}</span>
    </button>
  );
}
