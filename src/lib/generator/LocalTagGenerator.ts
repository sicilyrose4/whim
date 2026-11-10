import { INTERESTS, interestLabel } from '../../data/interests';
import { LIBRARY } from '../library';
import type { AppState, ContentItem } from '../types';
import { fitsTime, type ContentGenerator, type HandContext } from './ContentGenerator';

/* Small seeded RNG so a day's hand is stable across reloads. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const norm = (s: string) => s.toLowerCase().trim();

/** Does free text (a custom interest, whim, or path topic) touch this item? */
export function textMatchScore(text: string, item: ContentItem): number {
  const words = norm(text).split(/[^a-z0-9']+/).filter((w) => w.length > 2);
  if (!words.length) return 0;
  const hay = [item.title, item.blurb, ...item.keywords, ...item.topics.map(interestLabel)]
    .join(' ')
    .toLowerCase();
  let score = 0;
  for (const w of words) if (hay.includes(w)) score += 1;
  // aliases: "astronomy" → space, "buildings" → design, etc.
  for (const interest of INTERESTS) {
    if (!item.topics.includes(interest.id)) continue;
    if (interest.aliases.some((a) => norm(text).includes(a)) || norm(text).includes(norm(interest.label))) {
      score += 2;
    }
  }
  return score;
}

function interestScore(item: ContentItem, state: AppState): number {
  let s = 0;
  for (const t of item.topics) if (state.interests.includes(t)) s += 3;
  for (const c of state.customInterests) s += Math.min(4, textMatchScore(c, item) * 1.5);
  return s;
}

export class LocalTagGenerator implements ContentGenerator {
  reasonFor(item: ContentItem, state: AppState): string {
    const custom = state.customInterests.find((c) => textMatchScore(c, item) > 0);
    if (custom) return `Because you mentioned ${custom}`;
    const topic = item.topics.find((t) => state.interests.includes(t));
    if (topic) return `Because you’re curious about ${interestLabel(topic).toLowerCase()}`;
    return 'A little outside your usual. Wander in?';
  }

  dealHand({ state, day, keep, size }: HandContext): string[] {
    const rand = mulberry32(hashString(`${state.installDate}:${day}:${state.formats.join()}:${state.timeBudget}`));

    // Items seen in the last 3 hands step aside so the hand stays fresh.
    const recent = new Set<string>();
    for (let d = day - 3; d < day; d++) (state.hands[d] ?? []).forEach((id) => recent.add(id));

    const excluded = new Set<string>([
      ...keep,
      ...state.notInterested,
      ...state.saved.map((s) => s.itemId),
      ...state.finished.map((f) => f.itemId),
      ...state.paths.flatMap((p) => p.itemIds),
    ]);

    const pool = LIBRARY.filter((i) => !excluded.has(i.id) && state.formats.includes(i.format));

    // Relax constraints step by step until the hand can be filled.
    const tiers: ContentItem[][] = [
      pool.filter((i) => fitsTime(i, state.timeBudget) && !recent.has(i.id)),
      pool.filter((i) => fitsTime(i, state.timeBudget)),
    ];

    const need = size - keep.length;
    const picked: ContentItem[] = [];
    const formatCount: Record<string, number> = {};
    for (const id of keep) {
      const f = LIBRARY.find((i) => i.id === id)?.format;
      if (f) formatCount[f] = (formatCount[f] ?? 0) + 1;
    }

    const weigh = (i: ContentItem) => interestScore(i, state) + rand() * 2.5;

    for (const tier of tiers) {
      const scored = tier
        .filter((i) => !picked.includes(i))
        .map((i) => ({ i, w: weigh(i) }))
        .sort((a, b) => b.w - a.w);

      const matches = scored.filter((s) => interestScore(s.i, state) > 0);
      const wanderers = scored.filter((s) => interestScore(s.i, state) === 0);

      // Mostly your interests, plus one card from outside them for discovery.
      const reserveWander = picked.length === 0 && wanderers.length > 0 && need >= 5 ? 1 : 0;
      const maxPerFormat = state.formats.length >= 3 ? 2 : need;

      for (const { i } of matches) {
        if (picked.length >= need - reserveWander) break;
        if ((formatCount[i.format] ?? 0) >= maxPerFormat) continue;
        picked.push(i);
        formatCount[i.format] = (formatCount[i.format] ?? 0) + 1;
      }
      // second pass ignores the per-format cap if we're still short
      for (const { i } of matches) {
        if (picked.length >= need - reserveWander) break;
        if (!picked.includes(i)) picked.push(i);
      }
      for (const { i } of wanderers) {
        if (picked.length >= need) break;
        if (!picked.includes(i)) picked.push(i);
      }
      if (picked.length >= need) break;
    }

    // Shuffle lightly so the wander card isn't always last.
    const ids = picked.slice(0, need).map((i) => i.id);
    for (let k = ids.length - 1; k > 0; k--) {
      const j = Math.floor(rand() * (k + 1));
      [ids[k], ids[j]] = [ids[j], ids[k]];
    }
    return [...keep, ...ids];
  }
}

export const generator: ContentGenerator = new LocalTagGenerator();
