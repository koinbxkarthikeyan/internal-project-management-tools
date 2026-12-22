import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { readCookie, sessionCookie } from "./auth.cookie";
import { createSession, endSession, endUserSessions, sessionUser } from "./session.store";

beforeAll(() => {
  process.env.KOINBX_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "koinbx-auth-"));
});

describe("sessions", () => {
  it("knows who a token belongs to, and forgets it after sign-out", () => {
    const { token } = createSession(7);
    expect(sessionUser(token)).toBe(7);
    endSession(token);
    expect(sessionUser(token)).toBeUndefined();
    expect(sessionUser(undefined)).toBeUndefined();
  });

  it("ends a person's other sessions but keeps the named one", () => {
    const a = createSession(9).token;
    const b = createSession(9).token;
    const other = createSession(10).token;
    endUserSessions(9, a);
    expect(sessionUser(a)).toBe(9);
    expect(sessionUser(b)).toBeUndefined();
    expect(sessionUser(other)).toBe(10);
  });

  it("keeps only a hash of the token on disk", () => {
    const { token } = createSession(11);
    const text = fs.readFileSync(path.join(process.env.KOINBX_DATA_DIR!, "sessions.json"), "utf8");
    expect(text).not.toContain(token);
  });
});

describe("cookie", () => {
  const req = (url: string, headers: Record<string, string> = {}) => new Request(url, { headers });

  it("reads the session cookie among others", () => {
    expect(readCookie(req("http://x/", { cookie: "a=1; koinbx_session=abc=; b=2" }))).toBe("abc=");
    expect(readCookie(req("http://x/"))).toBeUndefined();
  });

  it("is httpOnly and SameSite=Lax, and Secure only over https", () => {
    expect(sessionCookie(req("http://x/"), "t", 60)).toBe("koinbx_session=t; Path=/; HttpOnly; SameSite=Lax; Max-Age=60");
    expect(sessionCookie(req("http://x/", { "x-forwarded-proto": "https" }), "t", 0)).toContain("; Secure");
  });
});
