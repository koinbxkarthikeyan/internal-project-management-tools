"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSideTip } from "@/components/ui/SideTip";
import { PriorityBadge, PriorityIcon, StatusMark, priorityTone } from "@/components/ui/Badge";
import AssigneeStack, { assigneePeople } from "@/components/ui/AssigneeStack";
import { PRIORITIES, statusLabel } from "@/constants/backlog-options";
import { StatusBadge } from "@/components/ui/Badge";
import { useBacklog } from "../context/BacklogContext";
import { statusOptionsFor } from "../statusOptions";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useUsers } from "@/features/users/hooks/useUsers";
import { Field } from "@/components/ui/FormControls";
import { useBacklogStore } from "@/stores/backlogStore";
import { useToast } from "@/components/ui/Toast";
import { getErrorMessage } from "@/lib/apiClient";
import * as backlogService from "@/services/backlogService";
import type { BacklogItemData, Priority, Status } from "@/types/backlog";
import AssigneeField, { cleanAssignees } from "./AssigneeField";

/** Only the Subtask's creator and the admins change its Assignees and Priority (the same rule as the Subtask's own page). */
export function useCanEditTicket(ticket: BacklogItemData) {
  const { isAdmin, user } = useAuth();
  return isAdmin || (!!user && ticket.createdById === user.id);
}

