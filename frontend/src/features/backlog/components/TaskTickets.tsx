"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "@/components/ui/icons";
import { getErrorMessage } from "@/lib/apiClient";
import { onExternalChange } from "@/lib/localApi";
import * as backlogService from "@/services/backlogService";
import type { BacklogItemData, Status } from "@/types/backlog";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { refreshTicketViews } from "../ticketRefresh";
import { TICKET_FORM_OPEN_TIP, useTicketFormSlot } from "../ticketFormSlot";
import { useBacklog } from "../context/BacklogContext";
import CreateTicketDrawer from "./CreateTicketDrawer";
import TicketBoard from "./TicketBoard";
import TicketTree from "./TicketTree";
import { NO_TICKET_FILTERS, assignmentSections, filterTickets, groupTickets, type TicketFilters, type TicketGroupBy } from "../ticketFilters";

/**
 * The Subtasks under one task, shown inside that task: each with its code, title, status, priority and assignee, and a Create Subtask button for the people
 * who may add them (QA, Super Admin, enabled Admins). The task itself is the parent: no separate Bug record or heading is involved.
 */
export default function TaskTickets({ task, canCreate = false, variant, selectedId, filters: controlled, groupBy: controlledGroup, onMove, onTickets, onOpen, onChanged, onHide, reloadToken = 0, collapseSidebar }: { task: BacklogItemData; /** Offers the Create Subtask button (the people who may add Subtasks). */ canCreate?: boolean; /** How the Subtasks are laid out: the default block (with its own Board / List switch), the expandable list of the List View, or the board of the Board View (cards can be dragged when `onMove` is given). */ variant: "tree" | "board"; /** The Subtask whose details are showing (marked in the list and on the board). */ selectedId?: string; /** The filters, when the page keeps them (so both layouts share them); otherwise this block keeps its own. */ filters?: TicketFilters; /** The grouping, when the page keeps it (so the filter row can sit above both columns). */ groupBy?: TicketGroupBy; onMove?: (ticket: BacklogItemData, to: Status) => void; /** Leave the whole block out when there is nothing to show and nobody can add one. */ hideWhenEmpty?: boolean; /** Told how many Subtasks the task has, each time they are read. */ /** Show the Subtasks as a board (a column per status: To Do, In Progress, Ready for QA, Testing, Done, each with its count) instead of one list. */ board?: boolean; onCount?: (count: number) => void; /** Given the Subtasks each time they are read. */ onTickets?: (tickets: BacklogItemData[]) => void; /** Opens a Subtask's details (to change its status, for example). */ onOpen?: (ticket: BacklogItemData) => void; /** Changes when the Subtasks should be read again (a Subtask was saved elsewhere). */ reloadToken?: number; /** Called after a Subtask was created (creating one can change who the task is assigned to). */ onHide?: () => void; onChanged?: () => void; /** On the board: collapse the sidebar while a card is open (passed on to the board). */ collapseSidebar?: boolean }) {
  const [tickets, setTickets] = useState<BacklogItemData[] | null>(null);
  const [error, setError] = useState("");
  const { creating, blocked, begin, end } = useTicketFormSlot();
  const { refreshItems } = useBacklog();
  const { user } = useAuth();
  // Filters and grouping come from the Main Task page, which has the filter row; everywhere else (the task panel and drawer) the Subtasks are shown unfiltered and ungrouped.
  const filters = controlled ?? NO_TICKET_FILTERS;
  const groupBy = controlledGroup ?? "";

  const load = useCallback(() => {
    backlogService.getTickets(task.id).then(
      (rows) => (setTickets(rows), setError(""), onTickets?.(rows)),
      (err) => setError(getErrorMessage(err)),
    );
    // `onCount` and `onTickets` only report; a new function each render must not read the Subtasks again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.id]);
  useEffect(load, [load, task.status, reloadToken]);
  useEffect(() => onExternalChange(load), [load]);

  // The filters read the Subtasks as they are now: a Subtask created, edited or reassigned is read again (load) and is filtered at once.
  const shown = tickets ? filterTickets(tickets, filters, user?.id) : [];
  // On the board the columns already are the statuses, so a "+ Status" grouping splits by team only, and plain Status adds no split.
  const boardBy: TicketGroupBy = groupBy === "assigned-status" ? "assigned" : groupBy === "created-status" ? "created" : groupBy === "status" ? "" : groupBy;
  const listOf = (list: BacklogItemData[]) =>
    variant === "tree" ? (
      <TicketTree tickets={list} selectedId={selectedId} onSelect={(t) => onOpen?.(t)} onSaved={() => { load(); if (user) refreshTicketViews(user.id); }} />
    ) : (
      <TicketBoard tickets={list} onOpen={onOpen} selectedId={selectedId} onMove={onMove} onSaved={() => { load(); if (user) refreshTicketViews(user.id); }} collapseSidebar={collapseSidebar} />
    );

  if (task.type === "Subtask") return null;

  return (
    <div className="card-inset p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted">
          Subtasks{tickets && tickets.length > 0 ? ` · ${tickets.length} (${tickets.filter((t) => t.status === "Done").length} done)` : ""}
        </p>
        <div className="flex items-center gap-2">
        {canCreate && (
          <button
            type="button"
            onClick={begin}
            disabled={blocked}
            title={blocked ? TICKET_FORM_OPEN_TIP : undefined}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-accent hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50"
          >
            <PlusIcon width={14} height={14} /> Create Subtask
          </button>
        )}
        {onHide && (
          <button type="button" onClick={onHide} aria-expanded="true" title="Hide Subtasks" className="grid h-8 place-items-center rounded-lg px-2 text-xs font-medium text-muted transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent max-[1399px]:w-8 max-[1399px]:border max-[1399px]:border-border"><ChevronRightIcon width={14} height={14} className="-rotate-90 min-[1400px]:hidden" /><span className="hidden items-center gap-1 leading-none min-[1400px]:inline-flex"><ChevronLeftIcon width={12} height={12} aria-hidden="true" />Hide</span></button>
        )}
        </div>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-300">{error}</p>
      ) : tickets === null ? (
        <p className="mt-2 text-xs text-muted" role="status">Loading…</p>
      ) : tickets.length === 0 ? (
        <p className="mt-2 text-xs text-muted">No Subtasks yet.</p>
      ) : (
        <>
          {shown.length === 0 ? (
            <p className="mt-3 text-xs text-muted">No Subtasks match these filters.</p>
          ) : (
            <div className="mt-3 flex flex-col gap-4">
              {/* The List puts My Subtasks first and the others below (the grouping and the order apply inside each); the Board is one board of everything the "Show" filter lets through. */}
              {(variant === "board" ? [{ key: "all", name: "", items: shown }] : assignmentSections(shown, user?.id)).map((sec) => (
                <section key={sec.key} aria-label={`${sec.name}, ${sec.items.length}`} className="flex flex-col gap-3">
                  {sec.name && (
                    <h3 className="flex items-center gap-2 text-sm font-semibold">
                      {sec.name} <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">{sec.items.length}</span>
                    </h3>
                  )}
                  {groupTickets(sec.items, variant === "board" ? boardBy : groupBy).map((g) => (
                    <section key={g.key || "all"} aria-label={g.name ? `Team ${g.name}, ${g.tickets.length}` : undefined} className="flex flex-col gap-2">
                      {g.name && (
                        <h4 className="flex items-center gap-2 text-sm font-medium text-muted">
                          {g.name} <span className="rounded-full bg-hover px-2 py-0.5 text-xs font-medium">{g.tickets.length}</span>
                        </h4>
                      )}
                      {listOf(g.tickets)}
                    </section>
                  ))}
                </section>
              ))}
            </div>
          )}
        </>
      )}
      {/* In the page itself (not inside a form this block may sit in): a form can't hold a form. */}
      {creating && typeof document !== "undefined" && createPortal(
        <CreateTicketDrawer
          task={task}
          onClose={end}
          onCreated={() => {
            end();
            load();
            // A QA member creating a Subtask is added to the task (and a first Subtask moves it to Testing): the lists, My Task and the page it was made on all read the task again.
            refreshItems();
            if (user) refreshTicketViews(user.id);
            onChanged?.();
          }}
        />,
        document.body,
      )}
    </div>
  );
}
