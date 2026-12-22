"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import GreetingBanner from "@/components/layout/GreetingBanner";
import StickyTop from "@/components/layout/StickyTop";
import EmptyState from "@/components/ui/EmptyState";
import PersonLabel from "@/components/ui/PersonLabel";
import { PriorityBadge, StatusBadge, priorityTone, statusTone } from "@/components/ui/Badge";
import { PRIORITIES, STATUSES, statusLabel } from "@/constants/backlog-options";
import { useBacklog } from "../context/BacklogContext";
import { formatDeadline } from "../utils";
import BacklogSummary from "./BacklogSummary";
import PageFinder from "@/features/overview/components/PageFinder";
import GettingStarted from "./GettingStarted";

function Breakdown({ title, rows }: { title: string; rows: { label: string; value: number; tone: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  return (
    <section className="anim-fade-up rounded-xl border border-border bg-surface p-4 shadow-sm">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        {total > 0 && <span className="rounded-full bg-hover px-2 py-0.5 text-xs font-medium text-muted">{total} total</span>}
      </div>
      {total === 0 ? (
        <EmptyState compact title="No data yet" description="Add backlog items to see this breakdown." />
      ) : (
        <ul className="mt-2 flex flex-col divide-y divide-border/60">
          {rows.map((r) => (
            <li key={r.label} className="grid grid-cols-[7.5rem_1fr_2.5rem_3rem] items-center gap-3 py-2 text-sm sm:grid-cols-[8.5rem_1fr_2.5rem_3rem]">
              <span className="flex min-w-0 items-center gap-2">
                <span aria-hidden="true" className={`size-2 shrink-0 rounded-full bg-current ${r.tone}`} />
                <span className="truncate">{r.label}</span>
              </span>
              <span className="h-1.5 overflow-hidden rounded-full bg-foreground/[0.08]" aria-hidden="true">
                <span className={`anim-grow-x block h-full rounded-full bg-current opacity-80 ${r.tone}`} style={{ width: `${(r.value / max) * 100}%` }} />
              </span>
              <span className={`text-right font-semibold tabular-nums ${r.value ? "" : "text-muted"}`}>{r.value}</span>
              <span className="text-right text-xs tabular-nums text-muted">{Math.round((r.value / total) * 100)}%</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function OverviewPage({ tabs }: { /** Shown in the page header (a Super Admin / Admin switching between Team and Personal). */ tabs?: ReactNode } = {}) {
  const { items } = useBacklog();
  const upcoming = items
    .filter((i) => i.status !== "Done")
    .toSorted((a, b) => a.deadline.localeCompare(b.deadline))
    .slice(0, 5);

  return (
    <div className="flex flex-col gap-5">
      <StickyTop>
        <GreetingBanner description="Backlog health across all sprints.">{tabs}</GreetingBanner>
        <PageFinder />
      </StickyTop>
      <GettingStarted />
      <BacklogSummary items={items} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Breakdown
          title="By status"
          rows={STATUSES.map((s) => ({ label: statusLabel(s), value: items.filter((i) => i.status === s).length, tone: statusTone(s) }))}
        />
        <Breakdown
          title="By priority"
          rows={PRIORITIES.map((p) => ({ label: p, value: items.filter((i) => i.priority === p).length, tone: priorityTone(p) }))}
        />
      </div>

      <section style={{ "--i": 3 } as CSSProperties} className="anim-fade-up rounded-xl border border-border bg-surface p-4 shadow-sm">
        <div className="flex items-center justify-between pb-2">
          <h2 className="text-sm font-semibold">Upcoming Expected ETAs</h2>
          <Link href="/all-items" className="text-sm text-accent hover:underline">
            View all items
          </Link>
        </div>
        {upcoming.length === 0 && (
          <EmptyState compact title="No upcoming Expected ETAs" description="Items with an Expected ETA will appear here." />
        )}
        <ul className="divide-y divide-border/60">
          {upcoming.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
              <div className="min-w-0 flex-1 basis-56">
                <p className="truncate text-sm font-medium">{i.title}</p>
                <p className="text-xs text-muted"><PersonLabel kind="owner" name={i.owner} size={16} className="gap-1.5" /></p>
              </div>
              <PriorityBadge priority={i.priority} />
              <StatusBadge status={i.status} />
              <time dateTime={i.deadline} className="w-24 text-sm text-muted">
                {formatDeadline(i.deadline)}
              </time>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
