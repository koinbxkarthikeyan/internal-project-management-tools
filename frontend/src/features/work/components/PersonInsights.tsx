"use client";

import { useState } from "react";
import { statusLabel } from "@/constants/backlog-options";
import { FOCUS_HOURS_PER_DAY } from "@/constants/work";
import type { BacklogItemData, Sprint, Status } from "@/types/backlog";
import type { WorkEntry } from "@/types/work";
import { eachDay, formatDay, formatHours, hoursStanding, isWeekend, percentOfTotal } from "../utils";
import { Donut, HBars, Legend, LineChart, Ring, StackBars, type Slice } from "./charts";

const KIND_COLORS: Record<string, string> = { Backend: "#4a8fe0", Frontend: "#ff6b6b", Mobile: "#f5a524", Testing: "#5fcf8e", Design: "#a78bfa" };
const FALLBACK = ["#4ad0c0", "#e6558a", "#8fdc57", "#8a94ab"];
const STATUS_COLORS: Record<Status, string> = { Open: "#3b82f6", "In progress": "#8b5cf6", "Ready for QA": "#06b6d4", Testing: "#6366f1", Blocked: "#ef4444", "On hold": "#f59e0b", Done: "#10b981" };
const GREEN = "#5fcf8e";
const RED = "#ff5c52";
const AMBER = "#f5a524";
const ACCENT = "var(--accent)";

const sum = (list: readonly WorkEntry[]) => list.reduce((t, e) => t + e.hours, 0);
const assigneeKeys = (value?: string) => (value ?? "").split(",").map((n) => n.trim().replace(/^@+/, "").trim().toLowerCase()).filter(Boolean);
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
/** The first choice in the list: everybody together. */
const TEAM = "Whole team";
/** More people than this and the chips are folded behind a search box and "Show all". */
const FEW = 8;
const round = (n: number) => Math.round(n * 10) / 10;

/**
 * Logged-user insights on the "By person" view: pick a person, read their work summary, and see it as charts that follow the pick: progress against the sprint's hours, hours per
 * day, hours by kind of work, hours per task, their share of the team in each sprint and the status of their tasks. Everything comes from the entries, tasks and expected hours the
 * page already has (so what a person may see here is what the page already lets them see); nothing is stored or made up.
 */
