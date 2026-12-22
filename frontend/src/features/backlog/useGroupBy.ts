"use client";

import { useCallback, useState } from "react";
import { GROUP_OPTIONS, type TicketGroupBy } from "./ticketFilters";

/** How a page groups its tasks by team ("" = not grouped), kept for the visit (this browser tab) under `key`, so it is still chosen when the person comes back to the page. */
export function useGroupBy(key: string): [TicketGroupBy, (by: TicketGroupBy) => void] {
  const storeKey = `koinbx.group.${key}`;
  const [by, setBy] = useState<TicketGroupBy>(() => {
    try {
      const v = sessionStorage.getItem(storeKey);
      return GROUP_OPTIONS.some((o) => o.value === v) ? (v as TicketGroupBy) : "";
    } catch {
      return "";
    }
  });
  const change = useCallback(
    (next: TicketGroupBy) => {
      setBy(next);
      try {
        sessionStorage.setItem(storeKey, next);
      } catch {
        /* not kept */
      }
    },
    [storeKey],
  );
  return [by, change];
}
