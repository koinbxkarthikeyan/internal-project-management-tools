import type { BacklogItemData } from "@/types/backlog";

export const ITEMS_HREF = "/all-items";

/** Where an item opens: a Backlog item shows its Subtasks, a Subtask its Tickets, a Ticket its details. */
export const itemHref = (item: Pick<BacklogItemData, "type" | "apiId">) =>
  `${ITEMS_HREF}/${item.type === "Ticket" ? "ticket" : item.type === "Subtask" ? "subtask" : "item"}?id=${item.apiId}`;
