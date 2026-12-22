# KoinBX Backlog Tracker: Full Workflow

How work moves through the application, from the first sign-in to closing a sprint. It follows the in-app Workflow Guide (`/guide`) and the app's permission rules.

## 1. What the app is

An internal tool for planning and tracking engineering work.

| Part | Stack |
|---|---|
| Frontend | Next.js 16, React 19, Tailwind 4 (`frontend/`) |
| Backend | NestJS 11 (`backend/`) |

Core ideas:

- **Task** (backlog item, code `BLG-n`): one piece of work with an Owner, a Lead, Team Members, a type, a priority, an Expected ETA and a status.
- **Sprint**: a dated period that holds tasks. A sprint lasts one week (7 days), and only one sprint runs at a time.
- **Backlog**: tasks that are not yet in a sprint.
- **Ticket**: one problem QA finds on a task. It has its own status, assignee and priority.
- **Work Chat**: conversation on a task, on a Ticket, or as a direct message.
- **Work log**: hours a person records against a task in a sprint.

## 2. Roles and access

| Role | Who | Menu |
|---|---|---|
| Super Admin | Created at first start | Every page, plus data backup and audit log |
| Admin | Added by Super Admin | Every page except backup and audit log |
| Team Member | Any developer | My Overview, Log Work Sprint, Your Logged Work, My Task, Work Chat, Settings, Workflow Guide |
| Team Member (QA) | A member of the QA team | The member pages plus QA Workspace |

| Action | Super Admin | Admin | QA | Member |
|---|---|---|---|---|
| Create, edit, hide, delete tasks | Yes | Yes | No | No |
| Choose Lead and Team Members | Yes | Yes | No | No |
| Plan, start, close sprints; move tasks | Yes | Yes | No | No |
| Owners, Bulk Upload | Yes | Yes | No | No |
| Add people | Yes | Yes | No | No |
| Edit, disable, delete others; enable or disable an Admin | Yes | No | No | No |
| Set To Do, In progress, Ready for QA | Yes | Yes | Own tasks | Own tasks |
| Set Testing, Done | Yes | Yes | Tasks that are Ready for QA | No |
| Create a Ticket | Yes | Yes | Yes | Only on a task that is with QA |
| Send a task back to the developer | Yes | Yes | Yes | No |
| Reopen a Done task | Yes | Yes | Yes | Only if Lead |
| Log own hours | Yes | Yes | Yes | Yes |
| Read logged hours (Team Work Details) | Everyone's | Everyone's | Own | Own |
| Data backup, audit log | Yes | No | No | No |

## 3. Pages

| Page | Route | For |
|---|---|---|
| Overview / My Overview | `/overview` | Everyone. Status and priority breakdown, upcoming ETAs, page finder |
| Backlog items | `/all-items` | Admins. Every task, search, filters, create and edit |
| Sprint plan | `/sprint-plan` | Admins. Active, Plan and Close tabs; drag tasks between sprints |
| Owners and Sprints | `/owners-sprints` | Admins. Owners and their tasks per sprint |
| Bulk Upload | `/bulk-upload` | Admins. Excel upload for tasks and people (up to 500 rows, 5 MB) |
| Team Members | `/users` | Admins. People, teams, roles, access |
| My Task | `/my-task` | Everyone. Own tasks as a list or board |
| QA Workspace | `/qa-workspace` | QA and admins. Tasks from Ready for QA to Done |
| Done | `/completed` | Finished tasks with history and Reopen |
| Log Work Sprint, Your Logged Work, Team Work Details | `/my-sprint` and related | Hours logging and reading |
| Work Chat | `/messages` | Task chats, Ticket chats, direct messages |
| Settings | `/settings` | Name, password, theme. Backup and audit log for Super Admin |
| Workflow Guide | `/guide` | Role flows, workflows, page tour |

## 4. First start and setup (Super Admin)

1. **First sign-in.** The first time the app opens it asks to create the Super Admin account. After that, everyone signs in with email and password.
2. **Settings.** Set name, password and colour theme.
3. **Teams.** In Team Members, open Manage teams. Add, rename or delete teams. A team can only be deleted when empty.
4. **People.** Add a person with name, email, team, role and a first password. They must choose their own at first sign-in. Or use Bulk Upload, Team Member tab, with the Excel template.
5. **Owners.** Create the owners tasks are filed under (a name and a team).
6. **First sprint.** Plan New Sprint: name, dates, goal.
7. **Backup.** Settings can export a backup file or restore one (Super Admin only).

## 5. Life of a task

```
Create -> Plan in sprint -> To Do -> In progress -> Ready for QA -> Testing -> Done -> Sprint close
                              |            |                          |          |
                          Blocked / On hold                 Tickets / Send back   Reopen
```

