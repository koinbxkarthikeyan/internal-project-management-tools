"use client";
import AssigneeField, { assigneeNames, cleanAssignees } from "./AssigneeField";
import { useState } from "react";
import { SelectField, TextField } from "@/components/ui/FormControls";
import { useToast } from "@/components/ui/Toast";
import { ITEM_TYPES } from "@/constants/backlog-options";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { isBuilderTeam } from "@/lib/auth/qaTeam";
import { useUsers } from "@/features/users/hooks/useUsers";
import { getErrorMessage } from "@/lib/apiClient";
import * as backlogService from "@/services/backlogService";
import type { BacklogItemData, ItemType, Priority, Status } from "@/types/backlog";
import * as attachmentService from "@/services/attachmentService";
import type { OptimizedImage } from "@/services/attachmentService";
import CommentBox, { EMPTY_DRAFT, mentionedIn, type CommentDraft } from "@/features/comments/CommentBox";
import { PriorityField } from "./TicketQuickEdit";

/** The state and saving of the new-Subtask form, shared by the slide-over (Create Subtask in the Subtasks block) and the panel in the task's comment section. */
export function useTicketForm(task: BacklogItemData, onCreated: (ticket: BacklogItemData) => void) {
  const toast = useToast();
  const users = useUsers();
  const { user } = useAuth();
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>("Not set");
  // A person from a team that builds the work (not QA, Product or Marketing) starts as the Subtask's assignee: their own Subtask is usually theirs to do. They can change it.
  const [assignee, setAssignee] = useState(() => (user && isBuilderTeam(user.team) ? `${user.name}, ` : ""));
  // A Subtask can have several assignees (names separated by commas); their teams are listed under the field.
  const assigneeTeam = [...new Set(assigneeNames(assignee).map((n) => users.find((u) => u.name.toLowerCase() === n.toLowerCase())?.team).filter((t): t is string => !!t))].join(", ");
  // The description takes @mentions and images (previewed, removable), like a message.
  const [desc, setDesc] = useState<CommentDraft>(EMPTY_DRAFT);
  const [status, setStatus] = useState<Status>("Open");
  const [workType, setWorkType] = useState<ItemType>("Task");
  const images: OptimizedImage[] = desc.images;
  const mentioned = mentionedIn(desc);

  async function submit() {
    try {
      const ticket = await backlogService.createTicket(task.id, { title: title.trim(), workType, priority, ...(cleanAssignees(assignee) ? { assignee: cleanAssignees(assignee) } : {}), ...(desc.text.trim() ? { description: desc.text } : {}), status, ...(mentioned.length ? { mentionIds: mentioned.map((m) => m.id) } : {}) });
      // The Subtask exists now; its images are saved as attachments linked to it. If they can't be saved the Subtask is kept and the person is told.
      if (images.length) {
        try {
          await attachmentService.addAttachments(ticket.id, images);
        } catch (err) {
          toast.show(`Created ${ticket.title}, but its images couldn't be saved: ${getErrorMessage(err)}`, "warning");
          onCreated(ticket);
          return;
        }
      }
      toast.show(images.length ? `Created ${ticket.title} with ${images.length} ${images.length === 1 ? "image" : "images"}` : `Created ${ticket.title}`);
      onCreated(ticket);
    } catch (err) {
      toast.show(getErrorMessage(err), "danger");
      return false;
    }
  }
  return { title, setTitle, priority, setPriority, assignee, setAssignee, assigneeTeam, desc, setDesc, status, setStatus, workType, setWorkType, submit, canSubmit: !!title.trim() };
}

/** The fields of the new-Subtask form: Title, Description (@mentions, images), Priority, Assignee and Status. `compact` leaves out the Task / Created by summary. */
export function TicketFormFields({ task, form, compact = false }: { task: BacklogItemData; form: ReturnType<typeof useTicketForm>; compact?: boolean }) {
  const { user } = useAuth();
  const { title, setTitle, priority, setPriority, assignee, setAssignee, assigneeTeam, desc, setDesc, status, setStatus, workType, setWorkType } = form;
  return (
    <>
      {!compact && (
        <dl className="tf-summary grid grid-cols-2 gap-x-4 rounded-xl border border-border bg-background px-4 py-2.5 text-sm">
          <div className="min-w-0">
            <dt className="text-xs text-muted">Task</dt>
            <dd className="mt-0.5 break-words font-semibold">{task.id} · {task.title}</dd>
          </div>
          {/* Taken from the signed-in profile when the Subtask is saved: nobody types their own name or team. */}
          <div className="min-w-0">
            <dt className="text-xs text-muted">Created by</dt>
            <dd className="mt-0.5 break-words">{user?.name ?? "–"} · {user?.team || "No team"}</dd>
          </div>
        </dl>
      )}
      <TextField className="tf-title" label="Title" required value={title} onChange={setTitle} placeholder="What needs fixing or checking?" />
      <div className="tf-desc flex flex-col gap-1.5">
        <span className="text-xs font-medium text-muted">Description</span>
        <CommentBox bare label="Description" draft={desc} onChange={setDesc} onSend={() => {}} canSend={false} rows={compact ? 3 : 4} placeholder="Steps to reproduce, what you expected, what happened. Type @ to mention someone." />
      </div>
      {/* Priority and Status share a row; the Assignee (names are the longest values) gets the full width, so no choice is cut short. */}
      <div className="@container">
        <div className="tf-meta grid grid-cols-2 gap-x-3 gap-y-3 @md:grid-cols-3">
          <SelectField label="Type" value={workType} onChange={(v) => setWorkType(v as ItemType)} options={[...ITEM_TYPES]} />
          <PriorityField value={priority} onChange={setPriority} />
          <SelectField label="Status" value={status} onChange={(v) => setStatus(v as Status)} options={[{ value: "Open", label: "To Do" }, { value: "In progress", label: "In Progress" }, { value: "Testing", label: "Testing" }]} />
          <div className="col-span-2 @md:col-span-3">
            <AssigneeField value={assignee} onChange={setAssignee} />
          </div>
        </div>
      </div>
      {cleanAssignees(assignee) && <p className="tf-note text-xs text-muted">Assigned team: {assigneeTeam || "No team"} (the assignees&apos; own teams, separate from yours)</p>}
    </>
  );
}
