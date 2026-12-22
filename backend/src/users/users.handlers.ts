import { DEFAULT_INITIAL_PASSWORD } from "../constants/auth";
import { db, nextId, save, type DbUser } from "../lib/localApi/db";
import { clean, currentUser, nowISO, requireAdmin, requireUser, str, type Req, type Rec } from "../lib/localApi/core";
import { fail } from "../lib/localApi/errors";
import { recordAudit } from "../audit/audit";
import { hashPassword } from "../lib/localApi/password";

const ROLES = ["ADMIN", "USER"] as const;
const ROLE_WORDS: Record<DbUser["role"], string> = { SUPER_ADMIN: "Super Admin", ADMIN: "Admin", USER: "User" };
/** A person in words, for the audit log: name and email (never the password). */
export const who = (u: DbUser) => `${u.name} (${u.email})`;

/** A user as the screens read it: never the password record. */
export const userOut = (u: DbUser): Rec => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  team: u.team ?? null,
  accessStatus: u.accessStatus,
  ...(u.mustChangePassword ? { mustChangePassword: true } : {}),
  lastSignInAt: u.lastSignInAt ?? null,
  createdAt: u.createdAt,
});

export const emailKey = (v: unknown) => String(v ?? "").trim().toLowerCase();
export const findByEmail = (email: string) => db().users.find((u) => u.email === email);
const MIN_PASSWORD = 8;

export function checkPassword(password: unknown): string {
  const p = typeof password === "string" ? password : "";
  if (p.length < MIN_PASSWORD) fail(400, `The password must be at least ${MIN_PASSWORD} characters.`);
  return p;
}

// ---------- users ----------

export const listOptions = () => (requireUser(), db().users.map(userOut));

export function list() {
  requireAdmin();
  return db().users.map(userOut);
}

function checkRole(role: unknown): DbUser["role"] {
  const r = String(role ?? "USER").toUpperCase();
  if (!(ROLES as readonly string[]).includes(r)) fail(400, "Choose Admin or User. A Super Admin can't be assigned.");
  return r as DbUser["role"];
}

export async function create({ data }: Req) {
  requireAdmin();
  const name = clean(data.name);
  const email = emailKey(data.email);
  if (!name) fail(400, "Enter a name.");
  if (!email) fail(400, "Enter an email address.");
  if (findByEmail(email)) fail(409, "A user with this email already exists.");
  const password = checkPassword(data.password);
  const user: DbUser = {
    id: nextId("user"),
    name,
    email,
    role: checkRole(data.role),
    team: str(data.team) ? clean(data.team) : null,
    accessStatus: String(data.accessStatus ?? "ENABLED").toUpperCase() === "DISABLED" ? "DISABLED" : "ENABLED",
    // The shared starting password has to be replaced by the person on their first sign-in.
    ...(password === DEFAULT_INITIAL_PASSWORD ? { mustChangePassword: true } : {}),
    password: await hashPassword(password),
    createdAt: nowISO(),
  };
  db().users.push(user);
  save();
  return userOut(user);
}

function target(id: unknown): DbUser {
  const user = db().users.find((u) => u.id === Number(id));
  if (!user) fail(404, "That user doesn't exist.");
  return user as DbUser;
}

export async function update({ params, data }: Req) {
  const actor = requireAdmin();
  const user = target(params.id);
  const was = { role: user.role, access: user.accessStatus, email: user.email, team: user.team ?? null };
  if (user.role === "SUPER_ADMIN" && actor.role !== "SUPER_ADMIN") fail(403, "Only the Super Admin can change the Super Admin.");
  if (data.name !== undefined) {
    const name = clean(data.name);
    if (!name) fail(400, "Enter a name.");
    user.name = name;
  }
  if (data.email !== undefined) {
    const email = emailKey(data.email);
    if (!email) fail(400, "Enter an email address.");
    if (db().users.some((u) => u.id !== user.id && u.email === email)) fail(409, "A user with this email already exists.");
    user.email = email;
  }
  if (data.role !== undefined && user.role !== "SUPER_ADMIN") user.role = checkRole(data.role);
  if (data.accessStatus !== undefined) setAccess(actor, user, String(data.accessStatus));
  if (data.team !== undefined) user.team = data.team ? clean(data.team) : null;
  if (data.password) {
    const password = checkPassword(data.password);
    user.password = await hashPassword(password);
    if (password === DEFAULT_INITIAL_PASSWORD) user.mustChangePassword = true;
    else delete user.mustChangePassword;
    recordAudit("user.password_reset", who(user), "A new password was set"); // the password itself is never logged
  }
  if (user.role !== was.role) recordAudit("user.role_changed", who(user), `${ROLE_WORDS[was.role]} → ${ROLE_WORDS[user.role]}`);
  if (user.accessStatus !== was.access) recordAudit("user.access_changed", who(user), `${was.access === "ENABLED" ? "Enabled" : "Disabled"} → ${user.accessStatus === "ENABLED" ? "Enabled" : "Disabled"}`);
  if (user.email !== was.email) recordAudit("user.email_changed", who(user), `${was.email} → ${user.email}`);
  if ((user.team ?? null) !== was.team) recordAudit("user.team_changed", who(user), `${was.team ?? "No team"} → ${user.team ?? "No team"}`);
  save();
  return userOut(user);
}

function setAccess(actor: DbUser, user: DbUser, status: string) {
  const next = status.toUpperCase() === "DISABLED" ? "DISABLED" : "ENABLED";
  if (next === "DISABLED" && user.role === "SUPER_ADMIN") fail(403, "The Super Admin's access can't be disabled.");
  if (next === "DISABLED" && user.id === actor.id) fail(403, "You can't disable your own access.");
  user.accessStatus = next;
}

export function access({ params, data }: Req) {
  const actor = requireAdmin();
  const user = target(params.id);
  const before = user.accessStatus;
  setAccess(actor, user, String(data.accessStatus ?? ""));
  if (user.accessStatus !== before) recordAudit("user.access_changed", who(user), `${before === "ENABLED" ? "Enabled" : "Disabled"} → ${user.accessStatus === "ENABLED" ? "Enabled" : "Disabled"}`);
  save();
  return userOut(user);
}

export function remove({ params }: Req) {
  const actor = requireAdmin();
  const user = target(params.id);
  if (user.role === "SUPER_ADMIN") fail(403, "The Super Admin can't be deleted.");
  if (user.id === actor.id) fail(403, "You can't delete your own account.");
  const d = db();
  recordAudit("user.deleted", who(user), `Role: ${ROLE_WORDS[user.role]}`);
  d.users = d.users.filter((u) => u.id !== user.id);
  for (const item of d.items) {
    if (item.leadId === user.id) item.leadId = null;
    item.assigneeIds = item.assigneeIds.filter((id) => id !== user.id);
  }
  d.entries = d.entries.filter((e) => e.userId !== user.id);
  d.timesheets = d.timesheets.filter((t) => t.userId !== user.id);
  d.timeSessions = d.timeSessions.filter((t) => t.userId !== user.id);
  d.dayPauses = d.dayPauses.filter((t) => t.userId !== user.id);
  d.dayWorks = d.dayWorks.filter((t) => t.userId !== user.id);
  d.comments = d.comments.filter((c) => c.userId !== user.id);
  d.notifications = d.notifications.filter((n) => n.recipientId !== user.id);
  save();
  return null;
}

export const signedInUser = currentUser;
