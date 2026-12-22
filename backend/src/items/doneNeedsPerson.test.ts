import { beforeEach, describe, expect, it } from "vitest";
import { asUser, addItem, addUser, freshDatabase, saved } from "../lib/localApi/testing/harness";
import { db } from "../lib/localApi/db";

describe("marking a task Done", () => {
  beforeEach(() => freshDatabase());

  it("is refused while nobody is assigned, and allowed once someone is", async () => {
    const admin = addUser("Admin", "ADMIN");
    const dev = addUser("Dev", "USER");
    const task = addItem({ type: "TASK", status: "IN_PROGRESS", sprintId: null, leadId: null, assigneeIds: [] });
    saved();
    await expect(asUser(admin, "PATCH", `/items/${task.id}`, { status: "COMPLETED" })).rejects.toThrow(/Assign a Lead or a user/);
    expect(db().items.find((i) => i.id === task.id)!.status).toBe("IN_PROGRESS");
    // Assigning in the same edit counts.
    await asUser(admin, "PATCH", `/items/${task.id}`, { status: "COMPLETED", assigneeIds: [dev.id] });
    expect(db().items.find((i) => i.id === task.id)!.status).toBe("COMPLETED");
  });
});
