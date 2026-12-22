import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { asUser, addItem, addSprint, addUser, freshDatabase, saved } from "../lib/localApi/testing/harness";
import { db, type DbUser } from "../lib/localApi/db";
import { perDay } from "./timeTracking";

let admin: DbUser, dev: DbUser, other: DbUser, sprintId: number;
const move = (who: DbUser, id: number, status: string) => asUser(who, "PATCH", `/items/${id}/status`, { status, details: "ok" });
const time = (who: DbUser, id: number) => asUser<{ state: string; totalMs: number; todayMs: number; sessions: { userId: number; startedAt: string; endedAt: string | null; durationMs: number }[]; users: { userId: number; totalMs: number }[] }>(who, "GET", `/items/${id}/time`);
const at = (iso: string) => vi.setSystemTime(new Date(iso));
const H = 3_600_000;
type DaySummary = { status: string; scheduled: boolean; manual: boolean; workMs: number; breakMs: number; pausedMs: number; remainingMs: number; percent: number; sessions: number; completed: boolean; firstOnAt: string | null; lastOffAt: string | null; history: { kind: string }[] };

beforeEach(() => {
  process.env.KOINBX_TIMEZONE = "Asia/Kolkata"; // the fixed test clock, 05:00 UTC, is 10:30 there: inside office hours (10:00 to 19:00)
  freshDatabase();
  admin = addUser("Admin", "SUPER_ADMIN");
  dev = addUser("Dev");
  other = addUser("Other");
  sprintId = addSprint();
  db().tracking.startedAt = "2026-11-01T00:00:00.000Z"; // tracking began before the test day
  for (const u of db().users) u.createdAt = "2026-10-01T00:00:00.000Z"; // and the people were there already
});
afterEach(() => {
  vi.useRealTimers();
  delete process.env.KOINBX_TIMEZONE;
});

const task = () => addItem({ type: "TASK", status: "OPEN", sprintId, leadId: dev.id, assigneeIds: [dev.id, other.id] });

