import { isQaTeam } from "../lib/auth/qaTeam";
import { syncTimer, timeOf } from "../timetracking/timeTracking";
import { recordAudit } from "../audit/audit";
import { db, nextId, save, type DbItem, type DbUser } from "../lib/localApi/db";
import { clean, codeOf, findItem, isAdminUser, isQaUser, isSprintClosed, logActivity, nowISO, num, requireAdmin, requireUser, str, todayISO, userRef, type Req, type Rec } from "../lib/localApi/core";
import { fail } from "../lib/localApi/errors";
import { deleteFile } from "../lib/localApi/blobStore";
import { followers, notify } from "../notifications/notifications.handlers";

// ---------- what a task looks like to the screens ----------

const CREATE_STATUSES = ["OPEN", "IN_PROGRESS", "READY_FOR_QA"];
const STATUS_LABEL: Record<string, string> = { OPEN: "To Do", IN_PROGRESS: "In progress", READY_FOR_QA: "Ready for QA", TESTING: "Testing", BLOCKED: "Blocked", ON_HOLD: "On hold", COMPLETED: "Done" };
const label = (status: string) => STATUS_LABEL[status] ?? status;

/** The priorities an admin gave to the people on a task: all of them for an admin, only the signed-in person's own for anyone else. */
const userPrioritiesOut = (i: DbItem, me: DbUser): Rec => {
  // Only for people still assigned: taking someone off the task hides what they were given.
  const all = Object.fromEntries(Object.entries(i.userPriority ?? {}).filter(([id]) => i.assigneeIds.includes(Number(id))));
  const shown = isAdminUser(me) ? all : me.id in all ? { [me.id]: all[me.id] } : {};
  return Object.keys(shown).length ? { userPriorities: shown } : {};
};

export function itemOut(i: DbItem, me: DbUser, withActivity = false): Rec {
  const d = db();
  const sprint = i.sprintId == null ? undefined : d.sprints.find((s) => s.id === i.sprintId);
  const owner = i.ownerId == null ? undefined : d.owners.find((o) => o.id === i.ownerId);
  const parent = i.parentId == null ? undefined : d.items.find((p) => p.id === i.parentId);
  const readOnly = sprint?.status === "CLOSED";
  return {
    id: i.id,
    code: codeOf(i),
    time: timeOf(i),
    ...(i.type !== "TICKET" ? { ticketStats: ticketStats(i.id) } : {}),
    ...(i.type === "SUBTASK" ? { workType: i.workType ?? "TASK" } : {}),
    title: i.title,
    ...(i.description ? { description: i.description } : {}),
    ...(i.notes ? { notes: i.notes } : {}),
    priority: i.priority,
    ...userPrioritiesOut(i, me),
    type: i.type,
    status: i.status,
    ...(owner ? { ownerId: owner.id, owner: { id: owner.id, name: owner.name } } : {}),
    ...(sprint ? { sprintId: sprint.id, sprint: { id: sprint.id, name: sprint.name } } : {}),
    ...(i.podId != null ? { podId: i.podId } : {}),
    ...(i.leadId != null && userRef(i.leadId) ? { leadId: i.leadId, lead: userRef(i.leadId) } : {}),
    assignees: i.assigneeIds.flatMap((id) => userRef(id) ?? []),
    expectedDeadline: i.expectedDeadline ?? null,
    ...(i.type === "TICKET"
      ? { startDate: i.startDate ?? null, estimatedHours: i.estimatedHours ?? null, labels: i.labels ?? [], ...(userRef(i.reporterId ?? i.createdById) ? { reporter: userRef(i.reporterId ?? i.createdById) } : {}) }
      : {}),
    leadDeadline: i.leadDeadline ?? null,
    ...(i.readyForQaDate ? { readyForQaDate: i.readyForQaDate } : {}),
    completedAt: i.completedAt ?? null,
    ...(i.reopenedAt ? { reopenedAt: i.reopenedAt } : {}),
    ...(i.completedFrom ? { completedFrom: i.completedFrom } : {}),
    hidden: !!i.hidden,
    ...(parent ? { parentId: parent.id, parentCode: codeOf(parent), parentTitle: parent.title } : {}),
    ...(i.carriedFromId != null ? { carriedFromId: i.carriedFromId } : {}),
    history: { sprintIds: i.historySprintIds.length ? i.historySprintIds : i.sprintId != null ? [i.sprintId] : [] },
    createdAt: i.createdAt,
    updatedAt: i.updatedAt,
    ...(userRef(i.createdById) ? { createdBy: userRef(i.createdById) } : {}),
    // Created By Team stays as it was at creation (older records fall back to the creator's current team); Assigned Team follows the assignee's team now, so it changes when the Subtask is reassigned.
    ...(i.createdById != null ? { createdByTeam: i.createdByTeam !== undefined ? i.createdByTeam : (d.users.find((u) => u.id === i.createdById)?.team ?? null) } : {}),
    // (A task with no assigned user falls back to its Lead's team, so tasks can be grouped by team too.)
    ...(i.assigneeIds.length || (i.type !== "SUBTASK" && i.leadId != null) ? { assignedTeam: d.users.find((u) => u.id === (i.assigneeIds[0] ?? i.leadId))?.team ?? null } : {}),
    ...(userRef(i.updatedById) ? { updatedBy: userRef(i.updatedById) } : {}),
    commentCount: d.comments.filter((c) => c.itemId === i.id).length,
    readOnly,
    canLeadEdit: !readOnly && i.leadId === me.id,
    ...(withActivity ? { activity: i.activity.map((a) => ({ id: a.id, text: a.text, createdAt: a.createdAt, ...(userRef(a.userId) ? { user: userRef(a.userId) } : {}), ...(a.reopen ? { reopen: a.reopen } : {}) })) } : {}),
  };
}

const byNewest = (a: DbItem, b: DbItem) => b.id - a.id;

export function list({ query }: Req) {
  const me = requireUser();
  const hidden = query.hidden === true || query.hidden === "true";
  const page = Math.max(1, num(query.page) ?? 1);
  const limit = Math.min(200, Math.max(1, num(query.limit) ?? 10));
  // Subtasks are not rows of the Backlog: they live inside their task (see `tickets`).
  const all = db().items.filter((i) => !!i.hidden === hidden && isRow(i)).sort(byNewest);
  return { items: all.slice((page - 1) * limit, page * limit).map((i) => itemOut(i, me)), total: all.length, page, limit };
}

/**
 * The tasks a person works with: those they lead, those they are assigned to, and those nobody is on yet. Only Backlog tasks are listed: a Subtask is never a row
 * of its own here. A task that holds a Subtask assigned to the person is listed under "assigned", so they can reach that Subtask through it; the Subtasks themselves
 * come separately (`tickets`), for opening one by its code.
 */
