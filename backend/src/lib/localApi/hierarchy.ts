import type { Db } from "./db";

/**
 * Backlog → Ticket became Backlog → Subtask → Ticket. Every record that was a Ticket is now a Subtask: the same record (its id, so its comments, images, work logs, people,
 * status, priority and history all stay with it), under the same parent, with a new SUB-001, SUB-002, ... code in the order they were made. The Ticket level is new and starts empty.
 * Only data from before the change is converted: it is recognised by lacking the `subtask` counter. Returns how many records were converted.
 */
export function migrateTicketsToSubtasks(d: Db): number {
  const old = d.items.filter((i) => i.type === "TICKET").sort((a, b) => a.id - b.id);
  const codes = new Map<string, string>();
  old.forEach((t, n) => {
    const code = `SUB-${String(n + 1).padStart(3, "0")}`;
    if (t.code) codes.set(t.code, code);
    t.type = "SUBTASK";
    t.code = code;
  });
  d.seq.subtask = old.length;
  d.seq.ticket = 0;
  // The words that name the old code or level in history and notes follow it.
  const rename = (text: string) => text.replace(/\bTKT-\d+\b/g, (c) => codes.get(c) ?? c).replace(/\bTickets\b/g, "Subtasks").replace(/\bTicket\b/g, "Subtask");
  for (const c of d.comments) if (c.ticketId != null || /\bTKT-\d+\b/.test(c.text)) c.text = rename(c.text);
  for (const i of d.items) for (const a of i.activity) {
    if (/\bTKT-\d+\b|\bTickets?\b/.test(a.text)) a.text = rename(a.text);
    if (a.reopen && (a.reopen.kind as string) === "Ticket") a.reopen.kind = "Subtask";
  }
  return old.length;
}

/** True for stored data made before the Subtask level existed (it has no Subtask counter yet). */
export const needsSubtaskMigration = (stored: { seq?: Record<string, number> | undefined }) => stored.seq !== undefined && stored.seq.subtask === undefined;

/**
 * Puts every unfinished Subtask (and Ticket) in the sprint and POD of the item above it. Before a Backlog item's sprint change reached what is inside it, a Subtask could be left
 * behind in the old sprint; this realigns those (it changes nothing once they match, so it is safe on every load). Finished ones stay where they were finished.
 */
export function alignSprints(d: Db): number {
  const byId = new Map(d.items.map((i) => [i.id, i]));
  let fixed = 0;
  // Twice: a Ticket follows its Subtask, which follows its Backlog item, whatever order they are stored in.
  for (let pass = 0; pass < 2; pass += 1) {
    for (const i of d.items) {
      const parent = i.parentId == null ? undefined : byId.get(i.parentId);
      if (!parent || i.status === "COMPLETED" || parent.status === "COMPLETED") continue;
      if ((i.sprintId ?? null) === (parent.sprintId ?? null) && (i.podId ?? null) === (parent.podId ?? null)) continue;
      i.sprintId = parent.sprintId ?? null;
      i.podId = parent.podId ?? null;
      if (i.sprintId != null && i.historySprintIds[i.historySprintIds.length - 1] !== i.sprintId) i.historySprintIds = [...i.historySprintIds, i.sprintId];
      fixed += 1;
    }
  }
  return fixed;
}
