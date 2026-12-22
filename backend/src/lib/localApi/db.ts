import { bumpRev, dailyCopy, setCommitter, state } from "../server/store";
import { emptySnapshot, META_KEYS, rowText, TABLES, writeChanges, type Snapshot } from "../server/postgres";
import { alignSprints, migrateTicketsToSubtasks, needsSubtaskMigration } from "./hierarchy";
import type { PasswordRecord } from "./password";

/**
 * The shared data of the app. It is kept in PostgreSQL (see lib/server/postgres.ts) and held in memory while the server runs; each request writes back what it changed,
 * so every computer and browser sees the same data. It starts empty: nothing is created unless someone enters or imports it.
 * Records use the shapes the services already read (numeric ids, UPPER_CASE enums, `startDate`, ...).
 */
export type DbUser = {
  id: number;
  name: string;
  email: string;
  role: "SUPER_ADMIN" | "ADMIN" | "USER";
  team?: string | null;
  accessStatus: "ENABLED" | "DISABLED";
  mustChangePassword?: boolean;
  password: PasswordRecord;
  lastSignInAt?: string;
  createdAt: string;
  failedSignIns?: number;
  lockedUntil?: number;
};
export type DbOwner = { id: number; name: string; role?: string; team?: string };
export type DbPod = { id: number; name: string; hidden?: boolean };
export type DbSprint = { id: number; name: string; startDate: string; endDate: string; goal?: string; status: "ACTIVE" | "PAUSED" | "CLOSED"; closedAt?: string; createdAt: string; /** Company holidays: 0 hours for everyone. */ commonLeaves?: { date: string; description: string }[] };
/** A reopen, kept whole in the history: who (id and name at that time), when, from which status to which, and the reason if one was given. */
export type DbReopen = { kind: "Task" | "Subtask" | "Ticket"; byId: number; byName: string; at: string; from: string; to: string; comment?: string };
export type DbActivity = { id: number; text: string; createdAt: string; userId?: number; reopen?: DbReopen };
/**
 * One stretch of work on an item by one person, kept by the server: it opens when the item goes In progress and closes when the item leaves In progress (paused, handed to QA, Blocked,
 * On hold or Done). Elapsed time is always worked out from these two server timestamps, never from a timer in a page. An open session has no `endedAt`.
 */
export type DbTimeSession = {
  id: number;
  itemId: number;
  userId: number;
  startedAt: string;
  endedAt?: string | null;
  /** The status the item moved to when the session closed. */
  endStatus?: string;
  /** Why it closed: the status moved on, or the person paused it by hand. */
  endReason?: "STATUS" | "MANUAL";
};
/** A pause a person took in their scheduled working time (the schedule itself is fixed: see timetracking/schedule.ts). Open until they resume, or the working day ends. Never deleted. */
/** Weekends have no automatic schedule: a person who works then starts and stops working time themselves. Open until they stop, or midnight. Never deleted. */
export type DbDayWork = { id: number; userId: number; startedAt: string; endedAt?: string | null };
export type DbDayPause = { id: number; userId: number; startedAt: string; endedAt?: string | null };
export type DbItem = {
  id: number;
  title: string;
  description?: string;
  notes?: string;
  priority: string;
  type: string;
  /** A Subtask's kind of work (Feature, Enhancement, Task, Bug or Tech Debt), like a ClickUp task type. */
  workType?: string;
  status: string;
  ownerId?: number | null;
  sprintId?: number | null;
  podId?: number | null;
  leadId?: number | null;
  assigneeIds: number[];
  expectedDeadline?: string | null;
  leadDeadline?: string | null;
  /** The day the task last entered Ready for QA, recorded by the app (never typed in). Kept when the task moves on or back. */
  readyForQaDate?: string | null;
  /** A Ticket's own planning: when work starts, the hours expected (its due date is `expectedDeadline`), its labels and who reported it (the creator unless another person is chosen). */
  startDate?: string | null;
  estimatedHours?: number | null;
  labels?: string[];
  reporterId?: number | null;
  completedAt?: string | null;
  /** The day a completed task was last reopened by changing its status. The completion date is kept. */
  reopenedAt?: string | null;
  /** The status the task had just before it was completed: what a Reopen goes back to. */
  completedFrom?: string | null;
  hidden?: boolean;
  /** A priority an admin gave to one of the people assigned to this task (user id -> priority); the task's real `priority` is not touched. Missing = none. */
  userPriority?: Record<string, string>;
  parentId?: number | null;
  /** The code shown to people. Subtasks are SUB-001, SUB-002, ...; every other task is BLG-<id>. */
  code?: string;
  carriedFromId?: number | null;
  historySprintIds: (number | null)[];
  createdAt: string;
  updatedAt: string;
  createdById?: number;
  /** The creator's team as it was when they created this (kept as it was; their profile may change later). */
  createdByTeam?: string | null;
  updatedById?: number;
  activity: DbActivity[];
};
/** One person's own leave day in a sprint (`hours` absent = the whole day). */
export type DbLeave = { id: number; sprintId: number; userId: number; date: string; hours?: number };
/**
 * One line of the audit log: who (the signed-in person at the time, by id and by the name they had), what (`action`, a short code such as "user.role_changed"), to what (`target`, in
 * words) and when. `detail` says how it changed ("User → Admin"). It never holds a password, a hash or a token.
 */
