"use client";

import TaskComments from "@/features/comments/TaskComments";
import { MESSAGES_LABEL } from "@/constants/work";
import TabSwap from "@/components/ui/TabSwap";
import { disclosureKeys } from "@/lib/disclosureKeys";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronRightIcon } from "@/components/ui/icons";
import { MY_TASK_HREF, READY_FOR_QA_HREF } from "@/constants/work";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getErrorMessage } from "@/lib/apiClient";
import * as backlogService from "@/services/backlogService";
import type { BacklogItemData } from "@/types/backlog";
import TicketTree from "./TicketTree";

/** What a task card opens inside itself with its arrow: its Subtasks (a click opens one); the conversation is the comment icon on the row. Read when opened, not before. */
export default function TaskCardMore({ task, board = false }: { task: BacklogItemData; /** Inside a board card: with its Work Chat as a second tab (a list row has the comment icon instead). */ board?: boolean }) {
  const router = useRouter();
  const { isQa, isAdmin } = useAuth();
  const [tab, setTab] = useState<"tickets" | "comments">("tickets");
  const [tickets, setTickets] = useState<BacklogItemData[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    backlogService.getTickets(task.id).then(setTickets, (err) => setError(getErrorMessage(err)));
  }, [task.id]);
  useEffect(load, [load]);
  const tabClass = (on: boolean) => `rounded-md px-2.5 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-accent ${on ? "bg-accent-soft font-medium text-accent" : "text-muted hover:bg-hover hover:text-foreground"}`;
  const area = isQa || isAdmin ? READY_FOR_QA_HREF : MY_TASK_HREF;
  return (
    <div className="flex flex-col gap-2 border-t border-border/70 pt-2" onClick={(e) => e.stopPropagation()}>
      {board && (
        <div role="tablist" aria-label={`Subtasks and ${MESSAGES_LABEL.toLowerCase()}`} className="flex gap-1">
          <button type="button" role="tab" aria-selected={tab === "tickets"} onClick={() => setTab("tickets")} className={tabClass(tab === "tickets")}>Subtasks{tickets ? ` (${tickets.length})` : ""}</button>
          <button type="button" role="tab" aria-selected={tab === "comments"} onClick={() => setTab("comments")} className={tabClass(tab === "comments")}>{MESSAGES_LABEL}</button>
        </div>
      )}
      <TabSwap id={board ? tab : "tickets"}>
        {board && tab === "comments" ? (
          <TaskComments taskId={task.id} small />
        ) : error ? (
          <p role="alert" className="text-xs text-red-700 dark:text-red-300">{error}</p>
        ) : tickets === null ? (
          <p role="status" className="text-xs text-muted">Loading…</p>
        ) : tickets.length === 0 ? (
          <p className="text-xs text-muted">No Subtasks yet.</p>
        ) : (
          // The same compact rows as the Subtasks list of the task's page (status circle, type, assignee, Priority, Create Ticket); a tall list scrolls inside, fitted to the screen.
          <TicketTree tickets={tickets} onSelect={(t) => router.push(`${area}/ticket?id=${t.apiId}`)} onSaved={load} />
        )}
      </TabSwap>
    </div>
  );
}

/** The arrow in the last column of a list row: right while closed, down while its Subtasks and comments (TaskCardMore) are showing under the row. */
export function RowArrow({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => (e.stopPropagation(), onToggle())}
      onKeyDown={disclosureKeys(open, onToggle)}
      data-disclosure
      aria-expanded={open}
      aria-label={`${open ? "Hide" : "Show"} Subtasks and ${MESSAGES_LABEL.toLowerCase()}`}
      title={open ? `Hide Subtasks and ${MESSAGES_LABEL.toLowerCase()}` : `Subtasks and ${MESSAGES_LABEL.toLowerCase()}`}
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border bg-hover align-middle text-foreground transition-colors hover:bg-border focus-visible:outline-2 focus-visible:outline-accent"
    >
      <ChevronRightIcon width={12} height={12} className={`transition-transform ${open ? "rotate-90" : ""}`} />
    </button>
  );
}
