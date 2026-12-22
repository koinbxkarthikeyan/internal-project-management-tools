import type { ReactNode } from "react";
import type { ItemType, Priority, Status } from "@/types/backlog";
import { PRIORITIES, statusLabel } from "@/constants/backlog-options";

const base =
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-normal";

// Four clearly different hues, so priorities can be told apart at a glance: red, orange, blue, teal.
const PRIORITY_STYLES: Record<Priority, string> = {
  Critical: "text-red-600 dark:text-red-400",
  High: "text-orange-500 dark:text-orange-400",
  Medium: "text-blue-600 dark:text-blue-400",
  Low: "text-teal-600 dark:text-teal-400",
  "Not set": "text-muted",
};

// Status hues differ from the priority ones: slate (not started), violet (under way), rose (blocked), amber (waiting), green (done).
const STATUS_STYLES: Record<Status, { pill: string }> = {
  Open: { pill: "text-slate-600 dark:text-slate-300" },
  "In progress": { pill: "text-violet-600 dark:text-violet-400" },
  Blocked: { pill: "text-rose-600 dark:text-rose-400" },
  "On hold": { pill: "text-amber-600 dark:text-amber-400" },
  "Ready for QA": { pill: "text-cyan-600 dark:text-cyan-400" },
  Testing: { pill: "text-indigo-600 dark:text-indigo-400" },
  Done: { pill: "text-emerald-600 dark:text-emerald-400" },
};

/** The text colour class of a priority / status (the colour of its badge), for anything else that shows it, such as a chart bar drawn with `bg-current`. */
export const priorityTone = (p: Priority) => (p === "Not set" ? "text-muted" : PRIORITY_STYLES[p]);
export const statusTone = (s: Status) => STATUS_STYLES[s].pill;

const PRIORITY_PATHS: Record<Priority, string> = {
  Critical: "m6 9 6-6 6 6M6 15l6-6 6 6M6 21l6-6 6 6", // three chevrons up
  High: "m6 11 6-6 6 6M6 18l6-6 6 6", // two
  Medium: "m6 15 6-6 6 6", // one
  Low: "m6 9 6 6 6-6", // one down
  "Not set": "M7 12h10", // a dash
};

/** The priority as a small icon (fewer chevrons the lower the priority, Low points down) and its name, in the priority's colour. */
export function PriorityIcon({ priority }: { priority: Priority }) {
  return (
    <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d={PRIORITY_PATHS[priority]} />
    </svg>
  );
}

/** The priorities as the choices of a filter dropdown: each with its icon in its colour. */
export const PRIORITY_PILL_OPTIONS = PRIORITIES.map((p) => ({ value: p, label: p, icon: <span className={`flex ${priorityTone(p)}`}><PriorityIcon priority={p} /></span> }));

export function PriorityBadge({ priority, iconOnly = false }: { priority: Priority; /** Only the icon, the name as its tooltip: always (true), or only when the card holding it is narrow ("auto", inside a `@container/card`, as on a board card). */ iconOnly?: boolean | "auto" }) {
  return (
    <span title={priority} className={`${base} ${PRIORITY_STYLES[priority]}`} {...(iconOnly ? { role: "img", "aria-label": priority } : {})}>
      <PriorityIcon priority={priority} />
      {iconOnly === "auto" ? <span className="hidden @[19rem]/card:inline">{priority}</span> : !iconOnly && <span className="group-data-[compact]/card:hidden">{priority}</span>}
    </span>
  );
}

const STATUS_PATHS: Record<Status, ReactNode> = {
  Open: <circle cx="12" cy="12" r="8" />, // an empty circle: not started
  "In progress": (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l2.5 2.5" />
    </>
  ), // a clock: under way
  Blocked: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="m6.3 6.3 11.4 11.4" />
    </>
  ), // a circle with a bar through it
  "On hold": <path d="M9 6v12M15 6v12" />, // pause
  "Ready for QA": (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4m0 3h.01" />
    </>
  ), // a circle with a mark: waiting for QA
  Testing: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="m9 12 2 2 4-4" />
    </>
  ), // a circle being checked
  Done: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="m8.5 12.3 2.4 2.4 4.6-4.9" />
    </>
  ), // a ticked circle
};

/** The status as a small icon (empty circle, clock, blocked, pause, tick). */
export function StatusIcon({ status, size = 13 }: { status: Status; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      {STATUS_PATHS[status]}
    </svg>
  );
}

/** Only the status icon, in the status colour, with the status name as its tooltip and label (a row or card that leaves the status text out). */
export function StatusMark({ status, size = 18, plain = false }: { status: Status; size?: number; /** No native tooltip (a custom one is shown instead). */ plain?: boolean }) {
  return (
    <span role="img" aria-label={statusLabel(status)} title={plain ? undefined : statusLabel(status)} className={`inline-flex shrink-0 ${STATUS_STYLES[status].pill}`}>
      <StatusIcon status={status} size={size} />
    </span>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  const s = STATUS_STYLES[status];
  return (
    <span className={`${base} ${s.pill}`}>
      <StatusIcon status={status} />
      {statusLabel(status)}
    </span>
  );
}

const TYPE_PATHS: Record<ItemType, ReactNode> = {
  Feature: <path d="M12 3.5l2.4 5.2 5.6.7-4.1 3.9 1.1 5.6L12 16.1l-5 2.8 1.1-5.6L4 9.4l5.6-.7z" />, // a star: something new
  Enhancement: <path d="M7 17 17 7M9 7h8v8" />, // an arrow up and out: better
  Task: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="m8.5 12.3 2.4 2.4 4.6-4.9" />
    </>
  ), // a ticked box
  Bug: (
    <>
      <rect x="8" y="8" width="8" height="11" rx="4" />
      <path d="M12 8V6m-4 6H5m14 0h-3m-8 4-3 2m11-2 3 2M9 5l1.5 1.5M15 5l-1.5 1.5" />
    </>
  ), // a beetle
  Subtask: (
    <>
      <path d="M6 4v8a3 3 0 0 0 3 3h3" />
      <rect x="12" y="11" width="8" height="8" rx="2" />
    </>
  ), // a branch ending in a small box: a task under a task
  Ticket: <path d="M4 9a2 2 0 0 0 0 6v2.5A1.5 1.5 0 0 0 5.5 19h13a1.5 1.5 0 0 0 1.5-1.5V15a2 2 0 0 1 0-6V6.5A1.5 1.5 0 0 0 18.5 5h-13A1.5 1.5 0 0 0 4 6.5zM14 6v2m0 3v2m0 3v2" />, // a ticket stub
  "Tech Debt": <path d="M14.7 6.3a4 4 0 0 0-5 5L4 17l3 3 5.7-5.7a4 4 0 0 0 5-5l-2.4 2.4-2.3-.7-.7-2.3z" />, // a spanner
};

/** The task type as a small icon (star, arrow, tick, bug, spanner) and its name, in the same muted text the column had; "–" when there is none. */
export function TypeLabel({ type, iconOnly = false }: { type?: ItemType; /** Only the icon, the name as its tooltip (a narrow card). */ iconOnly?: boolean }) {
  if (!type) return <span>–</span>;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap" {...(iconOnly ? { title: type, role: "img", "aria-label": type } : {})}>
      <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
        {TYPE_PATHS[type]}
      </svg>
      {!iconOnly && type}
    </span>
  );
}
