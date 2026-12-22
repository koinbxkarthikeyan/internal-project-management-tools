"use client";

import { useState, type ReactNode } from "react";
import { useToast } from "@/components/ui/Toast";
import { statusLabel } from "@/constants/backlog-options";
import { getErrorMessage } from "@/lib/apiClient";
import { changeStatusWithDetails } from "@/services/backlogService";
import type { BacklogItemData, Status } from "@/types/backlog";
import { requestChatMove } from "../chatStatusMove";
import StatusCommentDrawer from "./StatusCommentDrawer";
import { NEEDS_COMMENT } from "./TicketDetail";

/**
 * Moving a Subtask or Ticket to another status from a status list, a board drop or a row: `moveTo` saves at once, except for Ready for QA and Done, which ask for a comment first
 * (in the page's Work Chat box when it has one, otherwise in a small form: `drawer`, to be rendered once). `changed` is called after a move was saved; a refused move shows its message.
 */
export function useStatusMove(changed: () => void): { moveTo: (t: BacklogItemData, to: Status) => void; move: (t: BacklogItemData, to: Status, note?: string) => Promise<boolean>; drawer: ReactNode } {
  const toast = useToast();
  const [moving, setMoving] = useState<{ ticket: BacklogItemData; to: Status } | null>(null);
  async function move(t: BacklogItemData, status: Status, note = "Moved on the board") {
    if (t.status === status) return true;
    try {
      await changeStatusWithDetails(t.id, status, note);
      changed();
      return true;
    } catch (err) {
      toast.show(getErrorMessage(err), "danger");
      return false;
    }
  }
  const moveTo = (t: BacklogItemData, to: Status) => {
    if (!NEEDS_COMMENT.includes(to) || t.status === to) return void move(t, to);
    const asked = requestChatMove({ label: `Comment for ${t.id} moving to ${statusLabel(to)}`, submitLabel: `Move to ${statusLabel(to)}`, run: (note) => move(t, to, note) });
    if (!asked) setMoving({ ticket: t, to });
  };
  const drawer = moving ? (
    <div onSubmit={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      <StatusCommentDrawer item={moving.ticket} to={moving.to} onClose={() => setMoving(null)} onSubmit={async (note) => { const ok = await move(moving.ticket, moving.to, note); if (ok) setMoving(null); return ok; }} />
    </div>
  ) : null;
  return { moveTo, move, drawer };
}
