"use client";

import { QuickAssignees, QuickPriority, QuickStatus } from "@/features/backlog/components/QuickEdit";
import { Fragment, useEffect, useState, type KeyboardEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useToast } from "@/components/ui/Toast";
import PageHeader from "@/components/layout/PageHeader";
import PageSkeleton from "@/components/layout/PageSkeleton";
import { useTabKeys } from "@/hooks/useTabKeys";
import { useMinWidth } from "@/hooks/useMinWidth";
import { TypeLabel } from "@/components/ui/Badge";
import { DisabledTip } from "@/components/ui/DisabledTip";
import EmptyState from "@/components/ui/EmptyState";
import { useQueryState } from "@/hooks/useQueryState";
import { useBacklog } from "@/features/backlog/context/BacklogContext";
import { formatDeadline } from "@/features/backlog/utils";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useMyTasksStore } from "@/stores/myTasksStore";
import type { BacklogItemData } from "@/types/backlog";
import ViewTaskDrawer from "./ViewTaskDrawer";
import MyTaskBoard from "./MyTaskBoard";
import { TaskDetailsBody, useOpenKey } from "./TaskPopover";
import { ChevronRightIcon, ListIcon } from "@/components/ui/icons";
import FilterBar, { FilterPill } from "@/components/ui/FilterBar";
import GroupRow from "@/components/ui/GroupRow";
import { useUsers } from "@/features/users/hooks/useUsers";
import { GROUP_OPTIONS, groupByTeam, type GroupMode } from "@/features/backlog/teamGroups";
import BacklogSearch from "@/features/backlog/components/BacklogSearch";
import { PRIORITIES, STATUS_OPTIONS } from "@/constants/backlog-options";
import { sprintLabel, statusLabel } from "@/constants/backlog-options";

const head = "px-4 py-2.5 text-left";

type Tab = "mine" | "lead" | "unassigned";
const TABS: { id: Tab; label: string }[] = [
  { id: "mine", label: "My Tasks" },
  { id: "lead", label: "My Lead Tasks" },
  { id: "unassigned", label: "Unassigned" },
];

/**
 * My Tasks: tasks where I am one of the Assigned Users. My Lead Tasks: tasks where I am the Lead. Being the Owner is not
 * enough for either. Who "I" am is decided by user id (with the name only as a fallback when the backend sent no id).
 */
