import type { Audience } from "./workflows";

/**
 * Every error and warning a person can meet, and every pop-up window, written for the people who meet it. The messages are the app's own words (copied from the app), so a person can
 * find the one on their screen. A red message is an error (nothing was saved); a yellow one is a warning (something was left out or needs a second look). An entry is shown only to
 * the kinds of account that can reach the screen it belongs to; `superOnly` entries only to the Super Admin.
 */
export type Problem = {
  /** What the person sees, as the app words it. */
  message: string;
  why: string;
  fix: string;
  /** "warning" is yellow, "error" is red. */
  kind: "error" | "warning";
  audience: readonly Audience[];
  superOnly?: boolean;
  image?: string;
};
export type ProblemGroup = { id: string; title: string; text: string; items: readonly Problem[] };

const ALL: readonly Audience[] = ["admin", "qa", "member"];
const ADMIN: readonly Audience[] = ["admin"];
const QA_ADMIN: readonly Audience[] = ["admin", "qa"];

export const PROBLEM_GROUPS: readonly ProblemGroup[] = [
  {
    id: "e-signin",
    title: "Signing in and your account",
    text: "Seen on the sign-in page and in Settings.",
    items: [
      { kind: "error", message: "Wrong email or password.", why: "The email or the password does not match an account.", fix: "Type them again. Forgot the password? Ask an admin.", audience: ALL, image: "e-login-wrong.webp" },
      { kind: "error", message: "Too many wrong attempts. Try again in 5 minutes.", why: "The password was wrong too many times, so sign-in is locked for a short time.", fix: "Wait five minutes, then sign in again.", audience: ALL },
      { kind: "error", message: "This email is not registered. Ask an admin to add you.", why: "No account exists for that email.", fix: "Use the email the admin added, or ask an admin to add you.", audience: ALL },
      { kind: "error", message: "Your access is disabled.", why: "An admin switched your access off. You can only open Settings and sign out.", fix: "Ask an admin to enable your access.", audience: ALL },
      { kind: "error", message: "The current password is wrong.", why: "In Settings → Change password the Current password box does not match.", fix: "Type your current password again.", audience: ALL },
      { kind: "error", message: "New password and confirm password do not match.", why: "The two new password boxes differ.", fix: "Type the same new password in both boxes (at least 8 characters).", audience: ALL },
    ],
  },
  {
    id: "e-forms",
    title: "Forms and required fields",
    text: "The same rules apply to every form: Create backlog, Create Subtask, Create Owner, Plan New Sprint and the others.",
    items: [
      { kind: "warning", message: "Please fill in all required fields: Owner, Title, Type, Sprint.", why: "A field with a star is empty. It turns red and says what it needs. The yellow message names the empty fields.", fix: "Fill in the red fields. The Save button turns green as you do.", audience: ADMIN, image: "e-required.webp" },
      { kind: "error", message: "A task with this name already exists. Please use a different name.", why: "Two tasks cannot share one name.", fix: "Change the title.", audience: ADMIN },
      { kind: "error", message: "An owner with this name already exists.", why: "Owner names must be different.", fix: "Use another name, or pick the existing owner.", audience: ADMIN },
      { kind: "error", message: "A POD with this name already exists.", why: "POD names must be different.", fix: "Use another name.", audience: ADMIN },
      { kind: "error", message: "A user with this email already exists.", why: "Someone already has an account with that email.", fix: "Use a different email, or edit the existing person.", audience: ADMIN },
    ],
  },
  {
    id: "e-tasks",
    title: "Tasks and status changes",
    text: "Seen on My Task, the task page, the board and QA Workspace.",
    items: [
      { kind: "error", message: "Add a comment about this status change.", why: "Every status change needs a short comment.", fix: "Write the comment in the window, then confirm.", audience: ALL },
      { kind: "error", message: "Only the task's Lead, an assigned user or an admin can change the status.", why: "You are not on this task.", fix: "Ask the Lead to change it, or to add you to the task.", audience: ["member", "qa"] },
      { kind: "error", message: "You can't move BLG-1 to Testing.", why: "Your account cannot use that column (a developer cannot move a task to Testing or Done).", fix: "Pick a status you can use. A developer hands work over with Ready for QA.", audience: ALL },
      { kind: "error", message: "Tasks move Ready for QA → Testing → Done.", why: "A task cannot skip a step on the QA board.", fix: "Move it one column at a time.", audience: QA_ADMIN },
      { kind: "error", message: "Finish all of BLG-3's Subtasks first.", why: "A task cannot be Done while one of its Subtasks is still open.", fix: "Set every Subtask to Done, then set the task to Done.", audience: QA_ADMIN },
      { kind: "error", message: "Use Reopen to bring a Done task back.", why: "A finished task is not moved with the status list or by dragging.", fix: "Press Reopen on the task and give a reason.", audience: ALL },
      { kind: "error", message: "Only the task's Lead, QA or an admin can reopen this.", why: "Reopen is limited to these people.", fix: "Ask the task's Lead, QA or an admin.", audience: ["member"] },
      { kind: "error", message: "Only the task's Lead or an Assigned User can set the Developer ETA.", why: "The Developer ETA is set by the people doing the work.", fix: "Ask the Lead.", audience: ["member", "qa"] },
      { kind: "error", message: "That sprint is closed, so its tasks can only be viewed.", why: "A closed sprint is history. Its tasks can only be viewed.", fix: "Nothing to fix. Use the task in the new sprint.", audience: ADMIN },
      { kind: "error", message: "A task can't be moved into a closed sprint.", why: "Closed sprints take no new tasks.", fix: "Move it to the running or a planned sprint.", audience: ADMIN },
      { kind: "error", message: "This task has child tasks. Delete or move them first.", why: "A task with child tasks cannot be deleted.", fix: "Delete or move the child tasks first.", audience: ADMIN },
    ],
  },
  {
    id: "e-tickets",
    title: "Subtasks and QA",
    text: "Seen on the task page, the Subtask page and QA Workspace.",
    items: [
      { kind: "error", message: "Subtasks can be created once the task is Ready for QA.", why: "A task that is still with the developer cannot have Subtasks.", fix: "Wait until the task is Ready for QA.", audience: ALL },
      { kind: "error", message: "Enter a title for the Subtask.", why: "The Title box is empty.", fix: "Write a title, then Save Subtask.", audience: ALL },
      { kind: "error", message: "This task already has a Subtask with that title.", why: "Subtasks of one task need different titles.", fix: "Change the title, or open the Subtask that already exists.", audience: ALL },
      { kind: "error", message: "Only the person who created the Subtask or an admin can edit this Subtask. Its assigned users can change its status.", why: "You are not its creator and not an admin.", fix: "Ask the creator, or change the status if you are assigned to it.", audience: ALL },
      { kind: "error", message: "This Subtask is with QA: only QA, an admin or the person who created it can move it on.", why: "A developer cannot move a Subtask on once it is Ready for QA.", fix: "Wait for QA to check it.", audience: ["member"] },
      { kind: "error", message: "Only the QA team, a Super Admin or an enabled Admin can see the Ready for QA section.", why: "QA Workspace is not part of a normal user's menu.", fix: "Use My Task for your tasks and Subtasks.", audience: ["member"] },
      { kind: "error", message: "Choose a status to reopen the Subtask to: To Do, In progress or Testing.", why: "A reopened Subtask needs a status to go back to.", fix: "Pick one in the Reopen window.", audience: QA_ADMIN },
      { kind: "error", message: "A Subtask can have at most 10 images.", why: "The image limit of a Subtask is reached (a comment can have 5).", fix: "Remove an image first.", audience: ALL },
      { kind: "warning", message: "Created <Subtask>, but its images couldn't be saved: …", why: "The Subtask was saved but one of its images was not.", fix: "Open the Subtask and add the images again with Add images.", audience: ALL },
    ],
  },
  {
    id: "e-sprints",
    title: "Sprints",
    text: "Seen on Sprint plan.",
    items: [
      { kind: "error", message: "Another sprint is already running. Close it first.", why: "Only one sprint can run at a time.", fix: "Close the running sprint, then start the next.", audience: ADMIN },
      { kind: "error", message: "A sprint is already running for these dates. Close the running sprint first.", why: "The dates overlap the running sprint.", fix: "Change the dates, or close the running sprint.", audience: ADMIN },
      { kind: "error", message: "A sprint with this name already exists.", why: "Sprint names must be different.", fix: "Use another name.", audience: ADMIN },
      { kind: "error", message: "Enter a sprint name.", why: "The name box is empty.", fix: "Write a name.", audience: ADMIN },
    ],
  },
  {
    id: "e-work",
    title: "Logging work and leave",
    text: "Seen on Log Work Sprint and Your Logged Work.",
    items: [
      { kind: "error", message: "Pick a task or describe the work.", why: "An entry needs at least one task or a note about other work.", fix: "Tick a task, or write what you did.", audience: ALL },
      { kind: "error", message: "Choose a kind of work.", why: "The kind of work is not chosen.", fix: "Pick one from the list.", audience: ALL },
      { kind: "error", message: "Enter the dates the work covers.", why: "A date is missing.", fix: "Choose the days.", audience: ALL },
      { kind: "error", message: "The end date can't be before the start date.", why: "The days are the wrong way round.", fix: "Swap them.", audience: ALL },
      { kind: "error", message: "Enter the hours worked (more than 0).", why: "The hours are empty, zero or too many for one day.", fix: "Enter the hours for the day.", audience: ALL },
      { kind: "error", message: "That sprint is closed, so no more work can be logged in it.", why: "A closed sprint is history.", fix: "Log the hours in the running sprint.", audience: ALL },
      { kind: "error", message: "You already have leave on that day.", why: "Leave is already set for that day.", fix: "Pick another day, or change the existing leave.", audience: ALL },
      { kind: "error", message: "The leave day must be inside the sprint.", why: "The day is outside the sprint's dates.", fix: "Pick a day of the sprint.", audience: ALL },
    ],
  },
  {
    id: "e-chat",
    title: "Work Chat, files and images",
    text: "Seen in Work Chat, a task's chat and a Subtask's chat.",
    items: [
      { kind: "error", message: "Write a message first.", why: "The message is empty.", fix: "Type something, then press Enter.", audience: ALL },
      { kind: "error", message: "A message can only be edited within 30 minutes of sending it.", why: "The edit window has closed.", fix: "Send a new message.", audience: ALL },
      { kind: "error", message: "A message can only be deleted within 30 hours of sending it.", why: "You can delete your own message only for a limited time.", fix: "Nothing to fix; older messages stay as they are.", audience: ["member", "qa"] },
      { kind: "error", message: "You can only edit your own messages.", why: "Messages belong to the person who wrote them.", fix: "Write a reply instead.", audience: ALL },
      { kind: "error", message: "A message can have at most 10 files.", why: "Too many files were chosen for one message.", fix: "Send the rest in another message.", audience: ALL },
      { kind: "error", message: "photo.bmp isn't a supported image. Use JPG, PNG or WebP.", why: "The file type is not accepted.", fix: "Convert the picture, or pick another.", audience: ALL, image: "f-m-chat-upload.webp" },
      { kind: "error", message: "Ana can't receive messages (access is disabled).", why: "That person's access is switched off.", fix: "Message them after an admin enables the account.", audience: ALL },
    ],
  },
  {
    id: "e-bulk",
    title: "Bulk Upload and Excel templates",
    text: "Seen on Bulk Upload. Use Download Excel Template for a file with the right columns.",
    items: [
      { kind: "error", message: "Choose an Excel file (.xlsx). Download the template to see the layout.", why: "The file is not an .xlsx file (a .csv or .xls will not work).", fix: "Download the template, fill it in and upload that.", audience: ADMIN, image: "e-excel-wrong.webp" },
      { kind: "error", message: "This file is larger than 5 MB.", why: "The file is too big.", fix: "Split it into smaller files.", audience: ADMIN },
      { kind: "error", message: "This file could not be read. Check that it is a valid .xlsx file.", why: "The file is damaged or is not really an Excel file.", fix: "Open it in Excel and save it again, or start from the template.", audience: ADMIN },
      { kind: "error", message: "The file is empty.", why: "The first sheet has no rows.", fix: "Fill in the template.", audience: ADMIN },
      { kind: "error", message: "Unsupported column: Foo. Use the columns of the Backlog template: Owner, Title, …", why: "A heading in the first row is not one the table knows (the template was changed or is from another tab).", fix: "Use the template of the same tab and keep its headings.", audience: ADMIN, image: "e-excel-columns.webp" },
      { kind: "error", message: "Missing required column: Title, Sprint.", why: "A required column is not in the file.", fix: "Add the column back, or download a fresh template.", audience: ADMIN, image: "e-excel-missing.webp" },
      { kind: "error", message: "The file has more than 500 rows. Split it into smaller files.", why: "500 rows is the most one upload takes.", fix: "Upload in parts.", audience: ADMIN },
      { kind: "warning", message: "Complete at least one row.", why: "Nothing in the table is ready to upload.", fix: "Fill the starred fields of a row (they are marked in red when missing).", audience: ADMIN },
      { kind: "warning", message: "2 incomplete rows left out (marked in red).", why: "Some rows have an error, so only the good rows were sent.", fix: "Fix the red cells (the message under each says what is wrong) and upload again.", audience: ADMIN },
      { kind: "error", message: "3 uploaded, 2 failed. Failed rows stay.", why: "Some rows were refused by the app (for example a name that already exists).", fix: "The failed rows stay in the table: fix them and submit again.", audience: ADMIN },
      { kind: "error", message: "The upload failed: … Your entries are kept.", why: "The whole upload failed (for example the connection dropped).", fix: "Try again. Nothing in the table was lost.", audience: ADMIN },
      { kind: "error", message: "Couldn't save the draft in this browser. Your entries are still here.", why: "Auto-Save could not store the table on this device.", fix: "Keep the page open and upload; or free some browser storage.", audience: ADMIN },
      { kind: "error", message: "This name is repeated in the table. / Choose a listed type. / Choose a listed sprint. / Enter a valid date.", why: "The message under a red cell says what is wrong with that cell.", fix: "Change the cell as the message says.", audience: ADMIN },
    ],
  },
  {
    id: "e-backup",
    title: "Data backup",
    text: "Seen in Settings → Data backup.",
    items: [
      { kind: "error", message: "That file isn't a KoinBX Backlog Tracker backup.", why: "The chosen file was not made by the app's Export.", fix: "Choose a file made by Export.", audience: ADMIN, superOnly: true },
      { kind: "error", message: "That backup was made by a different version of the app and can't be restored here.", why: "The backup is from another version.", fix: "Restore it in the version that made it.", audience: ADMIN, superOnly: true },
      { kind: "error", message: "That backup has no Super Admin, so nobody could sign in after restoring it.", why: "The app refuses a backup that would lock everybody out.", fix: "Use a backup that has a Super Admin.", audience: ADMIN, superOnly: true },
      { kind: "error", message: "That backup is damaged (…).", why: "A list or a row in the file is missing or invalid.", fix: "Use another backup file.", audience: ADMIN, superOnly: true },
    ],
  },
];