export type DbAudit = { id: number; at: string; actorId: number | null; actorName: string; action: string; target: string; detail?: string };
export type DbEntry = { id: number; sprintId: number; userId: number; itemIds: number[]; note?: string; kind: string; fromDate: string; toDate: string; hours: number; createdAt: string };
/**
 * One daily work update (Team Daily Timesheet): what a person worked on, on one day. One per person per day; `itemIds` are the tasks worked on (any number), and the projects and sprints follow them.
 */
export type DbTimesheet = { id: number; userId: number; date: string; description: string; status: "IN_PROGRESS" | "COMPLETED" | "BLOCKED" | "ON_HOLD"; itemIds: number[]; createdAt: string; updatedAt: string };
/** An image attached to a Subtask: its details only. The file itself is in the image store (blobStore.ts) under the same id. */
export type DbAttachment = { id: number; itemId: number; taskId: number; name: string; type: string; size: number; originalSize?: number; createdAt: string; userId: number; /** Set when the image belongs to a comment (shown in it), not to the Subtask's own attachments. */ commentId?: number };
/** `team` is the author's team when they wrote it; `updatedAt` is set when the author edited it. */
export type DbComment = { id: number; itemId: number; userId: number; text: string; createdAt: string; team?: string | null; updatedAt?: string; /** The people @mentioned in it (by user id). */ mentionIds?: number[]; /** Set on the note "created Subtask …" that a new Subtask leaves on its task: the Subtask it points to. */ ticketId?: number; /** What kind of message: text (the default), image, video, audio (a voice message), code or file. */ kind?: "text" | "image" | "video" | "audio" | "code" | "file"; /** The language of a code message. */ lang?: string; /** The message this one replies to. */ replyTo?: number; /** Reactions: emoji → the people who gave it. */ reactions?: Record<string, number[]>; /** Set when the author changed the words. */ editedAt?: string; /** Deleted: the message stays in the conversation as "This message was deleted" and its words and images are gone. */ deleted?: boolean };
/**
 * A chat message. A direct message to one person (`toId`). A POD's chat has no messages of its own: it is the task's comments.
 */