/** A button that opens a small panel next to it (in a portal, so a card or a scrolling column never clips it); a click outside or Escape closes it. */
export function Pop({ label, trigger, children, width = 256, field = false, triggerClass, scroll = false, noTitle = false, tall = false, free = false }: { /** A panel whose content draws its own list past the panel's edge (the assignee picker), so the panel is neither capped in height nor scrolled. */ free?: boolean; /** A panel that is as tall as the room allows (up to 32rem) and keeps its own content inside it, such as a conversation. */ tall?: boolean; /** No native tooltip on the button (the caller shows its own). */ noTitle?: boolean; label: string; trigger: ReactNode; children: (close: () => void) => ReactNode; width?: number; /** The button looks like a dropdown field (as the Status box), for a details panel. */ field?: boolean; /** Classes for the button itself, when it is neither a field nor a pill. */ triggerClass?: string; /** A tall panel: it keeps inside the screen and scrolls. */ scroll?: boolean }) {
  const btn = useRef<HTMLButtonElement>(null);
  const [at, setAt] = useState<{ left: number; w: number; top?: number; bottom?: number; mh: number } | null>(null);
  const close = () => setAt(null);
  // A native modal <dialog> hides everything outside it, so inside one the panel is placed in the dialog itself.
  const [host, setHost] = useState<HTMLElement | null>(null);
  // The dropdown fields of a details panel sit inside another panel, so a click on a neighbour doesn't reach the backdrop: opening one field closes the other open fields.
  useEffect(() => {
    if (!field) return;
    const other = (e: Event) => e.target !== btn.current && setAt(null);
    window.addEventListener("pop-field-open", other);
    return () => window.removeEventListener("pop-field-open", other);
  }, [field]);
  // Where the panel goes, from the button's place right now: on the side with more room, as wide as asked, never past the screen edge.
  const place = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return null;
    const roomBelow = window.innerHeight - r.bottom - 12;
    const roomAbove = r.top - 12;
    const below = roomBelow > 300 || roomBelow >= roomAbove;
    const mh = Math.max(160, below ? roomBelow : roomAbove);
    // A field's panel is as wide as the field itself (at least its set width).
    // A wide panel (scroll) takes the left edge and the width of the block holding its button (data-pop-anchor): the page's content, like the Task details panel.
    const anchor = scroll ? btn.current?.closest("[data-pop-anchor]")?.getBoundingClientRect() : undefined;
    const w = Math.min(anchor ? Math.round(anchor.width) : field ? Math.max(width, Math.round(r.width)) : width, window.innerWidth - 16);
    const edge = anchor?.left ?? r.left;
    const left = Math.max(8, Math.min(edge, window.innerWidth - w - 8));
    // With little room below the button the panel opens above it, fixed to the button's top edge by its own bottom (so it sits right on it whatever its height is).
    // A tall panel is always the same size (32rem, or the screen less a margin): under the button when it fits there, else above it, else pinned to the bottom of the screen.
    if (tall) {
      const h = Math.min(512, window.innerHeight - 24);
      const top = roomBelow + 12 - 4 >= h ? r.bottom + 4 : roomAbove + 12 - 4 >= h ? r.top - 4 - h : Math.max(12, window.innerHeight - h - 12);
      return { r, at: { left, w, mh: h, top } };
    }
    return { r, at: below ? { left, w, mh, top: r.bottom + 4 } : { left, w, mh, bottom: window.innerHeight - r.top + 4 } };
  };
  const open = () => {
    const p = place();
    if (!p) return;
    if (field) btn.current?.dispatchEvent(new CustomEvent("pop-field-open", { bubbles: true }));
    setHost((btn.current?.closest("dialog") as HTMLElement | null) ?? document.body);
    setAt(p.at);
  };
  // While open the panel follows its button: any scroll (the page, the table, either direction) or a resize moves it with the button, and it closes once the button has left the visible part of the table or the screen.
  const isOpen = !!at;
  useEffect(() => {
    if (!isOpen) return;
    const follow = () => {
      const p = place();
      const el = btn.current;
      if (!p || !el) return setAt(null);
      let box = { top: 0, bottom: window.innerHeight, left: 0, right: window.innerWidth };
      for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
        const o = getComputedStyle(n);
        if (/(auto|scroll|hidden|clip)/.test(o.overflowX + o.overflowY)) {
          const c = n.getBoundingClientRect();
          box = { top: Math.max(box.top, c.top), bottom: Math.min(box.bottom, c.bottom), left: Math.max(box.left, c.left), right: Math.min(box.right, c.right) };
        }
      }
      if (p.r.bottom <= box.top || p.r.top >= box.bottom || p.r.right <= box.left || p.r.left >= box.right) return setAt(null);
      setAt(p.at);
    };
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);
  return (
    <>
      <button
        ref={btn}
        type="button"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={!!at}
        title={noTitle ? undefined : label}
        onClick={(e) => (e.stopPropagation(), at ? close() : open())}
        className={triggerClass ?? (field ? "field flex h-10 w-full items-center [&>svg]:transition-transform aria-expanded:[&>svg]:rotate-180 justify-between gap-2 whitespace-nowrap px-3 text-left text-sm font-medium focus-visible:outline-2 focus-visible:outline-accent" : "rounded-full focus-visible:outline-2 focus-visible:outline-accent hover:opacity-80")}
      >
        {trigger}
      </button>
      {at &&
        createPortal(
          <>
            <div className="fixed inset-0 z-40" onClick={(e) => (e.stopPropagation(), close())} />
            <div
              role="dialog"
              aria-label={label}
              style={{ left: at.left, top: at.top, bottom: at.bottom, width: at.w, ...(free ? {} : { maxHeight: at.mh, overflowY: "auto" as const }), ...(tall ? { height: `${at.mh}px`, display: "flex", flexDirection: "column" as const, overflowY: "hidden" as const } : {}), ...(scroll ? { maxHeight: `${Math.max(240, window.innerHeight - (at.top ?? at.bottom ?? 0) - 12)}px`, overflowY: window.innerHeight >= 760 ? ("visible" as const) : ("auto" as const) } : {}) }}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), close())}
              className="fixed z-50 rounded-xl border border-border bg-surface p-2 shadow-menu"
            >
              {children(close)}
            </div>
          </>,
          host ?? document.body,
        )}
    </>
  );
}

