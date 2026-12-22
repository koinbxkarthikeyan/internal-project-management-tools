"use client";

import TeamChips from "./TeamChips";
import { DisabledTip } from "./DisabledTip";
import { useMenuPresence } from "@/hooks/usePresence";
import { useId, useRef, useState, type ReactNode } from "react";
import { AlertCircleIcon, EditIcon, TrashIcon } from "./icons";
import DateInput from "./DateInput";

// Shared look of every text input, dropdown and textarea; its hover / focus / invalid states live in `.field` (styles/globals.css).
export const controlClass = "field w-full px-3 text-sm placeholder:text-muted";

type FieldProps = {
  label: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
};

export function Field({ label, required, className = "", children }: FieldProps) {
  return (
    <label className={`flex min-w-0 flex-col gap-1.5 text-xs font-medium text-muted ${className}`}>
      {(label || required) && (
        <span>
          {label}
          {required && (
            <span aria-hidden="true" className="text-red-500">
              {" "}
              *
            </span>
          )}
        </span>
      )}
      {children}
      {/* Shown (by CSS) only after the form check has marked this field as empty, and gone again once it is filled in. */}
      {required && (
        <span role="alert" className="field-error field-required-msg">
          <AlertCircleIcon width={16} height={16} aria-hidden="true" />
          <span className="min-w-0 break-words">{label.replace(/,.*$/, "")} is required.</span>
        </span>
      )}
    </label>
  );
}

/** `badge`: a count shown as a small pill at the end of the row (new messages, for example). */
type Option = string | { value: string; label: string; badge?: number; /** One of several already chosen (see `keepOpen`): shown in colour, with a tick. */ picked?: boolean };

type SelectFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly Option[];
  /** Labelled groups (native <optgroup>) shown before `options`. */
  groups?: readonly { label: string; options: readonly string[] }[];
  placeholder?: string;
  required?: boolean;
  /** Shows the value but can't be changed. */
  disabled?: boolean;
  /** Why it is disabled; shown as a tooltip on hover and keyboard focus. */
  disabledReason?: string;
  className?: string;
  /** For picking several, one after another: the list stays open after a choice (the caller keeps what was chosen and takes it out of `options`). */
  keepOpen?: boolean;
};

function FieldOrNot({ label, required, children }: { label?: string; required?: boolean; children: ReactNode }) {
  return label ? (
    <Field label={label} required={required}>
      {children}
    </Field>
  ) : (
    <>{children}</>
  );
}

type Choice = { value: string; label: string; group?: string; create?: boolean; badge?: number; picked?: boolean };

/**
 * A dropdown you can search: click it (or tab into it) and type to filter, use the arrow keys or the mouse to pick.
 * Same look as the Assignees list. Every SelectField in the app is one of these.
 */
export function SelectField(props: SelectFieldProps & CreateProps) {
  return <SearchableSelect {...props} />;
}

type CreateProps = {
  /**
   * Lets a name that isn't in the list be added: typing one shows a `+ Add "name"` row, and only choosing that row calls this
   * (typing alone never creates anything). The caller saves it and then selects it.
   */
  onCreate?: (name: string) => void | Promise<void>;
  /** An extra row always shown at the end of the list (e.g. "+ Add Team Member"); choosing it calls `onSelect`. */
  action?: { label: string; onSelect: () => void };
  /** Each option's team (by option value): the list then has the team chips above it and narrows to the team picked, as the Assignees list does. */
  teams?: Readonly<Record<string, string>>;
  /**
   * Rename / Delete on each listed option (e.g. a Team), done inside the list itself: the pencil turns the row into a small text box (Enter or the tick saves),
   * the bin asks "Delete?" on the same row. The callbacks return an error message to show on that row, or nothing when it worked.
   */
  onRenameOption?: (from: string, to: string) => string | undefined;
  onRemoveOption?: (label: string) => string | undefined;
  /** Returns a reason when an option can't be deleted, so the row says so instead of asking. */
  removeBlocked?: (label: string) => string | undefined;
};

