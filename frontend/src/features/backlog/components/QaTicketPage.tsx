"use client";

import { ticketsOpen } from "../utils";
import { useCallback, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import PageSkeleton from "@/components/layout/PageSkeleton";
import { MY_TASK_HREF, READY_FOR_QA_HREF } from "@/constants/work";
import { getErrorMessage } from "@/lib/apiClient";
import * as backlogService from "@/services/backlogService";
import type { BacklogItemData, Status } from "@/types/backlog";
import BackLink from "./BackLink";
import ChildItems from "./ChildItems";
import TicketView from "./TicketView";

const STATUSES: readonly string[] = ["Open", "In progress", "Ready for QA", "Testing", "Blocked", "On hold", "Done"];

/** A Subtask as its own full page (no window over the task). Back returns to its task, with the Subtask still marked there. `status` (from a card dropped on a board column) waits for its comment. */
export default function QaTicketPage() {
  const mine = usePathname().startsWith(MY_TASK_HREF);
  const area = mine ? MY_TASK_HREF : READY_FOR_QA_HREF;
  const params = useSearchParams();
  const id = Number(params.get("id"));
  const wanted = params.get("status");
  const [loaded, setLoaded] = useState<{ ticket: BacklogItemData; task: BacklogItemData } | null>(null);
  const [error, setError] = useState("");
  const invalid = !Number.isInteger(id) || id <= 0;

  const load = useCallback((isCancelled: () => boolean = () => false) => {
    if (invalid) return;
    (async () => {
      const ticket = await backlogService.getItemByApiId(id);
      const parent = Number(ticket.parent?.split("-")[1]);
      if (!Number.isInteger(parent) || parent <= 0) throw new Error("That Subtask's task isn't available.");
      const task = await backlogService.getItemByApiId(parent);
      if (!isCancelled()) setLoaded({ ticket, task });
    })().catch((err) => !isCancelled() && setError(getErrorMessage(err)));
  }, [id, invalid]);
  useEffect(() => {
    let cancelled = false;
    load(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [load]);

  // How many Tickets the Subtask has. With none the page is the Subtask's own details (with a Create Ticket button); once it has Tickets the Tickets take the page.
  const [ticketCount, setTicketCount] = useState<number | null>(null);
  const subtaskId = loaded?.ticket.id;
  const open = loaded ? ticketsOpen(loaded.ticket.status) : false;
  useEffect(() => {
    if (!subtaskId || !open) return;
    let live = true;
    backlogService.getTickets(subtaskId).then((t) => live && setTicketCount(t.length), () => live && setTicketCount(0));
    return () => {
      live = false;
    };
  }, [subtaskId, open, loaded]);

  if (error || invalid) {
    return (
      <div className="flex flex-col gap-4">
        <BackLink href={area} label={mine ? "Back to My Task" : "Back to QA Workspace"} />
        <p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error || "That Subtask isn't available."}</p>
      </div>
    );
  }
  if (!loaded) return <PageSkeleton />;
  const { ticket, task } = loaded;
  return (
    <div className="flex flex-col gap-4">
      <BackLink fromHistory href={`${area}/task?id=${task.apiId}&ticket=${encodeURIComponent(ticket.id)}`} label="Back" />
      <TicketView
        key={ticket.id}
        ticket={ticket}
        task={task}
        initialStatus={wanted && STATUSES.includes(wanted) ? (wanted as Status) : undefined}
        onChanged={() => load()}
        // Tickets (Create Ticket, List and Board) exist only while the Subtask is Ready for QA; otherwise nothing of them is shown.
        below={ticketsOpen(ticket.status) && (ticketCount ?? 0) > 0 ? (hide) => (
          <section aria-label="Tickets" className="flex flex-col gap-3">
            <ChildItems onHide={hide} parent={ticket} onChanged={() => load()} />
          </section>
        ) : undefined}
      />
    </div>
  );
}
