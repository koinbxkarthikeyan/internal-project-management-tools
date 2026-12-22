"use client";

import { ticketsOpen } from "../utils";
import { STATUS_ROW } from "../statusCard";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ListIcon } from "@/components/ui/icons";
import ModalClose from "@/components/ui/ModalClose";
import { getItem } from "@/services/backlogService";
import type { BacklogItemData } from "@/types/backlog";
import { itemHref } from "../hierarchyHref";
import ChildItems from "./ChildItems";
import { TimeLogs } from "./TicketDetail";
import TicketView from "./TicketView";

/**
 * A Subtask's details as a popup over the page it was clicked on (its Backlog item's Subtasks, or the Ready for QA list): the Subtask in full (inline editing of its status, priority,
 * assignees, title and description; attachments; Work Chat and Activity), its time logs, and its Tickets: the Tickets section, with Create Ticket, only while it is Ready for QA.
 * Close, Escape or a click on the dimmed page shuts it; `onChanged` lets the page behind reload what a change touched.
 */
export default function SubtaskDialog({ subtask, onClose, onChanged }: { subtask: BacklogItemData; onClose: () => void; onChanged?: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [item, setItem] = useState(subtask);
  const [backlog, setBacklog] = useState<BacklogItemData | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  // The Subtask as the server has it now, and the Backlog item above it; read again after each change made in the popup.
  useEffect(() => {
    let live = true;
    getItem(subtask.id).then((s) => live && setItem(s)).catch(() => undefined);
    if (subtask.parent) getItem(subtask.parent).then((b) => live && setBacklog(b)).catch(() => undefined);
    return () => { live = false; };
  }, [subtask.id, subtask.parent, version]);
  const changed = () => { setVersion((v) => v + 1); onChanged?.(); };

  return (
    <dialog
      ref={ref}
      aria-label={`Subtask ${item.id}`}
      onClose={onClose}
      onCancel={(e) => { e.preventDefault(); ref.current?.close(); }}
      onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
      className="m-auto max-h-[94dvh] w-[min(74rem,96vw)] overflow-hidden rounded-2xl border border-border bg-surface p-0 text-foreground shadow-modal backdrop:bg-foreground/30 backdrop:backdrop-blur-[2px]"
    >
      <div className="flex max-h-[94dvh] flex-col">
        <header className={`flex items-center gap-3 border-b border-border px-4 py-3 sm:px-5 ${STATUS_ROW[item.status]}`}>
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent" aria-hidden="true"><ListIcon width={18} height={18} /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold">Subtask details</h2>
            <p className="truncate text-xs text-muted">Everything about this Subtask in one place.</p>
          </div>
          {item.apiId != null && <Link href={itemHref(item)} className="hidden h-9 items-center rounded-lg border border-border px-3 text-xs font-semibold hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent sm:inline-flex">Open full page</Link>}
          <ModalClose onClick={() => ref.current?.close()} />
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto bg-background/60 p-3 sm:p-4">
          {backlog ? (
            <TicketView
              key={subtask.id}
              contained
              ticket={item}
              task={backlog}
              onChanged={changed}
              below={(
                <div className="flex flex-col gap-4 border-t border-border/60 pt-4">
                  <TimeLogs code={item.id} />
                  {/* Tickets exist only while the Subtask is Ready for QA; before that, and once it moves on, nothing of them is shown (the ones already made are kept). */}
                  {ticketsOpen(item.status) && (
                    <section aria-label="Tickets" className="flex flex-col gap-3 border-t border-border/60 pt-4">
                      <ChildItems parent={item} onChanged={changed} />
                    </section>
                  )}
                </div>
              )}
            />
          ) : <div className="h-40 animate-pulse rounded-xl bg-hover" role="status" aria-label="Loading" />}
        </div>
      </div>
    </dialog>
  );
}
