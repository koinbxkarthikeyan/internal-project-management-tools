import { MESSAGES_HREF, MY_TASK_HREF, OVERVIEW_HREF, READY_FOR_QA_HREF, WORK_HREF, WORK_LOGGED_HREF, WORK_TEAM_HREF } from "@/constants/work";
import type { Step } from "./flows";

/** One small thing a person does on a page, as a few pictured steps (the pictures are in /public/guide, taken from a demo copy of the app). */
export type Fn = { title: string; text: string; steps: Step[] };

/** What can be done on each page, by page address. The words are short and plain; the steps follow the real buttons and forms. */
export const FUNCTIONS: Record<string, readonly Fn[]> = {
  [OVERVIEW_HREF]: [
    { title: "Find a page fast", text: "Jump to any page, or pin the ones you use most.", steps: [
      { title: "Click the search box", text: "Type part of a page name, such as \"sprint\".", image: "fn-ov-finder.webp" },
      { title: "Pick the page", text: "Press Enter or click the result. Click the star to pin it under Pinned." },
    ] },
    { title: "Team and Personal views", text: "See everyone's work, or only your own.", steps: [
      { title: "Team", text: "The cards and bars count all tasks of all people.", image: "overview.webp" },
      { title: "Personal", text: "Your tasks, your hours and how far the sprint has come.", image: "fn-ov-personal.webp" },
    ] },
    { title: "Make the menu smaller", text: "Give the page more room.", steps: [
      { title: "Press the small arrow (1)", text: "It is on the edge of the menu, next to the logo. The menu shrinks to icons only.", image: "fn-sidebar-collapse.webp" },
      { title: "Press it again", text: "The menu opens to full width, with the page names." },
    ] },
  ],
  "/all-items": [
    { title: "More filters", text: "The filters that do not fit on the bar.", steps: [
      { title: "Press More (1)", text: "A small panel opens with the Expected ETA range: choose a From and a To date to see only the tasks due in between. Press More again to close it.", image: "fn-filter-more.webp" },
    ] },
    { title: "Search and filter", text: "Narrow the list to what you need.", steps: [
      { title: "Search", text: "Type a title, an owner or a person's name.", image: "fn-bk-search.webp" },
      { title: "Filter", text: "Pick a Priority, Owner, Assigned To or Sprint.", image: "fn-bk-filter.webp" },
      { title: "Status cards", text: "Click a card to see only that status. Press Clear all to start again.", image: "backlog.webp" },
    ] },
    { title: "Create a task", text: "Add a task to the Backlog or to a sprint.", steps: [
      { title: "Press Create backlog", text: "The blue button at the top right.", image: "backlog.webp" },
      { title: "Fill in the form", text: "Owner, title, type, sprint, Lead and Team Members. The fields with a star are needed.", image: "fn-bk-create.webp" },
      { title: "Save backlog", text: "The check mark and the name turn green as you fill the form in." },
    ] },
    { title: "Edit, hide or delete", text: "Change a task, or take it out of the list.", steps: [
      { title: "Click a row", text: "The task opens in an edit form. Change it and press Save backlog.", image: "fn-bk-edit.webp" },
      { title: "Open the \"…\" menu", text: "Hide moves it to the Hidden tab. Delete removes it for good.", image: "fn-bk-row-menu.webp" },
    ] },
  ],
  "/sprint-plan": [
    { title: "Plan a sprint", text: "Make the next sprint while the current one runs.", steps: [
      { title: "Plan New Sprint", text: "The blue button at the top right.", image: "sprint-plan.webp" },
      { title: "Name and dates", text: "Give it a name, start and end dates and a goal. Dates can't overlap another sprint.", image: "fn-sp-new.webp" },
      { title: "Find it under Plan", text: "A planned sprint waits here. Press Start sprint when it is time.", image: "fn-sp-plan.webp" },
    ] },
    { title: "Move tasks", text: "Put tasks in the right sprint.", steps: [
      { title: "Drag a row", text: "Hold the row by its grip. On a phone, press and hold it.", image: "sprint-plan.webp" },
      { title: "Drop it", text: "Drop it on another sprint or on the Backlog. It moves at once." },
    ] },
    { title: "Search and filter", text: "Find tasks across all sprints.", steps: [
      { title: "Use the filter bar", text: "Search, or pick a Priority, Status, Owner or Assigned To. The lists below follow.", image: "fn-sp-filter.webp" },
    ] },
    { title: "Download to Excel", text: "Take a sprint, the Backlog or everything as a sheet.", steps: [
      { title: "Press Download (1)", text: "A menu opens: Active sprint (its tasks), Backlog (the tasks in no sprint) or All sprints and Backlog (every sprint, then the Backlog, in one table).", image: "fn-sp-download.webp" },
      { title: "Or use a section's button", text: "Each sprint and the Backlog also has its own Download Excel button. A message says when the file is downloaded." },
    ] },
    { title: "Close a sprint", text: "Finish the sprint and carry the rest forward.", steps: [
      { title: "Open the Close tab", text: "It lists the finished tasks of the running sprint.", image: "fn-sp-close.webp" },
      { title: "Close sprint", text: "Choose what happens to each unfinished task: next sprint or Backlog." },
    ] },
  ],
  [READY_FOR_QA_HREF]: [
    { title: "Open a task's chat and Tickets in place", text: "Read and write without leaving the list or the board.", steps: [
      { title: "Press the arrow on a row (1)", text: "The task opens under its row. Its Tickets (2) and Work Chat tabs are there, with the message box (3).", image: "fn-qa-expand.webp" },
      { title: "Open the Tickets tab", text: "Each Ticket is listed with its number, title and status. Press the arrow again to close the task.", image: "fn-qa-expand-tickets.webp" },
      { title: "On the board: the arrow beside the title", text: "A card opens the same way, in its column, with the Work Chat and Tickets tabs and the message box.", image: "fn-qa-board-expand.webp" },
      { title: "Fold a board column away", text: "The small arrow at the top of a column folds it into a thin strip (1) with its name. Press the strip to open the column again.", image: "fn-qa-column-hide.webp" },
    ] },
    { title: "Open and close with the arrow keys", text: "No mouse needed.", steps: [
      { title: "Down opens, Up closes", text: "Anywhere on the page, press the Down arrow to open the first closed arrow section (a row's or card's Tickets and comments, a Ticket's chat and details, the task's details). Press Up to close the last one you opened.", image: "fn-qa-expand.webp" },
      { title: "When it does not work", text: "While you type, choose from a list or menu, or have a window open, the arrow keys do their usual jobs. When everything is open (or closed) they scroll the page as usual." },
    ] },
    { title: "Search, filter and sort", text: "Find the task you need.", steps: [
      { title: "Search and filters", text: "Type a task ID or a title (1), or press / to jump to the search box. Status (2), Priority, Team and Assignee narrow the list. The counts above the table follow your filters.", image: "fn-qa-filter.webp" },
      { title: "Sort", text: "On the list, press a column heading (1) to sort by it; press it again to turn the order round. The board has no Status filter, because its columns are the statuses.", image: "fn-qa-sort.webp" },
    ] },
    { title: "Read a task's page", text: "Everything about one task, with its Tickets.", steps: [
      { title: "More task details", text: "The arrow beside the task line (1) opens Task details (2): description, owner, type, Lead, assignees, dates, logged hours and the status box. Press it again to close.", image: "fn-qa-task-more.webp" },
      { title: "Open a Ticket's chat and details", text: "The arrow on a Ticket (1) opens its Work Chat and Details tabs under it.", image: "fn-qa-ticket-expand.webp" },
      { title: "Switch between Tickets and Work Chat", text: "Press the Work Chat bar (1) to read the task's conversation; the Tickets list folds away. Press the Tickets bar to go back. Activity (2) lists the changes.", image: "fn-qa-task-chat.webp" },
      { title: "Filter the Tickets", text: "Search a Ticket ID or title, or use Group (1: Any group, Assigned team, Created by team), Created By, Assigned To, Status and Priority.", image: "fn-qa-ticket-filters.webp" },
      { title: "See who is on the task", text: "Press the little avatars beside Assignees (1). A list opens with every assigned person and their team. Press it again, or click elsewhere, to close it.", image: "fn-ticket-people.webp" },
      { title: "Finish the task from the page", text: "When every Ticket is Done, a green box says so in the Work Chat tab: choose the Status, write the Comment (what was tested) and press Save status. The button stays off until both are filled in.", image: "fn-code-expand.webp" },
    ] },
    { title: "List or board", text: "See the QA tasks the way you like.", steps: [
      { title: "List", text: "A table with Tickets and actions on every row.", image: "qa-workspace.webp" },
      { title: "Board", text: "A column for each status. Drag a card to change it.", image: "fn-qa-board.webp" },
    ] },
    { title: "Add a Ticket", text: "Write down a problem you found.", steps: [
      { title: "Press Create Ticket", text: "On the task's row or card.", image: "qa-workspace.webp" },
      { title: "Fill in the form", text: "Title, a description with images, priority and who fixes it.", image: "fn-qa-ticket.webp" },
      { title: "Save Ticket", text: "It appears under the task, and the people assigned are told." },
    ] },
  ],
  "/completed": [
    { title: "Reopen a task", text: "Send a finished task back for more work.", steps: [
      { title: "Press Reopen", text: "On the task's row.", image: "done.webp" },
      { title: "Write the reason", text: "Say what is still wrong, then press Reopen.", image: "fn-done-reopen.webp" },
    ] },
  ],
  "/owners-sprints": [
    { title: "Create an owner", text: "Add a person or group that tasks are filed under.", steps: [
      { title: "Press Create Owner", text: "The blue button at the top right.", image: "owners.webp" },
      { title: "Name and team", text: "Type the name and pick a team.", image: "fn-ow-create.webp" },
      { title: "Save Owner", text: "It shows in the list and in the Owner field of every task form." },
    ] },
  ],
  [WORK_HREF]: [
    { title: "Log your hours", text: "Tell the team what you worked on.", steps: [
      { title: "Pick the sprint", text: "The running sprint is chosen for you. See the hours planned and used.", image: "member-log-work.webp" },
      { title: "Choose your tasks", text: "Tick the tasks you worked on, pick the kind of work, the days and the hours.", image: "fn-lw-page.webp" },
      { title: "Save", text: "The entry shows under Your Logged Work." },
    ] },
    { title: "Mark leave", text: "Tell the team the days you are off.", steps: [
      { title: "Open Leave dates (1)", text: "The bar shows how many Common leave days (for everyone) and My leave days there are. Press it to open it; press Hide to close it.", image: "fn-lw-leave.webp" },
      { title: "Add your days", text: "Under My leave pick the days, enter the Hours off and press Add. A day outside the sprint, or one you already have, is refused." },
    ] },
  ],
  [WORK_TEAM_HREF]: [
    { title: "Read the team's hours", text: "See who worked on what.", steps: [
      { title: "Pick a sprint", text: "The cards show people, hours planned and hours logged.", image: "team-work.webp" },
      { title: "By person, by POD or across the sprint", text: "Switch the view to read the same hours another way.", image: "fn-tw-page.webp" },
    ] },
  ],
  [WORK_LOGGED_HREF]: [
    { title: "Fix an entry", text: "Change or remove hours you logged.", steps: [
      { title: "Find the entry", text: "Entries are listed by sprint.", image: "member-logged-work.webp" },
      { title: "Edit or remove it", text: "Use the entry's buttons. Save to keep the change." },
    ] },
  ],
  [MY_TASK_HREF]: [
    { title: "Open a task", text: "Read about a task and talk about it.", steps: [
      { title: "Find it on the board", text: "My Tasks are yours, My Lead Tasks are the ones you lead.", image: "my-task.webp" },
      { title: "Open the arrow", text: "The card opens to its Work Chat and its Tickets.", image: "fn-mt-expand.webp" },
      { title: "Or use the list", text: "Press List at the top right for a table.", image: "fn-mt-list.webp" },
    ] },
    { title: "Fold a board column away", text: "Show fewer columns at once.", steps: [
      { title: "Press the small arrow (2)", text: "It is at the top right of a column. The column folds into a thin strip (1) with its name and how many tasks it holds.", image: "fn-mt-fold.webp" },
      { title: "Press the strip to open it again", text: "An empty column cannot be opened. You can also drag a card onto a folded strip to move it to that status." },
    ] },
    { title: "Open and close with the arrow keys", text: "No mouse needed.", steps: [
      { title: "Down opens, Up closes", text: "Anywhere on the page, press the Down arrow to open the first closed arrow section (a row's or card's Tickets and comments, a Ticket's chat and details, the task's details). Press Up to close the last one you opened.", image: "fn-qa-expand.webp" },
      { title: "When it does not work", text: "While you type, choose from a list or menu, or have a window open, the arrow keys do their usual jobs. When everything is open (or closed) they scroll the page as usual." },
    ] },
    { title: "Create a Ticket", text: "Add a Ticket to a task that is with QA.", steps: [
      { title: "Press Create Ticket", text: "It shows on cards in Ready for QA or Testing.", image: "my-task.webp" },
      { title: "Fill in and Save Ticket", text: "Your own name is already in the Assignees field.", image: "fn-mt-ticket.webp" },
    ] },
  ],
  [MESSAGES_HREF]: [
    { title: "Send a message", text: "Talk with the team.", steps: [
      { title: "Pick a chat", text: "A task chat, or a person under Direct messages.", image: "fn-msg-open.webp" },
      { title: "Type and press Enter", text: "Shift + Enter starts a new line. Type @ to mention someone." },
    ] },
    { title: "Code, reactions and replies", text: "What you can do with a message after it is sent.", steps: [
      { title: "Long code is folded", text: "A code message shows its language and the first 12 lines. Press Show all N lines (1) to read the rest, and Show less to fold it again. Copy (2) copies the code.", image: "fn-code-expand.webp" },
      { title: "Show all, then Show less", text: "The whole snippet is shown. It is only ever shown, never run.", image: "fn-code-expanded.webp" },
      { title: "React, reply, copy", text: "Point at a message: a small bar appears with a smiley, Reply, Copy and (for your own recent messages) Edit, and a bin to delete. The smiley opens a row of emoji; the ones chosen show under the message with a count, and pressing one toggles your own.", image: "fn-react.webp" },
      { title: "Open a document", text: "A document shows its name, type and size with Download. A PDF or a plain text file also has Preview, which opens it under the message; press it again to hide it.", image: "f-m-chat-doc.webp" },
    ] },
    { title: "Format and add emoji", text: "Make a message clearer.", steps: [
      { title: "Press Aa", text: "The row of bold, italic, lists, quote, link and code appears.", image: "fn-msg-format.webp" },
      { title: "Press the smile", text: "Pick an emoji. Type or click elsewhere to close it.", image: "fn-msg-emoji.webp" },
    ] },
  ],
  "/users": [
    { title: "Add a person", text: "Give someone an account.", steps: [
      { title: "Add Team Member", text: "The blue button at the top right.", image: "team-members.webp" },
      { title: "Fill in the form", text: "Name, email, team, role and a first password.", image: "fn-tm-add.webp" },
      { title: "Save Team Member", text: "They must choose their own password at the first sign-in." },
    ] },
    { title: "Edit or disable", text: "Change a person's details or access.", steps: [
      { title: "Open the \"…\" menu", text: "Edit, Disable or Delete. Only the Super Admin can do this to others.", image: "fn-tm-menu.webp" },
    ] },
  ],
  "/bulk-upload": [
    { title: "Upload many rows", text: "Add many tasks, owners or people at once.", steps: [
      { title: "Pick a tab", text: "Backlog, Owner or Team Member.", image: "fn-bu-tabs.webp" },
      { title: "Download the template", text: "Fill it in with Excel, or type rows straight into the table.", image: "bulk-upload.webp" },
      { title: "Upload", text: "Rows marked red need fixing. Then press Submit all." },
    ] },
  ],
  "/settings": [
    { title: "Name and password", text: "Keep your account up to date.", steps: [
      { title: "Change your name", text: "Edit the name and press Save changes.", image: "settings.webp" },
      { title: "Change your password", text: "Type the old password, then the new one twice." },
    ] },
    { title: "Backup and audit log", text: "For admins.", steps: [
      { title: "Scroll down", text: "Export backup downloads all the data. The audit log lists who changed what.", image: "fn-st-page.webp" },
    ] },
  ],
};
