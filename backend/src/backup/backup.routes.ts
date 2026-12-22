import type { Route } from "../common/route";
import * as backup from "./backup";

/** Export, check and restore the whole database (Super Admin). */
export const BACKUP_ROUTES: Route[] = [
  ["GET", "/backup/export", () => backup.exportDatabase()],
  ["POST", "/backup/check", ({ data }) => ({ summary: backup.readBackup(String(data.text ?? "")).summary })],
  ["POST", "/backup/restore", ({ data }) => backup.restoreDatabase(String(data.text ?? ""))],
];
