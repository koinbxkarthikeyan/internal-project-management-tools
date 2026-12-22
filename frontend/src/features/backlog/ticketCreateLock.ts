import { useEffect, useSyncExternalStore } from "react";

// Only one new-Ticket form is open at a time: the panel over the conversation, or the form the Create Ticket button opens.
let holders = 0;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** Call with `true` while this component's new-Ticket form is open: it holds the lock until the form closes (or the component goes away). */
export function useCreateLock(open: boolean) {
  useEffect(() => {
    if (!open) return;
    holders += 1;
    notify();
    return () => { holders -= 1; notify(); };
  }, [open]);
}

/** True while any new-Ticket form is open: the other ways of opening one are then switched off. */
export function useCreateBusy(): boolean {
  return useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => holders > 0, () => false);
}
