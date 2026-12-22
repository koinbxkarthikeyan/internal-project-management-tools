import type { Route } from "../common/route";
import * as timesheets from "./timesheets.handlers";

/** The Team Daily Timesheet calls: read a date range (your own, or the whole team's for admins), and add, change and remove your own updates. */
export const TIMESHEET_ROUTES: Route[] = [
  ["GET", "/timesheets", timesheets.list],
  ["POST", "/timesheets", timesheets.create],
  ["PATCH", "/timesheets/:id", timesheets.update],
  ["DELETE", "/timesheets/:id", timesheets.remove],
];
