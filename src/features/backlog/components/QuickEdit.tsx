"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { PriorityBadge, StatusBadge } from "@/components/ui/Badge";
import { TaskAssignees, useTaskAssignees } from "@/components/ui/AssigneeStack";
import { CheckIcon } from "@/components/ui/icons";
import { FieldError } from "@/components/ui/FieldError";
import { useAuth } from "@/features/auth/hooks/useAuth";
import UserFormDrawer from "@/features/users/components/UserFormDrawer";
import { refreshUsers } from "@/lib/auth/userStore";
import { useUsers } from "@/features/users/hooks/useUsers";
import { taskRights } from "@/features/work/taskRights";
import { socketEnabled } from "@/lib/socketClient";
import { useItemDetailStore } from "@/stores/itemDetailStore";
import type { BacklogItemData, Priority, Status } from "@/types/backlog";
import { useBacklog } from "../context/BacklogContext";
import { statusOptionsFor } from "../statusOptions";
import { todayISO } from "../utils";
import { cleanAssignees } from "./AssigneeField";

/**
 * Quick access: change a task's Priority, Assignees or Status straight from a list row or card, without opening the task. Each control is the plain badge / avatars when the
 * person may not change that field (or the task is Done, or its sprint is closed), and a button that opens a small popup when they may. The rules are the task page's own;
 * the server still has the last word. A click on these controls never opens the task (the row's own click is stopped here).
 */

const PRIORITIES: Priority[] = ["Critical", "High", "Medium", "Low", "Not set"];

/** What this person may change quickly on this task. Done tasks and tasks of a closed sprint are labels only. */
function useQuickRights(item: BacklogItemData) {
  const { user, isAdmin } = useAuth();
  const { sprints } = useBacklog();
  const sprintClosed = sprints.some((s) => s.name === item.sprint && s.status === "Closed");
  const locked = sprintClosed || item.status === "Completed" || !!item.readOnly;
  const { isLead, canEdit } = taskRights({ item, user, isAdmin, sprintClosed });
  return { priority: !locked && isAdmin, assignees: !locked && (isAdmin || isLead), status: !locked && (isAdmin || canEdit), isAdmin };
}

/** The three saves. Admins use the full update; the Lead or an assigned user the Lead call (as the task page does). A failure is toasted by the backlog context. */
function useQuickSave(item: BacklogItemData, onSaved?: () => void) {
  const { updateItem, leadUpdateItem } = useBacklog();
  const { isAdmin } = useAuth();
  const done = (ok: boolean) => {
    if (ok) onSaved?.();
    return ok;
  };
  return {
    priority: async (priority: Priority) => done(await updateItem(item.id, { priority })),
    assignees: async (assignees: string) => {
      const ok = await (isAdmin ? updateItem(item.id, { assignees }) : leadUpdateItem(item.id, { assignees }));
      if (ok) useItemDetailStore.getState().clear(); // so a task left with nobody doesn't show the names it had
      return done(ok);
    },
    status: async (status: Status, comment: string) => done(await (isAdmin ? updateItem(item.id, { status, blockedReason: comment, ...(status === "Completed" && !item.completed ? { completed: todayISO() } : {}) }) : leadUpdateItem(item.id, { status, comment }))),
  };
}

