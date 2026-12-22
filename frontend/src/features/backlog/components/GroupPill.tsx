"use client";

import type { CSSProperties } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { FilterPill } from "@/components/ui/FilterBar";
import { GROUP_OPTIONS, type TicketGroupBy } from "../ticketFilters";

/** The "Group" filter: show the list in one section per team (the team it is assigned to, or the team of whoever created it). */
export default function GroupPill({ value, onChange, board = false }: { value: TicketGroupBy; onChange: (by: TicketGroupBy) => void; /** On a board the columns are the statuses already, so grouping by status is left out (and with nothing else to group by, so is the pill). */ board?: boolean }) {
  const { isAdmin, isQa } = useAuth();
  // An ordinary user groups by status only; QA and the admins also group by team.
  const options = GROUP_OPTIONS.filter((o) => o.value && (isAdmin || isQa || o.value === "status") && !(board && o.value === "status"));
  if (options.length === 0) return null;
  // With a single way to group there is nothing to choose from: one click turns it on, the next turns it off.
  if (options.length === 1) {
    const on = value === options[0].value;
    return (
      <button type="button" aria-pressed={on} onClick={() => onChange(on ? "" : (options[0].value as TicketGroupBy))} className={`inline-flex h-9 items-center rounded-lg border px-2.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent ${on ? "border-accent/40 bg-accent-soft text-accent" : "border-border text-muted hover:bg-hover hover:text-foreground"}`}>
        Group{on && <span className="font-semibold">: {options[0].label}</span>}
      </button>
    );
  }
  return <FilterPill label="Group" value={value} onChange={(v) => onChange(v as TicketGroupBy)} options={options.map((o) => ({ value: o.value, label: o.label }))} />;
}

/** Each team keeps one hue, from its name: used only for a quiet tint, a thin edge and a dot, so the heading stays neutral and readable. */
function hueOf(name: string): number {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

export function groupStyle(name: string): CSSProperties {
  const h = hueOf(name.split(" · ")[0]);
  return { background: `hsl(${h} 45% 50% / 0.07)`, boxShadow: `inset 2px 0 0 hsl(${h} 45% 50% / 0.8)` };
}

/** A team's name and how many items it has, above that team's items. */
export function GroupHeading({ name, count, as: Tag = "div", className = "", plain = false }: { name: string; count: number; as?: "div" | "li"; className?: string; plain?: boolean }) {
  return (
    <Tag style={plain ? undefined : groupStyle(name)} className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-foreground ${plain ? "" : "rounded-md px-3 py-1.5"} ${className}`}>
      <span aria-hidden="true" className="size-2 rounded-full" style={{ background: `hsl(${hueOf(name.split(" · ")[0])} 50% 50%)` }} />
      {name} <span className="rounded-full border border-border bg-surface px-1.5 text-[11.5px] font-medium normal-case tabular-nums text-muted">{count}</span>
    </Tag>
  );
}
