import type { WorkKind } from "@/types/work";

// Fixed option lists and planning settings for the "What are you working on?" section (not application data).
/** The QA queue: tasks handed to the QA team and tasks assigned to QA people, until QA marks them Done. */
export const READY_FOR_QA_HREF = "/qa-workspace";

export const WORK_KINDS: readonly WorkKind[] = ["Backend", "Frontend", "Mobile", "Testing", "Design"];

/** Focus hours the team plans per working day. */
export const FOCUS_HOURS_PER_DAY = 6;

export const HOUR_PRESETS = [
  { label: "1h", hours: 1 },
  { label: "2h", hours: 2 },
  { label: "Half a day", hours: FOCUS_HOURS_PER_DAY / 2 },
  { label: "A day", hours: FOCUS_HOURS_PER_DAY },
] as const;

export const OVERVIEW_HREF = "/overview";
/** Set at sign-in for a Team Member: the Overview reads it once, and sends someone with no hours logged straight to the Log Work form. */
export const AFTER_LOGIN_KEY = "koinbx.afterLogin";
export const WORK_HREF = "/my-sprint";
export const WORK_LOGGED_HREF = "/my-sprint/logged";
export const WORK_TEAM_HREF = "/my-sprint/team";
/** The Team Daily Timesheet: a separate module where everyone posts each day's work update. */
export const TIMESHEET_HREF = "/timesheet";
/** Automatic time tracking: time spent, by task, person, day and week. */
export const TIME_REPORT_HREF = "/time-report";
export const MY_TASK_HREF = "/my-task";
export const MESSAGES_HREF = "/messages";
/** What the chat section is called (its sidebar link, its page title and its tab title). */
export const MESSAGES_LABEL = "Work Chat";

/**
 * Stands in for a POD when time is logged against Unplanned Tasks (tasks that aren't in any POD).
 * It is never saved as a real POD.
 */
export const UNPLANNED_POD = { id: "__unplanned__", name: "Backlog" } as const;

/** Stands in for a POD when time is logged against tasks that are in the sprint but in no POD. Never saved as a real POD. */
export const SPRINT_TASKS_POD = { id: "__sprint-tasks__", name: "Sprint tasks" } as const;

/** True for the stand-ins above (no real POD behind them). */
export const isPseudoPod = (id: string | undefined) => id === UNPLANNED_POD.id || id === SPRINT_TASKS_POD.id;
