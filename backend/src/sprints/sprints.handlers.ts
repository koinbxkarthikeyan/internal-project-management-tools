import { recordAudit } from "../audit/audit";
import { syncTimer } from "../timetracking/timeTracking";
import { db, nextId, save, type DbItem, type DbSprint } from "../lib/localApi/db";
import { addDays, clean, codeOf, logActivity, nowISO, requireAdmin, requireUser, str, todayISO, type Req } from "../lib/localApi/core";
import { fail } from "../lib/localApi/errors";
import { alignSprints } from "../lib/localApi/hierarchy";
import { subtaskCode } from "../items/items.handlers";

const out = (s: DbSprint) => ({ id: s.id, name: s.name, startDate: s.startDate, endDate: s.endDate, goal: s.goal ?? "", status: s.status, ...(s.closedAt ? { closedAt: s.closedAt } : {}), ...(s.commonLeaves ? { commonLeaves: s.commonLeaves } : {}) });
const find = (id: unknown): DbSprint => {
  const s = db().sprints.find((x) => x.id === Number(id));
  if (!s) fail(404, "That sprint doesn't exist.");
  return s as DbSprint;
};
/** The company holidays sent with a sprint: a full list (replacing the old one), each a date and a note; a bad or repeated date is left out. */
const leavesFrom = (v: unknown): { date: string; description: string }[] => {
  const seen = new Set<string>();
  return (Array.isArray(v) ? v : []).flatMap((r) => {
    const date = typeof r?.date === "string" ? r.date.slice(0, 10) : "";
    if (!date || Number.isNaN(Date.parse(date)) || seen.has(date)) return [];
    seen.add(date);
    return [{ date, description: clean(r?.description) }];
  });
};
const running = () => db().sprints.find((s) => s.status === "ACTIVE");

/**
 * Closes a sprint: it becomes read-only, the sprint after it becomes the running one (its start date is today and it lasts one week, when no other sprint is running; with none waiting, a new "Sprint N" is created and started), and every task that is not Done is copied into that next sprint (into the
 * Backlog when there is none). The original stays in the closed sprint as history, and the copy points back to it. Closing a closed sprint changes nothing.
 */
/** What happens to an unfinished task when its sprint closes: carried to the next sprint (the default), moved to the Backlog, or marked Done. A Subtask follows its task. */
export type CloseChoice = "carry" | "backlog" | "done";

export function closeSprint(sprint: DbSprint, choices: Record<string, CloseChoice> = {}) {
  const carried: { from: string; to: string }[] = [];
  if (sprint.status === "CLOSED") return carried;
  const d = db();
  sprint.status = "CLOSED";
  sprint.closedAt = nowISO();
  let next: DbSprint | undefined = d.sprints.filter((s) => s.status !== "CLOSED" && s.id !== sprint.id && s.startDate >= sprint.startDate).sort((a, b) => a.startDate.localeCompare(b.startDate) || a.id - b.id)[0];
  // No sprint is waiting (none running, none planned): a new one starts today, so the unfinished tasks have somewhere to go.
  let created = false;
  if (!next && !running()) {
    created = true;
    const n = d.sprints.reduce((m, s) => Math.max(m, Number(/^Sprint (\d+)$/i.exec(s.name)?.[1]) || 0), 0) + 1;
    const startDate = todayISO();
    next = { id: nextId("sprint"), name: `Sprint ${n}`, startDate, endDate: addDays(startDate, 6), goal: "", status: "ACTIVE", createdAt: nowISO() };
    d.sprints.push(next);
  }
  if (next && !created && !running()) {
    next.status = "ACTIVE";
    next.startDate = todayISO();
    next.endDate = addDays(next.startDate, 6);
  } else if (next && !created) next.status = "PAUSED";
  const unfinished = d.items.filter((i) => i.sprintId === sprint.id && i.status !== "COMPLETED");
  const choiceOf = (i: DbItem): CloseChoice => choices[String(i.parentId ?? i.id)] ?? "carry";
  for (const item of unfinished) {
    const choice = choiceOf(item);
    if (choice === "done") {
      // Finished by the person closing the sprint: the task stays in this sprint as Done, with nothing carried.
      item.completedFrom = item.status;
      item.status = "COMPLETED";
      syncTimer(item, requireUser().id);
      item.completedAt = todayISO();
      logActivity(item, `Marked Done when ${sprint.name} closed`);
      continue;
    }
    // The same task moves on (no copy, the same code): to the next sprint, or to the Backlog with "backlog" (even when a next sprint exists). Its history keeps the sprints it has been in.
    const to = choice === "backlog" ? null : (next?.id ?? null);
    item.sprintId = to;
    if (to == null) item.podId = null;
    else if (item.historySprintIds[item.historySprintIds.length - 1] !== to) item.historySprintIds = [...item.historySprintIds, to];
    item.updatedAt = nowISO();
    logActivity(item, `Carried over from ${sprint.name}${to != null ? ` to ${next!.name}` : " to the Backlog"} when it closed`);
    carried.push({ from: codeOf(item), to: codeOf(item) });
  }
  // A Backlog item carried on takes everything unfinished inside it (Subtasks, Tickets) along, even one left behind in an older sprint.
  alignSprints(d);
  return carried;
}

