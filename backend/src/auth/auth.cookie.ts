/** The sign-in cookie: httpOnly (the page's scripts never see it), SameSite=Lax, Secure over https, and a week of use. */
export const COOKIE = "koinbx_session";

export const readCookie = (req: Request, name = COOKIE): string | undefined => {
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=") || undefined;
  }
  return undefined;
};

const secure = (req: Request) => new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";

/** The Set-Cookie line that starts (maxAge > 0) or ends (maxAge 0) a session. */
export const sessionCookie = (req: Request, token: string, maxAge: number) => `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure(req) ? "; Secure" : ""}`;

/** Only this app's own page can call the API: a custom header can't be sent by another site without the browser asking first, which the server never allows. */
export const sameApp = (req: Request) => req.headers.get("x-koinbx-client") === "1";
