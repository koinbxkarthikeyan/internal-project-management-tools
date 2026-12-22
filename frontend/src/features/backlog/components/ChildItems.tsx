"use client";

import QuickComment from "./QuickComment";
import { ASSIGNMENT_OPTIONS, assignmentSections, matchesAssignment, type Assignment } from "../ticketFilters";
import TimeBadge from "@/features/timetracking/TimeBadge";
import { ticketsOpen } from "../utils";
import { STATUS_CARD } from "../statusCard";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { SearchableSelect } from "@/components/ui/FormControls";
import { PriorityBadge, TypeLabel } from "@/components/ui/Badge";
import { ChevronLeftIcon, ChevronRightIcon, ChevronUpIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { formatHours } from "@/features/work/utils";
import { getErrorMessage } from "@/lib/apiClient";
import { deleteItem, getTickets } from "@/services/backlogService";
import type { BacklogItemData, Status } from "@/types/backlog";
import { itemHref } from "../hierarchyHref";
import { useCreateBusy, useCreateLock } from "../ticketCreateLock";
import ConfirmDeleteDrawer from "./ConfirmDeleteDrawer";
import { useStatusMove } from "./useStatusMove";
import CreateTicketDrawer from "./CreateTicketDrawer";
import SubtaskDialog from "./SubtaskDialog";
import TicketBoard from "./TicketBoard";
import { QuickAssignee, QuickPriority, QuickStatus } from "./TicketQuickEdit";
import TicketDetail from "./TicketDetail";
import TicketDrawer from "./TicketDrawer";
import { GivenPeople } from "./TicketQuickEdit";

const COLUMNS: Status[] = ["Open", "In progress", "Ready for QA", "Blocked", "On hold", "Done"];
const label = (s: Status) => (s === "Open" ? "To Do" : s);
const PRIORITY_RANK: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3, "Not set": 4 };
type View = "list" | "board";
type SortKey = "newest" | "due" | "priority" | "status";
type GroupKey = "none" | "status" | "priority" | "assignee";
const select = "h-8 rounded-lg border border-border bg-surface px-2 text-[11.5px] focus-visible:outline-2 focus-visible:outline-accent";

/**
 * What sits directly under an item, as a list or a board (one set of search, filter, sort and grouping for both, kept when you switch): the Subtasks of a Backlog item, or the Tickets of a Subtask.
 * "Add Subtask" / "Add Ticket" opens that level's own form. With `navigate`, a row or card opens the child's own page; otherwise a Ticket opens in a panel. A card dragged to another column changes the status.
 */