export function mine() {
  const me = requireUser();
  const visible = db().items.filter((i) => !i.hidden).sort(byNewest);
  const tasks = visible.filter(isRow);
  const myTickets = visible.filter((i) => (i.type === "SUBTASK" || i.type === "TICKET") && i.assigneeIds.includes(me.id));
  const parents = new Set(myTickets.flatMap((t) => (t.parentId == null ? [] : [rootOf(t).id])));
  return {
    lead: tasks.filter((i) => i.leadId === me.id).map((i) => itemOut(i, me)),
    assigned: tasks.filter((i) => i.assigneeIds.includes(me.id) || parents.has(i.id)).map((i) => itemOut(i, me)),
    unassigned: tasks.filter((i) => i.leadId == null && i.assigneeIds.length === 0).map((i) => itemOut(i, me)),
    tickets: myTickets.map((i) => itemOut(i, me)),
  };
}

export const get = ({ params }: Req) => itemOut(findItem(params.id), requireUser(), true);

// ---------- Bug and Subtask hierarchy ----------

const TOP_LEVEL = ["FEATURE", "ENHANCEMENT", "TASK", "TECH_DEBT"];
const TYPES = [...TOP_LEVEL, "BUG", "SUBTASK", "TICKET"];
const WORK_TYPES = [...TOP_LEVEL, "BUG"];
/** Rows of the Backlog are tasks and Bugs: a Subtask or a Ticket lives inside its task and is never a row of its own. */
const isRow = (i: Pick<DbItem, "type">) => i.type !== "SUBTASK" && i.type !== "TICKET";
const typeName = (t: string) => t.toLowerCase().replace(/_/g, " ");

/**
 * Backlog task, then Subtask, then Ticket. A top-level task has no parent; a Bug may sit under a top-level task; a Subtask sits under a task (or a Bug) and
 * holds only Tickets; a Ticket sits only under a Subtask and holds nothing. A task that has children keeps a type that can hold them.
 */
function checkHierarchy(item: Pick<DbItem, "id" | "type" | "parentId">) {
  const d = db();
  const parent = item.parentId == null ? undefined : d.items.find((p) => p.id === item.parentId);
  if (item.parentId != null && !parent) fail(400, "The parent task doesn't exist.");
  if (parent && parent.id === item.id) fail(400, "A task can't be its own parent.");
  if (TOP_LEVEL.includes(item.type) && parent) fail(400, `A ${typeName(item.type)} is a top-level task and can't have a parent.`);
  if (item.type === "BUG" && parent && !TOP_LEVEL.includes(parent.type)) fail(400, "A Bug can only sit under a Feature, Enhancement, Task or Tech Debt.");
  if (item.type === "SUBTASK") {
    if (!parent) fail(400, "A Subtask needs a Backlog item as its parent.");
    if (parent && (parent.type === "SUBTASK" || parent.type === "TICKET")) fail(400, "A Subtask can only sit under a Backlog item.");
  }
  if (item.type === "TICKET") {
    if (!parent) fail(400, "A Ticket must be created inside a Subtask.");
    if (parent && parent.type !== "SUBTASK") fail(400, "A Ticket can only sit inside a Subtask, not directly under a Backlog item.");
  }
  const children = d.items.filter((c) => c.parentId === item.id);
  if (item.type === "TICKET" && children.length) fail(400, "A Ticket can't have child tasks.");
  if (item.type === "SUBTASK" && children.some((c) => c.type !== "TICKET")) fail(400, "A Subtask can only hold Tickets.");
  if (item.type === "BUG" && children.some((c) => c.type !== "SUBTASK")) fail(400, "A Bug can only hold Subtasks.");
  if (TOP_LEVEL.includes(item.type) && children.some((c) => c.type !== "BUG" && c.type !== "SUBTASK")) fail(400, "Only Bugs and Subtasks can sit under this task.");
}

// ---------- reading a request body ----------

const PRIORITIES = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "NOT_SET"];
const STATUSES = Object.keys(STATUS_LABEL);

const enumOf = (v: unknown, allowed: string[], what: string): string => {
  const x = String(v ?? "").toUpperCase();
  if (!allowed.includes(x)) fail(400, `Choose a valid ${what}.`);
  return x;
};
/** A Ticket's own fields from a request body (only those given), checked: start date, due date (`expectedDeadline`), estimated hours, labels, reporter. */
function ticketFields(data: Rec, base?: DbItem): Partial<DbItem> {
  const out: Partial<DbItem> = {};
  if (data.startDate !== undefined) out.startDate = dateOf(data.startDate);
  if (data.estimatedHours !== undefined) {
    const raw = data.estimatedHours;
    const hours = raw === null || raw === "" ? null : Number(raw);
    if (hours !== null && (!Number.isFinite(hours) || hours < 0 || hours > 10000)) fail(400, "Enter the estimated hours as a number from 0 to 10000.");
    out.estimatedHours = hours;
  }
  if (data.labels !== undefined) {
    const list = Array.isArray(data.labels) ? data.labels.map((l) => clean(l)).filter(Boolean) : [];
    if (list.some((l) => l.length > 30) || new Set(list.map((l) => l.toLowerCase())).size > 10) fail(400, "Use up to 10 labels of at most 30 characters.");
    out.labels = list.filter((l, i) => list.findIndex((x) => x.toLowerCase() === l.toLowerCase()) === i);
  }
  if (data.reporterId !== undefined) {
    const id = idOrNull(data.reporterId);
    if (id !== null && !db().users.some((u) => u.id === id)) fail(400, "That reporter doesn't exist.");
    out.reporterId = id;
  }
  const start = out.startDate !== undefined ? out.startDate : (base?.startDate ?? null);
  const due = data.expectedDeadline !== undefined ? dateOf(data.expectedDeadline) : (base?.expectedDeadline ?? null);
  if (start && due && start > due) fail(400, "The due date can't be before the start date.");
  return out;
}

const dateOf = (v: unknown): string | null => {
  if (v === null || v === "" || v === undefined) return null;
  const s = String(v).slice(0, 10);
  if (Number.isNaN(Date.parse(s))) fail(400, "Enter a valid date.");
  return s;
};
const idOrNull = (v: unknown): number | null => (v === null || v === "" || v === undefined ? null : Number(v));

function checkRefs(item: Pick<DbItem, "ownerId" | "sprintId" | "podId" | "leadId" | "assigneeIds">) {
  const d = db();
  if (item.ownerId != null && !d.owners.some((o) => o.id === item.ownerId)) fail(400, "That owner doesn't exist.");
  if (item.sprintId != null && !d.sprints.some((s) => s.id === item.sprintId)) fail(400, "That sprint doesn't exist.");
  if (item.podId != null && !d.pods.some((p) => p.id === item.podId)) fail(400, "That POD doesn't exist.");
  if (item.leadId != null && !d.users.some((u) => u.id === item.leadId)) fail(400, "That lead doesn't exist.");
  if (item.assigneeIds.some((id) => !d.users.some((u) => u.id === id))) fail(400, "One of the assigned users doesn't exist.");
}

/** The next Subtask code, SUB-001, SUB-002, ... (counted separately from the other tasks' BLG codes). */
export const subtaskCode = () => `SUB-${String(++db().seq.subtask).padStart(3, "0")}`;
/** The next Ticket code, TKT-001, TKT-002, ... (a Ticket is the level under a Subtask). */
export const ticketCode = () => `TKT-${String(++db().seq.ticket).padStart(3, "0")}`;

