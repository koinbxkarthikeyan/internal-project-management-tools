"use client";

import Link from "next/link";
import { memo, useEffect, useMemo, useState, type ComponentType } from "react";
import PageHeader from "@/components/layout/PageHeader";
import { PriorityBadge, StatusBadge, TypeLabel } from "@/components/ui/Badge";
import { ITEM_TYPES, PRIORITIES, STATUSES, statusLabel } from "@/constants/backlog-options";
import type { Status } from "@/types/backlog";
import { ArrowRightIcon, BookOpenIcon } from "@/components/ui/icons";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { usePageList } from "@/features/overview/pageList";
import { MARKS, POPUPS, type Kind } from "../data";
import dynamic from "next/dynamic";
import type { GalleryItem } from "./GuideGallery";
import GuideToc, { goTo, type TocGroup } from "./GuideToc";
import { AccessTable, Colours, FlowChart, LifeOfTask, PageCards, Popups, Problems } from "./GuideReference";
import { BacklogArt, LogArt, ReviewArt, RolesArt, SetupArt, SprintArt, WorkArt } from "./StepArt";

// The enlarged-screenshot window is only needed once a picture is clicked, so its code is fetched then.
const GuideGallery = dynamic(() => import("./GuideGallery"));

type Step = {
  id: string;
  title: string;
  /** One line under the title. */
  lead: string;
  /** The idea behind the step, in a few short paragraphs. */
  theory: string[];
  /** What to do, in order. */
  todo: string[];
  /** Pages for this step (shown only when this person may open them). */
  pages: { href: string; label: string }[];
  /** Only Admins and the Super Admin see this step. */
  adminOnly?: boolean;
  /** What a Team Member reads instead, where the step differs for them. */
  member?: { theory: string[]; todo: string[] };
  Art: ComponentType<{ role?: "Super Admin" | "Admin" | "User" }>;
};