export type DbMessage = { id: number; fromId: number; text: string; createdAt: string; toId: number; /** What kind of message: text (the default), image, video, audio (a voice message), code or file. */ kind?: "text" | "image" | "video" | "audio" | "code" | "file"; /** The language of a code message. */ lang?: string; /** The message this one replies to. */ replyTo?: number; /** Reactions: emoji → the people who gave it. */ reactions?: Record<string, number[]>; /** Set when the author changed the words. */ editedAt?: string; /** Deleted for everyone: the message stays in the chat as "This message was deleted" and its words are gone. */ deleted?: boolean };
/** A file sent in a chat message (its bytes are in the file store under the same id; only the details are here). `ref` says where it belongs once the message exists. */
export type DbChatFile = { id: number; userId: number; name: string; type: string; size: number; kind: "image" | "video" | "audio" | "file"; /** Seconds, for a voice message or a video, as the sender's browser measured it. */ duration?: number; createdAt: string; /** A direct chat: the two people. */ members?: number[]; /** A group chat: the task whose chat it is. */ itemId?: number; /** The message it was sent with ("dm": a direct message, "comment": a group message), once sent. */ ref?: { type: "dm" | "comment"; id: number } };
export type DbNotification = {
  id: number;
  eventId: string;
  recipientId: number;
  type: string;
  taskId: number;
  taskCode: string;
  taskTitle: string;
  actor: { id: number; name: string };
  occurredAt: string;
  changes?: { field: string; from?: string; to?: string }[];
  message?: string;
  /** For a comment notice: the comment, so the notice opens at it. */
  commentId?: number;
  readAt?: string;
};

export type Db = {
  version: 1;
  seq: Record<"user" | "owner" | "pod" | "sprint" | "item" | "entry" | "comment" | "notification" | "activity" | "ticket" | "subtask" | "attachment" | "leave" | "audit" | "message" | "timesheet" | "timeSession" | "dayPause" | "dayWork", number>;
  users: DbUser[];
  owners: DbOwner[];
  pods: DbPod[];
  sprints: DbSprint[];
  items: DbItem[];
  entries: DbEntry[];
  leaves: DbLeave[];
  /** The Team Daily Timesheet updates, oldest first. */
  timesheets: DbTimesheet[];
  /** Automatic time tracking: the working sessions on every task, Subtask and Ticket, oldest first. */
  timeSessions: DbTimeSession[];
  /** Pauses people took in their working time. */
  dayPauses: DbDayPause[];
  /** Working time people started by hand on weekends. */
  dayWorks: DbDayWork[];
  /** Automatic daily time tracking: when it began. Nothing before that moment is ever counted (no past hours are made up). */
  tracking: { startedAt: string | null };
  /** The audit log, oldest first (see lib/localApi/audit.ts). */
  audit: DbAudit[];
  comments: DbComment[];
  notifications: DbNotification[];
  attachments: DbAttachment[];
  messages: DbMessage[];
  /** The newest message each person has read, by person id then by conversation ("task:<task id>" or "dm:<other id>"). */
  chatReads: Record<string, Record<string, number>>;
  /** The messages each person deleted for themselves only, by person id then by conversation. */
  chatHidden: Record<string, Record<string, number[]>>;
  chatFiles: DbChatFile[];
};

const empty = (): Db => ({
  version: 1,
  seq: { user: 0, owner: 0, pod: 0, sprint: 0, item: 0, entry: 0, comment: 0, notification: 0, activity: 0, ticket: 0, subtask: 0, attachment: 0, leave: 0, audit: 0, message: 0, timesheet: 0, timeSession: 0, dayPause: 0, dayWork: 0 },
  users: [],
  owners: [],
  pods: [],
  sprints: [],
  items: [],
  entries: [],
  leaves: [],
  timesheets: [],
  timeSessions: [],
  dayPauses: [],
  dayWorks: [],
  tracking: { startedAt: null },
  audit: [],
  comments: [],
  notifications: [],
  attachments: [],
  messages: [],
  chatReads: {},
  chatHidden: {},
  chatFiles: [],
});

/** What `empty()` gives, filled in under whatever a stored database lacks (a database made before a list existed has none of it; no list is ever missing). */
export const complete = (stored: Partial<Db>): Db => {
  const old = needsSubtaskMigration(stored);
  const d: Db = { ...empty(), ...stored, seq: { ...empty().seq, ...stored.seq } };
  if (old) migrateTicketsToSubtasks(d);
  alignSprints(d);
  // Updates saved before an update could have several tasks held one task (`itemId`).
  for (const t of d.timesheets as (DbTimesheet & { itemId?: number | null })[]) t.itemIds ??= t.itemId == null ? [] : [t.itemId];
  return d;
};

