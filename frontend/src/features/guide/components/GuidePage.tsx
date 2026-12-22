"use client";

import { useMemo } from "react";
import PageHeader from "@/components/layout/PageHeader";
import type { GalleryItem } from "@/components/ui/ImageGallery";
import { READY_FOR_QA_HREF } from "@/constants/work";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { pagesFor } from "@/features/overview/pageList";
import { QaLoopDiagram, StatusDiagram } from "../diagrams";
import { FLOWS, type Flow, type Step } from "../flows";
import { FUNCTIONS } from "../functions";
import { MOBILE_STEPS } from "../mobile";
import { guidesFor, imageFor, type Viewer } from "../pages";
import { POPUPS, PROBLEM_GROUPS } from "../problems";
import type { Kind } from "../roles";
import { WORKFLOWS, type Audience, type Workflow } from "../workflows";
import FlowChart from "./FlowChart";
import MobileDoc from "./MobileDoc";
import { GuideGallery, useOnPhone } from "./GuideGallery";
import GuideToc, { type TocGroup } from "./GuideToc";
import PageCards from "./PageCards";
import PopupsDoc from "./PopupsDoc";
import ProblemsDoc from "./ProblemsDoc";
import AccessList from "./AccessList";
import ColourKey, { StatusPriorityKey } from "./ColourKey";
import WorkflowDoc from "./WorkflowDoc";
import { guideImage } from "../guideImage";

/** The role flows each kind of person is shown (the Task flow and QA flow are part of the workflow sections for everyone). */
const ROLE_FLOWS: Record<string, readonly string[]> = {
  "super-admin": ["super-admin", "admin", "member"],
  admin: ["admin", "member"],
  qa: ["member-qa"],
  member: ["member"],
};

/** The signed-in person's own flow. */
const flowOf = (role: string | undefined, isQa: boolean) => (role === "Super Admin" ? "super-admin" : role === "Admin" ? "admin" : role === "User" ? (isQa ? "qa" : "member") : "member");

const H2 = "font-display text-xl font-semibold tracking-tight";


/**
 * The guide as one long document: roles and access, the task workflows, the QA workflows, the flow of each role and a reference of every page. A table of contents on the left
 * (folded into a button on a small screen) follows the reading and links straight to any section. Every screenshot opens in the picture gallery, in the order of the page.
 */