const STEPS: readonly Step[] = [
  {
    id: "access",
    title: "Sign in and know your role",
    lead: "What you can open depends on who you are.",
    theory: [
      "Every account has one role. The Super Admin is a single person who can do everything, including managing users and their roles. An Admin runs the work: the backlog, sprints, owners, users and bulk upload. A Team Member does the work and sees only what they need.",
      "The menu only lists pages you may open, so if something is missing it is not available to your role. A new account is asked to choose its own password the first time, and nothing else opens until that is done.",
    ],
    todo: ["Sign in with the account you were given.", "Choose your own password when asked.", "Pick Light, Dark or System under Settings > Appearance."],
    pages: [{ href: "/settings", label: "Settings" }],
    member: {
      theory: [
        "You are a Team Member: you see your own work and nothing else. Your Overview, My sprint (where you log time), My Task and Settings are your pages.",
        "The menu only lists what you may open. A new account is asked to choose its own password the first time, and nothing else opens until that is done.",
      ],
      todo: ["Sign in with the account you were given.", "Choose your own password when asked.", "Pick Light, Dark or System under Settings > Appearance."],
    },
    Art: RolesArt,
  },
  {
    id: "setup",
    adminOnly: true,
    title: "Set up the team",
    lead: "People and owners come before tasks.",
    theory: [
      "Tasks need people to belong to. Users are the accounts that can sign in. Owners are the names a task can be assigned to, and each owner can belong to a team. Sprints are the time boxes tasks are planned into.",
      "If you have a lot to enter, Bulk upload takes many rows at once (backlog items, owners or team members) and tells you which rows failed and why, so nothing is lost silently.",
    ],
    todo: ["Open Manage in the sidebar. Add team members under Team Members and give each a role.", "Add owners and PODs under Owners, and the sprints you need on Sprint plan.", "Use Bulk upload when you have many tasks, owners or members to add."],
    pages: [
      { href: "/users", label: "Team Members" },
      { href: "/owners-sprints", label: "Owners" },
      { href: "/bulk-upload", label: "Bulk upload" },
    ],
    Art: SetupArt,
  },
  {
    id: "backlog",
    adminOnly: true,
    title: "Capture work in the Backlog",
    lead: "Every idea or request becomes a task first.",
    theory: [
      "A task is created with a title, a type (Feature, Enhancement, Task, Bug or Tech Debt), a priority, an owner and a lead, and optional dates. A task in no sprint lives in the Backlog. While it is there it can only be To Do, On hold or Blocked, because nobody is working on it yet.",
      "Keeping the Backlog tidy matters: it is the pool you pick from when you plan the next sprint.",
    ],
    todo: ["Create a task from Backlog items with the Add button.", "Set its type, priority, owner and expected date.", "Use search and filters to find and review what is waiting."],
    pages: [{ href: "/all-items", label: "Backlog items" }],
    Art: BacklogArt,
  },
  {
    id: "sprint",
    adminOnly: true,
    title: "Plan a sprint",
    lead: "Pick what the team will do next.",
    theory: [
      "A sprint is a fixed period of work. It starts as Planned, becomes Active when you press Start sprint, and ends as Closed, after which it is read only. Only one sprint is Active at a time, so the team always knows what the current focus is.",
      "Move tasks from the Backlog into a sprint, and drag them to set the order. Once a task is in a sprint it can use every status. Each sprint can be downloaded as an Excel file with a summary, its tasks and their activity.",
    ],
    todo: ["Open Sprint plan and move tasks into the sprint.", "Order them by priority.", "Press Start sprint when the team begins.", "Download Excel to share the plan: its first sheet, Sprint Report, lists each task with its lead, status, planned date and deadline."],
    pages: [{ href: "/sprint-plan", label: "Sprint plan" }],
    Art: SprintArt,
  },
  {
    id: "work",
    title: "Do the work",
    lead: "Update the status as things change.",
    theory: [
      "My Task lists what is assigned to you, what you lead, and what has no assignee yet. Use the list for detail or the board to move a task across To Do, In progress and Done by dragging it.",
      "When a task cannot move forward, set it to Blocked or On hold and give the reason. The reason is required and is kept in the task's activity, so the team can see why it stopped and when it started again.",
    ],
    todo: ["Open My Task and pick the tab you need.", "Click a row to see its details; open the full view when you need to edit.", "Move the status as you progress; give a reason for Blocked or On hold."],
    pages: [{ href: "/my-task", label: "My Task" }],
    Art: WorkArt,
  },
  {
    id: "log",
    title: "Log your time",
    lead: "Say what you worked on and for how long.",
    theory: [
      "Log Work Sprint is where you record hours against a sprint and its tasks, or against other work such as reviews and meetings. The team plans six focus hours a day, shown as the target line. Holidays and your own leave count as zero-hour days so nobody looks behind on a day off.",
      "Your Logged Work shows your entries and lets you correct them. Admins also see the whole team's hours, so they can spot gaps early.",
    ],
    todo: ["Open Log Work Sprint and choose the sprint and dates.", "Add the tasks you worked on and the hours.", "Record leave so your expected hours are right.", "Check Your Logged Work for mistakes."],
    member: {
      theory: [
        "Log Work Sprint is where you record the hours you worked against a sprint and its tasks, or against other work such as reviews and meetings. The team plans six focus hours a day, shown as the target line. Holidays and your own leave count as zero-hour days, so a day off never looks like a gap.",
        "Your Logged Work shows your own entries and lets you correct them.",
      ],
      todo: ["Open Log Work Sprint and choose the sprint and dates.", "Add the tasks you worked on and the hours.", "Record your leave so your expected hours are right.", "Check Your Logged Work for mistakes."],
    },
    pages: [
      { href: "/my-sprint", label: "Log Work Sprint" },
      { href: "/my-sprint/logged", label: "Your Logged Work" },
      { href: "/my-sprint/team", label: "Team Work Details" },
    ],
    Art: LogArt,
  },
  {
    id: "review",
    title: "Finish and review",
    lead: "See what is done and what is left.",
    theory: [
      "Completed tasks move to the Done page, which keeps them out of the way of active work. Overview shows what is still open, blocked or on hold, so you can see the state of the sprint at a glance.",
      "When the sprint ends, close it. A closed sprint stays available to read and to download as Excel, but it can no longer be changed, so it is a reliable record.",
    ],
    todo: ["Check Overview for blocked or on-hold tasks.", "Review finished work on Done.", "Close the sprint and download its Excel report."],
    member: {
      theory: [
        "Your Overview shows your own tasks and hours: what is still open, blocked or on hold, and what is done. Tasks you finish drop out of the active list, so what remains is what needs you.",
        "Check it before you log time or pick up the next task.",
      ],
      todo: ["Open your Overview and look for blocked or on-hold tasks.", "Pick up the next task in My Task.", "Log your hours for the day."],
    },
    pages: [
      { href: "/overview", label: "Overview" },
      { href: "/completed", label: "Done" },
    ],
    Art: ReviewArt,
  },
];


