"use client";

import { useRef } from "react";
import { useSideTip } from "@/components/ui/SideTip";
import { eachDay } from "@/features/work/utils";
import { dayNote, numberTone } from "./MonthCalendar";
import { updatesText, weekdayName } from "./utils";

/** The seven days of the week at a glance: the colour behind each number says a day has no update (red) or is a weekend (blue), and the same is said in a tooltip beside the number. */
export default function WeekStrip({ from, to, today, counts, missing }: { from: string; to: string; today: string; counts: ReadonlyMap<string, number>; /** Working days (before today) on which somebody in view posted no update. */ missing: ReadonlySet<string> }) {
  return (
    <div role="list" aria-label="Days of the week" className="card grid grid-cols-7 overflow-hidden">
      {eachDay(from, to).map((d) => (
        <Chip key={d} day={d} n={counts.get(d) ?? 0} today={d === today} red={d < today && missing.has(d)} />
      ))}
    </div>
  );
}

function Chip({ day, n, today, red }: { day: string; n: number; today: boolean; red: boolean }) {
  const note = dayNote(day, n, red);
  const tip = useSideTip(note);
  const num = useRef<HTMLSpanElement>(null);
  const at = { onMouseEnter: () => num.current && tip.props.onMouseEnter({ currentTarget: num.current }), onMouseLeave: tip.props.onMouseLeave };
  return (
    <div role="listitem" {...(note ? at : {})} aria-label={`${day}: ${n ? updatesText(n) : "no updates"}${note ? `, ${note.toLowerCase()}` : ""}`} className="flex flex-col items-center gap-1 border-r border-border py-2 last:border-r-0">
      <span className="text-[11.5px] font-medium uppercase tracking-wide text-muted">{weekdayName(day).slice(0, 3)}</span>
      <span ref={num} className={`grid size-6 place-items-center rounded-full text-xs font-medium ${numberTone(day, today, red)}`}>{Number(day.slice(8))}</span>
      {n > 0 && <span className="text-[11.5px] font-semibold tabular-nums text-accent">{n}</span>}
      {note && tip.bubble}
    </div>
  );
}
