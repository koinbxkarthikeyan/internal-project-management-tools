import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { AsyncLocalStorage } from "node:async_hooks";
import { todayISO } from "../today";
import { dailyBackup } from "./dailyBackup";
import type { Snapshot, Sql } from "./postgres";

/**
 * The shared storage of the app, on the machine that runs it: one JSON document for the data (written whole and atomically after every change, so a crash never leaves a
 * half-written file), one file per attached image, and the sign-in sessions (only a hash of each token). Every computer and browser reaches the same files through the
 * app's own API, so everybody sees the same data. Where it lives: the folder in KOINBX_DATA_DIR, or `.data` in the app's folder.
 */
export const dataDir = () => path.resolve(/*turbopackIgnore: true*/ process.env.KOINBX_DATA_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), ".data"));

type State = {
  /** The database in memory (see localApi/db.ts), which the handlers change in place; `null` after a refused request, so the next read rebuilds it from `committed`. */
  cache: unknown;
  /** What PostgreSQL holds, as text per record (see postgres.ts): the starting point of the next save and of a rollback. */
  committed?: Snapshot;
  /** Something was changed (`save()`) and is not in PostgreSQL yet; the end of the request writes it. */
  dirty: boolean;
  /** The connection to PostgreSQL. Absent only in tests that never open one. */
  sql?: Sql;
  /** Counts saved changes: other computers poll it to learn that something changed. `boot` tells a restarted server apart. */
  rev: number;
  boot: string;
  lock: Promise<unknown>;
};

const g = globalThis as { __koinbxState?: State };
export const state = (): State => (g.__koinbxState ??= { cache: null, rev: 0, boot: crypto.randomBytes(4).toString("hex"), lock: Promise.resolve(), dirty: false });

const ensure = (dir: string) => fs.mkdirSync(dir, { recursive: true });

/** Writes a file so that a reader (or a crash) sees either the old content or the new, never half. */
export function writeAtomic(file: string, data: string | Uint8Array) {
  ensure(path.dirname(file));
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, data, { mode: 0o600 });
  fs.renameSync(tmp, file);
}

// ---------- the database ----------

/**
 * Where the daily safety copies of the database go: `KOINBX_BACKUP_DIR`, or a folder next to the data folder (`.data-backups`). Never inside `public/`, so nothing is served. Point it at
 * another disk (or a synced folder) to survive a failed disk; `KOINBX_BACKUP_KEEP` is how many days are kept (14 by default).
 */
export const backupDir = () => path.resolve(/*turbopackIgnore: true*/ process.env.KOINBX_BACKUP_DIR || `${dataDir()}-backups`);

/** The daily copy: the first save on a new day also writes the whole database as a JSON file (the same file Backup exports), so there is always a copy outside PostgreSQL. It must never stop a save. */
export const dailyCopy = (text: () => string) => {
  try {
    dailyBackup(text, { dir: backupDir(), day: todayISO(), keep: Number(process.env.KOINBX_BACKUP_KEEP) || 14 });
  } catch (err) {
    console.error("The daily backup could not be written:", err);
  }
};
const revListeners = new Set<(rev: string) => void>();
/** Called with the new revision after every saved change (the realtime channel pushes it to the open pages). Returns a function that stops listening. */
export const onRevChange = (fn: (rev: string) => void) => (revListeners.add(fn), () => void revListeners.delete(fn));
export const bumpRev = () => {
  state().rev += 1;
  const now = `${state().boot}:${state().rev}`;
  revListeners.forEach((fn) => fn(now));
  return state().rev;
};
/** The revision of the data, `boot:count`: other computers poll it to learn that something changed (and a restarted server looks different). */
export const rev = () => `${state().boot}:${state().rev}`;

/** Writes what a request changed (set by lib/localApi/db.ts, which knows how). */
let committer: (() => Promise<void>) | null = null;
export const setCommitter = (fn: () => Promise<void>) => void (committer = fn);

/**
 * One request at a time touches the data (the handlers read and change it in place), so two people saving together can never overwrite each other. What the request changed is written
 * to PostgreSQL before the next request starts; if the request or the write fails, the change in memory is dropped and the data is as it was.
 */
export function runExclusive<T>(fn: () => Promise<T>): Promise<T> {
  const s = state();
  const work = async () => {
    try {
      const result = await fn();
      await committer?.();
      return result;
    } catch (err) {
      s.cache = null; // the next read rebuilds the data from what PostgreSQL holds
      s.dirty = false;
      throw err;
    }
  };
  const next = s.lock.then(work, work);
  s.lock = next.catch(() => undefined);
  return next;
}

// ---------- who is asking ----------

/** The signed-in person of the request being answered (set by the API route from the session cookie; handlers read it through `currentUser()`). */
export const requestContext = new AsyncLocalStorage<{ userId?: number; ip?: string }>();

// ---------- images ----------

const blobFile = (id: number) => path.join(dataDir(), "blobs", String(Math.trunc(id)));
export const writeBlob = (id: number, bytes: Uint8Array) => writeAtomic(blobFile(id), bytes);
export const readBlob = (id: number): Buffer | null => (fs.existsSync(blobFile(id)) ? fs.readFileSync(blobFile(id)) : null);
export const removeBlob = (id: number) => fs.rmSync(blobFile(id), { force: true });
export const clearBlobs = () => fs.rmSync(path.join(dataDir(), "blobs"), { recursive: true, force: true });
