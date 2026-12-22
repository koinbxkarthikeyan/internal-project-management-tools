"use client";

import AddTicketButton from "./AddTicketButton";
import TimePanel from "@/features/timetracking/TimePanel";
import Link from "next/link";
import { createContext, useContext } from "react";
import { itemHref } from "../hierarchyHref";
import { SendBackForm, SendBackButton } from "./SendBack";
import { MESSAGES_LABEL } from "@/constants/work";
import TabSwap from "@/components/ui/TabSwap";
import { Pop } from "./TicketQuickEdit";
import DirectAssignee from "./DirectAssignee";
import EditableField, { ChoiceList, InlineText, Static } from "./EditableField";
import { useCreateBusy, useCreateLock } from "../ticketCreateLock";
import { clearChatMove, useChatMove, useChatMoveHost } from "../chatStatusMove";
import NewTicketPanel from "./NewTicketPanel";
import TicketAttachments from "./TicketAttachments";
import { SprintName } from "@/components/ui/NameWithIcon";
import { formatDeadline, ticketsOpen } from "../utils";
import AssigneeStack, { assigneePeople } from "@/components/ui/AssigneeStack";
import { useCallback, useEffect, useState } from "react";
import { PriorityBadge, StatusBadge, StatusMark, TypeLabel } from "@/components/ui/Badge";
import { TrashIcon, CloseIcon, EyeIcon, HandOverIcon, ChatIcon, ChevronRightIcon, ChevronUpIcon, ListIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { ITEM_TYPES, sprintLabel, statusLabel } from "@/constants/backlog-options";
import { useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/hooks/useAuth";
import ConfirmDeleteDrawer from "./ConfirmDeleteDrawer";
import TaskComments from "@/features/comments/TaskComments";
import { useUsers } from "@/features/users/hooks/useUsers";
import { getErrorMessage } from "@/lib/apiClient";
import * as backlogService from "@/services/backlogService";
import type { BacklogItemData, ItemType, Priority, Status } from "@/types/backlog";
import { statusOptionsFor } from "../statusOptions";
import { refreshTicketViews } from "../ticketRefresh";
import { ActivityList, whenOrUnavailable } from "./ActivityTimeline";
import ReopenDialog, { canReopenItem } from "./ReopenDialog";
import { GivenPeople, ItemPriorityMenu } from "./TicketQuickEdit";

/**
 * The page lays its two blocks side by side from a 1400px window; inside the Subtask popup (`contained`) it does so from the popup's own width instead, so the same layout fits both.
 * Classes written out so Tailwind finds them: @3xl/tv:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)] @3xl/tv:items-start @3xl/tv:flex @3xl/tv:hidden @3xl/tv:flex-1 @3xl/tv:min-h-0 @3xl/tv:h-[36rem]
 */
const Contained = createContext(false);
function useWide() {
  const contained = useContext(Contained);
  return (cls: string) => (contained ? cls.replace(/min-\[1400px\]:sticky min-\[1400px\]:top-4 /, "").replace("minmax(24rem,30rem)", "minmax(20rem,24rem)").replace("h-[calc(100dvh-6.5rem)]", "h-[36rem]").replace(/min-\[1400px\]:/g, "@3xl/tv:") : cls);
}

/** A block folded by hand (or, below 1400px, by opening the other): a slim row with its icon, name and an arrow; on a wide screen a slim upright strip, as on the task page. */
function FoldedRow({ Icon, label, onOpen, arrow }: { Icon: React.ComponentType<React.SVGProps<SVGSVGElement>>; label: string; onOpen: () => void; /** The way the strip points on a wide screen (toward where it opens). */ arrow: "left" | "right" }) {
  const L = useWide();
  return (
    <div className={L("w-full shrink-0 min-[1400px]:w-[3.25rem]")}>
      <button type="button" onClick={onOpen} aria-expanded="false" title={`Show ${label}`} className={L("anim-fade-up flex w-full flex-row items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3 py-2.5 text-sm font-medium text-muted transition-colors duration-150 hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent min-[1400px]:flex-col min-[1400px]:px-1 min-[1400px]:py-4")}>
        <Icon width={18} height={18} />
        <span className={L("text-center leading-none min-[1400px]:[writing-mode:vertical-rl]")}>{label}</span>
        <ChevronRightIcon width={14} height={14} className={L(`hidden min-[1400px]:block ${arrow === "left" ? "rotate-180" : ""}`)} />
        <ChevronRightIcon width={14} height={14} className={L("ml-auto rotate-90 min-[1400px]:hidden")} />
      </button>
    </div>
  );
}

/** Folds an open block: "Hide ›" on a wide screen, an up arrow on a stacked one (as on the task page). */
function FoldButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-expanded="true" title={`Hide ${label}`} aria-label={`Hide ${label}`} className="grid h-8 shrink-0 place-items-center rounded-lg px-2 text-xs font-medium text-muted transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent max-[1399px]:w-8 max-[1399px]:border max-[1399px]:border-border">
      <ChevronUpIcon width={14} height={14} className="min-[1400px]:hidden" />
      <span className="hidden items-center gap-1 leading-none min-[1400px]:inline-flex">Hide<ChevronRightIcon width={12} height={12} aria-hidden="true" /></span>
    </button>
  );
}

