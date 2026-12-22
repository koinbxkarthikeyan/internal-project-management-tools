"use client";

import Link from "next/link";
import { ArrowRightIcon } from "@/components/ui/icons";
import { ACTIONS, PAGE_INFO, POPUPS, PROBLEMS, type Kind } from "../data";
import { PriorityBadge, StatusBadge, StatusIcon } from "@/components/ui/Badge";
import { PRIORITIES } from "@/constants/backlog-options";
import { statusLabel } from "@/constants/backlog-options";
import type { Priority, Status } from "@/types/backlog";
import type { PageLink } from "@/features/overview/pageList";

const head = "scroll-mt-4 text-lg font-semibold tracking-tight";

export function Popups({ kind }: { kind: Kind }) {
  const rows = POPUPS.filter((p) => p.kinds.includes(kind));
  if (rows.length === 0) return null;
  return (
    <section id="popups" aria-labelledby="popups-h" className="flex flex-col gap-3 [contain-intrinsic-size:auto_28rem] [content-visibility:auto]">
      <div>
        <h2 id="popups-h" className={head}>Pop-ups and windows</h2>
        <p className="text-sm text-muted">The windows the app opens over a page, what they ask and how to leave them. Esc closes any of them.</p>
      </div>
      <div className="rt-box rounded-2xl border border-border bg-surface">
        <table className="rt w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-muted">
            <tr>{["Window", "Opens when", "It asks", "Buttons"].map((h) => <th key={h} scope="col" className="px-4 py-2 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((p) => (
              <tr key={p.name} className="align-top">
                <td data-primary className="px-4 py-2 font-medium">{p.name}</td>
                <td data-label="Opens when" className="px-4 py-2 text-muted">{p.opens}</td>
                <td data-label="It asks" className="px-4 py-2 text-muted">{p.asks}</td>
                <td data-label="Buttons" className="px-4 py-2 text-muted">{p.buttons}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function Problems({ kind }: { kind: Kind }) {
  const groups = PROBLEMS.map((g) => ({ ...g, items: g.items.filter((i) => i.kinds.includes(kind)) })).filter((g) => g.items.length > 0);
  if (groups.length === 0) return null;
  return (
    <section id="errors" aria-labelledby="errors-h" className="flex flex-col gap-4 [contain-intrinsic-size:auto_28rem] [content-visibility:auto]">
      <div>
        <h2 id="errors-h" className={head}>Errors and warnings</h2>
        <p className="text-sm text-muted">
          The messages the app shows, in its own words. A <span className="rounded-full bg-danger/10 px-2 py-0.5 text-xs font-medium text-danger">Error</span> means nothing was saved; a{" "}
          <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-600 dark:text-amber-400">Warning</span> means something was left out or changed.
        </p>
      </div>
      {groups.map((g) => (
        <details key={g.group} className="group rounded-2xl border border-border bg-background/40">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-2.5 hover:bg-hover [&::-webkit-details-marker]:hidden">
            <span className="text-sm font-semibold">{g.group} <span className="font-normal text-muted">({g.items.length})</span></span>
            <span aria-hidden className="text-muted transition-transform duration-150 group-open:rotate-180">⌄</span>
          </summary>
          <ul className="flex flex-col gap-2 border-t border-border p-3">
            {g.items.map((p) => (
              <li key={p.text} className={`rounded-xl border bg-surface px-4 py-3 ${p.level === "error" ? "border-danger/30" : "border-amber-500/30"}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${p.level === "error" ? "bg-danger/10 text-danger" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"}`}>{p.level === "error" ? "Error" : "Warning"}</span>
                  <p className="min-w-0 text-sm font-medium">&ldquo;{p.text}&rdquo;</p>
                </div>
                <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[5rem_minmax(0,1fr)]">
                  <dt className="text-xs uppercase tracking-wide text-muted">Why</dt>
                  <dd className="text-muted">{p.why}</dd>
                  <dt className="text-xs uppercase tracking-wide text-muted">What to do</dt>
                  <dd>{p.todo}</dd>
                </dl>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </section>
  );
}

export function PageCards({ pages }: { pages: PageLink[] }) {
  const cards = pages.filter((p) => PAGE_INFO[p.href]);
  if (cards.length === 0) return null;
  return (
    <section id="pages" aria-labelledby="pages-h" className="flex flex-col gap-3 [contain-intrinsic-size:auto_28rem] [content-visibility:auto]">
      <div>
        <h2 id="pages-h" className={head}>Page reference</h2>
        <p className="text-sm text-muted">One card for each page your account can open.</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {cards.map((p) => (
          <li key={p.href} className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-semibold">{p.label}</h3>
              <span className="rounded-full bg-hover px-2 py-0.5 text-[11px] text-muted">{p.group}</span>
            </div>
            <p className="text-sm text-muted">{PAGE_INFO[p.href].what}</p>
            <ul className="flex list-disc flex-col gap-0.5 pl-4 text-sm marker:text-muted">
              {PAGE_INFO[p.href].does.map((d) => <li key={d}>{d}</li>)}
            </ul>
            <Link href={p.href} className="mt-auto inline-flex w-fit items-center gap-1.5 pt-1 text-sm font-medium text-accent hover:underline">
              Open <ArrowRightIcon width={14} height={14} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** "What you can do": one row for each action; a tick, or what part of it your account has. */
export function AccessTable({ kind }: { kind: Kind }) {
  const rows = ACTIONS.filter((a) => a.kinds.includes(kind));
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface">
      <table className="w-full text-left text-sm">
        <tbody className="divide-y divide-border">
          <tr>
            <th scope="row" className="px-4 py-2.5 font-medium">Pages in your menu</th>
            <td className="px-4 py-2.5 text-muted">{kind === "User" ? "My Work pages" : "Every page"}</td>
          </tr>
          {rows.map((a) => (
            <tr key={a.text}>
              <th scope="row" className="px-4 py-2.5 font-medium">{a.text}</th>
              <td className="px-4 py-2.5">{a.notes?.[kind] ? <span className="text-muted">{a.notes[kind]}</span> : <span aria-label="Yes" className="text-success">✓</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const box = "flex flex-col items-center rounded-xl border px-4 py-2 text-center text-sm font-medium";
const tone: Record<string, string> = {
  Open: "border-border bg-surface",
  "In progress": "border-violet-500/40 bg-violet-500/10",
  Blocked: "border-rose-500/40 bg-rose-500/10",
  "On hold": "border-amber-500/40 bg-amber-500/10",
  Completed: "border-emerald-500/40 bg-emerald-500/10",
};
function Node({ status, note }: { status: Status; note: string }) {
  return (
    <div className={`${box} ${tone[status]}`}>
      <span className="inline-flex items-center gap-1.5"><StatusIcon status={status} />{statusLabel(status)}</span>
      <span className="text-[11px] font-normal text-muted">{note}</span>
    </div>
  );
}

/** The life of a task as a chart: the three steps in a row, and the two ways it can stop above the middle one. */
export function LifeOfTask() {
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-surface p-4">
      <div className="mx-auto flex min-w-[28rem] flex-col items-center gap-2">
        <div className="flex gap-3">
          <Node status="Blocked" note="waiting on something" />
          <Node status="On hold" note="paused on purpose" />
        </div>
        <span aria-hidden className="text-muted">↕</span>
        <div className="flex items-center gap-3">
          <Node status="Open" note="new task" />
          <span aria-hidden className="text-muted">→</span>
          <Node status="In progress" note="being worked on" />
          <span aria-hidden className="text-muted">→</span>
          <Node status="Completed" note="finished" />
        </div>
        <p className="pt-1 text-xs text-muted">Blocked and On hold need a reason, kept in the task&apos;s activity.</p>
      </div>
    </div>
  );
}

export type FlowCard = { id: string; title: string; lead: string; img: string; href?: string };

/** The workflow as a row of numbered cards, each with its screenshot, joined by arrows; a card links to its section and to the page. */
export function FlowChart({ cards, onGo }: { cards: FlowCard[]; onGo: (id: string) => void }) {
  return (
    <ol className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((c, i) => (
        <li key={c.id} className="relative flex xl:[&:nth-child(4n)>span]:hidden">
          <div className="flex w-full flex-col overflow-hidden rounded-2xl border border-border bg-surface">
            <button type="button" onClick={() => onGo(`step-${c.id}`)} aria-label={`Go to ${c.title}`} className="block overflow-hidden border-b border-border focus-visible:outline-2 focus-visible:outline-accent">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.img} alt="" loading="lazy" decoding="async" width={560} height={280} className="aspect-[2/1] w-full object-cover object-top" />
            </button>
            <div className="flex flex-1 flex-col gap-1 p-3">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs text-accent-foreground">{i + 1}</span>
                {c.title}
              </h3>
              <p className="text-sm text-muted">{c.lead}</p>
              {c.href && (
                <Link href={c.href} className="mt-auto inline-flex w-fit items-center gap-1.5 pt-1 text-sm font-medium text-accent hover:underline">
                  Open page <ArrowRightIcon width={14} height={14} />
                </Link>
              )}
            </div>
          </div>
          {i < cards.length - 1 && <span aria-hidden className="absolute -right-5 top-1/3 z-10 hidden text-muted xl:block">→</span>}
        </li>
      ))}
    </ol>
  );
}

// Colour is never the only signal: every status and priority also has its own icon and name. The "why" says what the colour is borrowed from.
const STATUS_WHY: Record<Status, { means: string; why: string }> = {
  Open: { means: "Not started yet (shown as To Do).", why: "Grey-blue and an empty circle: nothing has happened, so it is deliberately quiet." },
  "In progress": { means: "Someone is working on it.", why: "Violet and a clock: the colour of work under way, apart from the red, amber and green that mean problems or results." },
  Blocked: { means: "It cannot go on until something else is fixed or answered.", why: "Rose-red and a barred circle: red reads as \"stop\", and it is the one status that needs someone's attention." },
  "On hold": { means: "Paused on purpose; it is not being worked on for now.", why: "Amber and a pause sign: a caution colour, softer than red because nothing is wrong." },
  Completed: { means: "Finished and checked.", why: "Green and a tick: the colour of done and safe, the only green among the statuses." },
};
const PRIORITY_WHY: Record<Priority, { means: string; why: string }> = {
  Critical: { means: "Top urgency: do it first.", why: "Red and a double arrow up: the hottest colour for the most urgent work." },
  High: { means: "Important: do it soon.", why: "Orange and an arrow up: one step below red." },
  Medium: { means: "Normal importance.", why: "Blue and an equals sign: calm and neutral, the everyday level." },
  Low: { means: "Can wait.", why: "Teal and an arrow down: cool and low-key." },
  "Not set": { means: "No priority has been chosen yet.", why: "Grey outline and a dash: it has no colour because nothing was chosen." },
};
const SPRINT_STATES = [
  { name: "Active", pill: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300", dot: "bg-emerald-500", means: "The sprint that is running now. Only one sprint runs at a time.", why: "Green: it is live." },
  { name: "Planned", pill: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300", dot: "bg-amber-500", means: "A planned sprint that waits its turn. It starts when the running sprint closes (or press Start sprint).", why: "Amber: ready, but not started." },
  { name: "Closed", pill: "bg-slate-100 text-slate-600 dark:bg-slate-500/20 dark:text-slate-300", dot: "bg-slate-400", means: "Finished and read-only. Its unfinished tasks were carried to the next sprint.", why: "Grey: over, so it fades into the background." },
];
const GRIPS = [
  { name: "Carried task", rows: ["#6FB7F7", "#8EA2F2", "#4FD1C5"], means: "It was carried over from another sprint when that sprint closed. The line under its title says where it came from.", why: "Blues and teal: cool colours, as it arrived from earlier work." },
  { name: "New task", rows: ["#5FD3A3", "#F2C94C", "#F6A860"], means: "It was created in this sprint (or the Backlog) and has not moved.", why: "Green, yellow and orange: fresh, warm colours." },
  { name: "Moved task", rows: ["#A98BF5", "#F29BC3", "#C4A0F0"], means: "You or an Admin moved it from one sprint to another by hand.", why: "Purple, pink and lilac: a different family, so a hand-moved task stands out." },
];

const legendBox = "rt-box overflow-hidden rounded-2xl border border-border bg-surface";

function Legend({ rows }: { rows: { key: string; sample: React.ReactNode; means: string; why: string }[] }) {
  return (
    <div className={legendBox}>
      <table className="rt w-full table-fixed text-left text-sm">
        <colgroup><col className="w-48" /><col className="w-[38%]" /><col /></colgroup>
        <thead className="text-xs uppercase tracking-wide text-muted">
          <tr>{["Looks like", "What it means", "Why this colour"].map((h) => <th key={h} scope="col" className="px-4 py-2 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r) => (
            <tr key={r.key} className="align-top">
              <td data-primary className="whitespace-nowrap px-4 py-2.5">{r.sample}</td>
              <td className="px-4 py-2.5">{r.means}</td>
              <td className="px-4 py-2.5 text-muted">{r.why}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** What the colours and small icons mean, and why each one was chosen. */
export function Colours() {
  return (
    <section id="colours" aria-labelledby="colours-h" className="flex flex-col gap-5 [contain-intrinsic-size:auto_28rem] [content-visibility:auto]">
      <div>
        <h2 id="colours-h" className={head}>Colours and icons</h2>
        <p className="text-sm text-muted">What the colour and the small icon of a status, a priority, a sprint and a task row mean, wherever you see them. A colour never stands alone: each one comes with an icon and a name, so nothing depends on seeing colour.</p>
      </div>

      <div id="colours-status" className="flex scroll-mt-4 flex-col gap-2">
        <h3 className="text-base font-semibold">Status and priority</h3>
        <p className="text-sm text-muted">Every task row shows its Priority and its Status in these colours. The two use different colours on purpose, so a priority is never mistaken for a status.</p>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Status</h4>
        <Legend rows={(Object.keys(STATUS_WHY) as Status[]).map((st) => ({ key: st, sample: <StatusBadge status={st} />, ...STATUS_WHY[st] }))} />
        <h4 className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted">Priority</h4>
        <Legend rows={PRIORITIES.map((p) => ({ key: p, sample: <PriorityBadge priority={p} />, ...PRIORITY_WHY[p] }))} />
      </div>

      <div id="colours-sprint" className="flex scroll-mt-4 flex-col gap-2">
        <h3 className="text-base font-semibold">Sprint and the coloured grip</h3>
        <p className="text-sm text-muted">The pill beside a sprint&apos;s name on Sprint plan, and the six dots at the left of every task row there.</p>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Sprint state</h4>
        <Legend
          rows={SPRINT_STATES.map((p) => ({
            key: p.name,
            sample: (
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${p.pill}`}>
                <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${p.dot}`} />
                {p.name}
              </span>
            ),
            means: p.means,
            why: p.why,
          }))}
        />
        <h4 className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted">The coloured grip</h4>
        <Legend
          rows={GRIPS.map((g) => ({
            key: g.name,
            sample: (
              <span className="inline-flex items-center gap-2">
                <svg viewBox="0 0 12 18" width="10" height="15" aria-hidden className="shrink-0">
                  {g.rows.map((fill, row) => [3, 9].map((cx) => <circle key={`${row}-${cx}`} cx={cx} cy={3 + row * 6} r="1.4" fill={fill} />))}
                </svg>
                <span className="font-medium">{g.name}</span>
              </span>
            ),
            means: g.means,
            why: g.why,
          }))}
        />
        <p className="text-sm text-muted">Hold a row by the grip and drop it on another sprint or the Backlog to move the task, or higher or lower to reorder it. With the keyboard, select the row and press Alt + Up or Alt + Down. Only the colour changes with the kind of task; it never changes what the task can do.</p>
      </div>
    </section>
  );
}
