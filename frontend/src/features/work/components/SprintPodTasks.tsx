"use client";

import TimeBadge from "@/features/timetracking/TimeBadge";
import { sprintLabel } from "@/constants/backlog-options";
import { DisabledTip } from "@/components/ui/DisabledTip";
import { useState } from "react";
import EmptyState from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/Badge";
import { SPRINT_TASKS_POD, UNPLANNED_POD, isPseudoPod } from "@/constants/work";
import type { BacklogItemData, Sprint } from "@/types/backlog";
import type { Pod, WorkEntry } from "@/types/work";
import TaskHistoryModal from "./TaskHistoryModal";
import TaskSprintHours, { carriedChain } from "./TaskSprintHours";
import { carryOverSource } from "@/features/backlog/carryOver";
import { formatDay, formatHours, hoursBySprint } from "../utils";

type DatedSprint = Sprint & { start: string; end: string };

/** The tasks ticked for the next time entry. They belong to one POD of one sprint, plus any Unplanned tasks. */
export type TaskSelection = { sprintId: string; podId: string; itemIds: string[] };

type Group = { pod: Pod; tasks: BacklogItemData[] };

type SprintPodTasksProps = {
  sprints: readonly DatedSprint[];
  pods: readonly Pod[];
  /** Tasks that aren't hidden. */
  items: readonly BacklogItemData[];
  selection: TaskSelection | null;
  /** Tasks already logged by this person, by sprint id: shown disabled in that sprint. */
  loggedBySprint?: Readonly<Record<string, ReadonlySet<string>>>;
  /** Who is logging, and their entries in every sprint (for the hours shown under a ticked task). */
  person: string;
  entries: readonly WorkEntry[];
  /** Every task (hidden too) and every sprint, to follow a carried-over task back to its original. */
  allTasks: readonly BacklogItemData[];
  allSprints: readonly Sprint[];
  /** Everyone's logged entries (for the History view; `entries` above are only the signed-in person's). */
  everyoneEntries?: readonly WorkEntry[];
  onToggle: (sprint: DatedSprint, pod: Pod, item: BacklogItemData) => void;
  /** "Other Work" is ticked: no task can be picked. */
  disabled?: boolean;
};

/** Each selected sprint, its PODs, and under every POD the tasks you can pick from. */
/** Where a task was carried over from: its sprint history first, then (for tasks sent without history) the task it was copied from. */
const carriedFromLabelOf = (task: BacklogItemData, sprints: readonly Sprint[], all: readonly BacklogItemData[]) =>
  carryOverSource(task, sprints) ?? (task.carriedFrom ? (all.find((t) => t.id === task.carriedFrom)?.sprint ?? "an earlier sprint") : null);

