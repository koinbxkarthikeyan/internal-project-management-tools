"use client";

import { useRef } from "react";
import { useSideTip } from "@/components/ui/SideTip";
import type { TimesheetEntry } from "@/types/timesheet";
import { isWeekend } from "@/features/work/utils";
import { monthGrid, updatesText, weekdayName } from "./utils";

/** The month as a calendar: each day shows how many updates the people in view posted; choosing a day opens it. */
export default function MonthCalendar({ anchor, entries, today, missing, onOpenDay }: { anchor: string; entries: readonly TimesheetEntry[]; today: string; /** Working days (before today) on which somebody in view posted no update: shown in red. */ missing: ReadonlySet<string>; onOpenDay: (day: string) => void }) {
  const weeks = monthGrid(anchor);
  const byDay = new Map<string, number>();
  for (const e of entries) byDay.set(e.date, (byDay.get(e.date) ?? 0) + 1);
  const month = anchor.slice(0, 7);
  return (
    <div className="card overflow-hidden">
      <div className="grid grid-cols-7 border-b border-border bg-background/60 text-center text-xs font-medium uppercase tracking-wide text-muted">
        {weeks[0].map((d) => <div key={d} className="px-1 py-2">{weekdayName(d)}</div>)}
      </div>
      <div role="grid" aria-label="Month" className="grid grid-cols-7">
        {weeks.flat().map((d) => {
          const inMonth = d.startsWith(month);
          return <Day key={d} day={d} n={byDay.get(d) ?? 0} inMonth={inMonth} today={d === today} red={inMonth && d < today && missing.has(d)} onOpen={() => onOpenDay(d)} />;
        })}
      </div>
    </div>
  );
}

/** What is wrong with a day, said in its tooltip ("" for an ordinary day). */
export const dayNote = (day: string, n: number, red: boolean, inMonth = true) => (red ? (n > 0 ? "Some updates missing" : "No update") : isWeekend(day) && inMonth ? "Weekend" : "");
/** The colour behind a day's number: today, a day with an update missing (red), or a weekend (blue). */
export const numberTone = (day: string, today: boolean, red: boolean, inMonth = true) =>
  today ? "bg-accent text-accent-foreground" : red ? "bg-red-500/20 text-red-700 dark:text-red-300" : isWeekend(day) && inMonth ? "bg-sky-400/25 text-sky-800 dark:text-sky-300" : "";

/** One day of the month; the colour of its number says what is wrong with it, and the same is said in a tooltip beside it. */
function Day({ day: d, n, inMonth, today, red, onOpen }: { day: string; n: number; inMonth: boolean; today: boolean; red: boolean; onOpen: () => void }) {
  const note = dayNote(d, n, red, inMonth);
  const tip = useSideTip(note);
  const num = useRef<HTMLSpanElement>(null);
  // The tooltip sits beside the date number (not the middle of the cell), whether the pointer is anywhere on the cell or the cell has the keyboard focus.
  const at = { onMouseEnter: () => num.current && tip.props.onMouseEnter({ currentTarget: num.current }), onFocus: () => num.current && tip.props.onFocus({ currentTarget: num.current }), onMouseLeave: tip.props.onMouseLeave, onBlur: tip.props.onBlur };
  return (
    <>
      <button
        type="button"
        role="gridcell"
        onClick={onOpen}
        {...(note ? at : {})}
        aria-label={`${d}: ${n ? updatesText(n) : "no updates"}${red ? ", update missing" : ""}${isWeekend(d) && inMonth ? ", weekend" : ""}`}
        className={`relative flex min-h-16 flex-col items-start gap-0.5 border-b border-r border-border p-1.5 text-left transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:min-h-20 sm:p-2 [&:nth-child(7n)]:border-r-0 ${inMonth ? "" : "bg-background/40 text-muted/50"} ${isWeekend(d) && inMonth ? "bg-background/30" : ""}`}
      >
        <span ref={num} className={`grid size-6 place-items-center rounded-full text-xs font-medium ${numberTone(d, today, red, inMonth)}`}>{Number(d.slice(8))}</span>
        {n > 0 && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent tabular-nums">{n}<span className="hidden sm:inline"> {n === 1 ? "update" : "updates"}</span></span>}
      </button>
      {note && tip.bubble}
    </>
  );
}
