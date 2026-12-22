import { db, nextId, type Db, type DbDayPause, type DbDayWork, type DbItem, type DbTimeSession } from "../lib/localApi/db";
import { nowISO, userRef } from "../lib/localApi/core";
import { todayISO } from "../lib/today";

/** The statuses a task is being timed in: In progress, Ready for QA and Testing (the timer runs on through the hand-over to QA and ends at Done). */
const TRACKED = new Set(["IN_PROGRESS", "READY_FOR_QA", "TESTING"]);
const isTracked = (status: string) => TRACKED.has(status);

/**
 * Automatic time tracking. The one rule: a task, Subtask or Ticket is being timed exactly while its status is In progress, Ready for QA or Testing.
 *  - It goes In progress, Ready for QA or Testing: the person who moved it starts a session (one open session per item and person, never two).
 *  - It leaves those (Blocked, On hold, To Do or Done): every open session on it is closed at that moment (Done ends the timing).
 *  - It goes back In progress (from Blocked, On hold or even Done): a new session opens; the closed ones are kept as they were.
 * `syncTimer` states that rule and is safe to call again and again (a repeated or simultaneous update finds the work already done and changes nothing), so every place that sets a
 * status just calls it afterwards. Time is only ever added up from the stored server timestamps; each item has its own time, and a parent's time never includes its children's.
 */
export function syncTimer(item: Pick<DbItem, "id" | "status">, byUserId: number): void {
  const d = db();
  const at = nowISO();
  if (isTracked(item.status)) {
    const mine = d.timeSessions.filter((s) => s.itemId === item.id && s.userId === byUserId);
    if (mine.some((s) => !s.endedAt)) return;
    // Paused by hand: a repeated update changes nothing (a later move out of In progress and back starts it afresh).
    if (latestOf(mine)?.endReason === "MANUAL") return;
    // Task timers follow the status alone, at any hour: In progress means it is being worked on.
    d.timeSessions.push({ id: nextId("timeSession"), itemId: item.id, userId: byUserId, startedAt: at });
    return;
  }
  for (const s of d.timeSessions.filter((x) => x.itemId === item.id)) {
    if (!s.endedAt) {
      s.endedAt = at;
      s.endStatus = item.status;
    }
    if (s.endReason !== "STATUS") s.endReason = "STATUS";
  }
}

/** The latest session of a list (by end, then id): where that person's timer on an item stands. */
const latestOf = (list: DbTimeSession[]) => [...list].sort((a, b) => (a.endedAt ?? "9").localeCompare(b.endedAt ?? "9") || a.id - b.id).pop();

const ms = (iso: string | null | undefined, fallback: number) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(t) ? fallback : t;
};
/**
 * The working time inside a session (an open one lasts until now). A task timer starts and stops with its status at any hour, but only the person's working time is counted in it:
 * office hours, less the break and any pause they took, on weekdays, from when tracking began (see `dayParts`). So a timer left running overnight adds nothing until the next 10 AM.
 */
export const durationOf = (s: DbTimeSession, now: number) => workedPieces(s, now).reduce((n, [a, b]) => n + (b - a), 0);

/** The stretches of a session that fall in its person's working time. */
export function workedPieces(s: Pick<DbTimeSession, "userId" | "startedAt" | "endedAt">, now: number): [number, number][] {
  const start = ms(s.startedAt, now);
  const end = Math.min(ms(s.endedAt, now), now);
  const out: [number, number][] = [];
  if (end <= start) return out;
  for (let day = todayISO(new Date(start)); day <= todayISO(new Date(end - 1)); day = addDay(day)) {
    for (const [a, b] of dayParts(s.userId, day, end, false).work) {
      const x = Math.max(a, start);
      const y = Math.min(b, end);
      if (y > x) out.push([x, y]);
    }
  }
  return out;
}
const addDay = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

export type TimeState = "running" | "paused" | "done" | "idle";

/** The short form kept on every task in a list or board: its state, its total time and when the running time started. `now` is the server clock the total was worked out at. */
export function timeOf(item: Pick<DbItem, "id" | "status">, now = Date.now()) {
  const own = db().timeSessions.filter((s) => s.itemId === item.id);
  const running = own.filter((s) => !s.endedAt);
  const state: TimeState = running.length ? "running" : item.status === "COMPLETED" && own.length ? "done" : own.length ? "paused" : "idle";
  const first = running.map((s) => s.startedAt).sort()[0];
  const dayStart = localMs(todayISO(new Date(now)), 0);
  const todayMs = own.reduce((n, s) => n + workedPieces(s, now).reduce((m, [x, y]) => m + Math.max(0, Math.min(y, dayStart + 86_400_000) - Math.max(x, dayStart)), 0), 0);
  return { state, totalMs: own.reduce((n, s) => n + durationOf(s, now), 0), todayMs, running: running.filter((s) => activeNow(s.userId, now)).length, ...(first ? { activeSince: first } : {}), now: new Date(now).toISOString() };
}

