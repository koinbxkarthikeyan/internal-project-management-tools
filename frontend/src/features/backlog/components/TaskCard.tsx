"use client";

import { useCollapseSidebar } from "@/hooks/useCollapseSidebar";
import { disclosureKeys } from "@/lib/disclosureKeys";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CollapsePanel } from "@/components/ui/Collapse";
import { ChevronRightIcon } from "@/components/ui/icons";
import { usePresence } from "@/hooks/usePresence";
import { PriorityBadge } from "@/components/ui/Badge";
import type { Priority } from "@/types/backlog";
import { STATUS_CARD } from "../statusCard";
import type { Status } from "@/types/backlog";
import TaskCardBadges from "./TaskCardBadges";

/**
 * The one card every board uses (My Task, QA Workspace, a task's Subtasks): the title with, at the top right, the Subtask count and, as a separate element, the unread
 * notifications; the id and priority; the card's own details; and a footer line. Its colours follow the priority (also while it flashes for unread notifications), and a card is as tall as its
 * content (with a small minimum), so there is no empty space under short ones. `edge` is the thin left bar for "assigned to you" (accent) or "has a Subtask for you" (amber).
 */
export default function TaskCard({ headerExtra, priorityControl, title, code, priority, tickets, unread, onBell, badges, edge, onOpen, className = "", ariaLabel, hint, tall = false, children, footer, people, status, lead, codeFirst = false, more, moreLabel = "Subtasks and comments", open: openProp, onOpenChange, collapseSidebar = true }: { /** Shown at the top right, before the bell (the time on a Subtask). */ headerExtra?: ReactNode; /** The task's status: the card's background and border follow it. */ status: Status; /** A mark (the status icon) at the very start of the title line. */ lead?: React.ReactNode; /** Puts the code on the title line, after `lead` and before the title, instead of on the line below. */ codeFirst?: boolean; /** Replaces the plain priority badge (a Subtask card lets its creator and the admins change it from here). */ priorityControl?: React.ReactNode; title: string; code: string; priority: Priority; /** The Subtask count; left out for a Subtask (it has none). */ tickets?: number; unread: number; /** Opens the latest unread notice about the card (marking it read). */ onBell?: () => void; /** Extra badges after the priority (Reopened, Blocked...). */ badges?: React.ReactNode; /** The people on the task (a stack of initials), at the right end of the id / priority line, which is otherwise empty. */ people?: React.ReactNode; edge?: "accent" | "amber" | null; onOpen?: () => void; className?: string; ariaLabel?: string; hint?: string; /** A taller card, for one with long detail lines (My Task: the ETA lines carry their full form). */ tall?: boolean; /** The card's details, one line each. */ children?: React.ReactNode; footer?: React.ReactNode; /** Shown inside the card when its arrow (beside the title) is opened; the card then grows to fit it. Left out, there is no arrow. */ more?: React.ReactNode; /** What the arrow opens, for its tooltip and screen readers ("Subtasks and comments" by default). */ moreLabel?: string; /** The board decides which card is open (only one at a time): when given, the arrow asks `onOpenChange` instead of keeping its own state. */ open?: boolean; onOpenChange?: (open: boolean) => void; /** Collapse the sidebar while the card is open (the default); a page that has room turns it off. */ collapseSidebar?: boolean }) {
  // `open` is the arrow's state; the panel stays mounted while it eases closed (usePresence).
  const [own, setOwn] = useState(false);
  const open = openProp ?? own;
  useCollapseSidebar(open && collapseSidebar);
  const toggle = () => (onOpenChange ? onOpenChange(!open) : setOwn(!open));
  const { mounted, shown } = usePresence(open);
  // A card that is opened is brought to the middle of its column (once the others have eased closed), so the whole of it is in view.
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => card.current?.scrollIntoView({ block: "center", behavior: "smooth" }), 260);
    return () => clearTimeout(t);
  }, [open]);
  return (
    <div
      ref={card}
      role={onOpen ? "button" : undefined}
      tabIndex={onOpen ? 0 : undefined}
      aria-label={ariaLabel}
      title={hint}
      onClick={onOpen}
      onKeyDown={onOpen ? (e) => (e.key === "Enter" || e.key === " ") && e.target === e.currentTarget && (e.preventDefault(), onOpen()) : undefined}
      className={`${unread > 0 ? "card-flash " : ""}group/card @container/card flex ${codeFirst ? "" : tall ? "min-h-[10.5rem]" : "min-h-[8.5rem]"} w-full flex-col ${codeFirst ? "gap-1" : "gap-1.5"} overflow-hidden rounded-xl border p-2 text-left text-[10px] transition-colors focus-visible:outline-2 focus-visible:outline-accent ${STATUS_CARD[status]} ${edge === "amber" ? "shadow-[inset_3px_0_0_0_var(--color-amber-500)]" : edge === "accent" ? "shadow-[inset_3px_0_0_0_var(--accent)]" : ""} ${onOpen ? "cursor-pointer hover:brightness-[.97] dark:hover:brightness-110" : ""} ${className}`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1">
          {lead}
          <span className="shrink-0 font-mono text-[10px] leading-none text-muted">{code}</span>
          {open && <span className="min-w-0 truncate text-[11px] font-medium" title={title}>{title}</span>}
          {more && (
            <button
              type="button"
              onClick={(e) => (e.stopPropagation(), toggle())}
              onKeyDown={disclosureKeys(open, toggle)}
              data-disclosure
              aria-expanded={open}
              aria-label={open ? `Hide ${moreLabel}` : `Show ${moreLabel}`}
              title={open ? `Hide ${moreLabel}` : moreLabel}
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-border bg-hover text-foreground transition-colors hover:bg-border focus-visible:outline-2 focus-visible:outline-accent"
            >
              <ChevronRightIcon width={12} height={12} className={`transition-transform ${open ? "rotate-90" : ""}`} />
            </button>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">{headerExtra}<TaskCardBadges tickets={tickets} unread={unread} onBell={onBell} /></span>
      </span>
      {/* Boards that lead with the id (Subtasks, Tickets): the id and the bell on top, then the whole title on its own (two lines before it is cut) instead of a few letters beside the id. */}
      {codeFirst && !open && <span className="line-clamp-2 break-words text-[11px] font-medium leading-snug" title={title}>{title}</span>}
      {/* A collapsed card: the name and the people share one line (the people level with the name), and the priority, time and type are on the line under it, wrapping when the card is narrow. */}
      {!codeFirst && !open && (
        <span className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-[11px] font-medium" title={title}>{title}</span>
          {people && <span className="ml-auto flex shrink-0 items-center">{people}</span>}
        </span>
      )}
      <span className="flex items-center gap-2">
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="flex items-center [&_*]:!text-[9px] [&_*]:!font-medium [&_*]:!leading-none">{priorityControl ?? <PriorityBadge priority={priority} />}</span>
          {badges}
        </span>
        {people && (codeFirst || open) && <span className="ml-auto flex shrink-0 items-center">{people}</span>}
      </span>
      {/* While the card is open the footer (the Subtask count and Create Subtask) is up under the title, so it stays in reach above the long chat and Subtask list. It eases up as the one at the bottom eases away. */}
      {footer && mounted && <CollapsePanel shown={shown}><span className="flex items-center justify-between gap-2 text-[10px] text-muted">{footer}</span></CollapsePanel>}
      <span className="flex flex-col gap-0.5 text-[10px] text-muted">{children}</span>
      {mounted && <CollapsePanel shown={shown}>{more}</CollapsePanel>}
      {footer && (
        <div inert={open} className="mt-auto">
          <CollapsePanel shown={!open}><span className="flex items-center justify-between gap-2 text-[10px] text-muted">{footer}</span></CollapsePanel>
        </div>
      )}
    </div>
  );
}