/** What each step adds besides its drawing and text: the words it uses, and a few habits that save trouble. */
const SHOTS: Record<string, string> = {
  access: "Settings: your profile, appearance and password.",
  setup: "Team Members: Admins add people and set their team; only the Super Admin can edit, disable or delete an account.",
  backlog: "Backlog items: every task with its type, priority, status and owner.",
  sprint: "Sprint plan: the running sprint and its tasks, with the Backlog under it.",
  work: "My Task: the tasks you lead or do, as a list or a board.",
  log: "Log Work Sprint: tick the tasks you worked on, enter the dates and hours, and see them against the plan.",
  review: "Overview: status and priority at a glance, and a search for any page.",
};

const SUPER_SHOTS: Record<string, string> = {
  setup: "Team Members: as Super Admin you can add people, and edit, disable or delete any account from its menu.",
};

const TERMS: Record<string, { terms: [string, string][]; tips: string[] }> = {
  access: {
    terms: [["Role", "Super Admin, Admin or Team Member: decides which pages you can open."], ["Access", "An account can be Disabled by an Admin; it then cannot sign in."]],
    tips: ["Change your password under Settings at any time.", "If a page is missing from your menu, it is not part of your role."],
  },
  setup: {
    terms: [["Owner", "A person tasks can be assigned to; can belong to a team."], ["Team Member", "A person with a sign-in account."], ["Sprint", "A fixed period of work that tasks are planned into."]],
    tips: ["Add people before tasks, so every task can have an owner from the start.", "Bulk upload reports each failed row with the reason; fix those and upload again."],
  },
  backlog: {
    terms: [["Type", "Feature, Enhancement, Task, Bug or Tech Debt."], ["Priority", "Critical, High, Medium, Low or Not set."], ["Lead", "The person who watches the task and keeps its status current."]],
    tips: ["Give every task a clear title and a priority; they decide what is picked first.", "Press B on the Backlog pages to create a task quickly."],
  },
  sprint: {
    terms: [["Planned", "Created and being filled; not started."], ["Active", "The running sprint (only one at a time)."], ["Closed", "Finished and read only."]],
    tips: ["Plan only what the team can finish; the 6-hour focus day is a good measure.", "Download Excel before closing, to keep a copy of the plan."],
  },
  work: {
    terms: [["Assigned to me", "Tasks you do."], ["Lead", "Tasks you watch over."], ["Unassigned", "Tasks nobody has taken yet."]],
    tips: ["Press / to search tasks, and Ctrl+F to open the full details of a task.", "Always write a clear reason for Blocked or On hold; it is the history others rely on."],
  },
  log: {
    terms: [["Focus hours", "Planned working hours per day: 6."], ["Other work", "Time not on a sprint task: reviews, meetings."], ["Leave", "Days off; counted as 0-hour days."]],
    tips: ["Log a little every day; it is easier than remembering a whole week.", "Enter your leave first, so your expected hours are right."],
  },
  review: {
    terms: [["Done", "Tasks that are completed."], ["Overview", "What is still open, blocked or on hold."]],
    tips: ["Look at blocked and on-hold tasks first; they need a decision.", "A closed sprint cannot be edited; its Excel file is the record."],
  },
};

