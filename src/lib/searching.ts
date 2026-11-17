import { useSyncExternalStore } from 'react';

/** Whims whose search is still running, so the Whims screen can say "Finding results…". Kept in memory only. */
const ids = new Set<string>();
const listeners = new Set<() => void>();
let snapshot: ReadonlySet<string> = new Set();

const emit = () => {
  snapshot = new Set(ids);
  listeners.forEach((l) => l());
};

export function markSearching(id: string, on: boolean) {
  if (on) ids.add(id);
  else ids.delete(id);
  emit();
}

export function useSearching(): ReadonlySet<string> {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snapshot,
  );
}

/** Wait at least `ms` (searches that come back instantly still get a moment of "Finding results…"). */
export const atLeast = <T,>(p: Promise<T>, ms: number) =>
  Promise.all([p, new Promise((r) => setTimeout(r, ms))]).then(([v]) => v);
