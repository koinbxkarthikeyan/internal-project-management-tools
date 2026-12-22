/**
 * What each kind of signed-in account can do, written to the person it is shown to (the guide shows a person only their own kind). `✓` means yes; other text says how. A thing the
 * kind cannot do has no entry at all, so it is not shown. The rows follow the app's own permission rules (the data layer and the screens).
 */
export type Kind = "super" | "admin" | "qa" | "member";
const Y = "✓";

export const ACCESS: readonly { what: string; by: Partial<Record<Kind, string>> }[] = [
  { what: "Pages in your menu", by: { super: "Every page", admin: "Every page except the data backup and the audit log", member: "My Overview, Log Work Sprint, Your Logged Work, My Task, Work Chat, Settings and Workflow Guide", qa: "My Overview, Log Work Sprint, Your Logged Work, My Task, Work Chat, QA Workspace, Settings and Workflow Guide" } },
  { what: "Create, edit, hide and delete tasks", by: { super: Y, admin: Y } },
  { what: "Choose the Lead and Team Members of a task", by: { super: Y, admin: Y } },
  { what: "Plan, start and close sprints; move tasks between them", by: { super: Y, admin: Y } },
  { what: "Owners and Bulk Upload", by: { super: Y, admin: Y } },
  { what: "Add people", by: { super: Y, admin: Y } },
  { what: "Edit, disable or delete other people; enable or disable an Admin", by: { super: Y } },
  { what: "Set To Do, In progress and Ready for QA on a task", by: { super: Y, admin: Y, member: "On your own tasks", qa: "On your own tasks" } },
  { what: "Set Testing and Done on a task", by: { super: Y, admin: Y, qa: "On tasks that are Ready for QA" } },
  { what: "Set Done on a task or Subtask that is in Testing", by: { super: Y, admin: Y, qa: Y, member: "If you are its Lead or assigned to it" } },
  { what: "Create a Subtask", by: { super: Y, admin: Y, qa: Y, member: "On a task that is with QA" } },
  { what: "Change a Subtask's assignees and priority", by: { super: Y, admin: Y, qa: "On a Subtask you created", member: "On a Subtask you created" } },
  { what: "Change a Subtask's title and description", by: { super: "On a Subtask you created", admin: "On a Subtask you created", qa: "On a Subtask you created", member: "On a Subtask you created" } },
  { what: "Send a task back to the developer", by: { super: Y, admin: Y, qa: Y } },
  { what: "Reopen a Done task", by: { super: Y, admin: Y, qa: Y, member: "Only if you are the task's Lead" } },
  { what: "Log your own hours", by: { super: Y, admin: Y, qa: Y, member: Y } },
  { what: "Read logged hours (Team Work Details)", by: { super: "Everyone's", admin: "Everyone's", qa: "Your own only", member: "Your own only" } },
  { what: "Data backup and the audit log", by: { super: Y } },
];