function Sample({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <figure className="flex flex-col gap-2 rounded-xl border border-dashed border-border p-3">
      <figcaption className="text-[11px] font-medium uppercase tracking-wide text-muted">{label}</figcaption>
      {children}
    </figure>
  );
}

function Preview({ id, publicView }: { id: string; publicView: boolean }) {
  const pages = usePageList();
  if (id === "access" && !publicView)
    return (
      <Sample label="The pages in your menu">
        <ul className="flex flex-wrap gap-2">
          {pages.map((p) => (
            <li key={p.href}>
              <Link href={p.href} className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs hover:bg-hover">
                <span className="text-muted">{p.group}</span>
                <span className="font-medium">{p.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Sample>
    );
  if (id === "work")
    return (
      <Sample label="The statuses a task passes through">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status="Open" /><span aria-hidden className="text-muted">→</span>
          <StatusBadge status="In progress" /><span aria-hidden className="text-muted">→</span>
          <StatusBadge status="Completed" />
          <span className="mx-2 text-xs text-muted">or, when it cannot move:</span>
          <StatusBadge status="Blocked" /><span className="text-xs text-muted">/</span><StatusBadge status="On hold" />
        </div>
      </Sample>
    );
  return null;
}

const MEANING: Record<Status, string> = {
  Open: "Not started.",
  "In progress": "Being worked on now.",
  Blocked: "Cannot move: waiting on something. A reason is required.",
  "On hold": "Paused on purpose. A reason is required.",
  Completed: "Finished; it moves to the Done page.",
};
const SHORTCUTS: [string, string][] = [
  ["Ctrl K", "Search for any page"],
  ["/", "Search tasks, where the page has a search box"],
  ["Ctrl F", "Open the full details of an opened task"],
  ["B", "Create a backlog item (Backlog pages)"],
  ["1 2 3", "Pick a tab, on pages with tabs"],
  ["?", "Show every keyboard shortcut"],
];

function QuickReference() {
  return (
    <details aria-label="Quick reference" className="group rounded-2xl border border-border bg-surface">
     <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 hover:bg-hover sm:px-6 [&::-webkit-details-marker]:hidden">
      <span>
        <span className="block text-base font-semibold">Quick reference</span>
        <span className="block text-sm text-muted">The labels you see throughout the app, and what they mean: status, priority, type and shortcuts.</span>
      </span>
      <span aria-hidden className="text-muted transition-transform duration-150 group-open:rotate-180">⌄</span>
     </summary>
     <div className="grid gap-5 border-t border-border p-5 sm:p-6 lg:grid-cols-2">
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">Status</h3>
        <ul className="flex flex-col gap-2">
          {STATUSES.map((st) => (
            <li key={st} className="flex items-center gap-3 text-sm">
              <span className="w-28 shrink-0"><StatusBadge status={st} /></span>
              <span className="text-muted">{MEANING[st]}</span>
              <span className="sr-only">{statusLabel(st)}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Priority</h3>
          <ul className="flex flex-wrap gap-2">{PRIORITIES.map((pr) => <li key={pr}><PriorityBadge priority={pr} /></li>)}</ul>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Type</h3>
          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted">{ITEM_TYPES.map((ty) => <li key={ty}><TypeLabel type={ty} /></li>)}</ul>
        </div>
      </div>
      <div className="flex flex-col gap-2 lg:col-span-2">
        <h3 className="text-sm font-semibold">Keyboard shortcuts</h3>
        <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
          {SHORTCUTS.map(([k, d]) => (
            <li key={k} className="flex items-center gap-3 text-sm">
              <kbd className="w-16 shrink-0 rounded-md border border-border bg-background px-1.5 py-0.5 text-center font-sans text-xs text-muted">{k}</kbd>
              <span className="text-muted">{d}</span>
            </li>
          ))}
        </ul>
      </div>
     </div>
    </details>
  );
}

// Bump when the screenshots in public/guide are retaken, so browsers drop the day-long cached copies.
const SHOT_VERSION = "4";

const link = "inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium text-accent transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent";

type ShownStep = Step;

/** One workflow: its picture, the idea, what to do, the words it uses and good habits. Clicking the screenshot opens the gallery. */
const StepArticle = memo(function StepArticle({ step, n, total, role, shotDir, caption, onShot, pages, publicView }: { step: ShownStep; n: number; total: number; role: Kind; shotDir: string; caption: string; onShot: (n: number) => void; pages: { href: string; label: string }[]; publicView: boolean }) {
  const mine = step.pages.filter((p) => pages.some((x) => x.href === p.href));
  // The markers for this account (a role that has no such control gets no marker for it); the Team Member pictures are not marked where they differ.
  const marks = (MARKS[step.id] ?? []).filter((m) => !m.kinds || m.kinds.includes(role));
  return (
    <article id={`step-${step.id}`} aria-labelledby={`h-${step.id}`} className="flex scroll-mt-4 flex-col gap-3 border-t border-border pt-5 [contain-intrinsic-size:auto_60rem] [content-visibility:auto]">
      <header>
        <p className="text-xs font-medium uppercase tracking-wide text-muted">Step {n} of {total}</p>
        <h3 id={`h-${step.id}`} className="mt-0.5 text-xl font-semibold tracking-tight">{step.title}</h3>
        <p className="mt-0.5 text-sm text-muted">{step.lead}</p>
      </header>

      {/* Wide screens: the pictures on the left, the words on the right, so a step is one screenful instead of three. */}
      <div className="grid items-start gap-5 2xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-3">
      <div className="flex justify-center rounded-xl border border-border bg-background/50 p-3">
        <step.Art role={role} />
      </div>

      <figure className="mx-auto flex w-full max-w-4xl flex-col gap-2">
        <button type="button" onClick={() => onShot(n - 1)} aria-label={`Enlarge: ${caption}`} className="group overflow-hidden rounded-xl border border-border text-left shadow-sm focus-visible:outline-2 focus-visible:outline-accent">
          <div className="flex items-center gap-1.5 border-b border-border bg-hover px-3 py-2" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-danger/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-success/70" />
            <span className="ml-auto text-[11px] text-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">Click to enlarge</span>
          </div>
          {/* The screenshot taken at the size of this screen: phone, tablet or desktop (a tall page scrolls inside the frame, so no screenshot makes the guide long; click it to see it whole). */}
          <div className="max-h-[26rem] overflow-y-auto overscroll-contain sm:max-h-[28rem] lg:max-h-[32rem]">
            <picture>
              <source media="(max-width: 639px)" srcSet={`/guide/${shotDir}/${step.id}-mobile.webp?v=${SHOT_VERSION}`} />
              <source media="(max-width: 1023px)" srcSet={`/guide/${shotDir}/${step.id}-tablet.webp?v=${SHOT_VERSION}`} />
              <img src={`/guide/${shotDir}/${step.id}.webp?v=${SHOT_VERSION}`} alt={caption} loading="lazy" decoding="async" className="block h-auto w-full" />
            </picture>
          </div>
        </button>
        <figcaption className="text-xs text-muted">{caption} Shown with sample data.</figcaption>
      </figure>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        {marks.length > 0 && (
  <ol aria-label="In this screenshot" className="flex flex-col gap-1.5 rounded-xl border border-border bg-surface px-4 py-3">
    <li className="list-none text-xs font-medium uppercase tracking-wide text-muted">In this screenshot</li>
    {marks.map((m, i) => (
      <li key={m.text} className="flex items-start gap-2.5 text-sm">
        <span aria-hidden className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-danger text-[11px] font-semibold text-white ">{i + 1}</span>
        <span className="max-w-prose">{m.text}</span>
      </li>
    ))}
  </ol>
)}


      <section aria-label="The idea" className="flex flex-col gap-2">
        <h4 className="text-sm font-semibold">The idea</h4>
        {step.theory.map((p) => (
          <p key={p} className="max-w-prose text-sm leading-relaxed text-muted">{p}</p>
        ))}
      </section>

      <section aria-label="What to do" className="flex flex-col gap-2">
        <h4 className="text-sm font-semibold">What to do</h4>
        <ol className="flex flex-col gap-1.5">
          {step.todo.map((t, i) => (
            <li key={t} className="flex items-start gap-2.5 text-sm">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-hover text-[11px] font-semibold tabular-nums text-muted">{i + 1}</span>
              <span className="max-w-prose">{t}</span>
            </li>
          ))}
        </ol>
      </section>

      {(TERMS[step.id] || step.id === "access" || step.id === "work") && (
        <details className="group rounded-xl border border-border bg-surface">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-2.5 text-sm font-medium hover:bg-hover [&::-webkit-details-marker]:hidden">
            Key terms and good practice
            <span aria-hidden className="text-muted transition-transform duration-150 group-open:rotate-180">⌄</span>
          </summary>
          <div className="flex flex-col gap-4 border-t border-border p-4">
      <Preview id={step.id} publicView={publicView} />

      {(TERMS[step.id]?.terms.length ?? 0) > 0 && (
        <section aria-label="Key terms" className="flex flex-col gap-2">
          <h4 className="text-sm font-semibold">Key terms</h4>
          <dl className="grid gap-2 sm:grid-cols-2">
            {TERMS[step.id].terms.map(([t, d]) => (
              <div key={t} className="rounded-xl border border-border px-3 py-2">
                <dt className="text-sm font-medium">{t}</dt>
                <dd className="text-xs text-muted">{d}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {TERMS[step.id] && (
        <aside aria-label="Tips" className="flex flex-col gap-1.5 rounded-xl bg-accent-soft/60 px-4 py-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-accent">Good practice</h4>
          <ul className="flex list-disc flex-col gap-1 pl-4 text-sm marker:text-accent">
            {TERMS[step.id].tips.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </aside>
      )}

          </div>
        </details>
      )}

      </div>
      </div>

      {mine.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted">Open</span>
          {mine.map((p) => (
            <Link key={p.href} href={p.href} className={link}>
              {p.label}
              <ArrowRightIcon width={14} height={14} />
            </Link>
          ))}
        </div>
      )}
    </article>
  );
});

/** `publicView`: the signed-out page at /how-it-works, which shows the Team Member flow and no links into the app. */
export default function GuidePage({ publicView = false }: { publicView?: boolean }) {
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const kind: Kind = isSuperAdmin ? "Super Admin" : isAdmin ? "Admin" : "User";
  // Each person sees screens from their own role: the Super Admin, an Admin and a Team Member have different menus and pages.
  const shotDir = isSuperAdmin ? "super" : isAdmin ? "admin" : "user";
  // Only the workflows for the person signed in: Admins and the Super Admin see all of them; a Team Member only the ones that are theirs, worded for them.
  const steps = useMemo(() => STEPS.filter((s) => isAdmin || !s.adminOnly).map((s) => (isAdmin || !s.member ? s : { ...s, ...s.member })), [isAdmin]);
  const ownPages = usePageList();
  const pages = publicView ? [] : ownPages;
  const caption = (id: string) => (isSuperAdmin && SUPER_SHOTS[id]) || SHOTS[id];

  const items: GalleryItem[] = steps.map((s) => ({ src: `/guide/${shotDir}/${s.id}.webp?v=${SHOT_VERSION}`, alt: caption(s.id) }));
  const [viewing, setViewing] = useState<number | null>(null);
  // Mounted from the first click on, and kept, so closing it still returns focus to the picture.
  const [galleryUsed, setGalleryUsed] = useState(false);
  if (viewing !== null && !galleryUsed) setGalleryUsed(true);

  const hasPopups = POPUPS.some((p) => p.kinds.includes(kind));
  const groups: TocGroup[] = [
    { id: "roles", label: "What you can do", items: [] },
    { id: "workflows", label: "Workflows", items: [{ id: "life", label: "The life of a task" }, { id: "flow", label: "The flow, step by step" }, ...steps.map((s) => ({ id: `step-${s.id}`, label: s.title }))] },
    { id: "quick", label: "Quick reference", items: [] },
    { id: "colours", label: "Colours and icons", items: [{ id: "colours-status", label: "Status and priority" }, { id: "colours-sprint", label: "Sprint and the grip" }] },
    ...(hasPopups ? [{ id: "popups", label: "Pop-ups and windows", items: [] }] : []),
    { id: "errors", label: "Errors and warnings", items: [] },
    ...(publicView ? [] : [{ id: "pages", label: "Page reference", items: [] }]),
  ];

  // A link with #section opens at that section.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    requestAnimationFrame(() => goTo(id));
    // Sections far down are laid out as they come near, so the page height settles a moment later: line up once more.
    const t = setTimeout(() => goTo(id), 600);
    return () => clearTimeout(t);
  }, []);


  return (
    <div className="flex flex-col gap-5">
      <PageHeader icon={<BookOpenIcon width={22} height={22} />} title="Workflow Guide" description={isAdmin ? "Your guide to work: the whole flow, one step at a time, from setting up the team to closing a sprint." : "Your guide to work: your part of the flow, one step at a time."} />
      <p className="rounded-xl border border-border bg-surface px-4 py-2.5 text-sm text-muted">
        {publicView ? (
          <>This is the <span className="font-medium text-foreground">Team Member</span> flow. Sign in to see the guide for your own role, with links to your pages.</>
        ) : (
          <>You are signed in as <span className="font-medium text-foreground">{user?.name}</span> ({kind}{user?.team ? `, ${user.team}` : ""}). This guide shows only what your account can do. The sidebar groups pages as Planning, Work &amp; Team and Manage (Manage is for Admins).</>
        )}
      </p>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <GuideToc groups={groups} />

        <div className="flex min-w-0 flex-col gap-8">
          <section id="roles" aria-labelledby="roles-h" className="flex scroll-mt-4 flex-col gap-3">
            <div>
              <h2 id="roles-h" className="text-lg font-semibold tracking-tight">What you can do</h2>
              <p className="text-sm text-muted">Only the actions your account has. The app checks this itself; this list is here to explain it.</p>
            </div>
            <div className="flex justify-center rounded-xl border border-border bg-background/50 p-3">
              <RolesArt role={kind} />
            </div>
            <AccessTable kind={kind} />
          </section>

          <section id="workflows" aria-labelledby="workflows-h" className="flex scroll-mt-4 flex-col gap-6">
            <div>
              <h2 id="workflows-h" className="text-lg font-semibold tracking-tight">Workflows</h2>
              <p className="text-sm text-muted">In the order the work happens. Click a screenshot to enlarge it.</p>
            </div>
            <div id="life" className="flex scroll-mt-4 flex-col gap-2">
              <h3 className="text-base font-semibold">The life of a task</h3>
              <LifeOfTask />
            </div>
            <div id="flow" className="flex scroll-mt-4 flex-col gap-2">
              <h3 className="text-base font-semibold">The flow, step by step</h3>
              <FlowChart
                onGo={goTo}
                cards={steps.map((s) => ({ id: s.id, title: s.title, lead: s.lead, img: `/guide/${shotDir}/${s.id}-thumb.webp?v=${SHOT_VERSION}`, href: s.pages.find((p) => pages.some((x) => x.href === p.href))?.href }))}
              />
            </div>
            {steps.map((s, i) => (
              <StepArticle key={s.id} step={s} n={i + 1} total={steps.length} role={kind} shotDir={shotDir} caption={caption(s.id)} onShot={setViewing} pages={pages} publicView={publicView} />
            ))}
          </section>

          <div id="quick" className="scroll-mt-4"><QuickReference /></div>
          <Colours />
          <Popups kind={kind} />
          <Problems kind={kind} />
          <PageCards pages={pages} />
        </div>
      </div>

      {galleryUsed && <GuideGallery items={items} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)} />}

    </div>
  );
}
