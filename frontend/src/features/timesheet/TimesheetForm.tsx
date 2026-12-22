"use client";

import { useMemo, useState } from "react";
import BacklogDrawer from "@/features/backlog/components/BacklogDrawer";
import DateInput from "@/components/ui/DateInput";
import { Field, SelectField, TextAreaField, controlClass } from "@/components/ui/FormControls";
import { useToast } from "@/components/ui/Toast";
import { getErrorMessage } from "@/lib/apiClient";
import { TIMESHEET_STATUSES, addTimesheetEntry, updateTimesheetEntry } from "@/services/timesheetService";
import type { BacklogItemData } from "@/types/backlog";
import type { TimesheetEntry, TimesheetStatus } from "@/types/timesheet";

type Props = { today: string; editing: TimesheetEntry | null; tasks: readonly BacklogItemData[]; onClose: () => void; onSaved: () => void };

/** Post your update for a day (one a day, so posting again edits it): the day, any number of tasks, what was done, and its status. */
export default function TimesheetForm({ today, editing, tasks, onClose, onSaved }: Props) {
  const toast = useToast();
  const [date, setDate] = useState(editing?.date ?? today);
  const [taskIds, setTaskIds] = useState<number[]>(editing?.tasks.map((t) => t.id) ?? []);
  const [description, setDescription] = useState(editing?.description ?? "");
  const [status, setStatus] = useState<TimesheetStatus>(editing?.status ?? "In progress");

  const pickable = useMemo(() => tasks.filter((t): t is BacklogItemData & { apiId: number } => t.apiId !== undefined && !t.hidden), [tasks]);
  const chosen = taskIds.map((id) => ({ id, label: pickable.find((t) => t.apiId === id) ?? editing?.tasks.find((t) => t.id === id) })).map(({ id, label }) => ({ id, text: label ? `${"code" in label ? label.code : label.id} · ${label.title}` : `Task ${id}` }));
  // Every task is listed; the ones already chosen are coloured with a tick and a click on them takes them out again.
  const options = pickable.map((t) => ({ value: String(t.apiId), label: `${t.id} · ${t.title}`, picked: taskIds.includes(t.apiId) }));

  async function submit() {
    const input = { date, description, status, taskIds };
    try {
      if (editing) await updateTimesheetEntry(editing.id, input);
      else await addTimesheetEntry(input);
      toast.show(editing ? "Update saved" : "Update added");
      onSaved();
    } catch (err) {
      toast.show(getErrorMessage(err), "danger");
      return false;
    }
  }

  return (
    <BacklogDrawer heading={editing ? "Edit work update" : "Add work update"} subtitle="One update a day: pick every task you worked on." submitLabel={editing ? "Save changes" : "Add update"} mode={editing ? "Edit" : "Create"} compact onClose={onClose} onSubmit={submit}>
      <Field label="Date" required>
        <DateInput value={date} onChange={setDate} max={today} className={`${controlClass} h-10`} />
      </Field>
      <div className="flex flex-col gap-2">
        <SelectField label="Tasks" value="" onChange={(v) => v && setTaskIds((ids) => (ids.includes(Number(v)) ? ids.filter((x) => x !== Number(v)) : [...ids, Number(v)]))} options={options} placeholder={taskIds.length ? "Add another task" : "Select tasks"} keepOpen />
        {chosen.length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Chosen tasks">
            {chosen.map((c) => (
              <li key={c.id} className="flex max-w-full items-center gap-1 rounded-md border border-border bg-hover px-2 py-1 text-xs">
                <span className="truncate">{c.text}</span>
                <button type="button" onClick={() => setTaskIds((ids) => ids.filter((x) => x !== c.id))} aria-label={`Remove ${c.text}`} className="shrink-0 rounded px-1 text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent">×</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <TextAreaField label="Work update" required value={description} onChange={setDescription} placeholder="What did you do?" rows={3} />
      <SelectField label="Work status" required value={status} onChange={(v) => setStatus(v as TimesheetStatus)} options={TIMESHEET_STATUSES.map((s) => ({ value: s, label: s }))} />
    </BacklogDrawer>
  );
}
