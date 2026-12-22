"use client";

import TimePanel from "@/features/timetracking/TimePanel";
import { useEffect, useState } from "react";
import AssigneeStack, { assigneePeople } from "@/components/ui/AssigneeStack";
import { PriorityBadge, StatusMark, TypeLabel } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { ITEM_TYPES, statusLabel } from "@/constants/backlog-options";
import { getErrorMessage } from "@/lib/apiClient";
import { TrashIcon } from "@/components/ui/icons";
import { useAuth } from "@/features/auth/hooks/useAuth";
import TaskComments from "@/features/comments/TaskComments";
import { useUsers } from "@/features/users/hooks/useUsers";
import { formatHours } from "@/features/work/utils";
import { changeStatusWithDetails, getItem, updateTicket } from "@/services/backlogService";
import { useWorkStore } from "@/stores/workStore";
import type { BacklogItemData, ItemType, Priority, Status } from "@/types/backlog";
import BacklogDrawer from "./BacklogDrawer";
import Breadcrumb from "./Breadcrumb";
import { TextAreaField } from "@/components/ui/FormControls";
import AssigneeField, { cleanAssignees } from "./AssigneeField";
import EditableField, { ChoiceList } from "./EditableField";
import TicketAttachments from "./TicketAttachments";
import { GivenPeople, ItemPriorityMenu } from "./TicketQuickEdit";

const TICKET_STATUSES: Status[] = ["Open", "In progress", "Ready for QA", "Blocked", "On hold", "Done"];

const when = (iso?: string) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "–";
};
const day = (iso?: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–");

const useLogs = (code: string) => {
  const entries = useWorkStore((s) => s.entries);
  return entries.filter((e) => e.itemIds?.includes(code));
};

/** The time people logged against an item (its Work Log entries): when, who, how long, and the note. */
export function TimeLogs({ code }: { code: string }) {
  const logs = useLogs(code);
  const total = logs.reduce((sum, e) => sum + e.hours, 0);
  return (
    <section>
      <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">Time logs <span className="font-normal normal-case">· {formatHours(total)}</span></h3>
      {logs.length ? (
        <ul className="flex max-h-32 flex-col divide-y divide-border overflow-y-auto rounded-lg border border-border text-xs">
          {logs.map((e) => (
            <li key={e.id} className="flex flex-wrap items-baseline gap-x-2 px-2.5 py-1.5"><span className="text-muted">{day(e.from)}{e.to !== e.from ? ` – ${day(e.to)}` : ""}</span><span className="font-medium">{e.person}</span><span className="ml-auto font-semibold">{formatHours(e.hours)}</span>{e.notes && <span className="basis-full break-words text-muted">{e.notes}</span>}</li>
          ))}
        </ul>
      ) : <p className="text-xs text-muted">No time logged yet.</p>}
    </section>
  );
}

type StatusPick = { status: Status; note: string };
/** The statuses a Ticket cannot be moved to without a comment (as for a Subtask): what was done, or what QA should check. */
export const NEEDS_COMMENT: readonly Status[] = ["Ready for QA", "Done"];

/** The Status choices of a Ticket: picking one saves it at once, except Ready for QA and Done, which first ask for a comment (then Move / Back). */
function StatusPicker({ code, value, onPick }: { code: string; value: StatusPick; onPick: (v: StatusPick) => void }) {
  const [asking, setAsking] = useState<Status | null>(null);
  const [note, setNote] = useState("");
  if (asking)
    return (
      <div className="flex flex-col gap-2">
        <TextAreaField label={`Comment for ${code} moving to ${statusLabel(asking)}`} required rows={3} value={note} onChange={setNote} placeholder={asking === "Done" ? "What was done?" : "What should QA check?"} />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setAsking(null)} className="h-8 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent">Back</button>
          <button type="button" disabled={!note.trim()} onClick={() => onPick({ status: asking, note: note.trim() })} className="btn-brand h-8 rounded-lg px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60">Move to {statusLabel(asking)}</button>
        </div>
      </div>
    );
  return <ChoiceList label="Status" choices={TICKET_STATUSES.map((v) => ({ value: v, label: statusLabel(v) }))} value={value.status} onChange={(v) => (NEEDS_COMMENT.includes(v as Status) && value.status !== v ? setAsking(v as Status) : onPick({ status: v as Status, note: "" }))} />;
}

