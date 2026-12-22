import { Fragment, useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import EmptyState from "@/components/ui/EmptyState";
import type { BacklogItemData } from "@/types/backlog";
import BacklogItem, { ROW_GRID, type BacklogItemActions } from "./BacklogItem";
import { GroupHeading } from "./GroupPill";
import { groupItems, type TicketGroupBy } from "../ticketFilters";

type BacklogListProps = {
  items: readonly BacklogItemData[];
  /** One section per team (with the team's name above its rows); not grouped when left out. */
  groupBy?: TicketGroupBy;
  total: number;
  actions?: BacklogItemActions;
  /** Something to show in the actions column of each row when the list has no `actions` (read-only rows). */
  rowAction?: (item: BacklogItemData) => ReactNode;
  /** Ids currently playing their exit animation. */
  leavingIds?: ReadonlySet<string>;
  /** Shown when there is no data at all (as opposed to nothing matching the filters). */
  emptyTitle?: string;
  emptyMessage?: string;
  /** Shown at the top of the table, above the column headings (the group tabs). */
  header?: ReactNode;
  /** More rows can be read from the server: the next page is asked for when the end of the list is scrolled into view. */
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  /** Tick boxes on the rows (ids of the ticked ones, and what a tick does). */
  selection?: { ids: ReadonlySet<string>; onToggle: (id: string, on: boolean) => void; all: boolean; some: boolean; onToggleAll: (on: boolean) => void; canSelect: boolean };
};

const COLUMNS = ["Title", "Type", "Priority", "Status", "Sprint", "Owner", "Assigned To", "Expected ETA", "Actions"];

export default function BacklogList({ items, groupBy = "", total, actions, rowAction, leavingIds, emptyTitle = "No items yet", emptyMessage, header, hasMore = false, loadingMore = false, onLoadMore, selection }: BacklogListProps) {
  const groups = useMemo(() => groupItems(items, groupBy), [items, groupBy]);
  const scroller = useRef<HTMLUListElement>(null);
  const end = useRef<HTMLLIElement>(null);
  // The end of the list comes into view (by scrolling, or because the rows do not fill the table): ask for the next page, once, and only if none is already loading.
  // Created again after every page, so a list that still shows its end asks again.
  useEffect(() => {
    const target = end.current;
    if (!hasMore || loadingMore || !onLoadMore || !target) return;
    const watcher = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && onLoadMore(), { root: scroller.current, rootMargin: "0px" });
    watcher.observe(target);
    return () => watcher.disconnect();
  }, [hasMore, loadingMore, onLoadMore, items.length]);

  return (
    <section
      aria-label="Backlog items"
      className="@container overflow-hidden card"
    >
      {header}
      <div
        className={`hidden border-b border-border bg-background/60 px-4 py-2.5 text-[11.5px] font-medium uppercase tracking-wide text-muted ${ROW_GRID}`}
      >
        {COLUMNS.map((c, i) =>
          i === 0 && selection ? (
            // The tick box over the rows' tick boxes: ticks (or clears) every task that can be chosen.
            <label key={i} className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={selection.all}
                ref={(el) => { if (el) el.indeterminate = selection.some && !selection.all; }}
                disabled={!selection.canSelect}
                onChange={(e) => selection.onToggleAll(e.target.checked)}
                aria-label="Select all hidden tasks"
                className="size-4 shrink-0 cursor-pointer accent-[var(--accent)] disabled:cursor-not-allowed"
              />
              {c}
            </label>
          ) : (
            <span key={i} aria-hidden="true" className={c === "Actions" ? "text-right" : undefined}>{c}</span>
          ),
        )}
      </div>

      {items.length === 0 ? (
        total === 0 ? (
          <EmptyState title={emptyTitle} description={emptyMessage} />
        ) : (
          <EmptyState title="No matching items" description="Try changing your search or filters." />
        )
      ) : (
        <ul ref={scroller} className="table-scroll divide-y divide-border" style={{ "--row-h": "2.9rem", "--head-h": "0rem" } as CSSProperties}>
          {groups.map((g) => (
            <Fragment key={g.key || "all"}>
              {g.name && <GroupHeading as="li" name={g.name} count={g.items.length} className="rounded-none px-4 py-2" />}
              {g.items.map((item) => (
                <BacklogItem
                  key={item.id}
                  item={item}
                  actions={actions}
                  rowAction={rowAction?.(item)}
                  index={items.indexOf(item)}
                  leaving={leavingIds?.has(item.id)}
                  select={selection && { checked: selection.ids.has(item.id), onToggle: (on) => selection.onToggle(item.id, on) }}
                />
              ))}
            </Fragment>
          ))}
          {(hasMore || loadingMore) && (
            <li ref={end} className="flex items-center justify-center gap-2 px-4 py-3 text-[11.5px] text-muted" aria-live="polite">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-accent" aria-hidden="true" />
              Loading more…
            </li>
          )}
        </ul>
      )}

      <p className="border-t border-border px-4 py-2.5 text-[11.5px] text-muted" aria-live="polite">
        Showing {items.length} of {total} items
      </p>
    </section>
  );
}
