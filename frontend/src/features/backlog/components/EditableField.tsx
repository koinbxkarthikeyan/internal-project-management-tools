"use client";

import { useState, type ReactNode } from "react";
import { CheckIcon, CloseIcon } from "@/components/ui/icons";
import { Pop } from "./TicketQuickEdit";

type Choice = string | { value: string; label: string };
const valueOf = (c: Choice) => (typeof c === "string" ? c : c.value);
const labelOf = (c: Choice) => (typeof c === "string" ? c : c.label);

/** A list of choices to pick one from (the editor of Status, Priority, Type). */
export function ChoiceList({ label, choices, value, onChange }: { label: string; choices: readonly Choice[]; value: string; onChange: (v: string) => void }) {
  return (
    <ul role="listbox" aria-label={label} className="flex max-h-56 flex-col overflow-y-auto">
      {choices.map((c) => {
        const on = valueOf(c) === value;
        return (
          <li key={valueOf(c)} role="option" aria-selected={on}>
            <button type="button" onClick={() => onChange(valueOf(c))} className={`flex h-8 w-full items-center justify-between rounded-lg px-2.5 text-left text-sm hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent ${on ? "font-medium text-accent" : ""}`}>
              {labelOf(c)}
              {on && <CheckIcon width={14} height={14} aria-hidden="true" />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** What the dropdown shows when it opens: the field's editor with Cancel and Save. */
function Panel<T>({ label, value, editor, onSave, close, instant }: { instant?: boolean; label: string; value: T; editor: (draft: T, set: (v: T) => void) => ReactNode; onSave: (v: T) => Promise<boolean>; close: () => void }) {
  const [draft, setDraft] = useState<T>(value);
  const [busy, setBusy] = useState(false);
  const same = JSON.stringify(draft) === JSON.stringify(value);
  async function save() {
    setBusy(true);
    const ok = await onSave(draft);
    setBusy(false);
    if (ok) close();
  }
  // A single choice saves the moment it is picked (no Save or Cancel).
  if (instant) {
    return (
      <div className="flex flex-col gap-1">
        <p className="px-1 text-[11.5px] font-semibold uppercase tracking-wide text-muted">{label}</p>
        <div className={busy ? "pointer-events-none opacity-60" : undefined}>{editor(value, (v) => { if (JSON.stringify(v) === JSON.stringify(value)) return close(); setBusy(true); void onSave(v).then((ok) => { setBusy(false); if (ok) close(); }); })}</div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="px-1 text-[11.5px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      {editor(draft, setDraft)}
      <div className="flex justify-end gap-2 border-t border-border/60 pt-2.5">
        <button type="button" onClick={close} disabled={busy} className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-hover disabled:opacity-60"><CloseIcon width={14} height={14} aria-hidden="true" />Cancel</button>
        <button type="button" onClick={() => void save()} disabled={busy || same} title={same ? "Nothing changed." : undefined} className="btn-brand inline-flex h-8 items-center gap-1 rounded-lg px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60"><CheckIcon width={14} height={14} aria-hidden="true" />{busy ? "Saving…" : "Save"}</button>
      </div>
    </div>
  );
}

/** A value that can't be changed: plain text, like the read-only details of the Task details panel. */
export function Static({ children }: { children: ReactNode }) {
  return <span className="block min-w-0 break-words text-sm font-medium">{children}</span>;
}

/**
 * One editable property of a Subtask, shown as a dropdown field. Opening it shows its editor (only for the people who may change it) with Cancel and Save; Save sends it through `onSave` (true when it was saved, which closes the dropdown; false keeps it open). Without permission it is plain text.
 */
export default function EditableField<T>({ label, display, value, canEdit, editor, onSave, width = 260, plain, instant = false }: { /** Picking a choice saves it at once, without Save and Cancel (for single choices). */ instant?: boolean; label: string; display: ReactNode; value: T; canEdit: boolean; editor: (draft: T, set: (v: T) => void) => ReactNode; onSave: (v: T) => Promise<boolean>; width?: number; /** Shown when the field can't be changed. */ plain?: ReactNode }) {
  if (!canEdit) return <Static>{plain ?? display}</Static>;
  return (
    <Pop label={`${label}: change`} field width={width} trigger={<><span className="flex min-w-0 items-center">{display}</span><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="shrink-0 text-muted"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg></>}>
      {(close) => <Panel instant={instant} label={label} value={value} editor={editor} onSave={onSave} close={close} />}
    </Pop>
  );
}

/** The title or the description: for the people who may change it, the text itself is the field (no Edit button): it saves when you leave it or press Enter (not in the description), and Escape puts the old text back. */
export function InlineText({ label, value, canEdit, multiline = false, required = false, onSave, children }: { label: string; value: string; canEdit: boolean; multiline?: boolean; required?: boolean; onSave: (v: string) => Promise<boolean>; children: ReactNode }) {
  const [draft, setDraft] = useState(value);
  const [seen, setSeen] = useState(value);
  const [busy, setBusy] = useState(false);
  // A saved (or reloaded) value replaces what is in the box.
  if (value !== seen) { setSeen(value); setDraft(value); }
  if (!canEdit) return <>{children}</>;
  async function save() {
    const next = draft.trim();
    if (busy || draft === value) return;
    if (required && !next) return setDraft(value);
    setBusy(true);
    const ok = await onSave(draft);
    setBusy(false);
    if (!ok) setDraft(value);
  }
  const common = {
    "aria-label": label,
    title: `Edit ${label.toLowerCase()}`,
    value: draft,
    disabled: busy,
    onChange: (e: { target: { value: string } }) => setDraft(e.target.value),
    onBlur: () => void save(),
  };
  return multiline ? (
    <textarea {...common} rows={3} placeholder="Add a description" onKeyDown={(e) => e.key === "Escape" && (setDraft(value), e.currentTarget.blur())} className="field w-full resize-y px-3 py-2 text-sm leading-relaxed" />
  ) : (
    <input {...common} onKeyDown={(e) => (e.key === "Enter" ? e.currentTarget.blur() : e.key === "Escape" && (setDraft(value), e.currentTarget.blur()))} className="h-10 w-auto min-w-[8ch] max-w-full [field-sizing:content] rounded-lg border border-transparent bg-transparent px-2 text-xl font-semibold hover:border-border focus:border-accent focus:bg-surface focus:outline-none sm:text-2xl" />
  );
}