1. **Create.** Admin presses Create backlog (sidebar, or key `B`). Required: Owner, Title, Type (Feature, Enhancement, Task, Bug, Tech Debt), Sprint or Backlog, Lead, Team Members. Optional: Priority, Description, Expected ETA, Notes. Saved with the next `BLG` number. The Lead and Team Members are notified. Many tasks at once: Bulk Upload.
2. **Plan.** On Sprint plan, drag the task from the Backlog into a sprint. It starts as To Do. A task still in the Backlog can only be To Do, On hold or Blocked.
3. **Work.** The Lead or a Team Member opens the task on My Task and sets In progress. Every status change needs a short comment, which appears in the task's Work Chat. Cards can also be dragged on the board.
4. **Blocked or On hold.** Set when work cannot go on, with the reason in the comment (admins set these).
5. **Hand to QA.** Set Ready for QA. The QA team is notified and the Ready for QA date is set. QA now owns the next steps.
6. **Testing.** QA sets Open for testing (with a short comment). Each problem found becomes a Ticket under the task.
7. **Done.** QA or an admin sets Done when every Ticket is closed.
8. **Reopen.** A Done task can be reopened with a reason. It goes back one step.
9. **Close the sprint.** Unfinished tasks are carried forward (see section 7).

Every change is written to the task's history (Done page, or View on a task of a closed sprint).

Status rules per role:

- Team Member: To Do, In progress, Ready for QA on own tasks.
- QA: the same, plus Testing and Done on tasks that are Ready for QA.
- Admin and Super Admin: every status, including Done, Blocked, On hold.

## 6. QA and Tickets

1. Open **QA Workspace**. Tasks handed over appear as Ready for QA. Switch between list and board.
2. On a task press **Open for testing**, write a short comment, press Open. Status becomes Testing.
3. Press **Create Ticket** for each problem: title, description (images allowed), priority, status, assignee. Save Ticket. A developer can create a Ticket on a task that is with QA.
4. The Ticket has its own page: status, assignee, priority, Work Chat and Activity. Only the creator edits title and description.
5. The developer fixes each Ticket and hands it back as Ready for QA.
6. QA checks the fix: set the Ticket to Done if it works, or **Send back to developer** with what still needs fixing.
7. When every Ticket is Done, QA sets the task to Done.

Bugs are tracked as Tickets under a task, or as a task of type Bug. QA notifications arrive on the bell at the top of the page.

## 7. Sprints

| Step | Where | What |
|---|---|---|
| Plan | Sprint plan, Plan tab | Plan New Sprint with name, dates, goal. The end date is the start plus 6 days. A new sprint cannot overlap the running one |
| Start | Plan tab | A planned sprint waits until the running sprint closes (it then starts today; with none planned, a new sprint is created and started) or Start sprint is pressed |
| Run | Active tab | Drag tasks between sprints and the Backlog |
| Close | Close tab | Lists what was finished. Press Close sprint |
| Carry forward | Close dialog | For each open task: next sprint, Backlog, or mark done |

A task of a closed sprint opens read-only and cannot be hidden or deleted.

## 8. Logging work

Everyone logs their own hours on **Log Work Sprint** against a task in the sprint ("What are you working on today?" on My Overview). Hours show on **Your Logged Work**. Admins read everyone's hours in Team Work Details; QA and members see only their own.

## 9. Work Chat and notifications

- Chats: a task chat, a Ticket chat, or a direct message under Direct messages.
- Enter sends, Shift + Enter is a new line, `@` mentions someone. Messages up to 2000 characters.
- Attach with `+`: photos (10 MB, JPG, PNG, WebP, GIF), video (50 MB, MP4, WebM, MOV), documents (25 MB), voice notes (up to 5 minutes), code snippets (up to 20,000 characters). Up to 10 files of one kind per message.
- Formatting with `Aa` (bold, italic, lists, quote, link, code) and emoji.
- In the Ticket dropdown, Tickets with unread messages come first, with a count pill. A "new" pill shows the total.
- Notifications (bell): assigned or reassigned, status changes, Ready for QA, mentions, new Tickets.

## 10. People management (admins)

- **Team Members**: search, filter by team, role, access. Row menu edits, disables or deletes (Super Admin only for other people; enable or disable an Admin is Super Admin only).
- **Owners**: create, edit, delete from the row menu.
- **Backlog**: Hide moves a task to the Hidden tab. Delete removes it for good.
- **Audit log** (Super Admin): who changed roles, access and passwords.

## 11. End-to-end summary

1. Super Admin sets up teams, people, owners and the first sprint.
2. Admin creates tasks (or Bulk Upload) and plans them into the sprint.
3. Developers set In progress, log hours, chat on the task, then Ready for QA.
4. QA tests, files Tickets, developers fix, QA verifies each Ticket.
5. QA or an admin marks the task Done; it can be reopened with a reason.
6. Admin closes the sprint and carries unfinished tasks forward; the next sprint starts.
7. Overview shows status and priority health at every step.
