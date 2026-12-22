"use client";

import type { BacklogItemData } from "@/types/backlog";
import BacklogDrawer from "./BacklogDrawer";
import { TicketFormFields, useTicketForm } from "./TicketForm";

/** QA adds a Subtask directly under a task. The Subtask is linked to that task's id and starts in the task's sprint. */
export default function CreateTicketDrawer({ task, onClose, onCreated }: { task: BacklogItemData; onClose: () => void; onCreated: (ticket: BacklogItemData) => void }) {
  const form = useTicketForm(task, onCreated);
  return (
    <BacklogDrawer heading="Create Subtask" submitLabel="Save Subtask" compact columnsWhenShort onSubmit={form.submit} canSubmit={form.canSubmit} onClose={onClose}>
      <TicketFormFields task={task} form={form} />
    </BacklogDrawer>
  );
}
