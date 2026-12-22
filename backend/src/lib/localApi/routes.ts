import { discard, save } from "./db";
import { reconcileTimers } from "../../timetracking/timeTracking";
import { LocalApiError } from "./errors";
import type { Rec } from "./core";
import type { Method, Route } from "../../common/route";
import { AUDIT_ROUTES } from "../../audit/audit.routes";
import { AUTH_ROUTES } from "../../auth/auth.routes";
import { BACKUP_ROUTES } from "../../backup/backup.routes";
import { BULK_ROUTES } from "../../bulk/bulk.routes";
import { DIRECTORY_ROUTES } from "../../directory/directory.routes";
import { ITEMS_ROUTES } from "../../items/items.routes";
import { MESSAGES_ROUTES } from "../../messages/messages.routes";
import { NOTIFICATIONS_ROUTES } from "../../notifications/notifications.routes";
import { SEARCH_ROUTES } from "../../search/search.routes";
import { SPRINTS_ROUTES } from "../../sprints/sprints.routes";
import { USERS_ROUTES } from "../../users/users.routes";
import { TIME_ROUTES } from "../../timetracking/timetracking.routes";
import { TIMESHEET_ROUTES } from "../../timesheets/timesheets.routes";
import { WORK_ROUTES } from "../../work/work.routes";

export type { Method };

/**
 * Every request the screens make is answered here, on the server, from the shared data (the page reaches it through /api/rpc, see lib/remote.ts). The routes keep the
 * shape the services were written for (paths, bodies, answers), so the screens, forms and validation are the ones they always were.
 */
const ROUTES: Route[] = [
  ...AUTH_ROUTES,
  ...USERS_ROUTES,
  ...SPRINTS_ROUTES,
  ...DIRECTORY_ROUTES,
  ...ITEMS_ROUTES,
  ...WORK_ROUTES,
  ...TIMESHEET_ROUTES,
  ...TIME_ROUTES,
  ...NOTIFICATIONS_ROUTES,
  ...SEARCH_ROUTES,
  ...MESSAGES_ROUTES,
  ...BULK_ROUTES,
  ...AUDIT_ROUTES,
  ...BACKUP_ROUTES,
];

const compiled = ROUTES.map(([method, path, handler]) => ({
  method,
  names: [...path.matchAll(/:(\w+)/g)].map((m) => m[1]),
  pattern: new RegExp(`^${path.replace(/:\w+/g, "([^/]+)")}$`),
  handler,
}));

/** A copy of a value that no longer shares anything with the stored data, so a screen can never change the database by editing an answer. */
const detach = <T,>(v: T): T => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as T));

export async function dispatch<T = unknown>(method: Method, url: string, options: { params?: Rec; data?: unknown } = {}): Promise<T> {
  const path = url.split("?")[0];
  for (const route of compiled) {
    if (route.method !== method) continue;
    const match = route.pattern.exec(path);
    if (!match) continue;
    const params: Rec = Object.fromEntries(route.names.map((name, i) => [name, decodeURIComponent(match[i + 1])]));
    const body = options.data && typeof options.data === "object" ? (detach(options.data) as Rec) : {};
    try {
      if (reconcileTimers()) save(); // an item already In progress is tracked from the moment it is looked at
      return detach((await route.handler({ params, data: body, query: options.params ?? {} })) ?? null) as T;
    } catch (err) {
      discard(); // a refused request must not leave a half-applied change in memory
      throw err;
    }
  }
  throw new LocalApiError(404, `There is no such page of data (${method} ${path}).`);
}
