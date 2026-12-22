"use client";

import TimeBadge from "@/features/timetracking/TimeBadge";
import { SearchableSelect } from "@/components/ui/FormControls";
import { StatusBadge, StatusIcon } from "@/components/ui/Badge";
import type { ChatPod } from "@/services/messageService";

/** Up to this many Subtasks get a tab each; more are chosen from a list. */
const TABS = 3;

/** What to show in a task's chat: the task's own messages, one of its Subtasks, or (a second list, once a Subtask is chosen) one of that Subtask's Tickets. */
export default function ChatScope({ tickets, scope, setScope, unread, title }: { tickets: ChatPod[]; scope: "task" | number; setScope: (s: "task" | number) => void; unread: number; title: string }) {
  const focused = typeof scope === "number" ? tickets.find((t) => t.taskId === scope) : undefined;
  // The Subtasks are those directly under the task; once one is chosen, its Tickets come in a second list.
  const known = new Set(tickets.map((t) => t.taskId));
  const subtasks = tickets.filter((t) => !known.has(t.parentId ?? -1));
  const sub = focused ? (known.has(focused.parentId ?? -1) ? tickets.find((t) => t.taskId === focused.parentId) : focused) : undefined;
  const subTickets = sub ? tickets.filter((t) => t.parentId === sub.taskId) : [];
  const unreadUnder = (t: ChatPod) => t.unread + tickets.filter((x) => x.parentId === t.taskId).reduce((n, x) => n + x.unread, 0);
  return (
            <div className="border-b border-border">
        {/* What to show: the task's own messages or one of its Subtasks. A few Subtasks get a tab each; many (more than TABS) are chosen from one list, so the row stays one line. */}
        <div className="flex items-center gap-1 px-3" role="tablist" aria-label="Show messages of">
          {([["task", "Task", null, unread], ...(subtasks.length <= TABS ? subtasks.map((t) => [t.taskId, `${t.code} · ${t.title}`, t.status, unreadUnder(t)] as const) : [])] as const).map(([id, label, status, n]) => {
            const on = scope === id || (typeof scope === "number" && !focused && id === "task") || (id === sub?.taskId);
            return (
              <button key={String(id)} type="button" role="tab" aria-selected={on} onClick={() => setScope(id)} title={label} className={`-mb-px flex min-w-0 max-w-[14rem] shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent ${on ? "border-accent text-accent" : "border-transparent text-muted hover:text-foreground"}`}>
                {status && <StatusIcon status={status} />}
                <span className="truncate">{label}</span>
                {n > 0 && <span className="rounded-full bg-accent px-1.5 text-[11.5px] font-semibold tabular-nums text-accent-foreground">{n}</span>}
              </button>
            );
          })}
          {subtasks.length > TABS && (
            <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2 py-1.5 text-xs text-muted">
              <span className="hidden shrink-0 sm:inline">Subtasks ({subtasks.length})</span>
              {/* A searchable list: type a Subtask's code or title to find it. */}
              <SearchableSelect
                ariaLabel="Choose a Subtask"
                placeholder="Choose a Subtask…"
                value={sub ? String(sub.taskId) : ""}
                onChange={(v) => setScope(v === "" ? "task" : Number(v))}
                options={subtasks.toSorted((a, b) => Number(unreadUnder(b) > 0) - Number(unreadUnder(a) > 0)).map((t) => ({ value: String(t.taskId), label: `${t.code} · ${t.title}`, badge: unreadUnder(t) }))}
                inputClassName="h-8 text-xs"
                className="min-w-0 flex-1 sm:max-w-64"
              />
              {tickets.some((t) => t.unread > 0) && <span title="New messages in Subtasks" aria-label={`${tickets.reduce((n, t) => n + t.unread, 0)} new messages in Subtasks`} className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[11.5px] font-semibold tabular-nums text-accent-foreground">{tickets.reduce((n, t) => n + t.unread, 0)} new</span>}
            </div>
          )}
        </div>
        {/* A Subtask with Tickets: pick one of them (or none, for the Subtask's own chat). */}
        {sub && subTickets.length > 0 && (
          <div className="flex items-center gap-2 border-t border-border/60 px-3 py-1.5 text-xs text-muted">
            <span className="shrink-0">Tickets ({subTickets.length})</span>
            <SearchableSelect
              ariaLabel="Choose a Ticket"
              placeholder="Choose a Ticket…"
              value={focused && focused.taskId !== sub.taskId ? String(focused.taskId) : ""}
              onChange={(v) => setScope(v === "" ? sub.taskId : Number(v))}
              options={subTickets.map((t) => ({ value: String(t.taskId), label: `${t.code} · ${t.title}`, badge: t.unread }))}
              inputClassName="h-8 text-xs"
              className="min-w-0 flex-1 sm:max-w-64"
            />
          </div>
        )}
        {/* A Subtask chosen: its name, its status and . */}
        {focused && (
          <div className="flex items-center gap-2 border-t border-border/60 bg-background/50 px-3 py-2">
            <span className="min-w-0 flex-1 truncate text-xs text-muted">Subtask of {title}</span>
            <StatusBadge status={focused.status} /><TimeBadge time={focused.time} />
          </div>
        )}
      </div>
  );
}