/** A Ticket's content: its properties, description and images beside its time logs, history and comments. Shown on the Ticket's page and in the panel a Ticket opens in from a card. */
export function TicketBody({ full: given, canManage, editing = true, onChanged }: { full: BacklogItemData; canManage: boolean; /** The fields can be changed (the panel shows them only after its Edit button). */ editing?: boolean; /** Called after a change was saved, so what shows this Ticket reads it again. */ onChanged?: () => void }) {
  const users = useUsers();
  const toast = useToast();
  // The Ticket as last saved here; a newer one from the page replaces it.
  const [full, setFull] = useState(given);
  const [seen, setSeen] = useState(given);
  if (given !== seen) { setSeen(given); setFull(given); }
  const editable = canManage && editing;
  // Each property saves as soon as it is picked (no form): the screen changes only after the server accepted it.
  async function save(run: () => Promise<BacklogItemData>, done: string) {
    try {
      setFull(await run());
      onChanged?.();
      toast.show(done);
      return true;
    } catch (err) {
      toast.show(getErrorMessage(err), "danger");
      return false;
    }
  }
  // The properties picked but not saved yet; an unset one is as last saved.
  const [draft, setDraft] = useState<{ status?: Status; note?: string; priority?: Priority; workType?: ItemType; assignees?: string; description?: string }>({});
  const [saving, setSaving] = useState(false);
  const stage = (p: typeof draft) => setDraft((d) => ({ ...d, ...p, ...("status" in p && p.status === undefined ? { note: undefined } : {}) }));
  const shown = { status: draft.status ?? full.status, note: draft.note ?? "", priority: draft.priority ?? full.priority, workType: (draft.workType ?? full.workType ?? "Task") as ItemType, assignees: draft.assignees ?? full.assignees ?? "" };
  const dirty = draft.status !== undefined || draft.priority !== undefined || draft.workType !== undefined || draft.assignees !== undefined || draft.description !== undefined;
  async function saveAll() {
    setSaving(true);
    const ok = await save(async () => {
      const fields: Parameters<typeof updateTicket>[1] = {};
      if (draft.priority !== undefined) fields.priority = draft.priority;
      if (draft.workType !== undefined) fields.workType = draft.workType;
      if (draft.description !== undefined) fields.description = draft.description;
      if (draft.assignees !== undefined) fields.assignee = cleanAssignees(draft.assignees);
      if (Object.keys(fields).length) await updateTicket(full.id, fields);
      if (draft.status !== undefined) await changeStatusWithDetails(full.id, draft.status, draft.note || "Status changed");
      return getItem(full.id);
    }, "Changes saved");
    setSaving(false);
    if (ok) setDraft({});
  }
  const row = (k: string, v: React.ReactNode) => (<><dt className="text-muted">{k}</dt><dd className="min-w-0 break-words">{v}</dd></>);
  const h = "mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted";
  return (
    <div className="@container">
      <div className="grid gap-5 @3xl:grid-cols-2 @3xl:items-start">
        <div className="flex min-w-0 flex-col gap-5">
          <dl className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 text-sm">
            {/* Nothing here is saved on its own: a pick is held as a draft, and the Save changes button below sends all of it at once. */}
            {row("Status", <EditableField instant label="Status" value={{ status: shown.status, note: shown.note }} canEdit={editable} display={<span className="inline-flex items-center gap-2"><StatusMark status={shown.status} size={15} />{statusLabel(shown.status)}</span>}
              editor={(d, set) => <StatusPicker code={full.id} value={d} onPick={set} />}
              onSave={async (v) => (stage({ status: v.status === full.status ? undefined : v.status, note: v.note }), true)} />)}
            {row("Priority", <EditableField instant label="Priority" value={shown.priority} canEdit={editable} display={<span className="inline-flex items-center gap-1"><PriorityBadge priority={shown.priority} /><GivenPeople given={full.userPriorities} /></span>}
              editor={(d, set) => <ItemPriorityMenu item={full} draft={d} set={set} />}
              onSave={async (v) => (stage({ priority: v === full.priority ? undefined : v }), true)} />)}
            {row("Type", <EditableField instant label="Type" value={shown.workType} canEdit={editable} display={<TypeLabel type={shown.workType} />}
              editor={(d, set) => <ChoiceList label="Type" choices={ITEM_TYPES} value={d} onChange={(v) => set(v as ItemType)} />}
              onSave={async (v) => (stage({ workType: v === (full.workType ?? "Task") ? undefined : v }), true)} />)}
            {row("Assignees", editable ? <AssigneeField bare value={shown.assignees} onChange={(v) => stage({ assignees: v === (full.assignees ?? "") ? undefined : v })} placeholder="Select assignees" /> : full.assignees ? <AssigneeStack passive people={assigneePeople(full.assignees, users)} size={22} /> : "Unassigned")}
            {row("Reporter", full.reporter ?? full.createdBy ?? "–")}
            {row("Sprint", full.sprint)}
            {row("Created", `${when(full.createdAt)}${full.createdBy ? ` by ${full.createdBy}` : ""}`)}
            {row("Updated", when(full.updatedAt))}
          </dl>
          {dirty && (
            <div className="flex items-center justify-end gap-2 rounded-lg border border-border bg-hover/60 px-3 py-2">
              <span className="mr-auto text-xs text-muted">You have unsaved changes.</span>
              <button type="button" onClick={() => setDraft({})} disabled={saving} className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-xs font-semibold hover:bg-hover disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-accent">Discard</button>
              <button type="button" onClick={() => void saveAll()} disabled={saving} className="btn-brand inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60">{saving ? "Saving…" : "Save changes"}</button>
            </div>
          )}
          <TimePanel item={full} />
          <section><h3 className={h}>Description</h3>
            {editable ? (
              <textarea aria-label="Description" rows={3} value={draft.description ?? full.description ?? ""} placeholder="Add a description" onChange={(e) => stage({ description: e.target.value === (full.description ?? "") ? undefined : e.target.value })} className="field w-full resize-y px-3 py-2 text-sm leading-relaxed" />
            ) : (
              <p className="whitespace-pre-line break-words text-sm">{full.description || "No description."}</p>
            )}
          </section>
          <TicketAttachments ticketCode={full.id} canEdit={editable} />
        </div>
        <div className="flex min-w-0 flex-col gap-5 @3xl:h-[calc(100dvh-14.5rem)] @3xl:min-h-[26rem]">
          <section>
            <h3 className={h}>Activity</h3>
            {full.activity?.length ? (
              <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto text-xs">
                {[...full.activity].reverse().map((a, i) => (
                  <li key={i} className="flex gap-2"><span className="shrink-0 text-muted">{when(a.at ?? a.date)}</span><span className="min-w-0 break-words">{a.text}{a.by ? <span className="text-muted"> · {a.by}</span> : null}</span></li>
                ))}
              </ul>
            ) : <p className="text-xs text-muted">No activity yet.</p>}
          </section>
          <section className="flex min-h-[18rem] flex-col @3xl:min-h-0 @3xl:flex-1"><h3 className={h}>Comments</h3><TaskComments taskId={full.id} fill /></section>
        </div>
      </div>
    </div>
  );
}

