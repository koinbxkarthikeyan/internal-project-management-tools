import type { Route } from "../common/route";
import * as notifications from "./notifications.handlers";

/** A person's notifications: the list, the unread count and read marks. */
export const NOTIFICATIONS_ROUTES: Route[] = [
  ["GET", "/notifications/unread-count", notifications.unreadCount],
  ["GET", "/notifications", notifications.list],
  ["POST", "/notifications/read-all", notifications.markAllRead],
  ["PATCH", "/notifications/:id/read", notifications.markRead],
];