/** A window that opens over the page: when, what it asks, its buttons. */
export type Popup = { id: string; title: string; when: string; asks: string; buttons: string; audience: readonly Audience[]; image?: string };

export const POPUPS: readonly Popup[] = [
  { id: "p-status", title: "Change status", when: "You change a task's status, or drag its card to another column.", asks: "A short comment.", buttons: "Save (works after you write the comment), or Cancel.", audience: ALL, image: "q-drag-dialog.webp" },
  { id: "p-testing", title: "Open for testing", when: "You press Open for testing on a task.", asks: "What you will test.", buttons: "Open (works after you write it), or Cancel.", audience: QA_ADMIN, image: "q-open-testing-dialog.webp" },
  { id: "p-ticket", title: "Create Subtask", when: "You press Create Subtask on a task.", asks: "A title (needed), details, priority, status and who fixes it.", buttons: "Save Subtask, or Cancel.", audience: ALL, image: "q-ticket-form.webp" },
  { id: "p-sendback", title: "Send back to developer", when: "You press Send back to developer. A small box opens under the button.", asks: "What needs fixing.", buttons: "Send back (works after you write it), or Cancel.", audience: QA_ADMIN, image: "q-sendback.webp" },
  { id: "p-reopen", title: "Reopen", when: "You press Reopen on a finished task or Subtask.", asks: "A reason (you may skip it). For a Subtask, also where it goes back to.", buttons: "Reopen, or Cancel.", audience: ALL, image: "a-reopen-dialog.webp" },
  { id: "p-create", title: "Create backlog", when: "You press Create backlog (or the B key). A panel slides in from the right.", asks: "Owner, Title, Type and Sprint (needed). The rest is optional.", buttons: "Save backlog, or Cancel. Empty needed fields turn red.", audience: ADMIN, image: "e-required.webp" },
  { id: "p-close", title: "Close sprint", when: "You press Close sprint.", asks: "What to do with each unfinished task: Carry over, Move to Backlog or Mark Done.", buttons: "Confirm Close Sprint, or Cancel.", audience: ADMIN, image: "a-close-dialog.webp" },
  { id: "p-remove", title: "Delete selected hidden tasks", when: "You tick tasks in the Hidden list and press Delete selected.", asks: "Nothing. It checks that you are sure.", buttons: "Delete selected (it cannot be undone), or Cancel. Unhide selected keeps the tasks.", audience: ADMIN },
  { id: "p-template", title: "Download Excel template", when: "You press Download Excel Template.", asks: "Nothing. It checks that you want the file.", buttons: "Download, or Cancel.", audience: ADMIN },
  { id: "p-confirm-upload", title: "Confirm upload", when: "You press Submit All.", asks: "Nothing. It lists the rows that will be added.", buttons: "Upload, or Cancel.", audience: ADMIN },
  { id: "p-chat-upload", title: "Send a photo, video or file", when: "You pick one with the + button in Work Chat.", asks: "An optional comment. You see a preview first.", buttons: "Send, or Cancel.", audience: ALL, image: "f-m-chat-upload.webp" },
  { id: "p-keys", title: "Keyboard shortcuts", when: "You press the ? key.", asks: "Nothing. It lists the keys you can use.", buttons: "Close.", audience: ALL },
];
