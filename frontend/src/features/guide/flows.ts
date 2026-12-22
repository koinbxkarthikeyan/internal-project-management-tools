import { MESSAGES_HREF, MY_TASK_HREF, OVERVIEW_HREF, READY_FOR_QA_HREF, WORK_HREF, WORK_LOGGED_HREF, WORK_TEAM_HREF } from "@/constants/work";

/** One box of a flow chart. `branches` are the side steps that can happen at that point (drawn under the box); `href` is the page where the step is done. */
export type Branch = { title: string; text: string; href?: string };
export type Step = { title: string; text: string; href?: string; /** A picture for a step that has no page of its own (the sign-in screen). */ image?: string; branches?: Branch[] };
/** A part of a role's flow (getting started, people, sprints…): its own short chart of steps, each with its own picture. */
export type Stage = { title: string; text: string; steps: Step[] };
/** A role's flow is a list of `stages` (the full, pictured flow) or, for the short ones, just `steps`. */
export type Flow = { id: string; label: string; intro: string; steps?: Step[]; stages?: Stage[] };

/** The guide: one chart per role, and one for how a task moves. The words are short and plain; the pages named are the real ones of the app. */
const BASE_FLOWS: readonly Flow[] = [
  {
    id: "task",
    label: "Task flow",
    intro: "How one task moves from idea to Done.",
    steps: [
      { title: "Create the task", text: "Add it to the Backlog or to a sprint, with an owner, a Lead and Team Members.", href: "/all-items", branches: [{ title: "Bulk Upload", text: "Add many tasks from one Excel file.", href: "/bulk-upload" }] },
      { title: "Plan it in a sprint", text: "Drag it from the Backlog into a sprint. It starts as To Do.", href: "/sprint-plan" },
      { title: "In progress", text: "The Lead or a Team Member starts work and sets the status.", href: MY_TASK_HREF, branches: [{ title: "Blocked or On hold", text: "Set when work cannot go on. Write why in the comment.", href: MY_TASK_HREF }] },
      { title: "Hand to QA", text: "When the work is ready, set Ready for QA. QA now owns the next steps.", image: "u-hand-qa.webp", href: READY_FOR_QA_HREF },
      { title: "Testing", text: "QA tests it. Each problem found becomes a Subtask under the task.", image: "q-open-testing.webp", href: READY_FOR_QA_HREF, branches: [{ title: "Subtasks", text: "The developer fixes each Subtask and hands it back to QA.", href: READY_FOR_QA_HREF }, { title: "Send back", text: "QA can send the task back to the developer with a reason.", href: READY_FOR_QA_HREF }] },
      { title: "Done", text: "QA or an admin marks it Done when every Subtask is closed.", href: "/completed", branches: [{ title: "Reopen", text: "A Done task can be reopened with a reason. It goes back one step.", href: "/completed" }] },
      { title: "Close the sprint", text: "Unfinished tasks are carried to the next sprint or the Backlog.", href: "/sprint-plan" },
    ],
  },
  {
    id: "super-admin",
    label: "Super Admin",
    intro: "Sets up the tracker, looks after the people and the data, and has every permission. Each part below is a short chart; every step has its picture.",
    stages: [
      {
        title: "Get started",
        text: "The first sign-in, your account and your menu.",
        steps: [
          { title: "Sign in", text: "The first time the app opens it asks you to create the Super Admin account. After that, sign in with your email and password.", image: "login.webp" },
          { title: "Your account", text: "Settings holds your name, your password and the colour theme.", image: "settings.webp", href: "/settings" },
          { title: "Backup and audit log", text: "Only you see these. Export a backup file or restore one, and read who changed roles, access and passwords.", image: "f-a-settings-backup.webp" },
          { title: "Find any page", text: "Type part of a page name in the Overview's search box. Click the star to pin a page.", image: "fn-ov-finder.webp", href: OVERVIEW_HREF },
        ],
      },
      {
        title: "People and teams",
        text: "Everyone who can sign in, and the teams they belong to.",
        steps: [
          { title: "Team Members", text: "Every account with its team, role, access status and last sign-in.", image: "team-members.webp", href: "/users" },
          { title: "Add a person", text: "Name, email, team, role and a first password. They must choose their own at the first sign-in.", image: "fn-tm-add.webp" },
          { title: "Edit, disable or delete", text: "The \"…\" menu on a row. Only you can edit or delete other people, and enable or disable an Admin.", image: "fn-tm-menu.webp" },
          { title: "Filter the list", text: "Search, or filter by team, role and access.", image: "f-a-filter-people.webp" },
          { title: "Manage teams", text: "Open Manage teams to add, rename or delete a team. A team can only go when nobody is in it.", image: "f-a-teams.webp" },
          { title: "Add many people", text: "On Bulk Upload pick the Team Member tab, fill the Excel template and upload it.", image: "fn-bu-tabs.webp", href: "/bulk-upload" },
        ],
      },
      {
        title: "Owners and sprints",
        text: "Who tasks are filed under, and when the work runs.",
        steps: [
          { title: "Owners", text: "The people or groups tasks are filed under, with their tasks in each sprint.", image: "owners.webp", href: "/owners-sprints" },
          { title: "Create an owner", text: "A name and a team.", image: "fn-ow-create.webp" },
          { title: "Edit an owner", text: "The \"…\" menu on a row. An owner is edited here, not deleted.", image: "f-a-owner-menu.webp" },
          { title: "Sprint plan", text: "The running sprint with its tasks, and the Backlog under it.", image: "sprint-plan.webp", href: "/sprint-plan" },
          { title: "Plan a sprint", text: "Plan New Sprint: a name, dates and a goal. Dates can't overlap another sprint.", image: "fn-sp-new.webp" },
          { title: "Start the next sprint", text: "Closing a sprint starts the next planned sprint today, or a new sprint when none is planned.", image: "f-a-start-sprint.webp" },
          { title: "Close the sprint", text: "The Close tab lists what was finished. Press Close sprint and choose what happens to each unfinished task.", image: "fn-sp-close.webp" },
          { title: "Carry the rest forward", text: "Each open task goes to the next sprint, to the Backlog, or is marked done.", image: "f-a-close-dialog.webp" },
        ],
      },
      {
        title: "Backlog",
        text: "Every task, in the Backlog and in every sprint.",
        steps: [
          { title: "Backlog items", text: "The status cards count the tasks. Click a card to see only that status.", image: "backlog.webp", href: "/all-items" },
          { title: "Search", text: "Type a title, an owner or a person's name.", image: "fn-bk-search.webp" },
          { title: "Filter", text: "Priority, Owner, Assigned To and Sprint. Clear all starts again.", image: "fn-bk-filter.webp" },
          { title: "Create backlog", text: "A form that slides in from the right: owner, title, type, sprint, Lead and Team Members.", image: "fn-bk-create.webp" },
          { title: "Pick an owner", text: "A search list. Admins can add a new owner from it.", image: "f-a-dd-owner.webp" },
          { title: "Pick the people", text: "Choose a team to narrow the list, then tick as many people as you need. Your own name is first.", image: "f-a-dd-assignees.webp" },
          { title: "Edit a task", text: "Click a row to open its form. Save backlog keeps the change.", image: "fn-bk-edit.webp" },
          { title: "Hide or delete", text: "The \"…\" menu. Hide moves a task to the Hidden tab; Delete removes it.", image: "fn-bk-row-menu.webp" },
          { title: "Add many tasks", text: "Bulk Upload, Backlog tab: an Excel file of up to 500 rows (5 MB).", image: "bulk-upload.webp" },
        ],
      },
      {
        title: "Quality: QA and Subtasks",
        text: "How a task is tested and finished.",
        steps: [
          { title: "QA Workspace", text: "Tasks handed to QA, from Ready for QA to Done.", image: "qa-workspace.webp", href: READY_FOR_QA_HREF },
          { title: "Board view", text: "A column per status. Drag a card to change it; a status change asks for a comment.", image: "fn-qa-board.webp" },
          { title: "A task's page", text: "Its details, its Subtasks and its Work Chat.", image: "f-a-task-page.webp" },
          { title: "Create a Subtask", text: "Title, a description with images, priority, status and who fixes it.", image: "fn-qa-ticket.webp" },
          { title: "A Subtask's page", text: "Its status, assignee, priority, description, images and conversation.", image: "f-a-ticket-page.webp" },
          { title: "Edit a Subtask", text: "Admins can change the assignees and the priority, in the form or straight on the Subtask card. Only its creator changes the words.", image: "f-a-ticket-edit.webp" },
          { title: "Change its status", text: "Admins may set any status. A change asks for a comment.", image: "f-a-ticket-status.webp" },
          { title: "Done", text: "A task is Done when QA or an admin marks it, and someone must be assigned first: Done is not offered while nobody is. It is listed on the Done page.", image: "done.webp", href: "/completed" },
          { title: "Reopen", text: "Send a Done task back with a reason.", image: "fn-done-reopen.webp" },
        ],
      },
      {
        title: "Follow the work",
        text: "Progress, hours and conversations.",
        steps: [
          { title: "Overview", text: "Counts by status and priority, and what is due soon.", image: "overview.webp", href: OVERVIEW_HREF },
          { title: "Personal view", text: "The Personal tab shows only your own work.", image: "fn-ov-personal.webp" },
          { title: "Team Work Details", text: "Everyone's logged hours in the chosen sprint, with charts for the person you pick.", image: "f-a-team-work.webp", href: WORK_TEAM_HREF },
          { title: "Pick a person", text: "The charts follow the pick: progress, hours per day, kind of work, tasks, sprint share and task status.", image: "f-a-team-person.webp" },
          { title: "By POD", text: "The same hours grouped by POD and its tasks.", image: "f-a-team-pod.webp" },
          { title: "Across the sprint", text: "A grid of days and people.", image: "f-a-team-sprint.webp" },
          { title: "Work Chat", text: "Task chats and direct messages. Type @ to mention someone.", image: "messages.webp", href: MESSAGES_HREF },
        ],
      },
    ],
  },
  {
    id: "admin",
    label: "Admin",
    intro: "Plans the work and keeps it moving: tasks, sprints, owners and people. Each part below is a short chart; every step has its picture.",
    stages: [
      {
        title: "Get started",
        text: "Your first sign-in and your account.",
        steps: [
          { title: "Sign in", text: "Use the email and the password the Super Admin gave you.", image: "login.webp" },
          { title: "Choose your password", text: "At the first sign-in the app asks for a new password. Nothing else opens until you set it.", image: "f-m-first-login.webp" },
          { title: "Your account", text: "Settings holds your name, your password and the colour theme.", image: "settings.webp", href: "/settings" },
        ],
      },
      {
        title: "People and owners",
        text: "Add the people and the owners work is filed under.",
        steps: [
          { title: "Team Members", text: "You can look at everyone and add people. Editing or deleting others is for the Super Admin.", image: "team-members.webp", href: "/users" },
          { title: "Add a person", text: "Name, email, team, role and a first password.", image: "fn-tm-add.webp" },
          { title: "Owners", text: "The people or groups tasks are filed under.", image: "owners.webp", href: "/owners-sprints" },
          { title: "Create an owner", text: "A name and a team.", image: "fn-ow-create.webp" },
        ],
      },
      {
        title: "Sprints",
        text: "Plan, run and close a sprint.",
        steps: [
          { title: "Sprint plan", text: "The running sprint and the Backlog.", image: "sprint-plan.webp", href: "/sprint-plan" },
          { title: "Plan a sprint", text: "A name, dates and a goal.", image: "fn-sp-new.webp" },
          { title: "Find tasks fast", text: "Search, or pick a Priority, Status, Owner or Assigned To.", image: "f-a-sprint-filter.webp" },
          { title: "Start the next sprint", text: "Closing a sprint starts the next planned sprint today, or a new sprint when none is planned.", image: "f-a-start-sprint.webp" },
          { title: "Close the sprint", text: "Review the finished tasks under the Close tab.", image: "fn-sp-close.webp" },
          { title: "Carry the rest forward", text: "Choose what happens to each unfinished task.", image: "f-a-close-dialog.webp" },
        ],
      },
      {
        title: "Backlog",
        text: "Create and keep the tasks in order.",
        steps: [
          { title: "Backlog items", text: "Every task, with status cards on top.", image: "backlog.webp", href: "/all-items" },
          { title: "Search and filter", text: "By title, owner, person, priority or sprint.", image: "fn-bk-filter.webp" },
          { title: "Create backlog", text: "Owner, title, type, sprint, Lead, Team Members and Expected ETA.", image: "fn-bk-create.webp" },
          { title: "Pick the people", text: "Choose a team to narrow the list, then tick as many people as you need. Your own name is first.", image: "f-a-dd-assignees.webp" },
          { title: "Edit a task", text: "Click a row, change it, press Save backlog.", image: "fn-bk-edit.webp" },
          { title: "Hide or delete", text: "The \"…\" menu on a row.", image: "fn-bk-row-menu.webp" },
          { title: "Add many tasks", text: "Bulk Upload: an Excel file of up to 500 rows.", image: "bulk-upload.webp", href: "/bulk-upload" },
        ],
      },
      {
        title: "Quality: QA and Subtasks",
        text: "Check what QA is doing.",
        steps: [
          { title: "QA Workspace", text: "What is waiting for QA, being tested or done.", image: "qa-workspace.webp", href: READY_FOR_QA_HREF },
          { title: "A task's page", text: "Its Subtasks and its Work Chat.", image: "f-a-task-page.webp" },
          { title: "A Subtask's page", text: "Status, assignee, priority, images and conversation.", image: "f-a-ticket-page.webp" },
          { title: "Edit a Subtask", text: "Change its assignees and priority, then Save changes. Or click the priority or the people on the Subtask card to change them there.", image: "f-a-ticket-edit.webp" },
          { title: "Change its status", text: "Admins may set any status; a change asks for a comment.", image: "f-a-ticket-status.webp" },
          { title: "Reopen a Done task", text: "Send it back with a reason.", image: "fn-done-reopen.webp" },
        ],
      },
      {
        title: "Follow the work",
        text: "Progress and hours.",
        steps: [
          { title: "Overview", text: "Counts by status and priority.", image: "overview.webp", href: OVERVIEW_HREF },
          { title: "Team Work Details", text: "Everyone's logged hours in the sprint.", image: "f-a-team-work.webp", href: WORK_TEAM_HREF },
          { title: "Pick a person", text: "The charts follow the pick.", image: "f-a-team-person.webp" },
          { title: "By POD and across the sprint", text: "The same hours grouped two other ways.", image: "f-a-team-pod.webp" },
        ],
      },
    ],
  },
  {
    id: "member",
    label: "Team Member",
    intro: "Does the work and keeps the team informed. Each part below is a short chart; every step has its picture.",
    stages: [
      {
        title: "Get started",
        text: "Your first sign-in, your account and your menu.",
        steps: [
          { title: "Sign in", text: "Use your email and the first password you were given.", image: "login.webp" },
          { title: "Choose your own password", text: "At the first sign-in the app asks for a new one. Nothing else opens until you set it.", image: "f-m-first-login.webp" },
          { title: "Your account", text: "Settings: your name and your password.", image: "f-m-settings-top.webp", href: "/settings" },
          { title: "Your menu", text: "Click your name at the bottom of the sidebar for Theme (Light, Dark or System), Settings, Workflow Guide and Sign Out.", image: "f-m-account-menu.webp" },
        ],
      },
      {
        title: "Find your way",
        text: "See your work and get around quickly.",
        steps: [
          { title: "My Overview", text: "Your tasks, your hours and how far the sprint has come.", image: "member-overview.webp", href: OVERVIEW_HREF },
          { title: "Find any page", text: "Type part of a page name in the search box.", image: "f-m-finder.webp" },
          { title: "Notifications", text: "The bell lists what changed on your tasks. Click one to open it.", image: "f-m-bell.webp" },
        ],
      },
      {
        title: "Log your hours",
        text: "Tell the team what you worked on and for how long.",
        steps: [
          { title: "Log Work Sprint", text: "The running sprint is chosen for you. See the hours planned and used.", image: "member-log-work.webp", href: WORK_HREF },
          { title: "Pick your tasks", text: "Tick the tasks you worked on, or write other work (a review, a meeting).", image: "f-m-logwork-pick.webp" },
          { title: "Days, kind of work and hours", text: "Choose the days, the kind of work and the hours, then add the entry.", image: "f-m-logwork-hours.webp" },
          { title: "Your Logged Work", text: "See your entries by sprint. Edit or remove one that is wrong.", image: "member-logged-work.webp", href: WORK_LOGGED_HREF },
        ],
      },
      {
        title: "Do the work",
        text: "Your tasks, from To Do to Ready for QA.",
        steps: [
          { title: "My Task board", text: "My Tasks are yours, My Lead Tasks are the ones you lead.", image: "my-task.webp", href: MY_TASK_HREF },
          { title: "List view", text: "Press List at the top right for a table.", image: "fn-mt-list.webp" },
          { title: "Open a card", text: "The arrow opens its Work Chat and its Subtasks.", image: "fn-mt-expand.webp" },
          { title: "A task's page", text: "Details, the Lead's panel, and the task's Work Chat.", image: "f-m-task-page.webp" },
          { title: "Change the status", text: "To Do, In progress or Ready for QA. A change asks for a short comment.", image: "f-m-task-status.webp" },
          { title: "Talk about the task", text: "The task has its own chat, with the people on it.", image: "f-m-task-chat.webp" },
        ],
      },
      {
        title: "Subtasks",
        text: "Problems QA found, and how you fix them.",
        steps: [
          { title: "Your Subtasks", text: "A Subtask shows on the task and on My Task. Open it to read the problem.", image: "f-m-ticket-page.webp" },
          { title: "Comment", text: "Tell QA what you did. You can add images and mention people.", image: "f-m-ticket-comment.webp" },
          { title: "Hand back to QA", text: "Set the Subtask to Ready for QA when it is fixed. Only QA, an admin or its creator move it on from there.", image: "f-m-ticket-status.webp" },
          { title: "Create a Subtask", text: "On a task that is with QA, press Create Subtask. Your own name is already the assignee.", image: "fn-mt-ticket.webp" },
        ],
      },
      {
        title: "Work Chat",
        text: "Talk with the team, share files and code.",
        steps: [
          { title: "Open a chat", text: "A task chat on the left, or a person under Direct messages.", image: "fn-msg-open.webp" },
          { title: "Message a person", text: "Pick a name under Direct messages. Press Enter to send; Shift + Enter for a new line. Messages can be 2000 characters.", image: "f-m-chat-dm.webp" },
          { title: "Mention someone", text: "Type @ or press the @ button, then pick a name.", image: "f-m-chat-mention.webp" },
          { title: "Attach", text: "The + button: Photos, Video, Voice, Documents or a Code snippet. Up to 10 files of one kind in a message.", image: "f-m-chat-attach.webp" },
          { title: "Photos and video", text: "A window shows a preview and a comment box. Photos up to 10 MB (JPG, PNG, WebP, GIF), video up to 50 MB (MP4, WebM, MOV).", image: "f-m-chat-upload.webp" },
          { title: "Documents", text: "A document waits as a chip above the buttons. PDF, Office, TXT, CSV, ZIP and more, up to 25 MB.", image: "f-m-chat-doc.webp" },
          { title: "Voice note", text: "Press the microphone and allow it in the browser. Up to 5 minutes; pause, stop, then attach.", image: "f-m-chat-voice.webp" },
          { title: "Code snippet", text: "Pick a language, paste the code (up to 20,000 characters) and press View to check it.", image: "f-m-chat-code.webp" },
          { title: "Format and emoji", text: "Press Aa for bold, italic, lists, quote, link and code. Press the smile for emoji.", image: "fn-msg-format.webp" },
        ],
      },
    ],
  },
  {
    id: "qa",
    label: "QA",
    intro: "Tests the work and decides when it is Done.",
    steps: [
      { title: "Open QA Workspace", text: "Tasks handed over by developers wait here as Ready for QA.", href: READY_FOR_QA_HREF },
      { title: "Start testing", text: "Set the task to Testing and join its Work Chat.", image: "q-open-testing.webp", href: READY_FOR_QA_HREF },
      { title: "Create Subtasks", text: "Write one Subtask for each problem, with images if they help.", image: "q-ticket-form.webp", href: READY_FOR_QA_HREF, branches: [{ title: "Priority", text: "Set a priority so the developer fixes the worst first.", href: READY_FOR_QA_HREF }] },
      { title: "Wait for fixes", text: "The developer fixes each Subtask and hands it back to you.", image: "q-ticket-page.webp", href: READY_FOR_QA_HREF },
      { title: "Check each fix", text: "Close a Subtask when it is fixed, or reopen it with a reason.", image: "q-ticket-status.webp", href: READY_FOR_QA_HREF },
      { title: "Mark Done", text: "When all Subtasks are closed, set the task to Done.", image: "q-done.webp", href: "/completed", branches: [{ title: "Send back", text: "Not ready? Send the task back with a reason.", href: READY_FOR_QA_HREF }] },
    ],
  },
];

