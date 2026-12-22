"use client";

import { useState } from "react";
import PageSkeleton from "@/components/layout/PageSkeleton";
import { EditIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import TaskComments from "@/features/comments/TaskComments";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { ITEMS_HREF } from "../hierarchyHref";
import { useBacklog } from "../context/BacklogContext";
import { useHierarchyItem } from "../useHierarchyItem";
import BackLink from "./BackLink";
import ChildItems from "./ChildItems";
import EditBacklogDrawer from "./EditBacklogDrawer";
import ItemHeader from "./ItemHeader";
import LevelTabs from "./LevelTabs";

/** Level 1 → 2: one Backlog item, with its own Subtasks (list or board, "Add Subtask") and its details. */
export default function BacklogLevelPage() {
  const { item, error, reload, loading } = useHierarchyItem("item");
  const { updateItem } = useBacklog();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [editing, setEditing] = useState(false);

  if (error) return <div className="flex flex-col gap-4"><BackLink href={ITEMS_HREF} label="Back to Backlog items" /><p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p></div>;
  if (loading || !item) return <PageSkeleton />;

  return (
    <div className="flex flex-col gap-4">
      <ItemHeader
        item={item}
        back={{ href: ITEMS_HREF, label: "Back to Backlog items" }}
        trail={[{ kind: "Backlog", code: item.id }]}
        actions={isAdmin || item.status !== "Done" ? <button type="button" onClick={() => setEditing(true)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"><EditIcon width={14} height={14} /> Edit backlog</button> : null}
      />
      <LevelTabs
        tabs={[
          { key: "subtasks", label: "Subtasks", content: <ChildItems parent={item} navigate onChanged={() => reload()} /> },
          { key: "details", label: "Details", content: (
            <div className="flex flex-col gap-4 text-sm">
              <section><h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Description</h2><p className="whitespace-pre-line break-words">{item.description || "No description."}</p></section>
              <section><h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">Comments</h2><TaskComments taskId={item.id} small /></section>
            </div>
          ) },
        ]}
      />
      {editing && (
        <EditBacklogDrawer
          item={item}
          onClose={() => setEditing(false)}
          onSave={async (saved) => {
            if (!(await updateItem(saved.id, saved))) return false;
            toast.show(`${saved.title} updated`);
            reload();
          }}
        />
      )}
    </div>
  );
}
