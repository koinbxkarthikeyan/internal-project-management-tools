"use client";

import { markKeyOpened } from "../nestedDock";
import { DisabledTip } from "@/components/ui/DisabledTip";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { UploadIcon } from "@/components/ui/icons";
import { useItemDetailStore } from "@/stores/itemDetailStore";
import PageHeader from "@/components/layout/PageHeader";
import DownloadMenu, { type DownloadOption } from "./DownloadMenu";
import type { ExcelGroup } from "../exportSprintExcel";
import { useQueryState } from "@/hooks/useQueryState";
import { useToast } from "@/components/ui/Toast";
import EmptyState from "@/components/ui/EmptyState";
import { ListIcon, PlusIcon, SprintIcon } from "@/components/ui/icons";
import FilterBar, { FilterPill } from "@/components/ui/FilterBar";
import { GROUP_OPTIONS, type GroupMode } from "../teamGroups";
import BacklogSearch from "./BacklogSearch";
import { PRIORITIES, STATUS_OPTIONS } from "@/constants/backlog-options";
import CloseSprintDrawer from "./CloseSprintDrawer";
import CreateSprintDrawer from "./CreateSprintDrawer";
import ConfirmDeleteDrawer from "./ConfirmDeleteDrawer";
import EditSprintDrawer from "./EditSprintDrawer";
import { useBacklog } from "../context/BacklogContext";
import type { BacklogItemData, Sprint } from "@/types/backlog";
import { sprintLabel } from "@/constants/backlog-options";
import { carryOverSource } from "../carryOver";
import EditBacklogDrawer from "./EditBacklogDrawer";
import TaskSearchModal from "./TaskSearchModal";
import { useTabKeys } from "@/hooks/useTabKeys";
import { useHoverTip } from "@/components/ui/HoverTip";
import { formatDeadline, todayISO } from "../utils";
import { useOffFor } from "@/features/work/hooks/useOffDays";
import { eachDay, plannedHours, workingDays } from "@/features/work/utils";
import SprintHeaderTitle from "./SprintHeaderTitle";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useTaskOrderStore } from "@/stores/taskOrderStore";
import { useSprintMoves } from "../hooks/useSprintMoves";
import { applyOrder, dropIds, stepIds } from "../taskOrder";
import SprintItemsTable from "./SprintItemsTable";
import TaskHistoryModal from "@/features/work/components/TaskHistoryModal";

/** What a restricted person still cannot type into the search: the tab keys. */
const TAB_KEYS_ONLY = ["1", "2", "3"];
const SEARCH_RESERVED = ["s", "b", "1", "2", "3"];
const PARKED = "pointer-events-none absolute -left-[99999px] top-0 w-full opacity-0";

