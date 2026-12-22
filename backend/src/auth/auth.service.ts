import { Injectable } from "@nestjs/common";
import { db } from "../lib/localApi/db";
import { LocalApiError } from "../lib/localApi/errors";
import { sessionCookie, readCookie } from "./auth.cookie";
import { createSession, decideSignInApproval, endSession, endUserSessions, pendingSignIns, sessionUser, takeSignInApproval, withdrawSignInApproval } from "./session.store";

/** An answer for the screen, with the response headers (Set-Cookie) that go with it. */
export type AuthOutcome = { data: unknown; headers: Record<string, string> };

/**
 * Who is signed in, and what starts and ends a session. The sign-in routes themselves (setup, email, password, me, change password) are answered by `auth.handlers.ts`
 * through the normal routes; this service adds the parts that are about the session: the cookie, sign-out, and the multi-computer approval calls.
 */
@Injectable()
export class AuthService {
  /** The id of the person the request's cookie names, or undefined when nobody is signed in (or the session ran out). */
  userId(req: Request): number | undefined {
    return sessionUser(readCookie(req));
  }

  /** The calls that are only about the session. Returns undefined for every other call, which then goes to the routes. */
  intercept(req: Request, method: string, path: string, body: unknown, userId: number | undefined): AuthOutcome | undefined {
    if (method !== "POST") return undefined;
    const data = (body ?? {}) as { id?: unknown; allow?: unknown; requestId?: unknown };
    const token = readCookie(req);

    if (path === "/auth/sign-out") {
      endSession(token);
      return { data: { ok: true }, headers: { "set-cookie": sessionCookie(req, "", 0) } };
    }
    // Multi-computer sign-in approval. The owner (signed in) lists and answers the sign-ins waiting on other computers; the waiting computer asks for the answer.
    if (path === "/auth/sign-in-requests/pending") {
      if (!userId) throw new LocalApiError(401, "Sign in first.");
      return { data: { items: pendingSignIns(userId) }, headers: {} };
    }
    if (path === "/auth/sign-in-requests/decide") {
      if (!userId) throw new LocalApiError(401, "Sign in first.");
      if (!decideSignInApproval(String(data.id ?? ""), userId, data.allow === true)) throw new LocalApiError(410, "This sign-in request has expired or was already answered.");
      return { data: { ok: true }, headers: {} };
    }
    if (path === "/auth/sign-in/withdraw") {
      withdrawSignInApproval(String(data.requestId ?? ""));
      return { data: { ok: true }, headers: {} };
    }
    // On Allow the waiting computer is signed in right here (the session starts as for a normal sign-in); nothing else ever gives it a session.
    if (path === "/auth/sign-in/status") {
      const answer = takeSignInApproval(String(data.requestId ?? ""));
      if (answer.status !== "allowed") return { data: { status: answer.status }, headers: {} };
      const session = createSession(answer.userId);
      return { data: { status: "allowed", ...(answer.answer as Record<string, unknown>) }, headers: { "set-cookie": sessionCookie(req, session.token, session.maxAge) } };
    }
    return undefined;
  }

  /** After a route answered: a sign-in that was accepted starts a session (the cookie is set here, the answer carries no token), and a changed password ends the others. */
  complete(req: Request, method: string, path: string, result: unknown, userId: number | undefined): Record<string, string> {
    const headers: Record<string, string> = {};
    if (method !== "POST") return headers;
    if (path === "/auth/setup" || path === "/auth/sign-in/password") {
      const id = Number(((result as Record<string, unknown> | null)?.user as { id?: unknown } | undefined)?.id);
      if (Number.isFinite(id) && db().users.some((u) => u.id === id)) {
        // MULTI-COMPUTER APPROVAL (switched off for now): when the account is already in use on another computer, the new sign-in would wait for the owner's Allow instead of
        // getting a session (see requestSignInApproval and hasActiveSession in session.store.ts, and the <SignInApprovalGate /> in the front end). The rest of the feature is ready and idle.
        const session = createSession(id);
        headers["set-cookie"] = sessionCookie(req, session.token, session.maxAge);
      }
    }
    // A changed password signs the person out of their other computers.
    if (path === "/auth/change-password" && userId) endUserSessions(userId, readCookie(req));
    return headers;
  }
}
