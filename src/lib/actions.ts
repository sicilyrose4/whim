// Pure state transitions used by screens via dispatch({ type: 'update', fn }).
import type { AppState, ContentItem, Format, Path, TimeBudget, Whim } from './types';
import { getItem, rememberFound } from './library';
import { generator } from './generator';
import { ALL_FORMATS } from '../data/interests';

export const HAND_SIZE = 7;

export const handSignature = (s: AppState) =>
  `${[...s.formats].sort().join(',')}|${s.timeBudget ?? 'any'}|${s.maxAge ?? 'any'}|${[...(s.blockedSources ?? [])].sort().join(',')}|${[...s.interests, ...s.customInterests].sort().join(',')}`;

/** Deal (or re-deal) today's hand. Cards already acted on stay counted, so the hand never grows past 7. */
export function ensureHand(s: AppState, day: number): AppState {
  const sig = handSignature(s);
  if (s.hands[day] && s.handSig[day] === sig) return s;
  const keep = s.handActed[day] ?? [];
  const ids = generator.dealHand({ state: s, day, keep, size: HAND_SIZE });
  // a re-deal (new time, formats or sources) gets whim pieces that fit it too
  return { ...s, hands: { ...s.hands, [day]: ids }, handSig: { ...s.handSig, [day]: sig }, handWhims: { ...s.handWhims, [day]: false } };
}

/** Refresh stack: a whole new hand, leaving out everything shown today (saved pieces stay on the Shelf). */
export const refreshHand = (day: number) => (s: AppState): AppState => {
  const seen = [...new Set([...(s.handSeen?.[day] ?? []), ...(s.hands[day] ?? [])])];
  const ids = generator.dealHand({ state: s, day, keep: [], size: HAND_SIZE, avoid: seen, seed: `refresh-${seen.length}` });
  return {
    ...s,
    hands: { ...s.hands, [day]: ids },
    handActed: { ...s.handActed, [day]: [] },
    handSig: { ...s.handSig, [day]: handSignature(s) },
    handSeen: { ...s.handSeen, [day]: seen },
    handWhims: { ...s.handWhims, [day]: false }, // the new stack gets its own whim pieces
  };
};

const markActed = (s: AppState, day: number, id: string): AppState => ({
  ...s,
  handActed: { ...s.handActed, [day]: [...new Set([...(s.handActed[day] ?? []), id])] },
});

/** A link you brought in from outside: kept with the found pieces, and straight onto Saved. */
export const saveLink = (item: ContentItem, day: number) => (s: AppState): AppState => {
  // the same link twice is one save
  const same = (id: string) => getItem(id)?.url.replace(/\/$/, '') === item.url.replace(/\/$/, '');
  if (s.saved.some((x) => same(x.itemId))) return s;
  rememberFound([item]);
  return { ...s, saved: [{ itemId: item.id, savedDay: day }, ...s.saved.filter((x) => x.itemId !== item.id)] };
};

export const saveForLater = (day: number, id: string) => (s: AppState): AppState => {
  const next = markActed(s, day, id);
  if (next.saved.some((x) => x.itemId === id)) return next;
  return { ...next, saved: [{ itemId: id, savedDay: day }, ...next.saved] };
};

export const notInterested = (day: number, id: string) => (s: AppState): AppState => {
  const next = markActed(s, day, id);
  return { ...next, notInterested: [...new Set([...next.notInterested, id])] };
};

/** Undo a save or pass from the stack: the piece goes back where it was. */
export const undoAct = (day: number, id: string, kind: 'save' | 'pass') => (s: AppState): AppState => ({
  ...s,
  handActed: { ...s.handActed, [day]: (s.handActed[day] ?? []).filter((x) => x !== id) },
  saved: kind === 'save' ? s.saved.filter((x) => x.itemId !== id) : s.saved,
  notInterested: kind === 'pass' ? s.notInterested.filter((x) => x !== id) : s.notInterested,
});

export const openItem = (day: number, id: string) => (s: AppState): AppState => ({
  ...markActed(s, day, id),
  pendingFinish: id,
});

export const finishItem = (day: number, id: string, note?: string) => (s: AppState): AppState =>
  completePathSteps(
    {
      ...s,
      pendingFinish: null,
      saved: s.saved.filter((x) => x.itemId !== id),
      finished: [{ itemId: id, day, note: note?.trim() || undefined }, ...s.finished.filter((f) => f.itemId !== id)],
    },
    id,
    day,
  );