const CLOSED = "That sprint is closed, so its tasks can only be viewed.";

// ---------- create ----------

export function createItem(data: Rec, me: DbUser): DbItem {
  const title = clean(data.title);
  if (!title) fail(400, "Enter a title.");
  const type = data.type === undefined ? "TASK" : enumOf(data.type, TYPES, "type");
  // A Ticket takes its Backlog item's owner and its Subtask's sprint and POD: it is created inside the Subtask and stays with it.
  const home = type === "TICKET" && data.parentId != null ? db().items.find((p) => p.id === Number(data.parentId) && p.type === "SUBTASK") : undefined;
  if (type === "TICKET" && !home) fail(400, "A Ticket must be created inside a Subtask.");
  // Tickets are made once the Subtask is with QA; if it moves on, no new ones can be made (the ones already made stay).
  if (home && home.status !== "READY_FOR_QA" && home.status !== "TESTING") fail(409, "Tickets can only be created while the Subtask is Ready for QA or Testing.");
  const sprintId = home ? (home.sprintId ?? null) : idOrNull(data.sprintId);
  if (isSprintClosed(sprintId)) fail(400, CLOSED);
  const item: DbItem = {
    id: nextId("item"),
    ...(type === "SUBTASK" ? { code: subtaskCode() } : type === "TICKET" ? { code: ticketCode() } : {}),
    title,
    ...(str(data.description) ? { description: String(data.description) } : {}),
    ...(str(data.notes) ? { notes: String(data.notes) } : {}),
    priority: data.priority === undefined ? "NOT_SET" : enumOf(data.priority, PRIORITIES, "priority"),
    type,
    // A new task starts To Do, or In progress / Ready for QA when the form or the upload chose it. A Subtask always starts To Do (createTicket sets its own).
    status: type !== "SUBTASK" && CREATE_STATUSES.includes(String(data.status)) ? (String(data.status) as DbItem["status"]) : "OPEN",
    ownerId: home ? (home.ownerId ?? null) : idOrNull(data.ownerId),
    sprintId,
    podId: sprintId == null ? null : home ? (home.podId ?? null) : idOrNull(data.podId),
    leadId: idOrNull(data.leadId),
    assigneeIds: Array.isArray(data.assigneeIds) ? [...new Set(data.assigneeIds.map(Number))] : [],
    expectedDeadline: dateOf(data.expectedDeadline),
    leadDeadline: null,
    parentId: idOrNull(data.parentId),
    ...(type === "TICKET" ? { ...ticketFields(data), reporterId: data.reporterId !== undefined ? idOrNull(data.reporterId) : me.id } : {}),
    hidden: false,
    historySprintIds: sprintId == null ? [] : [sprintId],
    createdAt: nowISO(),
    updatedAt: nowISO(),
    createdById: me.id,
    createdByTeam: me.team ?? null,
    updatedById: me.id,
    activity: [],
  };
  checkRefs(item);
  checkHierarchy(item);
  logActivity(item, item.status === "OPEN" ? "Created" : `Created in ${label(item.status)}`, me.id);
  if (item.status === "READY_FOR_QA") item.readyForQaDate = todayISO();
  db().items.push(item);
  syncTimer(item, me.id);
  // Only the people the new task or Subtask is actually assigned to (its Lead and Assigned Users) are told: never someone just because it was made under their task.
  notify(item, "task.assigned", me, [item.leadId, ...item.assigneeIds], [{ field: "Assigned", to: "you" }], item.type === "SUBTASK" ? "assigned this Subtask to you" : undefined);
  // A task created already Ready for QA tells every QA team member, as moving a task there does.
  if (item.status === "READY_FOR_QA") notify(item, "task.status_changed", me, qaTeamIds(), [{ field: "Status", to: "Ready for QA" }], "Created in Ready for QA");
  return item;
}

export function create({ data }: Req) {
  const me = requireAdmin();
  const item = createItem(data, me);
  save();
  return itemOut(item, me, true);
}

// ---------- change ----------

/** Applies the status rules and records the new state; returns whether it changed. */
function applyStatus(item: DbItem, status: string, me: DbUser, pending?: { assigneeIds?: unknown; leadId?: unknown }): boolean {
  const next = enumOf(status, STATUSES, "status");
  if (next === item.status) return false;
  // Nothing is Done without someone who worked on it: a task needs a Lead or an Assigned User, a Subtask an Assigned User. (An edit that sets both at once counts the new people.)
  if (next === "COMPLETED") {
    const ids = Array.isArray(pending?.assigneeIds) ? (pending.assigneeIds as unknown[]) : item.assigneeIds;
    const lead = pending?.leadId !== undefined ? idOrNull(pending.leadId) : item.leadId;
    if (ids.length === 0 && (item.type === "SUBTASK" || lead == null)) fail(400, `Assign ${item.type === "SUBTASK" ? "a user to this Subtask" : "a Lead or a user to this task"} before marking it Done.`);
  }
  // Once a task or Subtask is in Testing, everyone who works on it (a task's Lead and assigned users, a Subtask's assignee and creator) may take it on to Done.
  const finishing = item.status === "TESTING" && next === "COMPLETED" && canWork(item, me);
  // A Subtask: its creator, QA and the admins may set any status. Everyone else on it hands it to QA (Ready for QA) and, once it is with QA (Ready for QA, Testing, Done), cannot move it on.
  if (!finishing && item.type === "SUBTASK" && !isAdminUser(me) && !isQaUser(me) && item.createdById !== me.id) {
    if (inQa(item) || item.status === "COMPLETED") fail(403, "This Subtask is with QA: only QA, an admin or the person who created it can move it on.");
    if (next === "TESTING" || next === "COMPLETED") fail(403, "Only QA, an admin or the person who created this Subtask can put it into Testing or mark it Done.");
    // On a Subtask that QA created, the people it is assigned to cannot set Blocked or On hold either (they hand it back with Ready for QA).
    if ((next === "BLOCKED" || next === "ON_HOLD") && isQaTeam(item.createdByTeam)) fail(403, "On a Subtask created by QA you can set To Do, In progress or Ready for QA. Only QA, an admin or its creator can set Blocked or On hold.");
  }
  // Only QA (and the admins) take a task into Testing.
  // (A Subtask's own people may put the Subtask into Testing too; only Done is held back for QA, the admins and the Subtask's creator.)
  if (next === "TESTING" && item.type !== "SUBTASK" && !isAdminUser(me) && !isQaUser(me)) fail(403, "Only QA, a Super Admin or an enabled Admin can put a task into Testing.");
  // QA completes the testing of what was handed to them; nobody else but an admin can mark a task Done.
  // (A Subtask's own creator may also finish it: their own Subtask, not anyone else's.)
  if (next === "COMPLETED" && !finishing && !isAdminUser(me) && !(isQaUser(me) && (inQa(item) || item.type === "SUBTASK")) && !(item.type === "SUBTASK" && item.createdById === me.id)) fail(403, "Only a Super Admin, an enabled Admin, or QA (for a task that is Ready for QA, or a Subtask) can mark a task Done, and whoever works on it once it is in Testing.");
  const was = item.status;
  item.status = next;
  syncTimer(item, me.id);
  // Completing stamps today. Reopening keeps the completion details (the date stays as the last time it was completed) and notes the day it was reopened; the
  // status history in the task's activity is never touched.
  if (next === "COMPLETED") {
    item.completedAt = todayISO();
    item.completedFrom = was;
  }
  else if (was === "COMPLETED") item.reopenedAt = todayISO();
  // Entering Ready for QA stamps today's date; any other move leaves the date as it was (it changes only when the task enters Ready for QA again).
  if (next === "READY_FOR_QA") item.readyForQaDate = todayISO();
  return true;
}