function Prop({ label, children }: { label: string; Icon?: React.ComponentType<React.SVGProps<SVGSVGElement>>; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="mt-1.5 flex min-h-6 min-w-0 flex-wrap items-center break-words text-sm font-medium">{children}</dd>
    </div>
  );
}

/**
 * A Subtask as a full page, laid out like ClickUp's task view: the main column has the Subtask id and its task, the title with its actions (Edit, then Save and Cancel;
 * Reopen), a grid of properties (status, assignee, team, priority, due date, who made it and when), the description and the images; the activity column beside it holds
 * the conversation (chat-style comments with @mentions and images) and the Activity history. The assignee and priority change at once, the status asks for its comment,
 * and the title and description wait for Save; what is typed stays while switching between Comments and Activity.
 */
function TicketViewBody({ ticket: first, task, initialStatus, onChanged, below }: { ticket: BacklogItemData; task: BacklogItemData; /** Content shown at the foot of the details card (a Subtask's Tickets section). */ below?: React.ReactNode | ((hide: () => void) => React.ReactNode); /** Called after a change is saved (a status, an assignee), so what depends on it can reload. */ onChanged?: () => void; /** A status already chosen (a card dropped on a column): it waits for its comment and Save status. */ initialStatus?: Status }) {
  const L = useWide();
  const toast = useToast();
  const users = useUsers();
  const { user, isQa, isAdmin } = useAuth();
  const [ticket, setTicket] = useState<BacklogItemData>(first);
  const [error, setError] = useState("");
  const [sendingBack, setSendingBack] = useState(false);
  // The new-Ticket panel over the conversation (typing + in the message box opens it); Tickets exist only while the Subtask is Ready for QA.
  const [newTicket, setNewTicket] = useState(false);
  const ticketFormBusy = useCreateBusy();
  useCreateLock(newTicket);
  const [tab, setTab] = useState<"comments" | "history">("comments");
  const [reopening, setReopening] = useState(false);
  // Deleting the Subtask (with its Tickets) is for admins, the same rule the server applies; it asks first.
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();
  // Stacked (below 1400px): one block open at a time, the details first; opening one folds the other. A status change waiting for its comment shows the chat too. Side by side both are always shown.
  // Either block can be hidden by hand (the other then stays open); on a stacked screen opening one folds the other. Side by side both start open.
  const contained = useContext(Contained);
  const stacked = () => !contained && window.innerWidth < 1400;
  const [listOpen, setListOpen] = useState(true);
  const [chatOpen, setChatOpen] = useState(() => typeof window !== "undefined" && window.innerWidth >= 1400);
  const hideList = () => (setListOpen(false), setChatOpen(true));
  const hideChat = () => (setChatOpen(false), setListOpen(true));
  const openList = () => (setListOpen(true), stacked() && setChatOpen(false));
  const openChat = () => (setChatOpen(true), stacked() && setListOpen(false));
  const [commentsVersion, setCommentsVersion] = useState(0);
  const [status, setStatus] = useState<Status>(initialStatus ?? first.status);
  const pendingStatus = status !== ticket.status;
  // A Ticket card dropped on Ready for QA / Done on this page waits for its comment in the message box.
  useChatMoveHost();
  const chatMove = useChatMove();
  const [moveNote, setMoveNote] = useState("");
  const [movingTicket, setMovingTicket] = useState(false);
  const showChat = chatOpen || pendingStatus || !!chatMove;
  // The Assignees being picked (names separated by commas); saved with the Save button under the field.
  const [comment, setComment] = useState("");
  const [changing, setChanging] = useState(false);

  const apply = useCallback((t: BacklogItemData) => {
    setTicket(t);
    setStatus(t.status);
    setComment("");
  }, []);
  const load = useCallback(() => {
    if (first.apiId == null) return;
    backlogService.getItemByApiId(first.apiId).then(
      (t) => (apply(t), initialStatus && initialStatus !== t.status && setStatus(initialStatus), setError("")),
      (err) => setError(getErrorMessage(err)),
    );
  }, [first.apiId, apply, initialStatus]);
  useEffect(load, [load]);

  // Only QA, the admins, the Subtask's assignee and the person who created it work on it (the creator may finish it): being the task's Lead or an Assigned User gives no say over other people's Subtasks.
  const creator = !!user && ticket.createdById === user.id;
  // Only the person who created the Subtask (and the admins) can change its Assignees, Priority and images; its assigned users can change its status. QA and everyone else see it, and
  // its comments and history, but change nothing here.
  // A Subtask in a closed sprint can only be viewed (the server refuses every change to it).
  const closed = !!ticket.readOnly;
  const canEdit = (isAdmin || creator) && !closed;
  // The Subtask's assigned users also change its status (and only that).
  const mine = !!user && (ticket.assigneeIds ?? []).includes(user.id);
  // Something was saved: My Task and the notifications read the Subtasks again.
  const changed = () => { if (user) refreshTicketViews(user.id); onChanged?.(); };

  // Each editable property saves on its own (its Edit, then Save, in its dropdown); the screen changes only after the server accepted it.
  async function patchTicket(patch: { title?: string; description?: string; priority?: Priority; workType?: ItemType; assignee?: string }, done?: string) {
    try {
      const saved = await backlogService.updateTicket(ticket.id, patch);
      apply(saved);
      changed();
      if (done) toast.show(done);
      return true;
    } catch (err) {
      toast.show(getErrorMessage(err), "danger");
      return false;
    }
  }

  async function moveTo(to: Status = status, text: string = comment) {
    if (!text.trim()) return;
    setChanging(true);
    try {
      const note = text.trim();
      apply(await backlogService.changeStatusWithDetails(ticket.id, to, note));
      // The data layer also records the note as a comment, so it shows in the conversation as well as in the Activity.
      setCommentsVersion((v) => v + 1);
      changed();
      toast.show(`${ticket.title} is now ${statusLabel(to)}`);
    } catch (err) {
      toast.show(getErrorMessage(err), "danger");
    } finally {
      setChanging(false);
    }
  }

  const options = statusOptionsFor(ticket, isAdmin, isAdmin || isQa, creator);
  // Whose turn it is: with QA from Ready for QA until Done, otherwise with the people working on it. "Hand to QA" is one click for those who may set Ready for QA (QA itself needn't).
  const withQa = ticket.status === "Ready for QA" || ticket.status === "Testing";
  const canHand = !closed && (canEdit || mine) && !isQa && !withQa && ticket.status !== "Done" && options.some((o) => o.value === "Ready for QA");
  // QA (and the admins) return work that is with them: "Send back to developer" asks what needs fixing, then sets In progress.
  const canSendBack = !closed && withQa && (isQa || isAdmin);
  async function sendBack(reason: string) {
    try {
      apply(await backlogService.changeStatusWithDetails(ticket.id, "In progress", reason));
      setCommentsVersion((v) => v + 1);
      changed();
      toast.show(`${ticket.id} sent back to the developer`);
    } catch (err) {
      toast.show(getErrorMessage(err), "danger");
      throw err;
    }
  }
  async function handToQa() {
    setChanging(true);
    try {
      apply(await backlogService.changeStatusWithDetails(ticket.id, "Ready for QA", "Handed to QA"));
      setCommentsVersion((v) => v + 1);
      changed();
      toast.show(`${ticket.id} handed to QA`);
    } catch (err) {
      toast.show(getErrorMessage(err), "danger");
    } finally {
      setChanging(false);
    }
  }
  const reopens = (ticket.activity ?? []).filter((a) => a.reopen).sort((a, b) => Date.parse(b.reopen?.at ?? "") - Date.parse(a.reopen?.at ?? ""));
  const tabClass = (on: boolean) => `rounded-lg px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-accent ${on ? "bg-accent-soft font-medium text-accent" : "text-muted hover:bg-hover hover:text-foreground"}`;
  const btn = "h-8 rounded-lg px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60";

  const detailsWidth = typeof window === "undefined" ? 1360 : Math.min(1360, window.innerWidth - 16);
  // The Subtask's details (properties, description, attachments) are in a popup opened by the arrow beside its name; Close, Escape or a click outside shuts it.
  const detailsPopup = (close?: () => void) => (
          <section aria-label="Subtask details" className="@container flex flex-col gap-4 p-2">
            <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent"><ListIcon width={18} height={18} aria-hidden="true" /></span>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold">Subtask details</h2>
                  <p className="text-xs text-muted">Everything about this Subtask in one place.</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
              {!close && canHand && <button type="button" onClick={() => void handToQa()} disabled={changing} className={`${btn} btn-handoff`}>{!changing && <HandOverIcon width={14} height={14} className="mr-1.5 inline-block shrink-0 align-[-2px]" aria-hidden="true" />}{changing ? "Handing over…" : "Hand to QA"}</button>}
                {close && <button type="button" onClick={close} className="btn-close inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"><CloseIcon width={14} height={14} aria-hidden="true" />Close</button>}
                {isAdmin && !closed && <button type="button" onClick={() => setDeleting(true)} aria-label="Delete Subtask" title="Delete Subtask" className="grid size-8 shrink-0 place-items-center rounded-lg border border-border text-muted transition-colors hover:border-red-500/50 hover:bg-red-500/10 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-accent dark:hover:text-red-300"><TrashIcon width={15} height={15} aria-hidden="true" /></button>}
              </div>
            </div>
            <div className="flex flex-col gap-5">
              <div className="flex min-w-0 flex-col gap-5">
                <section aria-label="Description">
                  <h3 className="text-xs font-medium text-muted">Description</h3>
                  <div className="mt-1.5">
                    <InlineText label="Description" multiline value={ticket.description ?? ""} canEdit={creator && !closed} onSave={(v) => patchTicket({ description: v }, "Description updated")}>
                      <p className="whitespace-pre-line break-words text-sm leading-relaxed">{ticket.description || <span className="text-muted">No description.</span>}</p>
                    </InlineText>
                  </div>
                </section>
                <dl className="grid gap-x-5 gap-y-4 @md:grid-cols-2 @xl:grid-cols-3 @4xl:grid-cols-4">
            <Prop label="Assigned team"><Static>{ticket.assignees ? ([...new Set(assigneePeople(ticket.assignees, users).map((p) => p.team).filter(Boolean))].join(", ") || ticket.assignedTeam || "No team") : "–"}</Static></Prop>
            <Prop label="Created by"><Static>{ticket.createdBy ?? "–"}{ticket.createdByTeam ? ` · ${ticket.createdByTeam}` : ""}</Static></Prop>
            <Prop label="Sprint"><Static><SprintName name={ticket.sprint} /></Static></Prop>
            <Prop label="Created"><Static>{whenOrUnavailable(ticket.created, ticket.createdAt)}</Static></Prop>
            <Prop label="Updated"><Static>{whenOrUnavailable(undefined, ticket.updatedAt)}</Static></Prop>
            {ticket.deadline && <Prop label="Due date"><Static>{formatDeadline(ticket.deadline)}</Static></Prop>}
            {reopens.length > 0 && (
              <Prop label="Reopened"><Static>{whenOrUnavailable(undefined, reopens[0].reopen?.at)} by {reopens[0].reopen?.by}{reopens.length > 1 ? ` · ${reopens.length} times` : ""}</Static></Prop>
            )}
                </dl>
                <TimePanel item={ticket} />
                <div className="rounded-xl border border-border bg-background/40 p-4">
                  <p className="mb-3 text-xs text-muted"><span className="font-semibold text-foreground">Update this Subtask</span> · every change saves as soon as you pick it.</p>
                  <dl className="grid gap-x-5 gap-y-4 @md:grid-cols-2 @4xl:grid-cols-4">
            <Prop label="Status">
              <EditableField instant
                label="Status"
                value={status}
                canEdit={!closed && (canEdit || mine) && ticket.status !== "Done"}
                display={<span className="inline-flex items-center gap-2 text-[13px]"><StatusMark status={status} size={15} />{statusLabel(status)}</span>}
                editor={(draft, set) => <ChoiceList label="Status" choices={options} value={draft} onChange={(v) => set(v as Status)} />}
                onSave={async (v) => {
                  if (v === ticket.status) return true;
                  // Starting work needs no comment; every other change asks for one (in the conversation, then Save status).
                  if (ticket.status === "Open" && v === "In progress") await moveTo("In progress", `Started work on ${ticket.id} · ${ticket.title}.`);
                  else setStatus(v);
                  return true;
                }}
              />
            </Prop>
            <Prop label="Priority">
              <EditableField instant label="Priority" value={ticket.priority} canEdit={canEdit} display={<span className="inline-flex items-center gap-1"><PriorityBadge priority={ticket.priority} /><GivenPeople given={ticket.userPriorities} /></span>}
                editor={(draft, set) => <ItemPriorityMenu item={ticket} draft={draft} set={set} />}
                onSave={(v) => patchTicket({ priority: v }, `Priority is now ${v}`)} />
            </Prop>
            <Prop label="Type">
              <EditableField instant label="Type" value={ticket.workType ?? "Task"} canEdit={canEdit} display={<TypeLabel type={ticket.workType ?? "Task"} />}
                editor={(draft, set) => <ChoiceList label="Type" choices={ITEM_TYPES} value={draft} onChange={(v) => set(v as ItemType)} />}
                onSave={(v) => patchTicket({ workType: v }, `Type is now ${v}`)} />
            </Prop>
            <Prop label="Assignee">
              {canEdit ? <DirectAssignee ticket={ticket} onSaved={() => { load(); changed(); }} /> : <Static>{ticket.assignees ? <AssigneeStack people={assigneePeople(ticket.assignees, users)} /> : <span className="text-muted">Unassigned</span>}</Static>}
            </Prop>
                  </dl>
                </div>
                {status !== ticket.status && <p className="text-xs text-muted">Write the comment for this change in the {MESSAGES_LABEL}, then press Save status.</p>}
              </div>
              <TicketAttachments ticketCode={ticket.id} canEdit={canEdit} />
            </div>
          </section>
  );

  const both = showChat && listOpen;
  return (
    <div data-pop-anchor className="flex flex-col gap-4">
      {/* The same header as a task page: icon and title, then code, type, sprint and the Backlog item it is in with the details arrow, the people and priority, and the status at the right. */}
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1 basis-72">
            <div className="flex min-w-0 items-center gap-2"><EyeIcon width={20} height={20} className="shrink-0 text-accent" aria-hidden="true" />
              <InlineText label="Title" required value={ticket.title} canEdit={creator && !closed} onSave={(v) => patchTicket({ title: v.trim() }, "Title updated")}>
                <h1 title={ticket.title} className="min-w-0 break-words font-display text-xl font-medium tracking-normal">{ticket.title}</h1>
              </InlineText>
            </div>
            <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-muted">
              <span className="min-w-0 truncate">{ticket.id} · {ticket.workType ?? "Task"} · {sprintLabel(ticket.sprint)} · in {below && task.apiId != null ? <Link href={itemHref(task)} className="hover:text-accent hover:underline">{task.id} {task.title}</Link> : <>{task.id} {task.title}</>}</span>
              {below && <Pop label="Subtask details" width={detailsWidth} scroll triggerClass="[&>svg]:transition-transform aria-expanded:[&>svg]:rotate-90 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border bg-hover text-foreground transition-colors hover:bg-border focus-visible:outline-2 focus-visible:outline-accent" trigger={<ChevronRightIcon width={14} height={14} aria-hidden="true" />}>
                    {detailsPopup}
                  </Pop>}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            {canHand && below && <button type="button" onClick={() => void handToQa()} disabled={changing} className={`${btn} btn-handoff`}>{!changing && <HandOverIcon width={14} height={14} className="mr-1.5 inline-block shrink-0 align-[-2px]" aria-hidden="true" />}{changing ? "Handing over…" : "Hand to QA"}</button>}
            {!below && <AddTicketButton subtask={ticket} onCreated={onChanged} />}
            {canSendBack && status === ticket.status && !sendingBack && <SendBackButton onClick={() => setSendingBack(true)} />}
            {canReopenItem(ticket, task, user, isAdmin, isQa) && <button type="button" onClick={() => setReopening(true)} className={`${btn} border border-accent text-accent hover:bg-accent-soft`}>Reopen</button>}
            <StatusBadge status={ticket.status} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
          <span className="inline-flex items-center gap-1.5"><span className="text-xs text-muted">Priority</span> <PriorityBadge priority={ticket.priority} /><GivenPeople given={ticket.userPriorities} /></span>
          <span className="inline-flex items-center gap-1.5"><span className="text-xs text-muted">Assignees</span> {ticket.assignees ? <AssigneeStack passive people={assigneePeople(ticket.assignees, users)} size={24} /> : <span>Unassigned</span>}</span>
          {ticket.status !== "Done" && <span className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted">{withQa ? "Waiting on QA" : "With the developer"}</span>}
        </div>
      </header>
    <div aria-label={`Subtask ${ticket.id}`} className={L(`@container/tv grid min-w-0 gap-4 min-[1400px]:items-start${both ? " min-[1400px]:grid-cols-[minmax(0,1fr)_minmax(24rem,30rem)]" : listOpen ? " min-[1400px]:grid-cols-[minmax(0,1fr)_3.25rem]" : " min-[1400px]:grid-cols-[3.25rem_minmax(0,1fr)]"}`)}>
      {listOpen ? (
      <article className="@container flex min-w-0 flex-col gap-4 card p-4 sm:gap-4 sm:p-5">
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-300">{error}</p>}
        {canSendBack && status === ticket.status && sendingBack && <SendBackForm onSend={sendBack} onClose={() => setSendingBack(false)} />}

        {below ? (typeof below === "function" ? below(hideList) : below) : <div className="-m-2">{detailsPopup()}</div>}
      </article>
      ) : (
        <FoldedRow Icon={ListIcon} label={below ? "Tickets" : "Details"} arrow="right" onOpen={openList} />
      )}
      {!showChat && <FoldedRow Icon={ChatIcon} label={MESSAGES_LABEL} arrow="left" onOpen={openChat} />}

      <aside aria-label="Activity" className={L(`relative min-w-0 flex-col gap-3 card p-4 ${newTicket ? "min-h-[min(38rem,calc(100dvh-5rem))] " : ""}min-[1400px]:sticky min-[1400px]:top-4 min-[1400px]:h-[calc(100dvh-13rem)] ${showChat ? "flex" : "hidden"}`)}>
        <div role="tablist" aria-label={`${MESSAGES_LABEL} and activity`} className="flex items-center gap-1 border-b border-border pb-1">
          <button type="button" role="tab" aria-selected={tab === "comments"} onClick={() => setTab("comments")} className={tabClass(tab === "comments")}>{MESSAGES_LABEL}</button>
          <button type="button" role="tab" aria-selected={tab === "history"} onClick={() => setTab("history")} className={tabClass(tab === "history")}>Activity</button>
          <span className="ml-auto"><FoldButton label={MESSAGES_LABEL} onClick={hideChat} /></span>
        </div>
      <TabSwap id={tab === "comments" || status !== ticket.status || chatMove ? "c" : "h"} className={L("flex min-h-0 min-w-0 flex-col min-[1400px]:flex-1")}>
        {tab === "comments" || status !== ticket.status || chatMove ? (
          <TaskComments
            taskId={ticket.id}
            reloadToken={commentsVersion}
            fill
            newKind="Ticket"
            onNewTicket={!closed && ticketsOpen(ticket.status) && !ticketFormBusy ? () => setNewTicket(true) : undefined}
            statusChange={
              status !== ticket.status
                ? { label: `Comment for the status change to ${statusLabel(status)}`, value: comment, onChange: setComment, submitLabel: "Save status", busy: changing, onSubmit: () => void moveTo(), onCancel: () => (setStatus(ticket.status), setComment("")) }
                : chatMove
                  ? { label: chatMove.label, value: moveNote, onChange: setMoveNote, submitLabel: chatMove.submitLabel, busy: movingTicket, onSubmit: () => void (async () => { setMovingTicket(true); const ok = await chatMove.run(moveNote.trim()); setMovingTicket(false); if (ok) { clearChatMove(); setMoveNote(""); } })(), onCancel: () => (clearChatMove(), setMoveNote("")) }
                  : undefined
            }
          />
        ) : (
          <div className={L("max-h-[calc(100dvh-10rem)] overflow-y-auto overscroll-contain min-[1400px]:min-h-0 min-[1400px]:flex-1")}>
            <ActivityList entries={ticket.activity} />
          </div>
        )}
      </TabSwap>
      {newTicket && <NewTicketPanel subtask={ticket} onClose={() => setNewTicket(false)} onCreated={() => { setNewTicket(false); setCommentsVersion((v) => v + 1); window.dispatchEvent(new Event("tickets-changed")); load(); changed(); }} />}
      </aside>

      {deleting && <ConfirmDeleteDrawer title="Delete Subtask" name={`${ticket.id} · ${ticket.title}`} onClose={() => setDeleting(false)} onConfirm={async () => {
        try { await backlogService.deleteItem(ticket.id); } catch (err) { toast.show(getErrorMessage(err), "danger"); return false; }
        toast.show("Subtask deleted", "delete"); setDeleting(false); changed(); router.push(itemHref(task));
      }} />}
      {reopening && <ReopenDialog item={ticket} onClose={() => setReopening(false)} onReopened={(t) => (apply(t), setCommentsVersion((v) => v + 1), changed())} />}
    </div>
    </div>
  );
}

/** A Subtask in full. `contained`: it is inside the Subtask popup, so its two blocks go side by side by the popup's width, not the window's. */
export default function TicketView({ contained = false, ...props }: React.ComponentProps<typeof TicketViewBody> & { contained?: boolean }) {
  return (
    <Contained.Provider value={contained}>
      <div className={contained ? "@container" : undefined}><TicketViewBody {...props} /></div>
    </Contained.Provider>
  );
}
