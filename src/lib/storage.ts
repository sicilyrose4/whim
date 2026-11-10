import type { AppState } from './types';
import { ALL_FORMATS } from '../data/interests';
import { DEFAULT_ACCENT, DEFAULT_THEME } from './themes';

const KEY = 'whim:v1';

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function initialState(): AppState {
  const prefersDark =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return {
    version: 1,
    onboarded: false,
    installDate: todayISO(),
    dayOffset: 0,
    interests: [],
    customInterests: [],
    formats: [...ALL_FORMATS],
    timeBudget: null,
    theme: prefersDark ? 'night' : DEFAULT_THEME,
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
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (parsed.version !== 1) return initialState();
    // merge so newly added fields always exist
    return { ...initialState(), ...parsed } as AppState;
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
