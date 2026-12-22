import type { Route } from "../common/route";
import * as users from "./users.handlers";

/** The Team Members calls. Order matters: `/users/options` and `/users/:id/access` come before `/users/:id`. */
export const USERS_ROUTES: Route[] = [
  ["GET", "/users/options", users.listOptions],
  ["GET", "/users", users.list],
  ["POST", "/users", users.create],
  ["PATCH", "/users/:id/access", users.access],
  ["PATCH", "/users/:id", users.update],
  ["DELETE", "/users/:id", users.remove],
];
