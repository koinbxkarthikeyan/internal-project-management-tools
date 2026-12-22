# KoinBX Backlog Tracker: Backend Flow and Functions

The server side: NestJS 11, PostgreSQL storage, WebSocket live channel. Folder: `backend/`. The browser side is in `FRONTEND-FLOW.md`.

---

## 1. Structure

```
backend/src
  main.ts            start: Nest app, WebSocket adapter, compression, CORS, port
  app.module.ts      all modules
  rpc/               the one door: REST and /api/rpc
  <module>/          routes + handlers per area
  lib/localApi/      dispatcher, database shape, passwords, rate limit, errors
  lib/server/        storage (store.ts), daily backup
  realtime/          WebSocket gateway
  files/             images and chat files
  common/            route and response helpers
```

Modules (each has `*.routes.ts` and `*.handlers.ts`): `auth`, `users`, `items` (tasks, Tickets, comments, attachments), `sprints`, `directory` (owners and PODs), `work` (hours and leave), `messages`, `notifications`, `search`, `bulk`, `audit`, `backup`, `files`, `guide` (guide pictures), `realtime`.

Start: `main.ts` creates the Nest app with `bodyParser: false` (routes read the raw request themselves for JSON, images, chat files and backups), uses `WsAdapter`, `compression()` and `cors`, and listens on `PORT` (default 4000) at `HOST` (default `127.0.0.1`; use `0.0.0.0` to reach it from other machines).

---

## 2. Request flow

1. The browser calls `/api/<path>` (REST) with the session cookie. The older single door `POST /api/rpc` with `{ method, url, params, data }` also works (tests use it).
2. `RpcService.handleRest` rejects a call not from the app (`sameApp`, 403), reads the query as `params` and the JSON body as `data` (400 if unreadable).
3. `runExclusive` runs **one request at a time** against the data, so two saves never overwrite each other.
4. The signed-in user comes from the cookie (`AuthService.userId`). Session calls (sign-out and approval calls) are answered by `AuthService.intercept`; everything else goes to `dispatch`.
5. `dispatch` (`lib/localApi/routes.ts`) compiles every route (`[METHOD, path, handler]`) into a pattern, matches the first one, decodes `:params`, **detaches** the body (so a handler never shares objects with the stored data), runs the handler, and detaches the answer.
6. On any error `discard()` drops the half-applied change from memory, so a refused request never leaves a partial change. The error becomes `{ error: { status, message } }`.
7. Success answers `{ data }` with headers `x-rev-before` and `x-rev` (and a `Set-Cookie` when a session starts or ends).
8. `save()` inside a handler writes the database and notifies the realtime gateway.

Route order matters: `/items/mine` and `/items/qa` before `/items/:id`, longer `/items/:id/...` before `/items/:id`, `/users/options` and `/users/:id/access` before `/users/:id`, `/work-entries/leaves` before `/work-entries/:id`, `/messages/...` before `/messages`.

---

## 3. Storage and backups

- **PostgreSQL** (`lib/server/postgres.ts`, `init.ts`): `DATABASE_URL` points at a PostgreSQL server (driver `pg`). When it is not set, an embedded PostgreSQL (PGlite) keeps its files in `<data folder>/pg`, so nothing has to be installed to try the app. `main.ts` calls `initStore()` before the server listens: it opens the connection, creates the tables that are missing, and reads every table into memory.
- **Tables**: `users`, `owners`, `pods`, `sprints`, `items`, `work_entries`, `leaves`, `audit_log`, `comments`, `notifications`, `attachments`, `messages`, `chat_files`, and `meta` (version, counters, read marks). Each has `id`, a few typed, indexed columns (for example `items.status`, `items.sprint_id`, `items.parent_id`, `comments.item_id`) and the whole record as `data jsonb`. There are no foreign keys: the handlers keep the links between records and delete what hangs on a record with it.
- **How a save works**: the handlers change the data in memory and call `save()` (it marks the data changed and bumps the revision). When the request ends, `runExclusive` calls `commit()` (`lib/localApi/db.ts`), which compares every record with what PostgreSQL last held and writes only the rows that changed (upserts and deletes) in **one transaction**. If the request or the write fails, the change in memory is dropped and the data goes back to what PostgreSQL holds, so a request is saved whole or not at all. One request runs at a time.
- **Start and import**: on the first start with an empty database, a `db.json` from the older JSON-file version in the data folder is imported once and renamed `db.json.imported`. A damaged `db.json` stops the start and is left untouched.
- **Still files in the data folder**: attached images (`blobs/`), chat files, `sessions.json` (only token hashes) and the guide pictures.
- Location of the data folder: `KOINBX_DATA_DIR` or `.data`.
- **Daily backup** (`dailyBackup.ts`): the first save of a new day writes `db-YYYY-MM-DD.json` into `KOINBX_BACKUP_DIR` (default `.data-backups`, never inside a served folder); only the newest `KOINBX_BACKUP_KEEP` copies stay (14 by default). Only files with that exact name are listed or deleted. A failure is reported but never stops a save.
- **Manual backup** (`backup.ts`, Super Admin): `GET /backup/export`, `POST /backup/check` (summary only, changes nothing), `POST /backup/restore`.
- **First-run import** (`files/import.ts`): moves older browser data into the server.