type SearchableSelectProps = Omit<SelectFieldProps, "label"> & CreateProps & {
  /** Visible label; without one, give `ariaLabel` (used by the toolbar filters). */
  label?: string;
  ariaLabel?: string;
  /** Classes for the text input (size / text size). */
  inputClassName?: string;
  /** Leaves out the dropdown arrow (a fixed value that is only shown). */
  hideArrow?: boolean;
};

export function SearchableSelect({ label, ariaLabel, inputClassName = "h-10", hideArrow, value, onChange, options, groups, placeholder, required, disabled, disabledReason, onCreate, action, teams, onRenameOption, onRemoveOption, removeBlocked, keepOpen, className = "" }: SearchableSelectProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const menu = useMenuPresence(open);
  const [up, setUp] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  // Opens the list below the field, or above it when there is little room below (so it is never cut off by the form).
  const show = () => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (rect) setUp(window.innerHeight - rect.bottom < 280 && rect.top > window.innerHeight - rect.bottom);
    setOpen(true);
  };
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  // The row being renamed (with its new text), the row being asked "Delete?", and the message for that row.
  const [edit, setEdit] = useState<{ from: string; text: string } | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [rowError, setRowError] = useState("");
  const [askBlocked, setAskBlocked] = useState(false);
  const resetRow = () => (setEdit(null), setAsking(null), setRowError(""), setAskBlocked(false));
  const saveEdit = () => {
    if (!edit || edit.text.trim() === edit.from) return; // unchanged: nothing to save
    const err = onRenameOption?.(edit.from, edit.text);
    if (err) setRowError(err);
    else resetRow();
  };

  const choices: Choice[] = [
    ...(groups ?? []).flatMap((g) => g.options.map((o) => ({ value: o, label: o, group: g.label }))),
    ...options.map((o) => (typeof o === "string" ? { value: o, label: o } : o)),
  ];
  const selected = choices.find((c) => c.value === value);
  const q = query.trim().toLowerCase();
  const [team, setTeam] = useState("");
  const teamNames = [...new Set(Object.values(teams ?? {}).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const matches = choices.filter((c) => (!team || teams?.[c.value] === team) && (!q || c.label.toLowerCase().includes(q)));
  // With a placeholder and no "required", the empty choice clears the field.
  const canClear = placeholder !== undefined && !required && !q && !keepOpen;
  const typed = query.replace(/\s+/g, " ").trim();
  // "Add" is offered only for a name that isn't there yet (case and spacing ignored).
  const canAdd = !!onCreate && !!typed && !choices.some((c) => c.label.replace(/\s+/g, " ").trim().toLowerCase() === typed.toLowerCase());
  const rows: Choice[] = [...(canClear ? [{ value: "", label: placeholder }] : []), ...matches, ...(canAdd ? [{ value: typed, label: `+ Add "${typed}"`, create: true }] : [])];

  function close() {
    setOpen(false);
    setQuery("");
    resetRow();
    setTeam("");
  }
  function pick(c: Choice) {
    if (keepOpen && c.value && !c.create) return setQuery(""), setActive(0), onChange(c.value);
    close();
    if (c.create) void onCreate?.(c.value);
    else onChange(c.value);
  }

  return (
    <div
      ref={wrapRef}
      className={`relative min-w-0 ${className}`}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close();
      }}
    >
      <FieldOrNot label={label} required={required}>
        <DisabledTip reason={disabled && disabledReason}>
        <span className="relative block">
          <input
            role="combobox"
            aria-label={label ? undefined : ariaLabel}
            aria-expanded={open}
            aria-controls={listId}
            aria-haspopup="listbox"
            aria-autocomplete="list"
            autoComplete="off"
            disabled={disabled}
            value={open ? query : (selected?.label ?? "")}
            placeholder={placeholder ?? "Select"}
            onFocus={show}
            onClick={show}
            onChange={(e) => {
              // Typing + alone (where the list offers "+ Add New …") opens that create form at once.
              if (action && e.target.value.trim() === "+") return setQuery(""), close(), action.onSelect();
              setQuery(e.target.value);
              show();
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape" && open) return e.preventDefault(), e.stopPropagation(), close();
              if (e.key === "ArrowDown") return e.preventDefault(), show(), setActive((i) => Math.min(i + 1, rows.length - 1));
              if (e.key === "ArrowUp") return e.preventDefault(), setActive((i) => Math.max(i - 1, 0));
              if (e.key === "Enter" && open) {
                e.preventDefault();
                if (rows[active]) pick(rows[active]);
              }
            }}
            className={`${controlClass} ${inputClassName} pr-8 disabled:cursor-not-allowed disabled:opacity-70`}
          />
          {!hideArrow && (
          <svg
            viewBox="0 0 20 20"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
          >
            <path d="m5 8 5 5 5-5" />
          </svg>
          )}
        </span>
        </DisabledTip>
      </FieldOrNot>
      {/* Lets the browser's own "required" check work for the custom control. */}
      {required && <input tabIndex={-1} aria-hidden="true" required value={value} onChange={() => {}} className="pointer-events-none absolute bottom-0 left-1/2 h-0 w-0 opacity-0" />}
      {menu.mounted && !disabled && (
        // Only the options scroll; the action ("+ Add …") stays fixed at the bottom of the list.
        <div
          className={`${menu.motion} absolute inset-x-0 z-20 flex flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-menu ${up ? "bottom-full mb-1" : "top-full mt-1"}`}
        >
          <TeamChips teams={teamNames} value={team} onChange={setTeam} />
          <ul id={listId} role="listbox" aria-label={label ?? ariaLabel} className="max-h-48 min-h-0 flex-1 overflow-y-auto p-1">
          {rows.length === 0 && <li className="px-3 py-2 text-sm text-muted">No matches.</li>}
          {rows.map((c, i) => (
            <li key={`${c.group ?? ""}:${c.value}`} role="option" aria-selected={c.value === value}>
              {c.group && c.group !== rows[i - 1]?.group && <p className="px-3 pb-1 pt-2 text-[11.5px] font-medium uppercase tracking-wide text-muted">{c.group}</p>}
              {edit?.from === c.label ? (
                <div className="flex flex-col gap-1 px-2 py-1.5">
                  <div className="flex items-center gap-1">
                    <input
                      autoFocus
                      aria-label={`New name for ${c.label}`}
                      value={edit.text}
                      onChange={(e) => (setEdit({ from: edit.from, text: e.target.value }), setRowError(""))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") return e.preventDefault(), e.stopPropagation(), saveEdit();
                        if (e.key === "Escape") return e.preventDefault(), e.stopPropagation(), resetRow();
                      }}
                      className={`${controlClass} h-8 min-w-0 flex-1 px-2 text-sm`}
                    />
                    <button type="button" onClick={saveEdit} disabled={edit.text.trim() === edit.from} aria-label="Save name" title="Save" className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-accent hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50">Save</button>
                    <button type="button" onClick={resetRow} aria-label="Cancel" title="Cancel" className="shrink-0 rounded-md px-2 py-1 text-xs text-muted hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent">Cancel</button>
                  </div>
                  {rowError && <p role="alert" className="text-xs text-red-600 dark:text-red-300">{rowError}</p>}
                </div>
              ) : asking === c.label ? (
                <div className="flex flex-col gap-1 px-3 py-2">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate">{askBlocked ? c.label : <>Delete &ldquo;{c.label}&rdquo;?</>}</span>
                    <span className="flex shrink-0 gap-1">
                      {!askBlocked && (
                      <button
                        type="button"
                        autoFocus
                        onClick={() => {
                          const err = onRemoveOption?.(c.label);
                          if (err) setRowError(err);
                          else resetRow();
                        }}
                        className="rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent dark:text-red-300"
                      >
                        Delete
                      </button>
                      )}
                      <button type="button" onClick={resetRow} className="rounded-md px-2 py-1 text-xs text-muted hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent">{askBlocked ? "OK" : "Cancel"}</button>
                    </span>
                  </div>
                  {rowError && <p role="alert" className="text-xs text-red-600 dark:text-red-300">{rowError}</p>}
                </div>
              ) : (
              <div className={`flex items-center rounded-lg ${i === active ? "bg-hover" : ""}`}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(c)}
                className={`flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-accent ${
                  c.picked ? "bg-accent/[0.07]" : c.create ? "font-medium text-accent" : c.value === value ? "font-medium text-accent" : c.value === "" ? "text-muted" : ""
                }`}
              >
                <span className="min-w-0 truncate">{c.label}</span>
                {!!c.badge && <span className="shrink-0 rounded-full bg-accent px-1.5 text-[11.5px] font-semibold tabular-nums text-accent-foreground">{c.badge}</span>}
                {!c.create && (c.picked || c.value === value) && c.value !== "" && <span className="shrink-0 text-xs text-accent">✓</span>}
              </button>
              {!c.create && c.value !== "" && onRenameOption && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => (resetRow(), setEdit({ from: c.label, text: c.label }))}
                  aria-label={`Rename ${c.label}`}
                  title="Rename"
                  className="shrink-0 rounded-md p-1.5 text-muted hover:bg-hover hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <EditIcon width={14} height={14} />
                </button>
              )}
              {!c.create && c.value !== "" && onRemoveOption && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    const blocked = removeBlocked?.(c.label);
                    resetRow();
                    setAsking(c.label);
                    if (blocked) {
                      setRowError(blocked);
                      setAskBlocked(true);
                    }
                  }}
                  aria-label={`Delete ${c.label}`}
                  title="Delete"
                  className="mr-1 shrink-0 rounded-md p-1.5 text-muted hover:bg-hover hover:text-red-600 focus-visible:outline-2 focus-visible:outline-accent dark:hover:text-red-300"
                >
                  <TrashIcon width={14} height={14} />
                </button>
              )}
              </div>
              )}
            </li>
          ))}
          </ul>
          {action && (
            <div className="shrink-0 border-t border-border p-1">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => (close(), action.onSelect())}
                className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm font-medium text-accent hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"
              >
                {action.label}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

type TextFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  type?: "text" | "date" | "number" | "password";
  /** Shows the value but can't be changed (e.g. a date worked out from another field). */
  disabled?: boolean;
  /** Why it is disabled; shown as a tooltip on hover and keyboard focus. */
  disabledReason?: string;
  min?: string;
  max?: string;
  step?: string;
  className?: string;
};

