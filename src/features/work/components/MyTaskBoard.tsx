"use client";

import { useEffect, useRef, useState } from "react";
import { TaskDetailsBody, useOpenKey } from "./TaskPopover";
import { StatusIcon } from "@/components/ui/Badge";
import { QuickAssignees, QuickPriority } from "@/features/backlog/components/QuickEdit";
import EmptyState from "@/components/ui/EmptyState";
import { TextAreaField } from "@/components/ui/FormControls";
import { useToast } from "@/components/ui/Toast";
import { ChevronRightIcon } from "@/components/ui/icons";
import { STATUSES, sprintLabel, statusLabel } from "@/constants/backlog-options";
import BacklogDrawer from "@/features/backlog/components/BacklogDrawer";
import { statusOptionsFor } from "@/features/backlog/statusOptions";
import { formatDeadline } from "@/features/backlog/utils";
import type { BacklogItemData, Status } from "@/types/backlog";

// The cards of the most urgent tasks carry a soft tint (literal class names, so Tailwind generates them); the rest are plain.
const TINT: Partial<Record<BacklogItemData["priority"], string>> = {
  Critical: "border-red-200 bg-red-50 hover:border-red-300 dark:border-red-500/30 dark:bg-red-500/10",
  High: "border-orange-200 bg-orange-50 hover:border-orange-300 dark:border-orange-500/30 dark:bg-orange-500/10",
};

type Props = {
  items: readonly BacklogItemData[];
  onOpen: (item: BacklogItemData) => void;
  caption: string;
  /** May the signed-in person change this task's status (the Lead or an assigned user; the same rule as the task panel)? */
  canMove: (item: BacklogItemData) => boolean;
  /** Is this task assigned to the signed-in person? Its card gets an accent bar on the left. */
  assignedToMe: (item: BacklogItemData) => boolean;
  /** Saves the new status (with the reason, for Blocked / On hold). Resolves to whether it was saved. */
  onMove: (item: BacklogItemData, status: Status, reason: string) => Promise<boolean>;
  /** Reloads the page's list after a quick Priority / Assignee change on a card (status is changed by dragging here). */
  onSaved?: () => void;
};

/**
 * The same tasks as the list, as a board: one column per status, a card per task. A card opens the task like a row does. A card the person may change is dragged to another column to
 * change its status; Blocked and On hold ask why first (the same rule as the task panel). Cards they may not change cannot be picked up.
 */
