import type { Route } from "../common/route";
import * as work from "./work.handlers";

/** The Log Work calls: a person's sprint and hours, everyone's hours (admins), leave days, and adding, changing and removing an entry. `/work-entries/leaves` comes before `/work-entries/:id`. */
export const WORK_ROUTES: Route[] = [
  ["GET", "/work-entries/my-sprint", work.mySprint],
  ["GET", "/work-entries/everyone", work.everyone],
  ["GET", "/work-entries/leaves", work.leaves],
  ["POST", "/work-entries/leaves", work.addLeave],
  ["DELETE", "/work-entries/leaves/:id", work.removeLeave],
  ["POST", "/work-entries", work.create],
  ["PATCH", "/work-entries/:id", work.update],
  ["DELETE", "/work-entries/:id", work.remove],
];