/** Opens a Ticket from a card on a board in a side panel (the Ticket's own page has the same content). Edit and Delete are for its creator and the admins (the server enforces the same). */
export default function TicketDetail({ ticket, subtask, onClose, onChanged, onDelete }: { ticket: BacklogItemData; subtask: BacklogItemData; onClose: () => void; onChanged?: () => void; onDelete: (t: BacklogItemData) => void }) {
  const { user, isAdmin } = useAuth();
  const [full, setFull] = useState<BacklogItemData>(ticket);
  useEffect(() => {
    let live = true;
    if (ticket.apiId != null) getItem(ticket.id).then((t) => live && setFull(t)).catch(() => undefined);
    return () => { live = false; };
  }, [ticket.id, ticket.apiId, ticket.updatedAt]);
  const canManage = isAdmin || (!!user && full.createdById === String(user.id));
  return (
    <BacklogDrawer heading={`${full.id} · ${full.title}`} viewOnly side submitLabel="Close" onClose={onClose} onSubmit={() => undefined}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Breadcrumb trail={[{ kind: "Backlog", code: subtask.parent }, { kind: "Subtask", code: subtask.id }, { kind: "Ticket", code: full.id }]} />
          {canManage && (
            <span className="ml-auto flex gap-1.5">
              <button type="button" onClick={() => onDelete(full)} className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-2.5 text-xs font-semibold text-red-600 hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"><TrashIcon width={13} height={13} /> Delete</button>
            </span>
          )}
        </div>
        <TicketBody full={full} canManage={canManage} onChanged={onChanged} />
      </div>
    </BacklogDrawer>
  );
}
