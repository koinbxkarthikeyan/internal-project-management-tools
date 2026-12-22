import fs from "node:fs";
import path from "node:path";
import { commit, complete, db, replaceDb, type Db } from "../localApi/db";
import { needsSubtaskMigration } from "../localApi/hierarchy";
import { createSchema, openSql, readSnapshot } from "./postgres";
import { dataDir, state } from "./store";

/**
 * Opens PostgreSQL and loads the data into memory. Runs once, before the server listens (and in tests that use a real PostgreSQL). `embeddedIn` is only for tests (`memory://`).
 *
 * The first start on a database that has no data, with a `db.json` in the data folder from before PostgreSQL, imports that file once and renames it to `db.json.imported`.
 */
export async function initStore(embeddedIn?: string): Promise<string> {
  const { sql, where } = await openSql(dataDir(), embeddedIn);
  await createSchema(sql);
  const s = state();
  s.sql = sql;
  s.committed = await readSnapshot(sql);
  s.cache = null;
  s.dirty = false;

  // Data from before the Subtask level: its Tickets become Subtasks (see migrateTicketsToSubtasks). A copy of what was stored is kept first, and the result is saved at once.
  const stored = s.committed.meta.seq === undefined ? undefined : (JSON.parse(s.committed.meta.seq) as Record<string, number>);
  if (needsSubtaskMigration({ seq: stored })) {
    const keep = path.join(dataDir(), `before-subtask-migration-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
    const tables = Object.fromEntries(Object.entries(s.committed.tables).map(([k, rows]) => [k, [...rows.values()].map((t) => JSON.parse(t))]));
    fs.writeFileSync(keep, JSON.stringify({ meta: s.committed.meta, tables }), { mode: 0o600 });
    db();
    s.dirty = true;
    await commit();
    console.log(`Converted the Tickets into Subtasks. The data as it was is kept in ${keep}.`);
  }

  const legacy = path.join(dataDir(), "db.json");
  if (s.committed.meta.version === undefined && fs.existsSync(legacy)) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(fs.readFileSync(legacy, "utf8"));
    } catch (err) {
      // A damaged file is never replaced by an empty database: the server stops here and the file is kept for repair.
      throw new Error(`The old data file ${legacy} could not be read (${err instanceof Error ? err.message : "unknown error"}). It was left untouched.`);
    }
    replaceDb(checked(parsed));
    await commit();
    fs.renameSync(legacy, `${legacy}.imported`);
    console.log(`Imported the old data file into PostgreSQL (kept as ${legacy}.imported).`);
  }
  return where;
}

/** A database made by the JSON-file version: its version is checked, then any list or counter an older file lacks is filled in. */
function checked(parsed: unknown): Db {
  const d = parsed as { version?: unknown } | null;
  if (!d || d.version !== 1) throw new Error("The old data file was made by a different version of the app and was left untouched.");
  return complete(d as Partial<Db>);
}

/** Closes the connection (shutdown, and the end of a test). */
export async function closeStore(): Promise<void> {
  const s = state();
  await s.sql?.close();
  s.sql = undefined;
}
