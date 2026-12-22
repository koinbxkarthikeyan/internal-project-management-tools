"use client";

import TabSwap from "@/components/ui/TabSwap";
import { useEffect, useMemo, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import {
  PRIORITIES,
  sprintLabel,
} from "@/constants/backlog-options";
import { useBacklog } from "../context/BacklogContext";
import { peopleOf } from "../utils";
import type { BacklogItemData } from "@/types/backlog";
import type { BacklogItemActions } from "./BacklogItem";
import BacklogFilters, { EMPTY_FILTERS, type FilterState } from "./BacklogFilters";
import BacklogHeader from "./BacklogHeader";
import BacklogList from "./BacklogList";
import { useGroupBy } from "../useGroupBy";
import StatusCards from "./StatusCards";
import BacklogViewTabs, { type BacklogView } from "./BacklogViewTabs";
import { useAuth } from "@/features/auth/hooks/useAuth";
import * as backlogService from "@/services/backlogService";
import ConfirmDeleteDrawer from "./ConfirmDeleteDrawer";
import RemoveHiddenDialog from "./RemoveHiddenDialog";
import EditBacklogDrawer from "./EditBacklogDrawer";

const STATIC_FILTER_OPTIONS = {
  priority: PRIORITIES,
};

export default function BacklogPage() {
  const { owners, sprints, sprintNames, items, hiddenItems, itemsPaging, updateItem, deleteItem, hideItem, restoreItem, refreshItems } = useBacklog();
  const { isAdmin } = useAuth();
  // Hidden list: the tasks ticked to be removed (ids), and whether the dialog is asking about just those.
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [removingSelected, setRemovingSelected] = useState(false);
  const [unhiding, setUnhiding] = useState(false);
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [editing, setEditing] = useState<BacklogItemData | null>(null);
  const [deleting, setDeleting] = useState<BacklogItemData | null>(null);
  const [selectedView, setView] = useState<BacklogView>("visible");
  const [groupBy, setGroupBy] = useGroupBy("backlog");

  const toast = useToast();
  const [leaving, setLeaving] = useState<ReadonlySet<string>>(new Set());

  // Play the row exit animation first, then apply the change.
  function exitThen(id: string, apply: () => Promise<void>) {
    setLeaving((prev) => new Set(prev).add(id));
    setTimeout(async () => {
      await apply();
      setLeaving((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, 220);
  }

  const actions: BacklogItemActions = {
    onEdit: setEditing,
    onToggleHidden: (item) =>
      exitThen(item.id, async () => {
        if (item.hidden) {
          if (await restoreItem(item.id)) toast.show(`${item.title} restored to Backlog items`);
        } else if (await hideItem(item.id)) {
          toast.show(`${item.title} hidden`, "info");
        }
      }),
    onDelete: setDeleting,
  };

  // Until every task is loaded the counts are the server's totals, not the number of rows read so far.
  const counts = { visible: itemsPaging.totalShown, hidden: itemsPaging.totalHidden };
  // Fall back to the main list when the Hidden list becomes empty (e.g. last item restored).
  const view: BacklogView = counts.hidden === 0 ? "visible" : selectedView;
  // A task carried into the next sprint is listed once, as its newest copy: the older copies it was carried from (left in the closed sprints) are not shown again.
  const current = useMemo(() => {
    const older = new Set([...items, ...hiddenItems].flatMap((t) => (t.carriedFrom ? [t.carriedFrom] : [])));
    return items.filter((t) => !older.has(t.id));
  }, [items, hiddenItems]);
  const inView = view === "hidden" ? hiddenItems : current;

  const { complete, loadAll } = itemsPaging;
  // The status cards, and any search or filter, have to look at every task, so the rest is read in the background right after the first rows are shown.
  useEffect(() => {
    if (!complete) loadAll();
  }, [complete, loadAll]);

  const assignees = useMemo(() => [...new Set([...items, ...hiddenItems].flatMap(peopleOf))].sort((a, b) => a.localeCompare(b)), [items, hiddenItems]);
  const matching = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    return inView.filter(
      (i) =>
        (!q || i.title.toLowerCase().includes(q) || i.owner.toLowerCase().includes(q) || peopleOf(i).some((n) => n.toLowerCase().includes(q))) &&
        (!filters.assignee || peopleOf(i).includes(filters.assignee)) &&
        (!filters.priority || i.priority === filters.priority) &&
        (!filters.owner || i.owner === filters.owner) &&
        (!filters.sprint || i.sprint === filters.sprint) &&
        (!filters.deadlineFrom || (!!i.deadline && i.deadline >= filters.deadlineFrom)) &&
        (!filters.deadlineTo || (!!i.deadline && i.deadline <= filters.deadlineTo)),
    );
  }, [inView, filters]);
  // The table is that, narrowed to the chosen status. The status cards count the tasks that match every other filter, so a card always says how many rows its status would show.
  const visible = useMemo(() => (filters.status ? matching.filter((i) => i.status === filters.status) : matching), [matching, filters.status]);
  // Only tasks that are still hidden count as ticked. A task in a closed sprint can't be removed, so it has no tick box and "Select all" leaves it out.
  const removable = useMemo(() => visible.filter((i) => !sprints.some((s) => s.name === i.sprint && s.status === "Closed")), [visible, sprints]);
  const selectedIds = useMemo(() => hiddenItems.filter((i) => ticked.has(i.id)).map((i) => i.id), [hiddenItems, ticked]);
  const allTicked = removable.length > 0 && removable.every((i) => ticked.has(i.id));
  const toggleTick = (id: string, on: boolean) => setTicked((t) => { const next = new Set(t); if (on) next.add(id); else next.delete(id); return next; });
  const toggleAll = (on: boolean) => setTicked((t) => { const next = new Set(t); removable.forEach((i) => (on ? next.add(i.id) : next.delete(i.id))); return next; });
  // Puts the ticked tasks back in Backlog items (nothing is deleted).
  async function unhideSelected() {
    if (unhiding) return;
    setUnhiding(true);
    let done = 0;
    for (const id of selectedIds) if (await restoreItem(id)) done++;
    setUnhiding(false);
    setTicked(new Set());
    if (done) toast.show(`${done} ${done === 1 ? "task" : "tasks"} restored to Backlog items`);
  }
  const otherFilters = Object.entries(filters).some(([key, value]) => key !== "status" && !!value);

  return (
    <div className="flex flex-col gap-5">
      <BacklogHeader />
      <StatusCards items={matching} selected={filters.status} onSelect={(status) => setFilters({ ...filters, status })} partial={!itemsPaging.complete} partialTotal={otherFilters ? undefined : itemsPaging.totalShown} />
      <BacklogFilters filters={filters} onChange={setFilters} groupBy={groupBy} onGroupBy={setGroupBy} options={{ ...STATIC_FILTER_OPTIONS, owner: owners, assignee: assignees, sprint: sprintNames.map((n) => ({ value: n, label: sprintLabel(n) })) }} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <BacklogViewTabs view={view} onChange={setView} counts={counts} />
        {isAdmin && view === "hidden" && selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label="Hidden tasks">
            {(
              <>
                <span className="px-1 text-sm text-muted" aria-live="polite">{selectedIds.length} selected</span>
                <button type="button" onClick={() => setTicked(new Set())} className="btn btn-text btn-sm">Clear</button>
                <button type="button" onClick={() => void unhideSelected()} disabled={unhiding} className="btn btn-secondary btn-sm">
                  {unhiding ? "Unhiding…" : "Unhide selected"}
                </button>
                <button type="button" onClick={() => setRemovingSelected(true)} className="h-8 rounded-lg border border-red-500/40 px-3 text-xs font-semibold text-red-700 transition-colors hover:bg-red-500/10 focus-visible:outline-2 focus-visible:outline-red-600 dark:text-red-300">
                  Delete selected
                </button>
              </>
            )}
          </div>
        )}
      </div>
      <TabSwap id={view}>
      <BacklogList
        items={visible}
        groupBy={groupBy}
        total={view === "hidden" ? counts.hidden : counts.visible}
        hasMore={itemsPaging.hasMore(view === "hidden")}
        loadingMore={itemsPaging.loadingMore}
        onLoadMore={() => itemsPaging.loadMore(view === "hidden")}
        actions={actions}
        leavingIds={leaving}
        selection={isAdmin && view === "hidden" ? { ids: ticked, onToggle: toggleTick, all: allTicked, some: removable.some((i) => ticked.has(i.id)), onToggleAll: toggleAll, canSelect: removable.length > 0 } : undefined}
        emptyTitle={view === "hidden" ? "No hidden items" : "No backlog items yet"}
        emptyMessage={
          view === "hidden"
            ? "Use the row menu to hide an item and it will show up here."
            : "Use Create backlog to add your first item."
        }
      />
      </TabSwap>
      {deleting && (
        <ConfirmDeleteDrawer
          key={deleting.id}
          title="Delete backlog item"
          name={deleting.title}
          consequence={deleting.ticketStats && deleting.ticketStats.total > 0 ? `Its ${deleting.ticketStats.total} child ${deleting.ticketStats.total === 1 ? "Subtask" : "Subtasks"}, with their comments and images, will be deleted with it.` : undefined}
          onClose={() => setDeleting(null)}
          onConfirm={() => {
            const target = deleting;
            // Play the row's exit animation, then delete it.
            exitThen(target.id, async () => {
              if (await deleteItem(target.id)) toast.show(`${target.title} deleted`, "delete");
            });
          }}
        />
      )}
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
      {removingSelected && (
        <RemoveHiddenDialog
          selected={selectedIds.length}
          onClose={() => setRemovingSelected(false)}
          onConfirm={async () => {
            const r = await backlogService.removeSelectedHiddenItems(selectedIds);
            refreshItems();
            setTicked(new Set());
            toast.show(`Deleted ${r.tasks} hidden ${r.tasks === 1 ? "task" : "tasks"} and ${r.tickets} ${r.tickets === 1 ? "Subtask" : "Subtasks"}${r.skipped ? `; ${r.skipped} in a closed sprint ${r.skipped === 1 ? "was" : "were"} kept` : ""}`);
          }}
        />
      )}
    </div>
  );
}
