import type { Route } from "../common/route";
import * as bulk from "./bulk.handlers";

/** Bulk Upload: one call per tab (backlog, owners, Team Members). */
export const BULK_ROUTES: Route[] = [
  ["POST", "/bulk/backlog", bulk.backlog],
  ["POST", "/bulk/owners", bulk.owners],
  ["POST", "/bulk/users", bulk.users],
];