/** A Team Member who is in the QA team: the same flow as every other Team Member, except that the Subtasks part (a developer's) is the QA part instead: testing, Subtasks, checking the fixes. */
const MEMBER = BASE_FLOWS.find((f) => f.id === "member")!;
const QA_STAGE: Stage = {
  title: "Quality: testing and Subtasks",
  text: "What the QA team adds: test the work handed over, report problems as Subtasks and decide when a task is Done.",
  steps: [
    { title: "QA Workspace", text: "Tasks developers handed over wait here as Ready for QA, then Testing and Done.", image: "qa-qa-workspace.webp", href: READY_FOR_QA_HREF },
    { title: "Or the board", text: "Press Board for a column per status.", image: "q-board.webp" },
    { title: "Open for testing", text: "On a task that is Ready for QA, press Open for testing.", image: "q-open-testing.webp" },
    { title: "Say what you will test", text: "A short comment is needed, as for every status change. Press Open.", image: "q-open-testing-dialog.webp" },
    { title: "Create a Subtask", text: "One Subtask for each problem you find: press Create Subtask on the task.", image: "q-ticket-btn.webp" },
    { title: "Fill in the Subtask", text: "Title, description with images, priority, status and who fixes it. Then Save Subtask.", image: "q-ticket-form.webp" },
    { title: "A Subtask's page", text: "Status, assignee, priority, Work Chat and Activity.", image: "q-ticket-page.webp" },
    { title: "Check the fix", text: "When the developer hands a Subtask back as Ready for QA, set it to Done if it works.", image: "q-ticket-status.webp" },
    { title: "Or send it back", text: "Press Send back to developer and write what still needs fixing.", image: "q-sendback.webp" },
    { title: "Finish the task", text: "When every Subtask is Done, set the task to Done. A finished task can be reopened with a reason.", image: "q-done.webp" },
  ],
};
const QA_MEMBER: Flow = {
  id: "member-qa",
  label: "Team Member (QA)",
  intro: "Does the work like every Team Member, and tests what the developers hand over. Each part below is a short chart; every step has its picture.",
  stages: [...(MEMBER.stages ?? []).filter((st) => st.title !== "Subtasks"), QA_STAGE],
};

export const FLOWS: readonly Flow[] = [...BASE_FLOWS, QA_MEMBER];
