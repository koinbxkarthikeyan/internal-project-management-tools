"use client";

import QuickComment from "./QuickComment";
import TimeBadge from "@/features/timetracking/TimeBadge";
import { MESSAGES_LABEL } from "@/constants/work";
import { disclosureKeys } from "@/lib/disclosureKeys";
import { useState } from "react";
import { TypeLabel } from "@/components/ui/Badge";
import type { BacklogItemData, Status } from "@/types/backlog";
import Collapse from "@/components/ui/Collapse";
import FitList from "@/components/ui/FitList";
import { STATUS_CARD, STATUS_ROW } from "../statusCard";
import ReopenedBadge from "./ReopenedBadge";
import AddTicketButton from "./AddTicketButton";
import TicketMore from "./TicketMore";
import { QuickAssignee, QuickPriority, QuickStatus } from "./TicketQuickEdit";
import { useStatusMove } from "./useStatusMove";

/** The statuses a Subtask row can be moved to from its status circle. */
const MOVES: readonly Status[] = ["Open", "In progress", "Ready for QA", "Testing", "Done"];

/**
 * The Subtasks as an expandable list for the List View's left side: each row has its id, title, status, priority and assignee, a button that selects it (the chosen
 * row is highlighted with an accent edge); its background takes the priority colour, as a card on the Board View does and a chevron that opens its details and its comments (TicketMore) without changing the selection.
 */
export default function TicketTree({ tickets, selectedId, onSelect, onSaved }: { tickets: readonly BacklogItemData[]; selectedId?: string; onSelect: (ticket: BacklogItemData) => void; onSaved?: () => void }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const { moveTo, drawer } = useStatusMove(() => onSaved?.());
  // One Subtask open at a time: opening another closes the open one.
  const toggle = (id: string) => setOpen((s) => (s.has(id) ? new Set() : new Set([id])));
  return (
    <>
    {/* The list scrolls inside, within the height of the screen, so many Subtasks don't make the page long. */}
    <FitList className="flex flex-col gap-1 p-0.5 pr-1.5">
      {tickets.map((t) => {
        const selected = selectedId === t.id;
        const expanded = open.has(t.id);
        return (
          <li key={t.id} className={`rounded-lg border transition-colors ${selected ? `border-accent shadow-[inset_3px_0_0_0_var(--accent)] ${STATUS_ROW[t.status]}` : STATUS_CARD[t.status]}`}>
            {/* Anywhere on the row opens the Subtask; the chevron, the pickers and the buttons keep their own clicks (the name button stays for the keyboard). */}
            <div
              className="flex cursor-pointer items-center gap-1 p-0.5"
              onClick={(e) => {
                const el = e.target as HTMLElement;
                if (e.currentTarget.contains(el) && !el.closest("button, a, input, select, textarea, [role=combobox], [role=listbox], [data-disclosure]")) onSelect(t);
              }}
            >
              <button
                type="button"
                onClick={() => toggle(t.id)}
                onKeyDown={disclosureKeys(expanded, () => toggle(t.id))}
                data-disclosure
                aria-expanded={expanded}
                aria-label={`${expanded ? "Hide" : "Show"} ${MESSAGES_LABEL.toLowerCase()} and details of ${t.id}`}
                title={expanded ? `Hide ${MESSAGES_LABEL.toLowerCase()} and details` : `${MESSAGES_LABEL} and details`}
                className="grid size-6 shrink-0 place-items-center rounded-md text-muted hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
              >
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className={`transition-transform ${expanded ? "rotate-90" : ""}`}><path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
              {/* One line when there is room (code, title, type, status, Priority, Assignee); the pickers wrap under the title when the list is narrow. */}
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                <QuickStatus ticket={t} options={MOVES} onPick={(to) => moveTo(t, to)} />
                <button type="button" onClick={() => onSelect(t)} aria-current={selected ? "true" : undefined} title={t.title} className="flex min-w-[10rem] max-w-full flex-[0_1_auto] items-center gap-2 rounded-md px-1 py-0.5 text-left focus-visible:outline-2 focus-visible:outline-accent">
                  <span className="shrink-0 font-mono text-[11.5px] text-muted">{t.id}</span>
                  <ReopenedBadge item={t} />
                  <span className="min-w-0 flex-1 title-tone truncate text-[11.5px] font-medium">{t.title}</span>
                </button>
                <QuickComment taskId={t.id} />
                {/* The type sits right beside the name; the Assignee, Priority and Create Ticket go to the far end. */}
                <span className="flex items-center text-[11.5px] leading-none text-muted"><TypeLabel type={t.workType ?? "Task"} /></span>
                <span className="ml-auto flex flex-wrap items-center gap-1.5 px-1">
                  <TimeBadge time={t.time} />
                  <span className="flex items-center"><QuickAssignee ticket={t} onSaved={onSaved} /></span>
                  <span className="flex items-center"><QuickPriority ticket={t} onSaved={onSaved} /></span>
                  <AddTicketButton subtask={t} onCreated={onSaved} iconOnly />
                </span>
              </div>
            </div>
            <Collapse open={expanded}><TicketMore ticket={t} /></Collapse>
          </li>
        );
      })}
    </FitList>
    {drawer}
    </>
  );
}
