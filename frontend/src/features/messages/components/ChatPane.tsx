"use client";

import TimeBadge from "@/features/timetracking/TimeBadge";
import type { BacklogItemData } from "@/types/backlog";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeftIcon, CloseIcon, UsersIcon } from "@/components/ui/icons";
import { StatusBadge } from "@/components/ui/Badge";
import type { Status } from "@/types/backlog";
import * as chat from "@/services/messageService";
import type { ChatPod } from "@/services/messageService";
import { useAuth } from "@/features/auth/hooks/useAuth";
import AssigneeStack from "@/components/ui/AssigneeStack";
import { useUsers } from "@/features/users/hooks/useUsers";
import Avatar from "./Avatar";
import ChatScope from "./ChatScope";
import ChatThread from "./ChatThread";
import { useThread } from "./useThread";


type Props = {
  /** "task:<id>" (a POD) or "dm:<person id>". */
  convKey: string;
  title: string;
  subtitle: string;
  /** A POD shows who wrote each message and who is in it. */
  members?: string[];
  myId: string;
  nameOf: (id: string) => string;
  /** Messages this person has not read here (from the overview): a pane that shows them marks them read. */
  unread: number;
  /** Something changed (a message was sent or read): the conversation list should be read again. */
  onChanged: () => void;
  onClose: () => void;
  /** The × that closes this chat. Hidden when it is the only chat open (closing it would only bring another one back); the page sets it. */
  closable?: boolean;
  /** On a phone: back to the list of conversations, leaving this one open. */
  onBack?: () => void;
  /** The Subtasks of this task: their messages are shown inside this panel, as sections that open and close. */
  tickets?: ChatPod[];
  /** Who can be @mentioned here: the other person in a direct chat, the people on the task in a group. */
  people?: readonly { id: string; name: string }[];
  /** A POD's task status, shown in the header. */
  status?: Status;
  /** That task's time tracking, shown beside the status. */
  time?: BacklogItemData["time"];
  /** A POD's title opens its task here. */
  href?: string;
  /** Extra classes for the column (the page hides the older columns on narrow screens). */
  className?: string;
};

/** One open conversation: its messages (refreshed when somebody else changes the shared data) and the box to write in. A task also carries its Subtasks' messages. Several can be open side by side. */
export default function ChatPane({ convKey, title, subtitle, members, myId, nameOf, unread, onChanged, onClose, closable = true, onBack, href, status, time, people, tickets = [], className = "" }: Props) {
  const { isAdmin } = useAuth();
  const users = useUsers();
  const group = !!members;
  const withTickets = tickets.length > 0;
  // A task with Subtasks has a tab for the task and one for each Subtask (its name and code); one conversation is shown at a time, and a message goes to the one shown.
  const [scope, setScope] = useState<"task" | number>("task");
  const all = useThread(convKey, myId, unread, onChanged, withTickets, false);
  const focused = typeof scope === "number" ? tickets.find((t) => t.taskId === scope) : undefined;
  const shownKey = focused ? focused.key : convKey;
  const shownUnread = focused ? focused.unread : unread;
  const messages = all.messages && all.messages.filter((m) => (focused ? m.taskId === focused.taskId : m.taskId == null));
  // What is on screen is what gets marked read: a Subtask's unread messages stay unread until its tab is opened.
  useEffect(() => {
    if (shownUnread > 0 && all.messages) void chat.markRead(shownKey).then(onChanged, () => undefined);
  }, [shownKey, shownUnread, all.messages, onChanged]);
  return (
    <section aria-label={title} className={`anim-fade-up relative flex min-h-0 min-w-0 flex-1 basis-0 flex-col overflow-hidden rounded-xl border border-border bg-surface md:min-w-[19rem] ${className}`}>
      <header className="flex items-center gap-3 border-b border-border px-3 py-2.5">
        <button type="button" onClick={onBack ?? onClose} aria-label="Back to conversations" className="-ml-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-hover hover:text-foreground md:hidden focus-visible:outline-2 focus-visible:outline-accent">
          <ChevronLeftIcon width={18} height={18} />
        </button>
        {group ? (
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent"><UsersIcon /></span>
        ) : (
          <Avatar name={title} size={40} />
        )}
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold leading-tight">
            {href ? <Link href={href} title="Open the task" className="rounded hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent">{title}</Link> : title}
          </h2>
          <p className="truncate text-xs text-muted">{subtitle}</p>
        </div>
        {status && <span className="flex shrink-0 items-center gap-1.5"><StatusBadge status={status} /><TimeBadge time={time} /></span>}
        {members && (
          // The people in this chat as round initials; hovering (or focusing, or clicking) them lists everyone with their team.
          <div className="hidden sm:block" aria-label={`${members.length} people`}>
            <AssigneeStack people={members.map((name) => ({ name, team: users.find((u) => u.name === name)?.team || undefined }))} size={24} />
          </div>
        )}
        {closable && <button type="button" onClick={onClose} aria-label={`Close ${title}`} className="hidden h-8 w-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent md:grid">
          <CloseIcon width={16} height={16} />
        </button>}
      </header>

      {withTickets && <ChatScope tickets={tickets} scope={scope} setScope={setScope} unread={unread} title={title} />}
      <div key={String(scope)} className="anim-tab-in flex min-h-0 flex-1 flex-col">
        <ChatThread
          thread={all}
          messages={messages}
          convKey={shownKey}
          label={focused ? `${focused.code} · ${focused.title}` : title}
          myId={myId}
          nameOf={nameOf}
          people={people}
          deleteOthers={group && isAdmin}
          newFrom={withTickets ? null : all.newFrom}
          className="flex-1"
          empty={
            <div className="mt-8 flex flex-col items-center gap-2 text-center">
              <Avatar name={title} size={48} />
              <p className="text-sm font-medium">{title}</p>
              <p className="max-w-56 text-xs text-muted">{group ? "This is the start of the POD's chat. Everyone on the task sees it." : "No messages yet. Say hello."}</p>
            </div>
          }
        />
      </div>
    </section>
  );
}
