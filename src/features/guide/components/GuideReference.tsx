"use client";

import Link from "next/link";
import { ArrowRightIcon } from "@/components/ui/icons";
import { ACTIONS, PAGE_INFO, POPUPS, PROBLEMS, type Kind } from "../data";
import { StatusIcon } from "@/components/ui/Badge";
import { statusLabel } from "@/constants/backlog-options";
import type { Status } from "@/types/backlog";
import type { PageLink } from "@/features/overview/pageList";

const head = "scroll-mt-4 text-lg font-semibold tracking-tight";

export function Popups({ kind }: { kind: Kind }) {
  const rows = POPUPS.filter((p) => p.kinds.includes(kind));
  if (rows.length === 0) return null;
  return (
    <section id="popups" aria-labelledby="popups-h" className="flex flex-col gap-3">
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
    <section id="errors" aria-labelledby="errors-h" className="flex flex-col gap-4">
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
    <section id="pages" aria-labelledby="pages-h" className="flex flex-col gap-3">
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
