import type { Route } from "../common/route";
import * as messages from "./messages.handlers";

/** The Work Chat calls: conversations, typing, read marks, send, edit, delete, react and registering attached files. The longer `/messages/...` paths come before `/messages`. */
export const MESSAGES_ROUTES: Route[] = [
  ["GET", "/messages/conversations", messages.conversations],
  ["POST", "/messages/typing", messages.typing],
  ["GET", "/messages/typing", messages.typingNow],
  ["POST", "/messages/read", messages.markRead],
  ["POST", "/messages/delete", messages.remove],
  ["POST", "/messages/files", messages.registerFiles],
  ["POST", "/messages/edit", messages.edit],
  ["POST", "/messages/react", messages.react],
  ["GET", "/messages", messages.list],
  ["POST", "/messages", messages.send],
];
