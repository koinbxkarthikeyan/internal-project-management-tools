/**
 * What the guide says about the parts of the app that are not workflow steps: the actions each kind of account has, the windows (pop-ups)
 * the app opens, the messages it shows, and one line per page. The wording of the messages is copied from the app. The guide only
 * filters what is shown (presentation); the app's own checks decide what a person may really do.
 */
export type Kind = "Super Admin" | "Admin" | "User";

/** What this kind of account can do. A line lists the kinds that have it. */
export const ACTIONS: { text: string; kinds: readonly Kind[]; /** What to show instead of a tick, for an account that has it only in part. */ notes?: Partial<Record<Kind, string>> }[] = [
  { text: "See your tasks, move them across the board and set their status", kinds: ["Super Admin", "Admin", "User"], notes: { User: "Your own" } },
  { text: "Log the hours you worked, add your leave, and correct your entries", kinds: ["Super Admin", "Admin", "User"], notes: { "Super Admin": "Your own", Admin: "Your own", User: "Your own" } },
  { text: "Change your name, your password and the theme in Settings", kinds: ["Super Admin", "Admin", "User"] },
  { text: "See the whole backlog and every sprint, and search any task", kinds: ["Super Admin", "Admin"] },
  { text: "Create and edit backlog items, owners, PODs and sprints", kinds: ["Super Admin", "Admin"] },
  { text: "Start, plan and close sprints, and download a sprint as Excel", kinds: ["Super Admin", "Admin"] },
  { text: "Read logged hours (Team Work Details)", kinds: ["Super Admin", "Admin"], notes: { "Super Admin": "Everyone's", Admin: "Everyone's" } },
  { text: "Add team members and upload many tasks, owners or members at once", kinds: ["Super Admin", "Admin"] },
  { text: "Edit, disable or delete accounts, and change roles", kinds: ["Super Admin"] },
];

export type Popup = { name: string; opens: string; asks: string; buttons: string; kinds: readonly Kind[] };
const ALL: readonly Kind[] = ["Super Admin", "Admin", "User"];
const ADMINS: readonly Kind[] = ["Super Admin", "Admin"];
export const POPUPS: Popup[] = [
  { name: "Task details", opens: "You click a task in a list or board, or press Ctrl F on an opened task", asks: "Status, dates and, for a Lead, the people. A reason is asked for Blocked or On hold", buttons: "Save changes, Close (×)", kinds: ALL },
  { name: "Work entry details", opens: "You open an entry on Your Logged Work", asks: "Nothing: it is for reading", buttons: "Close (×)", kinds: ALL },
  { name: "Keyboard shortcuts", opens: "You press ? or use the keyboard button at the top of the sidebar", asks: "Nothing: it lists the keys for your role", buttons: "Close (×)", kinds: ALL },
  { name: "Create backlog", opens: "Create backlog, or the B key", asks: "Title, type, priority, owner, lead, sprint and dates", buttons: "Create backlog, Close (×)", kinds: ADMINS },
  { name: "Edit backlog", opens: "Edit on a backlog item", asks: "The same fields as Create backlog, plus status", buttons: "Save, Close (×)", kinds: ADMINS },
  { name: "Plan New Sprint", opens: "Plan New Sprint on the Sprint plan page, or the S key", asks: "Name, start date and goal", buttons: "Create sprint, Close (×)", kinds: ADMINS },
  { name: "Close sprint", opens: "Close sprint on the running sprint", asks: "A confirmation: unfinished tasks move to the next sprint", buttons: "Confirm Close Sprint, Close (×)", kinds: ADMINS },
  { name: "Create POD", opens: "Create POD on Owners", asks: "A name for the group of people", buttons: "Create POD, Close (×)", kinds: ADMINS },
  { name: "Edit owner", opens: "Edit on an owner", asks: "Name, role and team", buttons: "Save, Close (×)", kinds: ADMINS },
  { name: "Search tasks", opens: "You press / on a page with a search box", asks: "Words from a task's title or code", buttons: "Close (×)", kinds: ADMINS },
  { name: "Import from Excel", opens: "Upload Excel on Bulk upload, or the U key", asks: "An Excel file shaped like the template", buttons: "Import, Close (×)", kinds: ADMINS },
  { name: "Confirm upload", opens: "Upload on Bulk upload", asks: "A check of how many rows will be saved", buttons: "Confirm, Close (×)", kinds: ADMINS },
];

