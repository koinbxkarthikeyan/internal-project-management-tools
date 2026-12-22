export type TimesheetStatus = "In progress" | "Completed" | "Blocked" | "On hold";

/** One daily work update of the Team Daily Timesheet: what one person worked on, on one day. */
export type TimesheetEntry = {
  id: string;
  userId: string;
  person: string;
  /** YYYY-MM-DD. */
  date: string;
  description: string;
  status: TimesheetStatus;
  /** The tasks worked on that day (their code, as shown everywhere, and their backend id). */
  tasks: { id: number; code: string; title: string }[];
  /** The projects (owners) and sprints of those tasks. */
  projects: { id: string; name: string }[];
  sprints: { id: string; name: string }[];
};

export type TimesheetMember = { id: string; name: string; team?: string };

export type TimesheetInput = {
  date: string;
  description: string;
  status: TimesheetStatus;
  taskIds: number[];
};

export type TimesheetQuery = { from: string; to: string; userId?: string; projectId?: string; sprintId?: string; taskId?: string };

export type TimesheetData = { entries: TimesheetEntry[]; members: TimesheetMember[]; /** An admin: sees everyone's updates. */ canViewTeam: boolean; meId: string };