export default function SprintPlanPage() {
  const { status, items: allItems, hiddenItems, allPods, updateItem, sprints, deleteSprint, updateSprint, activeSprint, closeSprint, startSprint } = useBacklog();
  const [creatingSprint, setCreatingSprint] = useState(false);
  const [deletingSprint, setDeletingSprint] = useState<Sprint | null>(null);
  const [editingSprint, setEditingSprint] = useState<Sprint | null>(null);
  const [closingSprint, setClosingSprint] = useState<Sprint | null>(null);
  const toast = useToast();
  const starting = useRef(false); // a double click on Start sprint must not send it twice
  const [viewing, setViewing] = useState<BacklogItemData | null>(null);
  const [tab, setTab] = useQueryState<"active" | "unplanned-closed" | "closed" | "plan">("sprints", ["active", "unplanned-closed", "closed", "plan"], "active");
  // The one closed sprint that is expanded, by sprint id (opening another closes it; clicking it again collapses it).
  // `undefined` means nothing has been chosen yet: the most recently closed sprint is open until the person picks.
  const [openClosed, setOpenClosed] = useState<string | null | undefined>(undefined);
  const [editing, setEditing] = useState<BacklogItemData | null>(null);
  // Moving tasks between sections (arrows and drag-and-drop share useSprintMoves).
  const moves = useSprintMoves();
  const dropTip = useHoverTip(150);
  const hideDropTip = dropTip.hide;
  const [dragging, setDragging] = useState<BacklogItemData | null>(null);
  const [over, setOver] = useState<string | null>(null);
  // The order of tasks inside each list is a view setting kept in this browser (see taskOrderStore); it never changes which sprint a task is in.
  const { user, restricted } = useAuth();
  const offFor = useOffFor(user?.id);
  const orders = useTaskOrderStore((st) => st.orders[user?.id ?? ""]) ?? {};
  const setOrder = useTaskOrderStore((st) => st.setOrder);
  // Holding a dragged task over a tab opens it after 500ms; leaving the tab (or any drop or drag end) cancels that.
  const tabTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const disarmTab = () => clearTimeout(tabTimer.current);
  const armTab = (id: "active" | "plan") => {
    clearTimeout(tabTimer.current);
    tabTimer.current = setTimeout(() => setTab(id), 500);
  };
  // S opens Plan New Sprint on this page only (not while typing in a field or while a form is open), and not for people who cannot create (User, disabled Admin).
  useEffect(() => {
    if (restricted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "s" || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.repeat || e.defaultPrevented) return;
      if ((e.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable=''], [contenteditable=true], [role=combobox]")) return;
      if (document.querySelector("dialog[open]")) return;
      e.preventDefault();
      markKeyOpened();
      setCreatingSprint(true);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [restricted]);
  // The dragged row can disappear when the tab changes, and then its own "drag ended" never arrives: any drop or end anywhere clears the drag.
  useEffect(() => {
    const clear = () => (clearTimeout(tabTimer.current), hideDropTip(), setDragging(null), setOver(null));
    document.addEventListener("dragend", clear);
    document.addEventListener("drop", clear);
    return () => {
      document.removeEventListener("dragend", clear);
      document.removeEventListener("drop", clear);
      clearTimeout(tabTimer.current);
    };
  }, [hideDropTip]);
  // Tasks the backend carried from one sprint to the next: the old record stays in its sprint as history and the new one names it (by code), so each side can point to the other.
  const carryNote = (item: BacklogItemData) => {
    // The task's own sprint history (ids, in order; null is Backlog) decides first; the code link below is for tasks the backend sent without history.
    const from = carryOverSource(item, sprints);
    if (from) return `Carried from ${from}`;
    const everyTask = [...allItems, ...hiddenItems];
    const to = everyTask.find((t) => t.carriedFrom === item.id);
    if (to) return `Carried forward to ${sprintLabel(to.sprint)}`;
    if (item.carriedFrom) return `Carried from ${sprintLabel(everyTask.find((t) => t.id === item.carriedFrom)?.sprint ?? "an earlier sprint")}`;
  };
  const saveOrder = (list: string, ids: string[]) => user && setOrder(user.id, list, ids);
  // A sprint's title with its actions (Start, Close, Edit, Delete), the same wherever a sprint is listed.
  // A planned sprint can start on any day: its start date is moved to today first when it differs (the backend then works out the end date), then it is started.
  // Each step reports its own failure; nothing is shown as started unless the server did it.
  const startToday = async (sp: Sprint) => {
    const today = todayISO();
    if (sp.start !== today && (await updateSprint(sp.name, { name: sp.name, start: today })) !== "ok") {
      toast.show(`${sp.name} wasn't started.`, "danger");
      return false;
    }
    return startSprint(sp.name);
  };
  const [downloading, setDownloading] = useState(false);
  // Search and filters for the task lists on Active Sprint and Plan Sprint (a view setting: nothing is saved or changed). A filter narrows every list at once.
  const [q, setQ] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [fPriority, setFPriority] = useState("");
  const [fOwner, setFOwner] = useState("");
  const [fGroup, setFGroup] = useState<GroupMode>("");
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const query = q.trim().toLowerCase();
  const filterCount = [fStatus, fPriority, fOwner, fGroup].filter(Boolean).length + (query ? 1 : 0);
  const clearFilters = () => (setQ(""), setFStatus(""), setFPriority(""), setFOwner(""), setFGroup(""));
  const matches = (t: BacklogItemData) =>
    (!query || [t.id, t.title, t.owner, t.assignees ?? ""].some((v) => v.toLowerCase().includes(query))) &&
    (!fStatus || t.status === fStatus) && (!fPriority || t.priority === fPriority) && (!fOwner || t.owner === fOwner);
  const ownerOptions = [...new Set(allItems.map((t) => t.owner).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const toggleCollapsed = (name: string) => setCollapsed((c) => { const n = new Set(c); if (!n.delete(name)) n.add(name); return n; });
  const downloadSprint = (sp: Sprint, list: BacklogItemData[] = allItems.filter((t) => t.sprint === sp.name)) => downloadGroups([{ sprint: sp, items: list }]);
  const downloadGroups = async (groups: ExcelGroup[]) => {
    setDownloading(true);
    try {
      const { downloadExcel } = await import("../exportSprintExcel");
      const { incomplete } = await downloadExcel({ groups, pods: allPods, load: (id) => useItemDetailStore.getState().get(id) });
      if (incomplete) toast.show(`${incomplete} ${incomplete === 1 ? "task" : "tasks"} couldn't be read in full: the file has what the list shows for ${incomplete === 1 ? "it" : "them"}.`, "warning");
    } catch {
      toast.show("The Excel file couldn't be made. Try again.", "danger");
    } finally {
      setDownloading(false);
    }
  };
  const sprintHeader = (sp: Sprint) => (
    <SprintHeaderTitle
            sprint={sp}
            onEdit={setEditingSprint}
            onDelete={setDeletingSprint}
            onClose={setClosingSprint}
            canStart={!activeSprint}
            onStart={async (s) => {
              if (starting.current) return;
              starting.current = true;
              try {
                if (await startToday(s)) toast.show(`${s.name} started`);
              } finally {
                starting.current = false;
              }
            }}
    />
  );
  const renderSprint = (sp: Sprint, index: number, pick: (i: BacklogItemData) => boolean = () => true) => {
    const sprint = sp.name;
    // The Backlog lists its tasks by the date they were created, oldest first; a place the person gave a task by dragging still wins. Tasks with no date go last.
    const listed = allItems.filter((i) => i.sprint === sprint && pick(i) && matches(i));
    const day = (i: BacklogItemData) => i.createdAt ?? i.created ?? "";
    const dated = sprint === "Unplanned" ? [...listed].sort((x, y) => (day(x) && !day(y) ? -1 : !day(x) && day(y) ? 1 : day(x).localeCompare(day(y)))) : listed;
    const items = applyOrder(dated, orders[sprint]);
    return (
      <section
        key={sprint}
        style={{ "--i": index } as CSSProperties}
        // A section that can take the dragged task is outlined; the one under the pointer is outlined harder. A closed sprint is never one of them.
        onDragOver={(e) => {
          if (dragging && moves.canDrop(dragging, sprint)) {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            if (over !== sprint) dropTip.show("Drop here to move this task into this sprint.", e);
            setOver(sprint);
          }
        }}
        onDragLeave={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node)) return;
          dropTip.hide();
          setOver((o) => (o === sprint ? null : o));
        }}
        onDrop={(e) => {
          e.preventDefault();
          dropTip.hide();
          const task = dragging;
          setDragging(null);
          setOver(null);
          if (task && moves.canDrop(task, sprint)) void moves.move(task, sprint); // moved at once; a move the server refuses is reported and the task stays where it was
        }}
        className={`anim-fade-up overflow-hidden rounded-2xl border bg-surface transition-shadow ${
          dragging && moves.canDrop(dragging, sprint) ? (over === sprint ? "border-accent ring-2 ring-accent" : "border-accent/60 ring-1 ring-accent/40") : "border-border"
        }`}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          {sprintHeader(sp)}
          <div className="flex shrink-0 items-center gap-2">
            {/* This sprint's tasks, in full, as an Excel file. */}
            {(
              <button
                type="button"
                onClick={() => void downloadSprint(sp)}
                disabled={downloading || listed.length === 0}
                aria-label={`Download ${sp.name} as Excel`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-hover disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent"
              >
                <UploadIcon width={14} height={14} className="rotate-180" />
                <span className="hidden sm:inline">{downloading ? "Preparing…" : "Download Excel"}</span>
              </button>
            )}
            <span className="hidden rounded-full bg-hover px-2 py-0.5 text-xs tabular-nums text-muted sm:inline">
              {items.length} {items.length === 1 ? "item" : "items"}
            </span>
            <button
              type="button"
              onClick={() => toggleCollapsed(sprint)}
              aria-expanded={!collapsed.has(sprint)}
              aria-label={`${collapsed.has(sprint) ? "Show" : "Hide"} the tasks in ${sp.name}`}
              className="inline-flex size-8 items-center justify-center rounded-lg border border-border text-muted transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
            >
              <ListIcon width={15} height={15} />
            </button>
          </div>
        </div>
        {/* PODs are hidden here (nothing is removed): tasks are listed straight from the sprint they were created in. */}
        {collapsed.has(sprint) ? null : items.length === 0 ? (
          filterCount > 0 ? (
            <EmptyState compact title="No tasks match" description="Change or clear the search and filters." />
          ) : (
          <EmptyState compact title="No items planned" description={sprint === "Unplanned" ? "Tasks in no sprint are listed here. Drag a task here." : "Drag a task here, or assign items from the Edit backlog panel."} />
          )
        ) : (
          <SprintItemsTable
            items={items}
            onOpen={sp.status === "Closed" ? setViewing : setEditing}
            onView={setViewing}
            onStep={sp.status === "Closed" || filterCount > 0 ? undefined : (task, dir) => saveOrder(sprint, stepIds(items.map((i) => i.id), task.id, dir))}
            onDropRow={sp.status === "Closed" || filterCount > 0 ? undefined : (id, target, after) => saveOrder(sprint, dropIds(items.map((i) => i.id), id, target, after))}
            onDragItem={setDragging}
            draggingId={dragging?.id}
            readOnly={sp.status === "Closed"}
            carryNote={carryNote}
            groupBy={fGroup}
          />
        )}
      </section>
    );
  };

  // Running (and waiting) sprints first, Unplanned next, finished sprints last with the newest closed one on top.
  const running = sprints.filter((s) => s.name !== "Unplanned" && s.status !== "Closed");
  // Unplanned tasks: the open ones sit under the running sprint on Active Sprint, the completed ones have their own tab
  // (the Unplanned sprint record, or a stand-in while the backend sends none).
  // Completed unplanned tasks are listed apart from the ones still open.
  // The running sprint, and the sprints planned to follow it (waiting to start).
  const current = running.filter((s) => s.status === "Active");
  const planned = running.filter((s) => s.status !== "Active");
  const unplannedAll = allItems.filter((i) => i.sprint === "Unplanned");
  const unplannedClosedCount = unplannedAll.filter((i) => i.status === "Completed").length;
  const unplannedSprint: Sprint = sprints.find((s) => s.name === "Unplanned") ?? { id: "unplanned", name: "Unplanned" };
  const closed = sprints
    .filter((s) => s.name !== "Unplanned" && s.status === "Closed")
    .sort((x, y) => (y.closedAt ?? y.end ?? "").localeCompare(x.closedAt ?? x.end ?? "") || (y.start ?? "").localeCompare(x.start ?? ""));
  // A tab that is empty is disabled, so a saved link to it falls back to Active Sprint.
  // The old Closed Sprints and Closed Backlog Tasks tabs are now one: "Close Sprint". A saved link to either opens it.
  // The running sprint's tasks for the Close Sprint tab: still open, and finished.
  const cur = current[0];
  const curItems = cur ? allItems.filter((i) => i.sprint === cur.name) : [];
  const remaining = curItems.filter((i) => i.status !== "Completed");
  const finished = curItems.filter((i) => i.status === "Completed");

  // Close Sprint is available only while there is a running sprint with tasks still open (the work to review before closing). Until the data has loaded
  // it is not available either: missing data is never read as "nothing to close". It is worked out from the current sprint and task data on every render.
  const closeAvailable = status === "ready";
  const requested = tab === "unplanned-closed" ? "closed" : tab;
  const activeTab = requested === "closed" && !closeAvailable ? "active" : requested; // a saved link to a disabled tab opens Active Sprint

  useTabKeys([{ id: "active" }, { id: "plan" }, { id: "closed", disabled: !closeAvailable }], (id) => setTab(id as "active" | "plan" | "closed"));

  const expandedClosedId = openClosed === undefined ? (closed[0]?.id ?? null) : openClosed;

  // What the header's Download offers follows the open tab: Active Sprint (the running sprint and the open Backlog tasks), Plan Sprint (the planned sprints),
  // Close Sprint (the closed sprints). Each list also has "all of them in one table".
  const tasks = (n: number) => `${n} ${n === 1 ? "task" : "tasks"}`;
  const sprintTasks = (sp: Sprint) => allItems.filter((t) => t.sprint === sp.name);
  const groupOf = (list: Sprint[]): ExcelGroup[] => list.map((sp) => ({ sprint: sp, items: sprintTasks(sp) }));
  const one = (sp: Sprint, title = sp.name): DownloadOption => ({ key: sp.id, title, note: `${title !== sp.name ? `${sp.name} · ` : sp.start && sp.end ? `${sp.start} to ${sp.end} · ` : ""}${tasks(sprintTasks(sp).length)}`, disabled: sprintTasks(sp).length === 0, onSelect: () => void downloadSprint(sp) });
  const many = (key: string, title: string, list: Sprint[], extra: ExcelGroup[] = []): DownloadOption => {
    const groups = [...groupOf(list), ...extra];
    const count = groups.reduce((n, g) => n + g.items.length, 0);
    return { key, title, note: `${list.length} ${list.length === 1 ? "sprint" : "sprints"}${extra.length ? " and the Backlog" : ""}, ${tasks(count)}, in one table`, disabled: count === 0, onSelect: () => void downloadGroups(groups) };
  };
  const openBacklog: ExcelGroup[] = unplannedAll.length ? [{ sprint: unplannedSprint, items: unplannedAll.filter((t) => t.status !== "Completed") }] : [];
  const downloadOptions: DownloadOption[] =
    activeTab === "plan"
      ? planned.length
        ? [...(planned.length > 1 ? [many("all-planned", "All planned sprints", planned)] : []), ...planned.map((sp) => one(sp))]
        : [{ key: "none", title: "No planned sprint", note: "Plan a sprint to download it.", disabled: true, onSelect: () => {} }]
      : activeTab === "closed"
        ? closed.length
          ? [one(closed[0], `Latest: ${closed[0].name}`), ...(closed.length > 1 ? [many("all-closed", "All closed sprints", closed)] : [])]
          : [{ key: "none", title: "No closed sprint", note: "Closed sprints can be downloaded here.", disabled: true, onSelect: () => {} }]
        : [
            ...(cur ? [one(cur, "Active sprint")] : [{ key: "none", title: "Active sprint", note: "No sprint is running.", disabled: true, onSelect: () => {} }]),
            { key: "backlog", title: "Backlog", note: openBacklog[0]?.items.length ? `${tasks(openBacklog[0].items.length)} not completed` : "The Backlog has no open tasks.", disabled: !openBacklog[0]?.items.length, onSelect: () => void downloadGroups(openBacklog) },
            ...(cur ? [many("active-backlog", "Active sprint and Backlog", [cur], openBacklog)] : []),
          ];

  return (
    <div className="flex flex-col gap-5">
      {dropTip.bubble}
      <PageHeader
        title="Sprint plan"
        icon={<SprintIcon width={22} height={22} />}
        description={
          activeSprint ? (
            <>
              <span className="sm:hidden">{activeSprint.name} is running.</span>
              <span className="hidden sm:inline">{`${activeSprint.name} is running. It closes on its end date, or earlier when you close it; the next sprint then waits as Planned until you start it.`}</span>
            </>
          ) : (
            "Items planned for each sprint, in one place."
          )
        }
        actions={
          <div className="flex items-center justify-end gap-2">
          <DownloadMenu busy={downloading} options={downloadOptions} />
<button
            type="button"
            onClick={() => setCreatingSprint(true)}
            aria-keyshortcuts="S"
            title="Plan a new sprint (press S)"
            aria-label="Plan New Sprint"
            className="flex items-center gap-2 rounded-xl btn-brand px-3 py-2.5 sm:px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <PlusIcon />
            <span className="hidden sm:inline">Plan New Sprint</span> <kbd className="ml-1 hidden rounded border border-current/30 px-1.5 text-[10px] font-medium opacity-80 lg:inline">S</kbd>
          </button>
          </div>
        }
      />
      <div role="tablist" aria-label="Sprints" className="flex w-full gap-1 rounded-xl border border-border bg-surface p-1 sm:w-fit sm:max-w-full sm:flex-wrap">
        {(
          [
            { id: "active", label: "Active Sprint", count: current.length },
            { id: "plan", label: "Plan Sprint", count: planned.length },
            { id: "closed", label: "Close Sprint", count: closed.length },
          ] as const
        ).map((t) => {
          const disabled = t.id === "closed" && !closeAvailable;
          const on = activeTab === t.id;
          return (
            <DisabledTip key={t.id} reason={disabled && "Loading sprint data…"} className="min-w-0 flex-1 sm:inline-block sm:flex-none">
            <button
              type="button"
              role="tab"
              aria-selected={on}
              disabled={disabled}
              onClick={() => setTab(t.id)}
              // While a task is being dragged, holding it over the Active Sprint or Plan Sprint tab opens that tab (after a short pause), so it can be dropped there.
              onDragEnter={() => dragging && (t.id === "active" || t.id === "plan") && !on && armTab(t.id)}
              onDragOver={(e) => dragging && (t.id === "active" || t.id === "plan") && e.preventDefault()}
              onDragLeave={disarmTab}
              onDrop={disarmTab}
              className={`flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 sm:w-auto sm:gap-2 sm:px-4 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                dragging && (t.id === "active" || t.id === "plan") && !on ? "outline-dashed outline-2 outline-accent/60 " : ""
              }${
                on ? "bg-accent-soft font-medium text-accent" : disabled ? "cursor-not-allowed text-muted opacity-50" : "text-muted hover:bg-hover hover:text-foreground"
              }`}
            >
              <span className="sm:hidden">{t.id === "active" ? "Active" : t.id === "plan" ? "Plan" : "Close"}</span>
              <span className="hidden sm:inline">{t.label}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${on ? "bg-accent font-semibold text-accent-foreground" : "bg-hover text-muted"}`}>{t.count}</span>
            </button>
            </DisabledTip>
          );
        })}
      </div>

      {activeTab !== "closed" && (
        <FilterBar
          search={<BacklogSearch value={q} onChange={setQ} placeholder="Search title, owner or assignee…" ariaLabel="Search tasks in the sprints" />}
          activeCount={filterCount}
          onClear={clearFilters}
          label="Search and filter sprint tasks"
        >
          <FilterPill label="Status" value={fStatus} onChange={setFStatus} options={STATUS_OPTIONS} />
          <FilterPill label="Priority" value={fPriority} onChange={setFPriority} options={PRIORITIES.filter((p) => p !== "Not set")} />
          <FilterPill label="Owner" value={fOwner} onChange={setFOwner} options={ownerOptions} />
          <FilterPill label="Group" value={fGroup} onChange={(v) => setFGroup(v as GroupMode)} options={GROUP_OPTIONS} />
        </FilterBar>
      )}

      {/* The Active Sprint and Plan Sprint tabs stay mounted when the other is open, parked off-screen (not removed, not display:none, and inert only while nothing is being dragged), because a browser
          ends a drag when its source is removed or hidden: a task dragged from one tab can then be dropped in the other. */}
      <div className={activeTab === "plan" ? undefined : PARKED} inert={activeTab !== "plan" && !dragging} aria-hidden={activeTab !== "plan"}>
        <section aria-label="Plan Sprint" className="flex flex-col gap-5">
          <p className="text-sm text-muted">
            Plan the next sprint here while the current one runs. Planning only creates it; it starts when you press Start sprint and the running sprint closes when you press Close sprint, as separate actions. Dates can&apos;t overlap another sprint.
          </p>
          {[
            { key: "active", title: "Active Sprints", list: current, empty: "No sprint is running." },
            { key: "planned", title: "Planned Sprints", list: planned, empty: "No sprint is planned yet. Use Plan New Sprint." },
          ].map((group) => (
            <div key={group.key} className="flex flex-col gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">
                {group.title} <span className="ml-1 tabular-nums">{group.list.length}</span>
              </h2>
              {group.list.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-border px-5 py-3 text-sm text-muted">{group.empty}</p>
              ) : (
                <div className={group.key === "active" || group.key === "planned" ? "grid gap-4" : "grid gap-2"}>
                  {group.list.map((sp, i) => {
                    // Running and planned sprints are full cards here too (their tasks, reordering, and drops from the other tab); finished ones stay a single row.
                    if (group.key === "active" || group.key === "planned") return renderSprint(sp, i);
                    const count = allItems.filter((it) => it.sprint === sp.name).length;
                    return (
                      <div
                        key={sp.id}
                        style={{ "--i": i } as CSSProperties}
                        // A closed sprint never takes a task: a dragged task is accepted over it only so the drop can be answered with a short message (nothing is moved or saved).
                        onDragOver={(e) => dragging && (e.preventDefault(), setOver(sp.name))}
                        onDragLeave={() => setOver((o) => (o === sp.name ? null : o))}
                        onDrop={(e) => {
                          e.preventDefault();
                          const task = dragging;
                          setDragging(null);
                          setOver(null);
                          if (task) void moves.move(task, sp.name);
                        }}
                        className={`anim-fade-up flex items-center justify-between gap-3 rounded-xl border bg-surface px-5 py-3 transition-shadow ${dragging ? (over === sp.name ? "border-danger ring-2 ring-danger/50" : "border-danger/40") : "border-border"}`}
                      >
                        {sprintHeader(sp)}
                        <span className="shrink-0 rounded-full bg-hover px-2 py-0.5 text-xs tabular-nums text-muted">
                          {count} {count === 1 ? "item" : "items"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
          <div className="flex flex-col gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Backlog (not completed)</h2>
            <div className="grid gap-4">{renderSprint(unplannedSprint, current.length + planned.length, (i) => i.status !== "Completed")}</div>
          </div>
        </section>
      </div>
      <div className={activeTab === "active" ? undefined : PARKED} inert={activeTab !== "active" && !dragging} aria-hidden={activeTab !== "active"}>
        <section aria-label="Active sprint" className="flex flex-col gap-4">
          <p className="-mt-1 text-xs text-muted">
            Reorder tasks inside a list by dragging a row by its grip (or Alt + Up / Down on a row); the order is kept in this browser only. Dragging a task onto another sprint or the Backlog moves it straight away.
          </p>
          {running.length === 0 ? (
            sprints.some((s) => s.name !== "Unplanned") ? (
              <p className="rounded-2xl border border-dashed border-border px-5 py-4 text-sm text-muted">No sprint is running right now.</p>
            ) : (
              <EmptyState compact title="No sprint added yet" description="Create a sprint to get started." action={<button type="button" onClick={() => setCreatingSprint(true)} className="btn-brand rounded-xl px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">New sprint</button>} />
            )
          ) : (
            <>
              {current.length > 0 && (
                <div className="flex flex-col gap-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Current Sprint</h2>
                  <div className="grid gap-4">{current.map((sp, i) => renderSprint(sp, i))}</div>
                </div>
              )}
            </>
          )}
          <div className="grid gap-4">{renderSprint(unplannedSprint, running.length, (i) => i.status !== "Completed")}</div>
        </section>
      </div>
      {activeTab === "closed" && (
        <section aria-label="Close Sprint" className="flex flex-col gap-6">
          {/* The sprint to close: its details and a count of its tasks (the task lists are not repeated here). Closing itself is the sprint's Close sprint action. */}
          {/* The running sprint is shown here only once at least one of its tasks is completed. */}
          {cur && finished.length > 0 && (
          <div className="flex flex-col gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Current Sprint</h2>
            {(
              <section className="anim-fade-up overflow-hidden rounded-2xl border border-border bg-surface">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3">
                  {sprintHeader(cur)}
                  <span className="rounded-full bg-hover px-2 py-0.5 text-xs tabular-nums text-muted">
                    {remaining.length} to finish · {finished.length} done
                  </span>
                </div>
                {cur.goal && <p className="border-b border-border px-5 py-2 text-sm text-muted">Goal: {cur.goal}</p>}
                {cur.start && cur.end && (
                  <dl className="grid grid-cols-2 gap-3 border-b border-border px-5 py-3 text-sm sm:grid-cols-3">
                    <div>
                      <dt className="text-xs text-muted">Planned duration</dt>
                      <dd>{eachDay(cur.start, cur.end).length} days · {workingDays(cur.start, cur.end, offFor(cur.id))} working days · {plannedHours(cur.start, cur.end, offFor(cur.id))}h</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Running so far</dt>
                      <dd>{cur.start > todayISO() ? "Not started yet" : `${eachDay(cur.start, todayISO() < cur.end ? todayISO() : cur.end).length} days (until today)`}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted">Final duration</dt>
                      <dd className="text-muted">Set when the sprint is closed</dd>
                    </div>
                  </dl>
                )}
                <div className="flex flex-col gap-1 border-b border-border px-5 pb-1 pt-3">
                  <h3 className="text-sm font-semibold">Done tasks <span className="font-normal text-muted">({finished.length})</span></h3>
                </div>
                <SprintItemsTable items={finished} onOpen={setViewing} onView={setViewing} readOnly carryNote={carryNote} />
                <p className="px-5 py-3 text-sm text-muted">
                  Closing ends this sprint today. Its finished tasks and logged hours stay in it as history. {remaining.length} unfinished {remaining.length === 1 ? "task is" : "tasks are"} handed on by the server when you close it; none is marked Done.
                </p>
              </section>
            )}
          </div>
          )}

          {unplannedClosedCount > 0 && (
            <div className="flex flex-col gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Done Backlog Tasks</h2>
              <div className="grid gap-4">{renderSprint(unplannedSprint, 0, (i) => i.status === "Completed")}</div>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Closed Sprints</h2>
        {/* Closed sprints: one compact row each (name, dates, task count); a row opens its tasks, view only. Only one is open at a time. */}
        <section aria-label="Closed sprints">
          {closed.length === 0 ? (
            <p className="px-1 text-xs text-muted">No closed sprints yet</p>
          ) : (
            <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
              {closed.map((sp) => {
                // The tasks that are in this sprint, and (read-only) the ones the backend says were in it before they moved on: the same task, same ID and code.
                const items = [...allItems.filter((i) => i.sprint === sp.name), ...allItems.filter((i) => i.sprint !== sp.name && i.historySprintIds?.includes(sp.id))];
                const open = expandedClosedId === sp.id;
                const toggle = () => setOpenClosed(open ? null : sp.id);
                return (
                  <li key={sp.id}>
                    <button
                      type="button"
                      onClick={toggle}
                      aria-expanded={open}
                      className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent ${open ? "bg-hover" : ""}`}
                    >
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
                        className={`shrink-0 text-muted transition-transform duration-[220ms] ease-in-out ${open ? "rotate-90" : ""}`}
                      >
                        <path d="m8 5 5 5-5 5" />
                      </svg>
                      <span className="font-medium">{sp.name}</span>
                      <span className="ml-auto flex items-center gap-3 text-xs text-muted">
                        {sp.start && sp.end && (
                          <span>
                            {formatDeadline(sp.start)} – {formatDeadline(sp.end)}
                          </span>
                        )}
                        <span className="tabular-nums">
                          {items.length} {items.length === 1 ? "task" : "tasks"}
                        </span>
                      </span>
                    </button>
                    {open && (
                      <div className="anim-expand border-t border-border">
                        <div className="flex justify-end px-4 pt-2">
                          <button
                            type="button"
                            onClick={() => void downloadSprint(sp, items)}
                            disabled={downloading || items.length === 0}
                            aria-label={`Download ${sp.name} as Excel`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-hover disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-accent"
                          >
                            <UploadIcon width={14} height={14} className="rotate-180" />
                            {downloading ? "Preparing…" : "Download Excel"}
                          </button>
                        </div>
                        {items.length === 0 ? (
                          <p className="px-4 py-2 text-xs text-muted">No tasks in this sprint.</p>
                        ) : (
                          <SprintItemsTable items={items} onOpen={setViewing} onView={setViewing} readOnly carryNote={(t) => (t.sprint !== sp.name ? `Carried forward · now in ${sprintLabel(t.sprint)}` : carryNote(t))} />
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
          </div>
        </section>
      )}
      {creatingSprint && <CreateSprintDrawer onClose={() => setCreatingSprint(false)} />}
      {closingSprint && (
        <CloseSprintDrawer
          key={closingSprint.id}
          sprint={closingSprint}
          onClose={() => setClosingSprint(null)}
          planned={planned}
          onConfirm={async (startNext) => {
            if (!(await closeSprint(closingSprint.name))) return false;
            toast.show(`${closingSprint.name} closed. Unfinished tasks moved on.`);
            if (!startNext) return;
            // The close has happened; the next sprint then becomes Active with its own dates, tasks and data untouched.
            if (await startSprint(startNext.name)) toast.show(`${startNext.name} started`);
            else toast.show(`${startNext.name} wasn't started. Start it from Plan Sprint.`, "danger");
          }}
        />
      )}
      {deletingSprint && (
        <ConfirmDeleteDrawer
          key={deletingSprint.id}
          title="Delete sprint"
          name={deletingSprint.name}
          consequence="Its tasks move to Backlog, and the hours logged against it are removed."
          onClose={() => setDeletingSprint(null)}
          onConfirm={async () => {
            const target = deletingSprint;
            const moved = await deleteSprint(target.name);
            if (moved === null) return false;
            toast.show(
              moved > 0
                ? `${target.name} deleted; ${moved} ${moved === 1 ? "item" : "items"} moved to the Backlog`
                : `${target.name} deleted`,
              "danger",
            );
          }}
        />
      )}
      {editingSprint && (
        <EditSprintDrawer key={editingSprint.name} sprint={editingSprint} onClose={() => setEditingSprint(null)} />
      )}
      {viewing && <TaskHistoryModal key={viewing.id} item={viewing} allTasks={[...allItems, ...hiddenItems]} allSprints={sprints} onClose={() => setViewing(null)} />}
      {/* Typing anywhere on this page searches every task; S and B keep their own shortcuts (Plan New Sprint, Create backlog), "/" searches whatever you type. */}
      <TaskSearchModal
        tasks={[...allItems, ...hiddenItems]}
        reserved={restricted ? TAB_KEYS_ONLY : SEARCH_RESERVED}
        onPick={(task) => (task.hidden || sprints.some((x) => x.name === task.sprint && x.status === "Closed") ? setViewing(task) : setEditing(task))}
      />
      {editing && (
        <EditBacklogDrawer
          key={editing.id}
          item={editing}
          onClose={() => setEditing(null)}
          onSave={async (saved) => {
            if (!(await updateItem(saved.id, saved))) return false;
            toast.show(`${saved.title} updated`);
          }}
        />
      )}
    </div>
  );
}
