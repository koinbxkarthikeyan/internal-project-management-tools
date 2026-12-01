import { sprintLabel, statusLabel } from "@/constants/backlog-options";
import type { BacklogItemData, Sprint } from "@/types/backlog";
import type { Pod } from "@/types/work";

const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/**
 * One workbook for a sprint with everything about its tasks: a "Summary" sheet (the sprint, its dates and goal, and how many tasks are in each status), a "Tasks" sheet with one row per task and
 * every field, and an "Activity" sheet with every task's history. The lists leave some fields out (the Lead, assignees, description, activity…), so each task's own detail is read first (a few at a
 * time); a task whose detail can't be read is written from what the list has, and the number of those is returned.
 */
export async function downloadSprintExcel({ sprint, items: listed, pods, load }: { sprint: Sprint; items: readonly BacklogItemData[]; pods: readonly Pod[]; load: (id: string) => Promise<BacklogItemData> }): Promise<{ incomplete: number }> {
  let incomplete = 0;
  const items: BacklogItemData[] = new Array(listed.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(6, listed.length) }, async () => {
      while (next < listed.length) {
        const i = next++;
        try {
          items[i] = { ...listed[i], ...(await load(listed[i].id)) };
        } catch {
          items[i] = listed[i];
          incomplete += 1;
        }
      }
    }),
  );
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();

  const summary = wb.addWorksheet("Summary");
  summary.columns = [
    { header: "", key: "k", width: 22 },
    { header: "", key: "v", width: 40 },
  ];
  const statuses = [...new Set(items.map((t) => t.status))];
  summary.addRows([
    ["Sprint", sprintLabel(sprint.name)],
    ["Status", sprint.status === "Paused" ? "Planned" : (sprint.status ?? "")],
    ["Start", sprint.start ?? ""],
    ["End", sprint.end ?? ""],
    ["Goal", sprint.goal ?? ""],
    ["Tasks", items.length],
    ...statuses.map((s) => [`  ${statusLabel(s)}`, items.filter((t) => t.status === s).length]),
  ]);
  summary.getColumn(1).font = { bold: true };

  const ws = wb.addWorksheet("Tasks", { views: [{ state: "frozen", ySplit: 1 }] });
  const columns = [
    { header: "Code", key: "id", width: 10 },
    { header: "Title", key: "title", width: 44 },
    { header: "Type", key: "type", width: 14 },
    { header: "Priority", key: "priority", width: 11 },
    { header: "Status", key: "status", width: 13 },
    { header: "Owner", key: "owner", width: 22 },
    { header: "Lead", key: "lead", width: 20 },
    { header: "Assignees", key: "assignees", width: 32 },
    { header: "POD", key: "pod", width: 16 },
    { header: "Expected ETA", key: "deadline", width: 14 },
    { header: "Developer ETA", key: "leadDeadline", width: 14 },
    { header: "Created", key: "created", width: 12 },
    { header: "Created by", key: "createdBy", width: 18 },
    { header: "Last updated", key: "updatedAt", width: 18 },
    { header: "Last updated by", key: "updatedBy", width: 18 },
    { header: "Done on", key: "completed", width: 12 },
    { header: "Why blocked / on hold", key: "blockedReason", width: 36 },
    { header: "Carried from", key: "carriedFrom", width: 14 },
    { header: "Description", key: "description", width: 50 },
    { header: "Notes", key: "notes", width: 40 },
  ];
  ws.columns = columns;
  ws.addRows(
    items.map((t) => ({
      id: t.id,
      title: t.title,
      type: t.type ?? "",
      priority: t.priority,
      status: statusLabel(t.status),
      owner: t.owner === "Unassigned" ? "" : t.owner,
      lead: t.lead ?? "",
      assignees: t.assignees ?? "",
      pod: pods.find((p) => p.id === t.podId)?.name ?? "",
      deadline: t.deadline,
      leadDeadline: t.leadDeadline ?? "",
      created: t.created ?? "",
      createdBy: t.createdBy ?? "",
      updatedAt: t.updatedAt ? t.updatedAt.replace("T", " ").slice(0, 16) : "",
      updatedBy: t.updatedBy ?? "",
      completed: t.completed ?? "",
      blockedReason: t.blockedReason ?? "",
      carriedFrom: t.carriedFrom ?? "",
      description: t.description ?? "",
      notes: t.notes ?? "",
    })),
  );
  const head = ws.getRow(1);
  head.font = { bold: true };
  head.alignment = { vertical: "middle" };
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };

  const log = wb.addWorksheet("Activity", { views: [{ state: "frozen", ySplit: 1 }] });
  log.columns = [
    { header: "Code", key: "id", width: 10 },
    { header: "Title", key: "title", width: 40 },
    { header: "When", key: "when", width: 18 },
    { header: "What happened", key: "text", width: 60 },
    { header: "By", key: "by", width: 20 },
  ];
  log.addRows(items.flatMap((t) => (t.activity ?? []).map((a) => ({ id: t.id, title: t.title, when: (a.at ?? a.date ?? "").replace("T", " ").slice(0, 16), text: a.text, by: a.by ?? "" }))));
  log.getRow(1).font = { bold: true };
  log.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 5 } };

  const buffer = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buffer], { type: XLSX_TYPE }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${sprint.name.replace(/[^\w-]+/g, "-").toLowerCase()}-tasks-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { incomplete };
}
