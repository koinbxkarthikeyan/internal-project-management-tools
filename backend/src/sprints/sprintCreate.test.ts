import { beforeEach, describe, expect, it } from "vitest";
import { asUser, addItem, addSprint, addUser, freshDatabase, saved } from "../lib/localApi/testing/harness";
import { db } from "../lib/localApi/db";

describe("creating a sprint", () => {
  beforeEach(() => freshDatabase());

  it("moves the unfinished Backlog tasks into it, and leaves Done, hidden and other sprints' tasks", async () => {
    const admin = addUser("Admin", "ADMIN");
    const old = addSprint();
    const open = addItem({ type: "TASK", status: "IN_PROGRESS", sprintId: null });
    const done = addItem({ type: "TASK", status: "COMPLETED", sprintId: null });
    const hidden = addItem({ type: "TASK", status: "OPEN", sprintId: null, hidden: true });
    const inOld = addItem({ type: "TASK", status: "IN_PROGRESS", sprintId: old });
    saved();
    const sprint = (await asUser(admin, "POST", "/sprints", { name: "Sprint 2", startDate: "2099-01-01" })) as { id: number };
    const item = (i: { id: number }) => db().items.find((x) => x.id === i.id)!;
    expect(item(open).sprintId).toBe(sprint.id);
    expect(item(done).sprintId).toBeNull();
    expect(item(hidden).sprintId).toBeNull();
    expect(item(inOld).sprintId).toBe(old);
  });
});

describe("closing the only sprint", () => {
  it("creates and starts a new sprint and carries the unfinished tasks into it", async () => {
    freshDatabase();
    const admin = addUser("Admin", "ADMIN");
    const s1 = addSprint();
    const open = addItem({ type: "TASK", status: "IN_PROGRESS", sprintId: s1 });
    saved();
    await asUser(admin, "POST", `/sprints/${s1}/close`, {});
    const next = db().sprints.find((s) => s.id !== s1)!;
    expect(next).toMatchObject({ name: "Sprint 2", status: "ACTIVE", startDate: "2026-11-04", endDate: "2026-11-10" });
    // The same task moves into the new sprint: no copy is made.
    expect(db().items.filter((i) => i.id === open.id)).toHaveLength(1);
    expect(db().items.find((i) => i.id === open.id)!.sprintId).toBe(next.id);
    expect(db().items.some((i) => i.carriedFromId === open.id)).toBe(false);
  });
});

describe("closing a sprint with a Backlog item that has Subtasks and Tickets", () => {
  it("carries the item, its Subtasks and their Tickets to the next sprint together", async () => {
    freshDatabase();
    const admin = addUser("Admin", "ADMIN");
    const older = addSprint();
    const s1 = addSprint();
    addSprint();
    const task = addItem({ type: "TASK", status: "IN_PROGRESS", sprintId: s1 });
    // The Subtask was left behind in an older sprint, the Ticket is in the right one.
    const sub = addItem({ type: "SUBTASK", status: "TODO", sprintId: older, parentId: task.id });
    const ticket = addItem({ type: "TICKET", status: "TODO", sprintId: s1, parentId: sub.id });
    saved();
    await asUser(admin, "POST", `/sprints/${s1}/close`, {});
    const next = db().items.find((i) => i.id === task.id)!.sprintId;
    expect(next).not.toBe(s1);
    expect([sub, ticket].map((i) => db().items.find((x) => x.id === i.id)!.sprintId)).toEqual([next, next]);
  });
});
