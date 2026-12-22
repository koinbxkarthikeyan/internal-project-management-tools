import type { Route } from "../common/route";
import * as auth from "./auth.handlers";

/** The sign-in calls answered through the routes. (Sign-out and the approval calls are answered by AuthService.) */
export const AUTH_ROUTES: Route[] = [
  ["GET", "/auth/setup-status", auth.setupStatus],
  ["POST", "/auth/setup", auth.setup],
  ["POST", "/auth/sign-in", auth.signIn],
  ["POST", "/auth/sign-in/password", auth.signInWithPassword],
  ["GET", "/auth/me", auth.me],
  ["POST", "/auth/change-password", auth.changePassword],
];
