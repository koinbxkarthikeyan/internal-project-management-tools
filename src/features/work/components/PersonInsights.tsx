"use client";

import { useMemo, useState } from "react";
import { statusLabel } from "@/constants/backlog-options";
import { FOCUS_HOURS_PER_DAY } from "@/constants/work";
import type { BacklogItemData, Sprint, Status } from "@/types/backlog";
import type { WorkEntry } from "@/types/work";
import { eachDay, formatDay, formatHours, isWeekend, percentOfTotal } from "../utils";
import { Donut, HBars, Legend, LineChart, Ring, StackBars } from "./charts";

const WHOLE = "";
const FIRST = 8;
const STATUS_COLOR: Record<Status, string> = { Open: "#64748b", "In progress": "#8b5cf6", Blocked: "#f43f5e", "On hold": "#f59e0b", Completed: "#10b981" };
const STATUSES = Object.keys(STATUS_COLOR) as Status[];
const GREEN = "#10b981";
const AMBER = "#f59e0b";
const RED = "#ef4444";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
const keys = (v?: string) => (v ?? "").split(",").map((n) => n.trim().replace(/^@+/, "").trim().toLowerCase()).filter(Boolean);
const sum = (list: readonly WorkEntry[]) => list.reduce((s, e) => s + e.hours, 0);

type Props = {
  people: readonly string[];
  entries: readonly WorkEntry[];
  tasks: readonly BacklogItemData[];
  sprints: readonly (Sprint & { start: string; end: string })[];
  expOf: (person: string) => { soFar: number; total: number };
  colorOf: (taskId: string) => string;
  kindColor: (kind: string) => string;
  details: Readonly<Record<string, string>>;
};

function Chart({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-2 border-t border-border pt-3">
      <div>
        <h4 className="text-sm font-semibold">{title}</h4>
        <p className="text-xs text-muted">{note}</p>
      </div>
      {children}
    </section>
  );
}

/**
 * The top of the By person tab: pick the whole team or one person, read a summary strip, and see six charts of the same hours. Everything is worked out from the
 * entries, tasks and sprints the page already has; nothing is stored. With only one person (someone who sees just their own work) there is no picker.
 */