/** Everyone in the QA team: told when a task is handed to them. */
const qaTeamIds = () => db().users.filter(isQaUser).map((u) => u.id);

/** In the QA team's hands: handed over (Ready for QA) or being tested. */
const inQa = (item: Pick<DbItem, "status">) => item.status === "READY_FOR_QA" || item.status === "TESTING";

const touch = (item: DbItem, me: DbUser) => {
  item.updatedAt = nowISO();
  item.updatedById = me.id;
};

export function update({ params, data }: Req) {
  const me = requireAdmin();
  const item = findItem(params.id);
  if (isSprintClosed(item.sprintId)) fail(403, CLOSED);
  const before = { ...item, assigneeIds: [...item.assigneeIds] };
  const changed: string[] = [];
  /** Applies one field when it differs from what is stored, and remembers its name for the activity line. */
  const set = (field: string, differs: boolean, apply: () => void) => {
    if (!differs) return;
    apply();
    changed.push(field);
  };
  const text = (v: unknown) => String(v ?? "");

  if (data.title !== undefined) {
    const title = clean(data.title);
    if (!title) fail(400, "Enter a title.");
    set("title", title !== item.title, () => (item.title = title));
  }
  if (data.description !== undefined) set("description", text(data.description) !== (item.description ?? ""), () => (data.description ? (item.description = text(data.description)) : delete item.description));
  if (data.notes !== undefined) set("notes", text(data.notes) !== (item.notes ?? ""), () => (data.notes ? (item.notes = text(data.notes)) : delete item.notes));
  if (data.priority !== undefined) {
    const priority = enumOf(data.priority, PRIORITIES, "priority");
    set("priority", priority !== item.priority, () => (item.priority = priority));
  }
  if (data.type !== undefined) {
    const type = enumOf(data.type, TYPES, "type");
    set("type", type !== item.type, () => (item.type = type));
  }
  if (data.status !== undefined) set("status", enumOf(data.status, STATUSES, "status") !== item.status, () => applyStatus(item, text(data.status), me, data));
  if (data.expectedDeadline !== undefined) set("expected ETA (Estimated Time of Arrival)", dateOf(data.expectedDeadline) !== (item.expectedDeadline ?? null), () => (item.expectedDeadline = dateOf(data.expectedDeadline)));
  if (data.completedAt !== undefined) set("completed date", dateOf(data.completedAt) !== (item.completedAt ?? null), () => (item.completedAt = dateOf(data.completedAt)));
  if (data.ownerId !== undefined) set("owner", idOrNull(data.ownerId) !== (item.ownerId ?? null), () => (item.ownerId = idOrNull(data.ownerId)));
  if (data.sprintId !== undefined) {
    const sprintId = idOrNull(data.sprintId);
    if (sprintId !== (item.sprintId ?? null) && isSprintClosed(sprintId)) fail(400, CLOSED);
    set("sprint", sprintId !== (item.sprintId ?? null), () => {
      item.sprintId = sprintId;
      if (sprintId == null) item.podId = null;
      else if (item.historySprintIds[item.historySprintIds.length - 1] !== sprintId) item.historySprintIds = [...item.historySprintIds, sprintId];
    });
  }
  if (data.podId !== undefined) set("POD", idOrNull(data.podId) !== (item.podId ?? null), () => (item.podId = item.sprintId == null ? null : idOrNull(data.podId)));
  if (data.leadId !== undefined) set("lead", idOrNull(data.leadId) !== (item.leadId ?? null), () => (item.leadId = idOrNull(data.leadId)));
  if (Array.isArray(data.assigneeIds)) {
    const ids = [...new Set(data.assigneeIds.map(Number))];
    set("assignees", ids.slice().sort().join() !== item.assigneeIds.slice().sort().join(), () => (item.assigneeIds = ids));
  }
  if (data.parentId !== undefined) set("parent", idOrNull(data.parentId) !== (item.parentId ?? null), () => (item.parentId = idOrNull(data.parentId)));

  checkRefs(item);
  checkHierarchy(item);
  // What is inside a Backlog item (its Subtasks and their Tickets) or inside a Subtask (its Tickets) stays with it: its owner, its sprint and POD.
  if (item.type !== "TICKET" && changed.some((c) => c === "sprint" || c === "POD" || c === "owner")) {
    for (const t of descendants(item.id)) {
      t.ownerId = item.ownerId ?? null;
      t.podId = item.podId ?? null;
      if (t.sprintId !== (item.sprintId ?? null)) {
        t.sprintId = item.sprintId ?? null;
        if (t.sprintId != null && t.historySprintIds[t.historySprintIds.length - 1] !== t.sprintId) t.historySprintIds = [...t.historySprintIds, t.sprintId];
      }
      t.updatedAt = nowISO();
    }
  }
  if (!changed.length) return itemOut(item, me, true);
  touch(item, me);
  logChanges(item, before, changed, me);
  announce(item, before, me, changed);
  save();
  return itemOut(item, me, true);
}

/** The date as people read it in the history (12 Nov 2026). */
const showDate = (iso?: string | null) => {
  if (!iso) return "no date";
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
};

/**
 * Writes what a save changed into the task's history, one entry per event (each carries who did it and the exact date and time): a status change (a hand-over to Ready for QA
 * says so), the Developer ETA being set or changed (with the new date) or unset (removed), and one line for the other fields. An entry is written only for a change that happened;
 * earlier entries are never touched, so an ETA that is set and later unset keeps both.
 */
function logChanges(item: DbItem, before: DbItem, changed: string[], me: DbUser) {
  const etaChanged = changed.some((c) => c.startsWith("developer ETA"));
  const rest = changed.filter((c) => c !== "status" && !c.startsWith("developer ETA"));
  if (rest.length) logActivity(item, `Updated ${rest.join(", ")}`, me.id);
  if (changed.includes("status")) logActivity(item, item.status === "READY_FOR_QA" ? `Moved to Ready for QA (status changed from ${label(before.status)})` : `Status changed from ${label(before.status)} to ${label(item.status)}`, me.id);
  if (etaChanged) {
    const was = before.leadDeadline ?? null;
    const now = item.leadDeadline ?? null;
    logActivity(item, now ? `Developer ETA set to ${showDate(now)}${was ? ` (was ${showDate(was)})` : ""}` : `Developer ETA unset: removed (was ${showDate(was)})`, me.id);
  }
}