export function TextField({ label, value, onChange, placeholder, required, type = "text", disabled, disabledReason, min, max, step, className }: TextFieldProps) {
  if (type === "date") {
    // A date is picked from the app's own calendar (the same on every screen), not the browser's date box.
    return (
      <Field label={label} required={required} className={className}>
        <DisabledTip reason={disabled && disabledReason}>
          <span className="relative block">
            <DateInput value={value} onChange={onChange} min={min} max={max} disabled={disabled} clearable={!required} className={`${controlClass} h-10`} />
            {/* Lets the browser's own "required" check work for the custom control. */}
            {required && <input tabIndex={-1} aria-hidden="true" required value={value} onChange={() => {}} className="pointer-events-none absolute bottom-0 left-1/2 h-0 w-0 opacity-0" />}
          </span>
        </DisabledTip>
      </Field>
    );
  }
  return (
    <Field label={label} required={required} className={className}>
      <DisabledTip reason={disabled && disabledReason}>
        <input
        type={type}
        value={value}
        required={required}
        disabled={disabled}
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`${controlClass} h-10 disabled:opacity-60`}
      />
      </DisabledTip>
    </Field>
  );
}

type TextAreaFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  rows?: number;
  invalid?: boolean;
  /** Fill the height the parent gives it (a large form with spare room) instead of a fixed number of rows. */
  grow?: boolean;
};

