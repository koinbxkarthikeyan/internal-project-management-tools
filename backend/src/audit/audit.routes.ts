import type { Route } from "../common/route";
import * as audit from "./audit";

/** The audit log (admins). `recordAudit` in `audit.ts` is how every module adds to it. */
export const AUDIT_ROUTES: Route[] = [["GET", "/audit", audit.listAudit]];