/** Notifications for what an admin changed: new people are told they were assigned, followers hear about a status or sprint change. */
function announce(item: DbItem, before: DbItem, me: DbUser, changed: string[]) {
  const added = [...(item.leadId !== before.leadId ? [item.leadId] : []), ...item.assigneeIds.filter((id) => !before.assigneeIds.includes(id))];
  if (added.length) notify(item, "task.assigned", me, added, [{ field: "Assigned", to: "you" }], item.type === "SUBTASK" ? "assigned this Subtask to you" : undefined);
  if (changed.includes("status")) notify(item, "task.status_changed", me, [...followers(item), ...(item.status === "READY_FOR_QA" ? qaTeamIds() : [])], [{ field: "Status", from: label(before.status), to: label(item.status) }]);
  if (changed.includes("sprint")) notify(item, "task.sprint_changed", me, followers(item), [{ field: "Sprint", from: sprintName(before.sprintId), to: sprintName(item.sprintId) }]);
}

const sprintName = (id?: number | null) => (id == null ? "Backlog" : (db().sprints.find((s) => s.id === id)?.name ?? "Sprint"));

/** A task that is with QA (Ready for QA, Testing) is out of the developers' hands: only QA and the admins change it until it comes back to a development status. */
const withQa = (item: DbItem, me: DbUser, status?: unknown) => inQa(item) && !isAdminUser(me) && !isQaUser(me) && !(item.status === "TESTING" && status !== undefined && enumOf(status, STATUSES, "status") === "COMPLETED");
const WITH_QA = "This task is with QA now, so only QA or an admin can change it (once it is in Testing, its Lead and assigned users can also mark it Done).";

/** A Subtask's own people: the person who created it (besides its assignee, QA and the admins). Being the Lead or an Assigned User of the task does not give a say over Subtasks other people made or hold. */
const ticketPerson = (item: DbItem, me: DbUser) => item.type === "SUBTASK" && item.createdById === me.id;

/**
 * Who may change what (the permissions table; the screens mirror it, this is where it is enforced):
 *
 *   Task status / Lead panel   the task's Lead, its assigned users, the admins; QA while the task is with QA (Ready for QA, Testing). Once a task is with QA only QA and the admins.
 *   Subtask status              the Subtask's creator, its assigned users, the admins. Done needs more: an admin, QA, or the Subtask's creator (see applyStatus). QA and everyone else do not
 *                              change a Subtask they have no part in.
 *   Subtask Assignees, Priority, images   the Subtask's creator and the admins.
 *   Subtask title, description            the Subtask's creator and the Super Admin.
 *   Anyone signed in can read a Subtask and its comments.
 */
const canWork = (item: DbItem, me: DbUser) =>
  item.type === "TICKET"
    ? isAdminUser(me) || item.assigneeIds.includes(me.id) || item.createdById === me.id || item.reporterId === me.id
    : item.type === "SUBTASK"
    ? isAdminUser(me) || item.assigneeIds.includes(me.id) || ticketPerson(item, me)
    : isAdminUser(me) || item.leadId === me.id || item.assigneeIds.includes(me.id) || (isQaUser(me) && inQa(item));

/** The task's Lead (or an admin) changes status, the assigned users and the Developer ETA. An Assigned User may set the Developer ETA too. */
export function leadUpdate({ params, data }: Req) {
  const me = requireUser();
  const item = findItem(params.id);
  if (!canWork(item, me)) fail(403, "Only the task's Lead, an assigned user or an admin can change this.");
  if (withQa(item, me, Object.keys(data).every((k) => k === "status") ? data.status : undefined)) fail(403, WITH_QA);
  if (isSprintClosed(item.sprintId)) fail(403, CLOSED);
  const lead = item.leadId === me.id || isAdminUser(me);
  const before = { ...item, assigneeIds: [...item.assigneeIds] };
  const changed: string[] = [];
  if (data.status !== undefined) {
    if (!lead) fail(403, "Only the task's Lead can change the status here.");
    if (applyStatus(item, String(data.status), me)) changed.push("status");
  }
  if (Array.isArray(data.assigneeIds)) {
    if (!lead) fail(403, "Only the task's Lead can assign users.");
    const ids = [...new Set(data.assigneeIds.map(Number))];
    if (ids.slice().sort().join() !== item.assigneeIds.slice().sort().join()) {
      item.assigneeIds = ids;
      changed.push("assignees");
    }
    checkRefs(item);
  }
  if (data.leadDeadline !== undefined && dateOf(data.leadDeadline) !== (item.leadDeadline ?? null)) {
    if (!lead && !item.assigneeIds.includes(me.id)) fail(403, "Only the task's Lead or an Assigned User can set the Developer ETA.");
    item.leadDeadline = dateOf(data.leadDeadline);
    changed.push("developer ETA (Estimated Time of Arrival)");
  }
  if (!changed.length) return itemOut(item, me, true);
  touch(item, me);
  logChanges(item, before, changed, me);
  announce(item, before, me, changed);
  save();
  return itemOut(item, me, true);
}

/** A status change with what was done, saved together: the note is part of the task's activity. */
/** The note that goes with a status change is also a comment on the task or Subtask (by the person who made the change), so it shows in its conversation as well as in the history. It tells nobody again: the status notice already carries it. */
function commentStatusChange(item: DbItem, me: DbUser, text: string) {
  if (!text) return;
  db().comments.push({ id: nextId("comment"), itemId: item.id, userId: me.id, text: text.slice(0, 2000), createdAt: nowISO(), team: me.team ?? null });
}

export function changeStatus({ params, data }: Req) {
  const me = requireUser();
  const item = findItem(params.id);
  if (!canWork(item, me)) fail(403, "Only the task's Lead, an assigned user or an admin can change the status.");
  if (withQa(item, me, data.status)) fail(403, WITH_QA);
  if (isSprintClosed(item.sprintId)) fail(403, CLOSED);
  const details = clean(data.details);
  if (!details) fail(400, "Add a comment about this status change.");
  const before = item.status;
  if (!applyStatus(item, String(data.status ?? ""), me)) return itemOut(item, me, true);
  touch(item, me);
  logActivity(item, `Status changed from ${label(before)} to ${label(item.status)}: ${details}`, me.id);
  commentStatusChange(item, me, details);
  notify(item, "task.status_changed", me, [...followers(item), ...(item.status === "READY_FOR_QA" ? qaTeamIds() : [])], [{ field: "Status", from: label(before), to: label(item.status) }], details.slice(0, 480));
  save();
  return itemOut(item, me, true);
}

export function setVisibility({ params, data }: Req) {
  const me = requireAdmin();
  const item = findItem(params.id);
  if (isSprintClosed(item.sprintId)) fail(403, CLOSED);
  item.hidden = !!data.hidden;
  touch(item, me);
  save();
  return itemOut(item, me);
}

