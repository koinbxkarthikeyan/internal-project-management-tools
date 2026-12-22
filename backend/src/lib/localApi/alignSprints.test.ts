import { describe, expect, it } from "vitest";
import { alignSprints } from "./hierarchy";
import type { Db } from "./db";

const item = (id: number, parentId: number | null, sprintId: number | null, status = "TODO") => ({ id, parentId, sprintId, podId: null, status, historySprintIds: sprintId == null ? [] : [sprintId] });

describe("alignSprints", () => {
  it("moves unfinished Subtasks and Tickets to the sprint of the item above, and leaves finished ones", () => {
    const d = { items: [item(3, 2, 2), item(2, 1, 2), item(1, null, 3), item(4, 1, 2, "COMPLETED")] } as unknown as Db;
    expect(alignSprints(d)).toBe(2);
    expect(d.items.map((i) => i.sprintId)).toEqual([3, 3, 3, 2]);
    expect(alignSprints(d)).toBe(0);
  });
});