export type Problem = { text: string; why: string; todo: string; level: "error" | "warning"; kinds: readonly Kind[] };
export const PROBLEMS: { group: string; items: Problem[] }[] = [
  {
    group: "Your account",
    items: [
      { text: "Enter your current password.", why: "The Current password box is empty.", todo: "Type your current password, then try again.", level: "error", kinds: ALL },
      { text: "New password and confirm password do not match.", why: "The two new-password boxes differ.", todo: "Type the same new password in both boxes.", level: "error", kinds: ALL },
      { text: "New password must be different from the current password.", why: "The new password is the one you already use.", todo: "Choose a different password.", level: "error", kinds: ALL },
      { text: "Choose a password different from the initial password.", why: "You tried to keep the password you were given.", todo: "Choose your own password.", level: "error", kinds: ALL },
      { text: "Password changed successfully. Please log in with your new password.", why: "The change was saved. You are signed out on purpose.", todo: "Sign in with the new password.", level: "warning", kinds: ALL },
    ],
  },
  {
    group: "Loading a page",
    items: [
      { text: "Couldn't load your backlog", why: "The server did not answer, or refused the request.", todo: "Press Try again. If it keeps failing, check your connection or tell an Admin.", level: "error", kinds: ADMINS },
      { text: "Couldn't load your sprint", why: "Your sprint's hours could not be read.", todo: "Press Try again.", level: "error", kinds: ALL },
      { text: "Couldn't load your tasks", why: "Your task lists could not be read.", todo: "Press Try again.", level: "error", kinds: ALL },
      { text: "Couldn't load your logged work", why: "Your logged hours could not be read. Nothing was lost.", todo: "Press Try again.", level: "error", kinds: ALL },
      { text: "Couldn't load your overview", why: "Your overview's data could not be read.", todo: "Press Try again.", level: "error", kinds: ALL },
      { text: "Couldn't load everyone's work. Showing only yours.", why: "The team view was not available, so other people's hours are missing.", todo: "Reload later. Your own hours are correct.", level: "warning", kinds: ALL },
      { text: "Couldn't load users", why: "The Team Members list could not be read.", todo: "Press Try again.", level: "error", kinds: ADMINS },
    ],
  },
  {
    group: "Saving",
    items: [
      { text: "Couldn't save. Please try again.", why: "The server did not accept the change. Nothing was saved.", todo: "Try again. Your entries are still in the form.", level: "error", kinds: ALL },
      { text: "Couldn't create the sprint. Please try again.", why: "The sprint was not created.", todo: "Check the name and dates, then try again.", level: "error", kinds: ADMINS },
      { text: "A task can't be moved into a closed sprint.", why: "A closed sprint is read only.", todo: "Move it to the running or a planned sprint.", level: "error", kinds: ADMINS },
      { text: "Complete at least one row.", why: "Every row on Bulk upload is empty.", todo: "Fill in a row, then upload.", level: "warning", kinds: ADMINS },
      { text: "Couldn't save the draft in this browser. Your entries are still here.", why: "This browser would not store your draft.", todo: "Upload before you close the page.", level: "warning", kinds: ADMINS },
      { text: "The Excel file couldn't be made. Try again.", why: "The Excel download failed.", todo: "Press Download Excel again.", level: "error", kinds: ADMINS },
    ],
  },
];

/** One line per page: what it is for. A card appears only for pages this account can open. */
export const PAGE_INFO: Record<string, { what: string; does: string[] }> = {
  "/overview": { what: "The state of the backlog at a glance, or your own work.", does: ["Status and priority counts", "Upcoming expected dates", "Search for any page with Ctrl K, with Pinned and Recent pages"] },
  "/all-items": { what: "Every backlog item with its type, priority, status and owner.", does: ["Search and filter", "Create and edit items", "Hide an item without deleting it"] },
  "/sprint-plan": { what: "Plan the sprints and order their tasks.", does: ["Start and close a sprint", "Drag tasks between sprints and the Backlog", "Download a sprint as Excel"] },
  "/completed": { what: "Tasks that are done.", does: ["Browse finished work", "Open any task's details"] },
  "/owners-sprints": { what: "The people tasks belong to and their groups (PODs). Sprints are planned on Sprint plan.", does: ["Add and edit owners", "Create PODs", "Hide a POD you do not use"] },
  "/my-sprint": { what: "Log the hours you worked.", does: ["Pick the sprint and tasks", "Add your leave", "See your hours against the plan"] },
  "/my-sprint/logged": { what: "Everything you have logged.", does: ["Correct or remove an entry", "Filter by sprint"] },
  "/my-sprint/team": { what: "Everyone's logged hours (Admins).", does: ["See who logged what", "Spot gaps early"] },
  "/my-task": { what: "The tasks you do, lead or can pick up.", does: ["List or board view", "Move a task's status", "Give a reason for Blocked or On hold"] },
  "/users": { what: "Team Members: the people who can sign in (Admins).", does: ["Add a team member", "Filter by team, role or access", "Super Admin: edit, disable or delete"] },
  "/bulk-upload": { what: "Add many items, owners or members at once (Admins).", does: ["Type rows or upload Excel", "Download the template", "See which rows failed and why"] },
  "/settings": { what: "Your account.", does: ["Change your name", "Change your password", "Choose Light, Dark or System"] },
  "/guide": { what: "This guide.", does: ["Follow the workflow step by step", "Look up a window, a message or a page"] },
};

