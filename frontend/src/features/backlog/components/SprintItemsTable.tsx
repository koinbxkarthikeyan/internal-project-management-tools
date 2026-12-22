"use client";

import TimeBadge from "@/features/timetracking/TimeBadge";
import { STATUS_ROW } from "../statusCard";
import { Fragment, useMemo, useState, type CSSProperties, type KeyboardEvent } from "react";
import { useHoverTip } from "@/components/ui/HoverTip";
import PersonLabel from "@/components/ui/PersonLabel";
import { useBacklog } from "../context/BacklogContext";
import { QuickTaskAssignee, QuickTaskPriority, QuickTaskStatus } from "./TicketQuickEdit";
import { TypeLabel } from "@/components/ui/Badge";
import type { BacklogItemData } from "@/types/backlog";
import { formatDeadline } from "../utils";
import { TaskGrip, type GripKind } from "./TaskGrip";
import { GroupHeading, groupStyle } from "./GroupPill";
import { groupItems, type TicketGroupBy } from "../ticketFilters";

type SprintItemsTableProps = {
  items: readonly BacklogItemData[];
  /** One section per team, with the team's name above its rows. (The rows then follow the teams, so the caller leaves out the ordering by hand: `onStep` and `onDropRow`.) */
  groupBy?: TicketGroupBy;
  /** Opens the full details panel for a row. */
  onOpen: (item: BacklogItemData) => void;
  /** Opens the read-only history view for a row (the View button). */
  onView?: (item: BacklogItemData) => void;
  /** When given, rows get Up / Down arrows and can be dragged to a new place in this list: only the order inside the list changes. */
  onStep?: (item: BacklogItemData, direction: -1 | 1) => void;
  /** A row was dropped just before (or, with `after`, just after) another row of this list. */
  onDropRow?: (draggedId: string, targetId: string, after: boolean) => void;
  /** A row started (or stopped, with null) being dragged: the page also uses this to offer the other sections as drop targets. */
  onDragItem?: (item: BacklogItemData | null) => void;
  /** The task being dragged now (from any list), so its row can be dimmed and this list knows whether it is a row of its own. */
  draggingId?: string;
  /** A closed sprint: a row click opens the read-only view, not the edit panel. */
  readOnly?: boolean;
  /** A line under the title for a task that was carried between sprints ("Carried forward to BLG-12 · Sprint 10"), or nothing. */
  carryNote?: (item: BacklogItemData) => string | undefined;
};

const head = "px-4 py-2.5 text-left";

const gripKind = (item: BacklogItemData): GripKind => (item.carriedFrom ? "carry" : (item.historySprintIds?.length ?? 0) > 1 ? "move" : "new");