export default function MyTaskPage() {
  const { items: shared, activeSprint, leadUpdateItem } = useBacklog();
  const { user } = useAuth();
  const [open, setOpenTask] = useState<BacklogItemData | null>(null);
  const setOpen = setOpenTask;
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const taskParam = useSearchParams().get("task");
  const [tab, setTab] = useQueryState<Tab>("tab", ["mine", "lead", "unassigned"], "mine");
  // The task whose details are open: they unfold in a full-width row under the task (one at a time).
  const [pop, setPop] = useState<BacklogItemData | null>(null);
  useOpenKey(pop ? () => setOpen(pop) : null);
  useEffect(() => {
    if (!pop) return;
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector("dialog[open]") || document.querySelector('[data-details] [aria-expanded="true"]')) return;
      setPop(null);
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [pop]);
  const showDetails = (item: BacklogItemData) => setPop((cur) => (cur?.id === item.id ? null : item));
  const [savedView, setView] = useQueryState<"list" | "board">("view", ["list", "board"], "list");
  // The Board needs room: below 768px the List / Board switch is hidden and the list is always shown (a saved or linked ?view=board shows the list too).
  const roomForBoard = useMinWidth(768);
  const view = roomForBoard ? savedView : "list";

  // The three lists come from `GET /items/mine` (lead, assigned, unassigned). Each task is shown as its newest copy from the shared
  // list, so a saved change shows at once; a task in several lists appears once in each.
  const mineStore = useMyTasksStore();
  const scope = user?.id ?? "";
  const { load: loadMine } = mineStore;
  useEffect(() => {
    if (scope) void loadMine(scope);
  }, [scope, loadMine]);
  // After a quick change the page reloads its own lists (a task may move between My tasks / Lead / Unassigned).
  const refreshMine = () => void loadMine(scope, true);
  const mineReady = mineStore.scope === scope && mineStore.status === "ready";
  const mineFailed = mineStore.scope === scope && mineStore.status === "error";
  const fresh = (list: BacklogItemData[]) => list.map((m) => shared.find((s) => s.id === m.id) ?? m);
  const all = [...mineStore.buckets.lead, ...mineStore.buckets.assigned, ...mineStore.buckets.unassigned];

  // A notification opens its task as `/my-task?task=<code>`: it opens (only if this person can see it) and the code is then taken out of the address.
  const linked = taskParam && mineReady ? (shared.find((t) => t.id === taskParam) ?? all.find((t) => t.id === taskParam) ?? null) : null;
  useEffect(() => {
    if (!taskParam || !mineReady) return;
    router.replace(pathname, { scroll: false });
    if (!linked) toast.show("That task isn't available to you, or it no longer exists.", "info");
    // Only the address and the load decide when this runs; the code is read once and then removed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskParam, mineReady]);
  // The task is picked up once per code (state set while rendering, so it survives the code leaving the address).
  const [pickedUp, setPickedUp] = useState<string | null>(null);
  if (taskParam && mineReady && pickedUp !== taskParam) {
    setPickedUp(taskParam);
    if (linked) setOpen(linked);
  }

  // A task that was copied into the next sprint when its sprint closed is left out (the copy is the live one).
  const carried = new Set([...shared, ...all].flatMap((t) => (t.carriedFrom ? [t.carriedFrom] : [])));
  // Only the running sprint's tasks: none from planned, paused, closed or earlier sprints, and no Backlog tasks. It follows the sprint now running and each task's current sprint.
  const live = (t: BacklogItemData) => !carried.has(t.id) && !!activeSprint && t.sprint === activeSprint.name;
  const lists: Record<Tab, BacklogItemData[]> = {
    mine: fresh(mineStore.buckets.assigned).filter(live),
    lead: fresh(mineStore.buckets.lead).filter(live),
    unassigned: fresh(mineStore.buckets.unassigned).filter(live),
  };
  // Every tab stays visible; one with no tasks is disabled. The tab that is open is the chosen one while it has tasks, otherwise the first
  // tab (in tab order) that has some, so a page never opens on an empty tab while another has tasks. With no tasks anywhere it stays on My Tasks.
  const emptyTab = (id: Tab) => lists[id].length === 0;
  const activeTab: Tab = !emptyTab(tab) ? tab : (TABS.find((t) => !emptyTab(t.id))?.id ?? "mine");
  useTabKeys(TABS.map((t) => ({ id: t.id, disabled: emptyTab(t.id) })), (id) => setTab(id as Tab));
  const tabList = lists[activeTab];
  // Search (task ID or title) and the Status, Priority and Assignee pills narrow the open tab's tasks; the tab counts above stay as they are.
  const [q, setQ] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [fPriority, setFPriority] = useState("");
  const [fAssignee, setFAssignee] = useState("");
  const [fGroup, setFGroup] = useState<GroupMode>("");
  const users = useUsers();
  const namesOf = (t: BacklogItemData) => (t.assignees ?? "").split(",").map((n) => n.trim()).filter(Boolean);
  const assigneeOptions = [...new Set(tabList.flatMap(namesOf))].sort((a, b) => a.localeCompare(b));
  const query = q.trim().toLowerCase();
  const shown = tabList.filter(
    (t) => (!query || t.id.toLowerCase().includes(query) || t.title.toLowerCase().includes(query)) && (view === "board" || !fStatus || t.status === fStatus) && (!fPriority || t.priority === fPriority) && (!fAssignee || namesOf(t).includes(fAssignee)),
  );
  const filterCount = [view === "board" ? "" : fStatus, view === "board" ? "" : fGroup, fPriority, fAssignee].filter(Boolean).length + (query ? 1 : 0);
  // The list can be grouped under each team (a task with people from two teams is under both); the board keeps its status columns.
  const rows: { key: string; item?: BacklogItemData; head?: { team: string; count: number } }[] =
    fGroup && view !== "board"
      ? groupByTeam(shown, fGroup, users).flatMap((g) => [{ key: `g:${g.team}`, head: { team: g.team, count: g.items.length } }, ...g.items.map((item) => ({ key: `${g.team}:${item.id}`, item }))])
      : shown.map((item) => ({ key: item.id, item }));
  const clearFilters = () => (setQ(""), setFStatus(""), setFPriority(""), setFAssignee(""), setFGroup(""));
  // A task assigned to me gets the accent bar on its board card.
  const assignedToMe = (t: BacklogItemData) => !!user && ((t.assigneeIds ?? []).map(String).includes(String(user.id)) || namesOf(t).some((n) => n.toLowerCase() === user.name.toLowerCase()));
  // Every task here is in the running sprint, so a task in my own lists can be moved by me, whether I lead it or am only one of its assigned users (the list's own "read only" flag is not used for these).
  const canMove = (t: BacklogItemData) => {
    if (!user) return false;
    if (activeTab === "mine" || activeTab === "lead") return true;
    // Tasks nobody has taken yet can be dragged too (the server still decides whether the change is accepted, and its message is shown if not).
    if (activeTab === "unassigned") return !t.readOnly;
    if (t.readOnly) return false;
    const lead = t.canLeadEdit ?? (!!t.lead && t.lead.toLowerCase() === user.name.toLowerCase());
    const assigned = (t.assigneeIds ?? []).map(String).includes(String(user.id)) || (t.assignees ?? "").split(",").some((n) => n.trim().toLowerCase() === user.name.toLowerCase());
    return lead || assigned;
  };

  const COPY: Record<Tab, { noun: string; title: string; description: string; caption: string }> = {
    mine: { noun: "assigned to you", title: "No tasks for you yet", description: "Tasks where you are an Assigned User will show up here.", caption: "Tasks assigned to you" },
    lead: { noun: "you lead", title: "No lead tasks yet", description: "Tasks where you are the Lead will show up here.", caption: "Tasks you lead" },
    unassigned: { noun: "not assigned to anyone", title: "No unassigned tasks", description: "Tasks nobody is assigned to will show up here.", caption: "Tasks not assigned to anyone" },
  };
  const copy = COPY[activeTab];

  function handleKeyDown(e: KeyboardEvent<HTMLTableRowElement>, item: BacklogItemData) {
    if (e.target !== e.currentTarget) return; // a key on the arrow inside the row is the arrow's, not the row's
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      showDetails(item);
    }
  }

  if (mineFailed) {
    return (
      <section role="alert" className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-border bg-surface p-8 text-center">
        <h2 className="text-base font-semibold">Couldn&apos;t load your tasks</h2>
        <p className="mt-1 max-w-sm text-sm text-muted">{mineStore.error}</p>
        <button
          type="button"
          onClick={() => void loadMine(scope, true)}
          className="mt-4 rounded-xl btn-brand px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Try again
        </button>
      </section>
    );
  }
  if (!mineReady) return <PageSkeleton />;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="My Task"
        description={`${tabList.length} ${tabList.length === 1 ? "task" : "tasks"} ${copy.noun}. Click one to see its details.`}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
      <div role="tablist" aria-label="Task lists" className="flex w-fit max-w-full flex-nowrap gap-1 overflow-x-auto rounded-xl border border-border bg-surface p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TABS.map((t) => {
          const active = activeTab === t.id;
          const disabled = emptyTab(t.id);
          return (
            <DisabledTip key={t.id} reason={disabled && (t.id === "mine" ? "No task is assigned to you." : t.id === "lead" ? "You don't lead any task yet." : "There are no unassigned tasks.")} className="inline-block">
            <button
              type="button"
              role="tab"
              aria-selected={active}
              disabled={disabled}
              onClick={() => setTab(t.id)}
              className={`flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs transition-colors sm:gap-2 sm:px-4 sm:py-2 sm:text-sm focus-visible:outline-2 focus-visible:outline-accent ${
                active ? "bg-accent-soft font-medium text-accent" : disabled ? "cursor-not-allowed text-muted opacity-50" : "text-muted hover:bg-hover hover:text-foreground"
              }`}
            >
              {t.label}
              <span className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${active ? "bg-accent font-semibold text-accent-foreground" : "bg-hover text-muted"}`}>{lists[t.id].length}</span>
            </button>
            </DisabledTip>
          );
        })}
      </div>
      <div role="group" aria-label="View" className={`${roomForBoard ? "flex" : "hidden"} gap-1 rounded-xl border border-border bg-surface p-1`}>
        {([["list", "List"], ["board", "Board"]] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={view === id}
            onClick={() => setView(id)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent ${view === id ? "bg-accent-soft font-medium text-accent" : "text-muted hover:bg-hover hover:text-foreground"}`}
          >
            {id === "list" ? <ListIcon width={15} height={15} /> : (
              <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="5" height="16" rx="1.2" /><rect x="10" y="4" width="5" height="10" rx="1.2" /><rect x="17" y="4" width="4" height="13" rx="1.2" /></svg>
            )}
            {label}
          </button>
        ))}
      </div>
      </div>
      <FilterBar
        search={<BacklogSearch value={q} onChange={setQ} placeholder="Search task ID or title…" ariaLabel="Search tasks" />}
        activeCount={filterCount}
        onClear={clearFilters}
        count={filterCount > 0 ? { shown: shown.length, total: tabList.length } : undefined}
        label="Search and filter tasks"
      >
        {view !== "board" && <FilterPill label="Status" value={fStatus} onChange={setFStatus} options={STATUS_OPTIONS} />}
        <FilterPill label="Priority" value={fPriority} onChange={setFPriority} options={PRIORITIES.filter((p) => p !== "Not set")} />
        <FilterPill label="Assignee" value={fAssignee} onChange={setFAssignee} options={assigneeOptions} />
        {view !== "board" && <FilterPill label="Group" value={fGroup} onChange={(v) => setFGroup(v as GroupMode)} options={GROUP_OPTIONS} />}
      </FilterBar>
      {shown.length > 0 && view === "board" ? (
        <MyTaskBoard
          items={shown}
          onOpen={(item) => setOpen(item)}
          caption={copy.caption}
          canMove={canMove}
          assignedToMe={assignedToMe}
          onSaved={refreshMine}
          onMove={async (item, status, reason) => {
            const saved = await leadUpdateItem(item.id, { status, comment: reason });
            if (saved) toast.show(`${item.title} moved to ${statusLabel(status)}`);
            return saved;
          }}
        />
      ) : (
      <section className="overflow-hidden rounded-2xl border border-border bg-surface">
        {shown.length === 0 ? (
          <EmptyState title={tabList.length > 0 ? "No tasks match" : copy.title} description={tabList.length > 0 ? "Change or clear the search and filters." : copy.description} />
        ) : (
          <div className="rt-box"><div className="table-scroll" style={{ "--row-h": "3.1rem" } as React.CSSProperties}>
            <table className="rt w-full min-w-[48rem] text-sm">
              <caption className="sr-only">{copy.caption}</caption>
              <thead className="sticky top-0 z-10 bg-surface">
                <tr className="border-b border-border bg-background/60 text-xs font-medium uppercase tracking-wide text-muted">
                  <th scope="col" className={head}>Title</th>
                  <th scope="col" className={head}>Type</th>
                  <th scope="col" className={head}>Priority</th>
                  <th scope="col" className={head}>Status</th>
                  <th scope="col" className={head}>Sprint</th>
                  <th scope="col" className={head}>Assignee</th>
                  <th scope="col" className={head}>Expected ETA</th>
                  <th scope="col" className={head}>Developer ETA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map(({ key, item, head }) => !item ? (
                  <GroupRow key={key} team={head!.team} count={head!.count} colSpan={8} />
                ) : (
                  <Fragment key={key}>
                  <tr
                    data-task={item.id}
                    tabIndex={0}
                    onClick={() => showDetails(item)}
                    onKeyDown={(e) => handleKeyDown(e, item)}
                    aria-expanded={pop?.id === item.id}
                    aria-label={`Details of ${item.title}`}
                    className="cursor-pointer transition-colors duration-150 hover:bg-row-hover focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <td data-primary className="max-w-xs px-4 py-2 font-medium">
                      <span className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => (e.stopPropagation(), showDetails(item))}
                          aria-expanded={pop?.id === item.id}
                          aria-label={`${pop?.id === item.id ? "Hide" : "Show"} details of ${item.title}`}
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border bg-background/70 text-muted transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
                        >
                          <ChevronRightIcon width={12} height={12} className={`transition-transform duration-150 ${pop?.id === item.id ? "-rotate-90" : ""}`} />
                        </button>
                        <span className="truncate">{item.title}</span>
                      </span>
                    </td>
                    <td data-card-only data-label="ID" className="font-mono text-muted">
                      <span>
                        {item.id}
                      </span>
                    </td>
                    <td data-label="Type" className="whitespace-nowrap px-4 py-2 text-muted"><TypeLabel type={item.type} /></td>
                    <td data-label="Priority" className="px-4 py-2">
                      <QuickPriority item={item} onSaved={refreshMine} />
                    </td>
                    <td data-label="Status" className="px-4 py-2">
                      <QuickStatus item={item} onSaved={refreshMine} />
                    </td>
                    <td data-label="Sprint" className="whitespace-nowrap px-4 py-2 text-muted">{sprintLabel(item.sprint)}</td>
                    <td data-label="Assignee" className="px-4 py-2">
                      <QuickAssignees passive item={item} size={20} onSaved={refreshMine} />
                    </td>
                    <td data-label="Expected ETA (Estimated Time of Arrival)" className="whitespace-nowrap px-4 py-2 text-muted">
                      {item.deadline ? <time dateTime={item.deadline}>{formatDeadline(item.deadline)}</time> : "–"}
                    </td>
                    <td data-label="Developer ETA (Estimated Time of Arrival)" className="whitespace-nowrap px-4 py-2 text-muted">
                      {item.leadDeadline ? <time dateTime={item.leadDeadline}>{formatDeadline(item.leadDeadline)}</time> : "–"}
                    </td>
                    <td data-card-only data-label="Lead" className="text-muted">{item.lead || "–"}</td>
                    <td data-card-only data-label="Owner" className="text-muted">{item.owner || "–"}</td>
                  </tr>
                  {pop?.id === item.id && (
                    <tr data-details-row className="bg-background/40">
                      <td colSpan={8} data-details className="px-4 py-3">
                        <div className="flex flex-col gap-3">
                          <div className="flex items-start justify-between gap-3">
                            <p className="font-mono text-xs text-muted">{item.id}</p>
                            <button type="button" onClick={() => setOpen(item)} className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent">
                              Open full details <kbd className="hidden rounded border border-border px-1 font-sans text-[10px] font-normal text-muted sm:inline">Ctrl F</kbd>
                            </button>
                          </div>
                          <TaskDetailsBody item={item} />
                        </div>
                      </td>
                    </tr>
                  )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
</div>
        )}
      </section>
      )}
      {open && <ViewTaskDrawer noExpand key={open.id} item={shared.find((i) => i.id === open.id) ?? open} onClose={() => setOpen(null)} />}
    </div>
  );
}
