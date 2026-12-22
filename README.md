# internal-project-management

KoinBX Backlog Tracker.

```
internal-project-management/
├── frontend/       # Next.js: the screens. Passes /api/* on to the backend.
├── backend/        # NestJS: the API, sign-in, roles and the data (PostgreSQL)
└── README.md
```

## Run (two terminals)

```bash
# 1. backend (http://127.0.0.1:4000)
cd backend
npm install
npm run dev            # or: npm run build && npm start

# 2. frontend (http://localhost:3000)
cd frontend
npm install
npm run dev            # or: npm run build && npm start
```

Open the frontend address. The page calls the backend directly with real HTTP requests (`GET http://<same host>:4000/api/items?page=1`, `PATCH /api/users/2`, `POST /api/auth/sign-in/password` ...), so those are the addresses you see in the browser's network list. (`POST /api/rpc` with the method and path in the body still works; the tests' helper uses it.) The backend only answers pages on the same host name (any port) or the addresses in `CORS_ORIGINS`; the sign-in cookie is shared between the two ports of one host.

| Setting | Where | Default |
| --- | --- | --- |
| `PORT`, `HOST` | backend | `4000`, `127.0.0.1` (use `HOST=0.0.0.0` to reach it from other computers) |
| `CORS_ORIGINS` | backend | none: comma-separated page addresses allowed besides the same host, e.g. `https://tracker.example.com` |
| `DATABASE_URL` | backend | PostgreSQL connection string (e.g. `postgres://user:pass@host:5432/koinbx`). Not set: an embedded PostgreSQL keeps its files in `backend/.data/pg` |
| `KOINBX_DATA_DIR` | backend | `backend/.data` (`pg/` for the embedded PostgreSQL, `blobs/`, `sessions.json`, guide pictures) |
| `KOINBX_BACKUP_DIR`, `KOINBX_BACKUP_KEEP`, `KOINBX_TIMEZONE` | backend | next to the data folder, 14 days, server zone |
| `NEXT_PUBLIC_API_URL` | frontend (set at build) | the page's own host on port 4000, e.g. `http://localhost:4000` |

## Backend (NestJS modules)

```
backend/src/
├── auth/           sessions, cookie, sign-in / setup / me / change-password, AuthService
├── users/          Team Members
├── sprints/        plan / change / start / close / delete a sprint
├── directory/      owners and PODs
├── items/          tasks and Tickets, with their comments and attachments (+ the Ticket permission tests)
├── work/           Log Work hours, leave days, the team view
├── messages/       Work Chat
├── notifications/  notifications, and notify() for the other modules
├── search/         page finder / task search
├── bulk/           Bulk Upload
├── audit/          the audit log, and recordAudit() for the other modules
├── backup/         export / check / restore of the database
├── realtime/       RealtimeModule: the live channel, ws://host:4000/api/ws (pushes the new data revision after every saved change)
├── rpc/            RpcModule / RestModule: every other /api/... address (the screens' calls, one real HTTP request each), /api/rev, and the older POST /api/rpc
├── files/          FilesModule: /api/blob, /api/chat-file, /api/import
├── common/         the Route type every module's routes use, and error answers in the shape the screens read
└── lib/            shared core: the data (localApi/db.ts), store and sessions files (server/), password hashing, rate limit, routes.ts (puts every module's routes together)
```

Each module folder has `*.handlers.ts` (the rules), `*.routes.ts` (its calls) and `*.module.ts`.

Live updates: the page opens `ws://<backend>/api/ws` (same sign-in and allowed-page rules as the API); after any saved change the backend pushes the new revision and the open screens reload. If the socket is closed, the page asks `GET /api/rev` every 3 seconds instead and reconnects with growing pauses. JSON answers are gzip/brotli compressed. Chat typing is still polled (it is kept out of the data revision on purpose).

Routes, rules and the data file are the ones the Next app had. Tests: `cd backend && npm test`.

Storage: all records live in PostgreSQL (one table per record type, see `backend/src/lib/server/postgres.ts`). The handlers still work on an in-memory copy and each request writes back only the rows it changed, in one transaction, so run one backend process. A `db.json` left by the older JSON-file version is imported once on the first start (and kept as `db.json.imported`). Attached images, chat files, sign-in sessions and the guide pictures stay as files in the data folder.

Frontend details: [frontend/README.md](frontend/README.md) (its storage notes now describe the backend).
