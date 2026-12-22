# KoinBX Backlog Tracker: Frontend Flow and Functions

The browser side of the application: Next.js 16, React 19, Tailwind 4, zustand. Folder: `frontend/`. The server side is in `BACKEND-FLOW.md`.

---

## 1. Structure

```
frontend/src
  app/            routes (pages)
  features/       screens and logic, one folder per area
  components/     shared layout and UI pieces
  services/       API calls, one file per area
  stores/         zustand state
  hooks/          shared hooks
  lib/            API client, session, auth rules, helpers
  constants/      navigation, work and sidebar constants
  types/, styles/
```

| Folder | Role |
|---|---|
| `app/` | `/` and `/login` (sign-in), `/access-disabled`, `/how-it-works`, and the `(dashboard)` group: `overview`, `all-items`, `backlog`, `sprint-plan`, `owners-sprints`, `bulk-upload`, `users`, `my-task`, `my-sprint` (Log Work), `qa-workspace`, `completed`, `messages`, `settings`, `guide` |
| `features/` | `auth`, `backlog` (tasks, sprints, QA, Tickets), `bulk`, `comments`, `messages`, `notifications`, `overview`, `users`, `work`, `settings`, `search`, `guide` |
| `components/layout` | `Sidebar`, `PageHeader`, `GreetingBanner`, `PageTransitions`, `ScrollNav` (ring scroll-to-top button), `TouchDrag`, `ShortcutsButton`, `PageSkeleton` |
| `components/ui` | Buttons and controls: `FormControls` (SearchableSelect and friends), `Badge` (status and priority colours), `Toast`, `ActionsMenu`, `FilterBar`, `Collapse`, `ImageGallery`, `LeaveEditor`, `MultiDatePicker`, `AssigneeStack`, `icons`, theme toggles |
| `services/` | `backlogService`, `sprintService`, `userService`, `ownerService`, `podService`, `workService`, `leaveService`, `commentService`, `attachmentService`, `messageService`, `searchService`, `bulkService`, `authApi`, with `mappers.ts` turning server shapes into screen shapes |
| `stores/` | `backlogStore`, `myTasksStore`, `itemDetailStore`, `usersStore`, `teamStore`, `leaveStore`, `taskOrderStore`, `pagesStore`, `sidebarStore`, `themeStore` |
| `hooks/` | `useStatusFold`, `useCollapseSidebar`, `useQueryState`, `useTabKeys`, `usePresence`, `useIsPhone`, `useFitToScreen` |
| `lib/` | `apiClient`, `localApi/index.ts` (HTTP, WebSocket, revision), `auth/*` (session store, email and password rules, teams, QA team), `chatConfig`, `formValidation`, `imageOptimizer`, `today`, `preference` |

---

## 2. Startup and page shell

1. `app/layout.tsx` loads fonts, theme (saved in `localStorage.theme`, `dark` class on `<html>`) and global CSS.
2. `/` and `/login` show `LoginPage`: `EmailStep`, then `PasswordStep`, or `SetupStep` the very first time (no account exists yet).
3. Everything under `app/(dashboard)/layout.tsx` is wrapped by, in order:
   `ToastProvider` -> `AuthGate` -> `BacklogProvider` -> page shell.
4. The shell mounts the global helpers: `Sidebar` with `BacklogSidebar`, `CreateBacklogDrawer`, `QuickCreateShortcuts`, `PageTransitions`, `TouchDrag`, `ScrollNav`, `TypeToSearch`, `QuickSearch`, `ArrowDisclosure`, `SprintNotifications`, `RecentPageTracker`, `LeaveLoader`, `NotificationFeed`, `NotificationTicker`.
5. `BacklogDataGate` holds the page until tasks, sprints, PODs and owners are loaded, then renders the page.
6. A "Skip to main content" link and `main#main` provide keyboard access.

### 2.1 AuthGate rules
- Not signed in: nothing renders, go to the login page.
- Account must choose its own password (`mustChangePassword`): only Settings is reachable until it succeeds.
- Admin with access Disabled: signed out, sent to `/access-disabled`.
- Normal user with access Disabled: only Settings; other pages redirect there.
- Signed in and Enabled: everything the role permits.
- A `401` from any call clears the session (`apiClient`) and returns to sign-in.

