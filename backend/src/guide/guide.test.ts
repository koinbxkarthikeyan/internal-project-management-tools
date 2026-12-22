import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { seedGuideImages } from "./guide.controller";

describe("guide pictures", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "guide-"));
  afterEach(() => delete process.env.KOINBX_GUIDE_DIR);

  it("copies the shipped pictures into the data folder once, and never overwrites one that is there", () => {
    process.env.KOINBX_GUIDE_DIR = dir;
    const first = seedGuideImages();
    expect(first).toBeGreaterThan(0);
    expect(fs.existsSync(path.join(dir, "overview.webp"))).toBe(true);
    fs.writeFileSync(path.join(dir, "overview.webp"), "mine");
    expect(seedGuideImages()).toBe(0);
    expect(fs.readFileSync(path.join(dir, "overview.webp"), "utf8")).toBe("mine");
  });
});