/** "Not yet" — keep it for later on the Shelf. */
export const notFinishedYet = (day: number, id: string, stopAt?: string) => (s: AppState): AppState => {
  const base = { ...s, pendingFinish: null };
  // a new last line replaces the old one; skipping keeps whatever was saved before
  const line = stopAt?.trim().replace(/^["“”'‘’]+|["“”'‘’]+$/g, '').trim() || base.saved.find((x) => x.itemId === id)?.stopAt;
  // it goes to In progress on Saved, at the top
  return { ...base, saved: [{ itemId: id, savedDay: day, started: true, ...(line ? { stopAt: line } : {}) }, ...base.saved.filter((x) => x.itemId !== id)] };
};

/** The piece's link, set to scroll to and highlight the line you stopped at (a text fragment: Chrome, Edge, Safari;
 *  other browsers open the page at the top). */
export const pickUpUrl = (url: string, line: string) =>
  `${url}${url.includes('#') ? '' : '#'}:~:text=${encodeURIComponent(line).replace(/-/g, '%2D')}`;

/** "23:10" or "1:02:45" → seconds; anything else → null */
export const parseStamp = (t: string): number | null => {
  const m = /^\s*(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)\s*$/.exec(t);
  if (!m) return null;
  return (Number(m[1] ?? 0) * 60 + Number(m[2])) * 60 + Number(m[3]);
};

/** A video or podcast link set to start at the time you stopped, where the site allows it (YouTube); other players
 *  (Apple Podcasts and the rest) can't be opened at a time, so they open as usual and the tile shows the time. */
export const pickUpAtUrl = (url: string, stamp: string): { url: string; jumps: boolean } => {
  const s = parseStamp(stamp);
  try {
    const u = new URL(url);
    if (s != null && /(^|\.)(youtube\.com|youtu\.be)$/.test(u.hostname)) {
      u.searchParams.set('t', `${s}s`);
      return { url: u.toString(), jumps: true };
    }
  } catch {
    /* not a full link: open it as it is */
  }
  return { url, jumps: false };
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

/* ───────── Paths ───────── */

export const MAX_ACTIVE_PATHS = 3;

export const isPathDone = (p: Path) => p.finishedOn.every((d) => d !== null);

/** The suggested next piece: the first one not finished yet, or null when the path is done.
 *  Every piece is open from the start; the order is only a suggestion. */
export function nextStep(p: Path): number | null {
  const next = p.finishedOn.findIndex((d) => d === null);
  return next === -1 ? null : next;
}

export const startPath = (topic: string, itemIds: string[], day: number) => (s: AppState): AppState => ({
  ...s,
  paths: [
    {
      id: `path-${Date.now().toString(36)}`,
      topic: topic.trim(),
      createdDay: day,
      itemIds,
      finishedOn: itemIds.map(() => null),
    },
    ...s.paths,
  ],
});

export const abandonPath = (id: string) => (s: AppState): AppState => ({
  ...s,
  paths: s.paths.filter((p) => p.id !== id),
});

/** Finishing an item anywhere also completes it as a path step, if that step is open today. */
export function completePathSteps(s: AppState, itemId: string, day: number): AppState {
  let changed = false;
  const paths = s.paths.map((p) => {
    const k = p.itemIds.indexOf(itemId);
    if (k === -1 || p.finishedOn[k] !== null) return p;
    changed = true;
    const finishedOn = [...p.finishedOn];
    finishedOn[k] = day;
    return { ...p, finishedOn };
  });
  return changed ? { ...s, paths } : s;
}

/* ───────── Whims ───────── */

export const addWhim = (text: string, matchedItemIds: string[], day: number, id = `whim-${Date.now().toString(36)}`) => (s: AppState): AppState => ({
  ...s,
  whims: [
    { id, text: text.trim(), createdDay: day, matchedItemIds },
    ...s.whims,
  ],
});

export const setWhimMatches = (id: string, matchedItemIds: string[], searchV?: number) => (s: AppState): AppState => ({
  ...s,
  whims: s.whims.map((w) => (w.id === id ? { ...w, matchedItemIds, searchV } : w)),
});

export const setWhimSearchedAs = (id: string, searchedAs: string) => (s: AppState): AppState => ({
  ...s,
  whims: s.whims.map((w) => (w.id === id ? { ...w, searchedAs } : w)),
});

export const removeWhim = (id: string) => (s: AppState): AppState => ({
  ...s,
  whims: s.whims.filter((w) => w.id !== id),
});

const markWhimActed = (s: AppState, whimId: string, itemId: string): AppState => ({
  ...s,
  whims: s.whims.map((w) =>
    w.id === whimId ? { ...w, actedItemIds: [...new Set([...(w.actedItemIds ?? []), itemId])] } : w,
  ),
});

/** Save a piece from a whim's deck to the Shelf; it leaves the deck. */
export const saveFromWhim = (whimId: string, itemId: string, day: number) => (s: AppState): AppState => {
  const next = markWhimActed(s, whimId, itemId);
  if (next.saved.some((x) => x.itemId === itemId)) return next;
  return { ...next, saved: [{ itemId, savedDay: day }, ...next.saved] };
};

/** Pass on a piece from a whim's deck; it leaves the deck and won't be suggested again. */
export const passFromWhim = (whimId: string, itemId: string) => (s: AppState): AppState => {
  const next = markWhimActed(s, whimId, itemId);
  return { ...next, notInterested: [...new Set([...next.notInterested, itemId])] };
};

export const markWhimPathed = (id: string) => (s: AppState): AppState => ({
  ...s,
  whims: s.whims.map((w) => (w.id === id ? { ...w, pathStarted: true } : w)),
});

/** A whim is back right away: its matches are ready as soon as it is caught. */
export const isWhimReady = (_w: Whim) => true;

// ── Likes and comments (kept on this phone; other people's are sample data) ──

export const toggleLike = (id: string) => (s: AppState): AppState => {
  const liked = s.liked ?? [];
  return { ...s, liked: liked.includes(id) ? liked.filter((x) => x !== id) : [...liked, id] };
};

export const addComment = (id: string, text: string, day: number) => (s: AppState): AppState => ({
  ...s,
  comments: { ...s.comments, [id]: [...(s.comments?.[id] ?? []), { text, day }] },
});
