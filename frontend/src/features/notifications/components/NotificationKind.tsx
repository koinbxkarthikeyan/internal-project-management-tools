import type { ReactNode } from "react";
import { CalendarIcon, ChatIcon, CheckCircleIcon, EditIcon, UserIcon } from "@/components/ui/icons";
import type { NotificationEventType } from "../types";

// What each kind of notice looks like: an icon and a colour, so a strip or list of notices can be told apart at a glance.
const KINDS: Record<NotificationEventType, { label: string; icon: ReactNode; chip: string }> = {
  "task.assigned": { label: "Assigned", icon: <UserIcon width={12} height={12} />, chip: "bg-violet-500/12 text-violet-700 dark:text-violet-300" },
  "task.reassigned": { label: "Reassigned", icon: <UserIcon width={12} height={12} />, chip: "bg-violet-500/12 text-violet-700 dark:text-violet-300" },
  "task.status_changed": { label: "Status", icon: <CheckCircleIcon width={12} height={12} />, chip: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300" },
  "task.commented": { label: "Comment", icon: <ChatIcon width={12} height={12} />, chip: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" },
  "chat.message": { label: "Chat", icon: <ChatIcon width={12} height={12} />, chip: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" },
  "task.updated": { label: "Updated", icon: <EditIcon width={12} height={12} />, chip: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  "task.sprint_changed": { label: "Sprint", icon: <CalendarIcon width={12} height={12} />, chip: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300" },
};

/** A small round icon in the colour of the notice's kind; its tooltip names the kind. */
export default function NotificationKind({ type }: { type: NotificationEventType }) {
  const k = KINDS[type] ?? KINDS["task.updated"];
  return <span title={k.label} aria-label={k.label} role="img" className={`grid size-5 shrink-0 place-items-center rounded-full ${k.chip}`}>{k.icon}</span>;
}
