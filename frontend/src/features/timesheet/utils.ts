import type { TimesheetEntry, TimesheetMember } from "@/types/timesheet";
import { addDays, eachDay, isWeekend } from "@/features/work/utils";

export type TimesheetView = "day" | "week" | "month";

const parts = (iso: string) => ({ y: Number(iso.slice(0, 4)), m: Number(iso.slice(5, 7)), d: Number(iso.slice(8, 10)) });
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
/** 1 = Monday … 7 = Sunday. */
const weekday = (day: string) => ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
const lastOfMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export const weekStart = (day: string) => addDays(day, 1 - weekday(day));

/** The first and last day a view shows around a day: that day; its Monday–Sunday week; its calendar month. */
export function rangeFor(view: TimesheetView, anchor: string): { from: string; to: string } {
  if (view === "day") return { from: anchor, to: anchor };
  if (view === "week") return { from: weekStart(anchor), to: addDays(weekStart(anchor), 6) };
  const { y, m } = parts(anchor);
  return { from: iso(y, m, 1), to: iso(y, m, lastOfMonth(y, m)) };
}

/** The anchor one day, week or month earlier (-1) or later (1). A month keeps the day number where it can (31 Jan → 28 Feb). */
/** The same day of another month and year (the day is cut back to that month's last day). */
export function withMonthYear(anchor: string, y: number, m: number): string {
  return iso(y, m, Math.min(parts(anchor).d, lastOfMonth(y, m)));
}
export const monthYear = (anchor: string) => ({ year: parts(anchor).y, month: parts(anchor).m });
export const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function shiftAnchor(view: TimesheetView, anchor: string, dir: -1 | 1): string {
  if (view === "day") return addDays(anchor, dir);
  if (view === "week") return addDays(anchor, 7 * dir);
  const { y, m, d } = parts(anchor);
  const total = y * 12 + (m - 1) + dir;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return iso(ny, nm, Math.min(d, lastOfMonth(ny, nm)));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const weekdayName = (day: string) => DAYS[weekday(day) - 1];
export const shortDate = (day: string) => `${parts(day).d} ${MONTHS[parts(day).m - 1]}`;
export const longDate = (day: string) => `${weekdayName(day)}, ${parts(day).d} ${MONTHS[parts(day).m - 1]} ${parts(day).y}`;

export function rangeLabel(view: TimesheetView, anchor: string): string {
  if (view === "day") return longDate(anchor);
  if (view === "month") return `${LONG_MONTHS[parts(anchor).m - 1]} ${parts(anchor).y}`;
  const { from, to } = rangeFor("week", anchor);
  return `${shortDate(from)} – ${shortDate(to)} ${parts(to).y}`;
}

/** "1 update", "3 updates". */
export const updatesText = (n: number) => `${n} ${n === 1 ? "update" : "updates"}`;

export type PersonRow = { id: string; name: string; entries: TimesheetEntry[]; days: number; completed: number; byDate: Map<string, TimesheetEntry[]> };

/** One row per person (the members first, even those with nothing posted; then anyone in the updates who is not listed), each with their updates, the days they posted and the updates that are Completed. */
export function groupByPerson(list: readonly TimesheetEntry[], members: readonly TimesheetMember[]): PersonRow[] {
  const blank = (id: string, name: string): PersonRow => ({ id, name, entries: [], days: 0, completed: 0, byDate: new Map() });
  const rows = new Map<string, PersonRow>(members.map((m) => [m.id, blank(m.id, m.name)]));
  for (const e of list) {
    const row = rows.get(e.userId) ?? blank(e.userId, e.person);
    row.entries.push(e);
    row.byDate.set(e.date, [...(row.byDate.get(e.date) ?? []), e]);
    rows.set(e.userId, row);
  }
  return [...rows.values()].map((r) => ({ ...r, days: r.byDate.size, completed: r.entries.filter((e) => e.status === "Completed").length })).sort((a, b) => a.name.localeCompare(b.name));
}

/** The working days (Monday to Friday) in a range that have already started: nothing can be pending for a day that has not come. */
export const workdaysUpTo = (from: string, to: string, today: string) => eachDay(from, to < today ? to : today).filter((d) => d <= today && !isWeekend(d));

/** Person-days with no update: for every member, each working day so far in the range on which they posted nothing. */
export function pendingUpdates(list: readonly TimesheetEntry[], members: readonly TimesheetMember[], from: string, to: string, today: string): { member: TimesheetMember; days: string[] }[] {
  const posted = new Set(list.map((e) => `${e.userId}|${e.date}`));
  const days = workdaysUpTo(from, to, today);
  return members.map((member) => ({ member, days: days.filter((d) => !posted.has(`${member.id}|${d}`)) })).filter((p) => p.days.length > 0);
}

/** The weeks (Monday-first rows of seven days) of the month around `anchor`, days outside the month included so every row is full. */
export function monthGrid(anchor: string): string[][] {
  const { from, to } = rangeFor("month", anchor);
  const start = weekStart(from);
  const end = addDays(weekStart(to), 6);
  const days = eachDay(start, end);
  return Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7));
}

export const STATUS_TONE: Record<TimesheetEntry["status"], string> = {
  "In progress": "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  Completed: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  Blocked: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
  "On hold": "bg-amber-500/15 text-amber-700 dark:text-amber-300",
};