/** A running sprint closes by itself once its end date has passed. Run whenever the sprints are read. */
function closeOverdue() {
  const today = todayISO();
  let changed = false;
  for (const s of db().sprints) {
    if (s.status === "ACTIVE" && s.endDate < today) {
      closeSprint(s);
      changed = true;
    }
  }
  if (changed) save();
}

export function list() {
  requireUser();
  closeOverdue();
  return db().sprints.map(out);
}

function checkName(name: string, selfId?: number) {
  if (!name) fail(400, "Enter a sprint name.");
  if (name.toLowerCase() === "unplanned" || db().sprints.some((s) => s.id !== selfId && s.name.toLowerCase() === name.toLowerCase())) fail(409, "A sprint with this name already exists.");
}

export function create({ data }: Req) {
  requireAdmin();
  const name = clean(data.name);
  checkName(name);
  const startDate = str(data.startDate)?.slice(0, 10) || todayISO();
  if (Number.isNaN(Date.parse(startDate))) fail(400, "Enter a valid start date.");
  const endDate = addDays(startDate, 6);
  const live = running();
  // Only one sprint runs at a time: a new one may not overlap the running one's dates.
  if (live && startDate <= live.endDate && endDate >= live.startDate) fail(409, "A sprint is already running for these dates. Close the running sprint first.");
  const sprint: DbSprint = { id: nextId("sprint"), name, startDate, endDate, goal: str(data.goal) ? clean(data.goal) : "", status: !live && startDate <= todayISO() ? "ACTIVE" : "PAUSED", createdAt: nowISO(), ...(Array.isArray(data.commonLeaves) ? { commonLeaves: leavesFrom(data.commonLeaves) } : {}) };
  db().sprints.push(sprint);
  // Every unfinished task in no sprint (the Backlog) moves into the new sprint; hidden tasks and the other sprints are left as they are.
  for (const item of db().items) {
    if (item.sprintId != null || item.hidden || item.status === "COMPLETED") continue;
    item.sprintId = sprint.id;
    item.historySprintIds = [...item.historySprintIds, sprint.id];
    item.updatedAt = nowISO();
    logActivity(item, `Moved from the Backlog into ${sprint.name} when it was created`);
  }
  save();
  return out(sprint);
}

export function update({ params, data }: Req) {
  requireAdmin();
  const sprint = find(params.id);
  if (sprint.status === "CLOSED") fail(403, "A closed sprint can't be changed.");
  if (data.name !== undefined) {
    const name = clean(data.name);
    checkName(name, sprint.id);
    sprint.name = name;
  }
  if (data.startDate) {
    const startDate = String(data.startDate).slice(0, 10);
    if (Number.isNaN(Date.parse(startDate))) fail(400, "Enter a valid start date.");
    sprint.startDate = startDate;
    sprint.endDate = addDays(startDate, 6);
  }
  if (data.goal !== undefined) sprint.goal = clean(data.goal);
  if (Array.isArray(data.commonLeaves)) sprint.commonLeaves = leavesFrom(data.commonLeaves);
  save();
  return out(sprint);
}

export function close({ params, data }: Req) {
  requireAdmin();
  const sprint = find(params.id);
  // `choices`: the task id → "carry" | "backlog" | "done" picked on the review screen; anything not listed is carried over.
  const raw = data.choices && typeof data.choices === "object" ? (data.choices as Record<string, unknown>) : {};
  const choices: Record<string, CloseChoice> = {};
  for (const [id, v] of Object.entries(raw)) if (v === "carry" || v === "backlog" || v === "done") choices[id] = v;
  const carriedOver = closeSprint(sprint, choices);
  save();
  return { closed: out(sprint), carriedOver };
}

export function start({ params }: Req) {
  requireAdmin();
  const sprint = find(params.id);
  if (sprint.status === "CLOSED") fail(400, "A closed sprint can't be started again.");
  const live = running();
  if (live && live.id !== sprint.id) fail(409, "Another sprint is already running. Close it first.");
  sprint.status = "ACTIVE";
  save();
  return out(sprint);
}

export function remove({ params }: Req) {
  requireAdmin();
  const sprint = find(params.id);
  if (sprint.status === "ACTIVE") fail(409, "This sprint is running. Close it before deleting it.");
  const d = db();
  recordAudit("sprint.deleted", sprint.name, `${d.items.filter((i) => i.sprintId === sprint.id).length} tasks back to the Backlog, time logs removed`);
  // Its tasks go back to the Backlog and its time logs are removed.
  for (const item of d.items) {
    if (item.sprintId === sprint.id) {
      item.sprintId = null;
      item.podId = null;
    }
  }
  d.entries = d.entries.filter((e) => e.sprintId !== sprint.id);
  d.sprints = d.sprints.filter((s) => s.id !== sprint.id);
  save();
  return null;
}
