"use client";

import TimeBadge from "@/features/timetracking/TimeBadge";
import { TypeLabel } from "@/components/ui/Badge";
import FitList from "@/components/ui/FitList";
import { useRef, useState } from "react";
import { useStatusFold } from "@/hooks/useStatusFold";
import { MESSAGES_LABEL } from "@/constants/work";
import { useOpenNotification } from "@/features/notifications/open";
import { useNotificationStore } from "@/features/notifications/store";
import ColumnEmpty from "@/components/ui/ColumnEmpty";
import type { BacklogItemData, Status } from "@/types/backlog";
import { formatDeadline, ticketsOpen } from "../utils";
import ReopenedBadge from "./ReopenedBadge";
import AddTicketButton from "./AddTicketButton";
import TicketMore from "./TicketMore";
import TaskCard from "./TaskCard";
import { QuickAssignee, QuickPriority } from "./TicketQuickEdit";

/** Which statuses open first when the board has room for only some: the work in hand, then the others in this order. */
const OPEN_FIRST = ["In Progress", "To Do", "Ready for QA", "Testing", "Done"];

/** The columns of the board, in order, and the statuses each holds (Blocked and On hold stay in To Do with their own badge). */
const COLUMNS: { title: string; statuses: readonly Status[]; /** The status a card dropped here is moved to. */ drop?: Status }[] = [
  { title: "To Do", statuses: ["Open", "Blocked", "On hold"], drop: "Open" },
  { title: "In Progress", statuses: ["In progress"], drop: "In progress" },
  { title: "Ready for QA", statuses: ["Ready for QA"], drop: "Ready for QA" },
  { title: "Testing", statuses: ["Testing"], drop: "Testing" },
  { title: "Done", statuses: ["Done"], drop: "Done" },
];

const TICKET_OPEN_FIRST = ["In Progress", "To Do", "Ready for QA", "Done"];
/** The columns of a Subtask's Tickets. Blocked and On hold stay in To Do; they get a column of their own only while the status filter is set to one of them (see `only`). */
const TICKET_COLUMNS: typeof COLUMNS = [
  { title: "To Do", statuses: ["Open", "Blocked", "On hold"], drop: "Open" },
  { title: "In Progress", statuses: ["In progress"], drop: "In progress" },
  { title: "Ready for QA", statuses: ["Ready for QA"], drop: "Ready for QA" },
  { title: "Done", statuses: ["Done"], drop: "Done" },
];

