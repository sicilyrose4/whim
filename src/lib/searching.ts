import type { Dispatch } from 'react';
import { generator } from './generator';
import { setWhimMatches, setWhimSearchedAs } from './actions';
import type { AppState } from './types';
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

/** Bump when the search gets better: whims found with an older one are searched again once. */
export const SEARCH_VERSION = 4;

/** Find things for a whim: fix any typo first, take at least `minMs` (so the search can finish properly),
 *  and show "Finding results…" on the Whims screen meanwhile. */
export async function searchWhim(
  id: string,
  text: string,
  state: AppState,
  dispatch: Dispatch<any>,
  minMs = 0,
  /** a refresh: leave these out so different pieces come back */
  avoid: string[] = [],
): Promise<number> {
  markSearching(id, true);
  try {
    const fixed = generator.fixSpelling ? await generator.fixSpelling(text) : text;
    if (fixed !== text) dispatch({ type: 'update', fn: setWhimSearchedAs(id, fixed) });
    // never what a stack has shown: whims and the stack each bring their own pieces
    const inStacks = [...Object.values(state.hands).flat(), ...Object.values(state.handSeen ?? {}).flat()];
    const asked = { ...state, notInterested: [...state.notInterested, ...avoid, ...inStacks] };
    const ids = (await atLeast(generator.answerWhim(fixed, asked), minMs)).filter((x) => !avoid.includes(x));
    if (ids.length) dispatch({ type: 'update', fn: setWhimMatches(id, ids, SEARCH_VERSION) });
    return ids.length;
  } catch {
    /* offline: the retry on the next visit tries again */
    return 0;
  } finally {
    markSearching(id, false);
  }
}
