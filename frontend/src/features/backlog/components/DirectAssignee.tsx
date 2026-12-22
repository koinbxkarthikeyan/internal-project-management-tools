"use client";

import { useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { getErrorMessage } from "@/lib/apiClient";
import * as backlogService from "@/services/backlogService";
import type { BacklogItemData } from "@/types/backlog";
import AssigneeField, { cleanAssignees } from "./AssigneeField";

/** The Assignee field of the details: the team chips and the list of people in the field itself (as in the Task details); each person ticked is saved at once. */
export default function DirectAssignee({ ticket, onSaved }: { ticket: BacklogItemData; onSaved: () => void }) {
  const toast = useToast();
  const [draft, setDraft] = useState(ticket.assignees ?? "");
  const save = async (value: string) => {
    try {
      await backlogService.updateTicket(ticket.id, { assignee: cleanAssignees(value) });
      onSaved();
    } catch (err) {
      toast.show(getErrorMessage(err), "danger");
    }
  };
  return <AssigneeField bare value={draft} onChange={setDraft} onPick={(v) => void save(v)} placeholder="Select assignees" />;
}