export default function PersonInsights({ people, entries, tasks, sprints, expOf, colorOf, kindColor, details }: Props) {
  const solo = people.length === 1;
  const [chosen, setChosen] = useState(WHOLE);
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const person = solo ? people[0] : chosen;
  const team = person === WHOLE;

  const sorted = useMemo(() => [...people].sort((a, b) => a.localeCompare(b)), [people]);
  const many = sorted.length > FIRST;
  const q = query.trim().toLowerCase();
  const matches = q ? sorted.filter((p) => p.toLowerCase().includes(q)) : sorted;
  let shown = many && !all && !q ? matches.slice(0, FIRST) : matches;
  if (person && !shown.includes(person)) shown = [person, ...shown]; // the chosen person is always visible

  const es = team ? entries : entries.filter((e) => e.person === person);
  const myTasks = team ? tasks : tasks.filter((t) => keys(t.assignees).includes(person.toLowerCase()));
  const logged = sum(es);
  const teamLogged = sum(entries);
  const expected = team ? people.reduce((s, p) => s + expOf(p).soFar, 0) : expOf(person).soFar;
  const total = team ? people.reduce((s, p) => s + expOf(p).total, 0) : expOf(person).total;

  // Hours per working day: an entry's hours are shared over the working days it covers (all its days if it has none).
  const perDay = new Map<string, number>();
  for (const e of es) {
    const days = eachDay(e.from, e.to);
    const work = days.filter((d) => !isWeekend(d));
    const use = work.length ? work : days;
    for (const d of use) perDay.set(d, (perDay.get(d) ?? 0) + e.hours / use.length);
  }
  const sprintDays = sprints.flatMap((s) => eachDay(s.start, s.end)).filter((d) => !isWeekend(d));
  const days = [...new Set([...sprintDays, ...perDay.keys()])].sort();
  const daysWithHours = [...perDay.values()].filter((h) => h > 0).length;

  // Hours per task: an entry on several tasks shares its hours equally between them; other work stays under its own description.
  const perTask = new Map<string, { title: string; hours: number; color: string }>();
  for (const e of es) {
    const ids = e.itemIds?.length ? e.itemIds : [`e:${e.task || e.id}`];
    for (const id of ids) {
      const t = tasks.find((x) => x.id === id);
      const row = perTask.get(id) ?? { title: t?.title ?? (e.task || "Other work"), hours: 0, color: id.startsWith("e:") ? "#8a94ab" : colorOf(id) };
      row.hours += e.hours / ids.length;
      perTask.set(id, row);
    }
  }
  const taskRows = [...perTask.values()].sort((a, b) => b.hours - a.hours);
  const worked = [...perTask.keys()].filter((k) => !k.startsWith("e:")).length;

  const kinds = [...new Set(es.map((e) => e.kind))].map((k) => ({ label: k, value: sum(es.filter((e) => e.kind === k)), color: kindColor(k) })).sort((a, b) => b.value - a.value);
  const statuses = STATUSES.map((s) => ({ label: statusLabel(s), value: myTasks.filter((t) => t.status === s).length, color: STATUS_COLOR[s] })).filter((s) => s.value > 0);
  const bySprint = sprints.map((s) => {
    const inSprint = entries.filter((e) => e.sprintId === s.id);
    const mine = sum(inSprint.filter((e) => e.person === person));
    return { label: s.name, parts: [{ label: person, value: mine, color: "#4a8fe0" }, { label: "Everyone else", value: sum(inSprint) - mine, color: "#94a3b8" }] };
  });

  const pct = expected > 0 ? logged / expected : 0;
  const tone = logged === 0 ? AMBER : pct > 1.0005 ? RED : pct >= 0.9 ? GREEN : AMBER;
  const gap = expected - logged;
  const summary: [string, string, string?][] = [
    ["Logged", formatHours(logged), gap > 0.005 ? `${formatHours(gap)} below expected` : gap < -0.005 ? `${formatHours(-gap)} above expected` : "on track"],
    ["Expected so far", formatHours(expected), `of ${formatHours(total)} sprint hours`],
    ["Of sprint hours", `${percentOfTotal(logged, total)}%`],
    ["Days with hours", String(daysWithHours), `of ${days.length} working days`],
    ["Tasks worked on", String(worked), `${myTasks.length} ${myTasks.length === 1 ? "task" : "tasks"} in these sprints`],
    ["Share of team hours", team ? "100%" : `${percentOfTotal(logged, teamLogged)}%`, `${formatHours(logged)} of ${formatHours(teamLogged)}`],
  ];

  return (
    <section aria-label="Insights" className="mb-5 flex flex-col gap-4 border-b border-border pb-5">
      {!solo && (
        <ol aria-label="Steps" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          {["Pick a person", "Work summary", "Charts"].map((t, i) => (
            <li key={t} className="flex items-center gap-3">
              {i > 0 && <span aria-hidden="true" className="h-px w-10 bg-border" />}
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[11px] font-semibold text-accent-foreground">{i + 1}</span>
                {t}
              </span>
            </li>
          ))}
        </ol>
      )}

      {!solo && (
        <div role="group" aria-label="Person" className="flex flex-wrap items-center gap-2">
          {many && (
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Find one of ${sorted.length} people`}
              aria-label={`Find one of ${sorted.length} people`}
              className="h-9 w-52 rounded-xl border border-border bg-background px-3 text-sm outline-none! focus-visible:border-accent"
            />
          )}
          {!q && (
            <button type="button" aria-pressed={team} onClick={() => setChosen(WHOLE)} className={chip(team)}>
              <span className="rounded-full bg-accent px-1.5 text-[10px] font-semibold text-accent-foreground">All</span> Whole team
            </button>
          )}
          {shown.map((p) => (
            <button key={p} type="button" aria-pressed={person === p} onClick={() => setChosen(p)} title={details[p]} className={chip(person === p)}>
              <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center rounded-full bg-hover text-[10px] font-semibold">{initials(p)}</span>
              {p}
            </button>
          ))}
          {many && !q && (
            <button type="button" onClick={() => setAll((a) => !a)} className="rounded-full px-3 py-1 text-sm font-medium text-accent hover:underline">
              {all ? "Show fewer" : `Show all ${sorted.length}`}
            </button>
          )}
        </div>
      )}

      <dl aria-label="Work summary" className="grid grid-cols-2 divide-x divide-y divide-border overflow-hidden rounded-xl border border-border sm:grid-cols-3 lg:grid-cols-6 lg:divide-y-0">
        {summary.map(([k, v, note]) => (
          <div key={k} className="px-3 py-2">
            <dt className="text-[11px] text-muted">{k}</dt>
            <dd className="text-base font-semibold tabular-nums">{v}</dd>
            {note && <dd className="text-[11px] text-muted">{note}</dd>}
          </div>
        ))}
      </dl>

      {logged === 0 && (
        <p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted">
          {team ? "No hours are logged in these sprints yet." : `${person} has not logged hours in these sprints yet.`}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <div className="@container">
          <div className="grid gap-x-6 gap-y-5 @xl:grid-cols-2 @4xl:grid-cols-3">
            <Chart title="Progress against the sprint" note="Logged hours against the whole sprint. The tick is where they should be by now.">
              <div className="flex items-center gap-4">
                <Ring value={total > 0 ? logged / total : 0} mark={total > 0 ? expected / total : undefined} color={tone} label={`${formatHours(logged)} logged of ${formatHours(total)} sprint hours, ${formatHours(expected)} expected so far`}>
                  <span className="text-xl font-semibold tabular-nums">{percentOfTotal(logged, total)}%</span>
                  <span className="text-[10px] text-muted">of sprint hours</span>
                </Ring>
                <Legend items={[{ label: "Logged", color: tone, note: formatHours(logged) }, { label: "Expected so far", color: "#94a3b8", note: formatHours(expected) }, { label: "Sprint total", color: "var(--hover)", note: formatHours(total) }]} />
              </div>
            </Chart>

            <Chart title="Hours per day" note={`Logged hours spread over the working days. The dashed line is ${FOCUS_HOURS_PER_DAY}h, a full planned day.`}>
              {days.length > 0 ? (
                <LineChart points={days.map((d) => ({ x: formatDay(d).replace(/\s\d{4}$/, ""), y: Math.round((perDay.get(d) ?? 0) * 100) / 100 }))} reference={FOCUS_HOURS_PER_DAY} referenceLabel={`${FOCUS_HOURS_PER_DAY}h`} label={`Hours per day, ${daysWithHours} days with hours`} />
              ) : (
                <p className="text-sm text-muted">No days in the sprint yet.</p>
              )}
            </Chart>

            <Chart title="Hours by kind of work" note="What the logged time was spent on.">
              {kinds.length > 0 ? (
                <div className="flex items-center gap-4">
                  <Donut data={kinds} label={`Hours by kind of work: ${kinds.map((k) => `${k.label} ${formatHours(k.value)}`).join(", ")}`}>
                    <span className="text-base font-semibold tabular-nums">{formatHours(logged)}</span>
                    <span className="text-[10px] text-muted">logged</span>
                  </Donut>
                  <Legend items={kinds.map((k) => ({ label: k.label, color: k.color, note: formatHours(k.value) }))} />
                </div>
              ) : (
                <p className="text-sm text-muted">No hours logged yet.</p>
              )}
            </Chart>

            <Chart title="Hours per task" note="The tasks most time went on.">
              {taskRows.length > 0 ? (
                <>
                  <HBars rows={taskRows.slice(0, 6).map((r) => ({ label: r.title, value: r.hours, color: r.color }))} label="Hours per task" format={formatHours} />
                  {taskRows.length > 6 && <p className="text-xs text-muted">{taskRows.length - 6} more</p>}
                </>
              ) : (
                <p className="text-sm text-muted">No hours logged yet.</p>
              )}
            </Chart>

            {!team && (
              <Chart title="Contribution by sprint" note={`${person} and everyone else, per sprint.`}>
                <StackBars rows={bySprint} label="Contribution by sprint" format={formatHours} />
                <Legend items={[{ label: person, color: "#4a8fe0" }, { label: "Everyone else", color: "#94a3b8" }]} />
              </Chart>
            )}

            <Chart title={team ? "Status of all tasks" : "Status of their tasks"} note="Every task in the chosen sprints.">
              {statuses.length > 0 ? (
                <div className="flex items-center gap-4">
                  <Donut data={statuses} label={`Tasks by status: ${statuses.map((s) => `${s.label} ${s.value}`).join(", ")}`}>
                    <span className="text-base font-semibold tabular-nums">{myTasks.length}</span>
                    <span className="text-[10px] text-muted">tasks</span>
                  </Donut>
                  <Legend items={statuses.map((s) => ({ label: s.label, color: s.color, note: String(s.value) }))} />
                </div>
              ) : (
                <p className="text-sm text-muted">{team ? "No tasks in these sprints." : "No tasks assigned."}</p>
              )}
            </Chart>
          </div>
        </div>
      </div>
    </section>
  );
}

const chip = (on: boolean) =>
  `inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent ${on ? "border-accent bg-accent-soft font-medium text-accent" : "border-border bg-surface hover:bg-hover"}`;
