import { requestContext } from "../lib/server/store";
import { recordFailure, waitMinutes } from "../lib/localApi/rateLimit";
import { db, nextId, save, type DbUser } from "../lib/localApi/db";
import { clean, nowISO, requireUser, sessionToken, type Req } from "../lib/localApi/core";
import { fail } from "../lib/localApi/errors";
import { recordAudit } from "../audit/audit";
import { hashPassword, passwordNeedsUpgrade, verifyPassword } from "../lib/localApi/password";
import { checkPassword, emailKey, findByEmail, userOut, who } from "../users/users.handlers";

const LOCK_AFTER = 5;
const LOCK_MINUTES = 5;

export function setupStatus() {
  return { needed: db().users.length === 0 };
}

/** The very first account: a Super Admin, created once, on an empty app. */
export async function setup({ data }: Req) {
  if (db().users.length > 0) fail(409, "The app is already set up. Sign in instead.");
  const name = clean(data.name);
  const email = emailKey(data.email);
  if (!name) fail(400, "Enter a name.");
  if (!email) fail(400, "Enter an email address.");
  const password = checkPassword(data.password);
  const user: DbUser = { id: nextId("user"), name, email, role: "SUPER_ADMIN", accessStatus: "ENABLED", password: await hashPassword(password), createdAt: nowISO(), lastSignInAt: nowISO() };
  db().users.push(user);
  save();
  return { accessToken: sessionToken(user.id), user: userOut(user) };
}

export function signIn({ data }: Req) {
  const email = emailKey(data.email);
  if (!findByEmail(email)) fail(403, "This email is not registered. Ask an admin to add you.");
  return { next: "PASSWORD" };
}

export async function signInWithPassword({ data }: Req) {
  const ip = requestContext.getStore()?.ip ?? "direct";
  const wait = waitMinutes(ip);
  if (wait > 0) fail(429, `Too many wrong sign-in attempts from this computer. Try again in ${wait} minute${wait === 1 ? "" : "s"}.`);
  const user = findByEmail(emailKey(data.email));
  if (!user) fail(403, "This email is not registered. Ask an admin to add you.");
  const u = user as DbUser;
  if (u.lockedUntil && u.lockedUntil > Date.now()) fail(429, `Too many wrong attempts. Try again in ${Math.ceil((u.lockedUntil - Date.now()) / 60_000)} minutes.`);
  if (!(await verifyPassword(String(data.password ?? ""), u.password))) {
    recordFailure(ip);
    u.failedSignIns = (u.failedSignIns ?? 0) + 1;
    if (u.failedSignIns >= LOCK_AFTER) {
      u.failedSignIns = 0;
      u.lockedUntil = Date.now() + LOCK_MINUTES * 60_000;
      save();
      fail(429, `Too many wrong attempts. Try again in ${LOCK_MINUTES} minutes.`);
    }
    save();
    fail(401, "Wrong email or password.");
  }
  u.failedSignIns = 0;
  delete u.lockedUntil;
  // An older, weaker hash is rebuilt now that the right password is in hand.
  if (passwordNeedsUpgrade(u.password)) u.password = await hashPassword(String(data.password));
  u.lastSignInAt = nowISO();
  save();
  return { accessToken: sessionToken(u.id), user: userOut(u) };
}

export const me = () => userOut(requireUser());

export async function changePassword({ data }: Req) {
  const user = requireUser();
  if (!(await verifyPassword(String(data.currentPassword ?? ""), user.password))) fail(400, "The current password is wrong.");
  const next = checkPassword(data.newPassword);
  if (next === data.currentPassword) fail(400, "Choose a password different from the current one.");
  user.password = await hashPassword(next);
  delete user.mustChangePassword;
  recordAudit("user.password_changed", who(user), "Changed their own password");
  save();
  return { ok: true };
}

