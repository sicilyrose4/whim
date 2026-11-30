import type { AppState } from './types';
import { ALL_FORMATS } from '../data/interests';
import { DEFAULT_ACCENT, DEFAULT_THEME } from './themes';
import { getItem } from './library';

const KEY = 'whim:v1';
export const STATE_KEY = KEY;
// a copy of the last set-up state, so nothing but Delete account can blank everything
const BACKUP = 'whim:backup';
// set by Delete account: starting fresh is wanted, don't restore the backup
const RESET = 'whim:reset';

/** True when a fresh, not-set-up state would wipe out a set-up one without Delete account asking for it. */
export function wouldWipe(next: AppState): boolean {
  try {
    return !next.onboarded && !localStorage.getItem(RESET) && !!localStorage.getItem(BACKUP);
  } catch {
    return false;
  }
}

function backup(): AppState | null {
  try {
    const raw = localStorage.getItem(BACKUP);
    return raw ? (JSON.parse(raw) as AppState) : null;
  } catch {
    return null;
  }
}
/** bump to move everyone onto a new default look once */
const LOOK_VERSION = 3;

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function initialState(): AppState {
  return {
    version: 1,
    onboarded: false,
    installDate: todayISO(),
    dayOffset: 0,
    interests: [],
    customInterests: [],
    formats: [...ALL_FORMATS],
    timeBudget: null,
    theme: DEFAULT_THEME,
    accent: DEFAULT_ACCENT,
    saved: [],
    notInterested: [],
    finished: [],
    paths: [],
    whims: [],
    hands: {},
    handActed: {},
    handSig: {},
    pendingFinish: null,
    dismissedNotices: [],
    lookVersion: LOOK_VERSION,
  };
}

/** Pieces with "web-" ids came from a test finder that no longer exists. Strip them out
 *  (a whim left empty gets searched again on load; a path that used one is let go). */
/** Drops pieces that can't be shown any more: test pieces, pieces taken out of the library, and found
 *  pieces that were cleared (subscription-only sites). A whim left with nothing searches again. */
function withoutTestPieces(s: AppState): AppState {
  const test = (id: string) => id.startsWith('web-') || !getItem(id);
  const touched =
    s.whims.some((w) => w.matchedItemIds.some(test)) ||
    s.paths.some((p) => p.itemIds.some(test)) ||
    s.saved.some((x) => test(x.itemId)) ||
    s.finished.some((x) => test(x.itemId));
  if (!touched) return s;
  return {
    ...s,
    whims: s.whims.map((w) => ({ ...w, matchedItemIds: w.matchedItemIds.filter((id) => !test(id)) })),
    paths: s.paths.filter((p) => !p.itemIds.some(test)),
    saved: s.saved.filter((x) => !test(x.itemId)),
    finished: s.finished.filter((x) => !test(x.itemId)),
  };
}

export function loadState(): AppState {
  const loaded = loadSaved();
  // blanked without Delete account (another window, a glitch): bring back the last set-up state
  if (wouldWipe(loaded)) {
    const b = backup();
    if (b) return { ...initialState(), ...b };
  }
  return loaded;
}

function loadSaved(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (parsed.version !== 1) return initialState();
    // merge so newly added fields always exist
    const merged = withoutTestPieces({ ...initialState(), ...parsed } as AppState);
    // "How recent" is now a slider topping out at 2 years: the old 5- and 10-year choices become "Any time"
    if ((merged.maxAge ?? 0) > 2) merged.maxAge = null;
    // v2: the pink Blossom look becomes the default, and My stack drops its time filter
    if (parsed.lookVersion !== LOOK_VERSION) {
      return { ...merged, theme: DEFAULT_THEME, accent: DEFAULT_ACCENT, timeBudget: null, lookVersion: LOOK_VERSION };
    }
    return merged;
  } catch {
    return initialState();
  }
}

export function saveState(state: AppState) {
  try {
    const json = JSON.stringify(state);
    // unchanged: don't write (a write tells every other open window to reload)
    if (localStorage.getItem(KEY) !== json) localStorage.setItem(KEY, json);
    if (state.onboarded) {
      localStorage.setItem(BACKUP, json);
      localStorage.removeItem(RESET); // set up again after a Delete account
    }
  } catch {
    /* storage full or blocked — the app keeps working in memory */
  }
}

export function clearState() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(BACKUP);
    localStorage.setItem(RESET, '1');
  } catch {
    /* ignore */
  }
}
