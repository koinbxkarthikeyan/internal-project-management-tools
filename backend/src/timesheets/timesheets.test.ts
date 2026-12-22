import { beforeEach, describe, expect, it } from "vitest";
import { asUser, addItem, addUser, freshDatabase, saved } from "../lib/localApi/testing/harness";
import type { DbUser } from "../lib/localApi/db";

/** The Team Daily Timesheet: everyone posts and changes their own daily updates; admins see the whole team's. */
let me: DbUser, other: DbUser, admin: DbUser;

beforeEach(() => {
  freshDatabase();
  me = addUser("Me");
  other = addUser("Other");
  admin = addUser("Admin", "ADMIN");
  saved();
});

type Line = { id: number; userId: number; date: string; description: string; status: string };
const add = (who: DbUser, data: Record<string, unknown> = {}) => asUser<Line>(who, "POST", "/timesheets", { date: "2026-11-04", description: "Built the filter", ...data });
const list = (who: DbUser, query: Record<string, unknown> = {}) => asUser<{ entries: Line[]; members: { id: number }[]; canViewTeam: boolean }>(who, "GET", "/timesheets", undefined, { from: "2026-11-01", to: "2026-11-30", ...query });
const status = (p: Promise<unknown>, code: number) => expect(p).rejects.toMatchObject({ status: code });

describe("daily timesheet", () => {
  it("keeps one update a day with any number of tasks, and a new day starts a new one", async () => {
    const [a, b] = [addItem({ type: "FEATURE", status: "TODO" }), addItem({ type: "FEATURE", status: "TODO" })];
    saved();
    const first = await add(me, { itemIds: [a.id, b.id] });
    expect(await asUser<{ entries: { items: unknown[] }[] }>(me, "GET", "/timesheets", undefined, { from: "2026-11-01", to: "2026-11-30", itemId: b.id }).then((r) => r.entries[0].items)).toHaveLength(2);
    await status(add(me, { date: "2026-11-02", itemIds: [99999] }), 400);
    await status(add(me, { description: "Again" }), 409);
    await add(me, { date: "2026-11-03", status: "COMPLETED" });
    expect((await list(me)).entries.map((e) => e.status)).toEqual(["COMPLETED", "IN_PROGRESS"]);
    const next = await asUser<Line>(me, "PATCH", `/timesheets/${first.id}`, { description: "Updated", itemIds: [a.id] });
    expect(next.description).toBe("Updated");
    await status(asUser(me, "PATCH", `/timesheets/${first.id}`, { date: "2026-11-03" }), 409);
  });

  it("anyone who works on a weekend may post that day's update (Saturday 2026-10-31, Sunday 2026-11-01)", async () => {
    expect((await add(me, { date: "2026-10-31" })).date).toBe("2026-10-31");
    expect((await add(other, { date: "2026-11-01" })).date).toBe("2026-11-01");
    expect((await list(me, { from: "2026-10-31", to: "2026-11-01" })).entries.map((e) => e.date)).toEqual(["2026-10-31"]);
  });

  it("refuses a missing description, a wrong status and a future day", async () => {
    await status(add(me, { description: " " }), 400);
    await status(add(me, { status: "NOPE" }), 400);
    await status(add(me, { date: "2999-01-01" }), 400);
  });

  it("shows a member only their own updates, and the whole team to an admin (who can pick one person)", async () => {
    await add(me);
    await add(other);
    const mine = await list(me, { userId: other.id });
    expect(mine.entries.map((e) => e.userId)).toEqual([me.id]);
    expect(mine.canViewTeam).toBe(false);
    const all = await list(admin);
    expect(all.entries.map((e) => e.userId).sort()).toEqual([me.id, other.id].sort());
    expect(all.canViewTeam).toBe(true);
    expect((await list(admin, { userId: other.id })).entries).toHaveLength(1);
  });

  it("lets people change and delete only their own updates", async () => {
    const line = await add(me);
    await status(asUser(other, "PATCH", `/timesheets/${line.id}`, { description: "x" }), 403);
    await status(asUser(admin, "DELETE", `/timesheets/${line.id}`), 403);
    const changed = await asUser<Line>(me, "PATCH", `/timesheets/${line.id}`, { description: "Done it", status: "COMPLETED" });
    expect([changed.description, changed.status]).toEqual(["Done it", "COMPLETED"]);
    await asUser(me, "DELETE", `/timesheets/${line.id}`);
    expect((await list(me)).entries).toEqual([]);
  });
});