export default function SprintPodTasks({ sprints, pods, items, selection, loggedBySprint = {}, person, entries, allTasks, allSprints, everyoneEntries, onToggle, disabled = false }: SprintPodTasksProps) {
  const carriedFromLabel = (task: BacklogItemData) => carriedFromLabelOf(task, allSprints, allTasks);
  // "Sprint 1: 0h | Sprint 2: 5h | Total: 5h" for one task: the signed-in person's hours on it in every sprint it lived in
  // (the task itself and the earlier records it was carried over from), each sprint kept apart, each entry counted once.
  const own = [...new Map(entries.map((e) => [e.id, e])).values()];
  function sprintTime(task: BacklogItemData) {
    const records = [...carriedChain(task, allTasks)].reverse().concat(task);
    const parts = hoursBySprint(records, own, allSprints);
    return { parts, total: parts.reduce((sum, r) => sum + r.hours, 0) };
  }

  // The task whose details are open in the side panel (view only).
  const [viewing, setViewing] = useState<BacklogItemData | null>(null);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-sm font-semibold">Pick what you&apos;re working on</h2>
        <p className="mt-1 text-xs text-muted">Tick tasks from one POD (plus any Backlog tasks), then log your time.</p>
      </div>

      {sprints.every((s) => s.status === "Closed") && (
        <EmptyState
          compact
          title="No running sprint selected"
          description="Closed sprint. Log new time in the running sprint."
        />
      )}

      {/* Closed sprints don't appear here: only the running sprint is worked in. */}
      {sprints.filter((s) => s.status !== "Closed").map((sprint) => {
        const closed = sprint.status === "Closed";
        const logged = loggedBySprint[sprint.id];
        // A task already logged in this sprint is not listed again (unless it's ticked right now); its entry is edited under "Your sprint so far".
        const taken = (t: BacklogItemData) => !!logged?.has(t.id) && !(selection?.sprintId === sprint.id && selection.itemIds.includes(t.id));
        const groups: Group[] = (sprint.podIds ?? [])
          .flatMap((id) => pods.filter((p) => p.id === id))
          .map((pod) => ({ pod, tasks: items.filter((i) => i.sprint === sprint.name && i.podId === pod.id && !taken(i)) }))
          // A POD with no tasks isn't shown here (it stays on Sprint plan).
          .filter((g) => g.tasks.length > 0);
        // Tasks planned into the sprint without a POD (To Do or any other status): listed under the sprint too, in a card with no "Sprint tasks" heading.
        const sprintTasks = items.filter((i) => i.sprint === sprint.name && !i.podId && !taken(i));
        if (sprintTasks.length > 0) groups.push({ pod: { ...SPRINT_TASKS_POD }, tasks: sprintTasks });

        return (
          <section key={sprint.id} aria-label={sprint.name} className="flex flex-col gap-3">
            <h3 className="flex flex-wrap items-baseline gap-x-2 text-sm font-semibold">
              {sprint.name}
              <span className="text-xs font-normal text-muted">
                {formatDay(sprint.start)} – {formatDay(sprint.end)}
              </span>
              {closed && <span className="text-xs font-normal text-muted">· Closed: view only, time can&apos;t be logged</span>}
            </h3>

            {groups.length === 0 ? (
              <EmptyState compact title="No tasks available to work on." />
            ) : (
              groups.map(({ pod, tasks }) => {
                const picked = selection?.sprintId === sprint.id && (isPseudoPod(pod.id) || selection.podId === pod.id) ? selection.itemIds : [];
                return (
                  // Same minimum height for every card; a long list scrolls inside the card, under its header.
                  <div key={pod.id} className="flex min-h-[13rem] flex-col overflow-hidden card-inset">
                    {pod.id !== SPRINT_TASKS_POD.id && (
                      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-2.5">
                        <h4 className="text-sm font-medium">{pod.id === UNPLANNED_POD.id ? "Backlog" : pod.name}</h4>
                        <span className="text-xs tabular-nums text-muted">
                          {tasks.length} {tasks.length === 1 ? "task" : "tasks"}
                        </span>
                      </div>
                    )}
                    {tasks.length === 0 ? (
                      <p className="px-4 py-4 text-sm text-muted">No tasks in this POD yet. Create one with Create backlog.</p>
                    ) : (
                      <ul className="max-h-[20.5rem] min-h-0 flex-1 divide-y divide-border overflow-y-auto pb-2">
                        {tasks.map((task) => {
                          const locked = closed || disabled || taken(task);
                          return (
                            <li key={task.id}>
                              <div className="flex flex-wrap items-center">
                              <DisabledTip reason={locked && (closed ? "This sprint is closed." : disabled ? "Untick “Something else” to pick a task." : taken(task) && "Already logged. Edit it under “Your sprint so far”.")} className="flex min-w-0 flex-1 basis-60 max-sm:basis-full">
                              <label
                                className={`flex min-w-0 flex-1 basis-60 flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5 pl-4 text-sm transition-colors ${
                                  locked ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-hover"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={picked.includes(task.id)}
                                  disabled={locked}
                                  onChange={() => onToggle(sprint, pod, task)}
                                  className="h-4 w-4 shrink-0 accent-[var(--accent)]"
                                />
                                <span className="min-w-0 flex-1 basis-24 break-words line-clamp-2">{task.title}</span>
                                <span className="flex flex-wrap items-center gap-2 max-sm:basis-full max-sm:pl-7">
                                {carriedFromLabel(task) && (
                                  <span className="shrink-0 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11.5px] font-medium text-amber-700 dark:text-amber-300">
                                    Carried from {carriedFromLabel(task)}
                                  </span>
                                )}
                                {!task.assignees?.trim() && (
                                  <span
                                    className="shrink-0 rounded-full border border-border bg-hover px-2 py-0.5 text-[11.5px] font-medium text-muted"
                                    title="No one is assigned to this task yet. Ask its Lead to assign someone."
                                  >
                                    Unassigned
                                  </span>
                                )}
                                <StatusBadge status={task.status} />
                                <TimeBadge time={task.time} />
                                </span>
                              </label>
                              </DisabledTip>
                              {/* Outside the label, so opening the details never ticks the task. */}
                              {(() => {
                                const t = sprintTime(task);
                                const cells = [...t.parts.map((r) => ({ label: sprintLabel(r.name), hours: r.hours })), { label: "Total", hours: t.total }];
                                return (
                                  <>
                                    {/* Wide screens: one line. */}
                                    <span className="ml-auto py-2.5 pl-4 font-mono text-xs text-muted max-sm:hidden" title="Your hours on this task, per sprint">
                                      {cells.map((c) => `${c.label}: ${formatHours(c.hours)}`).join(" | ")}
                                    </span>
                                    {/* Phones: a small table, a heading over each figure. */}
                                    <span role="table" aria-label="Your hours on this task, per sprint" className="min-w-0 flex-1 basis-0 pb-2.5 pl-11 sm:hidden">
                                      <span role="row" className="grid auto-cols-fr grid-flow-col divide-x divide-border overflow-hidden rounded-md border border-border text-center">
                                        {cells.map((c) => (
                                          <span key={c.label} role="cell" className={`flex min-w-0 flex-col px-1.5 py-1 ${c.label === "Total" ? "bg-hover font-semibold text-foreground" : "text-muted"}`}>
                                            <span className="truncate text-[11.5px] uppercase tracking-wide">{c.label}</span>
                                            <span className="font-mono text-xs tabular-nums">{formatHours(c.hours)}</span>
                                          </span>
                                        ))}
                                      </span>
                                    </span>
                                  </>
                                );
                              })()}
                              <button
                                type="button"
                                onClick={() => setViewing(task)}
                                aria-label={`View ${task.title}`}
                                className="shrink-0 px-4 py-2.5 text-xs font-medium text-accent max-sm:ml-auto max-sm:self-center max-sm:pb-2.5 max-sm:pl-2 max-sm:pr-3 max-sm:pt-0 hover:underline focus-visible:outline-2 focus-visible:outline-accent"
                              >
                                View
                              </button>
                              </div>
                              {picked.includes(task.id) && (
                                <TaskSprintHours task={task} sprint={sprint} person={person} entries={entries} allTasks={allTasks} allSprints={allSprints} />
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                );
              })
            )}
          </section>
        );
      })}
      {viewing && (
        <TaskHistoryModal key={viewing.id} item={viewing} allTasks={allTasks} allSprints={allSprints} allEntries={everyoneEntries ?? entries} onlyMine onClose={() => setViewing(null)} />
      )}
    </div>
  );
}
