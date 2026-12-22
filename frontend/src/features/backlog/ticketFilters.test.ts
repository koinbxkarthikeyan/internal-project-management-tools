import { describe, expect, it } from "vitest";
import type { BacklogItemData } from "@/types/backlog";
import { NO_TICKET_FILTERS, assignmentSections, filterTickets, groupTickets, isFiltering, ticketAssignees } from "./ticketFilters";

const t = (over: Partial<BacklogItemData>) => ({ id: "SUB-001", title: "Login fails", status: "Open", priority: "High", createdById: "1", assigneeIds: [], ...over }) as unknown as BacklogItemData;

const tickets = [
  t({ id: "SUB-001", title: "Login fails", createdById: "1", assigneeIds: ["10"], assignees: "Mayil", assignedTeam: "Mobile", createdByTeam: "QA", status: "Open", priority: "High" }),
  t({ id: "SUB-002", title: "Crash on save", createdById: "2", assigneeIds: ["10", "11"], assignees: "Mayil, Sasi", assignedTeam: "Mobile", createdByTeam: "QA", status: "In progress", priority: "Low" }),
  t({ id: "SUB-003", title: "Typo", createdById: "2", assigneeIds: [], createdByTeam: "Product", status: "Open", priority: "Low" }),
];
const ids = (list: BacklogItemData[]) => list.map((x) => x.id);

describe("filterTickets", () => {
  it("keeps everything when nothing is filtered", () => {
    expect(isFiltering(NO_TICKET_FILTERS)).toBe(false);
    expect(ids(filterTickets(tickets, NO_TICKET_FILTERS))).toEqual(["SUB-001", "SUB-002", "SUB-003"]);
  });

  it("searches the id and any part of the title, ignoring case", () => {
    expect(ids(filterTickets(tickets, { ...NO_TICKET_FILTERS, search: "sub-002" }))).toEqual(["SUB-002"]);
    expect(ids(filterTickets(tickets, { ...NO_TICKET_FILTERS, search: "SAVE" }))).toEqual(["SUB-002"]);
  });

  it("matches Assigned To against every assignee of a Subtask", () => {
    expect(ids(filterTickets(tickets, { ...NO_TICKET_FILTERS, assignedTo: "10" }))).toEqual(["SUB-001", "SUB-002"]);
    expect(ids(filterTickets(tickets, { ...NO_TICKET_FILTERS, assignedTo: "11" }))).toEqual(["SUB-002"]);
  });

  it("combines the filters (all must match)", () => {
    expect(ids(filterTickets(tickets, { ...NO_TICKET_FILTERS, createdBy: "2", priority: "Low", status: "Open" }))).toEqual(["SUB-003"]);
  });
});

describe("ticketAssignees", () => {
  it("pairs each assignee id with the name at the same place", () => {
    expect(ticketAssignees(tickets[1])).toEqual([["10", "Mayil"], ["11", "Sasi"]]);
    expect(ticketAssignees(tickets[2])).toEqual([]);
  });
});

describe("groupTickets", () => {
  it("is one section when not grouped", () => {
    expect(groupTickets(tickets, "")).toHaveLength(1);
  });

  it("groups by the team of the first assignee, teams in name order and No team last", () => {
    const groups = groupTickets(tickets, "assigned");
    expect(groups.map((g) => g.name)).toEqual(["Mobile", "No team"]);
    expect(ids(groups[0].tickets)).toEqual(["SUB-001", "SUB-002"]);
  });

  it("groups by the creator's team, telling teams apart by id (case and spacing do not split one)", () => {
    const more = [...tickets, t({ id: "SUB-004", createdByTeam: " qa ", createdById: "3" })];
    const groups = groupTickets(more, "created");
    expect(groups.map((g) => g.name)).toEqual(["Product", "QA"]);
    expect(ids(groups[1].tickets)).toEqual(["SUB-001", "SUB-002", "SUB-004"]);
  });
});

describe("Assigned to Me / Other Tasks", () => {
  it("splits by the user id: mine (even shared) first, unassigned and other people's below, none twice", () => {
    const sections = assignmentSections(tickets, "11");
    expect(sections.map((x) => [x.name, ids(x.items)])).toEqual([["Assigned to Me", ["SUB-002"]], ["Other Tasks", ["SUB-001", "SUB-003"]]]);
    expect(sections.flatMap((x) => x.items)).toHaveLength(tickets.length);
  });

  it("leaves an empty section out and keeps the given order inside each", () => {
    expect(assignmentSections(tickets, "99").map((x) => x.name)).toEqual(["Other Tasks"]);
    expect(ids(assignmentSections(tickets, "10")[0].items)).toEqual(["SUB-001", "SUB-002"]);
  });

  it("filters to mine, unassigned or assigned to others", () => {
    const by = (assignment: "mine" | "unassigned" | "others") => ids(filterTickets(tickets, { ...NO_TICKET_FILTERS, assignment }, "11"));
    expect(by("mine")).toEqual(["SUB-002"]);
    expect(by("unassigned")).toEqual(["SUB-003"]);
    expect(by("others")).toEqual(["SUB-001"]);
    expect(isFiltering({ ...NO_TICKET_FILTERS, assignment: "mine" })).toBe(true);
  });
});