/** The tasks of one sprint as a table (Title, Type, Priority, Status, Owner, Deadline). Click a row to open it. */
export default function SprintItemsTable({ items, groupBy = "", onOpen, onView, onStep, onDropRow, onDragItem, draggingId, readOnly = false, carryNote }: SprintItemsTableProps) {
  const { refreshItems } = useBacklog();
  const groups = useMemo(() => groupItems(items, groupBy), [items, groupBy]);
  // Where a dragged row would land: before or after the row under the pointer (this list only).
  const [hover, setHover] = useState<{ id: string; after: boolean } | null>(null);
  const dragTip = useHoverTip();
  const ownDrag = !!draggingId && items.some((i) => i.id === draggingId);
  function handleKeyDown(e: KeyboardEvent<HTMLTableRowElement>, item: BacklogItemData) {
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown") && onStep) {
      e.preventDefault();
      onStep(item, e.key === "ArrowUp" ? -1 : 1); // keyboard reordering: Alt + Up / Down, the same as the arrows
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen(item);
    }
  }

  return (
    // About 10 rows are visible; the rest scroll inside the table, with the header kept in view.
    <div className="rt-box"><div className="table-scroll" style={{ "--row-h": "2.9rem" } as CSSProperties}>
      {dragTip.bubble}
      <table className="rt w-full min-w-[50rem] text-sm">
        <caption className="sr-only">Tasks in this sprint</caption>
        <thead className="sticky top-0 z-10 bg-surface">
          <tr className="border-b border-border bg-background/60 text-[11.5px] font-medium uppercase tracking-wide text-muted">
            <th scope="col" className={head}>Title</th>
            <th scope="col" className={head}>Type</th>
            <th scope="col" className={head}>Priority</th>
            <th scope="col" className={head}>Status</th>
            <th scope="col" className={head}>Owner</th>
            <th scope="col" className={head}>Assigned To</th>
            <th scope="col" className={head}>Expected ETA</th>
            {onView && <th scope="col" className={`${head} text-right`}>Action</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {groups.map((g) => (
          <Fragment key={g.key || "all"}>
          {g.name && (
            <tr>
              <td colSpan={onView ? 8 : 7} style={groupStyle(g.name)} className="px-4 py-1.5"><GroupHeading plain name={g.name} count={g.items.length} /></td>
            </tr>
          )}
          {g.items.map((item) => {
            const draggable = !!onStep && !readOnly;
            const target = hover?.id === item.id && ownDrag && draggingId !== item.id ? hover : null;
            return (
            <tr
              key={item.id}
              draggable={draggable}
              // A row that can be dragged to another sprint says so on hover (not while something is being dragged, and not on rows that can't move).
              onMouseEnter={(e) => {
                // A popup opened from this row (Priority, Assignee, Status) is drawn elsewhere on the page but its events still reach the row: only the row itself shows the tip.
                if (!e.currentTarget.contains(e.target as Node)) return;
                if (draggable && onDragItem && !draggingId && item.status !== "Done") {
                  dragTip.show(item.sprint === "Unplanned" ? "Drag and drop this task into an eligible sprint." : "Drag and drop this task into another eligible sprint or Backlog.", e);
                }
              }}
              onMouseMove={(e) => (e.currentTarget.contains(e.target as Node) ? dragTip.move(e) : dragTip.hide())}
              onMouseLeave={dragTip.hide}
              onDragStart={(e) => {
                dragTip.hide();
                e.dataTransfer.setData("text/plain", item.id);
                e.dataTransfer.effectAllowed = "move";
                onDragItem?.(item);
              }}
              onDragEnd={() => (setHover(null), onDragItem?.(null))}
              // Over another row of the same list: a line shows where the dragged row will go. Over another list, the page's own drop target takes over.
              onDragOver={(e) => {
                if (!ownDrag || !onDropRow) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                const box = e.currentTarget.getBoundingClientRect();
                const after = e.clientY > box.top + box.height / 2;
                setHover((h) => (h && h.id === item.id && h.after === after ? h : { id: item.id, after }));
              }}
              onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setHover((h) => (h?.id === item.id ? null : h))}
              onDrop={(e) => {
                if (!ownDrag || !onDropRow || !draggingId) return;
                e.preventDefault();
                e.stopPropagation();
                const at = hover;
                setHover(null);
                onDragItem?.(null);
                if (at) onDropRow(draggingId, item.id, at.after);
              }}
              tabIndex={0}
              onClick={() => onOpen(item)}
              onKeyDown={(e) => handleKeyDown(e, item)}
              aria-label={`${readOnly ? "View" : "Edit"} ${item.title}`}
              className={`group/row cursor-pointer transition-[background-color,opacity,box-shadow] duration-150 ${STATUS_ROW[item.status]} focus-visible:outline-2 focus-visible:outline-accent ${draggable ? "active:cursor-grabbing" : ""} ${draggingId === item.id ? "bg-accent-soft/50 opacity-50 shadow-[inset_0_0_0_1px_var(--accent)]" : ""} ${target ? `bg-accent-soft ${target.after ? "shadow-[inset_0_-2px_0_var(--accent)]" : "shadow-[inset_0_2px_0_var(--accent)]"}` : ""}`}
            >
              <td data-primary className="max-w-xs px-4 py-1.5 font-medium">
                <div className="flex items-center gap-2">
                  {/* The grip: a row with it is dragged (anywhere on the row) to a new place in the list. */}
                  {draggable && (
                    <TaskGrip kind={gripKind(item)} />
                  )}
                  <div className="min-w-0">
                    <span className="title-tone block truncate">{item.title}</span>
                    {carryNote?.(item) && <span className="block truncate text-xs font-normal text-muted">{carryNote(item)}</span>}
                  </div>
                </div>
              </td>
              <td data-label="Type" className="whitespace-nowrap px-4 py-1.5 text-xs text-muted"><TypeLabel type={item.type} /></td>
              <td data-label="Priority" className="px-4 py-1.5">
                <span onClick={(e) => e.stopPropagation()}><QuickTaskPriority task={item} onSaved={refreshItems} /></span>
              </td>
              <td data-label="Status" className="px-4 py-1.5">
                <span className="flex items-center gap-2"><span onClick={(e) => e.stopPropagation()}><QuickTaskStatus task={item} onSaved={refreshItems} /></span><TimeBadge time={item.time} /></span>
              </td>
              <td data-label="Owner" className="px-4 py-1.5">
                <PersonLabel kind="owner" name={item.owner} />
              </td>
              <td data-label="Assigned To" className="px-4 py-1.5 text-sm">
                <span onClick={(e) => e.stopPropagation()}><QuickTaskAssignee task={item} onSaved={refreshItems} size={20} /></span>
              </td>
              <td data-label="Expected ETA" className="whitespace-nowrap px-4 py-1.5 text-muted">
                <time dateTime={item.deadline}>{formatDeadline(item.deadline)}</time>
              </td>
              {onView && (
                <td data-actions className="whitespace-nowrap px-4 py-1.5 text-right">
                  {/* Stops the row's own click, which opens the edit panel. */}
                  {onView && <button
                    type="button"
                    onClick={(e) => (e.stopPropagation(), onView(item))}
                    onKeyDown={(e) => e.stopPropagation()}
                    aria-label={`View ${item.title}`}
                    className="rounded-md px-2 py-1 text-xs font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    View
                  </button>}
                </td>
              )}
            </tr>
            );
          })}
          </Fragment>
          ))}
        </tbody>
      </table>
    </div>
</div>
  );
}

/** One compact arrow that moves the task one place up or down inside its own list. Disabled (with the reason as its tooltip) at the first / last row. */