### 2.2 Sidebar
- Groups: **Planning** (Overview, Backlog items, Sprint plan, QA Workspace, Done, with counts for the running sprint and Backlog), **Manage** (Owners, Team Members, Bulk Upload), then Work and Team pages (Log Work Sprint, Your Logged Work, My Task, Work Chat, Team Work Details), Workflow Guide, Settings.
- A page with no items is disabled with a tip ("There are no ... to show yet"); the active page is highlighted with a left indicator.
- Collapses to an icon rail (`useCollapseSidebar`, `RailTip` tooltips). Bulk Upload is hidden on phones and tablets.
- Restricted people (Team Members) see only member pages; QA also sees QA Workspace.
- Icons: Owners uses `OwnerIcon`, Team Members `UsersIcon`, Bulk Upload `UploadIcon`.

---

## 3. Data flow in the browser

```
Screen -> service (backlogService...) -> apiClient (get/post/patch/delete)
       -> lib/localApi: real HTTP call /api/...  (cookie sent by the browser)
       <- { data } or error  -> mapper -> store updated in place -> screens re-render
Another person saves -> backend pushes { rev } over /api/ws -> listeners re-read what changed
```

- `apiClient` keeps the old `{ data }` shape. `getErrorMessage`, `getErrorStatus` and `getErrorCode` turn failures into text, status (400, 401, 403, 404, 409, 429) and a short code such as `sprint_running`, `duplicate` or `sprint_closed`.
- **Revision**: the page remembers the revision it last saw. Its own saves are taken in at once; only other people's changes make listeners run. A hidden tab waits until shown.
- **Live channel**: WebSocket `/api/ws`; if it cannot open, the page polls the server every few seconds and retries with growing pauses.
- **`backlogStore`** is the one shared copy of tasks, sprints, PODs and owners. It loads once per user and access level, reuses data younger than a freshness window, changes in place after a save, and re-reads only what cannot be worked out locally (for example tasks a closed sprint carried over). Functions: load, load next page of a side, load all (for searches and filters), re-read some lists, check for a sprint that closed by itself. It never holds passwords or tokens.
- **`BacklogContext`** exposes the store to screens: items (shown and hidden), paging state, owners, create and update functions, Lead update, status change with details, refresh, and a preview of the next code (the server assigns the real one).
- `useLiveTaskUpdates` lets another tab of the same browser refresh this tab through the `storage` event.

---

## 4. Screens and their functions

### 4.1 Sign-in and setup (`features/auth`)
- `EmailStep` checks the email (allowed domains and format in `lib/auth/emailRules.ts`), `PasswordStep` signs in, `SetupStep` creates the Super Admin on first run.
- `SignOutBlock` (user menu): name, theme row, Settings, **Workflow Guide**, Sign Out.
- `AccountDisabled`, `AccessNotGranted`, `PasswordChangeNotice` cover the blocked states. `ImportBrowserData` imports old local data the first time. `SignInApprovalGate` (switched off) would ask the owner to allow a new computer.

### 4.2 Overview (`features/overview`, `features/backlog/components/OverviewPage.tsx`)
- Team view: status cards (click to open that list), "Breakdown" cards by status and priority with coloured bars and percentages, Upcoming Expected ETAs, `PageFinder` (type to jump, star to pin).
- Personal view (`?view=mine`, `PersonalOverviewPage`): your tasks, sprint progress, hours, "What are you working on today?" to log work.
- `OverviewPanels`: `Panel` and `BarChart` building blocks. `stats.ts` computes the numbers. `RecentPageTracker` remembers recent pages.

### 4.3 Backlog items (`/all-items`)
- `BacklogPage`, `BacklogList`, `BacklogItem`, `StatusCards`, `BacklogFilters`, `BacklogSearch`, `BacklogViewTabs` (Active, Hidden and others).
- Search: title, owner, person. Filter: Priority, Owner, Assigned To, Sprint, Expected ETA range under "More". Clear all resets.
- Create and edit use slide-in drawers: `CreateBacklogDrawer`, `EditBacklogDrawer`, with `OwnerSelect`, `LeadSelect`, `AssigneeField`, `TaskPlacementFields`, `ParentField`, `ImagePicker`, `FormSection`. Required fields have a star and turn red when empty; the Save button's check mark turns green as the form fills; Save stays off until something changed.
- Row menu (`RowActionsMenu`): Edit, Hide (moves to Hidden tab), Delete (`ConfirmDeleteDrawer`). Hidden tasks can be restored or removed (`RemoveHiddenDialog`).
- The table reads 10 tasks at a time; a search or filter loads the whole list first.

