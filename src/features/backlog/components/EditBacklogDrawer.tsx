"use client";

import { statusOptionsFor } from "../statusOptions";
import { useEffect, useRef, useState } from "react";
import { SelectField, TextAreaField, TextField } from "@/components/ui/FormControls";
import { FieldError } from "@/components/ui/FieldError";
import { ITEM_TYPES, PRIORITIES, statusLabel } from "@/constants/backlog-options";
import { getErrorMessage } from "@/lib/apiClient";
import { useItemDetailStore } from "@/stores/itemDetailStore";
import type { BacklogItemData, ItemType, Priority, Status } from "@/types/backlog";
import { todayISO } from "../utils";
import ActivityTimeline from "./ActivityTimeline";
import AssigneeField, { cleanAssignees } from "./AssigneeField";
import BacklogDrawer from "./BacklogDrawer";
import LeadSelect from "./LeadSelect";
import FormSection from "./FormSection";
import OwnerSelect from "./OwnerSelect";
import TaskPlacementFields, { placementFromItem, placementToItem, type Placement } from "./TaskPlacementFields";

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
  ["leadDeadline", "Developer ETA"],
];

const norm = (v: unknown) => (v == null ? "" : String(v).trim());

/** Does the form (fields, placement, assignees) differ from the saved task `base`? */
function differs(draft: BacklogItemData, placement: Placement, base: BacklogItemData): boolean {
  const placed = placementToItem(placement, { sprint: base.sprint, podId: base.podId });
  const commenting = draft.status !== base.status || draft.status === "Blocked" || draft.status === "On hold";
  return (
    (["title", "description", "status", "type", "priority", "deadline", "owner", "lead", "leadDeadline", "notes", "created", "completed"] as const).some((k) => norm(draft[k]) !== norm(base[k])) ||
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
  // Moving to Done fills "Done on" with today when it is empty; moving away again clears a date that was only filled in here (the saved task had none), so a status picked by mistake leaves no trace.
  const doneDateFor = (d: BacklogItemData, status: Status): Pick<BacklogItemData, "completed"> | Record<string, never> => {
    if (status === "Completed") return d.completed ? {} : { completed: todayISO() };
    return !base.completed && d.completed === todayISO() ? { completed: "" } : {};
  };
  const set = <K extends keyof BacklogItemData>(key: K, value: BacklogItemData[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  // The status choices depend on where the saved task is: a Backlog task gets only To Do, On Hold and Blocked, and Done once someone is assigned (the form's assignees count, see statusOptions.ts).
  const statusOptions = statusOptionsFor({ ...base, assignees: draft.assignees, assigneeIds: undefined });
  // A task that ends up in the Backlog can't be saved as Done without a person on it (e.g. Done picked, then the assignee removed).
  const doneNeedsPerson = draft.status === "Completed" && base.status !== "Completed" && placementToItem(placement, { sprint: base.sprint, podId: base.podId }).sprint === "Unplanned" && !cleanAssignees(draft.assignees ?? "");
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
      submitLabel="Save changes"
      canSubmit={changedFields && !doneNeedsPerson}
      onSubmit={submit}
      onClose={onClose}
    >
      {doneNeedsPerson && <FieldError>A Backlog task needs at least one assignee before it can be Done. Assign someone, or pick another status.</FieldError>}
      {detailError && <FieldError>Couldn&apos;t load the latest details ({detailError}). What you see may be out of date.</FieldError>}
      {/* Wide: two balanced columns of equal height (Basics with a tall Description, and Notes, on the left; Status, Planning and People on the right), so neither side leaves an empty
          area. Narrower: one column, in the same order. */}
      <div className="@container">
        <div className="grid items-stretch gap-4 @3xl:grid-cols-2">
          <div className="contents @3xl:flex @3xl:flex-col @3xl:gap-4">
            <FormSection className="order-1 @3xl:flex-1" gridClassName="flex-1 @sm:grid-rows-[auto_1fr]" title="Basics" hint="What the work is and who it belongs to.">
        <OwnerSelect value={draft.owner} onChange={(v) => set("owner", v)} />
        <TextField label="Title" required value={draft.title} onChange={(v) => set("title", v)} />
        <div className="@sm:col-span-2 flex flex-col">
          <TextAreaField grow label="Description" rows={9} value={draft.description ?? ""} onChange={(v) => set("description", v)} />
        </div>
      </FormSection>
            <FormSection className="order-5" title="Notes">
        <div className="@sm:col-span-2">
          <TextAreaField rows={3} label="Notes" value={draft.notes ?? ""} onChange={(v) => set("notes", v)} placeholder="Anything else the team should know." />
        </div>
      </FormSection>
          </div>
          <div className="contents @3xl:flex @3xl:flex-col @3xl:gap-4">
            <FormSection className="order-2" title="Status and classification">
        <SelectField label="Status" value={draft.status} onChange={(v) => setDraft((d) => ({ ...d, status: v as Status, ...doneDateFor(d, v as Status) }))} options={statusOptions} />
        <SelectField label="Type" value={draft.type ?? ""} onChange={(v) => set("type", v as ItemType)} options={ITEM_TYPES} placeholder="Choose type" />
        <SelectField label="Priority" value={draft.priority} onChange={(v) => set("priority", v as Priority)} options={PRIORITIES} />
        {commenting && (
          <div className="@sm:col-span-2">
            <TextAreaField
              label={needsReason ? "Why is it blocked or on hold?" : "Comment (optional)"}
              required={needsReason}
              invalid={needsReason && !reason.trim()}
              value={reason}
              onChange={(v) => set("blockedReason", v)}
              placeholder={needsReason ? "What's it waiting on, and who can unblock it?" : "Add a note about this status change"}
            />
          </div>
        )}
      </FormSection>
            <FormSection className="order-3" title="Planning" hint="When it should be done and in which sprint.">
        <TaskPlacementFields value={placement} onChange={setPlacement} current={{ sprint: base.sprint, podId: base.podId }} />
        <TextField label="Expected ETA" type="date" value={draft.deadline} onChange={(v) => set("deadline", v)} />
        <TextField label="Created" type="date" value={draft.created ?? ""} onChange={(v) => set("created", v)} />
        <TextField label="Done on" type="date" value={draft.completed ?? ""} onChange={(v) => set("completed", v)} />
      </FormSection>
            <FormSection className="order-4 @3xl:flex-1" title="People">
        <LeadSelect value={draft.lead ?? ""} onChange={(v) => setDraft((d) => ({ ...d, lead: v, ...(v !== (d.lead ?? "") ? { leadDeadline: "" } : {}) }))} />
        <AssigneeField value={draft.assignees ?? ""} onChange={(v) => set("assignees", v)} />
      </FormSection>
          </div>
        </div>
      </div>

      <div className="border-t border-border pt-3">
        <ActivityTimeline compact item={base} activity={base.activity} />
      </div>
    </BacklogDrawer>
  );
}
