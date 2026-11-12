import type { AppState } from './types';
import { ALL_FORMATS } from '../data/interests';
import { DEFAULT_ACCENT, DEFAULT_THEME } from './themes';

const KEY = 'whim:v1';
/** bump to move everyone onto a new default look once */
const LOOK_VERSION = 2;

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

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (parsed.version !== 1) return initialState();
    // merge so newly added fields always exist
    const merged = { ...initialState(), ...parsed } as AppState;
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
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked — the app keeps working in memory */
  }
}

export function clearState() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