export default function GuidePage() {
  const { user, isQa, isAdmin, isSuperAdmin, restricted, settingsOnly } = useAuth();
  const mine = flowOf(user?.role, isQa);
  const phone = useOnPhone();
  // Everything below follows the signed-in account (the same checks the app itself makes): nothing is written for a kind of account the person is not.
  const viewer: Viewer = isAdmin ? "admin" : isQa ? "qa" : "member";
  const kind: Kind = isSuperAdmin ? "super" : viewer;
  const allowed = useMemo(
    () => new Set(settingsOnly ? ["/settings", "/guide"] : [...pagesFor({ restricted, isAdmin }).map((p) => p.href), ...(isQa ? [READY_FOR_QA_HREF] : [])]),
    [restricted, isAdmin, isQa, settingsOnly],
  );
  const canOpen = (href: string) => allowed.has(href);
  const picture = (href: string) => imageFor(viewer, href);

  const flowById = (id: string) => FLOWS.find((f) => f.id === id);
  const roleFlows = settingsOnly ? [] : (ROLE_FLOWS[mine] ?? ROLE_FLOWS.member).map(flowById).filter((f): f is Flow => !!f);
  // A flow chart shows only the steps (and side steps) on pages this person can open; with fewer than two left there is no chart.
  const mineOnly = (steps?: Step[]) => {
    const kept = (steps ?? []).filter((st) => !st.href || allowed.has(st.href)).map((st) => ({ ...st, branches: st.branches?.filter((b) => !b.href || allowed.has(b.href)) }));
    return kept.length >= 2 ? kept : undefined;
  };
  const taskSteps = settingsOnly ? undefined : mineOnly(flowById("task")?.steps);
  const qaSteps = settingsOnly ? undefined : viewer === "member" ? undefined : mineOnly(flowById("qa")?.steps);
  const docsFor = (group: "task" | "qa") => (settingsOnly ? [] : WORKFLOWS.filter((w) => w.group === group && w.audience.includes(viewer as Audience)));
  const taskDocs = docsFor("task");
  const qaDocs = docsFor("qa");
  // Pop-ups, errors and warnings: only those of screens this account can reach (a normal user gets no Bulk Upload errors; only the Super Admin gets the backup ones).
  const popups = settingsOnly ? [] : POPUPS.filter((p) => p.audience.includes(viewer));
  const problems = (settingsOnly ? PROBLEM_GROUPS.filter((g) => g.id === "e-signin") : PROBLEM_GROUPS)
    .map((g) => ({ ...g, items: g.items.filter((p) => p.audience.includes(viewer) && (!p.superOnly || isSuperAdmin)) }))
    .filter((g) => g.items.length > 0);
  const showTasks = taskDocs.length > 0;
  const showQa = qaDocs.length > 0;
  const qaTitle = viewer === "member" ? "Subtasks" : "QA workflows";
  const pages = useMemo(() => guidesFor(viewer, (href) => allowed.has(href)), [viewer, allowed]);
  const mobileSteps = settingsOnly || !phone ? [] : MOBILE_STEPS.filter((m) => !m.for || m.for.includes(viewer as Audience));

  // The words of a flow's steps, for the contents search.
  const stepWords = (steps?: readonly { title: string; text: string; branches?: readonly { title: string; text: string }[] }[]) => (steps ?? []).map((st) => `${st.title} ${st.text} ${(st.branches ?? []).map((b) => `${b.title} ${b.text}`).join(" ")}`).join(" ");
  // What the contents search also reads in a workflow: its steps and what happens.
  const docItem = (w: Workflow) => ({ id: w.id, label: w.title, keywords: [...w.steps.map((s) => `${s.title} ${s.text}`), w.result].join(" ") });

  const toc = useMemo<TocGroup[]>(
    () => [
      { title: "Start here", items: [{ id: "roles", label: settingsOnly ? "Your account" : "What you can do" }] },
      ...(showTasks ? [{ title: "Task workflows", items: [{ id: "t-lifecycle", label: "The life of a task", keywords: stepWords(taskSteps) }, ...taskDocs.map(docItem)] }] : []),
      ...(showQa ? [{ title: qaTitle, items: [...(viewer === "member" ? [] : [{ id: "q-lifecycle", label: "The Subtask loop", keywords: stepWords(qaSteps) }]), ...qaDocs.map(docItem)] }] : []),
      ...(roleFlows.length ? [{ title: "Role flows", items: roleFlows.map((f) => ({ id: `flow-${f.id}`, label: f.label, keywords: `${f.intro} ${(f.stages ?? []).map((st) => `${st.title} ${st.text} ${stepWords(st.steps)}`).join(" ")}` })) }] : []),
      ...(popups.length ? [{ title: "Pop-ups and windows", items: [{ id: "popups", label: "Every pop-up", keywords: popups.map((p) => `${p.title} ${p.when} ${p.asks}`).join(" ") }] }] : []),
      ...(mobileSteps.length ? [{ title: "On a phone", items: [{ id: "mobile", label: "Using the app on a phone", keywords: mobileSteps.map((m) => `${m.title} ${m.text}`).join(" ") }] }] : []),
      ...(settingsOnly ? [] : [{ title: "Colours and icons", items: [{ id: "colours", label: "Status, priority and sprint", keywords: "colour color icon open to do in progress ready for qa testing blocked on hold done critical high medium low not set active planned paused closed" }, ...(canOpen("/sprint-plan") ? [{ id: "grip", label: "The coloured grip", keywords: "dots drag carried moved new task colour" }] : [])] }]),
      ...(pages.length ? [{ title: "Page reference", items: [{ id: "pages", label: "Every page", keywords: pages.map(({ v }) => `${v.title} ${v.text} ${v.points.join(" ")}`).join(" ") }] }] : []),
      ...(problems.length ? [{ title: "Errors and warnings", items: problems.map((g) => ({ id: g.id, label: g.title, keywords: g.items.map((p) => `${p.message} ${p.why} ${p.fix}`).join(" ") })) }] : []),
    ],
    // (The lists come from fixed data and follow the signed-in account, which these three say.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mine, viewer, settingsOnly, isSuperAdmin, phone],
  );

  // The pictures on the page in reading order, each once: what the gallery steps through.
  const items = useMemo<GalleryItem[]>(() => {
    const seen = new Set<string>();
    const out: GalleryItem[] = [];
    const add = (file: string | undefined, name: string) => {
      if (!file || seen.has(guideImage(file))) return;
      seen.add(guideImage(file));
      out.push({ src: guideImage(file), name });
    };
    if (phone) {
      // On a phone only the phone pictures are shown, so only they open in the gallery.
      mobileSteps.forEach((m) => add(m.image, `On a phone: ${m.title}`));
      return out;
    }
    const fromSteps = (steps: readonly { title: string; image?: string; href?: string }[], prefix = "") => steps.forEach((s) => add(s.image ?? (s.href ? picture(s.href) : undefined), prefix + s.title));
    fromSteps(taskSteps ?? []);
    taskDocs.forEach((w) => w.steps.filter((s) => !s.for || s.for.includes(viewer)).forEach((s) => add(s.image, `${w.title}: ${s.title}`)));
    fromSteps(qaSteps ?? []);
    qaDocs.forEach((w) => w.steps.filter((s) => !s.for || s.for.includes(viewer)).forEach((s) => add(s.image, `${w.title}: ${s.title}`)));
    roleFlows.forEach((f) => f.stages?.forEach((st) => fromSteps(st.steps)));
    popups.forEach((p) => add(p.image, p.title));
    pages.forEach(({ href, v }) => {
      add(v.image, v.title);
      (FUNCTIONS[href] ?? []).forEach((f) => f.steps.forEach((s) => add(s.image, `${v.title}: ${s.title}`)));
    });
    problems.forEach((g) => g.items.forEach((p) => add(p.image, p.message)));
    mobileSteps.forEach((m) => add(m.image, `On a phone: ${m.title}`));
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine, viewer, pages, settingsOnly, isSuperAdmin, phone]);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Workflow Guide" description="How work moves, step by step, for your role." />
      {user && (
        <p className="rounded-lg border border-border bg-surface px-3 py-2 text-[13px]">
          You are signed in as <span className="font-semibold">{user.name}</span> ({user.role}
          {user.team ? `, ${user.team} team` : ""}). This guide shows only what your account can do.
        </p>
      )}
      <GuideGallery items={items}>
        <div className="grid gap-5 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8">
          <GuideToc groups={toc} />
          <div className="flex min-w-0 flex-col gap-10">
            <section id="roles" aria-labelledby="roles-title" className="scroll-mt-4">
              <h2 id="roles-title" className={H2}>{settingsOnly ? "Your account" : "What you can do"}</h2>
              {settingsOnly ? (
                <p className="mt-1 text-sm text-muted">Your account is disabled. You can open Settings and Guide, and sign out. Ask an Admin to enable your account.</p>
              ) : (
                <>
                  <p className="mb-3 mt-1 text-sm text-muted">What your account can see and do.</p>
                  <AccessList kind={kind} />
                </>
              )}
            </section>

            {showTasks && (
            <section id="tasks" aria-labelledby="tasks-title" className="flex flex-col gap-5">
              <div>
                <h2 id="tasks-title" className={H2}>Task workflows</h2>
                <p className="mt-1 text-sm text-muted">Creating and changing a task, who works on it, and how it reaches QA and is finished.</p>
              </div>
              <div id="t-lifecycle" className="scroll-mt-4 flex flex-col gap-4">
                <h3 className="text-lg font-semibold">The life of a task</h3>
                <StatusDiagram />
                {taskSteps && <FlowChart steps={taskSteps} label="Task flow steps" canOpen={canOpen} imageFor={picture} />}
              </div>
              {taskDocs.map((w) => (
                <WorkflowDoc key={w.id} w={w} viewer={viewer} />
              ))}
            </section>
            )}

            {showQa && (
            <section id="qa" aria-labelledby="qa-title" className="flex flex-col gap-5">
              <div>
                <h2 id="qa-title" className={H2}>{qaTitle}</h2>
                <p className="mt-1 text-sm text-muted">{viewer === "member" ? "Problems found in testing are reported as Subtasks: how to create them and follow them." : "Testing a task, reporting problems as Subtasks, checking the fixes and finishing the task."}</p>
              </div>
              {viewer !== "member" && (
                <div id="q-lifecycle" className="scroll-mt-4 flex flex-col gap-4">
                  <h3 className="text-lg font-semibold">The Subtask loop</h3>
                  <QaLoopDiagram />
                  {qaSteps && <FlowChart steps={qaSteps} label="QA flow steps" canOpen={canOpen} imageFor={picture} />}
                </div>
              )}
              {qaDocs.map((w) => (
                <WorkflowDoc key={w.id} w={w} viewer={viewer} />
              ))}
            </section>
            )}

            {roleFlows.length > 0 && (
            <section aria-labelledby="flows-title" className="flex flex-col gap-10">
              <div>
                <h2 id="flows-title" className={H2}>Role flows</h2>
                <p className="mt-1 text-sm text-muted">A whole working day of each role, part by part.</p>
              </div>
              {roleFlows.map((f) => (
                <div key={f.id} id={`flow-${f.id}`} className="scroll-mt-4 flex flex-col gap-8">
                  <div>
                    <h3 className="text-lg font-semibold">{f.label}{(f.id === mine || (mine === "qa" && f.id === "member-qa")) && <span className="ml-2 rounded-full bg-accent px-1.5 py-px align-middle text-[11.5px] font-semibold leading-4 text-accent-foreground">You</span>}</h3>
                    <p className="text-sm text-muted">{f.intro}</p>
                  </div>
                  {f.stages?.map((st, i) => (
                    <section key={st.title} aria-label={st.title} className="flex flex-col gap-3 [contain-intrinsic-size:auto_600px] [content-visibility:auto]">
                      <div className="flex items-start gap-3 border-b border-border pb-2">
                        <span className="grid size-6 shrink-0 place-items-center rounded-md bg-accent text-xs font-semibold text-accent-foreground">{i + 1}</span>
                        <div>
                          <h4 className="text-base font-semibold leading-6">{st.title}</h4>
                          <p className="text-sm text-muted">{st.text}</p>
                        </div>
                      </div>
                      <FlowChart steps={st.steps} label={`${st.title}: steps`} canOpen={canOpen} imageFor={picture} />
                    </section>
                  ))}
                </div>
              ))}
            </section>
            )}

            {popups.length > 0 && (
            <section id="popups" aria-labelledby="popups-title" className="scroll-mt-4 flex flex-col gap-4">
              <div>
                <h2 id="popups-title" className={H2}>Pop-ups and windows</h2>
                <p className="mt-1 text-sm text-muted">Small windows that open on top of a page: when they open, what they ask, and which buttons to press.</p>
              </div>
              <PopupsDoc popups={popups} />
            </section>
            )}

            {mobileSteps.length > 0 && (
            <section id="mobile" aria-labelledby="mobile-title" className="scroll-mt-4 flex flex-col gap-4">
              <div>
                <h2 id="mobile-title" className={H2}>On a phone</h2>
              </div>
              <MobileDoc steps={mobileSteps} />
            </section>
            )}

            {!settingsOnly && (
            <section id="colours" aria-labelledby="colours-title" className="scroll-mt-4 flex flex-col gap-4">
              <div>
                <h2 id="colours-title" className={H2}>Colours and icons</h2>
                <p className="mt-1 text-sm text-muted">What the colour and the small icon of a status, a priority or a sprint mean, wherever you see them.</p>
              </div>
              <StatusPriorityKey />
              {canOpen("/sprint-plan") && (
                <div id="grip" className="scroll-mt-4">
                  <ColourKey />
                </div>
              )}
            </section>
            )}

            {pages.length > 0 && (
            <section id="pages" aria-labelledby="pages-title" className="scroll-mt-4 flex flex-col gap-4">
              <div>
                <h2 id="pages-title" className={H2}>Page reference</h2>
                <p className="mt-1 text-sm text-muted">Each page you can open, with a picture, what it is for and the small things you can do on it.</p>
              </div>
              <PageCards pages={pages} />
            </section>
            )}

            {problems.length > 0 && (
            <section aria-labelledby="errors-title" className="flex flex-col gap-4">
              <div>
                <h2 id="errors-title" className={H2}>Errors and warnings</h2>
                <p className="mt-1 text-sm text-muted">Red means an error: nothing was saved. Yellow means a warning: something was left out. Find the message you see, then read what to do.</p>
              </div>
              <ProblemsDoc groups={problems} />
            </section>
            )}
          </div>
        </div>
      </GuideGallery>
    </div>
  );
}