### 3.1 Data shapes (`lib/localApi/db.ts`)
Numeric ids, UPPER_CASE enums, ISO dates. Key records: users, owners, PODs, sprints, items, work entries, leaves, comments, attachments, direct messages, chat files, notifications, audit entries, and per-person read marks (`"task:<id>"` or `"dm:<other id>"`).

| Record | Notable fields |
|---|---|
| User | name, email, password hash, team, role, access, failedSignIns, lockedUntil, lastSignInAt |
| Item | code (`BLG-<id>` or `TKT-001`), type, title, description, status, priority, ownerId, sprintId, podId, leadId, assigneeIds, parentId, expectedEta, developerEta, readyForQaDate, completedAt, completedFrom, reopenedAt, carriedFromId, historySprintIds, hidden, createdById, createdByTeam, activity |
| Sprint | name, startDate, endDate, goal, status (ACTIVE, PAUSED, CLOSED), closedAt, commonLeaves |
| Work entry | sprintId, userId, itemIds, note, kind, fromDate, toDate, hours |
| Audit | who (id and name then), action, target, detail, time |

---

## 4. Authentication (`auth/`)

| Route | Handler | Behaviour |
|---|---|---|
| `GET /auth/setup-status` | `setupStatus` | Whether the first account must be created |
| `POST /auth/setup` | `setup` | Creates the one Super Admin, only on an empty app |
| `POST /auth/sign-in` | `signIn` | Email must be registered, else 403 "ask an admin to add you". Answers `next: PASSWORD` |
| `POST /auth/sign-in/password` | `signInWithPassword` | Checks address limit, account lock, password. On success clears failures, upgrades a weak hash, sets `lastSignInAt`, answers the user (the session cookie is set by `AuthService.complete`; the answer carries no token) |
| `GET /auth/me` | `me` | The signed-in user |
| `POST /auth/change-password` | `changePassword` | Needs the current password; a changed password ends the person's other sessions |