### 4.4 Sprint plan (`/sprint-plan`)
- Tabs: Active, Plan, Close. `SprintPlanPage`, `SprintItemsTable`, `SprintItemCard`, `SprintHeaderTitle`.
- Drag a row (grip, or press and hold on touch with `TouchDrag`) to another sprint or the Backlog (`useSprintMoves`, `sprintMoves.ts`).
- `SprintFormDrawer`, `CreateSprintDrawer`, `EditSprintDrawer`: name, start date (end is 13 days later), goal, company holidays.
- Close: `CloseSprintDrawer` lists unfinished tasks and asks, for each, Carry to next sprint, Move to Backlog, or Mark done (`carryOver.ts`).
- `SprintDownloadMenu` and `exportSprintExcel.ts` download the active sprint, the Backlog, or everything as Excel.
- `SprintNotifications` announces sprint changes (for example a sprint that closed by itself).
- Filter bar: search, Priority, Status, Owner, Assigned To. Key `S` focuses the page's search.

### 4.5 Owners (`/owners-sprints`)
`OwnersSprintsPage`, `OwnerFormDrawer`, `CreateOwnerDrawer`, `EditOwnerDrawer`, `ownerGroups.ts`: create, edit, delete owners; each owner shows its tasks per sprint. PODs: `PodFormDrawer`, `CreatePodDrawer`, `HidePodDrawer`, `ViewPodDrawer`, `SprintPods`.

### 4.6 Bulk Upload (`/bulk-upload`)
- Tabs Backlog, Owners, Team Members. A typeable table (`CellPicker` for pick cells) plus Excel upload and template download (`bulkExcel.ts`, `bulkSpecs.ts`).
- Up to 500 rows and 5 MB. A draft is kept in the browser (`bulkDraft.ts`: what was typed per tab and the open tab). Rows are checked, confirmed, sent per tab; a row the server refuses is shown with its reason while the rest are saved.
- Keys: `A` add row, `S` auto-save, `U` upload Excel, `D` download template.

### 4.7 Team Members (`/users`)
`UsersPage`, `UserFormDrawer`, `TeamsPanel`, hooks `useUsers`, `useManagedUsers`, `teamActions.ts`. Search; filter by team, role, access. Row menu: edit, enable or disable, delete (Super Admin for other people). Manage teams: add, rename, delete (only when empty). Default teams: Backend, Frontend, Mobile, Design, QA, Marketing, Blockchain.

### 4.8 My Task (`/my-task`)
`MyTaskPage`, `MyTaskBoard`: tasks you lead or are assigned to, as list or board. Status columns fold with `useStatusFold` (as many columns open as fit; In Progress is pinned and never folds by itself; empty statuses stay folded). Drag a card between columns or set status in the task page; every change asks for a short comment. Tabs My Tasks and My Lead Tasks. Order is remembered per person (`taskOrderStore`). The arrow on a card opens its Work Chat and Tickets (`ArrowDisclosure`, Down and Up keys).

### 4.9 Task page and Tickets
- `TaskWorkspace`, `TaskDetailsColumns`, `QaTaskPage`, `QaTicketPage`, `TicketPanel`, `TicketTree`, `TicketView`, `TaskTickets`.
- `BacklogDrawer` (Task details): header with a **Close** button that turns red on hover.
- `QaStatusControl` and `QaStatusDialog` set status with the required comment; `ReopenDialog` reopens with a reason; `SendBack` sends a task back to the developer; `ReopenedBadge` marks reopened tasks.
- `ActivityTimeline` shows history (who, what, exact time).
- Ticket forms: `CreateTicketDrawer`, `TicketForm`, `TicketAttachments`. `ticketFilters`, `ticketVisibility`, `ticketRefresh`, `ticketFormSlot` decide what each person sees and keep lists current. Down and Up arrows open or close task details.
- Comments (`features/comments`): `TaskComments`, `CommentBox`, `CommentsCard`, `CommentImages`, `Avatar`.

### 4.10 QA Workspace (`/qa-workspace`)
`QaWorkspacePage`, `QaTaskList`, `QaTaskBoard` (list or board), `QaTaskSummary`, `QaTaskMeta`, `qaWorkspace.ts`. Tasks Ready for QA, Testing and Done; Open for testing, Create Ticket, status control.

### 4.11 Done (`/completed`)
`CompletedPage`: finished tasks with details and history window, and Reopen.

### 4.12 Log Work (`/my-sprint`, Your Logged Work, Team Work Details)
`features/work`: log hours (sprint, tasks or note, kind, from and to date, hours), edit and delete your own entries, `LeaveEditor` and `MultiDatePicker` for leave days, `LeaveLoader` and `leaveStore` keep leave data, `exportWorkExcel.ts` downloads Excel, `utils.ts` computes totals. Admins read everyone's hours (Team Work Details); others see their own. Planned focus hours per day come from `constants/work.ts`.