export type Mark = { text: string; kinds?: readonly Kind[] };
/**
 * What each numbered marker on a screenshot points at, in the order the markers are numbered. The markers themselves are drawn into the desktop picture
 * when it is captured, at the real position of each control; the phone and tablet pictures have none. `kinds` limits an entry to those accounts (the
 * Team Member picture is a different page layout), and a step with no entry here has no markers.
 */
export const MARKS: Record<string, Mark[]> = {
  access: [
    { text: "Your account card: open it for Settings, theme and Sign Out." },
    { text: "Appearance: Light, Dark or System. It applies at once." },
    { text: "Change password: your current password, then the new one twice." },
  ],
  setup: [
    { text: "Add Team Member: opens the form for a new account.", kinds: ["Super Admin", "Admin"] },
    { text: "Search and filters: find a person by name, email, team or access." },
    { text: "Actions menu (⋯): Admins have it on their own row; the Super Admin has it on every row, to edit, disable or delete.", kinds: ["Super Admin", "Admin"] },
  ],
  backlog: [
    { text: "Create backlog (or press B): opens the form for a new task." },
    { text: "Status cards: how many tasks are To Do, In progress, Blocked, On hold and Done. Click one to filter." },
    { text: "Search and filters: by title, owner, priority, sprint and more." },
    { text: "A task row: type, priority, status, sprint, owner and expected date. Click it to open the task." },
  ],
  sprint: [
    { text: "Tabs: the running sprint, sprints to plan, and closed ones." },
    { text: "Close sprint: finishes the sprint. Unfinished tasks move to the next one." },
    { text: "Download Excel: a Sprint Report sheet (task, lead, status, planned date, business deadline, sprint range), then the summary, every task field and the activity." },
    { text: "Tasks in the sprint: drag a row to reorder it, or onto the Backlog to take it out." },
  ],
  work: [
    { text: "Tabs: tasks assigned to you, tasks you lead, and tasks nobody has taken.", kinds: ["Super Admin", "Admin", "User"] },
    { text: "Search (press /) and filters for status, priority and assignee." },
    { text: "List or Board: the board lets you drag a task to a new status." },
    { text: "The arrow (or a click on the row) opens the task's details under it." },
  ],
  log: [
    { text: "Sprint: pick the sprint you worked in. The running sprint is chosen for you." },
    { text: "Leave dates: your own leave and the common holidays. They count as 0-hour days." },
    { text: "Hours bar: what you have logged against what is expected so far in the sprint." },
    { text: "Tick the tasks you worked on. \"Something else\" is for reviews and meetings." },
    { text: "Hours in total: set the dates and hours; the quick buttons below fill common spans." },
    { text: "Add to my sprint: saves the entry. It then appears on Your Logged Work." },
  ],
  review: [
    { text: "Greeting and shortcut to your tasks.", kinds: ["Super Admin", "Admin"] },
    { text: "Search for any page (Ctrl K). Star a page to pin it; recent pages appear beside it.", kinds: ["Super Admin", "Admin"] },
    { text: "Counts: tasks by status, across every sprint.", kinds: ["Super Admin", "Admin"] },
    { text: "Charts: tasks by status and priority.", kinds: ["Super Admin", "Admin"] },
    { text: "Greeting and shortcut to your tasks.", kinds: ["User"] },
    { text: "Search for any page (Ctrl K). Star a page to pin it; recent pages appear beside it.", kinds: ["User"] },
    { text: "Your numbers: assigned tasks, what is overdue, your logged hours and the sprint's remaining hours.", kinds: ["User"] },
    { text: "Sprint analysis: the sprint's progress against your planned and logged hours.", kinds: ["User"] },
  ],
};
