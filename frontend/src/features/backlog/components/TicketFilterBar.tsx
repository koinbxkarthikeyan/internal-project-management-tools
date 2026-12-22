"use client";

import { useMemo } from "react";
import FilterBar, { FilterPill } from "@/components/ui/FilterBar";
import { STATUSES, statusLabel } from "@/constants/backlog-options";
import { PRIORITY_PILL_OPTIONS } from "@/components/ui/Badge";
import type { BacklogItemData, Priority, Status } from "@/types/backlog";
import BacklogSearch from "./BacklogSearch";
import GroupPill from "./GroupPill";
import { ASSIGNMENT_OPTIONS, NO_TICKET_FILTERS, isFiltering, ticketAssignees, type Assignment, type TicketFilters, type TicketGroupBy } from "../ticketFilters";

/**
 * Search and filters for a task's Subtasks: by Subtask id or title, then the choice to group them by team, then Created By, Assigned To, Status and Priority, all combining.
 * People are the creators and assignees of the listed Subtasks. Values are ids, so a differently spelled name never splits a person.
 */
export default function TicketFilterBar({ tickets, filters, onChange, shown, groupBy, onGroupBy, board = false }: { /** On the board the statuses are the columns, so no Group by status. */ board?: boolean; tickets: readonly BacklogItemData[]; filters: TicketFilters; onChange: (f: TicketFilters) => void; shown: number; groupBy: TicketGroupBy; onGroupBy: (g: TicketGroupBy) => void }) {
  const set = (patch: Partial<TicketFilters>) => onChange({ ...filters, ...patch });

  const creators = useMemo(() => [...new Map(tickets.flatMap((t) => (t.createdById && t.createdBy ? [[t.createdById, t.createdBy] as const] : []))).entries()], [tickets]);
  const assignees = useMemo(
    () => [...new Map(tickets.flatMap((t) => ticketAssignees(t))).entries()],
    [tickets],
  );

  return (
    <div className="mt-3">
      <FilterBar
        label="Filter Subtasks"
        search={<BacklogSearch value={filters.search} onChange={(search) => set({ search })} placeholder="Search Subtask ID or title…" ariaLabel="Search Subtasks" />}
        activeCount={Object.values(filters).filter(Boolean).length}
        onClear={() => onChange(NO_TICKET_FILTERS)}
        count={isFiltering(filters) ? { shown, total: tickets.length } : undefined}
      >
        <FilterPill label="Show" value={filters.assignment} onChange={(v) => set({ assignment: v as Assignment })} options={ASSIGNMENT_OPTIONS.map((o) => ({ value: o.value, label: o.label }))} />
        <GroupPill value={groupBy} onChange={onGroupBy} board={board} />
        <FilterPill label="Created By" value={filters.createdBy} onChange={(v) => set({ createdBy: v })} options={creators.map(([value, label]) => ({ value, label }))} />
        <FilterPill label="Assigned To" value={filters.assignedTo} onChange={(v) => set({ assignedTo: v })} options={assignees.map(([value, label]) => ({ value, label }))} />
        <FilterPill label="Status" value={filters.status} onChange={(v) => set({ status: v as "" | Status })} options={STATUSES.filter((st) => st !== "Ready for QA").map((st) => ({ value: st, label: statusLabel(st) }))} />
        <FilterPill label="Priority" value={filters.priority} onChange={(v) => set({ priority: v as "" | Priority })} options={PRIORITY_PILL_OPTIONS} searchable />
      </FilterBar>
    </div>
  );
}