/** An admin gives (or, with NOT_SET, takes away) a priority for one of the people assigned to a task, Subtask or Ticket. Only one person holds one at a time: giving it to someone replaces whoever had it. The task's own priority does not change. */
export function setUserPriority({ params, data }: Req) {
  const me = requireAdmin();
  const item = findItem(params.id);
  const userId = num(data.userId) ?? -1;
  if (!item.assigneeIds.includes(userId)) fail(400, "Choose one of the people assigned to this task.");
  const priority = enumOf(data.priority, PRIORITIES, "priority");
  item.userPriority = priority === "NOT_SET" ? Object.fromEntries(Object.entries(item.userPriority ?? {}).filter(([id]) => id !== String(userId))) : { [userId]: priority };
  save();
  return itemOut(item, me);
}

/** Takes one task or Subtask out of the data with what hangs on it: its work entries' links, comments, notices and image attachments (the details here, the files in the image store). Callers check first. */
function eraseItem(item: DbItem) {
  const d = db();
  d.items = d.items.filter((i) => i.id !== item.id);
  for (const e of d.entries) e.itemIds = e.itemIds.filter((id) => id !== item.id);
  for (const t of d.timesheets) t.itemIds = t.itemIds.filter((id) => id !== item.id);
  d.entries = d.entries.filter((e) => e.itemIds.length > 0 || e.note);
  d.comments = d.comments.filter((c) => c.itemId !== item.id);
  d.timeSessions = d.timeSessions.filter((t) => t.itemId !== item.id);
  for (const a of d.attachments.filter((x) => x.itemId === item.id)) void deleteFile(a.id).catch(() => undefined);
  d.attachments = d.attachments.filter((a) => a.itemId !== item.id);
  d.notifications = d.notifications.filter((n) => n.taskId !== item.id);
}

export function remove({ params }: Req) {
  const item = findItem(params.id);
  // A Ticket may be deleted by the person who created it as well as by the admins; everything else by the admins only.
  if (item.type === "TICKET") {
    if (!canManageTicket(item, requireUser())) fail(403, "Only the person who created the Ticket or an admin can delete it.");
  } else requireAdmin();
  if (isSprintClosed(item.sprintId)) fail(403, CLOSED);
  // A task's child Subtasks are deleted with it; child tasks of any other kind must be dealt with first.
  if (db().items.some((c) => c.parentId === item.id && c.type === "BUG")) fail(409, "This task has child Bugs. Delete or move them first.");
  const tickets = descendants(item.id);
  recordAudit(item.type === "SUBTASK" ? "ticket.deleted" : "task.deleted", `${codeOf(item)} · ${item.title}`, tickets.length ? `With ${tickets.length} Subtask${tickets.length === 1 ? "" : "s"}` : undefined);
  for (const ticket of tickets) eraseItem(ticket);
  eraseItem(item);
  save();
  return null;
}

/** Permanently removes every hidden task together with its child Subtasks (and their comments and images). Hidden tasks in a closed sprint stay, as they can't be changed; their number is returned. */
/** Only the chosen hidden tasks go (POST /items/hidden/remove with `ids`). A task that is not hidden, or does not exist, is ignored, so this can never remove a visible task. */
export function removeSelectedHidden({ data }: Req) {
  requireAdmin();
  const only = new Set((Array.isArray(data.ids) ? data.ids : []).map(Number).filter(Number.isFinite));
  if (!only.size) fail(400, "Select at least one hidden task.");
  const d = db();
  const hidden = d.items.filter((i) => i.hidden && only.has(i.id));
  const doomed = hidden.filter((i) => !isSprintClosed(i.sprintId));
  const all = [...new Map(doomed.flatMap((i) => [i, ...descendants(i.id)]).map((i) => [i.id, i])).values()];
  recordAudit("tasks.hidden_removed", "Selected hidden tasks", `${all.filter(isRow).length} tasks and ${all.filter((i) => !isRow(i)).length} Subtasks and Tickets removed`);
  for (const item of all) eraseItem(item);
  save();
  return { tasks: all.filter(isRow).length, tickets: all.filter((i) => !isRow(i)).length, skipped: hidden.length - doomed.length };
}

// ---------- Ready for QA ----------

const involvedInQa = (me: DbUser) => isAdminUser(me) || isQaUser(me);

/** How many Subtasks a task has, how many are Done, and their codes (to tell which notices are about them). Read fresh each time, so adding or removing a Subtask shows at once. */
const ticketStats = (id: number) => {
  // A Subtask counts its Tickets; any other task counts its Subtasks.
  const kind = db().items.find((i) => i.id === id)?.type === "SUBTASK" ? "TICKET" : "SUBTASK";
  const t = descendants(id).filter((c) => c.type === kind);
  return { total: t.length, done: t.filter((c) => c.status === "COMPLETED").length, codes: t.map((c) => codeOf(c)) };
};

const descendants = (id: number): DbItem[] => db().items.filter((c) => c.parentId === id).flatMap((c) => [c, ...descendants(c.id)]);

/**
 * Every task whose status is Ready for QA (whoever it is assigned to), for the QA team, the Super Admin and enabled Admins. A task stays in the queue
 * until its status changes, for example when QA marks it Done. Each task is the one original record: nothing is copied or renamed for QA. An unfinished task left behind in a
 * closed sprint is only the old record (its copy in the next sprint is the live one, and the only one that can change), so it is not listed.
 */
export function qaQueue() {
  const me = requireUser();
  if (!involvedInQa(me)) fail(403, "Only the QA team, a Super Admin or an enabled Admin can see the Ready for QA section.");
  // Tasks with QA now, and the ones QA has finished (handed over once and now Done) for the page's Completed tab; each carries how many of its Subtasks are Done.
  const queue = db().items.filter((i) => !i.hidden && isRow(i) && !(i.status !== "COMPLETED" && isSprintClosed(i.sprintId)) && (inQa(i) || (i.status === "COMPLETED" && !!i.readyForQaDate))).sort(byNewest);
  return { queue: queue.map((i) => itemOut(i, me)) };
}

/**
 * The Subtasks that are Ready for QA right now, newest change first: a quick way to reach them. The QA team, Super Admin and enabled Admins see every one; anyone else sees
 * the ones they are assigned to or created. Read fresh each time, so a Subtask appears when it enters Ready for QA and goes when it leaves. Subtasks of a hidden Backlog
 * item or left in a closed sprint are not listed.
 */
export function readyForQaSubtasks() {
  const me = requireUser();
  const all = involvedInQa(me);
  const found = db().items.filter((i) => i.type === "SUBTASK" && i.status === "READY_FOR_QA" && !rootOf(i).hidden && !isSprintClosed(i.sprintId) && (all || i.assigneeIds.includes(me.id) || i.createdById === me.id));
  return { subtasks: found.sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "")).map((i) => itemOut(i, me)) };
}

/** The Subtasks under a task (directly, or through a Bug under it), oldest first. Anyone who can see the task can read them. */
export function tickets({ params }: Req) {
  const me = requireUser();
  const task = findItem(params.id);
  // A Backlog item's Subtasks, or (asked for a Subtask) the Tickets inside it.
  const kind = task.type === "SUBTASK" ? "TICKET" : "SUBTASK";
  return { tickets: descendants(task.id).filter((i) => i.type === kind).sort((a, b) => a.id - b.id).map((i) => itemOut(i, me)) };
}

