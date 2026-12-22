"use client";

import { useState } from "react";
import { Field, SelectField, TextAreaField, TextField } from "@/components/ui/FormControls";
import { useToast } from "@/components/ui/Toast";
import { ITEM_TYPES } from "@/constants/backlog-options";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useUsers } from "@/features/users/hooks/useUsers";
import { getErrorMessage } from "@/lib/apiClient";
import { addTicket, updateTicket } from "@/services/backlogService";
import { changeStatusWithDetails } from "@/services/backlogService";
import type { BacklogItemData, ItemType, Priority, Status } from "@/types/backlog";
import AssigneeField, { cleanAssignees } from "./AssigneeField";
import BacklogDrawer from "./BacklogDrawer";
import Breadcrumb from "./Breadcrumb";
import { PriorityField } from "./TicketQuickEdit";

const STATUS_CHOICES: Status[] = ["Open", "In progress", "Blocked", "On hold", "Done"];
const statusLabel = (s: Status) => (s === "Open" ? "To Do" : s);

type Props = { subtask: BacklogItemData; editing?: BacklogItemData; onClose: () => void; onSaved: (ticket: BacklogItemData) => void };

/**
 * The Ticket form, inside a Subtask: the ID (made when it is saved), title, description, type, status, priority, assignees, reporter, start and due dates, estimated hours and labels.
 * It is linked to its Subtask and that Subtask's Backlog item. Images and comments are added in the Ticket's own panel once it exists.
 */
export default function TicketDrawer({ subtask, editing, onClose, onSaved }: Props) {
  const toast = useToast();
  const users = useUsers();
  const { user } = useAuth();
  const [title, setTitle] = useState(editing?.title ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [workType, setWorkType] = useState<ItemType>(editing?.workType ?? "Task");
  const [status, setStatus] = useState<Status>(editing?.status ?? "Open");
  const [priority, setPriority] = useState<Priority>(editing?.priority ?? "Not set");
  const [assignee, setAssignee] = useState(editing?.assignees ?? "");
  const [reporterId, setReporterId] = useState(editing?.reporterId ?? user?.id ?? "");
  // The form no longer asks for dates; the ones an existing Ticket already has are kept as they are.
  const startDate = editing?.startDate ?? "";
  const due = editing?.deadline ?? "";
  // Hours and labels are not asked for either; an existing Ticket keeps the ones it has.
  const hoursNumber = editing?.estimatedHours ?? null;
  const labels = editing?.labels ?? [];

  const canSubmit = title.trim().length > 0;

  async function submit() {
    const plan = { startDate, due, estimatedHours: hoursNumber, labels: [...labels], reporterId };
    try {
      let saved: BacklogItemData;
      if (editing) {
        saved = await updateTicket(editing.id, { title: title.trim(), description, workType, priority, assignee: cleanAssignees(assignee), ...plan });
        if (status !== editing.status) saved = await changeStatusWithDetails(editing.id, status, "Changed in the Ticket form");
      } else {
        saved = await addTicket(subtask, { title: title.trim(), description, workType, priority, status, assignee: cleanAssignees(assignee), ...plan });
      }
      toast.show(editing ? "Ticket saved" : "Ticket added");
      onSaved(saved);
    } catch (err) {
      toast.show(getErrorMessage(err), "danger");
      return false;
    }
  }

  return (
    <BacklogDrawer heading={editing ? `Edit ${editing.id}` : "Add Ticket"} submitLabel={editing ? "Save Ticket" : "Create Ticket"} mode={editing ? "Edit" : "Create"} compact columnsWhenShort canSubmit={canSubmit} onSubmit={submit} onClose={onClose}>
      <Breadcrumb trail={[{ kind: "Backlog", code: subtask.parent }, { kind: "Subtask", code: subtask.id }, { kind: "Ticket", code: editing?.id ?? "New" }]} />
      <TextField label="Ticket ID" value={editing?.id ?? "Made when you save"} onChange={() => {}} disabled disabledReason="The ID is made automatically." />
      <TextField label="Title" required value={title} onChange={setTitle} placeholder="What needs to be done?" />
      <TextAreaField label="Description" value={description} onChange={setDescription} placeholder="Details, steps, links" rows={3} />
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Type" value={workType} onChange={(v) => setWorkType(v as ItemType)} options={ITEM_TYPES.map((t) => ({ value: t, label: t }))} />
        <SelectField label="Status" value={status} onChange={(v) => setStatus(v as Status)} options={STATUS_CHOICES.filter((s) => editing || s === "Open" || s === "In progress").map((s) => ({ value: s, label: statusLabel(s) }))} />
        <PriorityField value={priority} onChange={setPriority} item={editing} />
        <SelectField label="Reporter" value={reporterId} onChange={setReporterId} options={users.map((u) => ({ value: u.id, label: u.name }))} />
      </div>
      <Field label="Assignees">
        <AssigneeField value={assignee} onChange={setAssignee} />
      </Field>
      {!editing && <p className="text-xs text-muted">Attachments and comments are added in the Ticket&apos;s panel once it is created.</p>}
    </BacklogDrawer>
  );
}
