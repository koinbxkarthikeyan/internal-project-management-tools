import { create } from "zustand";

/** The pages this person pinned (by hand) and the ones they opened last, newest first. Saved in this browser only; read after the page loads (`load`), so the first paint matches the server. */
const KEY = "pages:v1";
const RECENT_MAX = 6;

type State = {
  pinned: string[];
  recent: string[];
  load: () => void;
  togglePin: (href: string) => void;
  visit: (href: string) => void;
};

const save = (s: Pick<State, "pinned" | "recent">) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ pinned: s.pinned, recent: s.recent }));
  } catch {
    /* private window: the lists just last for this visit */
  }
};

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

export const usePagesStore = create<State>((set, get) => ({
  pinned: [],
  recent: [],
  load: () => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}");
      set({ pinned: strings(raw?.pinned), recent: strings(raw?.recent) });
    } catch {
      /* nothing saved */
    }
  },
  togglePin: (href) => {
    const pinned = get().pinned.includes(href) ? get().pinned.filter((h) => h !== href) : [...get().pinned, href];
    set({ pinned });
    save({ pinned, recent: get().recent });
  },
  visit: (href) => {
    if (get().recent[0] === href) return;
    const recent = [href, ...get().recent.filter((h) => h !== href)].slice(0, RECENT_MAX);
    set({ recent });
    save({ pinned: get().pinned, recent });
  },
}));
