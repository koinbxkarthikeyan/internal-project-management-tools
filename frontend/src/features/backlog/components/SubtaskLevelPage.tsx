"use client";

import { ticketsOpen } from "../utils";
import PageSkeleton from "@/components/layout/PageSkeleton";
import { ITEMS_HREF, itemHref } from "../hierarchyHref";
import { useHierarchyItem } from "../useHierarchyItem";
import BackLink from "./BackLink";
import ChildItems from "./ChildItems";
import TicketView from "./TicketView";

/**
 * Level 2 → 3: one Subtask, laid out as its own page: the details card (status, people, priority, description, attachments) with Work Chat and Activity beside it.
 * The Tickets (Create Ticket, List and Board) sit at the foot of the details card, and only while the Subtask is Ready for QA: before that, and once it moves on, nothing of them
 * is shown (the Tickets already made are kept). Its Backlog item is the link in "in BLG-…".
 */
export default function SubtaskLevelPage() {
  const { item, above, error, reload, loading } = useHierarchyItem("subtask");
  const backlog = above?.[0];
  if (error) return <div className="flex flex-col gap-4"><BackLink href={ITEMS_HREF} label="Back to Backlog items" /><p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p></div>;
  if (loading || !item || !backlog) return <PageSkeleton />;

  return (
    <div className="flex flex-col gap-4">
      <BackLink href={itemHref(backlog)} label={`Back to ${backlog.id} ${backlog.title}`} />
      <TicketView
        key={item.id}
        ticket={item}
        task={backlog}
        onChanged={reload}
        below={ticketsOpen(item.status) ? (hide) => (
          <section aria-label="Tickets" className="flex flex-col gap-3">
            <ChildItems onHide={hide} parent={item} navigate onChanged={reload} />
          </section>
        ) : undefined}
      />
    </div>
  );
}