- **Allowed domains**: `koinbx.com`, `koinbazar.com` (`constants/auth.ts`), matched exactly after the last `@`.
- **Lock**: 5 wrong passwords lock that account for 5 minutes (429).
- **Address limit** (`rateLimit.ts`): wrong passwords per address are limited too; addresses that stopped trying are forgotten. The address comes from `x-forwarded-for` or `x-real-ip` set by the proxy; with no proxy every request counts as one address "direct".
- **Passwords** (`password.ts`): hashed; old hashes are rebuilt on a successful sign-in. Password rules are checked by `checkPassword` in `users.handlers.ts`.
- **Sessions** (`session.store.ts`): random token in an httpOnly cookie (`auth.cookie.ts`), only the hash stored; lasts a week of use and use renews it. A session counts as "in use" if its last request was recent. Ending sessions of a person except the current one is supported.
- **Multi-computer approval** (waiting sign-ins, at most three, owner's Allow) exists but is switched off.
- Disabled access and `mustChangePassword` are enforced by what each handler allows (see section 5).

---

## 5. Permissions (`lib/localApi/core.ts`, handlers)

Helpers: `requireUser`, `requireAdmin`, `isAdminUser`, `isQaUser`, `isQaTeam(team)`, `isSprintClosed`. Roles: Super Admin, Admin, User, plus the QA team (a team named QA).

| Capability | Super Admin | Admin | QA | Member |
|---|---|---|---|---|
| Create, edit, hide, delete tasks; set Lead and members | Yes | Yes | | |
| Plan, start, close, delete sprints | Yes | Yes | | |
| Owners, PODs, Bulk Upload, add people | Yes | Yes | | |
| Edit, disable, delete others; enable or disable Admin | Yes | | | |
| To Do, In progress, Ready for QA | Yes | Yes | Own | Own |
| Testing | Yes | Yes | Yes | |
| Done | Yes | Yes | Ready for QA tasks and Tickets | Own Tickets |
| Create Ticket | Yes | Yes | Yes | On a task with QA |
| Ticket assignees, priority, images | Yes | Yes | Creator | Creator |
| Ticket title, description | Creator | Creator | Creator | Creator |
| Reopen | Yes | Yes | Yes | Lead only |
| Hours | All read | All read | Own | Own |
| Backup, audit | Yes | | | |

Every rule is enforced in the handler; the screens only mirror it.

---

## 6. Items: tasks, Bugs and Tickets (`items/`)

### 6.1 Routes
`GET /items`, `GET /items/mine`, `GET /items/qa`, `POST /items`, `GET|PATCH|DELETE /items/:id`, `PATCH /items/:id/status`, `PATCH /items/:id/lead`, `PATCH /items/:id/visibility`, `POST /items/:id/reopen`, `GET|POST /items/:id/tickets`, `PATCH /items/:id/ticket`, `POST /items/hidden/remove`, plus comments and attachments (6.6).

### 6.2 Functions (`items.handlers.ts`)
| Function | What it does |
|---|---|
| `itemOut` | Turns a record into what the screens read (and activity when asked) |
| `list` | Tasks for the signed-in person's view, paged |
| `mine` | Tasks you lead, are assigned to, or nobody is on yet; only Backlog tasks (a Ticket is never a row). A task holding a Ticket assigned to you is listed so you can reach the Ticket |
| `qaQueue` | The QA queue |
| `checkHierarchy` | Parent rules (6.3) |
| `checkRefs` | Owner, sprint, POD, Lead and assignees must exist |
| `ticketCode` | Next `TKT-001`, counted separately from `BLG` |
| `createItem`, `create` | Validates and creates; new status limited to To Do, In progress or Ready for QA; notifies Lead and members |
| `applyStatus` | The status rules (6.4) |
| `update` | Edits a task with the permission checks; writes history with `logChanges`; sends notices with `announce` |
| `leadUpdate` | The Lead (or an admin) changes status, assigned users and Developer ETA; an Assigned User may set the Developer ETA |
| `changeStatus` | Status change with a note, saved together; the note becomes a comment on the task or Ticket and shows in its conversation, without notifying again |
| `reopen` | Reopens a Done task with a reason, back to `completedFrom` |
| `setVisibility` | Hide or show a task |
| `removeSelectedHidden`, `remove` | Delete permanently |
| `createTicket`, `editTicket`, `tickets` | Ticket create, edit (creator rules) and read |

### 6.3 Hierarchy
Top-level: Feature, Enhancement, Task, Tech Debt (no parent). A Bug may sit under a top-level task. A Ticket needs a parent, may sit under a task or a Bug, cannot sit under a Ticket and cannot hold children. A Bug can hold only Tickets. A top-level task holds only Bugs and Tickets. Breaking a rule returns 400 with the reason.

### 6.4 Status rules
- Statuses: To Do, In progress, Ready for QA, Testing, Blocked, On hold, Done. Priorities: Critical, High, Medium, Low, Not set.
- **Testing**: QA, Super Admin or an enabled Admin (a Ticket's own people may put the Ticket into Testing).
- **Done**: Super Admin, enabled Admin, QA (for a task Ready for QA, or a Ticket), or the creator of a Ticket for their own Ticket.
- **Ticket**: its creator, QA and admins may set any status. Others hand it to QA (Ready for QA) and, once it is with QA or Done, cannot move it. On a QA-created Ticket assignees cannot set Blocked or On hold.
- **Completing** stamps `completedAt` and remembers `completedFrom`. **Reopening** keeps the completion date, sets `reopenedAt`. **Entering Ready for QA** stamps `readyForQaDate`. History is never rewritten.
- A task **with QA** (Ready for QA, Testing) is out of the developers' hands: only QA and admins change it until it returns to a development status.
- A task in the Backlog (no sprint) can only be To Do, On hold or Blocked.

### 6.5 History and notices
`logChanges` writes one history entry per event (status change, hand-over to Ready for QA, Developer ETA set, changed or unset, one line for other fields), each with who and exact date and time; earlier entries are never touched. `announce` notifies new assignees ("assigned you"), reassignments, and followers on a status or sprint change. QA team members are told when a task is handed to them.

### 6.6 Comments and attachments
`comments.handlers.ts`: list, create (text and images), edit own within 30 minutes, delete. A task's chat IS its comments. `attachments.handlers.ts`: add and remove images (png, jpeg, webp) on a Ticket; the file bytes live in the image store under the same id.

---

## 7. Sprints (`sprints/`)

| Function | Rule |
|---|---|
| `list` | Runs `closeOverdue` first, so a running sprint whose end date passed closes itself |
| `create` | Admin. Name required and unique (not "Unplanned"). End = start + 13 days (14-day sprint). Only one runs at a time: overlapping the running sprint's dates gives 409. Created ACTIVE only if nothing is running and start is today or earlier, else PAUSED. Optional goal and company holidays |
| `update` | Admin. A closed sprint cannot change (403). Changing start moves end |
| `start` | Admin. 400 if closed; 409 if another sprint runs |
| `close` | Admin. Takes `choices` per task: `carry` (default), `backlog`, `done` |
| `remove` | Admin. 409 while ACTIVE. Its tasks return to the Backlog (POD cleared), its time logs are removed, and the deletion is audited |

`closeSprint`: the sprint becomes CLOSED (read-only, `closedAt`); the next sprint by start date becomes PAUSED; each unfinished task: **done** = marked Done in place with a history line; **carry** or **backlog** = a copy is created (new id, fresh history, `carriedFromId` points back, `historySprintIds`, a Ticket gets a new TKT code) into the next sprint or the Backlog; a copy of a child stays under the copy of its parent. Closing a closed sprint changes nothing. Result lists `from -> to` codes.

---

## 8. Owners and PODs (`directory/`)
`GET|POST /owners`, `PATCH|DELETE /owners/:id`, `GET|POST /pods`, `PATCH /pods/:id`. An owner is a name and team; deleting checks it is not in use. A POD groups a Lead and Assigned Users for a task; its chat is the task's comments.

## 9. Users (`users/`)
`list`, `listOptions` (people for pickers), `create` (Admin: name, email in an allowed domain, team, role, first password; they must change it at first sign-in), `update` (Super Admin for others), `access` (enable or disable; only Super Admin for an Admin), `remove`. Passwords are hashed and never returned (`userOut`). Role and access changes are audited.

## 10. Work and leave (`work/`)
| Function | Rule |
|---|---|
| `mySprint` | Your sprint and entries |
| `everyone` | All people's logs in a sprint, grouped (Super Admin and enabled Admin only) |
| `create`, `update`, `remove` | Own entries only. Needs from and to dates (end not before start), hours more than 0 (and within a 31-day span), a kind of work, and at least one task or a note |
| `leaves`, `addLeave`, `removeLeave` | Your own leave day: one working day inside an open sprint; fewer than full-day hours leave out part; not in a closed sprint |

## 11. Messages (`messages/`)
- Conversations are a task's POD (`task:<id>`) or one person (`dm:<id>`). Who is on a task's chat: the Lead and Assigned Users with Enabled access; for a Ticket, also the people on its task. Anyone who can open a task can write on it.
- Functions: `conversations` (newest message and unread count, own messages never count), `list`, `send`, `edit` (own text within 30 minutes), `react` (one quick emoji, again to take it back), `markRead`, `remove`, `typing` and `typingNow`, `registerFiles`.
- **Files**: step one registers details (name, type, size, length of voice or video) against `chatConfig` limits; the answer gives each file an id; step two uploads bytes to `PUT /api/chat-file/<id>`. Nothing reaches the other people until the message is sent. `canReadFile`: the uploader before sending; afterwards the two people of a DM or the people on the task. `dropFiles` removes details and bytes with the message.
- **Limits** (`lib/chatConfig.ts`): image 10 MB (jpg, jpeg, png, webp, gif), video 50 MB (mp4, webm, mov), audio 10 MB, voice 300 s, document 25 MB (pdf, Office, txt, csv, zip, rar, json, xml, sql, log), 10 files per message, code 20,000 characters, text 2000. SVG and HTML are refused because they can carry script.
- **Delete**: scope "everyone" = in a DM only your own message within 30 hours (nobody else, whatever the role); for a task, a comment's author (its words are gone); scope "me" hides it from you only, any time.
- **Typing** is in server memory only and does not change the data revision.

## 12. Notifications (`notifications/`)
`notify(item, type, actor, recipients, changes, message, options)` creates notices for the people a change concerns, never the person who acted (unless `includeActor`), saved with the change. `followers`: Lead, Assigned Users and creator. Routes: `GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/read-all`, `PATCH /notifications/:id/read`. A comment notice stores the comment id so it opens at that comment.

## 13. Search, Bulk, Audit, Backup
- `GET /search`: page finder and task search.
- Bulk (`bulk.handlers.ts`): `POST /bulk/backlog|owners|users`. `each` saves every row on its own, collects the reason for a refused row, and does not stop the others.
- Audit (`audit.ts`): `recordAudit(action, target, detail)` is called by modules; `GET /audit` for Super Admin. Entries hold who (id and name at the time), action code, target, detail, time; never a password, hash or token.
- Backup: see section 3.

## 13a. Guide pictures (`guide/`)
The Workflow Guide's screenshots are served by the backend: `GET /api/guide-image/<name>.webp`. The 292 pictures ship in `backend/assets/guide`; on start the backend copies the ones that are missing into its own store (`<data folder>/guide`, or `KOINBX_GUIDE_DIR`) and serves from there, so a picture can be replaced in that folder without a new build, and one placed there by hand is never overwritten. The route is public and read-only (the public "How it works" page shows them too), accepts only plain `.webp` names (no paths), sends `nosniff` and a one-day cache, and answers 404 JSON for anything else. The front end builds the address with `guideImage()` in `features/guide/guideImage.ts`.

## 14. Realtime (`realtime/realtime.gateway.ts`)
WebSocket `ws://host:4000/api/ws`. Only signed-in people on an allowed page (same rules as CORS) may connect. After every saved change it pushes `{ "rev": "<boot>:<n>" }` (several saves within 100 ms are sent as one push); it sends the revision only, never data. A ping every 30 s drops dead connections. If the socket is down the page polls instead.

## 15. Security summary
- httpOnly cookie sessions with hashed tokens, `sameApp` check on every call, CORS allow-list (`cors.ts`: same machine or `CORS_ORIGINS`, comma separated).
- Server listens on 127.0.0.1 by default.
- Password hashing and upgrade, per-account lock, per-address limit, allowed email domains.
- Permissions enforced in handlers; hierarchy and reference checks; error messages say why.
- File type and size checks; SVG and HTML refused; chat files readable only by the people of the chat.
- Single-request execution plus rollback on error protect data integrity.
- Audit log; daily and manual backups.

## 16. Configuration

| Variable | Meaning | Default |
|---|---|---|
| `PORT` | Listen port | 4000 |
| `HOST` | Listen address | 127.0.0.1 |
| `DATABASE_URL` | PostgreSQL connection string | not set (embedded PostgreSQL in `<data folder>/pg`) |
| `KOINBX_DATA_DIR` | Data folder (files, embedded PostgreSQL, old `db.json`) | `.data` |
| `KOINBX_BACKUP_DIR` | Daily backup folder | `.data-backups` |
| `KOINBX_BACKUP_KEEP` | Days of backups kept | 14 |
| `KOINBX_GUIDE_DIR` | Where the guide pictures are kept and served from | `<data folder>/guide` |
| `CORS_ORIGINS` | Extra allowed page origins | none |

## 17. Tests
Backend tests: audit, auth, password, rate limit, ticket permissions, leave, today, daily backup, with a shared `lib/localApi/testing/harness.ts`. Run `npm test` in `backend/`; build with `npm run build` and start with `node dist/main.js`.
