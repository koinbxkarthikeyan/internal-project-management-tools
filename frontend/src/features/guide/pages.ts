import { MESSAGES_HREF, MY_TASK_HREF, OVERVIEW_HREF, READY_FOR_QA_HREF, WORK_HREF, WORK_LOGGED_HREF, WORK_TEAM_HREF } from "@/constants/work";

/** What one page looks like to one kind of person: its name there, a line on what it is for, the things to do on it, and a picture (served by the backend, see guideImage.ts). */
export type Variant = { title: string; text: string; points: string[]; image: string };
/** The page's description for each kind of viewer; `member` and `qa` are only given where the page looks or reads differently for them (everyone else sees `admin`). */
export type PageGuide = { href: string; admin: Variant; member?: Variant; qa?: Variant };
export type Viewer = "admin" | "qa" | "member";

/** The pictures are of a demo copy of the app with made-up people and tasks. */
export const PAGE_GUIDES: readonly PageGuide[] = [
  {
    href: OVERVIEW_HREF,
    admin: { title: "Overview", text: "The health of all the work in one place.", points: ["The cards count tasks by status. Click one to open that list.", "The bars show tasks by status and by priority.", "Upcoming Expected ETAs show what is due soon.", "Use the page finder to jump to any page."], image: "overview.webp" },
    member: { title: "My Overview", text: "Your own tasks, sprint and hours at a glance.", points: ["See how many tasks are yours, done, in progress or late.", "See the hours you logged and what is left in the sprint.", "Press \"What are you working on today?\" to log your hours."], image: "member-overview.webp" },
  },
  {
    href: "/all-items",
    admin: { title: "Backlog items", text: "Every task, in the Backlog and in every sprint.", points: ["Click a status card to filter the list.", "Search by title, owner or the person assigned.", "Use Create backlog to add a task. Click a row to edit it.", "The \"…\" menu hides or deletes a task."], image: "backlog.webp" },
  },
  {
    href: "/sprint-plan",
    admin: { title: "Sprint plan", text: "Plan sprints and move tasks between them.", points: ["Active, Plan and Close tabs hold the sprints.", "Drag a task onto a sprint or the Backlog to move it.", "Plan New Sprint sets the name, dates and goal.", "Close a sprint to carry its open tasks forward."], image: "sprint-plan.webp" },
  },
  {
    href: READY_FOR_QA_HREF,
    admin: { title: "QA Workspace", text: "Tasks handed to QA, from Ready for QA to Done.", points: ["Switch between a list and a board.", "Open a task to see its Subtasks and its Work Chat.", "Create Subtask adds a problem QA found.", "Reopen sends a Done task back."], image: "qa-workspace.webp" },
    qa: { title: "QA Workspace", text: "Your queue: the tasks developers handed to QA.", points: ["Set a task to Testing when you start.", "Create a Subtask for each problem you find.", "Close the Subtasks as they are fixed, then mark the task Done.", "Send a task back with a reason if it is not ready."], image: "qa-qa-workspace.webp" },
  },
  {
    href: "/completed",
    admin: { title: "Done", text: "The tasks that are finished.", points: ["Search and filter finished work.", "Open a task to read its history.", "Reopen one with a reason if it needs more work."], image: "done.webp" },
  },
  {
    href: "/owners-sprints",
    admin: { title: "Owners", text: "The people or groups tasks are filed under.", points: ["See how many tasks each owner has in each sprint.", "Create Owner adds one. The \"…\" menu edits it.", "Filter by team or role."], image: "owners.webp" },
  },
  {
    href: WORK_HREF,
    admin: { title: "Log Work Sprint", text: "Tell the team what you work on and for how long.", points: ["Pick the days, the kind of work and the hours.", "Link the tasks you worked on.", "The bars show the hours planned for the sprint."], image: "log-work.webp" },
    member: { title: "Log Work Sprint", text: "Tell the team what you work on and for how long.", points: ["Pick the days, the kind of work and the hours.", "Link the tasks you worked on.", "The bars show the hours planned for the sprint."], image: "member-log-work.webp" },
  },
  {
    href: WORK_TEAM_HREF,
    admin: { title: "Team Work Details", text: "What the whole team logged, person by person.", points: ["See who worked on what and for how many hours.", "Filter by sprint, team or person."], image: "team-work.webp" },
  },
  {
    href: WORK_LOGGED_HREF,
    admin: { title: "Your Logged Work", text: "The hours you already logged.", points: ["See your entries by sprint.", "Edit or remove an entry that is wrong."], image: "logged-work.webp" },
    member: { title: "Your Logged Work", text: "The hours you already logged.", points: ["See your entries by sprint.", "Edit or remove an entry that is wrong."], image: "member-logged-work.webp" },
  },
  {
    href: MY_TASK_HREF,
    admin: { title: "My Task", text: "Your tasks and your Subtasks, as a board or a list.", points: ["My Tasks are the ones you are assigned to.", "My Lead Tasks are the ones you lead.", "Drag a card to change its status.", "Open the arrow on a card for its Work Chat and Subtasks."], image: "my-task.webp" },
    qa: { title: "My Task", text: "Your tasks and your Subtasks, as a board or a list.", points: ["My Tasks are the ones you are assigned to.", "Drag a card to change its status.", "Open the arrow on a card for its Work Chat and Subtasks."], image: "qa-my-task.webp" },
  },
  {
    href: MESSAGES_HREF,
    admin: { title: "Work Chat", text: "Talk with the team, one to one or about a task.", points: ["Pick a person or a task on the left.", "Type @ to mention someone.", "Add files, photos, voice notes or code with the buttons under the box."], image: "messages.webp" },
    member: { title: "Work Chat", text: "Talk with the team, one to one or about a task.", points: ["Pick a person or a task on the left.", "Type @ to mention someone.", "Add files, photos, voice notes or code with the buttons under the box."], image: "member-messages.webp" },
  },
  {
    href: "/users",
    admin: { title: "Team Members", text: "Add and manage the people who can sign in.", points: ["Add Team Member creates an account. The first password must be changed at sign-in.", "Filter by team, role or access.", "Manage teams adds, renames or deletes a team."], image: "team-members.webp" },
  },
  {
    href: "/bulk-upload",
    admin: { title: "Bulk Upload", text: "Add many tasks, owners or people from one Excel file.", points: ["Download the template, fill it in and upload it.", "Fix any row marked red, then upload.", "Or type the rows straight into the table."], image: "bulk-upload.webp" },
  },
  {
    href: "/settings",
    admin: { title: "Settings", text: "Your name, your password and the app's data.", points: ["Change your name and password.", "Only the Super Admin sees the data backup and the audit log."], image: "settings.webp" },
    member: { title: "Settings", text: "Your name and your password.", points: ["Change your name.", "Change your password. Choose a long one nobody can guess."], image: "member-settings.webp" },
  },
];

/** The pages a viewer reads about, for the pages they can open (`allowed` says which), each in the form that viewer sees. */
export function guidesFor(viewer: Viewer, allowed: (href: string) => boolean): { href: string; v: Variant }[] {
  return PAGE_GUIDES.filter((p) => allowed(p.href)).map((p) => ({ href: p.href, v: (viewer === "qa" ? p.qa : viewer === "member" ? p.member : undefined) ?? (viewer === "qa" ? p.member : undefined) ?? p.admin }));
}

/** The picture of a page as the viewer sees it, for the flow charts' boxes (nothing for a step without a page). */
export function imageFor(viewer: Viewer, href: string): string | undefined {
  const p = PAGE_GUIDES.find((g) => g.href === href);
  return p ? ((viewer === "qa" ? p.qa ?? p.member : viewer === "member" ? p.member : undefined) ?? p.admin).image : undefined;
}