/** The whole record of one item: every session with who and when, each person's total and the item's total. */
export function historyOf(item: DbItem) {
  const now = Date.now();
  // A zero-length session is only a task waiting for working time to begin: it is not time worked, so it is not shown as a session or as when the work started.
  const own = db().timeSessions.filter((s) => s.itemId === item.id && !(s.endedAt && s.endedAt === s.startedAt)).sort((a, b) => a.startedAt.localeCompare(b.startedAt) || a.id - b.id);
  const byUser = new Map<number, { userId: number; name: string; totalMs: number; running: boolean; sessions: number }>();
  for (const s of own) {
    const row = byUser.get(s.userId) ?? { userId: s.userId, name: userRef(s.userId)?.name ?? "Removed user", totalMs: 0, running: false, sessions: 0 };
    row.totalMs += durationOf(s, now);
    row.running ||= !s.endedAt;
    row.sessions += 1;
    byUser.set(s.userId, row);
  }
  // Working time per calendar day (newest first), with who worked how long: each day's own figure, as the total keeps every earlier day.
  const days = new Map<string, Map<number, number>>();
  for (const s of own) {
    for (const [x, y] of workedPieces(s, now)) {
      for (const p of dayPieces(x, y)) {
        const who = days.get(p.day) ?? new Map<number, number>();
        who.set(s.userId, (who.get(s.userId) ?? 0) + (p.to - p.from));
        days.set(p.day, who);
      }
    }
  }
  const byDay = [...days.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([day, who]) => ({ day, totalMs: [...who.values()].reduce((n, v) => n + v, 0), people: [...who.entries()].map(([userId, ms]) => ({ userId, name: userRef(userId)?.name ?? "Removed user", ms })).sort((p, q) => q.ms - p.ms) }))
    .filter((d) => d.totalMs > 0);
  return {
    itemId: item.id,
    status: item.status,
    days: byDay,
    ...timeOf(item, now),
    ...(own[0] ? { firstStartedAt: own[0].startedAt } : {}),
    users: [...byUser.values()].sort((a, b) => b.totalMs - a.totalMs),
    sessions: own.map((s) => ({ id: s.id, userId: s.userId, userName: userRef(s.userId)?.name ?? "Removed user", startedAt: s.startedAt, endedAt: s.endedAt ?? null, endStatus: s.endStatus ?? null, endReason: s.endReason ?? null, durationMs: durationOf(s, now) })),
  };
}

/** Splits [from, to) at the calendar-day changes of the people's own time zone: the pieces, each on one day (YYYY-MM-DD). */
export function dayPieces(from: number, to: number): { day: string; from: number; to: number }[] {
  const out: { day: string; from: number; to: number }[] = [];
  let cur = from;
  while (cur < to) {
    const day = todayISO(new Date(cur));
    if (todayISO(new Date(to - 1)) === day) {
      out.push({ day, from: cur, to });
      break;
    }
    let lo = cur;
    let hi = to; // the day at `lo` is `day`; the day at `hi - 1` is not
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (todayISO(new Date(mid)) === day) lo = mid;
      else hi = mid;
    }
    out.push({ day, from: cur, to: hi });
    cur = hi;
  }
  return out;
}

/** The time spent on each day (YYYY-MM-DD) between two moments. */
export function perDay(from: number, to: number): Map<string, number> {
  const out = new Map<string, number>();
  for (const p of dayPieces(from, to)) out.set(p.day, (out.get(p.day) ?? 0) + (p.to - p.from));
  return out;
}

/** The length of the union of some [from, to) stretches: time where several overlap counts once. */
export function mergedLength(stretches: readonly (readonly [number, number])[]): number {
  let total = 0;
  let end = -Infinity;
  for (const [a, b] of [...stretches].sort((x, y) => x[0] - y[0])) {
    if (b <= end) continue;
    total += b - Math.max(a, end);
    end = b;
  }
  return total;
}

