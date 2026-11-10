// Pure state transitions used by screens via dispatch({ type: 'update', fn }).
import type { AppState, Format, TimeBudget } from './types';
import { generator } from './generator/LocalTagGenerator';
import { ALL_FORMATS } from '../data/interests';

export const HAND_SIZE = 7;

export const handSignature = (s: AppState) => `${[...s.formats].sort().join(',')}|${s.timeBudget ?? 'any'}`;

/** Deal (or re-deal) today's hand. Cards already acted on stay counted, so the hand never grows past 7. */
export function ensureHand(s: AppState, day: number): AppState {
  const sig = handSignature(s);
  if (s.hands[day] && s.handSig[day] === sig) return s;
  const keep = s.handActed[day] ?? [];
  const ids = generator.dealHand({ state: s, day, keep, size: HAND_SIZE });
  return { ...s, hands: { ...s.hands, [day]: ids }, handSig: { ...s.handSig, [day]: sig } };
}

const markActed = (s: AppState, day: number, id: string): AppState => ({
  ...s,
  handActed: { ...s.handActed, [day]: [...new Set([...(s.handActed[day] ?? []), id])] },
});

export const saveForLater = (day: number, id: string) => (s: AppState): AppState => {
  const next = markActed(s, day, id);
  if (next.saved.some((x) => x.itemId === id)) return next;
  return { ...next, saved: [{ itemId: id, savedDay: day }, ...next.saved] };
};

export const notInterested = (day: number, id: string) => (s: AppState): AppState => {
  const next = markActed(s, day, id);
  return { ...next, notInterested: [...new Set([...next.notInterested, id])] };
};

export const openItem = (day: number, id: string) => (s: AppState): AppState => ({
  ...markActed(s, day, id),
  pendingFinish: id,
});

export const finishItem = (day: number, id: string, note?: string) => (s: AppState): AppState => ({
  ...s,
  pendingFinish: null,
  saved: s.saved.filter((x) => x.itemId !== id),
  finished: [{ itemId: id, day, note: note?.trim() || undefined }, ...s.finished.filter((f) => f.itemId !== id)],
});

/** "Not yet" — keep it for later on the Shelf. */
export const notFinishedYet = (day: number, id: string) => (s: AppState): AppState => {
  const base = { ...s, pendingFinish: null };
  if (base.saved.some((x) => x.itemId === id)) return base;
  return { ...base, saved: [{ itemId: id, savedDay: day }, ...base.saved] };
};

export const setTimeBudget = (t: TimeBudget | null) => (s: AppState): AppState => ({ ...s, timeBudget: t });

export const toggleFormat = (f: Format | 'all') => (s: AppState): AppState => {
  if (f === 'all') return { ...s, formats: [...ALL_FORMATS] };
  const all = s.formats.length === ALL_FORMATS.length;
  // From "all", tapping one format means "just this one".
  if (all) return { ...s, formats: [f] };
  const next = s.formats.includes(f) ? s.formats.filter((x) => x !== f) : [...s.formats, f];
  return { ...s, formats: next.length ? next : [...ALL_FORMATS] };
};

/** Opened from anywhere other than the hand (Shelf, sheets): just wait to ask "Did you finish…?" */
export const markOpened = (id: string) => (s: AppState): AppState => ({ ...s, pendingFinish: id });

export const removeSaved = (id: string) => (s: AppState): AppState => ({
  ...s,
  saved: s.saved.filter((x) => x.itemId !== id),
});

export const setNote = (id: string, note: string) => (s: AppState): AppState => ({
  ...s,
  finished: s.finished.map((f) => (f.itemId === id ? { ...f, note: note.trim() || undefined } : f)),
});

export function daysAgoLabel(verb: string, then: number, now: number): string {
  const d = now - then;
  if (d <= 0) return `${verb} today`;
  if (d === 1) return `${verb} yesterday`;
  if (d < 7) return `${verb} ${d} days ago`;
  const w = Math.floor(d / 7);
  return `${verb} ${w} week${w > 1 ? 's' : ''} ago`;
}
