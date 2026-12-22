"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getErrorMessage } from "@/lib/apiClient";
import { getItem, getItemByApiId } from "@/services/backlogService";
import type { BacklogItemData } from "@/types/backlog";
import { itemHref } from "./hierarchyHref";

export type Level = "item" | "subtask" | "ticket";
const TYPE_OF: Record<Level, (t: BacklogItemData) => boolean> = {
  item: (t) => t.type !== "Subtask" && t.type !== "Ticket",
  subtask: (t) => t.type === "Subtask",
  ticket: (t) => t.type === "Ticket",
};

/** The item whose id is in the address (?id=) and the chain of items above it, nearest first (a Ticket: its Subtask, then its Backlog item). An id of another level is sent to that level's page. */
export function useHierarchyItem(level: Level) {
  const router = useRouter();
  const id = Number(useSearchParams().get("id"));
  const invalid = !Number.isInteger(id) || id <= 0;
  const [state, setState] = useState<{ item: BacklogItemData; above: BacklogItemData[] } | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    if (invalid) return;
    (async () => {
      const item = await getItemByApiId(id);
      if (!TYPE_OF[level](item)) return router.replace(itemHref(item));
      const above: BacklogItemData[] = [];
      for (let p = item.parent; p && above.length < 2; ) {
        const up = await getItem(p);
        above.push(up);
        p = up.parent;
      }
      setState({ item, above });
      setError("");
    })().catch((err) => setError(getErrorMessage(err)));
  }, [id, invalid, level, router]);
  useEffect(load, [load]);

  return { ...(state ?? {}), error: invalid ? "That item isn't available." : error, reload: load, loading: !state && !invalid && !error };
}