/** The popup: drawn on the page (so a table's scrolling can't cut it off), under its button or above it when there is no room, closed by a click outside, Esc, a scroll or a resize. */
function Popup({ anchor, label, onClose, className = "w-56", children }: { anchor: RefObject<HTMLElement | null>; label: string; onClose: (restoreFocus?: boolean) => void; className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  // Placed before paint, on every render (the content can change height); written straight to the element so nothing re-renders.
  useLayoutEffect(() => {
    const el = box.current;
    const r = anchor.current?.getBoundingClientRect();
    if (!el || !r) return;
    const h = el.offsetHeight;
    const w = el.offsetWidth;
    const below = r.bottom + 6 + h <= window.innerHeight - 8 || r.top < h + 14;
    el.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - w - 8))}px`;
    el.style.top = `${below ? r.bottom + 6 : Math.max(8, r.top - 6 - h)}px`;
    el.style.visibility = "visible";
  });
  useEffect(() => {
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && !anchor.current?.contains(e.target as Node) && onClose();
    const esc = (e: globalThis.KeyboardEvent) => e.key === "Escape" && (e.preventDefault(), e.stopPropagation(), onClose(true));
    const scrolled = (e: Event) => !box.current?.contains(e.target as Node) && onClose();
    const resized = () => onClose();
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc, true);
    window.addEventListener("scroll", scrolled, true);
    window.addEventListener("resize", resized);
    box.current?.querySelector<HTMLElement>("[data-opt][aria-checked='true'], [data-opt], input")?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc, true);
      window.removeEventListener("scroll", scrolled, true);
      window.removeEventListener("resize", resized);
    };
    // Listens once per opening; `onClose` only sets state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Up / Down move between the options.
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    e.stopPropagation();
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const opts = [...(box.current?.querySelectorAll<HTMLElement>("[data-opt]:not(:disabled)") ?? [])];
    if (!opts.length) return;
    e.preventDefault();
    const at = opts.indexOf(document.activeElement as HTMLElement);
    opts[(at + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length].focus();
  }
  return createPortal(
    <div
      ref={box}
      role="dialog"
      aria-label={label}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={onKeyDown}
      style={{ position: "fixed", left: 0, top: 0, visibility: "hidden" }}
      className={`anim-menu-in z-50 max-w-[calc(100vw-1rem)] rounded-xl border border-border bg-surface p-1 text-sm shadow-menu ${className}`}
    >
      {children}
    </div>,
    document.body,
  );
}

const CloseContext = createContext<() => void>(() => {});
/** Closes the popup this is inside (and puts focus back on its button). */
const useQuickClose = () => useContext(CloseContext);

/** The button around a badge, and its popup. Stops the row's own click and key so the task doesn't open. */
function Quick({ label, trigger, children }: { label: string; trigger: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  // Focus goes back to the button after Esc or a save; done in a microtask so it runs after the popup has left.
  const close = useCallback((restoreFocus?: boolean) => {
    setOpen(false);
    if (restoreFocus) queueMicrotask(() => btn.current?.focus());
  }, []);
  return (
    <>
      <button
        ref={btn}
        type="button"
        onClick={(e) => (e.stopPropagation(), setOpen((o) => !o))}
        onKeyDown={(e) => e.stopPropagation()}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label}
        className="inline-flex max-w-full items-center rounded-full transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent aria-expanded:bg-hover"
      >
        {trigger}
      </button>
      {open && (
        <Popup anchor={btn} label={label} onClose={close} className={label.startsWith("Change assignees") ? "w-72" : label.startsWith("Change status") ? "w-64" : "w-52"}>
          <CloseContext.Provider value={() => close(true)}>{children}</CloseContext.Provider>
        </Popup>
      )}
    </>
  );
}

const optClass = "flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-hover focus-visible:bg-hover focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60";

/** Priority: Critical, High, Medium, Low, Not set (admins). The current one has a tick; picking another saves at once. */
export function QuickPriority({ item, onSaved }: { item: BacklogItemData; onSaved?: () => void }) {
  const can = useQuickRights(item).priority;
  const save = useQuickSave(item, onSaved);
  if (!can) return <PriorityBadge priority={item.priority} />;
  return (
    <Quick label={`Change priority of ${item.title}, now ${item.priority}`} trigger={<PriorityBadge priority={item.priority} />}>
      <PriorityList item={item} save={save.priority} />
    </Quick>
  );
}

function PriorityList({ item, save }: { item: BacklogItemData; save: (p: Priority) => Promise<boolean> }) {
  const close = useQuickClose();
  const [busy, setBusy] = useState(false);
  return (
        <div role="radiogroup" aria-label="Priority" className="flex flex-col">
          {PRIORITIES.map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              data-opt
              aria-checked={item.priority === p}
              disabled={busy}
              onClick={async () => {
                if (p === item.priority) return close();
                setBusy(true);
                const ok = await save(p);
                setBusy(false);
                if (ok) close();
              }}
              className={optClass}
            >
              <PriorityBadge priority={p} />
              {item.priority === p && <CheckIcon width={14} height={14} className="text-muted" />}
            </button>
          ))}
        </div>
  );
}

/** The status list and, once a change needs words, the comment box. Its state lives here so closing the popup starts it fresh next time. */
function StatusPanel({ item, save }: { item: BacklogItemData; save: (status: Status, comment: string) => Promise<boolean> }) {
  const close = useQuickClose();
  const [picked, setPicked] = useState<Status | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const reasonNeeded = picked === "Blocked" || picked === "On hold";

  async function run(status: Status, text: string) {
    setBusy(true);
    const ok = await save(status, text);
    setBusy(false);
    if (ok) close();
  }

  return (
    <div className="flex flex-col">
      <div role="radiogroup" aria-label="Status" className="flex flex-col">
        {statusOptionsFor(item).map((o) => {
          const chosen = (picked ?? item.status) === o.value;
          return (
            <button
              key={o.value}
              type="button"
              role="radio"
              data-opt
              aria-checked={chosen}
              disabled={busy}
              onClick={() => {
                setError("");
                if (o.value === item.status) return picked ? (setPicked(null), setComment("")) : close();
                // Not started to started needs no words: it saves now, with the comment written for it (kept only where the server can store one).
                if (item.status === "Open" && o.value === "In progress") return void run(o.value, socketEnabled ? `Started work on ${item.id} · ${item.title}.` : "");
                setPicked(o.value);
              }}
              className={optClass}
            >
              <StatusBadge status={o.value} />
              {chosen && <CheckIcon width={14} height={14} className="text-muted" />}
            </button>
          );
        })}
      </div>
      {picked && (
        <div className="mt-1 flex flex-col gap-2 border-t border-border p-2">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            {reasonNeeded ? "Why is it blocked or on hold?" : "Comment (optional)"}
            <textarea
              rows={2}
              value={comment}
              onChange={(e) => (setComment(e.target.value), setError(""))}
              placeholder={reasonNeeded ? "What's it waiting on, and who can unblock it?" : "Add a note about this change"}
              className="field w-full resize-none px-3 py-2 text-sm font-normal text-foreground placeholder:text-muted"
            />
          </label>
          {error && <FieldError>{error}</FieldError>}
          <button
            type="button"
            disabled={busy}
            aria-busy={busy}
            onClick={() => (reasonNeeded && !comment.trim() ? setError("Say why it is blocked or on hold.") : void run(picked, comment.trim()))}
            className="btn btn-brand btn-sm self-end"
          >
            {busy ? "Saving…" : "Save status"}
          </button>
        </div>
      )}
    </div>
  );
}

/** Status: only the statuses this person may choose. To Do to In progress saves at once with an automatic comment; any other change asks for a comment, then Save status. */
export function QuickStatus({ item, onSaved }: { item: BacklogItemData; onSaved?: () => void }) {
  const can = useQuickRights(item).status;
  const save = useQuickSave(item, onSaved);
  // Done is offered to a Backlog task only once someone is assigned; the people may still be loading from the task's detail, so they are read the way the avatars read them.
  const people = useTaskAssignees(item);
  if (!can) return <StatusBadge status={item.status} />;
  return (
    <Quick label={`Change status of ${item.title}, now ${item.status}`} trigger={<StatusBadge status={item.status} />}>
      <StatusPanel item={{ ...item, assignees: people.map((p) => p.name).join(", ") }} save={save.status} />
    </Quick>
  );
}

/** The team-then-people picker: choose a team (or All teams), then tick people. Each tick or untick is saved at once. */
function PeoplePicker({ item, save, onAdd }: { item: BacklogItemData; save: (names: string) => Promise<boolean>; onAdd?: () => void }) {
  const users = useUsers();
  const close = useQuickClose();
  const now = useTaskAssignees(item);
  // Who is assigned: the task's live list (it may still be loading from the task's detail when the popup opens, so it is not copied once), until a tick here changes it.
  const [picked, setPicked] = useState<string[] | null>(null);
  const names = picked ?? now.map((p) => p.name);
  const [team, setTeam] = useState("");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const teams = useMemo(() => [...new Set(users.map((u) => u.team?.trim()).filter((t): t is string => !!t))].sort((a, b) => a.localeCompare(b)), [users]);
  const query = q.trim().toLowerCase();
  const seen = new Set<string>();
  const people = users.filter((u) => {
    const key = u.name.toLowerCase();
    if (seen.has(key) || (query && !key.includes(query)) || (team && u.team?.trim() !== team)) return false;
    return seen.add(key);
  });

  async function toggle(name: string) {
    const on = names.some((n) => n.toLowerCase() === name.toLowerCase());
    const next = on ? names.filter((n) => n.toLowerCase() !== name.toLowerCase()) : [...names, name];
    setBusy(true);
    setPicked(next);
    const ok = await save(cleanAssignees(next.join(", ")));
    setBusy(false);
    if (!ok) setPicked(names); // the server said no (it is toasted): the list goes back
  }

  return (
    <div className="flex flex-col gap-1.5 p-1">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people" aria-label="Search people" className="field h-9 w-full px-3 text-sm placeholder:text-muted" />
      {teams.length > 0 && (
        <div role="group" aria-label="Filter by team" className="flex flex-wrap gap-1.5">
          {["", ...teams].map((t) => (
            <button
              key={t || "all"}
              type="button"
              aria-pressed={team === t}
              onClick={() => setTeam(t)}
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${team === t ? "border-accent bg-accent-soft text-accent" : "border-border text-muted hover:bg-hover hover:text-foreground"}`}
            >
              {t || "All teams"}
            </button>
          ))}
        </div>
      )}
      <ul aria-label="People" className="flex max-h-56 flex-col overflow-y-auto border-t border-border pt-1">
        {people.length === 0 && <li className="px-2 py-2 text-sm text-muted">No matching people.</li>}
        {people.map((u) => {
          const on = names.some((n) => n.toLowerCase() === u.name.toLowerCase());
          return (
            <li key={u.id}>
              <button type="button" role="checkbox" data-opt aria-checked={on} disabled={busy} onClick={() => void toggle(u.name)} className={`${optClass} ${on ? "font-semibold text-accent" : ""}`}>
                <span className="min-w-0 truncate">{u.name}</span>
                <span className="flex shrink-0 items-center gap-2 text-xs">
                  {!team && u.team && <span className="text-muted">{u.team}</span>}
                  {on && <CheckIcon width={14} height={14} className="text-foreground/80" />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {onAdd && (
        <div className="border-t border-border pt-1">
          <button type="button" data-opt onClick={() => (close(), onAdd())} className={`${optClass} font-medium text-accent`}>
            + Add New Team Member
          </button>
        </div>
      )}
    </div>
  );
}

/** The avatars (or "Unassigned") of a task: a button that opens the people picker when this person may change the assignees (admins, and the task's Lead); the plain avatars otherwise. */
export function QuickAssignees({ item, onSaved, ...rest }: { item: BacklogItemData; onSaved?: () => void } & Omit<Parameters<typeof TaskAssignees>[0], "item">) {
  const { assignees: can, isAdmin } = useQuickRights(item);
  const save = useQuickSave(item, onSaved);
  const now = useTaskAssignees(item);
  // The new-member form lives here, above the popup: the popup closes when it is clicked outside, and the form would go with it.
  const [adding, setAdding] = useState(false);
  if (!can) return <TaskAssignees item={item} {...rest} />;
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation(); // the form is in a portal, but React would still pass its clicks and keys to the row (and open the task)
  return (
    <>
      <Quick label={`Change assignees of ${item.title}`} trigger={<TaskAssignees item={item} {...rest} passive hideEmpty={false} />}>
        <PeoplePicker item={item} save={save.assignees} onAdd={isAdmin ? () => setAdding(true) : undefined} />
      </Quick>
      {adding &&
        createPortal(
          <div onClick={stop} onKeyDown={stop}>
            <UserFormDrawer
              ownerMode
              onClose={() => setAdding(false)}
              onSaved={() => refreshUsers(true)}
              onCreated={(u) => void save.assignees(cleanAssignees([...now.map((p) => p.name), u.name].join(", ")))}
            />
          </div>,
          document.body,
        )}
    </>
  );
}
