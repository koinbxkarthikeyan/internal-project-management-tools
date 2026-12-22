import { beforeEach, describe, expect, it } from "vitest";
import { asUser, addItem, addSprint, addUser, freshDatabase, saved } from "../lib/localApi/testing/harness";
import type { DbItem, DbUser } from "../lib/localApi/db";

let ann: DbUser, bob: DbUser, cy: DbUser, task: DbItem;
type Out = { priority: string; userPriorities?: Record<string, string> };

beforeEach(() => {
  freshDatabase();
  ann = addUser("Ann", "SUPER_ADMIN");
  bob = addUser("Bob");
  cy = addUser("Cy");
  task = addItem({ type: "TASK", status: "OPEN", priority: "LOW", sprintId: addSprint(), assigneeIds: [] });
  saved();
  task.assigneeIds = [bob.id];
  saved();
});

describe("A priority an admin gives to a person on a task", () => {
  it("is for assigned people only, set by admins only, leaves the task priority alone, and each person sees only their own", async () => {
    const out = await asUser<Out>(ann, "PATCH", `/items/${task.id}/user-priority`, { userId: bob.id, priority: "CRITICAL" });
    expect([out.priority, out.userPriorities]).toEqual(["LOW", { [bob.id]: "CRITICAL" }]);
    await expect(asUser(ann, "PATCH", `/items/${task.id}/user-priority`, { userId: cy.id, priority: "HIGH" })).rejects.toMatchObject({ status: 400 });
    await expect(asUser(bob, "PATCH", `/items/${task.id}/user-priority`, { userId: bob.id, priority: "LOW" })).rejects.toMatchObject({ status: 403 });
    expect((await asUser<Out>(bob, "GET", `/items/${task.id}`)).userPriorities).toEqual({ [bob.id]: "CRITICAL" });
    expect((await asUser<Out>(cy, "GET", `/items/${task.id}`)).userPriorities).toBeUndefined();
    expect((await asUser<Out>(ann, "PATCH", `/items/${task.id}/user-priority`, { userId: bob.id, priority: "NOT_SET" })).userPriorities).toBeUndefined();
  });

  it("is held by one person at a time: giving it to another replaces the first", async () => {
    task.assigneeIds = [bob.id, cy.id];
    saved();
    await asUser(ann, "PATCH", `/items/${task.id}/user-priority`, { userId: bob.id, priority: "HIGH" });
    const out = await asUser<Out>(ann, "PATCH", `/items/${task.id}/user-priority`, { userId: cy.id, priority: "HIGH" });
    expect(out.userPriorities).toEqual({ [cy.id]: "HIGH" });
  });
});
