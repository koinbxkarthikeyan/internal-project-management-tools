"use client";

import { STATUS_CARD } from "../statusCard";
import type { ReactNode } from "react";
import BackLink from "./BackLink";
import Breadcrumb from "./Breadcrumb";
import AssigneeStack, { assigneePeople } from "@/components/ui/AssigneeStack";
import { PriorityBadge, StatusBadge } from "@/components/ui/Badge";
import { useUsers } from "@/features/users/hooks/useUsers";
import { sprintLabel } from "@/constants/backlog-options";
import type { BacklogItemData } from "@/types/backlog";
import { formatDeadline } from "../utils";
import { GivenPeople } from "./TicketQuickEdit";

/** The top of a level's page: a link up, the Backlog → Subtask → Ticket trail, then the item's code, title, status, priority, people, dates and (for a parent) how many of its children are done. */
export default function ItemHeader({ item, back, trail, actions }: { item: BacklogItemData; back: { href: string; label: string }; trail: Parameters<typeof Breadcrumb>[0]["trail"]; actions?: ReactNode }) {
  const users = useUsers();
  const stats = item.ticketStats;
  const kids = item.type === "Subtask" ? "Tickets" : "Subtasks";
  return (
    <header className="flex flex-col gap-3">
      <BackLink href={back.href} label={back.label} />
      <Breadcrumb trail={trail} />
      <div className={`card flex flex-col gap-3 p-4 sm:p-5 ${STATUS_CARD[item.status]}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted"><span className="rounded-md bg-hover px-2 py-0.5 font-mono font-semibold text-foreground">{item.id}</span>{item.type !== "Subtask" && item.type !== "Ticket" ? item.type : item.type === "Ticket" ? item.workType ?? "Ticket" : "Subtask"}</p>
            <h1 className="break-words text-lg font-medium sm:text-xl">{item.title}</h1>
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <StatusBadge status={item.status} />
          <PriorityBadge priority={item.priority} /><GivenPeople given={item.userPriorities} />
          {item.assignees ? <AssigneeStack passive people={assigneePeople(item.assignees, users)} size={24} /> : <span className="text-muted">Unassigned</span>}
          {item.deadline && <span className="text-muted">Due {formatDeadline(item.deadline)}</span>}
          {item.sprint && <span className="text-muted">{sprintLabel(item.sprint)}</span>}
          {stats && (
            <span className="flex items-center gap-2 text-muted">
              <span className="h-1.5 w-24 overflow-hidden rounded-full bg-hover" aria-hidden="true"><span className="block h-full bg-accent" style={{ width: `${stats.total ? Math.round((stats.done / stats.total) * 100) : 0}%` }} /></span>
              {stats.total ? `${stats.done} of ${stats.total} ${kids} done` : `No ${kids} yet`}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