export function TextAreaField({ label, value, onChange, placeholder, required, rows = 3, invalid, grow = false }: TextAreaFieldProps) {
  return (
    <Field label={label} required={required} className={grow ? "h-full" : ""}>
      <textarea
        value={value}
        rows={rows}
        required={required}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={`${controlClass} py-2 ${grow ? "min-h-20 flex-1 resize-none" : "resize-y"} ${invalid ? "border-red-500 bg-red-500/10" : ""}`}
      />
    </Field>
  );
}

type ComboFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Suggestions shown as the user types; any other text is allowed too. */
  suggestions: readonly string[];
  placeholder?: string;
  required?: boolean;
  /** Called when the field is left or Enter is pressed (e.g. to save the typed or picked value). */
  onCommit?: () => void;
  /** Small Edit / Delete buttons on each listed option (e.g. rename or remove a team). */
  onEditOption?: (option: string) => void;
  onDeleteOption?: (option: string) => void;
};

/** Searchable dropdown that also accepts a new value: pick a suggestion or type one that isn't listed (e.g. a new Team). */
export function ComboField({ label, value, onChange, suggestions, placeholder, required, onCommit, onEditOption, onDeleteOption }: ComboFieldProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const combo = useMenuPresence(open);
  const [active, setActive] = useState(0);
  const q = value.trim().toLowerCase();
  const matches = q ? suggestions.filter((o) => o.toLowerCase().includes(q)) : suggestions;
  const isNew = !!q && !suggestions.some((o) => o.toLowerCase() === q);
  const finish = () => {
    setOpen(false);
    onCommit?.();
  };

  return (
    <div
      className="relative min-w-0"
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget)) return;
        if (open) finish();
        setOpen(false);
      }}
    >
      <Field label={label} required={required}>
        <span className="relative block">
          <input
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-haspopup="listbox"
            aria-autocomplete="list"
            autoComplete="off"
            value={value}
            required={required}
            placeholder={placeholder}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
            onChange={(e) => (onChange(e.target.value), setOpen(true), setActive(0))}
            onKeyDown={(e) => {
              if (e.key === "Escape" && open) return e.preventDefault(), e.stopPropagation(), setOpen(false);
              if (e.key === "ArrowDown") return e.preventDefault(), setOpen(true), setActive((i) => Math.min(i + 1, matches.length - 1));
              if (e.key === "ArrowUp") return e.preventDefault(), setActive((i) => Math.max(i - 1, 0));
              if (e.key === "Enter") {
                e.preventDefault();
                if (open && matches[active] && !(isNew && matches.length === 0)) onChange(matches[active]);
                finish();
              }
            }}
            className={`${controlClass} h-10 pr-8`}
          />
          <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted">
            <path d="m5 8 5 5 5-5" />
          </svg>
        </span>
      </Field>
      {combo.mounted && (matches.length > 0 || isNew) && (
        <ul id={listId} role="listbox" aria-label={label} className={`${combo.motion} absolute inset-x-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border border-border bg-surface p-1 shadow-menu`}>
          {matches.map((o, i) => (
            <li key={o} role="option" aria-selected={o.toLowerCase() === q} className="flex items-center gap-1">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => (onChange(o), setOpen(false), onCommit?.())}
                className={`flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-accent ${i === active ? "bg-hover" : ""} ${o.toLowerCase() === q ? "font-medium text-accent" : ""}`}
              >
                <span className="min-w-0 truncate">{o}</span>
                {o.toLowerCase() === q && <span className="shrink-0 text-xs">✓</span>}
              </button>
              {onEditOption && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => (setOpen(false), onEditOption(o))}
                  aria-label={`Rename ${o}`}
                  title="Rename"
                  className="shrink-0 rounded-md p-1.5 text-muted hover:bg-hover hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <EditIcon width={14} height={14} />
                </button>
              )}
              {onDeleteOption && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => (setOpen(false), onDeleteOption(o))}
                  aria-label={`Delete ${o}`}
                  title="Delete"
                  className="shrink-0 rounded-md p-1.5 text-muted hover:bg-hover hover:text-red-600 focus-visible:outline-2 focus-visible:outline-accent dark:hover:text-red-300"
                >
                  <TrashIcon width={14} height={14} />
                </button>
              )}
            </li>
          ))}
          {isNew && <li className="px-3 py-2 text-xs text-muted">Press Enter to use &ldquo;{value.trim()}&rdquo; as a new value.</li>}
        </ul>
      )}
    </div>
  );
}
