import { apiClient } from "@/lib/apiClient";
import type { TimesheetData, TimesheetEntry, TimesheetInput, TimesheetQuery, TimesheetStatus } from "@/types/timesheet";

type Rec = Record<string, unknown>;

const STATUS_FROM_API: Record<string, TimesheetStatus> = { IN_PROGRESS: "In progress", COMPLETED: "Completed", BLOCKED: "Blocked", ON_HOLD: "On hold" };
const STATUS_TO_API: Record<TimesheetStatus, string> = { "In progress": "IN_PROGRESS", Completed: "COMPLETED", Blocked: "BLOCKED", "On hold": "ON_HOLD" };
export const TIMESHEET_STATUSES: readonly TimesheetStatus[] = ["In progress", "Completed", "Blocked", "On hold"];

const rec = (v: unknown): Rec | undefined => (v && typeof v === "object" ? (v as Rec) : undefined);
const num = (v: unknown) => (v === undefined || v === null || v === "" ? undefined : Number(v));

const list = (v: unknown): Rec[] => (Array.isArray(v) ? v.flatMap((x) => (rec(x) ? [rec(x)!] : [])) : []);

function entryFromApi(r: Rec): TimesheetEntry {
  const user = rec(r.user);
  return {
    id: String(r.id),
    userId: String(r.userId),
    person: typeof user?.name === "string" ? user.name : "Unknown",
    date: String(r.date),
    description: String(r.description ?? ""),
    status: STATUS_FROM_API[String(r.status)] ?? "In progress",
    tasks: list(r.items).map((t) => ({ id: Number(t.id), code: String(t.code), title: String(t.title) })),
    projects: list(r.owners).map((o) => ({ id: String(o.id), name: String(o.name) })),
    sprints: list(r.sprints).map((x) => ({ id: String(x.id), name: String(x.name) })),
  };
}

/** The updates in a date range: the signed-in person's own, or (an admin) everyone's, narrowed by person, project, sprint and task. */
export async function getTimesheet(q: TimesheetQuery): Promise<TimesheetData> {
  const params: Record<string, unknown> = { from: q.from, to: q.to, ...(num(q.userId) !== undefined ? { userId: num(q.userId) } : {}), ...(num(q.projectId) !== undefined ? { ownerId: num(q.projectId) } : {}), ...(num(q.sprintId) !== undefined ? { sprintId: num(q.sprintId) } : {}), ...(num(q.taskId) !== undefined ? { itemId: num(q.taskId) } : {}) };
  const { data } = await apiClient.get<unknown>("/timesheets", { params });
  const root = rec(data) ?? {};
  const found = Array.isArray(root.entries) ? root.entries : [];
  const members = Array.isArray(root.members) ? root.members : [];
  return {
    entries: found.flatMap((r) => (rec(r) ? [entryFromApi(rec(r)!)] : [])),
    members: members.flatMap((m) => (rec(m) ? [{ id: String(rec(m)!.id), name: String(rec(m)!.name), ...(typeof rec(m)!.team === "string" ? { team: rec(m)!.team as string } : {}) }] : [])),
    canViewTeam: root.canViewTeam === true,
    meId: String(root.me),
  };
}

const body = (i: Partial<TimesheetInput>): Rec => ({
  ...(i.date !== undefined ? { date: i.date } : {}),
  ...(i.description !== undefined ? { description: i.description } : {}),
  ...(i.status !== undefined ? { status: STATUS_TO_API[i.status] } : {}),
  ...(i.taskIds !== undefined ? { itemIds: i.taskIds } : {}),
});

export async function addTimesheetEntry(input: TimesheetInput): Promise<TimesheetEntry> {
  const { data } = await apiClient.post<unknown>("/timesheets", body(input));
  return entryFromApi(rec(data) ?? {});
}

export async function updateTimesheetEntry(id: string, patch: Partial<TimesheetInput>): Promise<TimesheetEntry> {
  const { data } = await apiClient.patch<unknown>(`/timesheets/${id}`, body(patch));
  return entryFromApi(rec(data) ?? {});
}

export async function deleteTimesheetEntry(id: string): Promise<void> {
  await apiClient.delete(`/timesheets/${id}`);
}