export default function PersonInsights({ people, entries, tasks, allTasks, sprints, expOf }: {
  people: readonly string[];
  /** The logged entries in the chosen sprints (everyone's, or only what the signed-in person may see). */
  entries: readonly WorkEntry[];
  /** The tasks of the chosen sprints. */
  tasks: readonly BacklogItemData[];
  allTasks: readonly BacklogItemData[];
  sprints: readonly (Sprint & { start: string; end: string })[];
  expOf: (person: string) => { soFar: number; total: number };
}) {
  // The whole team is shown at the start (when there is anybody to show).
  const firstWithHours = "";
  const [picked, setPicked] = useState("");
  const [find, setFind] = useState("");
  const [all, setAll] = useState(false);
  const person = people.includes(picked) ? picked : people.length ? TEAM : firstWithHours;
  if (!person) return null;
  const team = person === TEAM;

  // The chips: all of them while searching or after "Show all"; otherwise the first few plus the chosen person.
  const query = find.trim().toLowerCase();
  const matching = query ? people.filter((p) => p.toLowerCase().includes(query)) : people;
  const collapsed = !query && !all && people.length > FEW;
  const shown = collapsed ? people.filter((p, i) => i < FEW || p === person) : matching;
  const hidden = collapsed ? people.length - shown.length : 0;

  const list = team ? [...entries] : entries.filter((e) => e.person === person);
  const logged = sum(list);
  const { soFar, total } = team ? people.reduce((t, p) => ({ soFar: t.soFar + expOf(p).soFar, total: t.total + expOf(p).total }), { soFar: 0, total: 0 }) : expOf(person);
  const standing = hoursStanding(logged, soFar, total);
  const tone = standing.tone === "over" ? RED : standing.tone === "below" ? AMBER : GREEN;
  const teamHours = sum(entries);

  // Hours per day: each entry's hours are spread evenly over its working days (all its days when it only spans a weekend), as the Across the sprint view does.
  const days = [...new Set(sprints.flatMap((s) => eachDay(s.start, s.end)))].sort();
  const perDay = new Map<string, number>();
  for (const e of list) {
    const span = eachDay(e.from, e.to).filter((d) => days.includes(d));
    const working = span.filter((d) => !isWeekend(d));
    const target = working.length ? working : span;
    for (const d of target) perDay.set(d, (perDay.get(d) ?? 0) + e.hours / target.length);
  }
  const dayPoints = days.filter((d) => !isWeekend(d) || (perDay.get(d) ?? 0) > 0).map((d) => ({ key: d, text: formatDay(d), value: round(perDay.get(d) ?? 0) }));
  const daysLogged = [...perDay.values()].filter((h) => h > 0).length;

  // Hours by kind of work.
  const kinds = [...new Set(list.map((e) => e.kind))];
  const kindSlices: Slice[] = kinds.map((k, i) => ({ label: k, value: sum(list.filter((e) => e.kind === k)), color: KIND_COLORS[k] ?? FALLBACK[i % FALLBACK.length] })).sort((a, b) => b.value - a.value);

  // Hours per task: an entry on several tasks is shared equally between them (the person's total stays exactly what they logged).
  const perTask = new Map<string, number>();
  for (const e of list) {
    const ids = e.itemIds?.length ? e.itemIds : [`e:${e.id}`];
    for (const id of ids) perTask.set(id, (perTask.get(id) ?? 0) + e.hours / ids.length);
  }
  const titleOf = (id: string) => allTasks.find((t) => t.id === id)?.title ?? tasks.find((t) => t.id === id)?.title ?? list.find((e) => `e:${e.id}` === id)?.task ?? id;
  const taskRows = [...perTask].map(([id, value]) => ({ label: titleOf(id), value, color: ACCENT })).sort((a, b) => b.value - a.value);
  const shownTasks = taskRows.slice(0, 6);
  const otherHours = taskRows.slice(6).reduce((t, r) => t + r.value, 0);
  if (otherHours > 0) shownTasks.push({ label: `${taskRows.length - 6} more`, value: otherHours, color: "var(--muted)" });

  // Contribution in each sprint: the person's hours and everyone else's.
  const sprintRows = sprints.map((s) => {
    const inSprint = entries.filter((e) => e.sprintId === s.id);
    const mine = team ? sum(inSprint) : sum(inSprint.filter((e) => e.person === person));
    return { label: s.name, a: mine, b: team ? 0 : sum(inSprint) - mine };
  });

  // The status of their tasks: those that name them in Assignees and those they logged time on.
  const loggedOn = new Set(list.flatMap((e) => e.itemIds ?? []));
  const own = team ? [...tasks] : tasks.filter((t) => assigneeKeys(t.assignees).includes(person.toLowerCase()) || loggedOn.has(t.id));
  const statusSlices: Slice[] = (Object.keys(STATUS_COLORS) as Status[]).map((s) => ({ label: statusLabel(s), value: own.filter((t) => t.status === s).length, color: STATUS_COLORS[s] })).filter((s) => s.value > 0);

  const share = percentOfTotal(logged, teamHours);
  const summary: { label: string; value: string; note?: string }[] = [
    { label: "Logged", value: formatHours(logged), note: standing.label },
    { label: "Expected so far", value: formatHours(soFar), note: `of ${formatHours(total)} sprint hours` },
    { label: "Of sprint hours", value: `${percentOfTotal(logged, total)}%` },
    { label: "Days with hours", value: String(daysLogged), note: `of ${days.filter((d) => !isWeekend(d)).length} working days` },
    { label: "Tasks worked on", value: String(loggedOn.size), note: team ? `${own.length} tasks in these sprints` : `${own.length} assigned or worked` },
    { label: "Share of team hours", value: `${share}%`, note: `${formatHours(logged)} of ${formatHours(teamHours)}` },
  ];

  return (
    <section aria-label="Logged user insights" className="@container flex flex-col gap-4">
      {/* The flow of the section: pick a person, read their summary, see it as charts. */}
      <ol aria-hidden="true" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
        {["Pick a person", "Work summary", "Charts"].map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <span className="grid size-5 place-items-center rounded-full bg-accent text-[11.5px] font-semibold text-accent-foreground">{i + 1}</span>
            {s}
            {i < 2 && <span className="mx-1 h-px w-6 bg-border" />}
          </li>
        ))}
      </ol>

      {/* Many people: a search box, and only the first few chips until "Show all" (the chosen person is always shown). */}
      <div className="flex flex-wrap items-center gap-2">
        {people.length > FEW && (
          <input
            type="search"
            value={find}
            onChange={(e) => setFind(e.target.value)}
            placeholder={`Find one of ${people.length} people`}
            aria-label="Find a person"
            className="field h-8 w-48 px-3 text-sm placeholder:text-muted"
          />
        )}
        <div role="group" aria-label="Pick a person" className="contents">
          {[TEAM, ...shown].map((p) => {
            const on = p === person;
            return (
              <button
                key={p}
                type="button"
                aria-pressed={on}
                onClick={() => setPicked(p)}
                className={`flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent ${on ? "border-accent bg-accent-soft font-medium text-accent" : "border-border text-muted hover:bg-hover hover:text-foreground"}`}
              >
                <span className={`grid size-6 place-items-center rounded-full text-[11.5px] font-semibold ${on ? "bg-accent text-accent-foreground" : "bg-hover text-foreground"}`}>{p === TEAM ? "All" : initials(p)}</span>
                {p}
              </button>
            );
          })}
        </div>
        {hidden > 0 && (
          <button type="button" onClick={() => setAll(true)} className="rounded-full px-3 py-1 text-sm font-medium text-accent hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent">
            Show all {people.length}
          </button>
        )}
        {all && !query && people.length > FEW && (
          <button type="button" onClick={() => setAll(false)} className="rounded-full px-3 py-1 text-sm text-muted hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent">
            Show fewer
          </button>
        )}
        {query && matching.length === 0 && <span className="text-sm text-muted">Nobody matches &ldquo;{find.trim()}&rdquo;.</span>}
      </div>

      <dl aria-live="polite" aria-label={`${person}: work summary`} className="grid grid-cols-2 divide-x divide-y divide-border overflow-hidden rounded-xl border border-border sm:grid-cols-3 lg:grid-cols-6 lg:divide-y-0">
        {summary.map((s) => (
          <div key={s.label} className="flex flex-col px-3 py-2">
            <dt className="text-xs text-muted">{s.label}</dt>
            <dd className="text-lg font-semibold tabular-nums leading-tight">{s.value}</dd>
            {s.note && <dd className="text-xs text-muted">{s.note}</dd>}
          </div>
        ))}
      </dl>

      {list.length === 0 && <p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted">{team ? "No hours are logged" : `${person} has not logged any hours`} in these sprints yet.{team ? "" : " Their assigned tasks are still shown below."}</p>}

      <div className="grid gap-x-6 gap-y-5 @xl:grid-cols-2 @4xl:grid-cols-3">
        <Chart title="Progress against the sprint" note="Logged hours against the whole sprint. The tick is where they should be by now.">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Ring value={logged} max={total} mark={soFar} color={tone} centre={`${percentOfTotal(logged, total)}%`} sub="of sprint hours" label={`${person}: ${formatHours(logged)} logged of ${formatHours(total)} sprint hours`} />
            <Legend format={formatHours} slices={[{ label: "Logged", value: logged, color: tone }, { label: "Expected so far", value: soFar, color: "var(--foreground)" }, { label: "Sprint total", value: total, color: "var(--border)" }]} />
          </div>
        </Chart>

        <Chart title="Hours per day" note={`Logged hours spread over the working days. The dashed line is ${FOCUS_HOURS_PER_DAY}h, a full planned day.`}>
          <LineChart points={dayPoints} reference={FOCUS_HOURS_PER_DAY} referenceLabel="A planned day" format={formatHours} label={`${person}: hours logged per day`} color={ACCENT} />
        </Chart>

        <Chart title="Hours by kind of work" note="What the logged time was spent on.">
          {kindSlices.length === 0 ? (
            <Empty />
          ) : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Donut slices={kindSlices} centre={formatHours(logged)} sub="logged" label={`${person}: hours by kind of work`} />
              <div className="min-w-32 flex-1">
                <Legend slices={kindSlices} format={formatHours} />
              </div>
            </div>
          )}
        </Chart>

        <Chart title="Hours per task" note="The tasks most time went on.">
          {shownTasks.length === 0 ? <Empty /> : <HBars rows={shownTasks} format={formatHours} />}
        </Chart>

        {!team && <Chart title="Contribution by sprint" note="Their hours next to everyone else's in each sprint.">
          {sprintRows.length === 0 ? <Empty /> : <StackBars rows={sprintRows} aLabel={person} bLabel="Everyone else" aColor={ACCENT} format={formatHours} />}
        </Chart>}

        <Chart title={team ? "Status of all tasks" : "Status of their tasks"} note={team ? "Every task in the chosen sprints." : "The tasks assigned to them or that they logged time on."}>
          {statusSlices.length === 0 ? (
            <Empty />
          ) : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Donut slices={statusSlices} centre={String(own.length)} sub={own.length === 1 ? "task" : "tasks"} label={`${person}: tasks by status`} />
              <div className="min-w-32 flex-1">
                <Legend slices={statusSlices} format={(n) => String(n)} />
              </div>
            </div>
          )}
        </Chart>
      </div>
    </section>
  );
}

function Chart({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <figure className="flex min-w-0 flex-col gap-2 border-t border-border pt-3">
      <figcaption>
        <p className="text-sm font-semibold leading-snug">{title}</p>
        <p className="text-xs leading-snug text-muted">{note}</p>
      </figcaption>
      {children}
    </figure>
  );
}

const Empty = () => <p className="text-sm text-muted">Nothing to show yet.</p>;
