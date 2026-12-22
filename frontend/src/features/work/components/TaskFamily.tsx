"use client";

import { StatusBadge, TypeLabel } from "@/components/ui/Badge";
import { useBacklog } from "@/features/backlog/context/BacklogContext";
import { descendantsOf } from "@/features/backlog/hierarchy";
import { useWorkStore } from "@/stores/workStore";
import type { BacklogItemData } from "@/types/backlog";
import Breadcrumb from "@/features/backlog/components/Breadcrumb";
import { formatHours } from "../utils";

/** The items under a task as a tree: each Bug with its Subtasks listed inside it, indented. */
function Tree({ codes, all, depth }: { codes: BacklogItemData[]; all: BacklogItemData[]; depth: number }) {
  return (
    <ul className={`flex flex-col gap-1 ${depth ? "ml-5 mt-1 border-l border-border/70 pl-3" : "mt-1"}`}>
      {codes.map((c) => {
        const kids = all.filter((k) => k.parent === c.id);
        return (
          <li key={c.id}>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-mono text-xs text-muted">{c.id}</span>
              <span className="min-w-0 flex-1 truncate font-medium" title={c.title}>{c.title}</span>
              <span className="text-xs text-muted"><TypeLabel type={c.type === "Subtask" ? (c.workType ?? "Task") : c.type} /></span>
              {c.type === "Subtask" && <span className="rounded-full bg-hover px-2 py-0.5 text-[11.5px] text-muted">{c.type}</span>}
              <StatusBadge status={c.status} />
            </div>
            {kids.length > 0 && <Tree codes={kids} all={all} depth={depth + 1} />}
          </li>
        );
      })}
    </ul>
  );
}

/** Where a task sits in Backlog task, Bug, Subtask: the task it belongs to, the Bugs or Subtasks under it, and the hours of all of them together. */
export default function TaskFamily({ item, skipTickets = false }: { item: BacklogItemData; /** Leave the Subtasks out of the list (they are shown by their own block). */ skipTickets?: boolean }) {
  const { items, hiddenItems } = useBacklog();
  const entries = useWorkStore((s) => s.entries);
  const everything = [...items, ...hiddenItems];
  const parent = item.parent ? everything.find((i) => i.id === item.parent) : undefined;
  const below = descendantsOf(item.id, everything);
  if (!parent && below.length === 0) return null;
  if (!parent && skipTickets && below.every((c) => c.type === "Subtask")) return null;

  const direct = below.filter((c) => c.parent === item.id && !(skipTickets && c.type === "Subtask"));
  const hoursOn = (codes: string[]) => entries.filter((e) => e.itemIds?.some((id) => codes.includes(id))).reduce((sum, e) => sum + e.hours, 0);
  const own = hoursOn([item.id]);
  const all = hoursOn([item.id, ...below.map((c) => c.id)]);
  const done = below.filter((c) => c.status === "Done").length;

  return (
    <div className="flex flex-col gap-3">
      <Breadcrumb trail={[{ kind: "Backlog", code: item.type === "Subtask" ? item.parent : undefined }, { kind: "Subtask", code: item.type === "Subtask" ? item.id : undefined }]} />
      {parent && (
        <div>
          <p className="text-xs font-medium text-muted">Belongs to</p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
            <span className="font-mono text-xs text-muted">{parent.id}</span>
            <span className="font-semibold">{parent.title}</span>
            {parent.type && <span className="text-xs text-muted">{parent.type}</span>}
            <StatusBadge status={parent.status} />
          </p>
        </div>
      )}
      {direct.length > 0 && (
        <div>
          <p className="text-xs font-medium text-muted">
            {direct.every((c) => c.type === "Subtask") ? "Subtasks" : "Bugs and Subtasks"} under this task · {done} of {below.length} done
          </p>
          <Tree codes={direct} all={everything} depth={0} />
          <p className="mt-2 text-xs text-muted">
            Hours: <span className="font-semibold tabular-nums text-foreground">{formatHours(all)}</span> including everything below, of which {formatHours(own)} on this task itself.
          </p>
        </div>
      )}
    </div>
  );
}
