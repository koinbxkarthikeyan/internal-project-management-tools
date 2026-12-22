import type { Status } from "@/types/backlog";

/**
 * Cards and rows are plain whatever their status (the status shows in its icon and badge, not in a coloured background). Only `--flash`, the colour of the flash for an unread
 * notice, follows the status. One place, so a card, a row or a header can be given a status tint again by changing these two tables.
 */
const FLASH: Record<Status, string> = {
  Open: "[--flash:var(--color-slate-500)]",
  "In progress": "[--flash:var(--color-violet-500)]",
  Blocked: "[--flash:var(--color-rose-500)]",
  "On hold": "[--flash:var(--color-amber-500)]",
  "Ready for QA": "[--flash:var(--color-cyan-500)]",
  Testing: "[--flash:var(--color-indigo-500)]",
  Done: "[--flash:var(--color-emerald-500)]",
};

export const STATUS_CARD = Object.fromEntries(Object.entries(FLASH).map(([s, f]) => [s, `${f} border-border bg-background hover:border-muted hover:bg-row-hover`])) as Record<Status, string>;
export const STATUS_ROW = Object.fromEntries(Object.entries(FLASH).map(([s, f]) => [s, `${f} hover:bg-row-hover`])) as Record<Status, string>;