/** Next to a task's priority: the people an admin gave a priority to, as small round initials (a person sees only themselves); hovering names each one's priority. */
export function GivenPeople({ given }: { given?: Record<string, Priority> }) {
  const users = useUsers();
  const rows = Object.entries(given ?? {}).flatMap(([id, priority]) => {
    const name = users.find((u) => u.id === id)?.name;
    return name ? [{ name, priority }] : [];
  });
  if (!rows.length) return null;
  return (
    <span className="inline-flex shrink-0" title={rows.map((r) => `${r.name}: ${r.priority}`).join("\n")}>
      <AssigneeStack passive size={18} max={2} people={rows.map((r) => ({ name: r.name }))} />
    </span>
  );
}

type PersonPriority = { id: string; name: string; /** What they were given; missing = nothing yet. */ value?: Priority };

/**
 * The list inside a priority button: a search box over the priorities (an icon in each one's colour, the chosen one marked), and "Not set" for none; Enter picks the first match.
 * `people` (for an admin) adds an "Assign to a user" list under it: one person on the task can be ticked (ticking another moves it) or unticked directly, which gives them the task's own priority (shown above) or takes it away,
 * without picking the priority again; the task's priority is not changed. `onPickFor` saves it.
 */
export function PriorityMenu({ current, onPick, people, onPickFor, busy = false, error = "" }: { current: Priority; onPick: (p: Priority) => void; people?: readonly PersonPriority[]; onPickFor?: (userId: string, p: Priority) => void; /** A person's priority is being saved: the list waits. */ busy?: boolean; /** Why the last save failed. */ error?: string }) {
  const [q, setQ] = useState("");
  const [hint, setHint] = useState("");
  const pick = (p: Priority) => (busy ? undefined : onPick(p));
  // Clicking a person selects or unselects them for the task's own priority, shown in the list above: no need to pick the priority again.
  const toggle = (u: PersonPriority) => {
    if (busy || !onPickFor) return;
    if (!u.value && current === "Not set") return setHint("Choose the task's priority first, then click a person.");
    setHint("");
    onPickFor(u.id, u.value ? "Not set" : current);
  };
  const word = q.trim().toLowerCase();
  const list = PRIORITIES.filter((p) => p.toLowerCase().includes(word));
  return (
    <div className="flex flex-col gap-1">
      <input
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && list[0] && pick(list[0])}
        placeholder="Search..."
        aria-label="Search priorities"
        className="mb-1 w-full rounded-lg border border-border bg-background px-2 py-1.5 text-xs outline-none focus-visible:border-accent"
      />
      <ul role="listbox" aria-label="Priority" className="flex flex-col">
        {list.map((p) => (
          <li key={p} role="option" aria-selected={p === current}>
            <button type="button" onClick={() => pick(p)} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent ${p === current ? "bg-hover" : ""}`}>
              <span className={`flex ${priorityTone(p)}`}>
                <PriorityIcon priority={p} />
              </span>
              <span className="flex-1 text-left">{p}</span>
              {people?.filter((u) => u.value === p).map((u) => (
                <span key={u.id} title={`${u.name}: ${p}`} className={`grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-[9px] font-semibold text-accent `}>
                  {u.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("")}
                </span>
              ))}
              {p === current && <span className="text-muted">✓</span>}
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="px-2 py-1.5 text-xs text-muted">No match</li>}
      </ul>
      {people && (
        <div className="mt-1 border-t border-border pt-2">
          <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">Assign to a user</p>
          {people.length === 0 && <p className="px-2 py-1.5 text-xs text-muted">No one is assigned to this task yet.</p>}
          {people.map((u) => (
            <button key={u.id} type="button" disabled={busy} role="checkbox" aria-checked={!!u.value} onClick={() => toggle(u)} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-60 ${u.value ? "bg-hover font-medium" : ""}`}>
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-[9px] font-semibold text-accent">{u.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("")}</span>
              <span className="min-w-0 flex-1 truncate" title={u.name}>{u.name}</span>
              {u.value && (
                <span className={`flex shrink-0 items-center gap-1 ${priorityTone(u.value)}`} title={u.value}>
                  <PriorityIcon priority={u.value} />
                  <span aria-hidden="true">✓</span>
                </span>
              )}
            </button>
          ))}
          {hint && <p className="px-2 pt-1 text-xs text-muted">{hint}</p>}
          {busy && <p role="status" className="px-2 pt-1 text-xs text-muted">Saving…</p>}
          {error && <p role="alert" className="px-2 pt-1 text-xs text-danger-text">{error}</p>}
        </div>
      )}
    </div>
  );
}

