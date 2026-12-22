"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import GreetingBanner from "@/components/layout/GreetingBanner";
import { useAuth } from "@/features/auth/hooks/useAuth";
import PageFinder from "@/features/overview/components/PageFinder";
import EmptyState from "@/components/ui/EmptyState";
import PersonLabel from "@/components/ui/PersonLabel";
import { PriorityBadge, StatusBadge } from "@/components/ui/Badge";
import { PRIORITIES, STATUSES, statusLabel } from "@/constants/backlog-options";
import { PRIORITY_COLOR, STATUS_COLOR } from "@/features/overview/components/OverviewPanels";
import { useBacklog } from "../context/BacklogContext";
import { formatDeadline } from "../utils";
import BacklogSummary from "./BacklogSummary";

function Breakdown({ title, rows }: { title: string; rows: { label: string; value: number; color: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((n, r) => n + r.value, 0);
  return (
    <section className="anim-fade-up flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        <span className="rounded-full bg-hover px-2 py-0.5 text-xs tabular-nums text-muted">{total} total</span>
      </div>
      {total === 0 ? (
        <EmptyState compact title="No data yet" description="Add backlog items to see this breakdown." />
      ) : (
        <ul className="divide-y divide-border/60">
          {rows.map((r) => (
            <li key={r.label} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_2rem_2.75rem] items-center gap-3 py-2 text-sm">
              <span className="flex min-w-0 items-center gap-2">
                <span className="size-2 shrink-0 rounded-full" style={{ background: r.color }} aria-hidden="true" />
                <span className="truncate">{r.label}</span>
              </span>
              <span className="h-1.5 overflow-hidden rounded-full bg-foreground/[0.08]" aria-hidden="true">
                <span className="anim-grow-x block h-full rounded-full opacity-80" style={{ width: `${(r.value / max) * 100}%`, background: r.color }} />
              </span>
              <span className={`text-right font-semibold tabular-nums ${r.value === 0 ? "text-muted" : ""}`}>{r.value}</span>
              <span className="text-right text-xs tabular-nums text-muted">{Math.round((r.value / total) * 100)}%</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function OverviewPage({ tabs }: { /** Shown in the page header (a Super Admin / Admin switching between Team and Personal). */ tabs?: ReactNode } = {}) {
  const { user } = useAuth();
  const { items } = useBacklog();
  const upcoming = items
    .filter((i) => i.status !== "Completed")
    .toSorted((a, b) => a.deadline.localeCompare(b.deadline))
    .slice(0, 5);

  return (
    <div className="flex flex-col gap-6">
      <PageFinder before={<GreetingBanner name={user?.name ?? ""} description="A snapshot of backlog health across all sprints." actions={tabs} />} />
      <BacklogSummary items={items} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Breakdown
          title="By status"
          rows={STATUSES.map((s) => ({ label: statusLabel(s), value: items.filter((i) => i.status === s).length, color: STATUS_COLOR[s] }))}
        />
        <Breakdown
          title="By priority"
          rows={PRIORITIES.map((p) => ({ label: p, value: items.filter((i) => i.priority === p).length, color: PRIORITY_COLOR[p] }))}
        />
      </div>

      <section style={{ "--i": 3 } as CSSProperties} className="anim-fade-up overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
        <div className="flex items-center justify-between border-b border-border px-5 py-3">
          <h2 className="text-sm font-semibold">Upcoming Expected ETAs</h2>
          <Link href="/all-items" className="text-sm text-accent hover:underline">
            View backlog items
          </Link>
        </div>
        {upcoming.length === 0 && (
          <EmptyState compact title="No upcoming Expected ETAs" description="Items with an Expected ETA will appear here." />
        )}
        <ul className="divide-y divide-border/60">
          {upcoming.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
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
