import { db, nextId, save, type DbTimesheet, type DbUser } from "../lib/localApi/db";
import { clean, codeOf, isAdminUser, nowISO, requireUser, todayISO, userRef, type Req, type Rec } from "../lib/localApi/core";
import { fail } from "../lib/localApi/errors";

const STATUSES = ["IN_PROGRESS", "COMPLETED", "BLOCKED", "ON_HOLD"] as const;
const MAX_RANGE_DAYS = 400;

const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const whole = (v: unknown): number | null => (v === undefined || v === null || v === "" ? null : Number(v));

const tasksOf = (t: DbTimesheet) => t.itemIds.map((id) => db().items.find((i) => i.id === id)).filter((i): i is NonNullable<typeof i> => !!i);

const out = (t: DbTimesheet): Rec => {
  const items = tasksOf(t);
  // The projects and sprints follow the chosen tasks.
  const owners = [...new Set(items.map((i) => i.ownerId))].map((id) => db().owners.find((o) => o.id === id)).filter((o) => !!o);
  const sprints = [...new Set(items.map((i) => i.sprintId))].map((id) => db().sprints.find((s) => s.id === id)).filter((s) => !!s);
  return {
    id: t.id,
    userId: t.userId,
    ...(userRef(t.userId) ? { user: userRef(t.userId) } : {}),
    date: t.date,
    description: t.description,
    status: t.status,
    items: items.map((i) => ({ id: i.id, code: codeOf(i), title: i.title })),
    owners: owners.map((o) => ({ id: o!.id, name: o!.name })),
    sprints: sprints.map((s) => ({ id: s!.id, name: s!.name })),
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
};

/** GET /timesheets?from=&to=&userId=&ownerId=&sprintId=&itemId=: the updates in a date range. Everyone sees their own; a Super Admin or enabled Admin sees the whole team's (and may pick one person). */
export function list({ query }: Req) {
  const me = requireUser();
  const admin = isAdminUser(me);
  const from = isDay(query.from) ? query.from : todayISO();
  const to = isDay(query.to) ? query.to : from;
  if (from > to) fail(400, "The end date can't be before the start date.");
  if ((Date.parse(to) - Date.parse(from)) / 86_400_000 > MAX_RANGE_DAYS) fail(400, "Choose a shorter date range.");
  const who = admin ? whole(query.userId) : me.id;
  const [ownerId, sprintId, itemId] = [whole(query.ownerId), whole(query.sprintId), whole(query.itemId)];
  const entries = db()
    .timesheets.filter((t) => t.date >= from && t.date <= to && (who === null || t.userId === who) && (ownerId === null || tasksOf(t).some((i) => i.ownerId === ownerId)) && (sprintId === null || tasksOf(t).some((i) => i.sprintId === sprintId)) && (itemId === null || t.itemIds.includes(itemId)))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  const members = (admin ? db().users.filter((u) => u.accessStatus === "ENABLED") : [me]).map((u: DbUser) => ({ id: u.id, name: u.name, team: u.team ?? null }));
  return { entries: entries.map(out), members, canViewTeam: admin, me: me.id };
}

function read(data: Rec, base?: DbTimesheet) {
  const date = data.date !== undefined ? data.date : base?.date;
  if (!isDay(date)) fail(400, "Enter a valid date.");
  if ((date as string) > todayISO()) fail(400, "You can't post an update for a day that hasn't come yet.");
  const description = data.description !== undefined ? clean(data.description) : base?.description;
  if (!description) fail(400, "Describe the work you did.");
  const status = data.status !== undefined ? String(data.status) : (base?.status ?? "IN_PROGRESS");
  if (!(STATUSES as readonly string[]).includes(status)) fail(400, "Choose a work status.");
  const raw = data.itemIds !== undefined ? data.itemIds : base?.itemIds;
  const itemIds = [...new Set((Array.isArray(raw) ? raw : []).map(Number))];
  if (itemIds.some((id) => !db().items.some((i) => i.id === id))) fail(400, "One of those tasks doesn't exist.");
  return { date: date as string, description: description as string, status: status as DbTimesheet["status"], itemIds };
}

/** One update per person per day: a second one for the same day is refused (edit the first). */
function oneADay(userId: number, date: string, except?: number) {
  if (db().timesheets.some((t) => t.userId === userId && t.date === date && t.id !== except)) fail(409, "You already have an update for that day. Edit it instead.");
}

/** POST /timesheets: posts the signed-in person's update for a day (one per day, with any number of tasks). */
export function create({ data }: Req) {
  const me = requireUser();
  const now = nowISO();
  const fields = read(data);
  oneADay(me.id, fields.date);
  const line: DbTimesheet = { id: nextId("timesheet"), userId: me.id, createdAt: now, updatedAt: now, ...fields };
  db().timesheets.push(line);
  save();
  return out(line);
}

function own(id: unknown, me: DbUser): DbTimesheet {
  const line = db().timesheets.find((t) => t.id === Number(id));
  if (!line) fail(404, "That update doesn't exist.");
  if ((line as DbTimesheet).userId !== me.id) fail(403, "You can only change your own updates.");
  return line as DbTimesheet;
}

/** PATCH /timesheets/:id: changes one of your own updates. */
export function update({ params, data }: Req) {
  const me = requireUser();
  const line = own(params.id, me);
  const fields = read(data, line);
  oneADay(me.id, fields.date, line.id);
  Object.assign(line, fields, { updatedAt: nowISO() });
  save();
  return out(line);
}

/** DELETE /timesheets/:id: removes one of your own updates. */
export function remove({ params }: Req) {
  const me = requireUser();
  const line = own(params.id, me);
  db().timesheets = db().timesheets.filter((t) => t.id !== line.id);
  save();
  return null;
}
