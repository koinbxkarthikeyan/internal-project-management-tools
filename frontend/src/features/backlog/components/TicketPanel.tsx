"use client";

import type { BacklogItemData } from "@/types/backlog";
import FloatingFormPanel from "./FloatingFormPanel";
import { TicketFormFields, useTicketForm } from "./TicketForm";

/** The new-Subtask form as a compact panel at the top of a task's comment section (see FloatingFormPanel). */
export default function TicketPanel({ task, onClose, onCreated }: { task: BacklogItemData; onClose: () => void; onCreated: (ticket: BacklogItemData) => void }) {
  const form = useTicketForm(task, onCreated);
  return (
    <FloatingFormPanel label="Create Subtask" subtitle={`under ${task.id}`} submitLabel="Save Subtask" canSubmit={form.canSubmit} onSubmit={form.submit} onClose={onClose}>
      <TicketFormFields task={task} form={form} compact />
    </FloatingFormPanel>
  );
}