/** The Monday of the week a day (YYYY-MM-DD) is in. */
export function weekStartOf(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/**
 * Makes the stored sessions agree with the statuses as they are now. Run before every request, so an item that is already In progress (made before time tracking existed, imported,
 * restored from a backup, or changed by any path that did not call `syncTimer`) is tracked from the moment it is looked at, with no new status change needed:
 *  - In progress with no open session: one opens for its Assigned User (else its Lead, else whoever last changed or created it), starting when it last went In progress (from its
 *    history; failing that, when it was last updated), never before the end of its previous session and never in the future.
 *  - Not In progress with an open session: it closes when the item was last updated.
 *  - Two open sessions of one person on one item (overlap): only the earliest stays. Sessions of an item that no longer exists are dropped.
 * It changes nothing when everything already agrees, so calling it again and again is safe. Returns whether it changed anything.
 */
export function reconcileTimers(d: Db = db()): boolean {
  const now = Date.now();
  const clamp = (iso: string | undefined, floor = 0) => Math.min(now, Math.max(floor, Number.isNaN(Date.parse(iso ?? "")) ? now : Date.parse(iso as string)));
  let changed = false;
  const items = new Map(d.items.map((i) => [i.id, i]));
  const before = d.timeSessions.length;
  d.timeSessions = d.timeSessions.filter((s) => items.has(s.itemId));
  if (d.timeSessions.length !== before) changed = true;
  const seen = new Set<string>();
  for (const s of [...d.timeSessions].filter((x) => !x.endedAt).sort((a, b) => a.startedAt.localeCompare(b.startedAt) || a.id - b.id)) {
    const key = `${s.itemId}:${s.userId}`;
    if (seen.has(key)) {
      d.timeSessions = d.timeSessions.filter((x) => x !== s);
      changed = true;
    } else seen.add(key);
  }
  const userOk = (id: number | null | undefined): id is number => typeof id === "number" && d.users.some((u) => u.id === id);
  for (const item of d.items) {
    const own = d.timeSessions.filter((s) => s.itemId === item.id);
    const open = own.filter((s) => !s.endedAt);
    if (!isTracked(item.status)) {
      for (const s of open) {
        s.endedAt = new Date(clamp(item.updatedAt, Date.parse(s.startedAt))).toISOString();
        s.endStatus = item.status;
        s.endReason = "STATUS";
        changed = true;
      }
      continue;
    }
    if (open.length) continue;
    if (latestOf(own)?.endReason === "MANUAL") continue; // paused by hand
    const who = [...item.assigneeIds, item.leadId, item.updatedById, item.createdById].find(userOk);
    if (who === undefined) continue;
    const lastEnd = own.reduce((n, s) => Math.max(n, Date.parse(s.endedAt ?? "") || 0), 0);
    const entered = [...item.activity].reverse().find((a) => /\bto In progress\b/i.test(a.text));
    d.timeSessions.push({ id: nextId("timeSession"), itemId: item.id, userId: who, startedAt: new Date(clamp(entered?.createdAt ?? item.updatedAt, lastEnd)).toISOString() });
    changed = true;
  }
  if (reconcileSchedule(d, now)) changed = true;
  return changed;
}

// ---------- the fixed daily schedule ----------

/**
 * Every employee works the same fixed schedule, every Monday to Friday, in the people's time zone (KOINBX_TIMEZONE, Asia/Kolkata for the team): office 10:00 to 19:00 with a break
 * (13:00 for 60 minutes unless KOINBX_BREAK_START / KOINBX_BREAK_MINUTES say otherwise). That is 3 h + 5 h = 8 h of working time. Nothing is clicked and no page has to be open: the schedule
 * is worked out from the server clock, so a restart, a closed browser or downtime loses nothing. What changes it: a pause the employee takes (`DbDayPause`), a full day of leave, a weekend,
 * and the moment tracking began (`tracking.startedAt`): no hours before it, or before the employee's account existed, are ever counted.
 */
export const OFFICE = { startMin: 10 * 60, endMin: 19 * 60 };
export const TARGET_MS = 8 * 3_600_000;
const minutesOf = (text: string | undefined, fallback: number) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text ?? "");
  return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : fallback;
};
const breakStartMin = () => Math.min(Math.max(minutesOf(process.env.KOINBX_BREAK_START, 13 * 60), OFFICE.startMin), OFFICE.endMin);
const breakMinutes = () => Math.min(Math.max(Number(process.env.KOINBX_BREAK_MINUTES) || 60, 0), OFFICE.endMin - breakStartMin());
export const BREAK_ALLOWANCE_MS = () => breakMinutes() * 60_000;

