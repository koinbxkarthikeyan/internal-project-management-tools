import type { BacklogItemData } from "@/types/backlog";

export type GroupMode = "" | "assigned" | "created";
export const NO_TEAM = "No team";

/** The "Group" filter's choices ("" = any group, no grouping). */
export const GROUP_OPTIONS = [
  { value: "assigned", label: "Assigned team" },
  { value: "created", label: "Created by team" },
] as const;

type Person = { id?: string; name: string; team?: string | null };
const teamOfName = (name: string | undefined, users: readonly Person[]) => users.find((u) => u.name.toLowerCase() === (name ?? "").trim().toLowerCase())?.team?.trim() || "";

/**
 * The teams a task belongs to for a grouping: the teams of the people it is assigned to (a task with people from two teams is in both), or the team of whoever created it.
 * A task with no known team is in "No team".
 */
export function teamsOf(item: Pick<BacklogItemData, "assignees" | "assigneeIds" | "createdBy">, mode: Exclude<GroupMode, "">, users: readonly Person[]): string[] {
  const names =
    mode === "created"
      ? [item.createdBy]
      : [...(item.assignees ?? "").split(","), ...(item.assigneeIds ?? []).map((id) => users.find((u) => u.id === String(id))?.name)];
  const teams = [...new Set(names.map((n) => teamOfName(n, users)).filter(Boolean))];
  return teams.length ? teams : [NO_TEAM];
}

/** The tasks under their team (teams A to Z, "No team" last), keeping the order the tasks came in. */
export function groupByTeam<T extends BacklogItemData>(items: readonly T[], mode: Exclude<GroupMode, "">, users: readonly Person[]): { team: string; items: T[] }[] {
  const map = new Map<string, T[]>();
  for (const item of items) for (const team of teamsOf(item, mode, users)) map.set(team, [...(map.get(team) ?? []), item]);
  return [...map.entries()]
    .sort(([a], [b]) => (a === NO_TEAM ? 1 : b === NO_TEAM ? -1 : a.localeCompare(b)))
    .map(([team, list]) => ({ team, items: list }));
}