/** The records as text, per table, plus the version and counters: the form PostgreSQL holds and changes are found in (see lib/server/postgres.ts). */
export function toSnapshot(d: Db): Snapshot {
  const snap = emptySnapshot();
  for (const t of TABLES) for (const row of d[t.key] as { id: number }[]) snap.tables[t.key].set(row.id, rowText(row));
  for (const key of META_KEYS) snap.meta[key] = rowText(d[key]);
  return snap;
}

/** The database from what PostgreSQL holds. Nothing stored is an empty database. */
export function fromSnapshot(snap: Snapshot): Db {
  if (snap.meta.version === undefined) return empty();
  const stored: Record<string, unknown> = {};
  for (const t of TABLES) stored[t.key] = [...snap.tables[t.key].values()].map((text) => JSON.parse(text));
  for (const key of META_KEYS) if (snap.meta[key] !== undefined) stored[key] = JSON.parse(snap.meta[key]);
  if (stored.version !== 1) throw new Error("The stored data was made by a different version of the app and was left untouched.");
  return complete(stored as Partial<Db>);
}

/** The database in memory. Callers change it in place and then call `save()`; the end of the request writes it to PostgreSQL (`commit`). */
export function db(): Db {
  const s = state();
  if (s.cache) return s.cache as Db;
  // First use, or after a refused request: rebuilt from what PostgreSQL holds (never from half-applied changes).
  const loaded = fromSnapshot(s.committed ?? emptySnapshot());
  s.cache = loaded;
  return loaded;
}

/** Marks the data as changed and tells the other computers something changed. The write to PostgreSQL happens when the request ends (see `commit`). */
export function save(): void {
  state().dirty = true;
  bumpRev();
}

/** Writes what changed to PostgreSQL, in one transaction, and keeps the daily JSON copy. Called by `runExclusive` after every request. */
export async function commit(): Promise<void> {
  const s = state();
  if (!s.dirty || !s.cache) return;
  const next = toSnapshot(s.cache as Db);
  if (s.sql) await writeChanges(s.sql, s.committed ?? emptySnapshot(), next);
  s.committed = next;
  s.dirty = false;
  dailyCopy(() => JSON.stringify(s.cache));
}
setCommitter(commit);

/** For tests, which have no PostgreSQL: takes the data as it now is as the saved state, so a refused request rolls back to it. */
export function markSaved(): void {
  const s = state();
  s.committed = toSnapshot(db());
  s.dirty = false;
}

/** Replaces the whole database (restoring a backup, or importing the data of a browser). The caller has already checked its shape. */
export function replaceDb(next: Db): void {
  // A file made before the audit log existed has none; the log is never missing.
  const old = needsSubtaskMigration(next);
  next.audit ??= [];
  next.timesheets ??= [];
  next.timeSessions ??= [];
  next.dayPauses ??= [];
  next.dayWorks ??= [];
  next.tracking ??= { startedAt: null };
  for (const t of next.timesheets as (DbTimesheet & { itemId?: number | null })[]) t.itemIds ??= t.itemId == null ? [] : [t.itemId];
  next.messages ??= [];
  next.chatReads ??= {};
  next.chatHidden ??= {};
  next.chatFiles ??= [];
  next.seq = { ...empty().seq, ...next.seq };
  if (old) migrateTicketsToSubtasks(next);
  alignSprints(next);
  state().cache = next;
  save();
}

/** Throws away changes made in memory that were not saved, so a refused request leaves no half-applied change behind (the next read starts from the file). */
export function discard(): void {
  state().cache = null;
  state().dirty = false;
}

export const nextId = (kind: keyof Db["seq"]): number => ++db().seq[kind];
