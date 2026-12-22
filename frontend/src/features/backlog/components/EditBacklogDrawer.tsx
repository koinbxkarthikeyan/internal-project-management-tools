"use client";

import { statusOptionsFor } from "../statusOptions";
import { useEffect, useRef, useState } from "react";
import { SelectField, TextAreaField, TextField } from "@/components/ui/FormControls";
import { FieldError } from "@/components/ui/FieldError";
import { ITEM_TYPES, statusLabel } from "@/constants/backlog-options";
import { getErrorMessage } from "@/lib/apiClient";
import { useItemDetailStore } from "@/stores/itemDetailStore";
import type { BacklogItemData, ItemType, Status } from "@/types/backlog";
import { todayISO } from "../utils";
import ActivityTimeline from "./ActivityTimeline";
import AssigneeField, { cleanAssignees } from "./AssigneeField";
import BacklogDrawer from "./BacklogDrawer";
import LeadSelect from "./LeadSelect";
import FormSection from "./FormSection";
import OwnerSelect from "./OwnerSelect";
import TaskFamily from "@/features/work/components/TaskFamily";
import ParentField from "./ParentField";
import TaskPlacementFields, { placementFromItem, placementToItem, type Placement } from "./TaskPlacementFields";
import { EXPECTED_ETA } from "@/constants/eta";
import { PriorityField } from "./TicketQuickEdit";

type EditBacklogDrawerProps = {
  item: BacklogItemData;
  onSave: (item: BacklogItemData) => void | boolean | Promise<void | boolean>;
  onClose: () => void;
};

const TRACKED: [keyof BacklogItemData, string][] = [
  ["title", "title"],
  ["status", "status"],
  ["sprint", "sprint"],
  ["podId", "POD"],
  ["priority", "priority"],
  ["deadline", "Expected ETA"],
  ["owner", "owner"],
  ["lead", "lead"],
  ["leadDeadline", "developer ETA (Estimated Time of Arrival)"],
];

const norm = (v: unknown) => (v == null ? "" : String(v).trim());

/** Does the form (fields, placement, assignees) differ from the saved task `base`? */
function differs(draft: BacklogItemData, placement: Placement, base: BacklogItemData): boolean {
  const placed = placementToItem(placement, { sprint: base.sprint, podId: base.podId });
  const commenting = draft.status !== base.status || draft.status === "Blocked" || draft.status === "On hold";
  return (
    (["title", "description", "status", "type", "parent", "priority", "deadline", "owner", "lead", "leadDeadline", "notes", "created", "completed"] as const).some((k) => norm(draft[k]) !== norm(base[k])) ||
    placed.sprint !== base.sprint ||
    norm(placed.podId) !== norm(base.podId) ||
    cleanAssignees(draft.assignees ?? "") !== cleanAssignees(base.assignees ?? "") ||
    (commenting && norm(draft.blockedReason) !== norm(base.blockedReason))
  );
}

