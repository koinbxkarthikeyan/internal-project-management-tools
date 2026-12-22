import type { Route } from "../common/route";
import * as sprints from "./sprints.handlers";

/** The sprint calls: list, plan, change, start, close (with what happens to unfinished tasks) and delete. */
export const SPRINTS_ROUTES: Route[] = [
  ["GET", "/sprints", sprints.list],
  ["POST", "/sprints", sprints.create],
  ["POST", "/sprints/:id/close", sprints.close],
  ["POST", "/sprints/:id/start", sprints.start],
  ["PATCH", "/sprints/:id", sprints.update],
  ["DELETE", "/sprints/:id", sprints.remove],
];
