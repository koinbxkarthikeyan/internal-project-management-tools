"use client";

import { useState } from "react";
import { TextAreaField } from "@/components/ui/FormControls";
import { statusLabel } from "@/constants/backlog-options";
import type { BacklogItemData, Status } from "@/types/backlog";
import BacklogDrawer from "./BacklogDrawer";

/** Asks for the comment a move to Ready for QA or Done needs (a card dropped on that column of a board). Returns false from `onSubmit` to keep it open. */
export default function StatusCommentDrawer({ item, to, onSubmit, onClose }: { item: BacklogItemData; to: Status; onSubmit: (note: string) => Promise<boolean | void>; onClose: () => void }) {
  const [note, setNote] = useState("");
  return (
    <BacklogDrawer heading={`Move ${item.id} to ${statusLabel(to)}`} submitLabel={`Move to ${statusLabel(to)}`} compact narrow canSubmit={note.trim().length > 0} onSubmit={() => onSubmit(note.trim())} onClose={onClose}>
      <TextAreaField label={`Comment for ${item.id} moving to ${statusLabel(to)}`} required rows={4} value={note} onChange={setNote} placeholder={to === "Done" ? "What was done?" : "What should QA check?"} />
    </BacklogDrawer>
  );
}