/** A task's Subtasks as a board, Jira style: a column per status  with its count and a card per Subtask (ID, title, priority, assignee, created date). Click a card to open the Subtask. */
export default function TicketBoard({ tickets, onOpen, selectedId, onMove, onSaved, collapseSidebar = true, level = "Subtask", only = "" }: { /** What the cards are: a Subtask's Tickets get their own statuses, no chat and no Create Ticket. */ level?: "Subtask" | "Ticket"; /** The status the page is filtered to: Blocked or On hold then get their own column. */ only?: "" | Status; /** Called after a card's priority or assignee was changed from the board, so the Subtasks are read again. */ onSaved?: () => void; tickets: readonly BacklogItemData[]; /** Collapse the sidebar while one of the cards is open (the board is squeezed then); the page turns it off when it has room. */ collapseSidebar?: boolean; onOpen?: (ticket: BacklogItemData) => void; /** The Subtask whose details are showing: its card is marked. */ selectedId?: string; /** Makes the cards draggable; called with the Subtask and the status of the column it was dropped on (the caller decides whether that is allowed). */ onMove?: (ticket: BacklogItemData, to: Status) => void }) {
  const held = only === "Blocked" || only === "On hold" ? only : null;
  const cols = level !== "Ticket" ? COLUMNS : held ? [{ title: held, statuses: [held] as readonly Status[], drop: held }, ...TICKET_COLUMNS.filter((c) => c.title !== "To Do")] : TICKET_COLUMNS;
  const first = level === "Ticket" ? TICKET_OPEN_FIRST : OPEN_FIRST;
const [dragging, setDragging] = useState<string | null>(null);
  // Only one card is open at a time: opening another closes the open one.
  const [openId, setOpenId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  // The unread notices about a Subtask (its own code), shown on its card like a task's.
  const notices = useNotificationStore((s) => s.items);
  const openNotification = useOpenNotification();
  const unreadFor = (t: BacklogItemData) => notices.filter((n) => !n.read && n.taskCode === t.id).length;
  // The statuses fold into slim vertical bars: how many are open follows the width of the board (In Progress first, statuses with cards before empty ones), see useStatusFold.
  const wrap = useRef<HTMLDivElement>(null);
  const fold = useStatusFold(wrap, cols.map((c) => c.title), first, (title) => tickets.some((t) => cols.find((c) => c.title === title)?.statuses.includes(t.status)), openId !== null, "In Progress");
  /** Dropping a card on a status (its column, or its slim bar when it is empty or folded) moves it there. */
  const drop = (col: (typeof cols)[number]) =>
    onMove && col.drop
      ? {
          onDragOver: (e: React.DragEvent) => (e.preventDefault(), setOver(col.title)),
          onDragLeave: () => setOver((o) => (o === col.title ? null : o)),
          onDrop: (e: React.DragEvent) => {
            e.preventDefault();
            const t = tickets.find((x) => x.id === (dragging ?? e.dataTransfer.getData("text/plain")));
            setOver(null);
            setDragging(null);
            if (t && !col.statuses.includes(t.status)) onMove(t, col.drop as Status);
          },
        }
      : {};
  // One status column.
  const renderCol = (col: (typeof cols)[number]) => {
          const cards = tickets.filter((t) => col.statuses.includes(t.status));
          if (fold.isFolded(col.title))
            return (
              <button
                key={col.title}
                type="button"
                onClick={() => fold.toggle(col.title)}
                aria-expanded="false"
                aria-label={`Show ${col.title}, ${cards.length}`}
                aria-disabled={fold.isEmpty(col.title) || undefined} {...drop(col)} title={fold.isEmpty(col.title) ? `${col.title}: nothing here` : `Show ${col.title}`}
                className={`anim-fade-up aria-disabled:cursor-not-allowed aria-disabled:opacity-60 ${over === col.title ? "border-accent bg-accent-soft/40 opacity-100!" : ""} flex h-52 w-11 shrink-0 flex-col items-center gap-2 card px-1 py-3 text-[11.5px] font-semibold text-muted transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent self-stretch`}
              >
                <span className="rounded-full bg-hover px-2 py-0.5 text-[11.5px] font-medium">{cards.length}</span>
                <span className="whitespace-nowrap [writing-mode:vertical-rl]">{col.title}</span>
              </button>
            );
          return (
            <section
              key={col.title}
              aria-label={`${col.title}, ${cards.length}`}
              {...drop(col)}
            data-status-column
            className={`flex min-w-[12.5rem] flex-1 flex-col gap-2 self-start rounded-2xl border p-2.5 transition-[flex-grow,border-color,background-color] duration-200 min-h-[14rem] has-[[data-disclosure][aria-expanded=true]]:flex-[3] ${over === col.title ? "border-accent bg-accent-soft/30" : "border-border bg-surface"}`}
            >
              <h3 className="flex items-baseline gap-2 px-1 text-[11.5px] font-semibold">
                {col.title} <span className="rounded-full bg-hover px-2 py-0.5 text-[11.5px] font-medium">{cards.length}</span>
                <button type="button" onClick={() => fold.toggle(col.title)} aria-expanded="true" aria-label={`Hide ${col.title}`} title={`Hide ${col.title}`} className="ml-auto rounded-md px-1.5 text-muted transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent">‹</button>
              </h3>
              {cards.length === 0 ? (
                <ColumnEmpty>{level === "Ticket" ? "No Tickets" : "No Subtasks"}</ColumnEmpty>
              ) : (
                // Each column scrolls on its own, within the height of the screen, so a column with many Subtasks doesn't make the page long.
                <FitList className="flex flex-col gap-2 p-0.5 pr-1.5">
                  {cards.map((t) => (
                    <li
                      key={t.id}
                      draggable={!!onMove}
                      onDragStart={onMove ? (e) => (e.dataTransfer.setData("text/plain", t.id), e.dataTransfer.effectAllowed = "move", setDragging(t.id)) : undefined}
                      onDragEnd={onMove ? () => (setDragging(null), setOver(null)) : undefined}
                      className={dragging === t.id ? "opacity-50" : ""}
                    >
                      <TaskCard
                        status={t.status}
                        collapseSidebar={collapseSidebar}
                        title={t.title}
                        headerExtra={<><span className="flex items-center text-[10px] leading-none text-muted"><TypeLabel type={t.workType ?? "Task"} /></span>{openId === t.id && <><TimeBadge time={t.time} />{ticketsOpen(t.status) && <AddTicketButton subtask={t} onCreated={onSaved} iconOnly />}</>}</>}
                        footer={openId !== t.id && (t.time || ticketsOpen(t.status)) ? <span className="ml-auto flex items-center gap-1.5"><TimeBadge time={t.time} />{ticketsOpen(t.status) && <AddTicketButton subtask={t} onCreated={onSaved} iconOnly />}</span> : undefined}
                        code={t.id}
                        priority={t.priority}
                        priorityControl={<QuickPriority ticket={t} onSaved={onSaved} />}
                        unread={unreadFor(t)}
                        onBell={() => { const n = notices.find((x) => !x.read && x.taskCode === t.id); if (n) openNotification(n); }}
                        onOpen={onOpen ? () => onOpen(t) : undefined}
                        ariaLabel={`Open ${t.title}`}
                        more={level === "Ticket" ? undefined : <TicketMore ticket={t} board />} open={openId === t.id} onOpenChange={(o) => setOpenId(o ? t.id : null)}
                        moreLabel={`${MESSAGES_LABEL.toLowerCase()} and details`}
                        className={`${selectedId === t.id ? "ring-2 ring-accent" : ""} ${onMove ? "cursor-grab" : ""}`}
                        // The assignee sits at the right end of the id / priority row.
                        people={<span onClick={(e) => e.stopPropagation()}><QuickAssignee ticket={t} onSaved={onSaved} /></span>}
                        badges={
                          <>
                            <ReopenedBadge item={t} />
                          </>
                        }
                      >
                        <span className="truncate" title={`Created ${t.created ? formatDeadline(t.created) : "–"} by ${t.createdBy ?? "–"}${t.createdByTeam ? ` (${t.createdByTeam})` : ""}`}>{t.created ? formatDeadline(t.created) : "–"} · {t.createdBy ?? "–"}{t.createdByTeam ? ` · ${t.createdByTeam}` : ""}</span>
                      </TaskCard>
                    </li>
                  ))}
                </FitList>
              )}
            </section>
          );
  };
  return (
    <div ref={wrap} className="-mx-1 px-1 pb-1">
      {/* The open statuses side by side and, in ONE line at the right, the folded ones as slim vertical bars (count on top, name written vertically). */}
      <div className="flex items-stretch gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3 self-start">{cols.map((c) => (fold.isFolded(c.title) ? null : renderCol(c)))}</div>
        <div className="flex shrink-0 items-stretch gap-2 empty:hidden">{cols.map((c) => (fold.isFolded(c.title) ? renderCol(c) : null))}</div>
      </div>
    </div>
  );
}
