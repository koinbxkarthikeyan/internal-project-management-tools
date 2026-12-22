import type { Route } from "../common/route";
import * as attachments from "./attachments.handlers";
import * as comments from "./comments.handlers";
import * as items from "./items.handlers";

/**
 * The task and Subtask calls, with the comments and attachments that belong to them. Order matters: `/items/mine`, `/items/qa` come before `/items/:id`, and the
 * longer `/items/:id/...` paths before `/items/:id`.
 */
export const ITEMS_ROUTES: Route[] = [
  ["GET", "/items/mine", items.mine],
  ["GET", "/items/qa", items.qaQueue],
  ["GET", "/items/qa-subtasks", items.readyForQaSubtasks],
  ["GET", "/items", items.list],
  ["POST", "/items", items.create],
  ["GET", "/items/:id/comments", comments.list],
  ["POST", "/items/:id/comments", comments.create],
  ["GET", "/items/:id/attachments", attachments.list],
  ["POST", "/items/:id/attachments", attachments.add],
  ["DELETE", "/attachments/:id", attachments.remove],
  ["GET", "/items/:id/tickets", items.tickets],
  ["POST", "/items/:id/tickets", items.createTicket],
  ["PATCH", "/items/:id/ticket", items.editTicket],
  ["PATCH", "/items/:id/visibility", items.setVisibility],
  ["PATCH", "/items/:id/user-priority", items.setUserPriority],
  ["PATCH", "/items/:id/lead", items.leadUpdate],
  ["PATCH", "/items/:id/status", items.changeStatus],
  ["POST", "/items/:id/reopen", items.reopen],
  ["GET", "/items/:id", items.get],
  ["PATCH", "/items/:id", items.update],
  ["POST", "/items/hidden/remove", items.removeSelectedHidden],
  ["DELETE", "/items/:id", items.remove],
  ["PATCH", "/comments/:id", comments.edit],
  ["DELETE", "/comments/:id", comments.remove],
];