export const rootOf = (item: DbItem): DbItem => {
  let current = item;
  while (current.parentId != null) {
    const parent = db().items.find((p) => p.id === current.parentId);
    if (!parent) break;
    current = parent;
  }
  return current;
};

/**
 * QA (or an admin) adds a Subtask directly under a task. The Subtask is linked to that task's id and shown inside its details; it starts in the task's sprint,
 * POD and owner. The same title can't be added twice under one task.
 */
export function createTicket({ params, data }: Req) {
  const me = requireUser();
  const parent = findItem(params.id);
  if (parent.type === "TICKET") fail(400, "A Ticket can't hold anything.");
  // Asked on a Subtask, this makes a Ticket inside it (anyone with access may).
  if (parent.type === "SUBTASK") {
    if (me.accessStatus !== "ENABLED") fail(403, "Your access is disabled, so you can't create Tickets.");
    if (isSprintClosed(parent.sprintId)) fail(403, CLOSED);
    const name = clean(data.title);
    if (!name) fail(400, "Enter a title for the Ticket.");
    if (db().items.some((c) => c.parentId === parent.id && c.type === "TICKET" && c.title.toLowerCase() === name.toLowerCase())) fail(409, "This Subtask already has a Ticket with that title.");
    const made = createItem({ ...data, title: name, type: "TICKET", parentId: parent.id }, me);
    if (data.workType !== undefined) made.workType = enumOf(data.workType, WORK_TYPES, "type");
    save();
    return itemOut(made, me, true);
  }
  const root = rootOf(parent);
  // Anyone with access (not a disabled account) may add Subtasks to a task that is with QA.
  if (me.accessStatus !== "ENABLED") fail(403, "Your access is disabled, so you can't create Subtasks.");
  if (isSprintClosed(parent.sprintId)) fail(403, CLOSED);
  const title = clean(data.title);
  if (!title) fail(400, "Enter a title for the Subtask.");
  const d = db();
  if (d.items.some((c) => c.parentId === parent.id && c.type === "SUBTASK" && c.title.toLowerCase() === title.toLowerCase())) fail(409, "This task already has a Subtask with that title.");
  const assigneeIds = [...new Set([...(Array.isArray(data.assigneeIds) ? data.assigneeIds : []), ...(data.assigneeId ? [data.assigneeId] : [])].map(Number))];
  // The first Subtask the task has (counted before this one is made).
  const firstTicket = isQaUser(me) && !descendants(root.id).some((c) => c.type === "SUBTASK");
  const ticket = createItem(
    { title, type: "SUBTASK", parentId: parent.id, priority: data.priority ?? "NOT_SET", description: data.description, ownerId: parent.ownerId, sprintId: parent.sprintId, podId: parent.podId, assigneeIds, expectedDeadline: data.expectedDeadline },
    me,
  );
  ticket.workType = data.workType === undefined ? "TASK" : enumOf(data.workType, WORK_TYPES, "type");
  // A QA team member who creates a Subtask is added to the task's Assigned Users (everyone already assigned stays), from their own sign-in. Nobody else's creating a Subtask changes
  // the assignment, and the Lead, ETA and the rest of the task are left alone. Adding someone who is already assigned does nothing, so a retry changes nothing.
  if (isQaUser(me)) addAssignee(parent, me);
  // A QA team member's first Subtask on a task that is only waiting for QA takes that task into Testing and leaves a default comment on it. Every part is guarded by the status it
  // changes from, so a repeated request finds the task already in Testing and does not move it, record it or comment again.
  if (firstTicket && root.status === "READY_FOR_QA") {
    root.status = "TESTING";
    syncTimer(root, me.id);
    touch(root, me);
    logActivity(root, "Status changed from Ready for QA to Testing: a QA team member created the first Subtask", me.id);
    db().comments.push({ id: nextId("comment"), itemId: root.id, userId: me.id, text: "Testing started.", createdAt: nowISO(), team: me.team ?? null });
    notify(root, "task.status_changed", me, followers(root), [{ field: "Status", from: "Ready for QA", to: "Testing" }], "Testing started.");
  }
  // The status the Subtask starts in (it starts To Do unless the form chose one of these).
  if (data.status === "IN_PROGRESS" || data.status === "TESTING") ticket.status = data.status;
  syncTimer(ticket, me.id);
  // The task's conversation gets a note with a link to the new Subtask (the Subtask's own conversation stays its own). One Subtask, one note: a repeated request fails above (same title).
  db().comments.push({ id: nextId("comment"), itemId: parent.id, userId: me.id, text: `created Subtask ${codeOf(ticket)} · ${ticket.title}`, createdAt: nowISO(), team: me.team ?? null, ticketId: ticket.id });
  // The people @mentioned in the Subtask's description are told.
  const mentioned = [...new Set((Array.isArray(data.mentionIds) ? data.mentionIds : []).map(Number))].filter((id) => id !== me.id && !ticket.assigneeIds.includes(id) && db().users.some((u) => u.id === id));
  if (mentioned.length) notify(ticket, "task.commented", me, mentioned, undefined, `mentioned you in this Subtask: ${String(ticket.description ?? ticket.title).slice(0, 440)}`);
  // A Subtask created and assigned to the person making it is still a Subtask assigned to them: they get the notification too (nobody else is told on their behalf).
  if (ticket.assigneeIds.includes(me.id)) notify(ticket, "task.assigned", me, [me.id], [{ field: "Assigned", to: "you" }], "assigned this Subtask to you", { includeActor: true });
  save();
  return itemOut(ticket, me, true);
}

/** Adds `me` to the task's Assigned Users, keeping everyone already there, and records who the task is assigned to now (the entry carries its date and time). Nothing happens if they already are. */
function addAssignee(task: DbItem, me: DbUser) {
  if (task.assigneeIds.includes(me.id)) return;
  const before = [...task.assigneeIds];
  const names = (ids: number[]) => (ids.length ? ids.map((id) => userRef(id)?.name ?? "a removed user").join(", ") : "nobody");
  task.assigneeIds = [...before, me.id];
  touch(task, me);
  logActivity(task, `Assigned user added: ${me.name} (assigned now: ${names(task.assigneeIds)}) because they created a Subtask as QA`, me.id);
  notify(task, "task.reassigned", me, [task.leadId, ...before], [{ field: "Assigned", from: names(before), to: names(task.assigneeIds) }]);
}

/** Who may change a Subtask's Assignees, Priority and images: the admins and the person who created it (see the table at `canWork`). Its assigned users change the status only. */
export const canManageTicket = (ticket: DbItem, me: DbUser) => isAdminUser(me) || ticket.createdById === me.id;

