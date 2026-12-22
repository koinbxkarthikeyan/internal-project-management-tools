"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import PageSkeleton from "@/components/layout/PageSkeleton";
import { TrashIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { getErrorMessage } from "@/lib/apiClient";
import { deleteItem } from "@/services/backlogService";
import { ITEMS_HREF, itemHref } from "../hierarchyHref";
import { useHierarchyItem } from "../useHierarchyItem";
import BackLink from "./BackLink";
import ConfirmDeleteDrawer from "./ConfirmDeleteDrawer";
import ItemHeader from "./ItemHeader";
import { TicketBody } from "./TicketDetail";

/** Level 4: one Ticket in full: its properties, description, attachments, time logs, activity and comments, with Edit and Delete for its creator and the admins. */
export default function TicketLevelPage() {
  const router = useRouter();
  const toast = useToast();
  const { user, isAdmin } = useAuth();
  const { item, above, error, reload, loading } = useHierarchyItem("ticket");
  const [deleting, setDeleting] = useState(false);
  const [subtask, backlog] = above ?? [];

  if (error) return <div className="flex flex-col gap-4"><BackLink href={ITEMS_HREF} label="Back to Backlog items" /><p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</p></div>;
  if (loading || !item || !subtask) return <PageSkeleton />;

  const canManage = isAdmin || (!!user && item.createdById === String(user.id));
  const btn = "inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent";
  return (
    <div className="flex flex-col gap-4">
      <ItemHeader
        item={item}
        back={{ href: itemHref(subtask), label: `Back to ${subtask.id} ${subtask.title}` }}
        trail={[{ kind: "Backlog", code: backlog?.id ?? subtask.parent, href: backlog ? itemHref(backlog) : undefined }, { kind: "Subtask", code: subtask.id, href: itemHref(subtask) }, { kind: "Ticket", code: item.id }]}
        actions={canManage ? (
          <>
            <button type="button" onClick={() => setDeleting(true)} className={`${btn} text-red-600`}><TrashIcon width={14} height={14} /> Delete</button>
          </>
        ) : null}
      />
      <section className="card p-4 sm:p-5"><TicketBody full={item} canManage={canManage} onChanged={reload} /></section>
      {deleting && (
        <ConfirmDeleteDrawer
          title="Delete Ticket"
          name={item.title}
          onClose={() => setDeleting(false)}
          onConfirm={async () => {
            try {
              await deleteItem(item.id);
              toast.show("Ticket deleted", "delete");
              router.replace(itemHref(subtask));
            } catch (err) {
              toast.show(getErrorMessage(err), "danger");
              return false;
            }
          }}
        />
      )}
    </div>
  );
}