### 4.13 Work Chat (`/messages`)
- `MessagesPage`, `ChatPane`, `ChatThread`, `MessageList`, `MessageBody`, `RichText`, `Composer`, `FormatToolbar`, `UploadDialog`, `PreviewModal`, `MediaViewer`, `VoicePlayer`, `CodeBlock`, `FileCard`, `TypingLine`, hooks `useThread`, `useTyping`.
- Left list: task chats and Direct messages with unread counts. The **Ticket dropdown** (SearchableSelect) lists Tickets, those with unread messages first, each with a count pill, and a "N new" pill shows the total.
- Composer: Enter sends, Shift + Enter new line, `@` mention, `+` for photos, video, voice, documents, code snippet, `Aa` formatting, emoji.
- Limits come from `lib/chatConfig.ts` (same numbers as the server): image 10 MB, video 50 MB, audio 10 MB, document 25 MB, 10 files per message, voice 5 minutes, code 20,000 characters, text 2000.
- Message actions: reply, edit own (30 minutes), react, delete for everyone or for me. Typing line shows "Name is typing...".

### 4.14 Notifications (`features/notifications`)
`NotificationBell` (count), `NotificationFeed`, `NotificationTicker`; `serverService` and `mapServer` read the server's notices, `describe.ts` writes the sentence, `open.ts` opens the task at the right place, `ping.ts` plays the alert, `store.ts` keeps the list, `forTask.ts` and `validate.ts` filter and check.

### 4.15 Settings (`/settings`)
`SettingsPage`, `SettingsCard`, `ThemeChoice` (light, dark, system), profile and password change (`PasswordChangeNotice`). Super Admin only: `DataBackupCard` (export, check, restore) and `AuditLogCard`.

### 4.16 Workflow Guide (`/guide`)
`GuidePage`, `GuideToc`, `FlowChart`, `WorkflowDoc`, `PageCards`, `ProblemsDoc`, `PopupsDoc`, `AccessList`, `GuideGallery`. Content files: `flows.ts` (role flows), `workflows.ts` (step-by-step workflows), `pages.ts`, `functions.ts`, `problems.ts`, `roles.ts`. The guide shows a person only what their role can do; pictures come from the backend (`GET /api/guide-image/<file>`, built by `guideImage()` in `features/guide/guideImage.ts`); they are no longer files of the front end.

---

## 5. Cross-cutting behaviour

| Topic | How it works |
|---|---|
| Keyboard | `B` create backlog, `O` Owners, `T` Team Members, `1 2 3` tabs, `S` Sprint plan search, `A S U D` on Bulk Upload, Down and Up arrows for task rows and details, `Esc` closes. Rules live in `features/backlog/shortcuts.ts` and a key only works where it is needed |
| Search | `QuickSearch` and `TypeToSearch` (type anywhere to search), `TaskSearchModal`, `searchService` |
| URL state | `useQueryState` keeps tabs and filters in the URL (and optionally in the browser) so reload or a shared link reopens the same view |
| Theme | Light, dark, system; `themeStore`; classes `dark` on `<html>`; Tailwind v4 tokens such as `bg-surface`, `text-muted`, `bg-accent` |
| Responsive | `useIsPhone`, `useFitToScreen`; boards fold columns; Bulk Upload hidden on small screens |
| Motion | `usePresence` animates panels and menus in and out; `PageTransitions`; global rule makes `button[aria-label^="Close"] > svg` rotate and turn red on hover |
| Scroll | `ScrollNav`: a floating ring button that shows after 240 px of scrolling and draws scroll progress, hidden while a modal is open |
| Accessibility | Skip link, labelled navigation, `aria-current`, visible focus, tooltips with reasons for disabled items |
| Toasts | `ToastProvider` messages after saves and errors |

---

## 6. Validation on the page
`lib/formValidation.ts`, email and password rules in `lib/auth`, and per-form checks: required fields marked with a star and shown red when empty, sprint dates, hours more than zero, chat limits refused early with a message. The server repeats every check; the page is only the first line.

## 7. Tests and tooling
Vitest unit tests: shortcuts, status options, ticket filters, work utils, leave store, today. Playwright e2e specs in `frontend/tests/e2e` (auth, work). Lint: `npm run lint`; type check: `npx tsc --noEmit`. Build tip: temporary `.next-*` folders must be removed (Tailwind scans non-ignored folders; `globals.css` has `@source not "../../.next-*"`).
