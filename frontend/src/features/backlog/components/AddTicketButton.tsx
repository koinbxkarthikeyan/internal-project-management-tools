"use client";

import { ticketsOpen } from "../utils";
import { useState } from "react";
import { createPortal } from "react-dom";
import { PlusIcon } from "@/components/ui/icons";
import { useSideTip } from "@/components/ui/SideTip";
import type { BacklogItemData } from "@/types/backlog";
import TicketDrawer from "./TicketDrawer";

/**
 * The Create Ticket button on a Subtask's row or card, in the same style and place as a task's Create Subtask button. It exists only while the Subtask is Ready for QA (the server
 * refuses a Ticket at any other time); it opens the Ticket form for that Subtask, so the new Ticket is linked to it and to its Backlog item. A click on it never opens the row or card.
 */
export default function AddTicketButton({ subtask, onCreated, iconOnly = false }: { subtask: BacklogItemData; onCreated?: () => void; /** Only the plus icon (a list row), with "Create Ticket" in a tooltip on hover or focus. */ iconOnly?: boolean }) {
  const [creating, setCreating] = useState(false);
  const tip = useSideTip("Create Ticket");
  if (subtask.type !== "Subtask" || !ticketsOpen(subtask.status)) return null;
  return (
    <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} onSubmit={(e) => e.stopPropagation()} className="inline-flex">
      <button
        type="button"
        onClick={() => setCreating(true)}
        {...(iconOnly ? { "aria-label": "Create Ticket", ...tip.props } : {})}
        className={`inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-accent/30 bg-accent-soft/60 text-[11.5px] font-semibold text-accent transition-colors hover:border-accent/50 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-accent ${iconOnly ? "w-6 justify-center" : "px-2.5"}`}
      >
        <PlusIcon width={iconOnly ? 12 : 12} height={iconOnly ? 12 : 12} />{!iconOnly && " Create Ticket"}
      </button>
      {iconOnly && tip.bubble}
      {creating && typeof document !== "undefined" && createPortal(
        <div onClick={(e) => e.stopPropagation()} onSubmit={(e) => e.stopPropagation()}>
          <TicketDrawer subtask={subtask} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); onCreated?.(); }} />
        </div>,
        document.body,
      )}
    </span>
  );
}
