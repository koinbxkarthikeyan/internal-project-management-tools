"use client";

import { ChatIcon } from "@/components/ui/icons";
import TaskComments from "@/features/comments/TaskComments";
import { Pop } from "./TicketQuickEdit";

/**
 * A comment icon on a task, Subtask or Ticket row: opens the task's conversation in a small panel next to it, so a comment can be read and sent
 * without leaving the table. It is the same conversation as the task's page and Work Chat; it is loaded only while the panel is open.
 */
export default function QuickComment({ taskId }: { taskId: string }) {
  return (
    <span className="inline-flex shrink-0 align-middle" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <Pop
        label={`Comments on ${taskId}`}
        width={760}
        tall
        triggerClass="grid size-8 place-items-center rounded-md text-muted hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
        trigger={<ChatIcon width={18} height={18} />}
      >
        {() => <div className="flex min-h-0 flex-1 flex-col"><TaskComments taskId={taskId} fill /></div>}
      </Pop>
    </span>
  );
}
