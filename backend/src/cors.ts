import type { NextFunction, Request, Response } from "express";

/**
 * The page calls this backend directly (its own address, not the front end's), so the browser asks first whether that page may. Only these pages may:
 * a page on the same machine as the backend (same host name, any port: http://localhost:8000 for http://localhost:4000, or the same LAN address), and the addresses listed in
 * `CORS_ORIGINS` (comma separated, e.g. https://tracker.example.com). Any other site is refused, so another site still cannot use a visitor's sign-in.
 */
const listed = () => new Set((process.env.CORS_ORIGINS ?? "").split(",").map((o) => o.trim().replace(/\/$/, "")).filter(Boolean));

export function allowed(origin: string, host: string | undefined): boolean {
  if (listed().has(origin)) return true;
  try {
    return !!host && new URL(origin).hostname === new URL(`http://${host}`).hostname;
  } catch {
    return false;
  }
}

export function cors(req: Request, res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  if (!origin) return next(); // not a cross-origin browser call (a picture on the page, the tests' own requests ...)
  res.setHeader("Vary", "Origin");
  if (!allowed(origin, req.headers.host)) {
    if (req.method === "OPTIONS") return void res.status(403).end();
    return next(); // answered without CORS headers: the browser will not let the page read it
  }
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Expose-Headers", "x-rev, x-rev-before");
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", req.headers["access-control-request-headers"] ?? "content-type, x-koinbx-client");
    res.setHeader("Access-Control-Max-Age", "600");
    return void res.status(204).end();
  }
  next();
}
