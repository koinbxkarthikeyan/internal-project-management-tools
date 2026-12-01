"use client";

import { useSyncExternalStore } from "react";

/** True when the window is at least `px` wide (follows resizing). On the server and before the first paint it is true, so a wide screen never flashes the narrow layout. */
export function useMinWidth(px: number): boolean {
  return useSyncExternalStore(
    (notify) => {
      const mq = window.matchMedia(`(min-width: ${px}px)`);
      mq.addEventListener("change", notify);
      return () => mq.removeEventListener("change", notify);
    },
    () => window.matchMedia(`(min-width: ${px}px)`).matches,
    () => true,
  );
}
