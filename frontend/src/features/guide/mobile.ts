import type { Audience } from "./workflows";

/**
 * The phone view of the app, one picture per screen (taken at phone width, the buttons numbered in red). The pictures are of a demo copy of the app with made-up people and tasks.
 * `for`: shown only to these viewers (everyone, when left out), as on the pages themselves.
 */
export type MobileStep = { id: string; title: string; text: string; image: string; for?: readonly Audience[] };

export const MOBILE_INTRO =
  "On a small screen (a phone) the app rearranges itself: the menu folds away, tables turn into cards and forms fill the screen. Everything you can do on a computer you can do here. These pictures show how it looks.";

export const MOBILE_STEPS: readonly MobileStep[] = [
  {
    id: "m-bar",
    title: "The top bar",
    text: "The menu is hidden, but the top bar stays on every page: 1 Work Chat (a number means unread messages), 2 Notifications (the bell), the light and dark switch, and 3 the menu button.",
    image: "mobile-overview.webp",
  },
  {
    id: "m-menu",
    title: "Open the menu",
    text: "Press the menu button (3 on the first picture). The menu slides in from the left with the same pages as on a computer, but only the pages your account can open. Press a page (2) to go to it, or ✕ (1) to close the menu.",
    image: "mobile-menu.webp",
  },
  {
    id: "m-cards",
    title: "Tables become cards",
    text: "A table is too wide for a phone, so each row is a card: the name of each field on the left, its value on the right. 1 The status cards filter the list, 2 Filter opens the other filters, 3 the … button opens the actions of that card. The + button at the top right creates a task.",
    image: "mobile-backlog.webp",
    for: ["admin"],
  },
  {
    id: "m-form",
    title: "Forms fill the screen",
    text: "Create backlog and the other forms open over the whole screen. The fields sit one under another; scroll to reach the rest. 1 Save backlog and 2 Cancel stay at the bottom, always in reach.",
    image: "mobile-form.webp",
    for: ["admin"],
  },
  {
    id: "m-my-task",
    title: "My Task as cards",
    text: "Each task is one card. 1 The tabs (My Tasks, My Lead Tasks and the rest) slide sideways with your finger. 2 The small arrow on a card opens its Work Chat and Subtasks.",
    image: "mobile-my-task.webp",
  },
  {
    id: "m-task",
    title: "A task page",
    text: "The page is one column: the details first, then the status box (1) with the fields you can change, then the Work Chat further down. The round arrow at the bottom right takes you back to the top.",
    image: "mobile-task.webp",
  },
  {
    id: "m-log",
    title: "Log your time",
    text: "Tick the tasks you worked on (1). Each task shows its hours as a small table, and View (2) opens its history. The kind of work, the dates and the hours come below, one under another.",
    image: "mobile-log-work.webp",
  },
  {
    id: "m-chat",
    title: "Work Chat",
    text: "A chat takes the whole screen. 1 The back arrow returns to the list of people and tasks. 2 Type your message here. 3 The + adds files; the buttons beside it add formatting, emoji, an @ mention, video, a voice note or code.",
    image: "mobile-chat.webp",
  },
];