export default function ChildItems({ parent, onChanged, navigate = false, onHide, compact = false, onLoaded }: { /** Told how many rows it found each time it reads them. */ onLoaded?: (count: number) => void;  parent: BacklogItemData; /** Only the rows: no List / Board, search, status, sort or grouping controls (the short list inside an opened Subtask card). */ compact?: boolean; /** Adds a "Hide" button after Create (the page lets this block be folded away). */ onHide?: () => void; onChanged?: () => void; navigate?: boolean }) {
  const kind = parent.type === "Subtask" ? "Ticket" : "Subtask";
  const kinds = `${kind}s`;
  // Tickets are created only while their Subtask is Ready for QA (its page shows this list only then; the server enforces it too).
  const canAdd = kind === "Ticket" ? ticketsOpen(parent.status) : parent.status !== "Done";
  const toast = useToast();
  const router = useRouter();
  const { user, isAdmin } = useAuth();
  const [tickets, setTickets] = useState<BacklogItemData[] | null>(null);
  // The List / Board choice is kept in this browser, so a reload or another page shows the one last picked.
  const viewKey = `child-items-view:${kind}`;
  const [chosenView, setViewState] = useState<View>(() => {
    try { return localStorage.getItem(viewKey) === "board" ? "board" : "list"; } catch { return "list"; }
  });
  const view: View = compact ? "list" : chosenView;
  const setView = (v: View) => {
    setViewState(v);
    try { localStorage.setItem(viewKey, v); } catch { /* the choice just is not kept */ }
  };
  const [search, setSearch] = useState("");
  const [only, setOnly] = useState<"" | Status>("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [group, setGroup] = useState<GroupKey>("none");
  const [assignment, setAssignment] = useState<Assignment>("");
  const [form, setForm] = useState<{ editing?: BacklogItemData } | null>(null);
  // One new-Ticket form at a time (this one or the panel in the message box).
  const busy = useCreateBusy();
  useCreateLock(kind === "Ticket" && form !== null);
  const [subtaskOpen, setSubtaskOpen] = useState<BacklogItemData | null>(null);
  const [opened, setOpened] = useState<BacklogItemData | null>(null);
  // The Ticket waiting for the answer to "Are you sure?".
  const [deleting, setDeleting] = useState<BacklogItemData | null>(null);
  // A card dropped on Ready for QA or Done waits for its comment.
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());

  const loaded = useRef(onLoaded);
  useEffect(() => {
    loaded.current = onLoaded;
  });
  const load = useCallback(() => getTickets(parent.id).then((t) => (setTickets(t), loaded.current?.(t.length))).catch(() => (setTickets([]), loaded.current?.(0))), [parent.id]);
  useEffect(() => { void load(); }, [load]);
  // A Ticket made from the message box of the Subtask's page (the new-Ticket panel) shows up here at once.
  useEffect(() => {
    const again = () => void load();
    window.addEventListener("tickets-changed", again);
    return () => window.removeEventListener("tickets-changed", again);
  }, [load]);
  const changed = () => void load().then(() => onChanged?.());
  const mine = (t: BacklogItemData) => isAdmin || (!!user && t.createdById === String(user.id));

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (tickets ?? []).filter((t) => (!only || t.status === only) && matchesAssignment(t, assignment, user?.id) && (!q || t.id.toLowerCase().includes(q) || t.title.toLowerCase().includes(q) || (t.assignees ?? "").toLowerCase().includes(q) || (t.labels ?? []).some((l) => l.toLowerCase().includes(q))));
    const key: Record<SortKey, (a: BacklogItemData, b: BacklogItemData) => number> = {
      newest: (a, b) => (b.apiId ?? 0) - (a.apiId ?? 0),
      due: (a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"),
      priority: (a, b) => (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9),
      status: (a, b) => COLUMNS.indexOf(a.status) - COLUMNS.indexOf(b.status),
    };
    return list.sort(key[sort]);
  }, [tickets, search, only, sort, assignment, user?.id]);

  // My items first ("Assigned to Me"), the rest below ("Other Tasks"); the grouping applies inside each.
  const sections = useMemo(() => assignmentSections(shown, user?.id).map((sec) => {
    if (group === "none") return { ...sec, groups: [{ name: "", items: sec.items }] };
    const of = (t: BacklogItemData) => (group === "status" ? label(t.status) : group === "priority" ? t.priority : (t.assignees?.split(",")[0]?.trim() || "Unassigned"));
    const map = new Map<string, BacklogItemData[]>();
    for (const t of sec.items) map.set(of(t), [...(map.get(of(t)) ?? []), t]);
    return { ...sec, groups: [...map].map(([name, items]) => ({ name, items })) };
  }), [shown, group, user?.id]);

  const { moveTo: dropped, drawer: moveDrawer } = useStatusMove(changed);

  async function remove(t: BacklogItemData) {
    try {
      await deleteItem(t.id);
      toast.show(`${kind} deleted`, "delete");
      setOpened(null);
      changed();
      return true;
    } catch (err) {
      toast.show(getErrorMessage(err), "danger");
      return false;
    }
  }

  const done = (tickets ?? []).filter((t) => t.status === "Done").length;
  const total = tickets?.length ?? 0;
  const hours = (tickets ?? []).reduce((s, t) => s + (t.estimatedHours ?? 0), 0);
  const open = (t: BacklogItemData, cls: string, label: React.ReactNode) =>
    kind === "Subtask" ? <button type="button" onClick={() => setSubtaskOpen(t)} className={cls} title={t.title}>{label}</button> : navigate ? <Link href={itemHref(t)} className={cls} title={t.title}>{label}</Link> : <button type="button" onClick={() => setOpened(t)} className={cls} title={t.title}>{label}</button>;

  // Anywhere on a row opens the child (as on the Subtasks list of a task); the pickers and buttons keep their own clicks.
  const openRow = (t: BacklogItemData) => (kind === "Subtask" ? setSubtaskOpen(t) : navigate ? router.push(itemHref(t)) : setOpened(t));
  const listRow = (t: BacklogItemData) => (
    <li key={t.id} className={`rounded-lg border transition-colors ${STATUS_CARD[t.status]}`}>
      <div
        className="flex cursor-pointer flex-wrap items-center gap-x-2 gap-y-1 p-1.5"
        onClick={(e) => { if (!(e.target as HTMLElement).closest("button, a, input, select, textarea, [role=combobox], [role=listbox], [data-disclosure]")) openRow(t); }}
      >
        {kind === "Subtask" && navigate && <button type="button" data-disclosure aria-expanded={expanded.has(t.id)} aria-label={`${expanded.has(t.id) ? "Hide" : "Show"} Tickets of ${t.id}`} onClick={() => setExpanded((e) => { const n = new Set(e); if (!n.delete(t.id)) n.add(t.id); return n; })} className="grid size-6 shrink-0 place-items-center rounded-md text-muted hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"><ChevronRightIcon width={12} height={12} className={`transition-transform ${expanded.has(t.id) ? "rotate-90" : ""}`} /></button>}
        <QuickStatus ticket={t} options={COLUMNS} onPick={(to) => dropped(t, to)} />
        {open(t, "flex min-w-[10rem] max-w-full flex-[0_1_auto] items-center gap-2 rounded-md px-1 py-0.5 text-left focus-visible:outline-2 focus-visible:outline-accent", <><span className={`shrink-0 font-mono text-muted text-[11.5px]`}>{t.id}</span><span className={`title-tone min-w-0 flex-1 truncate font-medium text-[11.5px]`}>{t.title}</span></>)}
        <QuickComment taskId={t.id} />
        {/* In a narrow place (a board card) every row breaks here: the name above, then the type on the left and the time, people, priority on the right, the same on every row. */}
        <span className="basis-full @xl:hidden" aria-hidden="true" />
        <span className="flex items-center text-[11.5px] leading-none text-muted @max-xl:pl-1"><TypeLabel type={t.workType ?? "Task"} /></span>
        <span className="ml-auto flex flex-nowrap items-center gap-1.5 px-1">
          <TimeBadge time={t.time} />
          <span className="flex items-center text-[11.5px]"><QuickAssignee ticket={t} onSaved={changed} /></span>
          <span className="flex items-center"><QuickPriority ticket={t} onSaved={changed} /></span>
          {kind === "Subtask" && <span className="text-[11.5px] text-muted" title="Tickets done">{t.ticketStats?.total ? `${t.ticketStats.done}/${t.ticketStats.total}` : "–"}</span>}
          {kind === "Ticket" && mine(t) && <button type="button" onClick={() => setDeleting(t)} aria-label={`Delete ${t.id}`} title="Delete" className="grid size-6 place-items-center rounded text-muted hover:bg-hover hover:text-red-600 focus-visible:outline-2 focus-visible:outline-accent"><TrashIcon width={13} height={13} /></button>}
        </span>
      </div>
      {expanded.has(t.id) && <InlineTickets subtask={t} className="px-2 pb-2" />}
    </li>
  );

  return (
    <div className="@container flex flex-col gap-2 text-[11.5px]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{kinds}</span>
        <span className="text-muted">{total ? `${done} of ${total} done${hours ? ` · ${formatHours(hours)} estimated` : ""}` : tickets === null ? "Loading…" : "none yet"}</span>
        {total > 0 && <span className="h-1.5 w-20 overflow-hidden rounded-full bg-hover" aria-hidden="true"><span className="block h-full bg-accent" style={{ width: `${Math.round((done / total) * 100)}%` }} /></span>}
        {canAdd && !compact && <button type="button" onClick={() => setForm({})} disabled={kind === "Ticket" && busy} title={kind === "Ticket" && busy ? "Finish or close the Ticket form that is open first." : undefined} className="ml-auto inline-flex h-8 items-center gap-1 rounded-lg border border-border px-2.5 font-semibold text-accent hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50"><PlusIcon width={12} height={12} /> {kind === "Ticket" ? "Create Ticket" : "Add Subtask"}</button>}
        {onHide && <button type="button" onClick={onHide} aria-expanded="true" title={`Hide ${kinds}`} aria-label={`Hide ${kinds}`} className={`${canAdd && !compact ? "" : "ml-auto "}grid h-8 place-items-center rounded-lg px-2 font-medium text-muted transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent max-[1399px]:w-8 max-[1399px]:border max-[1399px]:border-border`}><ChevronUpIcon width={14} height={14} className="min-[1400px]:hidden" /><span className="hidden items-center gap-1 leading-none min-[1400px]:inline-flex"><ChevronLeftIcon width={12} height={12} aria-hidden="true" />Hide</span></button>}
      </div>
      {total > 0 && !compact && (
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="View" className="flex overflow-hidden rounded-lg border border-border">
            {(["list", "board"] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`h-8 px-3 font-medium focus-visible:outline-2 focus-visible:outline-accent ${view === v ? "bg-accent-soft text-accent" : "text-muted hover:bg-hover"}`}>{v === "list" ? "List" : "Board"}</button>)}
          </div>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${kinds}`} aria-label={`Search ${kinds}`} className={`${select} min-w-[9rem] flex-1`} />
          <span className="w-40"><SearchableSelect ariaLabel="Show" value={assignment} onChange={(v) => setAssignment(v as Assignment)} options={[{ value: "", label: "All tasks" }, ...ASSIGNMENT_OPTIONS.map((o) => ({ value: o.value, label: o.label }))]} inputClassName="h-8 text-[11.5px]" /></span>
          <span className="w-36"><SearchableSelect ariaLabel="Status filter" value={only} onChange={(v) => setOnly(v as "" | Status)} options={[{ value: "", label: "All statuses" }, ...COLUMNS.map((x) => ({ value: x, label: label(x) }))]} inputClassName="h-8 text-[11.5px]" /></span>
          <span className="w-32"><SearchableSelect ariaLabel="Sort" value={sort} onChange={(v) => setSort(v as SortKey)} options={[{ value: "newest", label: "Newest" }, { value: "due", label: "Due date" }, { value: "priority", label: "Priority" }, { value: "status", label: "Status" }]} inputClassName="h-8 text-[11.5px]" /></span>
          {view === "list" && <span className="w-36"><SearchableSelect ariaLabel="Group" value={group} onChange={(v) => setGroup(v as GroupKey)} options={[{ value: "none", label: "No grouping" }, { value: "status", label: "Group: Status" }, { value: "priority", label: "Group: Priority" }, { value: "assignee", label: "Group: Assignee" }]} inputClassName="h-8 text-[11.5px]" /></span>}
        </div>
      )}
      {total === 0 && tickets !== null && <p className="text-muted">{kind === "Ticket" ? "No Tickets yet. Use Create Ticket to add the first one." : "No Subtasks yet. Use Add Subtask to break this item down."}</p>}
      {total > 0 && shown.length === 0 && <p className="text-muted">No {kinds} match.</p>}
      {shown.length > 0 && view === "list" && (
        <div className="flex flex-col gap-3">
          {sections.map((sec) => (
            <section key={sec.key} aria-label={`${sec.name}, ${sec.items.length}`} className="flex flex-col gap-1">
              <p className="flex items-center gap-2 px-1 font-semibold">{sec.name} <span className="rounded-full bg-accent-soft px-2 py-0.5 text-accent">{sec.items.length}</span></p>
              {sec.groups.map((g) => (
                <div key={g.name || "all"} className="flex flex-col gap-1">
                  {g.name && <p className="px-1 pt-1 font-semibold text-muted">{g.name} <span className="font-normal">· {g.items.length}</span></p>}
                  <ul className="flex flex-col gap-1">{g.items.map(listRow)}</ul>
                </div>
              ))}
            </section>
          ))}
        </div>
      )}
      {/* The Board is one board of everything the "Show" filter lets through; only the List is split into Assigned to Me and Other Tasks. */}
      {shown.length > 0 && view === "board" && <TicketBoard level={kind} only={only} tickets={shown} onOpen={openRow} onMove={dropped} onSaved={changed} collapseSidebar={false} />}
      {subtaskOpen && <SubtaskDialog subtask={subtaskOpen} onClose={() => setSubtaskOpen(null)} onChanged={changed} />}
      {/* Portalled panels sit inside the Edit drawer's form in React's tree: a submit in them must not reach it. */}
      {typeof document !== "undefined" && createPortal(
        <div onSubmit={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
          {form && kind === "Subtask" && <CreateTicketDrawer task={parent} onClose={() => setForm(null)} onCreated={() => { setForm(null); changed(); }} />}
          {form && kind === "Ticket" && <TicketDrawer subtask={parent} onClose={() => setForm(null)} onSaved={() => { setForm(null); changed(); }} />}
          {moveDrawer}
          {deleting && <ConfirmDeleteDrawer title={`Delete ${kind}`} name={`${deleting.id} · ${deleting.title}`} onClose={() => setDeleting(null)} onConfirm={async () => { const ok = await remove(deleting); if (ok) setDeleting(null); return ok; }} />}
          {opened && !form && <TicketDetail ticket={opened} subtask={parent} onClose={() => setOpened(null)} onChanged={changed} onDelete={(t) => setDeleting(t)} />}
        </div>,
        document.body,
      )}
    </div>
  );
}

/** A Subtask's Tickets under its row: ID, title (a link), status and priority. */
function InlineTickets({ subtask, className }: { subtask: BacklogItemData; className: string }) {
  const [rows, setRows] = useState<BacklogItemData[] | null>(null);
  useEffect(() => { void getTickets(subtask.id).then(setRows).catch(() => setRows([])); }, [subtask.id]);
  return (
    <div className={`${className} rounded-lg bg-background/60 py-1`}>
      {rows === null ? <p className="px-3 py-1 text-muted">Loading…</p> : rows.length === 0 ? <p className="px-3 py-1 text-muted">No Tickets yet.</p> : (
        <ul className="divide-y divide-border">
          {rows.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1">
              <span className="font-mono text-muted">{t.id}</span>
              <Link href={itemHref(t)} className="min-w-0 flex-1 truncate font-medium hover:text-accent" title={t.title}>{t.title}</Link>
              <span className="text-muted">{label(t.status)}</span>
              <PriorityBadge priority={t.priority} /><GivenPeople given={t.userPriorities} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
