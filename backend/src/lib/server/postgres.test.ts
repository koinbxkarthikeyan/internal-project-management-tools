import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db, save } from "../localApi/db";
import { addItem, addSprint, addUser } from "../localApi/testing/harness";
import { closeStore, initStore } from "./init";
import { runExclusive, state } from "./store";

/** Real PostgreSQL semantics (the embedded PGlite, in a folder) with a start, a save, a stop and a start again, as the server does. */
describe("PostgreSQL storage", () => {
  let dir: string;
  const fresh = () => ((globalThis as { __koinbxState?: unknown }).__koinbxState = undefined);
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "koinbx-pg-"));
    process.env.KOINBX_DATA_DIR = dir;
    process.env.KOINBX_BACKUP_DIR = path.join(dir, "backups");
    delete process.env.DATABASE_URL;
    fresh();
  });
  afterEach(async () => {
    await closeStore();
    delete process.env.KOINBX_BACKUP_DIR;
  });

  it("keeps a saved change across a restart, and writes the records to their own tables", async () => {
    await initStore();
    await runExclusive(async () => {
      const user = addUser("Asha", "SUPER_ADMIN");
      const sprint = addSprint();
      addItem({ type: "TASK", status: "OPEN", sprintId: sprint, createdById: user.id, title: "Ship it" });
      save();
    });
    const { rows } = await state().sql!.query("SELECT id, type, status, sprint_id, data->>'title' AS title FROM items");
    expect(rows).toEqual([{ id: 1, type: "TASK", status: "OPEN", sprint_id: 1, title: "Ship it" }]);

    await closeStore();
    fresh();
    await initStore();
    expect(db().items.map((i) => i.title)).toEqual(["Ship it"]);
    expect(db().users.map((u) => u.name)).toEqual(["Asha"]);
    expect(db().seq.item).toBe(1);
  });

  it("writes only what changed, and removes what was deleted", async () => {
    await initStore();
    await runExclusive(async () => {
      addUser("Asha", "SUPER_ADMIN");
      addItem({ type: "TASK", status: "OPEN", title: "One" });
      addItem({ type: "TASK", status: "OPEN", title: "Two" });
      save();
    });
    await runExclusive(async () => {
      db().items[0].title = "One (edited)";
      db().items.splice(1, 1);
      save();
    });
    const { rows } = await state().sql!.query("SELECT id, data->>'title' AS title FROM items ORDER BY id");
    expect(rows).toEqual([{ id: 1, title: "One (edited)" }]);
  });

  it("drops a request's changes when it fails, in memory and in PostgreSQL", async () => {
    await initStore();
    await runExclusive(async () => {
      addUser("Asha", "SUPER_ADMIN");
      save();
    });
    await expect(
      runExclusive(async () => {
        addUser("Ghost");
        save();
        throw new Error("refused");
      }),
    ).rejects.toThrow("refused");
    expect(db().users.map((u) => u.name)).toEqual(["Asha"]);
    expect((await state().sql!.query("SELECT count(*)::int AS n FROM users")).rows).toEqual([{ n: 1 }]);
  });

  it("imports an old db.json once, then keeps it as db.json.imported", async () => {
    const old = { version: 1, seq: { user: 1 }, users: [{ id: 1, name: "Asha", email: "asha@koinbx.com", role: "SUPER_ADMIN", team: null, accessStatus: "ENABLED", password: {}, createdAt: "2026-11-01T00:00:00Z" }], owners: [], pods: [], sprints: [], items: [], entries: [], comments: [], notifications: [] };
    fs.writeFileSync(path.join(dir, "db.json"), JSON.stringify(old));
    await initStore();
    expect(db().users.map((u) => u.name)).toEqual(["Asha"]);
    expect(fs.existsSync(path.join(dir, "db.json"))).toBe(false);
    expect(fs.existsSync(path.join(dir, "db.json.imported"))).toBe(true);
    await closeStore();
    fresh();
    await initStore();
    expect(db().users).toHaveLength(1);
  });

  it("leaves a damaged db.json alone and refuses to start", async () => {
    fs.writeFileSync(path.join(dir, "db.json"), "{ not json");
    await expect(initStore()).rejects.toThrow(/could not be read/);
    expect(fs.readFileSync(path.join(dir, "db.json"), "utf8")).toBe("{ not json");
  });
});
