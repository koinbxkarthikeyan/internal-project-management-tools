import type { ReactNode } from "react";
import { PriorityBadge, StatusBadge } from "@/components/ui/Badge";
import { SprintStatusPill } from "@/features/backlog/components/SprintHeaderTitle";
import { GRIP_KINDS, TaskGrip, type GripKind } from "@/features/backlog/components/TaskGrip";
import type { Priority, Status } from "@/types/backlog";

/** One row of a colour table: the example as the page shows it, what it means, and why it has that colour. */
type Row<T> = [value: T, means: string, why: string];

const STATUS_KEY: Row<Status>[] = [
  ["Open", "Not started yet (shown as To Do).", "Slate grey and an empty circle: nothing has started, so it has no strong colour."],
  ["In progress", "Someone is working on it.", "Violet and a clock: the colour of work under way, apart from the red, amber and green that mean problems or results."],
  ["Ready for QA", "The work is finished and waits for QA to test it.", "Cyan and a circle with a mark: work waiting to be handed over, a cool colour that stands apart from the others."],
  ["Testing", "QA is testing it.", "Indigo and a ticked circle: close to violet because it is still work under way, but a different shade so QA's step is easy to see."],
  ["Blocked", "It cannot go on until something else is fixed or answered.", "Rose-red and a barred circle: red reads as \"stop\", and it is the one status that needs someone's attention."],
  ["On hold", "Paused on purpose; it is not being worked on for now.", "Amber and a pause sign: a caution colour, softer than red because nothing is wrong."],
  ["Done", "Finished and checked.", "Green and a tick: the colour of done and safe, the only green among the statuses."],
];

const PRIORITY_KEY: Row<Priority>[] = [
  ["Critical", "Top urgency: do it first.", "Red and three arrows up: the hottest colour for the most urgent work."],
  ["High", "Important: do it soon.", "Orange and two arrows up: one step below red."],
  ["Medium", "Normal importance.", "Blue and one arrow up: calm and neutral, the everyday level."],
  ["Low", "Can wait.", "Teal and one arrow down: cool and low-key."],
  ["Not set", "No priority has been chosen yet.", "Grey outline and a dash: it has no colour because nothing was chosen."],
];

const SPRINT_KEY: Row<"Active" | "Paused" | "Closed">[] = [
  ["Active", "The sprint that is running now. Only one sprint runs at a time.", "Green: it is live."],
  ["Paused", "A planned sprint that waits its turn. It starts when the running sprint closes (or press Start sprint).", "Amber: ready, but not started."],
  ["Closed", "Finished and read-only. Its unfinished tasks were carried to the next sprint, the Backlog or marked Done.", "Grey: over, so it fades into the background."],
];

const GRIP_KEY: Row<GripKind>[] = [
  ["carry", "It was carried over from another sprint when that sprint closed. The line under its title says where it came from.", "Blues and teal: cool colours, as it arrived from earlier work."],
  ["new", "It was created in this sprint (or the Backlog) and has not moved.", "Green, yellow and orange: fresh, warm colours."],
  ["move", "You or an Admin moved it from one sprint to another by hand.", "Purple, pink and lilac: a different family, so a hand-moved task stands out."],
];

const COLS = "grid grid-cols-[8.5rem_minmax(0,1fr)] gap-x-4 gap-y-1 px-3 py-2 md:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)]";

/** A three-column table: Looks like (the example as the page draws it), What it means, Why this colour. */
function KeyTable<T extends string>({ title, rows, example }: { title: string; rows: Row<T>[]; example: (v: T) => ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-1.5">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">{title}</h4>
      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        <div aria-hidden="true" className={`${COLS} hidden border-b border-border bg-hover text-[11.5px] font-semibold uppercase tracking-wide text-muted md:grid`}>
          <span>Looks like</span>
          <span>What it means</span>
          <span>Why this colour</span>
        </div>
        <ul>
          {rows.map(([v, means, why]) => (
            <li key={v} className={`${COLS} items-start border-b border-border/70 text-[13px] last:border-b-0`}>
              <span className="row-span-2 md:row-span-1">{example(v)}</span>
              <span>{means}</span>
              <span className="col-start-2 text-muted md:col-start-auto">{why}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Group({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="mt-0.5 text-sm text-muted">{intro}</p>
      </div>
      {children}
    </div>
  );
}

/** Every status, priority and sprint state as the pages draw it: the example, what it means and why it has that colour. */
export function StatusPriorityKey() {
  return (
    <div className="flex flex-col gap-8">
      <Group title="Status and priority" intro="Every task row shows its Priority and its Status in these colours.">
        <KeyTable title="Status" rows={STATUS_KEY} example={(v) => <StatusBadge status={v} />} />
        <KeyTable title="Priority" rows={PRIORITY_KEY} example={(v) => <PriorityBadge priority={v} />} />
      </Group>
      <Group title="Sprint" intro="The coloured pill beside a sprint's name on Sprint plan.">
        <KeyTable title="Sprint state" rows={SPRINT_KEY} example={(v) => <SprintStatusPill status={v} />} />
      </Group>
    </div>
  );
}

/** The coloured grip at the left of a task row (Sprint plan): what each colour set means and why, and how to use the grip. */
export default function ColourKey() {
  return (
    <Group title="The coloured grip" intro="The six dots at the left of every task row on Sprint plan show where the task came from.">
      <KeyTable
        title="Task kind"
        rows={GRIP_KEY}
        example={(k) => (
          <span className="inline-flex items-center gap-2 font-medium">
            <TaskGrip kind={k} />
            {GRIP_KINDS[k].label}
          </span>
        )}
      />
      <p className="text-[13px] text-muted">
        Hold a row by the grip and drop it on another sprint or the Backlog to move the task, or higher or lower in the same list to reorder it. With the keyboard, select the row and press Alt + Up or Alt + Down. Only the colour changes with the kind of task; it never changes what the task can do.
      </p>
    </Group>
  );
}