/**
 * What an admin needs to give priorities to the people on a task: their names (with what they were given) and the save. Nothing for anyone else, or for a task that is read-only or not saved yet.
 * What was just given is shown at once (kept here) without waiting for the task to be read again.
 */
function useAssignPriority(item: BacklogItemData | undefined) {
  const { isAdmin } = useAuth();
  const users = useUsers();
  const toast = useToast();
  const [local, setLocal] = useState<Record<string, Priority>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!item || !isAdmin || item.readOnly) return { people: undefined, onPickFor: undefined, given: undefined, busy: false, error: "" };
  const given: Record<string, Priority> = { ...item.userPriorities };
  for (const [id, p] of Object.entries(local)) {
    if (p === "Not set") delete given[id];
    else given[id] = p;
  }
  const people: PersonPriority[] = (item.assigneeIds ?? []).map((id) => ({ id, name: users.find((u) => u.id === id)?.name ?? "Unknown", value: given[id] }));
  /**
   * Gives (or, with "Not set", takes away) one person's priority; true when it was saved. It shows at once, only the one request goes out and no list is read again: the task in the
   * shared lists is updated in place (so the table keeps its page, sort and filters). If the request fails the change is undone and the reason is shown.
   */
  const onPickFor = async (id: string, p: Priority) => {
    const before = local;
    setBusy(true);
    setError("");
    // One person holds it at a time: giving it to someone takes it from whoever had it.
    setLocal({ ...Object.fromEntries(Object.keys(given).map((k) => [k, "Not set" as Priority])), [id]: p });
    try {
      await backlogService.setUserPriority(item.id, id, p);
      useBacklogStore.getState().setItems((all) =>
        all.map((t) => {
          if (t.id !== item.id) return t;
          const next: Record<string, Priority> = p === "Not set" ? { ...t.userPriorities } : { [id]: p };
          if (p === "Not set") delete next[id];
          return { ...t, userPriorities: next };
        }),
      );
      return true;
    } catch (err) {
      setLocal(before);
      const message = getErrorMessage(err);
      setError(message);
      toast.show(message, "danger");
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { people, onPickFor, given, busy, error };
}

/** A priority menu inside a form or a details editor of a saved task: the priorities (`draft`, changed with `set`) and, for an admin, "Assign to a user" for the people on the task. */
export function ItemPriorityMenu({ item, draft, set }: { item: BacklogItemData; draft: Priority; set: (p: Priority) => void }) {
  const { people, onPickFor, busy, error } = useAssignPriority(item);
  return <PriorityMenu current={draft} onPick={set} people={people} onPickFor={onPickFor && ((id, p) => void onPickFor(id, p))} busy={busy} error={error} />;
}

/** The priority box of a form: looks like the other dropdown fields and opens the same menu as the priority button on a row. */
export function PriorityField({ value, onChange, label = "Priority", item }: { value: Priority; onChange: (p: Priority) => void; label?: string; /** The saved task being edited: an admin can then also give priorities to its people (a form that creates a task has no such section). */ item?: BacklogItemData; }) {
  const saved = useAssignPriority(item);
  // Only a task that is being edited can give a priority to a person: a form that creates one has no such section.
  const { people, onPickFor, busy, error } = item ? saved : { people: undefined, onPickFor: undefined, busy: false, error: "" };
  return (
    <Field label={label}>
      <Pop field label={label} width={200} trigger={<><span className="inline-flex items-center gap-1 whitespace-nowrap"><PriorityBadge priority={value} />{item && <GivenPeople given={saved.given ?? item.userPriorities} />}</span><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="ml-auto shrink-0 text-muted"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg></>}>
        {(close) => <PriorityMenu current={value} onPick={(p) => (onChange(p), close())} people={people} onPickFor={onPickFor && ((id, p) => void onPickFor(id, p).then((ok) => ok && close()))} busy={busy} error={error} />}
      </Pop>
    </Field>
  );
}

/**
 * The priority on a row or card: for the people who may change it a button with the five priorities (saved at once). An admin also gets "Assign to a user" for the people on the task.
 * The people who were given a priority show as small initials beside the task's own.
 */
function PriorityButton({ item, can, iconOnly, change, onSaved }: { item: BacklogItemData; can: boolean; iconOnly: boolean | "auto"; change: (p: Priority) => Promise<unknown>; onSaved?: () => void }) {
  const toast = useToast();
  const { people, onPickFor, given, busy, error } = useAssignPriority(item);
  const badge = (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <PriorityBadge priority={item.priority} iconOnly={iconOnly} />
      <GivenPeople given={given ?? item.userPriorities} />
    </span>
  );
  if (!can && !people) return badge;
  const run = async (close: () => void, save: () => Promise<unknown>) => {
    close();
    try {
      await save();
      onSaved?.();
    } catch (err) {
      toast.show(getErrorMessage(err), "danger");
    }
  };
  return (
    <Pop label={`Change the priority of ${item.id}`} width={people ? 220 : 200} trigger={badge}>
      {(close) => (
        <PriorityMenu
          current={item.priority}
          onPick={(p) => void (p === item.priority ? close() : run(close, () => change(p)))}
          people={people}
          onPickFor={onPickFor && ((id, p) => void onPickFor(id, p).then((ok) => ok && close()))}
          busy={busy}
          error={error}
        />
      )}
    </Pop>
  );
}

/** The priority pill on a Subtask or Ticket card (see `PriorityButton`). */
export function QuickPriority({ ticket, onSaved, iconOnly = false }: { ticket: BacklogItemData; onSaved?: () => void; /** The trigger shows only the priority icon, always (true) or while the card is narrow ("auto"); the list inside still names each priority. */ iconOnly?: boolean | "auto" }) {
  const can = useCanEditTicket(ticket);
  return <PriorityButton item={ticket} can={can} iconOnly={iconOnly} change={(p) => backlogService.updateTicket(ticket.id, { priority: p })} onSaved={onSaved} />;
}

/**
 * The status circle at the start of a Subtask or Ticket row: for the people who may change it (an admin, whoever made it, the people it is assigned to) a button with the statuses to choose;
 * the caller decides what a pick does (so a move that needs a comment asks for it), the same as dropping a card on a board column. For anyone else it is only the circle.
 */
export function QuickStatus({ ticket, options, onPick }: { ticket: BacklogItemData; options: readonly Status[]; onPick: (to: Status) => void }) {
  const can = useCanEditTicket(ticket);
  const { user } = useAuth();
  const tip = useSideTip(statusLabel(ticket.status));
  const mine = !!user && (ticket.assigneeIds ?? []).includes(user.id);
  if (!(can || mine) || ticket.readOnly) return <StatusMark status={ticket.status} />;
  return (
    <>
    <Pop noTitle label={`Change the status of ${ticket.id}`} width={208} triggerClass="grid size-6 shrink-0 place-items-center rounded-md hover:bg-hover" trigger={<span {...tip.props} onClickCapture={tip.props.onMouseLeave}><StatusMark status={ticket.status} plain /></span>}>
      {(close) => <StatusList current={ticket.status} options={options} onPick={(o) => (close(), onPick(o))} />}
    </Pop>
    {tip.bubble}
    </>
  );
}

/** The statuses to choose from. */
function StatusList({ current, options, onPick }: { current: Status; options: readonly Status[]; onPick: (to: Status) => void }) {
  return (
    <ul role="listbox" aria-label="Status" className="flex flex-col">
      {options.map((o) => (
        <li key={o} role="option" aria-selected={o === current}>
          <button type="button" onClick={() => o !== current && onPick(o)} className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent">
            <StatusBadge status={o} />
            {o === current && <span className="text-xs text-muted">✓</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The picker's own draft starts from the Subtask's assignees each time the panel opens. */
function AssignPicker({ initial, onPick }: { initial: string; onPick: (value: string) => void }) {
  const [draft, setDraft] = useState(initial);
  return <AssigneeField bare value={draft} onChange={setDraft} onPick={onPick} placeholder="Pick a team, then people" />;
}

/** The assignee on a Subtask card: for the people who may change it a button opening the team-then-people picker, saved as each person is ticked. */
export function QuickAssignee({ ticket, onSaved, field = false }: { ticket: BacklogItemData; onSaved?: () => void; /** Shown as a dropdown field (a details panel) instead of the small avatars of a list row. */ field?: boolean }) {
  const can = useCanEditTicket(ticket);
  const users = useUsers();
  const toast = useToast();
  const people = assigneePeople(ticket.assignees, users);
  const shown = people.length ? <AssigneeStack passive people={people} size={18} /> : <span className="text-[10px] text-muted">Unassigned</span>;
  if (!can) return shown;
  const save = async (value: string) => {
    try {
      await backlogService.updateTicket(ticket.id, { assignee: cleanAssignees(value) });
      onSaved?.();
    } catch (err) {
      toast.show(getErrorMessage(err), "danger");
    }
  };
  return (
    <Pop free label={`Assign ${ticket.id}`} field={field} trigger={field ? <><span className="flex min-w-0 items-center">{people.length ? <AssigneeStack passive people={people} size={20} /> : <span className="text-muted">Select assignees</span>}</span><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" className="shrink-0 text-muted"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg></> : <span className="inline-flex items-center rounded-md px-1 hover:bg-hover">{shown}</span>}>
      {() => <AssignPicker initial={ticket.assignees ?? ""} onPick={(v) => void save(v)} />}
    </Pop>
  );
}

/** Who changes a task's Priority and Assignees from a list or board: the admins (any task) and, for the Assignees only, the task's Lead; never in a closed sprint. */
function useTaskEdit(task: BacklogItemData) {
  const { isAdmin, user } = useAuth();
  const open = !task.readOnly && task.status !== "Done";
  return { priority: open && isAdmin, assignees: open && (isAdmin || (!!user && task.leadId === user.id)), isAdmin };
}

/** The priority pill of a task (see `PriorityButton`): the task's own priority is changed by an admin. */
export function QuickTaskPriority({ task, onSaved }: { task: BacklogItemData; onSaved?: () => void }) {
  const can = useTaskEdit(task).priority;
  return <PriorityButton item={task} can={can} iconOnly={false} change={(p) => backlogService.updateItem(task.id, { priority: p })} onSaved={onSaved} />;
}

/** The assignees of a task on the QA Workspace: for an admin or the Lead a button opening the team-then-people picker, saved as each person is ticked. */
export function QuickTaskAssignee({ task, onSaved, size = 22 }: { task: BacklogItemData; onSaved?: () => void; size?: number }) {
  const { assignees: can, isAdmin } = useTaskEdit(task);
  const users = useUsers();
  const toast = useToast();
  const people = assigneePeople(task.assignees, users);
  const shown = people.length ? <AssigneeStack passive people={people} size={size} /> : <span className="text-xs text-muted">Unassigned</span>;
  if (!can) return shown;
  const save = async (value: string) => {
    try {
      if (isAdmin) await backlogService.updateItem(task.id, { assignees: cleanAssignees(value) });
      else await backlogService.updateItemAsLead(task.id, { assignees: cleanAssignees(value) });
      onSaved?.();
    } catch (err) {
      toast.show(getErrorMessage(err), "danger");
    }
  };
  return (
    <Pop free label={`Assign ${task.id}`} trigger={<span className="inline-flex items-center rounded-md px-1 hover:bg-hover">{shown}</span>}>
      {() => <AssignPicker initial={task.assignees ?? ""} onPick={(v) => void save(v)} />}
    </Pop>
  );
}

/** The comment a status change needs, asked inside the panel: the new status, a note and Save. */
function StatusNote({ to, busy, onSave, onBack }: { to: Status; busy: boolean; onSave: (note: string) => void; onBack: () => void }) {
  const [note, setNote] = useState("");
  return (
    <div className="flex flex-col gap-2 p-1">
      <p className="text-xs font-medium">Comment for the change to {statusLabel(to)}</p>
      <textarea autoFocus rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What did you do? Add a note about this status change" className="field w-full resize-none px-2 py-1.5 text-xs" />
      <div className="flex gap-2">
        <button type="button" disabled={!note.trim() || busy} onClick={() => onSave(note.trim())} className="btn-brand h-8 rounded-lg px-3 text-xs font-semibold disabled:opacity-50">{busy ? "Saving…" : "Save status"}</button>
        <button type="button" onClick={onBack} className="h-8 rounded-lg border border-border px-3 text-xs hover:bg-hover">Back</button>
      </div>
    </div>
  );
}

/**
 * The status pill of a task in a list: for the people who may change it (an admin, QA, the task's Lead or an assigned user) a button with the statuses they may choose. To Do to In progress
 * saves at once with an automatic comment; any other change asks for its comment in the same panel. The same rules as the status field on the task's page decide what is offered.
 */
export function QuickTaskStatus({ task, onSaved }: { task: BacklogItemData; onSaved?: () => void }) {
  const { isAdmin, isQa, user } = useAuth();
  const { changeStatusWithDetails } = useBacklog();
  const [target, setTarget] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const mine = !!user && (task.leadId === user.id || (task.assigneeIds ?? []).includes(user.id));
  const options = statusOptionsFor(task, isAdmin, isAdmin || isQa);
  const can = !task.readOnly && task.status !== "Done" && (isAdmin || isQa || mine) && options.some((o) => o.value !== task.status);
  if (!can) return <StatusBadge status={task.status} />;
  const save = async (to: Status, note: string, close: () => void) => {
    setBusy(true);
    const ok = await changeStatusWithDetails(task.id, to, note);
    setBusy(false);
    if (ok) {
      close();
      setTarget(null);
      onSaved?.();
    }
  };
  return (
    <Pop label={`Change the status of ${task.id}`} width={256} trigger={<StatusBadge status={task.status} />}>
      {(close) =>
        target ? (
          <StatusNote to={target} busy={busy} onSave={(n) => void save(target, n, close)} onBack={() => setTarget(null)} />
        ) : (
          <ul role="listbox" aria-label="Status" className="flex flex-col">
            {options.map((o) => (
              <li key={o.value} role="option" aria-selected={o.value === task.status}>
                <button
                  type="button"
                  onClick={() => (o.value === task.status ? close() : task.status === "Open" && o.value === "In progress" ? void save(o.value as Status, `Started work on ${task.id} · ${task.title}.`, close) : setTarget(o.value as Status))}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <StatusBadge status={o.value as Status} />
                  {o.value === task.status && <span className="text-xs text-muted">✓</span>}
                </button>
              </li>
            ))}
          </ul>
        )
      }
    </Pop>
  );
}
