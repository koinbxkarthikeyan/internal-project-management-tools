import { beforeEach, describe, expect, it } from "vitest";
import { asUser, addItem, addSprint, addUser, freshDatabase, saved } from "../lib/localApi/testing/harness";
import type { DbItem, DbUser } from "../lib/localApi/db";

/** Once a task or Subtask is in Testing, everyone who works on it may take it on to Done; before that (Ready for QA) they may not, and people with no part in it never may. */
let lead: DbUser, dev: DbUser, outsider: DbUser, sprintId: number;
const done = (who: DbUser, item: DbItem) => asUser(who, "PATCH", `/items/${item.id}/status`, { status: "COMPLETED", details: "all checked" });

beforeEach(() => {
  freshDatabase();
  lead = addUser("Lead");
  dev = addUser("Dev");
  outsider = addUser("Outsider");
  sprintId = addSprint();
});

describe("Testing to Done", () => {
  it("is allowed to a task's Lead and assigned users", async () => {
    const a = addItem({ type: "TASK", status: "TESTING", sprintId, leadId: lead.id, assigneeIds: [dev.id] });
    const b = addItem({ type: "TASK", status: "TESTING", sprintId, leadId: lead.id, assigneeIds: [dev.id] });
    saved();
    await expect(done(lead, a)).resolves.toBeTruthy();
    await expect(done(dev, b)).resolves.toBeTruthy();
  });

  it("is allowed to a Subtask's assignee", async () => {
    const task = addItem({ type: "TASK", status: "TESTING", sprintId });
    const t = addItem({ type: "SUBTASK", status: "TESTING", sprintId, parentId: task.id, code: "SUB-001", assigneeIds: [dev.id] });
    saved();
    await expect(done(dev, t)).resolves.toBeTruthy();
    await expect(done(outsider, t)).rejects.toMatchObject({ status: 403 });
  });

  it("is refused to people with no part in the task, and before it is in Testing", async () => {
    const testing = addItem({ type: "TASK", status: "TESTING", sprintId, leadId: lead.id, assigneeIds: [dev.id] });
    const waiting = addItem({ type: "TASK", status: "READY_FOR_QA", sprintId, leadId: lead.id, assigneeIds: [dev.id] });
    saved();
    await expect(done(outsider, testing)).rejects.toMatchObject({ status: 403 });
    await expect(done(dev, waiting)).rejects.toMatchObject({ status: 403 });
  });
});
