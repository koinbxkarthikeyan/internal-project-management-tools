import { apiClient } from "@/lib/apiClient";

export type TimeSession = { id: number; userId: number; userName: string; startedAt: string; endedAt: string | null; endStatus: string | null; endReason?: "STATUS" | "MANUAL" | null; durationMs: number };
export type TimeHistory = {
  itemId: number;
  status?: string;
  state: "running" | "paused" | "done" | "idle";
  totalMs: number;
  /** Working time on it today (each day starts again; the total keeps every earlier day). */
  todayMs?: number;
  running: number;
  now: string;
  firstStartedAt?: string;
  users: { userId: number; name: string; totalMs: number; running: boolean; sessions: number }[];
  /** Working time on each day (newest first), with who worked how long. */
  days: { day: string; totalMs: number; people: { userId: number; name: string; ms: number }[] }[];
  sessions: TimeSession[];
  /** What you can do to your own timer on this task now. */
  me?: { canPause: boolean; canResume: boolean };
};
export type TimeReport = {
  from: string;
  to: string;
  /** Working time: a person's overlapping items count once. */
  totalMs: number;
  /** Task time: every item's own time added up (can be more than working time). */
  taskMs: number;
  levels: { BACKLOG: number; SUBTASK: number; TICKET: number };
  items: { itemId: number; code: string; title: string; level: "BACKLOG" | "SUBTASK" | "TICKET"; parentCode?: string; totalMs: number }[];
  users: { userId: number; name: string; totalMs: number }[];
  days: { date: string; totalMs: number }[];
  weeks: { weekStart: string; totalMs: number }[];
};

/** The time record of one task, Subtask or Ticket (by its numeric id). */
export const getTimeHistory = async (itemId: number): Promise<TimeHistory> => (await apiClient.get<TimeHistory>(`/items/${itemId}/time`)).data;
/** Time spent in a date range (your own, or for an admin everyone's or one person's). */
export const getTimeReport = async (q: { from?: string; to?: string; userId?: number }): Promise<TimeReport> =>
  (await apiClient.get<TimeReport>("/time/report", { params: { ...(q.from ? { from: q.from } : {}), ...(q.to ? { to: q.to } : {}), ...(q.userId ? { userId: q.userId } : {}) } })).data;

export type DaySummary = {
  now: string;
  day: string;
  /** Is this person on the schedule today (a weekday, no full day of leave)? */
  scheduled: boolean;
  /** A weekend: nothing is automatic; the person starts and stops working time themselves. */
  manual: boolean;
  office: { start: string; end: string; breakStart: string; breakMinutes: number };
  targetMs: number;
  breakAllowanceMs: number;
  status: "WORKING" | "BREAK" | "PAUSED" | "OFF";
  /** Actual work counted today so far, at most the target. */
  workMs: number;
  breakMs: number;
  /** Extra pauses taken in working time. */
  pausedMs: number;
  remainingMs: number;
  percent: number;
  completed: boolean;
  firstOnAt: string | null;
  lastOffAt: string | null;
  sessions: number;
  /** How long from `now` the clock keeps ticking (while working, until the break, 7 PM or the target). */
  liveMs: number;
  history: { kind: "WORK" | "PAUSED" | "BREAK"; startedAt: string; endedAt: string | null; durationMs: number }[];
};
export type DaysReport = {
  from: string;
  to: string;
  targetMs: number;
  totalMs: number;
  rows: { userId: number; name: string; date: string; workMs: number; breakMs: number; pausedMs: number; firstOnAt: string | null; lastOffAt: string | null; sessions: number; percent: number; running: boolean }[];
};

export const getDay = async (): Promise<DaySummary> => (await apiClient.get<DaySummary>("/time/day")).data;
/** An extra pause in your working time, and ending it. The start, break and 7 PM stop are automatic. */
export const pauseOrResumeDay = async (mode: "pause" | "resume" | "start" | "stop"): Promise<DaySummary> => (await apiClient.post<DaySummary>(`/time/day/${mode}`, {})).data;
export const getDaysReport = async (q: { from?: string; to?: string; userId?: number }): Promise<DaysReport> =>
  (await apiClient.get<DaysReport>("/time/days", { params: { ...(q.from ? { from: q.from } : {}), ...(q.to ? { to: q.to } : {}), ...(q.userId ? { userId: q.userId } : {}) } })).data;
export const pauseTimer = async (itemId: number): Promise<TimeHistory> => (await apiClient.post<TimeHistory>(`/items/${itemId}/time/pause`, {})).data;
export const resumeTimer = async (itemId: number): Promise<TimeHistory> => (await apiClient.post<TimeHistory>(`/items/${itemId}/time/resume`, {})).data;