/** QA (or an admin) edits a Subtask's own fields: title, description, priority and assignee. Its status is changed like any task's (see `changeStatus`). */
export function editTicket({ params, data }: Req) {
  const me = requireUser();
  const ticket = findItem(params.id);
  if (ticket.type !== "SUBTASK" && ticket.type !== "TICKET") fail(400, "That is not a Subtask or a Ticket.");
  const kind = ticket.type === "TICKET" ? "Ticket" : "Subtask";
  if (!canManageTicket(ticket, me)) fail(403, `Only the person who created the ${kind} or an admin can edit this ${kind}. Its assigned users can change its status.`);
  if (isSprintClosed(ticket.sprintId)) fail(403, CLOSED);
  const before = { ...ticket, assigneeIds: [...ticket.assigneeIds] };
  const changed: string[] = [];
  // The words of a Subtask (its title and description) are edited only by the person who created it only; the others who work on it change its status, assignee and priority.
  const writer = ticket.createdById === me.id || (ticket.type === "TICKET" && isAdminUser(me));
  const wording = (data.title !== undefined && clean(data.title) !== ticket.title) || (data.description !== undefined && String(data.description ?? "") !== (ticket.description ?? ""));
  if (wording && !writer) fail(403, "Only the person who created the Subtask can edit its title and description.");
  if (data.title !== undefined) {
    const title = clean(data.title);
    if (!title) fail(400, "Enter a title for the Subtask.");
    if (title !== ticket.title) {
      if (db().items.some((c) => c.id !== ticket.id && c.parentId === ticket.parentId && c.type === ticket.type && c.title.toLowerCase() === title.toLowerCase())) fail(409, `This ${ticket.type === "TICKET" ? "Subtask" : "task"} already has a ${kind} with that title.`);
      ticket.title = title;
      changed.push("title");
    }
  }
  if (data.description !== undefined && String(data.description ?? "") !== (ticket.description ?? "")) {
    if (data.description) ticket.description = String(data.description);
    else delete ticket.description;
    changed.push("description");
  }
  if (data.priority !== undefined) {
    const priority = enumOf(data.priority, PRIORITIES, "priority");
    if (priority !== ticket.priority) {
      ticket.priority = priority;
      changed.push("priority");
    }
  }
  if (data.workType !== undefined) {
    const workType = enumOf(data.workType, WORK_TYPES, "type");
    if (workType !== (ticket.workType ?? "TASK")) {
      ticket.workType = workType;
      changed.push("type");
    }
  }
  if (data.assigneeIds !== undefined || data.assigneeId !== undefined) {
    const ids = [...new Set([...(Array.isArray(data.assigneeIds) ? data.assigneeIds : []), ...(data.assigneeId ? [data.assigneeId] : [])].map(Number))];
    if (ids.slice().sort().join() !== ticket.assigneeIds.slice().sort().join()) {
      ticket.assigneeIds = ids;
      changed.push("assignee");
    }
  }
  if (ticket.type === "TICKET") {
    const fields = ticketFields(data, ticket);
    if (data.expectedDeadline !== undefined && dateOf(data.expectedDeadline) !== (ticket.expectedDeadline ?? null)) (ticket.expectedDeadline = dateOf(data.expectedDeadline), changed.push("due date"));
    for (const [key, name] of [["startDate", "start date"], ["estimatedHours", "estimated hours"], ["reporterId", "reporter"]] as const) {
      if (fields[key] !== undefined && fields[key] !== (ticket[key] ?? null)) (Object.assign(ticket, { [key]: fields[key] }), changed.push(name));
    }
    if (fields.labels !== undefined && fields.labels.join("|") !== (ticket.labels ?? []).join("|")) (ticket.labels = fields.labels, changed.push("labels"));
  }
  checkRefs(ticket);
  if (!changed.length) return itemOut(ticket, me, true);
  touch(ticket, me);
  logActivity(ticket, `Updated ${changed.join(", ")}`, me.id);
  announce(ticket, before, me, changed);
  if (changed.includes("assignee") && ticket.assigneeIds.includes(me.id) && !before.assigneeIds.includes(me.id)) notify(ticket, "task.assigned", me, [me.id], [{ field: "Assigned", to: "you" }], "assigned this Subtask to you", { includeActor: true });
  save();
  return itemOut(ticket, me, true);
}

// ---------- Reopen ----------

/** What a completed Subtask may be reopened to. The same three for everyone who may reopen. */
const TICKET_REOPEN = ["OPEN", "IN_PROGRESS", "TESTING"];

/** Who may reopen a completed task or Subtask: the admins, QA, and the Lead of the task. The same people, whatever the kind of item. */
const canReopen = (item: DbItem, me: DbUser) => involvedInQa(me) || rootOf(item).leadId === me.id;

/**
 * Reopens a completed task or Subtask by changing its status, with the reason that every status change carries. A task goes back to the status it had before it
 * was completed (it is not reset to To Do); a Subtask goes to the status chosen from a short list. Nothing else changes: the id, title, Subtask links, history,
 * comments, images and the completion details stay, and reopening a task does not reopen its Subtasks (nor a Subtask its task).
 */
export function reopen({ params, data }: Req) {
  const me = requireUser();
  const item = findItem(params.id);
  if (item.status !== "COMPLETED") fail(400, "Only a completed task or Subtask can be reopened.");
  if (!canReopen(item, me)) fail(403, "Only the task's Lead, QA or an admin can reopen this.");
  if (isSprintClosed(item.sprintId)) fail(403, CLOSED);
  const details = clean(data.details); // the reason is optional
  const target = item.type === "SUBTASK" ? String(data.status ?? "").toUpperCase() : (item.completedFrom && item.completedFrom !== "COMPLETED" ? item.completedFrom : "IN_PROGRESS");
  if (item.type === "SUBTASK" && !TICKET_REOPEN.includes(target)) fail(400, "Choose a status to reopen the Subtask to: To Do, In progress or Testing.");
  item.status = target;
  syncTimer(item, me.id);
  item.reopenedAt = todayISO();
  if (target === "READY_FOR_QA") item.readyForQaDate = todayISO();
  touch(item, me);
  // The permanent record: one entry per reopen, never replaced, with who did it (the signed-in account), when, from and to which status, and the reason.
  const kind = item.type === "SUBTASK" ? "Subtask" : "Task";
  logActivity(item, `${kind} reopened. Status changed from ${label("COMPLETED")} to ${label(target)}${details ? `: ${details}` : ""}`, me.id, {
    reopen: { kind, byId: me.id, byName: me.name, at: nowISO(), from: "COMPLETED", to: target, ...(details ? { comment: details } : {}) },
  });
  // The reopen is also a message in the conversation (always), with the same details as its history entry, so everyone reading the comments sees it.
  const when = new Date().toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).replace(/\b(am|pm)\b/, (m) => m.toUpperCase());
  commentStatusChange(item, me, [`${kind} Reopened`, `Reopened by: ${me.name}`, `Date: ${when}`, `Previous Status: ${label("COMPLETED")}`, `Reopened Status: ${label(target)}`, `Reason: ${details || "No reason given"}`].join("\n"));
  notify(item, "task.status_changed", me, [...followers(item), ...(inQa(item) ? qaTeamIds() : [])], [{ field: "Status", from: label("COMPLETED"), to: label(target) }], details.slice(0, 480));
  save();
  return itemOut(item, me, true);
}