export default function EditBacklogDrawer({ item, onSave, onClose }: EditBacklogDrawerProps) {
  // `base` is the saved task the form is compared with: the list's copy at first, then the latest details read from the API.
  const [base, setBase] = useState<BacklogItemData>(item);
  const [draft, setDraft] = useState<BacklogItemData>(item);
  const [placement, setPlacement] = useState<Placement>(() => placementFromItem(item));
  const [detailError, setDetailError] = useState("");
  const latest = useRef({ draft, placement, base });
  useEffect(() => {
    latest.current = { draft, placement, base };
  });

  // The same read as the task panel on My Task (`GET /items/:id`, shared and cached by the item detail store): the task's fields and its
  // activity as the server has them now. The form is refilled only if nothing has been edited yet, so typing is never overwritten.
  useEffect(() => {
    let cancelled = false;
    useItemDetailStore.getState().get(item.id).then(
      (d) => {
        if (cancelled) return;
        const cur = latest.current;
        const untouched = !differs(cur.draft, cur.placement, cur.base);
        setBase(d);
        if (untouched) {
          setDraft(d);
          setPlacement(placementFromItem(d));
        }
      },
      (err) => !cancelled && setDetailError(getErrorMessage(err)),
    );
    return () => {
      cancelled = true;
    };
  }, [item.id]);
  const set = <K extends keyof BacklogItemData>(key: K, value: BacklogItemData[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  // The status choices depend on where the saved task is: a Backlog task gets only To Do, On Hold and Blocked (see statusOptions.ts).
  const statusOptions = statusOptionsFor({ ...base, assignees: draft.assignees, lead: draft.lead });
  const needsReason = draft.status === "Blocked" || draft.status === "On hold";
  // Any status change can carry a comment; Blocked and On hold require one (why).
  const commenting = needsReason || draft.status !== base.status;
  const reason = draft.blockedReason ?? "";

  // Save stays off until something differs from the saved task (changing a value back turns it off again).
  const changedFields = differs(draft, placement, base);

  function submit() {
    const { sprint, podId } = placementToItem(placement, { sprint: base.sprint, podId: base.podId });
    const next: BacklogItemData = { ...draft, sprint, podId: podId || undefined };
    const changed = TRACKED.filter(([k]) => next[k] !== base[k]).map(([, label]) => label);
    return onSave({
      ...next,
      title: draft.title.trim() || base.title,
      assignees: cleanAssignees(draft.assignees ?? ""),
      activity: changed.length
        ? [...(draft.activity ?? []), { date: todayISO(), text: `Updated ${changed.join(", ")}` }]
        : draft.activity,
    });
  }

  return (
    <BacklogDrawer
      side
      mode="Edit"
      subtitle="Update this task's details, status and people."
      heading={
        <span className="flex items-center gap-2 text-xs font-medium text-muted">
          {base.title}
          <span className="h-1.5 w-1.5 rounded-full bg-muted" aria-hidden="true" />
          {statusLabel(base.status)}
        </span>
      }
      submitLabel="Save backlog"
      canSubmit={changedFields}
      onSubmit={submit}
      onClose={onClose}
    >
      {detailError && <FieldError>Couldn&apos;t load the latest details ({detailError}). What you see may be out of date.</FieldError>}
      <div className="@container">
        <div className="grid items-stretch gap-4 @3xl:grid-cols-2">
          <div className="contents @3xl:flex @3xl:flex-col @3xl:gap-4">
            <FormSection className="order-1 @3xl:flex-1" gridClassName="flex-1 @sm:grid-rows-[auto_1fr]" title="Basics" hint="What the work is and who it belongs to.">
        <OwnerSelect value={draft.owner} onChange={(v) => set("owner", v)} />
        <TextField label="Title" required value={draft.title} onChange={(v) => set("title", v)} />
        <div className="@sm:col-span-2 flex flex-col">
          <TextAreaField grow label="Description" rows={5} value={draft.description ?? ""} onChange={(v) => set("description", v)} />
        </div>
      </FormSection>
            <FormSection className="order-5" title="Notes">
        <div className="@sm:col-span-2">
          <TextAreaField label="Notes" value={draft.notes ?? ""} onChange={(v) => set("notes", v)} placeholder="Anything else the team should know." />
        </div>
      </FormSection>
          </div>
          <div className="contents @3xl:flex @3xl:flex-col @3xl:gap-4">
            <FormSection className="order-2" title="Status and classification">
        <SelectField label="Status" value={draft.status} onChange={(v) => setDraft((d) => ({ ...d, status: v as Status, ...(v === "Done" && !d.completed ? { completed: todayISO() } : {}) }))} options={statusOptions} />
        <SelectField label="Type" value={draft.type ?? ""} onChange={(v) => setDraft((d) => ({ ...d, type: v as ItemType, parent: "" }))} options={ITEM_TYPES} placeholder="Choose type" />
        <ParentField type={draft.type} value={draft.parent ?? ""} onChange={(v) => set("parent", v)} selfId={base.id} />
        <PriorityField value={draft.priority} onChange={(v) => set("priority", v)} item={item} />
        {commenting && (
          <div className="@sm:col-span-2">
            <TextAreaField
              label={needsReason ? "Why is it blocked or on hold?" : "Comment"}
              required={needsReason}
              invalid={needsReason && !reason.trim()}
              value={reason}
              onChange={(v) => set("blockedReason", v)}
              placeholder={needsReason ? "What's it waiting on, and who can unblock it?" : "What did you do? Add a note about this status change"}
            />
          </div>
        )}
      </FormSection>
            <FormSection className="order-3" title="Planning" hint="When it should be done and in which sprint.">
        <TaskPlacementFields value={placement} onChange={setPlacement} current={{ sprint: base.sprint, podId: base.podId }} />
        <TextField label={EXPECTED_ETA} type="date" value={draft.deadline} onChange={(v) => set("deadline", v)} />
        <TextField label="Created" type="date" value={draft.created ?? ""} onChange={(v) => set("created", v)} />
        <TextField label="Done on" type="date" value={draft.completed ?? ""} onChange={(v) => set("completed", v)} />
      </FormSection>
            <FormSection className="order-4" title="People">
        <LeadSelect value={draft.lead ?? ""} onChange={(v) => setDraft((d) => ({ ...d, lead: v, ...(v !== (d.lead ?? "") ? { leadDeadline: "" } : {}) }))} />
        <AssigneeField value={draft.assignees ?? ""} onChange={(v) => set("assignees", v)} />
      </FormSection>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 border-t border-border pt-3">
        <TaskFamily item={base} skipTickets />
        <ActivityTimeline compact item={base} activity={base.activity} />
      </div>
    </BacklogDrawer>
  );
}
