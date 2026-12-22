import { mkdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";

/**
 * PostgreSQL storage. The handlers work on the database in memory (see lib/localApi/db.ts); this file keeps a copy of it in PostgreSQL tables: it reads every table once at start, and after each
 * request writes only the rows that changed, all in one transaction (so a request is saved whole or not at all).
 *
 * Each record type has its own table with its `id`, a few typed columns to search and join on, and the whole record as `data jsonb`. The version and the counters live in `meta`. No foreign keys: the
 * handlers keep the links between records (and delete what hangs on a record with it), exactly as before.
 *
 * Where it runs: `DATABASE_URL` (a PostgreSQL server). Without it an embedded PostgreSQL (PGlite) keeps its files in the data folder, so nothing has to be installed to try the app.
 */

/** What the storage needs of a connection: one statement, or several in a transaction. Both PostgreSQL servers (pg) and the embedded one (PGlite) fit it. */
export type Sql = {
  query(text: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
  transaction<T>(work: (q: Sql["query"]) => Promise<T>): Promise<T>;
  close(): Promise<void>;
};

/** A record with its id; the rest of it is stored whole. */
type Row = { id: number } & Record<string, unknown>;

type Column = { name: string; type: "int" | "text"; of: (r: Row) => unknown };
const int = (name: string, field: string = name.replace(/_(\w)/g, (_, c: string) => c.toUpperCase())): Column => ({ name, type: "int", of: (r) => (Number.isInteger(r[field]) ? r[field] : null) });
const text = (name: string, field: string = name): Column => ({ name, type: "text", of: (r) => (typeof r[field] === "string" ? r[field] : null) });

/** The record types, the table of each, and the columns kept beside `data`. */
export const TABLES = [
  { key: "users", table: "users", columns: [{ ...text("email"), of: (r: Row) => (typeof r.email === "string" ? r.email.toLowerCase() : null) }, text("role"), text("team")] },
  { key: "owners", table: "owners", columns: [text("name")] },
  { key: "pods", table: "pods", columns: [text("name")] },
  { key: "sprints", table: "sprints", columns: [text("name"), text("status"), text("start_date", "startDate")] },
  { key: "items", table: "items", columns: [text("code"), text("type"), text("status"), int("sprint_id"), int("parent_id"), int("owner_id"), int("lead_id")] },
  { key: "entries", table: "work_entries", columns: [int("user_id"), int("sprint_id")] },
  { key: "leaves", table: "leaves", columns: [int("user_id"), int("sprint_id")] },
  { key: "timesheets", table: "timesheets", columns: [int("user_id"), text("date")] },
  { key: "timeSessions", table: "time_sessions", columns: [int("item_id"), int("user_id")] },
  { key: "dayPauses", table: "day_pauses", columns: [int("user_id")] },
  { key: "dayWorks", table: "day_works", columns: [int("user_id")] },
  { key: "audit", table: "audit_log", columns: [text("action")] },
  { key: "comments", table: "comments", columns: [int("item_id"), int("user_id")] },
  { key: "notifications", table: "notifications", columns: [int("recipient_id"), int("task_id")] },
  { key: "attachments", table: "attachments", columns: [int("item_id")] },
  { key: "messages", table: "messages", columns: [int("from_id"), int("to_id")] },
  { key: "chatFiles", table: "chat_files", columns: [int("user_id")] },
] as const;
export type TableKey = (typeof TABLES)[number]["key"];

/** The meta keys: what is not a list of records. */
export const META_KEYS = ["version", "seq", "chatReads", "chatHidden", "tracking"] as const;

/** What the database holds as text, per record: `tables[key].get(id)` is the record's JSON, `meta[key]` the JSON of that meta value. Comparing two of these tells what changed. */
export type Snapshot = { tables: Record<TableKey, Map<number, string>>; meta: Record<string, string> };

export const emptySnapshot = (): Snapshot => ({ tables: Object.fromEntries(TABLES.map((t) => [t.key, new Map<number, string>()])) as Snapshot["tables"], meta: {} });

/** PostgreSQL's jsonb cannot hold the escape for a NUL character; it is dropped. */
export const rowText = (record: unknown): string => JSON.stringify(record).replace(/\\u0000/g, "");

// ---------- connections ----------

/** A PostgreSQL server through `pg`. */
function serverConnection(url: string): Sql {
  const pool = new Pool({ connectionString: url, max: 4 });
  return {
    query: (text, params) => pool.query(text, params as unknown[]) as Promise<{ rows: Record<string, unknown>[] }>,
    async transaction(work) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await work((text, params) => client.query(text, params as unknown[]) as Promise<{ rows: Record<string, unknown>[] }>);
        await client.query("COMMIT");
        return result;
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

/** The embedded PostgreSQL (PGlite), in a folder (or in memory, for tests). */
async function embeddedConnection(dir: string): Promise<Sql> {
  if (!dir.includes("://")) mkdirSync(dir, { recursive: true });
  const pg = await PGlite.create(dir);
  return {
    query: (text, params) => pg.query(text, params as unknown[]) as Promise<{ rows: Record<string, unknown>[] }>,
    transaction: (work) => pg.transaction((tx) => work((text, params) => tx.query(text, params as unknown[]) as Promise<{ rows: Record<string, unknown>[] }>)),
    close: () => pg.close(),
  };
}

/** Opens the storage: the server in `DATABASE_URL`, else the embedded one in `<data folder>/pg`. `embeddedIn` overrides where the embedded one lives (`memory://` in tests). */
export async function openSql(dataDir: string, embeddedIn?: string): Promise<{ sql: Sql; where: string }> {
  const url = process.env.DATABASE_URL;
  if (url && !embeddedIn) {
    const sql = serverConnection(url);
    await sql.query("SELECT 1");
    return { sql, where: "PostgreSQL server" };
  }
  const dir = embeddedIn ?? path.join(dataDir, "pg");
  return { sql: await embeddedConnection(dir), where: embeddedIn === "memory://" ? "in-memory PostgreSQL" : `embedded PostgreSQL (${dir})` };
}

// ---------- schema ----------

/** Creates what is missing. Safe to run at every start. */
export async function createSchema(sql: Sql): Promise<void> {
  await sql.transaction(async (q) => {
    await q("CREATE TABLE IF NOT EXISTS meta (key text PRIMARY KEY, value jsonb NOT NULL)");
    for (const t of TABLES) {
      const cols = t.columns.map((c) => `${c.name} ${c.type === "int" ? "integer" : "text"}`).join(", ");
      await q(`CREATE TABLE IF NOT EXISTS ${t.table} (id integer PRIMARY KEY, ${cols}, data jsonb NOT NULL)`);
      for (const c of t.columns) if (c.name !== "name" && c.name !== "start_date") await q(`CREATE INDEX IF NOT EXISTS ${t.table}_${c.name}_idx ON ${t.table} (${c.name})`);
    }
  });
}

// ---------- read and write ----------

/** Everything in the tables, as the snapshot the program last saw. */
export async function readSnapshot(sql: Sql): Promise<Snapshot> {
  const snap = emptySnapshot();
  for (const t of TABLES) {
    const { rows } = await sql.query(`SELECT id, data FROM ${t.table} ORDER BY id`);
    for (const r of rows) snap.tables[t.key].set(Number(r.id), rowText(r.data));
  }
  const { rows } = await sql.query("SELECT key, value FROM meta");
  for (const r of rows) snap.meta[String(r.key)] = rowText(r.value);
  return snap;
}

const CHUNK = 500;
const chunks = <T,>(list: T[]): T[][] => Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) => list.slice(i * CHUNK, (i + 1) * CHUNK));

/** Writes what differs between two snapshots, in one transaction: rows added or changed are upserted, rows gone are deleted. Nothing is written when nothing differs. */
export async function writeChanges(sql: Sql, before: Snapshot, after: Snapshot): Promise<number> {
  type Change = { table: (typeof TABLES)[number]; upserts: { id: number; text: string }[]; deletes: number[] };
  const changes: Change[] = [];
  for (const table of TABLES) {
    const was = before.tables[table.key];
    const now = after.tables[table.key];
    const upserts = [...now].filter(([id, text]) => was.get(id) !== text).map(([id, text]) => ({ id, text }));
    const deletes = [...was.keys()].filter((id) => !now.has(id));
    if (upserts.length || deletes.length) changes.push({ table, upserts, deletes });
  }
  const metaChanged = Object.keys(after.meta).filter((k) => before.meta[k] !== after.meta[k]);
  if (!changes.length && !metaChanged.length) return 0;

  await sql.transaction(async (q) => {
    for (const { table, upserts, deletes } of changes) {
      for (const part of chunks(deletes)) await q(`DELETE FROM ${table.table} WHERE id IN (SELECT (jsonb_array_elements_text($1::jsonb))::int)`, [JSON.stringify(part)]);
      const names = ["id", ...table.columns.map((c) => c.name), "data"];
      const values = ["(x->>'id')::int", ...table.columns.map((c) => `(x->'c'->>'${c.name}')::${c.type === "int" ? "int" : "text"}`), "x->'data'"];
      const sets = names.slice(1).map((n) => `${n} = EXCLUDED.${n}`).join(", ");
      for (const part of chunks(upserts)) {
        const payload = part.map((u) => {
          const data = JSON.parse(u.text) as Row;
          return { id: u.id, c: Object.fromEntries(table.columns.map((c) => [c.name, c.of(data)])), data };
        });
        await q(`INSERT INTO ${table.table} (${names.join(", ")}) SELECT ${values.join(", ")} FROM jsonb_array_elements($1::jsonb) x ON CONFLICT (id) DO UPDATE SET ${sets}`, [JSON.stringify(payload)]);
      }
    }
    for (const key of metaChanged) await q("INSERT INTO meta (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [key, after.meta[key]]);
  });
  return changes.reduce((n, c) => n + c.upserts.length + c.deletes.length, 0) + metaChanged.length;
}
