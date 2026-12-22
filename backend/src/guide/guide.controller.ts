import fs from "node:fs";
import path from "node:path";
import { Controller, Get, Param, Res, type OnModuleInit } from "@nestjs/common";
import type { Response as ExpressResponse } from "express";
import { dataDir } from "../lib/server/store";

/** Picture files only, by a plain name such as `fn-bk-create-s.webp`: nothing with a path in it is ever read. */
const NAME = /^[a-z0-9][a-z0-9-]*\.webp$/i;

/** The pictures that ship with the app (the Workflow Guide's screenshots). */
const bundled = () => path.resolve(__dirname, "..", "..", "assets", "guide");
/** Where the app keeps its own copy, in the data folder (or the folder in KOINBX_GUIDE_DIR): this is what is served, so a picture can be replaced there without a new build. */
const store = () => path.resolve(process.env.KOINBX_GUIDE_DIR || path.join(dataDir(), "guide"));

/** Copies the shipped pictures into the data folder, only those that are not there yet (a picture put there by hand is never overwritten). */
export function seedGuideImages(): number {
  const from = bundled();
  const to = store();
  if (!fs.existsSync(from)) return 0;
  fs.mkdirSync(to, { recursive: true });
  let copied = 0;
  for (const name of fs.readdirSync(from)) {
    if (!NAME.test(name) || fs.existsSync(path.join(to, name))) continue;
    fs.copyFileSync(path.join(from, name), path.join(to, name));
    copied++;
  }
  return copied;
}

/**
 * The Workflow Guide's pictures, answered by the backend (GET /api/guide-image/<name>). They are the same for everyone and carry no data, so the public "How it works" page can show them
 * too. Read-only: nothing can be uploaded or changed through the API.
 */
@Controller("api")
export class GuideController implements OnModuleInit {
  onModuleInit() {
    seedGuideImages();
  }

  @Get("guide-image/:name")
  image(@Param("name") name: string, @Res() res: ExpressResponse) {
    const file = NAME.test(name) ? path.join(store(), name) : null;
    if (!file || !fs.existsSync(file)) {
      res.status(404).json({ error: { status: 404, message: "That picture isn't stored." } });
      return;
    }
    res.set({ "content-type": "image/webp", "x-content-type-options": "nosniff", "cache-control": "public, max-age=86400", "cross-origin-resource-policy": "cross-origin" });
    res.send(fs.readFileSync(file));
  }
}
