import { db } from "../lib/localApi/db";
import { codeOf, findItem, isAdminUser, requireUser, todayISO, addDays, userRef, type Req } from "../lib/localApi/core";
import { fail } from "../lib/localApi/errors";
import { dayPieces, daySummaryOf, historyOf, mergedLength, pauseDay, pauseTask, resumeDay, resumeTask, startWork, stopWork, TARGET_MS, weekStartOf, workedPieces } from "./timeTracking";

const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const MAX_RANGE_DAYS = 400;

/** GET /items/:id/time: the time record of a task, Subtask or Ticket (its sessions, each person's time and the total). Anyone who can open the item sees it. */
export function itemTime({ params }: Req) {
  const me = requireUser();
  const item = findItem(params.id);
  const mine = db().timeSessions.filter((s) => s.itemId === item.id && s.userId === me.id);
  const last = [...mine].sort((a, b) => (a.endedAt ?? "9").localeCompare(b.endedAt ?? "9") || a.id - b.id).pop();
  // What you can do to your own timer here: pause it while it runs; resume it if you paused it by hand (the day must be ON).
  return { ...historyOf(item), me: { canPause: mine.some((s) => !s.endedAt), canResume: item.status === "IN_PROGRESS" && last?.endReason === "MANUAL" } };
}

/** POST /items/:id/time/pause and /resume: pause or resume your own timer on a task. A timer you paused is never restarted by itself; the day going OFF and ON does not touch it. */
export function taskPause({ params }: Req) {
  const me = requireUser();
  const item = findItem(params.id);
  if (!pauseTask(me.id, item.id)) fail(409, "Your timer on this task is not running.");
  return itemTime({ params } as Req);
}
export function taskResume({ params }: Req) {
  const me = requireUser();
  const item = findItem(params.id);
  if (!resumeTask(me.id, item.id)) fail(409, "You have no paused timer on this task to resume.");
  return itemTime({ params } as Req);
}

/** GET /time/day: your working day today: the schedule, actual work against the 8-hour target, break, extra pauses, status and every stretch of it. */
export const dayState = () => daySummaryOf(requireUser().id);

/** POST /time/day/pause and /resume: an extra pause in your working time (it stops counting toward your working day until you resume or the day ends; task timers are not affected). */
export function dayPause() {
  const me = requireUser();
  if (!pauseDay(me.id)) fail(409, "You can pause during working time only, not on a break, outside office hours or when already paused.");
  return daySummaryOf(me.id);
}
export function dayResume() {
  const me = requireUser();
  if (!resumeDay(me.id)) fail(409, "You have no pause to end.");
  return daySummaryOf(me.id);
}

/** POST /time/day/start and /stop: on a weekend there is no automatic schedule; you start and stop your working time yourself (task time counts only inside it). */
export function dayStart() {
  const me = requireUser();
  if (!startWork(me.id)) fail(409, "You can start working time by hand on weekends only, and not twice.");
  return daySummaryOf(me.id);
}
export function dayStop() {
  const me = requireUser();
  if (!stopWork(me.id)) fail(409, "Your working time is not started.");
  return daySummaryOf(me.id);
}

/**
 * GET /time/days?from=&to=&userId=: each person's working days in a range against the 8-hour target (counted work, break, first ON, last OFF, sessions). Everyone sees their own;
 * a Super Admin or enabled Admin sees the team's. Daily, weekly and monthly totals are sums of these rows.
 */
export function daysReport({ query }: Req) {
  const me = requireUser();
  const admin = isAdminUser(me);
  const to = isDay(query.to) ? query.to : todayISO();
  const from = isDay(query.from) ? query.from : addDays(to, -6);
  if (from > to) fail(400, "The end date can't be before the start date.");
  if ((Date.parse(to) - Date.parse(from)) / 86_400_000 > MAX_RANGE_DAYS) fail(400, "Choose a shorter date range.");
  const picked = Number(query.userId);
  const onlyUser = !admin ? me.id : Number.isInteger(picked) && picked > 0 ? picked : undefined;
  const now = Date.now();
  const startedDay = db().tracking.startedAt ? todayISO(new Date(db().tracking.startedAt as string)) : to;
  const people = db().users.filter((u) => (onlyUser === undefined ? u.accessStatus === "ENABLED" : u.id === onlyUser));
  const rows: { userId: number; name: string; date: string; workMs: number; breakMs: number; pausedMs: number; firstOnAt: string | null; lastOffAt: string | null; sessions: number; percent: number; running: boolean }[] = [];
  for (let day = from < startedDay ? startedDay : from; day <= to && day <= todayISO(); day = addDays(day, 1)) {
    for (const u of people) {
      const x = daySummaryOf(u.id, day, now);
      if (!x.firstOnAt) continue;
      rows.push({ userId: u.id, name: u.name, date: day, workMs: x.workMs, breakMs: x.breakMs, pausedMs: x.pausedMs, firstOnAt: x.firstOnAt, lastOffAt: x.lastOffAt, sessions: x.sessions, percent: x.percent, running: x.status !== "OFF" });
    }
  }
  rows.sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
  return { from, to, targetMs: TARGET_MS, rows, totalMs: rows.reduce((n, r) => n + r.workMs, 0) };
}

