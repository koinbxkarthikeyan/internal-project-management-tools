import { beforeEach, describe, expect, it } from "vitest";
import { asUser, addItem, addSprint, addUser, freshDatabase, saved } from "../lib/localApi/testing/harness";
import { complete, db, type DbItem, type DbUser } from "../lib/localApi/db";

/** Backlog → Subtask → Ticket, and the conversion of the old Backlog → Ticket data. */
let boss: DbUser, task: DbItem;
type Out = { id: number; code?: string; type: string; sprintId?: number; ownerId?: number };

beforeEach(() => {
  freshDatabase();
  boss = addUser("Boss", "SUPER_ADMIN");
  task = addItem({ type: "TASK", status: "OPEN", sprintId: addSprint() });
  saved();
});

/** Tickets can be made only while their Subtask is Ready for QA. */
const readyForQa = (id: number, status: DbItem["status"] = "READY_FOR_QA") => { db().items.find((i) => i.id === id)!.status = status; saved(); };

const make = (data: Record<string, unknown>) => asUser<Out>(boss, "POST", "/items", { title: "T", ...data });

describe("Ticket details", () => {
  it("keeps its own dates, hours, labels and reporter, checked, and lets its creator change and delete it", async () => {
    const other = addUser("Maker");
    saved();
    const sub = await asUser<Out>(boss, "POST", `/items/${task.id}/tickets`, { title: "S" });
    readyForQa(sub.id);
    const t = await asUser<Out & { startDate: string; estimatedHours: number; labels: string[]; reporter: { id: number } }>(other, "POST", `/items/${sub.id}/tickets`, { title: "Tk", startDate: "2026-11-01", expectedDeadline: "2026-11-05", estimatedHours: 6, labels: ["ui", "UI", "api"] });
    expect([t.startDate, t.estimatedHours, t.labels, t.reporter.id]).toEqual(["2026-11-01", 6, ["ui", "api"], other.id]);
    await expect(asUser(other, "POST", `/items/${sub.id}/tickets`, { title: "Bad", startDate: "2026-11-09", expectedDeadline: "2026-11-05" })).rejects.toMatchObject({ status: 400 });
    await expect(asUser(other, "POST", `/items/${sub.id}/tickets`, { title: "Bad2", estimatedHours: -1 })).rejects.toMatchObject({ status: 400 });
    const edited = await asUser<Out & { estimatedHours: number }>(other, "PATCH", `/items/${t.id}/ticket`, { estimatedHours: 8 });
    expect(edited.estimatedHours).toBe(8);
    await asUser(other, "DELETE", `/items/${t.id}`);
  });
});

describe("Ticket creation follows the Subtask's status", () => {
  it("is refused before Ready for QA and once the Subtask moves on, and the earlier Tickets stay", async () => {
    const sub = await asUser<Out>(boss, "POST", `/items/${task.id}/tickets`, { title: "Gate" });
    await expect(asUser(boss, "POST", `/items/${sub.id}/tickets`, { title: "Too early" })).rejects.toMatchObject({ status: 409 });
    await expect(make({ type: "TICKET", parentId: sub.id, title: "Too early" })).rejects.toMatchObject({ status: 409 });
    readyForQa(sub.id);
    const a = await asUser<Out>(boss, "POST", `/items/${sub.id}/tickets`, { title: "One" });
    await asUser<Out>(boss, "POST", `/items/${sub.id}/tickets`, { title: "Two" });
    readyForQa(sub.id, "IN_PROGRESS");
    await expect(asUser(boss, "POST", `/items/${sub.id}/tickets`, { title: "Three" })).rejects.toMatchObject({ status: 409 });
    const { tickets: kept } = await asUser<{ tickets: Out[] }>(boss, "GET", `/items/${sub.id}/tickets`);
    expect(kept.map((t) => t.id)).toContain(a.id);
    expect(kept).toHaveLength(2);
  });
});

describe("Ready for QA Subtasks quick list", () => {
  it("lists the Subtasks in Ready for QA, follows them in and out, and shows non-QA people only their own", async () => {
    const dev = addUser("Dev");
    const stranger = addUser("Stranger");
    saved();
    const a = await asUser<Out>(boss, "POST", `/items/${task.id}/tickets`, { title: "A", assigneeIds: [dev.id] });
    const b = await asUser<Out>(boss, "POST", `/items/${task.id}/tickets`, { title: "B" });
    const ids = async (u: DbUser) => (await asUser<{ subtasks: Out[] }>(u, "GET", "/items/qa-subtasks")).subtasks.map((s) => s.id);
    expect(await ids(boss)).toEqual([]);
    readyForQa(a.id); readyForQa(b.id);
    expect((await ids(boss)).sort()).toEqual([a.id, b.id].sort());
    expect(await ids(dev)).toEqual([a.id]);
    expect(await ids(stranger)).toEqual([]);
    readyForQa(a.id, "IN_PROGRESS");
    expect(await ids(boss)).toEqual([b.id]);
  });
});

describe("Subtask and Ticket levels", () => {
  it("makes Subtasks inside a Backlog item, and Tickets only inside a Subtask (inheriting its sprint)", async () => {
    const sub = await asUser<Out>(boss, "POST", `/items/${task.id}/tickets`, { title: "First subtask" });
    expect(sub.type).toBe("SUBTASK");
    expect(sub.code).toBe("SUB-001");
    readyForQa(sub.id);
    const t = await make({ type: "TICKET", parentId: sub.id, title: "A ticket" });
    expect(t.code).toBe("TKT-001");
    expect(t.sprintId).toBe(task.sprintId);
    await expect(make({ type: "TICKET", parentId: task.id })).rejects.toMatchObject({ status: 400 });
    await expect(make({ type: "TICKET" })).rejects.toMatchObject({ status: 400 });
    await expect(make({ type: "SUBTASK", parentId: sub.id })).rejects.toMatchObject({ status: 400 });
  });

  it("converts old Tickets into Subtasks with the same record, new codes and no copies", () => {
    const stored = JSON.parse(JSON.stringify(db()));
    stored.seq = { ...stored.seq };
    delete stored.seq.subtask;
    stored.items.push({ ...task, id: 50, type: "TICKET", code: "TKT-007", title: "Old one", parentId: task.id, activity: [] }, { ...task, id: 51, type: "TICKET", code: "TKT-009", title: "Old two", parentId: task.id, activity: [] });
    const out = complete(stored);
    const subs = out.items.filter((i) => i.type === "SUBTASK");
    expect(subs.map((i) => [i.id, i.code, i.parentId])).toEqual([[50, "SUB-001", task.id], [51, "SUB-002", task.id]]);
    expect(out.items.filter((i) => i.type === "TICKET")).toEqual([]);
    expect(out.items).toHaveLength(db().items.length + 2);
    expect(out.seq.subtask).toBe(2);
    expect(complete(JSON.parse(JSON.stringify(out))).items.filter((i) => i.type === "SUBTASK")).toHaveLength(2);
  });
});
