import { useEffect, useSyncExternalStore } from "react";

// A Ticket card dropped on Ready for QA or Done waits for its comment. When the page has a conversation (the Subtask page), that
// conversation's message box asks for it; elsewhere the caller falls back to its own form.
export type ChatMove = { label: string; submitLabel: string; run: (note: string) => Promise<boolean> };

let hosts = 0;
let current: ChatMove | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** Call from a page whose conversation can take the comment; it stops taking it when the page goes away. */
export function useChatMoveHost() {
  useEffect(() => {
    hosts += 1;
    return () => { hosts -= 1; if (hosts === 0) current = null; notify(); };
  }, []);
}

/** Asks the page's conversation for the comment. False when no page has one (the caller then asks another way). */
export function requestChatMove(move: ChatMove): boolean {
  if (hosts === 0) return false;
  current = move;
  notify();
  return true;
}

export function clearChatMove() {
  current = null;
  notify();
}

export function useChatMove(): ChatMove | null {
  return useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), () => current, () => null);
}
