import type { Route } from "../common/route";
import * as time from "./timetracking.handlers";

/** Automatic time tracking: the time record of one item, and the time report (daily, weekly, by task, level and person). */
export const TIME_ROUTES: Route[] = [
  ["GET", "/items/:id/time", time.itemTime],
  ["GET", "/time/report", time.report],
  ["POST", "/items/:id/time/pause", time.taskPause],
  ["POST", "/items/:id/time/resume", time.taskResume],
  ["GET", "/time/day", time.dayState],
  ["POST", "/time/day/start", time.dayStart],
  ["POST", "/time/day/stop", time.dayStop],
  ["POST", "/time/day/pause", time.dayPause],
  ["POST", "/time/day/resume", time.dayResume],
  ["GET", "/time/days", time.daysReport],
];
