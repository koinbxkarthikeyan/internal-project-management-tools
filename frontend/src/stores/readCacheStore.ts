import { create } from "zustand";

/**
 * The answers of the page reads that no other store keeps (the QA queue, one task or Subtask, the Subtasks under a task). A page that is opened again within
 * FRESH_MS shows them at once and asks nothing. Anything that could make them old throws them all away: every save made by this page (see apiClient), a change
 * made by somebody else (see lib/localApi), signing in or out. `generation` counts those, so an answer that was still on its way when it happened is not kept.
 */
const FRESH_MS = 30_000;
const CACHED = [/^\/items\/qa$/, /^\/items\/\d+$/, /^\/items\/\d+\/tickets$/];

type State = { entries: Record<string, { at: number; data: unknown }>; generation: number };

export const useReadCache = create<State>(() => ({ entries: {}, generation: 0 }));

export const isCacheable = (url: string): boolean => CACHED.some((re) => re.test(url));

export const cachedRead = (url: string): { data: unknown } | undefined => {
  const hit = useReadCache.getState().entries[url];
  return hit && Date.now() - hit.at < FRESH_MS ? { data: hit.data } : undefined;
};

export const keepRead = (url: string, data: unknown, generation: number): void => {
  if (useReadCache.getState().generation !== generation) return;
  useReadCache.setState((s) => ({ entries: { ...s.entries, [url]: { at: Date.now(), data } } }));
};

export const clearReads = (): void => useReadCache.setState((s) => ({ entries: {}, generation: s.generation + 1 }));
