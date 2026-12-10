import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import type { AppState } from './types';
import { clearState, initialState, loadState, saveState, STATE_KEY, wouldWipe } from './storage';
import { applyTheme, DEFAULT_ACCENT, DEFAULT_THEME } from './themes';

type Action =
  | { type: 'patch'; patch: Partial<AppState> }
  | { type: 'update'; fn: (s: AppState) => AppState }
  | { type: 'completeOnboarding'; patch: Pick<AppState, 'interests' | 'customInterests' | 'formats' | 'theme' | 'accent' | 'timeBudget' | 'maxAge'> }
  | { type: 'skipDay' }
  | { type: 'replace'; state: AppState }
  | { type: 'reset' };

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'patch':
      return { ...state, ...action.patch };
    case 'update':
      return action.fn(state);
    case 'completeOnboarding':
      return { ...state, ...action.patch, onboarded: true };
    case 'skipDay':
      return { ...state, dayOffset: state.dayOffset + 1 };
    case 'replace':
      return action.state;
    case 'reset':
      clearState();
      return initialState();
  }
}

/** Day number since install (plus any dev skips). Day 0 = first day. */
export function currentDay(state: AppState): number {
  const [y, m, d] = state.installDate.split('-').map(Number);
  const install = new Date(y, m - 1, d).getTime();
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.max(0, Math.round((today - install) / 86_400_000)) + state.dayOffset;
}

interface Ctx {
  state: AppState;
  day: number;
  dispatch: React.Dispatch<Action>;
}

const StateContext = createContext<Ctx | null>(null);

export function StateProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);

  useEffect(() => {
    saveState(state);
  }, [state]);

  // Whim open in another window or tab: take its changes, so an older copy here can't save over them
  // (each copy saves its whole state, so the last one to save would otherwise win)
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STATE_KEY || !e.newValue) return;
      // another window starting from scratch doesn't wipe this one (only Delete account does)
      try {
        if (wouldWipe(JSON.parse(e.newValue) as AppState)) return;
      } catch {
        return;
      }
      dispatch({ type: 'replace', state: loadState() });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    applyTheme(DEFAULT_THEME, DEFAULT_ACCENT); // one look now (Figma 139:2380)
  }, [state.theme, state.accent]);

  const value = useMemo(() => ({ state, day: currentDay(state), dispatch }), [state]);
  return <StateContext.Provider value={value}>{children}</StateContext.Provider>;
}

export function useApp() {
  const ctx = useContext(StateContext);
  if (!ctx) throw new Error('useApp must be used inside StateProvider');
  return ctx;
}
