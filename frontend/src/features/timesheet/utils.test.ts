import { describe, expect, it } from "vitest";
import type { TimesheetEntry } from "@/types/timesheet";
import { groupByPerson, monthGrid, pendingUpdates, rangeFor, rangeLabel, shiftAnchor, updatesText, weekStart } from "./utils";

const line = (o: Partial<TimesheetEntry>): TimesheetEntry => ({ id: "1", userId: "1", person: "Ann", date: "2026-11-04", description: "x", status: "In progress", tasks: [], projects: [], sprints: [], ...o });

describe("ranges", () => {
  it("covers a day, a Monday–Sunday week and a calendar month", () => {
    expect(rangeFor("day", "2026-11-04")).toEqual({ from: "2026-11-04", to: "2026-11-04" });
    expect(rangeFor("week", "2026-11-08")).toEqual({ from: "2026-11-02", to: "2026-11-08" }); // a Sunday belongs to the week before it
    expect(rangeFor("month", "2026-02-10")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(weekStart("2026-11-02")).toBe("2026-11-02");
  });
  it("moves by a day, a week or a month and keeps a month's day where it can", () => {
    expect(shiftAnchor("day", "2026-11-01", -1)).toBe("2026-10-31");
    expect(shiftAnchor("week", "2026-11-04", 1)).toBe("2026-11-11");
    expect(shiftAnchor("month", "2026-01-31", 1)).toBe("2026-02-28");
    expect(shiftAnchor("month", "2026-01-15", -1)).toBe("2025-12-15");
    expect(rangeLabel("month", "2026-11-04")).toBe("November 2026");
  });
  it("lays a month out in full Monday-first weeks", () => {
    const grid = monthGrid("2026-11-04");
    expect(grid[0][0]).toBe("2026-10-26");
    expect(grid.every((w) => w.length === 7)).toBe(true);
    expect(grid.at(-1)?.at(-1)).toBe("2026-12-06");
  });
});

describe("totals", () => {
  it("words a count of updates", () => {
    expect([updatesText(1), updatesText(3)]).toEqual(["1 update", "3 updates"]);
  });
  it("groups by person, with members who posted nothing, and counts days and completed updates", () => {
    const rows = groupByPerson([line({ id: "1", status: "Completed" }), line({ id: "2", date: "2026-11-05" })], [{ id: "1", name: "Ann" }, { id: "2", name: "Bob" }]);
    expect(rows.map((r) => [r.name, r.entries.length, r.days, r.completed])).toEqual([["Ann", 2, 2, 1], ["Bob", 0, 0, 0]]);
  });
});

describe("pending updates", () => {
  const members = [{ id: "1", name: "Ann" }, { id: "2", name: "Bob" }];
  it("lists the working days so far with no update, never weekends or days to come", () => {
    // Mon 2 – Sun 8 Nov; "today" is Wed 4 Nov; Ann posted Monday.
    const out = pendingUpdates([line({ date: "2026-11-02" })], members, "2026-11-02", "2026-11-08", "2026-11-04");
    expect(out.map((p) => [p.member.name, p.days])).toEqual([["Ann", ["2026-11-03", "2026-11-04"]], ["Bob", ["2026-11-02", "2026-11-03", "2026-11-04"]]]);
  });
});
