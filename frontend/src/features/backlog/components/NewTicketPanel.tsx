"use client";

import { useState } from "react";
import { Field, SelectField, TextAreaField, TextField } from "@/components/ui/FormControls";
import { useToast } from "@/components/ui/Toast";
import { ITEM_TYPES } from "@/constants/backlog-options";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getErrorMessage } from "@/lib/apiClient";
import { addTicket } from "@/services/backlogService";
import type { BacklogItemData, ItemType, Priority } from "@/types/backlog";
import AssigneeField, { cleanAssignees } from "./AssigneeField";
import FloatingFormPanel from "./FloatingFormPanel";
import { PriorityField } from "./TicketQuickEdit";

/** The new-Ticket form as a compact panel at the top of a Subtask's comment section (typing + in the message box opens it), like the new-Subtask panel of a task. */
export default function NewTicketPanel({ subtask, onClose, onCreated }: { subtask: BacklogItemData; onClose: () => void; onCreated: (ticket: BacklogItemData) => void }) {
  const toast = useToast();
  const { user } = useAuth();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [workType, setWorkType] = useState<ItemType>("Task");
  const [priority, setPriority] = useState<Priority>("Not set");
  const [assignee, setAssignee] = useState("");
  async function submit() {
    try {
      const saved = await addTicket(subtask, { title: title.trim(), description, workType, priority, status: "Open", assignee: cleanAssignees(assignee), startDate: "", due: "", estimatedHours: null, labels: [], reporterId: user?.id ?? "" });
      toast.show("Ticket added");
      onCreated(saved);
    } catch (err) {
      toast.show(getErrorMessage(err), "danger");
      return false;
    }
  }
  return (
    <FloatingFormPanel label="Create Ticket" subtitle={`under ${subtask.id}`} submitLabel="Create Ticket" canSubmit={title.trim().length > 0} onSubmit={submit} onClose={onClose}>
      <TextField label="Title" required value={title} onChange={setTitle} placeholder="What needs to be done?" />
      <TextAreaField label="Description" value={description} onChange={setDescription} placeholder="Details, steps, links" rows={3} />
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Type" value={workType} onChange={(v) => setWorkType(v as ItemType)} options={ITEM_TYPES.map((t) => ({ value: t, label: t }))} />
        <PriorityField value={priority} onChange={setPriority} />
      </div>
      <Field label="Assignees"><AssigneeField value={assignee} onChange={setAssignee} /></Field>
    </FloatingFormPanel>
  );
}