function offsetAt(at: number): number {
  const opts: Intl.DateTimeFormatOptions = { hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" };
  let f: Intl.DateTimeFormat;
  try {
    f = new Intl.DateTimeFormat("en-US", { ...opts, timeZone: process.env.KOINBX_TIMEZONE || undefined });
  } catch {
    f = new Intl.DateTimeFormat("en-US", opts);
  }
  const p = Object.fromEntries(f.formatToParts(new Date(at)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(at / 1000) * 1000;
}
/** The moment a clock time (minutes after midnight) is on a calendar day (YYYY-MM-DD) in the people's time zone. */
export function localMs(day: string, minutes: number): number {
  const [y, m, d] = day.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d) + minutes * 60_000;
  return guess - offsetAt(guess - offsetAt(guess));
}
type Iv = [number, number];
/** The day's scheduled stretches: the morning and afternoon working windows, and the break between. */
export function scheduleOf(day: string): { work: Iv[]; break: Iv; office: Iv } {
  const bs = breakStartMin();
  const be = bs + breakMinutes();
  const at = (m: number) => localMs(day, m);
  const work: Iv[] = [[at(OFFICE.startMin), at(bs)], [at(be), at(OFFICE.endMin)]];
  return { work: work.filter(([a, b]) => b > a), break: [at(bs), at(be)], office: [at(OFFICE.startMin), at(OFFICE.endMin)] };
}
const isWeekday = (day: string) => ![0, 6].includes(new Date(`${day}T12:00:00Z`).getUTCDay());
const iso = (t: number) => new Date(t).toISOString();

/** Is this person on the schedule that day: enabled, a weekday, no full day of leave? (Hours before tracking began or before their account existed are cut out separately.) */
export function scheduledOn(userId: number, day: string): boolean {
  const d = db();
  const user = d.users.find((u) => u.id === userId);
  if (!user || user.accessStatus !== "ENABLED" || !isWeekday(day)) return false;
  return !d.leaves.some((l) => l.userId === userId && l.date === day && (l.hours == null || l.hours >= 8));
}
/** Can this person start working time by hand that day? On a weekend, if they are enabled. */
export const isManualDay = (userId: number, day: string) => !isWeekday(day) && db().users.some((u) => u.id === userId && u.accessStatus === "ENABLED");
const manualOf = (userId: number, now: number): Iv[] => db().dayWorks.filter((w) => w.userId === userId).map((w): Iv => [Date.parse(w.startedAt), w.endedAt ? Date.parse(w.endedAt) : now]);
export const openWorkOf = (userId: number): DbDayWork | undefined => db().dayWorks.find((w) => w.userId === userId && !w.endedAt);
/** The first moment anything may be counted for a person. */
const countFrom = (userId: number, daily = true) => {
  const started = Date.parse(db().tracking.startedAt ?? "");
  const created = Date.parse(db().users.find((u) => u.id === userId)?.createdAt ?? "");
  // The daily working time starts when tracking began. A task's sessions are real status timestamps, so their time counts from the day they started, tracking or not.
  return Math.max(daily ? (Number.isNaN(started) ? Infinity : started) : 0, Number.isNaN(created) ? 0 : created);
};
const clipIv = ([a, b]: Iv, lo: number, hi: number): Iv | null => (Math.min(b, hi) > Math.max(a, lo) ? [Math.max(a, lo), Math.min(b, hi)] : null);
/** The stretches of `list` not covered by `cuts`. */
function minus(list: Iv[], cuts: Iv[]): Iv[] {
  let out = list;
  for (const [c, e] of cuts) out = out.flatMap(([a, b]): Iv[] => (e <= a || c >= b ? [[a, b]] : [...(c > a ? [[a, c] as Iv] : []), ...(e < b ? [[e, b] as Iv] : [])]));
  return out;
}
const some = (iv: Iv | null): Iv[] => (iv ? [iv] : []);
const sum = (list: Iv[]) => list.reduce((n, [a, b]) => n + (b - a), 0);
const pausesOf = (userId: number, now: number): Iv[] => db().dayPauses.filter((p) => p.userId === userId).map((p): Iv => [Date.parse(p.startedAt), p.endedAt ? Date.parse(p.endedAt) : now]);

/** What the schedule gives a person on a day up to `now`: working stretches, paused stretches (a pause inside working time), and the break. All cut to when counting is allowed. */
function dayParts(userId: number, day: string, now: number, daily = true) {
  if (!scheduledOn(userId, day)) {
    // No automatic schedule (a weekend, or leave): only working time the person started by hand counts, on a weekend.
    const lo = Math.max(countFrom(userId, daily), localMs(day, 0));
    const hi = Math.min(now, localMs(addDay(day), 0));
    const work = isManualDay(userId, day) ? manualOf(userId, now).flatMap((m) => some(clipIv(m, lo, hi))) : [];
    return { work, paused: [] as Iv[], breakIv: null as Iv | null, scheduled: false };
  }
  const lo = countFrom(userId, daily);
  const sch = scheduleOf(day);
  const windows = sch.work.flatMap((w) => some(clipIv(w, lo, now)));
  const pauses = pausesOf(userId, now);
  const paused = windows.flatMap((w) => pauses.flatMap((p) => some(clipIv(p, w[0], w[1]))));
  return { work: minus(windows, pauses), paused, breakIv: clipIv(sch.break, lo, now), scheduled: true };
}

/** Is this person in working time right now: inside a working window, not on a break, not paused? */
export function activeNow(userId: number, now = Date.now()): boolean {
  const day = todayISO(new Date(now));
  if (isManualDay(userId, day)) return !!openWorkOf(userId) && now >= countFrom(userId);
  if (!scheduledOn(userId, day) || now < countFrom(userId)) return false;
  if (!scheduleOf(day).work.some(([a, b]) => now >= a && now < b)) return false;
  return !db().dayPauses.some((p) => p.userId === userId && Date.parse(p.startedAt) <= now && (!p.endedAt || now < Date.parse(p.endedAt)));
}
// ---------- pauses and the task timers that follow the schedule ----------

/** A weekend: the person starts working time by hand (one open stretch at a time). */
export function startWork(userId: number, now = Date.now()): boolean {
  if (!isManualDay(userId, todayISO(new Date(now))) || openWorkOf(userId)) return false;
  db().dayWorks.push({ id: nextId("dayWork"), userId, startedAt: iso(now) });
  return true;
}
export function stopWork(userId: number, now = Date.now()): boolean {
  const open = openWorkOf(userId);
  if (!open) return false;
  open.endedAt = iso(Math.max(Date.parse(open.startedAt), now));
  return true;
}

/** The person takes an extra pause in working time (their timers pause with it, and are excluded from the day's working time). */
export function pauseDay(userId: number, now = Date.now()): boolean {
  if (!activeNow(userId, now) || isManualDay(userId, todayISO(new Date(now)))) return false;
  db().dayPauses.push({ id: nextId("dayPause"), userId, startedAt: iso(now) });
  return true;
}
/** The person ends their pause. */
export function resumeDay(userId: number, now = Date.now()): boolean {
  const open = db().dayPauses.find((p) => p.userId === userId && !p.endedAt);
  if (!open) return false;
  open.endedAt = iso(Math.max(Date.parse(open.startedAt), now));
  return true;
}
export const openPauseOf = (userId: number): DbDayPause | undefined => db().dayPauses.find((p) => p.userId === userId && !p.endedAt);

/** Pauses (by hand) or resumes one task timer of a person. */
export function pauseTask(userId: number, itemId: number): boolean {
  const open = db().timeSessions.find((s) => s.itemId === itemId && s.userId === userId && !s.endedAt);
  if (!open) return false;
  open.endedAt = nowISO();
  open.endReason = "MANUAL";
  return true;
}
export function resumeTask(userId: number, itemId: number): boolean {
  const d = db();
  const mine = d.timeSessions.filter((s) => s.itemId === itemId && s.userId === userId);
  if (mine.some((s) => !s.endedAt) || latestOf(mine)?.endReason !== "MANUAL") return false;
  d.timeSessions.push({ id: nextId("timeSession"), itemId, userId, startedAt: nowISO() });
  return true;
}

/**
 * The scheduled start, break and stop, as they stand now. Idempotent (it only moves things toward what the schedule says, and does nothing when they agree), so it can run on every
 * request and on the server's own timer, and after downtime it catches up with the moments missed:
 *  - tracking began: the first time it runs, from then on.
 *  - a pause left open when the day ended closes at the end of office hours.
 */
function reconcileSchedule(d: Db, now: number): boolean {
  let changed = false;
  if (!d.tracking.startedAt) {
    d.tracking.startedAt = iso(now);
    changed = true;
  }
  for (const w of d.dayWorks.filter((x) => !x.endedAt)) {
    const end = localMs(addDay(todayISO(new Date(Date.parse(w.startedAt)))), 0);
    if (now >= end) {
      w.endedAt = iso(Math.max(Date.parse(w.startedAt), end));
      changed = true;
    }
  }
  for (const p of d.dayPauses.filter((x) => !x.endedAt)) {
    const end = scheduleOf(todayISO(new Date(Date.parse(p.startedAt)))).office[1];
    if (now >= end) {
      p.endedAt = iso(Math.max(Date.parse(p.startedAt), end));
      changed = true;
    }
  }
  return changed;
}

/** One person's working day: actual work against the 8-hour target, break, extra pauses, status, and every stretch of it. */
export function daySummaryOf(userId: number, day = todayISO(), now = Date.now()) {
  const parts = dayParts(userId, day, now);
  const sch = scheduleOf(day);
  const work = sum(parts.work);
  const counted = Math.min(work, TARGET_MS);
  const today = day === todayISO(new Date(now));
  const working = today && activeNow(userId, now);
  const paused = today && !!openPauseOf(userId) && scheduleOf(day).work.some(([a, b]) => now >= a && now < b);
  const onBreak = today && parts.scheduled && now >= sch.break[0] && now < sch.break[1];
  const manual = isManualDay(userId, day);
  const status = !today || (!parts.scheduled && !manual) ? "OFF" : working ? "WORKING" : paused ? "PAUSED" : onBreak ? "BREAK" : "OFF";
  const lo = countFrom(userId);
  const dayStart = localMs(day, 0);
  const dayEnd = localMs(addDay(day), 0);
  // Every stretch of the day as it went (or is going): working, paused, break. A stretch still running has no end yet.
  const pieces: { kind: "WORK" | "PAUSED" | "BREAK"; a: number; b: number }[] = [];
  if (parts.scheduled) {
    const pauses = pausesOf(userId, Infinity);
    for (const w of sch.work) {
      const c = clipIv(w, lo, Infinity);
      if (!c) continue;
      const cuts = pauses.flatMap((p) => some(clipIv(p, c[0], c[1])));
      for (const iv of minus([c], cuts)) pieces.push({ kind: "WORK", a: iv[0], b: iv[1] });
      for (const iv of cuts) pieces.push({ kind: "PAUSED", a: iv[0], b: iv[1] });
    }
    const br = clipIv(sch.break, lo, Infinity);
    if (br) pieces.push({ kind: "BREAK", a: br[0], b: br[1] });
  }
  if (manual) for (const m of manualOf(userId, Infinity)) {
    const c = clipIv(m, Math.max(lo, dayStart), dayEnd);
    if (c) pieces.push({ kind: "WORK", a: c[0], b: c[1] });
  }
  const seen = pieces.filter((p) => p.a < now).sort((x, y) => x.a - y.a);
  const works = seen.filter((p) => p.kind === "WORK");
  const finished = parts.scheduled && now >= sch.office[1];
  return {
    now: iso(now),
    day,
    scheduled: parts.scheduled,
    /** A weekend: no automatic schedule; the person starts and stops working time themselves. */
    manual,
    office: { start: "10:00", end: "19:00", breakStart: `${String(Math.floor(breakStartMin() / 60)).padStart(2, "0")}:${String(breakStartMin() % 60).padStart(2, "0")}`, breakMinutes: breakMinutes() },
    targetMs: TARGET_MS,
    breakAllowanceMs: BREAK_ALLOWANCE_MS(),
    status,
    workMs: counted,
    breakMs: parts.breakIv ? sum([parts.breakIv]) : 0,
    pausedMs: sum(parts.paused),
    remainingMs: Math.max(0, TARGET_MS - work),
    percent: Math.min(100, Math.round((work / TARGET_MS) * 100)),
    completed: work >= TARGET_MS,
    firstOnAt: works[0] ? iso(works[0].a) : null,
    lastOffAt: finished ? iso(sch.office[1]) : null,
    sessions: works.length,
    /** How long, from `now`, the clock should keep ticking: while working, until the break, 7 PM or the target. */
    liveMs: working ? Math.max(0, Math.min(manual ? dayEnd : (sch.work.find(([a, b]) => now >= a && now < b)?.[1] ?? now), now + Math.max(0, TARGET_MS - work)) - now) : 0,
    history: seen.map((p) => ({ kind: p.kind, startedAt: iso(p.a), endedAt: p.b > now ? null : iso(p.b), durationMs: Math.min(p.b, now) - p.a })),
  };
}