export default function MyTaskBoard({ items, onOpen, caption, canMove, assignedToMe, onMove, onSaved }: Props) {
  const toast = useToast();
  const [dragging, setDragging] = useState<BacklogItemData | null>(null);
  const [over, setOver] = useState<Status | null>(null);
  const [asking, setAsking] = useState<{ item: BacklogItemData; status: Status } | null>(null);
  const [reason, setReason] = useState("");
  // Ctrl+F opens the open card's Task details panel.
  const [openId, setOpenId] = useState<string | null>(null);
  // Only the card whose arrow was clicked is open. Its column widens to make room for the details and the other columns narrow (nothing is laid over anything); opening another closes it.
  const toggleCard = (id: string) => setOpenId((cur) => (cur === id ? null : id));
  const openCard = items.find((t) => t.id === openId);
  useOpenKey(openCard ? () => onOpen(openCard) : null);
  // Esc (innermost first: an open list or calendar in the card takes its own Esc) or a click outside the open card closes it.
  useEffect(() => {
    if (!openId) return;
    const card = () => document.querySelector<HTMLElement>(`[data-task="${CSS.escape(openId)}"]`);
    const away = (e: PointerEvent) => !card()?.contains(e.target as Node) && setOpenId(null);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("dialog[open]") || card()?.querySelector('[data-card-details] [aria-expanded="true"]')) return;
      e.stopPropagation();
      setOpenId(null);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc, true);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc, true);
    };
  }, [openId]);

  // The statuses with tasks are open, as many as fit the width the board has (240px each, measured once when it appears, so resizing never folds a column by itself); the empty ones are slim bars at their
  // place. Opening a bar folds the column that was opened first, so there are never more open than fit: one opens, another folds.
  const boardRef = useRef<HTMLElement>(null);
  const [openCols, setOpenCols] = useState<Status[] | null>(null);
  const capacity = useRef(STATUSES.length);
  useEffect(() => {
    const width = boardRef.current?.clientWidth ?? 0;
    capacity.current = Math.max(1, Math.min(STATUSES.length, Math.floor(width / 240)));
    // Only the statuses that have tasks start open (as many as fit); the empty ones are slim bars. With no tasks at all, the first status is open.
    const ranked = STATUSES.filter((st) => items.some((t) => t.status === st));
    if (ranked.length === 0) ranked.push(STATUSES[0]);
    setOpenCols(ranked.slice(0, capacity.current));
    // Measured once, when the board appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const isOpen = (st: Status) => !openCols || openCols.includes(st);
  const openColumn = (st: Status) => setOpenCols((cur) => (!cur || cur.includes(st) ? cur : [...cur, st].slice(-capacity.current)));
  const foldColumn = (st: Status) => setOpenCols((cur) => (cur && cur.length > 1 ? cur.filter((x) => x !== st) : cur));

  function drop(status: Status) {
    const item = dragging;
    setDragging(null);
    setOver(null);
    if (!item || item.status === status) return;
    if (!statusOptionsFor(item).some((o) => o.value === status)) return void toast.show(`${item.title} can't be moved to ${statusLabel(status)}.`, "info");
    if (status === "Blocked" || status === "On hold") {
      setReason("");
      return setAsking({ item, status });
    }
    openColumn(status);
    void onMove(item, status, "");
  }

  return (
    <section ref={boardRef} aria-label={caption} className="pb-1">
      <div
        className="grid items-start gap-3 transition-[grid-template-columns] duration-200"
        style={{ gridTemplateColumns: STATUSES.map((st) => (!isOpen(st) ? "3rem" : openCard?.status === st ? "minmax(0,2.6fr)" : "minmax(0,1fr)")).join(" ") }}
      >
        {STATUSES.map((status) => {
          const column = items.filter((t) => t.status === status);
          const target = !!dragging && over === status && dragging.status !== status;
          if (!isOpen(status)) {
            return (
              <button
                key={status}
                type="button"
                onClick={() => column.length > 0 && openColumn(status)}
                onDragOver={(e) => {
                  if (!dragging) return;
                  e.preventDefault();
                  setOver(status);
                }}
                onDragLeave={() => setOver((o) => (o === status ? null : o))}
                onDrop={(e) => (e.preventDefault(), drop(status))}
                aria-label={column.length > 0 ? `Open ${statusLabel(status)} (${column.length})` : `${statusLabel(status)} (0)`}
                aria-disabled={column.length === 0}
                title={column.length > 0 ? `Open ${statusLabel(status)}` : `${statusLabel(status)}: no tasks`}
                className={`flex min-h-64 w-full flex-col items-center gap-3 rounded-2xl border px-1 py-3 text-muted transition-colors focus-visible:outline-2 focus-visible:outline-accent ${column.length > 0 ? "hover:bg-hover hover:text-foreground" : "cursor-default"} ${target ? "border-accent bg-accent-soft/60" : "border-border bg-surface"}`}
              >
                <span className="rounded-full bg-hover px-2 py-0.5 text-xs font-medium tabular-nums">{column.length}</span>
                <StatusIcon status={status} />
                <span className="text-sm font-semibold [writing-mode:vertical-rl]">{statusLabel(status)}</span>
              </button>
            );
          }
          return (
            <div
              key={status}
              onDragOver={(e) => {
                if (!dragging) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setOver(status);
              }}
              onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver((o) => (o === status ? null : o))}
              onDrop={(e) => (e.preventDefault(), drop(status))}
              className={`flex min-h-64 min-w-0 flex-col gap-3 rounded-2xl border p-3 transition-colors ${target ? "border-accent bg-accent-soft/60" : "border-border bg-surface"}`}
            >
              <div className="flex items-center gap-2 px-1 pt-0.5">
                <span className="text-muted"><StatusIcon status={status} /></span>
                <h3 className="truncate text-sm font-semibold">{statusLabel(status)}</h3>
                <span className="rounded-full bg-hover px-2 py-0.5 text-xs font-medium tabular-nums text-muted">{column.length}</span>
                {openCols && openCols.length > 1 && (
                  <button type="button" onClick={() => foldColumn(status)} aria-label={`Fold ${statusLabel(status)}`} title="Fold" className="ml-auto rounded-md px-1.5 text-muted hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent">
                    ‹
                  </button>
                )}
              </div>
              {column.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border py-4">
                  <EmptyState compact title={dragging ? "Drop here" : "No tasks"} />
                </div>
              ) : (
                <ul className="flex flex-col gap-2">
                  {column.map((item) => {
                    const movable = canMove(item);
                    return (
                      <li key={item.id}>
                        <div
                          data-task={item.id}
                          draggable={movable && openId !== item.id}
                          onDragStart={(e) => {
                            e.dataTransfer.setData("text/plain", item.id);
                            e.dataTransfer.effectAllowed = "move";
                            setDragging(item);
                          }}
                          onDragEnd={() => (setDragging(null), setOver(null))}
                          title={movable && openId !== item.id ? "Drag to another column to change its status" : undefined}
                          className={`flex flex-col gap-1.5 rounded-xl border p-3 text-left transition-[border-color,box-shadow,opacity] duration-150 hover:shadow-sm w-full ${TINT[item.priority] ?? "border-border bg-surface hover:border-accent/50"} ${assignedToMe(item) ? "border-l-4 border-l-accent" : ""} ${movable ? "cursor-grab active:cursor-grabbing" : ""} ${dragging?.id === item.id ? "opacity-40" : ""}`}
                        >
                          <span className="flex items-start justify-between gap-2">
                            <span className="flex min-w-0 items-start gap-1.5">
                              <button type="button" onClick={() => onOpen(item)} aria-label={`View ${item.title}`} className="line-clamp-2 min-w-0 text-left text-sm font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-accent">{item.title}</button>
                              <button
                                type="button"
                                onClick={() => toggleCard(item.id)}
                                aria-expanded={openId === item.id}
                                aria-label={`${openId === item.id ? "Hide" : "Show"} details of ${item.title}`}
                                className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-border bg-background/70 text-muted transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
                              >
                                <ChevronRightIcon width={12} height={12} className={`transition-transform duration-150 ${openId === item.id ? "-rotate-90" : ""}`} />
                              </button>
                            </span>
                            <QuickAssignees passive hideEmpty item={item} size={22} onSaved={onSaved} />
                          </span>
                          <span className="flex items-center gap-3 text-xs">
                            <span className="font-mono text-muted">{item.id}</span>
                            <QuickPriority item={item} onSaved={onSaved} />
                          </span>
                          <span className="flex flex-col gap-0.5 text-[11px] text-muted">
                            <span>{[item.type, sprintLabel(item.sprint)].filter(Boolean).join(" · ")}</span>
                            <span>Expected ETA: {item.deadline ? formatDeadline(item.deadline) : "–"}</span>
                            <span>Developer ETA: {item.leadDeadline ? formatDeadline(item.leadDeadline) : "–"}</span>
                          </span>
                          {openId === item.id && (
                            <div data-card-details className="mt-1 flex cursor-default flex-col gap-3 border-t border-border/70 pt-3" onClick={(e) => e.stopPropagation()}>
                              <button type="button" onClick={() => onOpen(item)} className="flex w-fit items-center gap-1.5 text-xs font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent">
                                Open full details <kbd className="rounded border border-border px-1 font-sans text-[10px] font-normal text-muted">Ctrl F</kbd>
                              </button>
                              <TaskDetailsBody item={item} />
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      {asking && (
        <BacklogDrawer
          heading={`Move to ${statusLabel(asking.status)}`}
          subtitle={asking.item.title}
          submitLabel="Move task"
          compact
          onSubmit={async () => {
            if (!reason.trim()) return false;
            openColumn(asking.status);
            const saved = await onMove(asking.item, asking.status, reason.trim());
            return saved ? undefined : false;
          }}
          canSubmit={!!reason.trim()}
          onClose={() => setAsking(null)}
        >
          <TextAreaField label="Why is it blocked or on hold?" required value={reason} onChange={setReason} rows={3} />
        </BacklogDrawer>
      )}
    </section>
  );
}
