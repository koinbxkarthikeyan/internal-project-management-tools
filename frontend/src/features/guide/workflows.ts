/**
 * The task and QA workflows, each as a short document: where to go, who can do it, the steps (with a real screenshot, the buttons and fields numbered in red), what happens
 * afterwards and what the other roles see. Only what the app really does is written here; the pictures are of a demo copy of the app with made-up people and tasks.
 */
/** Who a piece of the guide is for: admins (Super Admin and enabled Admin), QA people (the QA team) and everyone else (a normal user). The guide shows a person only their own. */
export type Audience = "admin" | "qa" | "member";
export type WStep = { title: string; text: string; image?: string; /** Shown only to these viewers (everyone who sees the workflow, when left out). */ for?: readonly Audience[] };
export type Workflow = {
  id: string;
  group: "task" | "qa";
  title: string;
  where: string | Readonly<Record<Audience, string>>;
  /** The viewers this workflow is written for: anyone else never gets it. */
  audience: readonly Audience[];
  steps: readonly WStep[];
  result: string;
  next?: string;
  /** Short notes for particular viewers (what they can and cannot do here); a viewer only gets the notes marked for them. */
  notes: readonly { for: readonly Audience[]; text: string }[];
};

export const WORKFLOWS: readonly Workflow[] = [
  // ------------------------------------------------------------------ tasks
  {
    id: "t-create",
    group: "task",
    title: "Create a task",
    where: "Backlog items → Create backlog (also in the sidebar, or press B)",
    audience: ["admin"],
    steps: [
      { title: "Press Create backlog", text: "The blue button at the top right of Backlog items. The same button is in the sidebar.", image: "a-bk-button.webp" },
      { title: "Fill in the form", text: "1 Owner, 2 Title, 3 Type (Feature, Enhancement, Task, Bug or Tech Debt), 4 Sprint (a sprint, or Backlog), 5 Lead, 6 Team Members. Priority, Description, Expected ETA and Notes are optional. Fields with a star are required.", image: "a-bk-form.webp" },
      { title: "Press Save backlog (7)", text: "If a required field is empty it turns red and a message names it. The check mark and the name on the button turn green as you fill the form in." },
    ],
    result: "The task is saved with the next BLG number. It shows in Backlog items, and on Sprint plan in the sprint you chose. The Lead and Team Members get an \"assigned you\" notification and see it on My Task.",
    next: "Choose who works on it, or plan it into a sprint.",
    notes: [
      { for: ["admin"], text: "Bulk Upload adds many tasks at once from an Excel file of up to 500 rows." },
    ],
  },
  {
    id: "t-view",
    group: "task",
    title: "View a task's details",
    where: { admin: "My Task, QA Workspace, Backlog items or Done", qa: "My Task or QA Workspace", member: "My Task" },
    audience: ["admin","qa","member"],
    steps: [
      { title: "Find the task", text: "On My Task, 1 the arrow on a card opens its Work Chat and Subtasks without leaving the page. 2 Click the title to open the task.", image: "u-open-card.webp" },
      { title: "Read the task page", text: "1 The status, 2 the Hand to QA button, 3 the Developer ETA, and 4 the task's Work Chat. A task with Subtasks lists them under the details.", image: "u-task.webp" },
    ],
    result: "You see the owner, type, sprint, Expected ETA, Lead, Team Members, its Subtasks and its conversation.",
    notes: [
      { for: ["admin"], text: "You see every task. You can also open a task from Backlog items (an edit form) and from Done (a details and history window)." },
      { for: ["member"], text: "You see only the tasks you are the Lead of or assigned to." },
      { for: ["qa"], text: "You also see the tasks that are with QA on QA Workspace, as well as your own." },
    ],
  },
  {
    id: "t-edit",
    group: "task",
    title: "Edit, hide or delete a task",
    where: "Backlog items",
    audience: ["admin"],
    steps: [
      { title: "Find the row", text: "1 Click the task's row to open its form. 2 The \"…\" menu on the row hides or deletes it.", image: "a-bk-row.webp" },
      { title: "Change what you need", text: "1 Title, 2 Status, 3 Sprint and the other fields. 4 Press Save backlog. The button stays off until something has changed.", image: "a-bk-edit.webp" },
    ],
    result: "The change is saved and written to the task's history. People on the task are told about a new status, a new sprint or a new assignee.",
    next: "Hide moves a task to the Hidden tab; Delete removes it for good.",
    notes: [
      { for: ["admin"], text: "A task of a closed sprint opens as a read-only View, and cannot be hidden or deleted." },
    ],
  },
  {
    id: "t-assign",
    group: "task",
    title: "Assign, unassign and set the Lead",
    where: "Backlog items → Create backlog or edit a task",
    audience: ["admin"],
    steps: [
      { title: "Open the form", text: "Create a task, or click a task's row to edit it." },
      { title: "Pick the Lead", text: "The Lead is one person. Type to search, or pick from the list.", image: "a-bk-lead.webp" },
      { title: "Tick the Team Members", text: "Tick a name to assign the person; tick it again to take them off. Your own name is first, marked (you). Admins can add a new team member from the list.", image: "a-bk-people.webp" },
      { title: "Save backlog", text: "The assignment is saved with the rest of the form." },
    ],
    result: "New people get an \"assigned you\" notification and see the task on My Task (My Tasks, or My Lead Tasks for the Lead). People taken off no longer see it there; a reassignment is announced as \"reassigned\".",
    notes: [],
  },
  {
    id: "t-status",
    group: "task",
    title: "Change a task's status",
    where: "My Task → open the task, or drag a card on the board",
    audience: ["admin","qa","member"],
    steps: [
      { title: "Open the task", text: "Click its card on My Task. The status is the box at the top of the details (1).", image: "u-task.webp" },
      { title: "Choose the new status", text: "Pick the new status from the list. The note under this workflow says which ones you can choose.", image: "u-status.webp" },
      { title: "Write the comment and save", text: "Every status change carries a short comment. Press Save status." },
      { title: "Or drag the card", text: "On the board, drag a card to another column (1 to 2). It asks for the same comment first.", image: "u-board.webp" },
    ],
    result: "The status changes and the people following the task are told. Moving a task to Ready for QA also notifies the QA team and sets its Ready for QA date. The comment shows in the task's Work Chat.",
    notes: [
      { for: ["member"], text: "You can pick To Do, In progress or Ready for QA. Testing, Blocked, On hold and Done are not offered." },
      { for: ["qa"], text: "You can pick To Do, In progress and Ready for QA, and on tasks that are Ready for QA also Testing and Done (see the QA workflows)." },
      { for: ["admin"], text: "You can pick every status, including Done, Blocked and On hold. Done is not offered while nobody is assigned to the task or Subtask. A task in the Backlog can only be To Do, On hold or Blocked, until it is in a sprint." },
    ],
  },
  {
    id: "t-comments",
    group: "task",
    title: "Comment on a task",
    where: "The task page → Work Chat (also Work Chat in the menu)",
    audience: ["admin","qa","member"],
    steps: [
      { title: "Open the task and find the message box", text: "The task's Work Chat is at the bottom of the task page.", image: "u-chat.webp" },
      { title: "Type and press Enter", text: "Shift + Enter starts a new line. Type @ to mention someone. The + button adds photos, video, voice, documents or a code snippet." },
    ],
    result: "The message shows in the task's chat and in Work Chat under the task. People you mention, and the people on the task, get a notification.",
    notes: [],
  },
  {
    id: "t-history",
    group: "task",
    title: "Read a task's history",
    where: "Done → click a task, or View on a task of a closed sprint",
    audience: ["admin"],
    steps: [
      { title: "Open the task's details window", text: "It lists the task's details, the hours logged against it (Contribution) and a Sprint timeline: each sprint it was in, the work logged there and what happened to it (status changes, reopens).", image: "a-history.webp" },
    ],
    result: "You read who did what and when. A Subtask has its own Activity tab on its page.",
    notes: [
      { for: ["admin"], text: "Tasks of a closed sprint are read-only: they open as View, and their history stays as it was when the sprint closed." },
    ],
  },
  {
    id: "t-move",
    group: "task",
    title: "Move a task from the Backlog to a sprint, or between sprints",
    where: "Sprint plan",
    audience: ["admin"],
    steps: [
      { title: "Drag the row", text: "Hold the row by its grip (2) and drop it on another sprint or on the Backlog (1). On a phone, press and hold the row first.", image: "a-sprintplan.webp" },
      { title: "Or change the Sprint field", text: "Open the task from Backlog items and pick another sprint, or Backlog, in the Sprint field. Then press Save backlog.", image: "a-bk-sprint-list.webp" },
    ],
    result: "The task moves at once. The people following it get a \"sprint changed\" notification. A task that was carried over keeps a line for every sprint it has been in.",
    notes: [],
  },
  {
    id: "t-log",
    group: "task",
    title: "Log work against a task",
    where: "Log Work Sprint (in the Work & Team menu)",
    audience: ["admin","qa","member"],
    steps: [
      { title: "Tick the tasks you worked on", text: "1 Tick one or more tasks, or write other work (a review, a meeting).", image: "u-logwork.webp" },
      { title: "Choose the kind of work, the days and the hours", text: "2 Pick the kind of work. 3 Set the days and the hours. Then add the entry." },
    ],
    result: "The entry shows under Your Logged Work, counts in the task's Contribution and appears in Team Work Details.",
    notes: [
      { for: ["admin"], text: "Team Work Details shows everyone's hours, with charts for the person you pick." },
      { for: ["qa","member"], text: "You see your own hours." },
    ],
  },
  {
    id: "t-handoff",
    group: "task",
    title: "Hand a task to QA",
    where: "The task page",
    audience: ["admin","qa","member"],
    steps: [
      { title: "Press Hand to QA", text: "The button is on the task page while the work is with the developer. It is the same as setting the status to Ready for QA.", image: "u-hand-qa.webp" },
      { title: "Write the comment", text: "Say what was done and what to check." },
    ],
    result: "The task becomes Ready for QA, the QA team is notified and it appears on QA Workspace.",
    next: "QA tests it and reports any problem as a Subtask.",
    notes: [
      { for: ["admin","qa"], text: "You can also set Ready for QA yourself, and then take it from there." },
    ],
  },
  {
    id: "t-close",
    group: "task",
    title: "Close and reopen",
    where: "Sprint plan → Close sprint; Done → Reopen",
    audience: ["admin"],
    steps: [
      { title: "Close the sprint", text: "On Sprint plan press Close sprint. For each unfinished task choose 1 Carry over (to the next sprint), Move to Backlog or Mark Done. Then 2 Confirm Close Sprint.", image: "a-close-dialog.webp" },
      { title: "Reopen a finished task", text: "On Done press Reopen on the task's row (1).", image: "a-reopen-btn.webp" },
      { title: "Say why", text: "Write the reason if you like (1; it is optional) and press Reopen (2). The task goes back to the status it had before it was done; its Subtasks stay as they are.", image: "a-reopen-dialog.webp" },
    ],
    result: "Closing a sprint keeps its finished tasks and logged hours as history. A reopened task leaves the Done list and goes back to work; the history records who reopened it, when and why.",
    notes: [],
  },
  // --------------------------------------------------------------------- QA
  {
    id: "q-access",
    group: "qa",
    title: "Find the QA dashboard",
    where: "Sidebar → QA Workspace",
    audience: ["admin","qa"],
    steps: [
      { title: "Open QA Workspace", text: "1 In the sidebar. 2 The bell shows what changed.", image: "q-nav.webp" },
    ],
    result: "QA Workspace opens with the tasks that are with QA.",
    notes: [
      { for: ["admin"], text: "You see QA Workspace with every action QA has." },
    ],
  },
  {
    id: "q-visibility",
    group: "qa",
    title: "See the tasks that are with QA",
    where: "QA Workspace",
    audience: ["admin","qa"],
    steps: [
      { title: "Search and filter", text: "1 Search by task ID or title. 2 Filter by Status (also Priority, Team or Assignee). Click a column heading to sort.", image: "q-workspace.webp" },
      { title: "Read the list", text: "3 Each row is a task that is Ready for QA, Testing or Done: its ID, status, priority, who it is assigned to, their teams and how many Subtasks are done (for example 1/3). 4 Board switches to a column per status." },
      { title: "Or use the board", text: "Press Board (1) for a column per status. 2 Each column holds the tasks in that status. The board has no Status filter, because the columns already split by status.", image: "q-board.webp" },
    ],
    result: "You see only what needs QA, in the order and the filters you chose.",
    notes: [],
  },
  {
    id: "q-status",
    group: "qa",
    title: "Update a task's status (Testing, Done)",
    where: "The task page, or the QA Workspace board",
    audience: ["admin","qa"],
    steps: [
      { title: "Open the task for testing", text: "A task that is Ready for QA shows an Open for testing button (1) next to its status (2).", image: "q-open-testing.webp" },
      { title: "Write what you will test", text: "The window asks for a comment (1), as every status change does. Press Open (2).", image: "q-open-testing-dialog.webp" },
      { title: "Or drag the card on the board", text: "On the QA Workspace board drag the task from Ready for QA to Testing, or to Done to close it. The same kind of window asks for the comment (1); press the confirm button (2).", image: "q-drag-dialog.webp" },
    ],
    result: "The status changes to Testing (or Done), the people on the task are told, and a Done task goes to the Done list.",
    next: "Create Subtasks for the problems you find; when they are fixed and checked, finish the task.",
    notes: [
      { for: ["admin"], text: "You can set any status from the task's form or page." },
      { for: ["admin","qa"], text: "A Done task shows Reopen to you." },
    ],
  },
  {
    id: "q-ticket-create",
    group: "qa",
    title: "Create a Subtask (report a bug or issue)",
    where: { admin: "QA Workspace → Create Subtask on a task that is Ready for QA or Testing", qa: "QA Workspace → Create Subtask on a task that is Ready for QA or Testing", member: "The task page → Create Subtask, on a task that is with QA" },
    audience: ["admin","qa","member"],
    steps: [
      { title: "Press Create Subtask", text: "On the task's row (1), or on its card, or on the task page.", image: "q-ticket-btn.webp", for: ["admin", "qa"] },
      { title: "Press Create Subtask", text: "On the task page, in the Subtasks list (3). The button shows only on a task that is with QA.", image: "q-task.webp", for: ["member"] },
      { title: "Fill in the form", text: "1 Title (required), 2 Description with images and @ mentions, 3 Priority, 4 Status, 5 Assignees (who fixes it).", image: "q-ticket-form.webp" },
      { title: "Press Save Subtask (6)", text: "The Assignees field may already hold a name: a developer who creates a Subtask starts as its assignee." },
    ],
    result: "The Subtask gets the next TKT number and shows under the task. A QA member's first Subtask moves the task to Testing. The people assigned are notified and see it on their My Task.",
    next: "The developer fixes it and hands it back.",
    notes: [],
  },
  {
    id: "q-tickets",
    group: "qa",
    title: "View and manage Subtasks",
    where: "The task page → Subtasks, then the Subtask's page",
    audience: ["admin","qa","member"],
    steps: [
      { title: "See the Subtasks of a task", text: "2 The Subtasks list on the task page shows each Subtask with its status, priority and assignee. 3 Create Subtask adds another.", image: "q-task.webp" },
      { title: "Open a Subtask", text: "1 Status, 2 Assignee, 3 Priority, 4 Edit, 5 Work Chat and Activity tabs.", image: "q-ticket-page.webp" },
      { title: "Edit it", text: "Press Edit (the form opens on the page, not in a window). Change the Priority (1) and the Assignees, then Save changes (2). You can also click the priority or the people on a Subtask card to change them without opening the form.", image: "q-ticket-edit.webp" },
    ],
    result: "The Subtask is updated; a new assignee is notified; the change is listed in its Activity.",
    notes: [
      { for: ["admin","qa","member"], text: "On a Subtask you created you can edit the title, the description, the assignees, the priority and the images." },
      { for: ["admin"], text: "On other Subtasks you can edit the assignees, the priority and the images, but not the words." },
      { for: ["qa","member"], text: "On other Subtasks you read it and change its status where the rules allow." },
    ],
  },
  {
    id: "q-conversation",
    group: "qa",
    title: "Subtask comments and task discussions",
    where: "The Subtask page → Work Chat; the task page → Work Chat",
    audience: ["admin","qa","member"],
    steps: [
      { title: "Write in the Subtask's chat", text: "1 Type in the box and press Enter (or 2 the send button). Type @ to mention someone; the + button adds images and files.", image: "q-ticket-chat.webp" },
      { title: "Read the Activity", text: "The Activity tab (3) lists status, assignee and priority changes in order." },
    ],
    result: "The message shows under the Subtask and in Work Chat. People you mention and the people on the Subtask get a notification.",
    notes: [],
  },
  {
    id: "q-verify",
    group: "qa",
    title: "Verify a fix and finish the task",
    where: "The Subtask page, then the task page",
    audience: ["admin","qa"],
    steps: [
      { title: "The developer hands it back", text: "The Subtask is set to Ready for QA. It now shows a Send back to developer button for QA.", image: "q-sendback-btn.webp" },
      { title: "Check the fix", text: "If it works, set the Subtask's status to Done. QA may set any status.", image: "q-ticket-status.webp" },
      { title: "Or send it back", text: "Press Send back to developer, write what still needs fixing (required) and send it.", image: "q-sendback.webp" },
      { title: "Finish the task", text: "When every Subtask is Done, set the task to Done (see \"Update a task's status\"). A finished task or Subtask can be reopened with a reason (1).", image: "q-done.webp" },
    ],
    result: "A fixed Subtask is Done; a sent-back one returns to the developer with your reason. When all are Done the task can be Done.",
    notes: [
      { for: ["admin","qa"], text: "You see Reopen on finished tasks and Subtasks." },
    ],
  },
  {
    id: "q-bugs",
    group: "qa",
    title: "Report bugs and track issues",
    where: "Subtasks under a task; task type Bug",
    audience: ["admin","qa"],
    steps: [
      { title: "One Subtask per problem", text: "Each Subtask has its own number, priority, status, assignee, description with images, and conversation. Create Subtask is the bug report.", image: "q-ticket-form.webp" },
      { title: "Follow the progress", text: "On QA Workspace each task shows how many of its Subtasks are done (for example 1/3).", image: "q-workspace.webp" },
      { title: "A bug in the backlog", text: "When a bug is itself a piece of work, create a task and choose the type Bug.", image: "a-bk-form.webp", for: ["admin"] },
    ],
    result: "Open problems are visible on the task, on My Task and in Work Chat until they are Done.",
    notes: [],
  },
  {
    id: "q-notifications",
    group: "qa",
    title: "QA notifications",
    where: "The bell at the top of the page",
    audience: ["admin","qa","member"],
    steps: [
      { title: "Open the bell", text: "It lists what changed on the tasks and Subtasks you follow, with All, Unread and Read views. Click one to open it.", image: "q-bell.webp" },
    ],
    result: "You are told when: a task or Subtask is assigned to you or reassigned, a task changes status (a task that becomes Ready for QA notifies the QA team), a task changes sprint, or someone comments or mentions you.",
    notes: [],
  },
  {
    id: "q-permissions",
    group: "qa",
    title: "What QA can and cannot do",
    where: "Everywhere in the app",
    audience: ["qa"],
    steps: [
      { title: "QA can", text: "See the tasks that are with QA; open tasks for testing and mark them Done; create Subtasks; set any Subtask status; send work back to the developer; reopen finished work; comment; log their own hours." },
      { title: "QA cannot", text: "Create, edit or delete tasks; choose a task's Lead or Team Members; plan or close sprints; add or manage people; use Bulk Upload or Owners; read everyone's hours; use the data backup or the audit log. Those are for admins." },
    ],
    result: "The full comparison with the other roles is in Roles and access, above.",
    notes: [],
  },
];
