"use client";

import TaskComments from "@/features/comments/TaskComments";
import { ticketsOpen } from "../utils";
import { MESSAGES_LABEL } from "@/constants/work";
import { useState } from "react";
import TabSwap from "@/components/ui/TabSwap";
import AssigneeStack, { assigneePeople } from "@/components/ui/AssigneeStack";
import { PriorityBadge, StatusBadge } from "@/components/ui/Badge";
import { SprintName } from "@/components/ui/NameWithIcon";
import ChildItems from "./ChildItems";
import { useUsers } from "@/features/users/hooks/useUsers";
import type { BacklogItemData } from "@/types/backlog";
import { GivenPeople } from "./TicketQuickEdit";

const when = (iso?: string) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "–";
};

/**
 * What a Subtask's arrow opens, in the List View (under its row) and in the Board View (inside its card), on its **Tickets** first (a Subtask that can have them), then **Details**: **Details** (who created it and their team, the assigned team, the date,
 * the status, priority, dates, parent task, sprint and the description, as on the Subtask's own page) and **Comments** (the Subtask's own conversation). Clicks inside it never open or select the Subtask.
 */
export default function TicketMore({ ticket, board = false }: { ticket: BacklogItemData; /** Inside a board card: with its Work Chat as a last tab (a list row has the comment icon instead). */ board?: boolean }) {
  const users = useUsers();
  const [tab, setTab] = useState<"details" | "tickets" | "comments">(ticket.type === "Subtask" && ticketsOpen(ticket.status) ? "tickets" : "details"); // opens on its Tickets when it has them, else its details
  const tabClass = (on: boolean) => `rounded-md px-2.5 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-accent ${on ? "bg-accent-soft font-medium text-accent" : "text-muted hover:bg-hover hover:text-foreground"}`;
  return (
    <div className="flex flex-col gap-2 border-t border-border/70 px-3 py-2" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <div role="tablist" aria-label={`${ticket.id} details and ${MESSAGES_LABEL.toLowerCase()}`} className="flex gap-1">
        {ticket.type === "Subtask" && ticketsOpen(ticket.status) && <button type="button" role="tab" aria-selected={tab === "tickets"} onClick={() => setTab("tickets")} className={tabClass(tab === "tickets")}>Tickets</button>}
        <button type="button" role="tab" aria-selected={tab === "details"} onClick={() => setTab("details")} className={tabClass(tab === "details")}>Details</button>
        {board && <button type="button" role="tab" aria-selected={tab === "comments"} onClick={() => setTab("comments")} className={tabClass(tab === "comments")}>{MESSAGES_LABEL}</button>}
      </div>
      <TabSwap id={tab}>
        {tab === "comments" ? (
          <TaskComments taskId={ticket.id} small />
        ) : tab === "tickets" ? (
          <ChildItems parent={ticket} compact onLoaded={(n) => n === 0 && setTab((t) => (t === "tickets" ? "details" : t))} />
        ) : (
          <dl className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-x-2 gap-y-1.5 text-xs">
            <dt className="text-muted">Status</dt>
            <dd><StatusBadge status={ticket.status} /></dd>
            <dt className="text-muted">Assignee</dt>
            <dd>{ticket.assignees?.length ? <AssigneeStack passive people={assigneePeople(ticket.assignees, users)} size={22} /> : "Unassigned"}</dd>
            <dt className="text-muted">Assigned team</dt>
            <dd>{ticket.assignees ? ([...new Set(assigneePeople(ticket.assignees, users).map((p) => p.team).filter(Boolean))].join(", ") || ticket.assignedTeam || "No team") : "–"}</dd>
            <dt className="text-muted">Priority</dt>
            <dd className="inline-flex items-center gap-1"><PriorityBadge priority={ticket.priority} /><GivenPeople given={ticket.userPriorities} /></dd>
            <dt className="text-muted">Created by</dt>
            <dd className="break-words">{ticket.createdBy ?? "–"}{ticket.createdByTeam ? ` · ${ticket.createdByTeam}` : ""}</dd>
            <dt className="text-muted">Created</dt>
            <dd>{when(ticket.createdAt)}</dd>
            <dt className="text-muted">Updated</dt>
            <dd>{when(ticket.updatedAt)}</dd>
            <dt className="text-muted">Sprint</dt>
            <dd><SprintName name={ticket.sprint} /></dd>
            {ticket.parent && (
              <>
                <dt className="text-muted">Parent task</dt>
                <dd className="font-mono text-muted">{ticket.parent}</dd>
              </>
            )}
            {ticket.description && (
              <>
                <dt className="self-start text-muted">Description</dt>
                <dd className="whitespace-pre-line break-words">{ticket.description}</dd>
              </>
            )}
          </dl>
        )}
      </TabSwap>
    </div>
  );
}
