import raw from '../data/library.json';
import type { ContentItem } from './types';
import { isPaywalled } from './paywalls';

/** The hand-picked seed library. The daily stack only ever deals from this. */
export const LIBRARY = raw as ContentItem[];

const byId = new Map(LIBRARY.map((i) => [i.id, i]));

/* ───────── Pieces found on the web for whims and paths ─────────
 * Kept in their own localStorage key so the main state stays small, and loaded
 * into the same lookup as the library so Shelf, History and paths just work. */

const FOUND_KEY = 'whim:found';

function readFound(): Record<string, ContentItem> {
  try {
    const all = JSON.parse(localStorage.getItem(FOUND_KEY) ?? '{}') as Record<string, ContentItem>;
    // "web-" pieces came from a test finder that no longer exists, and subscription-only sites are never kept: drop them
    // (links you saved yourself are always kept: that's your call, not Whim's)
    // and Wikipedia pages are no longer kept as results (not a source Whim recommends)
    const stale = Object.keys(all).filter(
      (id) => id.startsWith('web-') || (!id.startsWith('mine-') && (isPaywalled(all[id]?.url) || /wikipedia\.org/.test(all[id]?.url ?? ''))),
    );
    if (stale.length) {
      stale.forEach((id) => delete all[id]);
      localStorage.setItem(FOUND_KEY, JSON.stringify(all));
    }
    return all;
  } catch {
    return {};
  }
}

const found = readFound();
for (const item of Object.values(found)) byId.set(item.id, item);

/** Another tab or window may have found pieces since this one loaded: pick them up. */
let lastRaw: string | null = null;
function mergeStoredFound() {
  const raw = localStorage.getItem(FOUND_KEY);
  if (raw === lastRaw) return; // nothing new stored since the last look
  lastRaw = raw;
  for (const [id, item] of Object.entries(readFound())) {
    if (!found[id]) {
      found[id] = item;
      byId.set(id, item);
    }
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === FOUND_KEY) mergeStoredFound();
  });
}

export function rememberFound(items: ContentItem[]) {
  // merge first, so this tab never writes over pieces another tab just found
  mergeStoredFound();
  for (const item of items) {
    found[item.id] = item;
    byId.set(item.id, item);
  }
  try {
    localStorage.setItem(FOUND_KEY, JSON.stringify(found));
  } catch {
    /* storage full: the pieces still work for this visit */
  }
}

/** Library + found pieces, e.g. to tell the finder what you already have. */
export function allItems(): ContentItem[] {
  return [...byId.values()];
}

/** Recent enough for the "How recent" setting. A piece with no known date isn't held against it. */
export function fitsAge(item: Pick<ContentItem, 'year'>, maxAge: number | null | undefined, now = new Date().getFullYear()): boolean {
  return !maxAge || !item.year || now - item.year < maxAge;
}

export function getItem(id: string): ContentItem | undefined {
  const hit = byId.get(id);
  if (hit || !/^(free|mine)-/.test(id)) return hit;
  // found in another tab after this one loaded
  mergeStoredFound();
  return byId.get(id);
}

export function hasRealUrl(item: ContentItem): boolean {
  return item.url !== 'TODO_URL';
}