type Level = "BACKLOG" | "SUBTASK" | "TICKET";
const levelOf = (type: string): Level => (type === "TICKET" ? "TICKET" : type === "SUBTASK" ? "SUBTASK" : "BACKLOG");

/**
 * GET /time/report?from=&to=&userId=: time spent in a date range (the last 7 days by default), by task, by level, by person, by day and by week. Everyone sees their own time; a
 * Super Admin or enabled Admin sees the whole team's (and may pick one person). Every session counts once, on its own item: a Backlog item's time never includes its Subtasks'
 * or Tickets', so the levels add up to `taskMs` with nothing counted twice. `totalMs`, people, days and weeks are working time: a person's overlapping items count once. Running sessions count up to now.
 */
export function report({ query }: Req) {
  const me = requireUser();
  const admin = isAdminUser(me);
  const to = isDay(query.to) ? query.to : todayISO();
  const from = isDay(query.from) ? query.from : addDays(to, -6);
  if (from > to) fail(400, "The end date can't be before the start date.");
  if ((Date.parse(to) - Date.parse(from)) / 86_400_000 > MAX_RANGE_DAYS) fail(400, "Choose a shorter date range.");
  const picked = Number(query.userId);
  const onlyUser = !admin ? me.id : Number.isInteger(picked) && picked > 0 ? picked : undefined;
  const now = Date.now();
  const items = new Map(db().items.map((i) => [i.id, i]));
  const perItem = new Map<number, number>();
  // A person works on one thing at a time as far as the clock goes: where several of their items were In progress together, that time counts once in their own, daily and weekly time
  // (so nobody is shown more than 24 hours in a day). A task's own time still counts all of it.
  const stretches = new Map<string, [number, number][]>(); // "userId|day" -> where that person was working
  for (const s of db().timeSessions) {
    if (onlyUser !== undefined && s.userId !== onlyUser) continue;
    // Only the person's working time inside the session counts (see `durationOf`).
    for (const [a, b] of workedPieces(s, now)) {
      for (const p of dayPieces(a, b)) {
        if (p.day < from || p.day > to) continue;
        perItem.set(s.itemId, (perItem.get(s.itemId) ?? 0) + (p.to - p.from));
        const key = `${s.userId}|${p.day}`;
        stretches.set(key, [...(stretches.get(key) ?? []), [p.from, p.to]]);
      }
    }
  }
  const perUser = new Map<number, number>();
  const days = new Map<string, number>();
  for (const [key, list] of stretches) {
    const [uid, day] = key.split("|");
    const t = Math.min(mergedLength(list), TARGET_MS); // never more than the 8-hour day
    perUser.set(Number(uid), (perUser.get(Number(uid)) ?? 0) + t);
    days.set(day, (days.get(day) ?? 0) + t);
  }
  const weeks = new Map<string, number>();
  for (const [day, t] of days) weeks.set(weekStartOf(day), (weeks.get(weekStartOf(day)) ?? 0) + t);
  const rows = [...perItem].flatMap(([id, t]) => {
    const i = items.get(id);
    if (!i) return [];
    const parent = i.parentId == null ? undefined : items.get(i.parentId);
    return [{ itemId: id, code: codeOf(i), title: i.title, level: levelOf(i.type), ...(parent ? { parentId: parent.id, parentCode: codeOf(parent) } : {}), totalMs: t }];
  }).sort((a, b) => b.totalMs - a.totalMs);
  const level = (l: Level) => rows.filter((r) => r.level === l).reduce((n, r) => n + r.totalMs, 0);
  return {
    from,
    to,
    // Working time: each person's overlapping items counted once. The levels and tasks below are task time (every item's own, so they can add up to more).
    totalMs: [...perUser.values()].reduce((n, t) => n + t, 0),
    taskMs: rows.reduce((n, r) => n + r.totalMs, 0),
    levels: { BACKLOG: level("BACKLOG"), SUBTASK: level("SUBTASK"), TICKET: level("TICKET") },
    items: rows,
    users: [...perUser].map(([userId, totalMs]) => ({ userId, name: userRef(userId)?.name ?? "Removed user", totalMs })).sort((a, b) => b.totalMs - a.totalMs),
    days: [...days].map(([date, totalMs]) => ({ date, totalMs })).sort((a, b) => a.date.localeCompare(b.date)),
    weeks: [...weeks].map(([weekStart, totalMs]) => ({ weekStart, totalMs })).sort((a, b) => a.weekStart.localeCompare(b.weekStart)),
  };
}
