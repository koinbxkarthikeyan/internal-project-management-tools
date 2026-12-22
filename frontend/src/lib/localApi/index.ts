import { apiUrl } from "../apiBase";
import { clearReads } from "@/stores/readCacheStore";
import { LocalApiError } from "./errors";
/** What the backup screens show about a file. */
export type BackupSummary = { exportedAt: string; users: number; tasks: number; sprints: number; owners: number; entries: number; comments: number };

export { LocalApiError };


/**
 * The page's side of the shared storage. Every request the screens make goes to the backend as a real HTTP call (GET /api/items ...), which answers it from the data every computer shares; the
 * session is an httpOnly cookie the browser sends by itself. Other computers' changes are noticed through the live channel (a WebSocket the backend pushes the new revision on); while it is not open, by asking the server every few seconds whether the data's revision moved.
 */
type Method = "GET" | "POST" | "PATCH" | "DELETE";
type Rec = Record<string, unknown>;

const HEADERS = { "content-type": "application/json", "x-koinbx-client": "1" };
const UNREACHABLE = "Can't reach the KoinBX server. Check your connection and try again.";

// ---------- noticing other people's changes ----------

/** The revision of the data this page last knew about. A change this page made itself is taken in at once, so only other people's changes make the listeners run. */
let lastRev: string | null = null;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
let socket: WebSocket | undefined;
let live = false; // the live channel is open: the backend pushes every change
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let retries = 0;
let missed = false; // somebody changed the data while this tab was hidden: the screens reload when it is shown again

const POLL_MS = 3000; // asking the server, while the live channel is not open
const SAFETY_MS = 60_000; // a slow check kept even while it is open

/** A revision arrived (pushed by the backend, or answered to a poll): other people's changes run the listeners (a hidden tab waits until it is shown). */
function seen(rev: string | undefined) {
  if (!rev || rev === lastRev) return;
  const first = lastRev === null;
  lastRev = rev;
  if (first) return;
  clearReads(); // somebody else changed something: the kept page reads (stores/readCacheStore.ts) may be old
  if (document.visibilityState === "hidden") missed = true;
  else listeners.forEach((l) => l());
}

async function poll() {
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
  try {
    const res = await fetch(apiUrl("/api/rev"), { headers: { "x-koinbx-client": "1" }, cache: "no-store", credentials: "include" });
    if (!res.ok) return;
    seen(((await res.json()) as { rev?: string }).rev);
  } catch {
    // offline for a moment: the next poll tries again
  }
}

const restartTimer = () => {
  if (timer) clearInterval(timer);
  timer = listeners.size ? setInterval(() => void poll(), live ? SAFETY_MS : POLL_MS) : undefined;
};

/** The live channel (ws://.../api/ws): the backend pushes the new revision after every saved change. If it cannot open or drops, polling carries on and it is tried again with growing pauses. */
function connect() {
  if (socket || typeof WebSocket === "undefined") return;
  let ws: WebSocket;
  try {
    ws = new WebSocket(apiUrl("/api/ws").replace(/^http/, "ws"));
  } catch {
    return;
  }
  socket = ws;
  ws.onopen = () => {
    live = true;
    retries = 0;
    restartTimer();
  };
  ws.onmessage = (e) => {
    try {
      seen((JSON.parse(String(e.data)) as { rev?: string }).rev);
    } catch {
      // not ours: ignored
    }
  };
  ws.onclose = () => {
    socket = undefined;
    live = false;
    restartTimer();
    if (listeners.size) retryTimer = setTimeout(connect, Math.min(30_000, 1000 * 2 ** retries++));
  };
}

/** Called when somebody else (another computer, browser or tab) changed the shared data; the changes made on this page are already on its screens. */
export function onExternalChange(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1 && typeof window !== "undefined") {
    document.addEventListener("visibilitychange", onVisible);
    connect();
    restartTimer();
    void poll();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      restartTimer();
      document.removeEventListener("visibilitychange", onVisible);
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = undefined;
      socket?.close();
    }
  };
}
const onVisible = () => {
  if (document.visibilityState !== "visible") return;
  if (missed) {
    missed = false;
    listeners.forEach((l) => l());
  }
  void poll();
};

// ---------- requests ----------

export async function localRequest<T = unknown>(method: Method, url: string, options: { params?: Rec; data?: unknown } = {}): Promise<{ data: T; status: number }> {
  let res: Response;
  try {
    // A real HTTP call to the backend: GET /api/items?page=1, PATCH /api/users/2 ... (the method is the request's, the filters go in the address, the form in the JSON body).
    const [path, query = ""] = url.split("?");
    const search = new URLSearchParams(query);
    for (const [key, value] of Object.entries(options.params ?? {})) if (value !== undefined && value !== null) search.set(key, String(value));
    const hasBody = method !== "GET" && options.data !== undefined;
    res = await fetch(apiUrl(`/api${path}${search.size ? `?${search}` : ""}`), { method, headers: HEADERS, ...(hasBody ? { body: JSON.stringify(options.data) } : {}), cache: "no-store", credentials: "include" });
  } catch {
    throw new LocalApiError(503, UNREACHABLE);
  }
  let body: { data?: T; error?: { status?: number; message?: string } } = {};
  try {
    body = await res.json();
  } catch {
    // not an answer of ours (a proxy page, a crash): reported below
  }
  if (!res.ok) throw new LocalApiError(body.error?.status ?? res.status, body.error?.message ?? (res.status >= 500 ? "The server could not answer. Try again in a moment." : UNREACHABLE));
  // Nobody else saved in between: this page is up to date with its own change. Otherwise the next poll finds the difference and the listeners run.
  const before = res.headers.get("x-rev-before");
  const after = res.headers.get("x-rev");
  if (after && (lastRev === null || lastRev === before)) lastRev = after;
  return { data: (body.data ?? null) as T, status: 200 };
}

// ---------- backup of the shared data (Super Admin) ----------

export async function exportDatabase(): Promise<{ text: string; summary: BackupSummary }> {
  return (await localRequest<{ text: string; summary: BackupSummary }>("GET", "/backup/export")).data;
}

/** Checks a backup file's text on the server; nothing is changed. */
export async function readBackup(text: string): Promise<{ summary: BackupSummary }> {
  return (await localRequest<{ summary: BackupSummary }>("POST", "/backup/check", { data: { text } })).data;
}

export async function restoreDatabase(text: string): Promise<BackupSummary> {
  return (await localRequest<BackupSummary>("POST", "/backup/restore", { data: { text } })).data;
}

// ---------- images ----------

/** Stores the file of an attachment whose details were just registered. */
export async function uploadImage(id: number, blob: Blob): Promise<void> {
  let res: Response;
  try {
    res = await fetch(apiUrl(`/api/blob/${id}`), { method: "PUT", headers: { "x-koinbx-client": "1", "content-type": blob.type || "application/octet-stream" }, body: blob, credentials: "include" });
  } catch {
    throw new LocalApiError(503, UNREACHABLE);
  }
  if (!res.ok) throw new LocalApiError(res.status, ((await res.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? "The image could not be saved.");
}

/** An attachment's image, or `undefined` when the server has none. */
export async function downloadImage(id: number): Promise<Blob | undefined> {
  try {
    const res = await fetch(apiUrl(`/api/blob/${id}`), { headers: { "x-koinbx-client": "1" }, credentials: "include" });
    return res.ok ? await res.blob() : undefined;
  } catch {
    return undefined;
  }
}
