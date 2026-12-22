import { teamId } from "@/lib/auth/teams";
import { STATUSES, statusLabel } from "@/constants/backlog-options";
import type { BacklogItemData, Priority, Status } from "@/types/backlog";

/** The Subtasks filters. Teams and people are matched by their ids (a team's id is its cleaned, lower-case name; a user's is the user id), never by how a name is spelled. "" means any. */
/** Who a list is narrowed to: "" is all tasks; otherwise the ones assigned to me, to nobody, or to other people only. */
export type Assignment = "" | "mine" | "unassigned" | "others";
export const ASSIGNMENT_OPTIONS: readonly { value: Exclude<Assignment, "">; label: string }[] = [
  { value: "mine", label: "Assigned to me" },
  { value: "unassigned", label: "Unassigned" },
  { value: "others", label: "Assigned to others" },
];
export type TicketFilters = { search: string; createdBy: string; assignedTo: string; status: "" | Status; priority: "" | Priority; assignment: Assignment };
export const NO_TICKET_FILTERS: TicketFilters = { search: "", createdBy: "", assignedTo: "", status: "", priority: "", assignment: "" };

/** Where an item stands for the person looking, by their user id (never a name): assigned to them (even with others), to nobody, or only to other people. */
export const assignmentOf = (t: Pick<BacklogItemData, "assigneeIds">, meId: string | undefined): Exclude<Assignment, ""> => {
  const ids = t.assigneeIds ?? [];
  return meId !== undefined && ids.includes(meId) ? "mine" : ids.length === 0 ? "unassigned" : "others";
};
export const matchesAssignment = (t: Pick<BacklogItemData, "assigneeIds">, a: Assignment, meId: string | undefined) => !a || assignmentOf(t, meId) === a;

/** The two sections of a list, "Assigned to Me" first and "Other Tasks" (unassigned and assigned to other people) below; an empty one is left out. Each keeps the order it was given. */
export function assignmentSections<T extends Pick<BacklogItemData, "assigneeIds">>(items: readonly T[], meId: string | undefined): { key: "mine" | "others"; name: string; items: T[] }[] {
  const mine = items.filter((t) => assignmentOf(t, meId) === "mine");
  const others = items.filter((t) => assignmentOf(t, meId) !== "mine");
  return [{ key: "mine" as const, name: "Assigned to Me", items: mine }, { key: "others" as const, name: "Other Tasks", items: others }].filter((x) => x.items.length > 0);
}

export const isFiltering = (f: TicketFilters) => Object.values(f).some((v) => v !== "");

/** The Subtask's assignees as [id, name] pairs (a Subtask may have several). */
export const ticketAssignees = (t: BacklogItemData): (readonly [string, string])[] => {
  const names = (t.assignees ?? "").split(",").map((n) => n.trim());
  return (t.assigneeIds ?? []).map((id, i) => [id, names[i] ?? "Someone"] as const);
};

/** Every filter given must match (they combine), and the search matches the Subtask id or any part of its title. */
export function filterTickets(tickets: readonly BacklogItemData[], f: TicketFilters, meId?: string): BacklogItemData[] {
  const q = f.search.trim().toLowerCase();
  return tickets.filter(
    (t) =>
      (!q || t.id.toLowerCase().includes(q) || t.title.toLowerCase().includes(q)) &&
      (!f.createdBy || t.createdById === f.createdBy) &&
      (!f.assignedTo || (t.assigneeIds ?? []).includes(f.assignedTo)) &&
      matchesAssignment(t, f.assignment, meId) &&
      (!f.status || t.status === f.status) &&
      (!f.priority || t.priority === f.priority),
  );
}

/** How a task's Subtasks are grouped: by status, by the team they are assigned to, by the team of the person who created them, or not at all. */
export type TicketGroupBy = "" | "assigned" | "created" | "status" | "assigned-status" | "created-status";
export const GROUP_OPTIONS: readonly { value: TicketGroupBy; label: string }[] = [
  { value: "", label: "No grouping" },
  { value: "assigned", label: "Assigned team" },
  { value: "created", label: "Created by team" },
  { value: "status", label: "Status" },
  { value: "assigned-status", label: "Assigned team + Status" },
  { value: "created-status", label: "Created by team + Status" },
];

/** The items (tasks or Subtasks) in one section per team (teams in name order, "No team" last); within a team they keep their order. Teams are told apart by id, so spelling and case do not split one. */
export function groupItems<T extends Pick<BacklogItemData, "assignedTeam" | "createdByTeam" | "status">>(items: readonly T[], by: TicketGroupBy): { key: string; name: string; items: T[] }[] {
  if (!by) return [{ key: "", name: "", items: [...items] }];
  const groups = new Map<string, { key: string; name: string; items: T[] }>();
  // Team and status together: one section per team and status ("Frontend · In Progress"), teams in name order, each team's statuses in the order work moves.
  if (by === "assigned-status" || by === "created-status") {
    const teamBy = by === "assigned-status" ? "assigned" : "created";
    return groupItems(items, teamBy).flatMap((team) =>
      groupItems(team.items, "status").map((s) => ({ key: `${team.key}|${s.key}`, name: `${team.name} · ${s.name}`, items: s.items })),
    );
  }
  // By status: one section per status, in the order work moves through them (To Do first, Done last).
  if (by === "status") {
    for (const t of items) (groups.get(t.status) ?? groups.set(t.status, { key: t.status, name: statusLabel(t.status), items: [] }).get(t.status)!).items.push(t);
    return [...groups.values()].sort((a, b) => STATUSES.indexOf(a.key as Status) - STATUSES.indexOf(b.key as Status));
  }
  for (const t of items) {
    const team = by === "assigned" ? t.assignedTeam : t.createdByTeam;
    const key = team ? teamId(team) : "";
    (groups.get(key) ?? groups.set(key, { key, name: team ?? "No team", items: [] }).get(key)!).items.push(t);
  }
  return [...groups.values()].sort((a, b) => (a.key === "" ? 1 : b.key === "" ? -1 : a.name.localeCompare(b.name)));
}

/** A task's Subtasks in one section per team (see groupItems). */
export const groupTickets = (tickets: readonly BacklogItemData[], by: TicketGroupBy) => groupItems(tickets, by).map((g) => ({ key: g.key, name: g.name, tickets: g.items }));