describe("automatic time tracking", () => {
  it("starts when an item goes In progress and stops at Done, keeping the total", async () => {
    const t = task();
    saved();
    await move(admin, t.id, "IN_PROGRESS");
    at("2026-11-04T06:00:00Z"); // an hour later
    expect(await time(admin, t.id)).toMatchObject({ state: "running", totalMs: 3_600_000 });
    await move(admin, t.id, "READY_FOR_QA");
    await move(admin, t.id, "TESTING");
    at("2026-11-04T08:00:00Z"); // the timer ran on through Ready for QA and Testing
    await move(admin, t.id, "COMPLETED");
    expect(await time(admin, t.id)).toMatchObject({ state: "done", totalMs: 2.5 * 3_600_000 });
  });

  it("pauses on Blocked / On hold and resumes without losing time", async () => {
    const t = task();
    saved();
    await move(admin, t.id, "IN_PROGRESS");
    at("2026-11-04T05:30:00Z");
    await move(admin, t.id, "BLOCKED");
    at("2026-11-04T09:00:00Z"); // blocked for hours: not counted
    expect(await time(admin, t.id)).toMatchObject({ state: "paused", totalMs: 1_800_000 });
    await move(admin, t.id, "IN_PROGRESS");
    at("2026-11-04T09:15:00Z");
    const r = await time(admin, t.id);
    expect(r).toMatchObject({ state: "running", totalMs: 1_800_000 + 900_000 });
    expect(r.sessions).toHaveLength(2);
  });

  it("opens a new session when a Done item is reopened, keeping the earlier ones", async () => {
    const t = task();
    saved();
    await move(admin, t.id, "IN_PROGRESS");
    at("2026-11-04T05:10:00Z");
    await move(admin, t.id, "READY_FOR_QA");
    await move(admin, t.id, "TESTING");
    await move(admin, t.id, "COMPLETED");
    await asUser(admin, "POST", `/items/${t.id}/reopen`, { details: "again" });
    await move(admin, t.id, "IN_PROGRESS"); // a reopened item goes back to where it was; then it is worked on again
    at("2026-11-04T05:25:00Z");
    expect(await time(admin, t.id)).toMatchObject({ state: "running", totalMs: 600_000 + 900_000 });
  });

  it("keeps one open session per item and person, and a repeated update changes nothing", async () => {
    const t = task();
    saved();
    await move(admin, t.id, "IN_PROGRESS");
    await expect(move(admin, t.id, "IN_PROGRESS")).resolves.toBeTruthy();
    expect(db().timeSessions.filter((s) => s.itemId === t.id && !s.endedAt)).toHaveLength(1);
  });

  it("ties each session to the person who started it and survives a reload (it is in the database)", async () => {
    const a = task();
    const b = task();
    saved();
    await move(dev, a.id, "IN_PROGRESS");
    await move(other, b.id, "IN_PROGRESS");
    at("2026-11-04T05:20:00Z");
    expect((await time(admin, a.id)).users).toEqual([expect.objectContaining({ userId: dev.id, totalMs: 1_200_000 })]);
    expect((await time(admin, b.id)).users).toEqual([expect.objectContaining({ userId: other.id, totalMs: 1_200_000 })]);
    expect(JSON.parse(JSON.stringify(db().timeSessions))).toHaveLength(2);
  });

  it("reports each item's own time (a parent never counts its children), by person, day and week, and limits people to their own", async () => {
    const parent = task();
    const sub = addItem({ type: "SUBTASK", status: "OPEN", sprintId, parentId: parent.id, code: "SUB-001", assigneeIds: [dev.id, other.id] });
    saved();
    await move(dev, parent.id, "IN_PROGRESS");
    await move(other, sub.id, "IN_PROGRESS");
    at("2026-11-04T06:00:00Z");
    await move(dev, parent.id, "BLOCKED");
    await move(other, sub.id, "READY_FOR_QA");
    const query = { from: "2026-11-04", to: "2026-11-04" };
    const all = await asUser<{ totalMs: number; levels: Record<string, number>; items: { itemId: number; totalMs: number }[]; users: { userId: number; totalMs: number }[]; days: { totalMs: number }[]; weeks: { weekStart: string; totalMs: number }[] }>(admin, "GET", "/time/report", undefined, query);
    expect(all.totalMs).toBe(7_200_000);
    expect(all.levels).toMatchObject({ BACKLOG: 3_600_000, SUBTASK: 3_600_000, TICKET: 0 });
    expect(all.items.map((r) => r.itemId).sort()).toEqual([parent.id, sub.id].sort());
    expect(all.users).toHaveLength(2);
    expect(all.days).toEqual([expect.objectContaining({ totalMs: 7_200_000 })]);
    expect(all.weeks).toEqual([expect.objectContaining({ weekStart: "2026-11-02", totalMs: 7_200_000 })]);
    const mine = await asUser<{ totalMs: number }>(dev, "GET", "/time/report", undefined, { ...query, userId: other.id });
    expect(mine.totalMs).toBe(3_600_000); // asking for someone else's time still gives only their own
  });

  it("an item already In progress is tracked without another status change, once", async () => {
    const t = addItem({ type: "TASK", status: "IN_PROGRESS", sprintId, leadId: dev.id, assigneeIds: [dev.id], updatedAt: "2026-11-04T04:00:00Z" });
    saved();
    const r = await time(admin, t.id);
    expect(r).toMatchObject({ state: "running", totalMs: 0.5 * H }); // only from 10:00, the start of working time
    await time(admin, t.id);
    expect(db().timeSessions.filter((x) => x.itemId === t.id)).toHaveLength(1);
  });

  it("closes a stray open session of an item that is not In progress,", async () => {
    const t = addItem({ type: "TASK", status: "BLOCKED", sprintId, leadId: dev.id, assigneeIds: [dev.id], updatedAt: "2026-11-04T05:00:00Z" });
    db().timeSessions.push({ id: 1, itemId: t.id, userId: dev.id, startedAt: "2026-11-04T04:30:00.000Z" });
    saved();
    expect(await time(admin, t.id)).toMatchObject({ state: "paused", totalMs: 1_800_000 });
  });

  it("counts a person's overlapping items once in their own, daily and weekly time, but fully on each task", async () => {
    const a = task();
    const b = task();
    saved();
    await move(dev, a.id, "IN_PROGRESS");
    await move(dev, b.id, "IN_PROGRESS");
    at("2026-11-04T07:00:00Z"); // two hours, both running
    await move(dev, a.id, "BLOCKED");
    await move(dev, b.id, "BLOCKED");
    const r = await asUser<{ totalMs: number; taskMs: number; users: { totalMs: number }[]; days: { totalMs: number }[]; items: { totalMs: number }[] }>(admin, "GET", "/time/report", undefined, { from: "2026-11-04", to: "2026-11-04" });
    expect(r.totalMs).toBe(7_200_000);
    expect(r.users).toEqual([expect.objectContaining({ totalMs: 7_200_000 })]);
    expect(r.days).toEqual([expect.objectContaining({ totalMs: 7_200_000 })]);
    expect(r.taskMs).toBe(14_400_000);
    expect(r.items.map((i) => i.totalMs)).toEqual([7_200_000, 7_200_000]);
  });

  it("tracks the day by itself: work from 10, break excluded, stops at 7 PM, never more than 8 hours", async () => {
    const day = (t: string) => { at(t); return asUser<DaySummary>(dev, "GET", "/time/day"); };
    const first = await day("2026-11-04T06:30:00Z"); // 12:00 IST
    expect(first).toMatchObject({ status: "WORKING", workMs: 2 * H, breakMs: 0, firstOnAt: "2026-11-04T04:30:00.000Z" });
    expect(await day("2026-11-04T07:45:00Z")).toMatchObject({ status: "BREAK", workMs: 3 * H, breakMs: 15 * 60_000 }); // 13:15
    expect(await day("2026-11-04T08:45:00Z")).toMatchObject({ status: "WORKING", workMs: 3 * H + 15 * 60_000, breakMs: H }); // 14:15
    const end = await day("2026-11-04T13:45:00Z"); // 19:15: the office is closed
    expect(end).toMatchObject({ status: "OFF", workMs: 8 * H, remainingMs: 0, percent: 100, completed: true, sessions: 2, lastOffAt: "2026-11-04T13:30:00.000Z" });
    expect(end.history.map((h) => h.kind)).toEqual(["WORK", "BREAK", "WORK"]);
  });

  it("a task timer starts and stops with its status at any hour, but only working time is counted in it", async () => {
    const t = task();
    saved();
    at("2026-11-04T15:00:00Z"); // 20:30 IST, outside office hours
    await move(dev, t.id, "IN_PROGRESS");
    at("2026-11-04T16:00:00Z");
    expect(await time(dev, t.id)).toMatchObject({ state: "running", totalMs: 0 });
    at("2026-11-05T05:30:00Z"); // 11:00 the next morning: counting began at 10:00
    expect(await time(dev, t.id)).toMatchObject({ state: "running", totalMs: H });
    await move(dev, t.id, "BLOCKED");
    expect(await time(dev, t.id)).toMatchObject({ state: "paused", totalMs: H });
  });

  it("each day starts again: today's time is shown beside the total of all days", async () => {
    const t = task();
    saved();
    await move(dev, t.id, "IN_PROGRESS");
    at("2026-11-04T06:00:00Z"); // 10:30 to 11:30 on the first day
    expect(await time(dev, t.id)).toMatchObject({ totalMs: H, todayMs: H });
    at("2026-11-05T05:30:00Z"); // next morning, 10:00 to 11:00, and the first day's hours up to 19:00 are in the total
    expect(await time(dev, t.id)).toMatchObject({ totalMs: 2.5 * H + 5 * H + H, todayMs: H });
    // The history lists each day with its own hours, newest first.
    const h = await time(dev, t.id);
    expect((h as unknown as { days: { day: string; totalMs: number }[] }).days.map((d) => [d.day, d.totalMs])).toEqual([["2026-11-05", H], ["2026-11-04", 2.5 * H + 5 * H]]);
  });

  it("a timer that started before tracking began counts its earlier days too", async () => {
    const t = addItem({ type: "TASK", status: "IN_PROGRESS", sprintId, leadId: dev.id, assigneeIds: [dev.id], updatedAt: "2026-11-02T12:30:00Z" }); // Mon 18:00 IST
    db().tracking.startedAt = "2026-11-04T05:00:00.000Z"; // tracking began today
    saved();
    // Monday 18:00-19:00 (1 h) + Tuesday 10-13 and 14-19 (8 h) + Wednesday 10:00-10:30 (0.5 h)
    expect(await time(admin, t.id)).toMatchObject({ state: "running", totalMs: 9.5 * H, todayMs: 0.5 * H });
  });

  it("weekends are not tracked automatically: working time and task time count only from a manual start", async () => {
    const t = task();
    saved();
    at("2026-11-07T05:00:00Z"); // Saturday 10:30 IST
    await move(dev, t.id, "IN_PROGRESS");
    at("2026-11-07T06:00:00Z");
    expect(await asUser<DaySummary>(dev, "GET", "/time/day")).toMatchObject({ scheduled: false, manual: true, status: "OFF", workMs: 0 });
    expect(await time(dev, t.id)).toMatchObject({ state: "running", totalMs: 0 });
    await asUser(dev, "POST", "/time/day/start");
    await expect(asUser(dev, "POST", "/time/day/start")).rejects.toMatchObject({ status: 409 });
    at("2026-11-07T08:00:00Z");
    expect(await asUser<DaySummary>(dev, "GET", "/time/day")).toMatchObject({ status: "WORKING", workMs: 2 * H, sessions: 1 });
    expect(await time(dev, t.id)).toMatchObject({ totalMs: 2 * H });
    await asUser(dev, "POST", "/time/day/stop");
    at("2026-11-07T10:00:00Z");
    expect(await asUser<DaySummary>(dev, "GET", "/time/day")).toMatchObject({ status: "OFF", workMs: 2 * H });
    expect(await time(dev, t.id)).toMatchObject({ totalMs: 2 * H });
    const r = await asUser<{ rows: { userId: number; workMs: number }[] }>(admin, "GET", "/time/days", undefined, { from: "2026-11-07", to: "2026-11-07" });
    expect(r.rows).toEqual([expect.objectContaining({ userId: dev.id, workMs: 2 * H })]);
    at("2026-11-04T09:00:00Z"); // a weekday: starting by hand is refused
    await expect(asUser(dev, "POST", "/time/day/start")).rejects.toMatchObject({ status: 409 });
  });

  it("an extra pause is excluded from working time, task timers keep running, and a task paused by hand stays paused", async () => {
    const a = task();
    const b = task();
    saved();
    await move(dev, a.id, "IN_PROGRESS");
    await move(dev, b.id, "IN_PROGRESS");
    at("2026-11-04T05:30:00Z");
    await asUser(dev, "POST", `/items/${b.id}/time/pause`);
    await asUser(dev, "POST", "/time/day/pause");
    at("2026-11-04T06:00:00Z");
    expect(await asUser<DaySummary>(dev, "GET", "/time/day")).toMatchObject({ status: "PAUSED", pausedMs: 30 * 60_000 });
    await asUser(dev, "POST", "/time/day/resume");
    at("2026-11-04T07:00:00Z"); // 12:30
    expect(await asUser<DaySummary>(dev, "GET", "/time/day")).toMatchObject({ status: "WORKING", workMs: 2 * H, pausedMs: 30 * 60_000 });
    expect(await time(dev, a.id)).toMatchObject({ state: "running", totalMs: 1.5 * H }); // the 30-minute pause is not counted
    expect(await time(dev, b.id)).toMatchObject({ state: "paused", totalMs: 0.5 * H });
    await asUser(dev, "POST", `/items/${b.id}/time/resume`);
    at("2026-11-04T07:30:00Z");
    expect(await time(dev, b.id)).toMatchObject({ state: "running", totalMs: H });
  });

  it("cannot pause outside working time", async () => {
    at("2026-11-04T08:00:00Z"); // the break
    await expect(asUser(dev, "POST", "/time/day/pause")).rejects.toMatchObject({ status: 409 });
  });

  it("nothing is counted before tracking began, at weekends, or on a day of leave", async () => {
    db().tracking.startedAt = "2026-11-04T05:30:00.000Z"; // 11:00 IST
    at("2026-11-04T06:30:00Z"); // 12:00
    expect(await asUser<DaySummary>(dev, "GET", "/time/day")).toMatchObject({ workMs: 1 * H, firstOnAt: "2026-11-04T05:30:00.000Z" });
    db().tracking.startedAt = "2026-11-01T00:00:00.000Z";
    at("2026-11-07T06:30:00Z"); // a Saturday
    expect(await asUser<DaySummary>(dev, "GET", "/time/day")).toMatchObject({ scheduled: false, status: "OFF", workMs: 0 });
    db().leaves.push({ id: 1, sprintId, userId: dev.id, date: "2026-11-06" });
    at("2026-11-06T06:30:00Z");
    expect(await asUser<DaySummary>(dev, "GET", "/time/day")).toMatchObject({ scheduled: false, workMs: 0 });
    expect(await asUser<DaySummary>(other, "GET", "/time/day")).toMatchObject({ scheduled: true, workMs: 2 * H });
  });

  it("the days report shows each person's day against the target; a non-admin sees only their own", async () => {
    at("2026-11-04T09:00:00Z"); // 14:30: 3.5 h
    const all = await asUser<{ rows: { userId: number; workMs: number; percent: number }[]; targetMs: number }>(admin, "GET", "/time/days", undefined, { from: "2026-11-04", to: "2026-11-04" });
    expect(all.targetMs).toBe(8 * H);
    expect(all.rows.filter((r) => r.workMs === 3.5 * H)).toHaveLength(3);
    const own = await asUser<{ rows: { userId: number }[] }>(dev, "GET", "/time/days", undefined, { from: "2026-11-04", to: "2026-11-04", userId: other.id });
    expect(own.rows.map((r) => r.userId)).toEqual([dev.id]);
  });

  it("splits a session at midnight into the right days", () => {
    process.env.KOINBX_TIMEZONE = "Asia/Kolkata";
    const days = perDay(Date.parse("2026-11-04T17:30:00Z"), Date.parse("2026-11-04T19:30:00Z")); // 23:00 to 01:00 in India
    expect([...days]).toEqual([["2026-11-04", 3_600_000], ["2026-11-05", 3_600_000]]);
    delete process.env.KOINBX_TIMEZONE;
  });
});
