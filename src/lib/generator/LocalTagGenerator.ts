import { INTERESTS, interestById, interestLabel } from '../../data/interests';
import { fitsAge, getItem, LIBRARY, sourceAllowed } from '../library';
import type { AppState, ContentItem } from '../types';
import { fitsTime, PATH_LENGTH, type ContentGenerator, type HandContext, type PathPlan } from './ContentGenerator';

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

export const STOPWORDS = new Set(
  'the and for are but not you all any can had her was one our out has his how its may new now see two who why what when where which with from that this they them then than there their about into more most some such very just also does did do get got make makes made like want know think would could should really things thing stuff work works'.split(' '),
);

/** Does free text (a custom interest, whim, or path topic) touch this item? */
/** Is this piece about the whole question, not just one word of it? ("why are whales so big" isn't "big ideas")
 *  Short questions need every word; longer ones most of them. */
export function aboutQuestion(text: string, item: ContentItem): boolean {
  const words = norm(text)
    .split(/[^a-z0-9']+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
  if (!words.length) return false;
  const hits = words.filter((w) => textMatchScore(w, item) >= 3).length;
  return hits >= (words.length <= 2 ? words.length : Math.ceil(words.length * 0.6));
}

export function textMatchScore(text: string, item: ContentItem): number {
  const words = norm(text)
    .split(/[^a-z0-9']+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
  if (!words.length) return 0;
  const hay = ` ${[item.title, item.blurb, ...item.keywords, ...item.topics.map(interestLabel)]
    .join(' ')
    .toLowerCase()
    .replace(/[^a-z0-9']+/g, ' ')} `;
  const variants = (w: string) => [...new Set([w, w.replace(/s$/, ''), w.replace(/es$/, ''), w.replace(/ing$/, '')])];
  const has = (h: string, w: string) => variants(w).some((v) => v.length > 2 && new RegExp(` ${v}(s|es|ing|y)? `).test(h));

  let score = 0;
  // Direct keyword hits count most…
  for (const w of words) if (has(hay, w)) score += 3;
  // …broad interest aliases ("astronomy" → space) count a little.
  for (const interest of INTERESTS) {
    if (!item.topics.includes(interest.id)) continue;
    const terms = [...interest.aliases, norm(interest.label)];
    if (words.some((w) => terms.some((a) => variants(w).includes(a)))) score += 1;
  }
  return score;
}

/** how well a narrower interest's words fit a piece: its name and its aliases each count once, at most */
function subInterestHit(label: string, aliases: string[], item: ContentItem): number {
  return Math.max(textMatchScore(label, item), ...aliases.map((a) => textMatchScore(a, item)));
}

function interestScore(item: ContentItem, state: AppState): number {
  let s = 0;
  for (const t of item.topics) if (state.interests.includes(t)) s += 3;
  // narrower interests (Astronomy, Jazz…): their own words, plus a little for the broad topic they sit under
  for (const id of state.interests) {
    const n = interestById(id);
    if (!n?.parent) continue;
    const hit = subInterestHit(n.label, n.aliases, item);
    if (hit) s += Math.min(4, hit * 1.5);
    if (item.topics.includes(n.parent)) s += hit ? 1 : 0.5;
  }
  for (const c of state.customInterests) s += Math.min(4, textMatchScore(c, item) * 1.5);
  return s;
}

/* ───────── Taste: what you've done lately, not just what you said at the start ─────────
   Saves, finishes and hearts pull a piece's topics and creators up; passes push them down a little
   (a pass is about one piece, so it never cancels an interest outright); recent whims and paths
   (what you've searched for) pull matching pieces up. Recent things count most: weight halves every 14 days. */
export interface Taste {
  topics: Map<string, number>;
  creators: Map<string, number>;
  formats: Map<string, number>;
  /** recent whim and path wording, with how much each still counts */
  searches: { text: string; w: number }[];
}

const HALF_LIFE = 14;
const fade = (day: number, then: number | undefined) => (then === undefined ? 0.6 : Math.pow(0.5, Math.max(0, day - then) / HALF_LIFE));

export function tasteOf(state: AppState, day: number): Taste {
  const topics = new Map<string, number>();
  const creators = new Map<string, number>();
  const formats = new Map<string, number>();
  const add = (id: string, w: number) => {
    const item = getItem(id);
    if (!item) return;
    for (const t of item.topics) topics.set(t, (topics.get(t) ?? 0) + w);
    if (item.creator) creators.set(item.creator, (creators.get(item.creator) ?? 0) + w);
    formats.set(item.format, (formats.get(item.format) ?? 0) + w);
  };
  for (const s of state.saved) add(s.itemId, 1.5 * fade(day, s.savedDay));
  for (const f of state.finished) add(f.itemId, 1.8 * fade(day, f.day));
  for (const id of state.liked ?? []) add(id, 0.8);
  // passes: no dates are kept, so the latest 40 count, gently
  for (const id of state.notInterested.slice(-40)) add(id, -0.7);

  const searches = [
    ...state.whims.map((w) => ({ text: w.searchedAs ?? w.text, w: fade(day, w.createdDay) })),
    ...state.paths.map((p) => ({ text: p.topic, w: 0.8 * fade(day, p.createdDay) })),
  ].filter((s) => s.w > 0.15);

  return { topics, creators, formats, searches };
}

/** How much your recent activity likes this piece (can be a little negative). */
function tasteScore(item: ContentItem, taste: Taste): number {
  let s = 0;
  // a topic you keep passing on can sink a little, never below one of your chosen interests
  for (const t of item.topics) s += Math.max(-1.2, taste.topics.get(t) ?? 0);
  s += 1.5 * Math.max(-1, taste.creators.get(item.creator) ?? 0);
  s += 0.5 * (taste.formats.get(item.format) ?? 0);
  let searched = 0;
  for (const q of taste.searches) if (aboutQuestion(q.text, item)) searched = Math.max(searched, Math.min(4, textMatchScore(q.text, item)) * q.w);
  s += searched * 0.75;
  // keep it in proportion with your chosen interests (3 per match)
  return Math.max(-3, Math.min(6, s));
}

/** "Based on your interest: cities" — split so the UI can bold the interest. */
export function reasonParts(item: ContentItem, state: AppState): { lead: string; value?: string } {
  // something you searched for lately comes first: it's the most personal reason
  const whim = state.whims.slice(0, 10).find((w) => aboutQuestion(w.searchedAs ?? w.text, item));
  if (whim) return { lead: 'Because you wondered:', value: (whim.searchedAs ?? whim.text).replace(/[?!.]+$/, '').toLowerCase() };
  const path = state.paths.slice(0, 5).find((p) => aboutQuestion(p.topic, item));
  if (path) return { lead: 'For your path on', value: path.topic.toLowerCase() };
  const custom = state.customInterests.find((c) => textMatchScore(c, item) > 0);
  if (custom) return { lead: 'Because you mentioned:', value: custom };
  const sub = state.interests.map(interestById).find((n) => n?.parent && subInterestHit(n.label, n.aliases, item) > 0);
  if (sub) return { lead: 'Based on your interest:', value: sub.label.toLowerCase() };
  const topic = item.topics.find((t) => state.interests.includes(t));
  if (topic) return { lead: 'Based on your interest:', value: interestLabel(topic).toLowerCase() };
  return { lead: 'Something a little outside your usual' };
}

export class LocalTagGenerator implements ContentGenerator {
  buildPath(topic: string, state: AppState): Promise<PathPlan> {
    return buildPathLocal(topic, state);
  }

  async answerWhim(text: string, state: AppState): Promise<string[]> {
    const skip = new Set([...state.notInterested, ...state.finished.map((f) => f.itemId)]);
    return LIBRARY.filter((i) => !skip.has(i.id) && fitsAge(i, state.maxAge) && sourceAllowed(i, state.blockedSources))
      .map((i) => ({ i, s: textMatchScore(text, i) }))
      .filter((x) => x.s >= 3) // at least one real keyword hit, not just a broad alias
      .sort((a, b) => b.s - a.s || a.i.minutes - b.i.minutes)
      .slice(0, 4) // four, so the tiles fill two even rows
      .map((x) => x.i.id);
  }

  reasonFor(item: ContentItem, state: AppState): string {
    const r = reasonParts(item, state);
    return r.value ? `${r.lead} ${r.value}` : r.lead;
  }

  dealHand({ state, day, keep, size, avoid = [], seed = '' }: HandContext): string[] {
    const rand = mulberry32(hashString(`${state.installDate}:${day}:${state.formats.join()}:${state.timeBudget}:${seed}`));
    const shown = new Set(avoid);

    // Items seen in the last 3 hands step aside so the hand stays fresh.
    const recent = new Set<string>();
    for (let d = day - 3; d < day; d++) (state.hands[d] ?? []).forEach((id) => recent.add(id));

    const excluded = new Set<string>([
      ...keep,
      ...state.notInterested,
      ...state.saved.map((s) => s.itemId),
      ...state.finished.map((f) => f.itemId),
      ...state.paths.flatMap((p) => p.itemIds),
      // what your whims found stays with your whims: the stack never recycles it
      ...state.whims.flatMap((w) => w.matchedItemIds),
    ]);

    const pool = LIBRARY.filter((i) => !excluded.has(i.id) && state.formats.includes(i.format) && fitsAge(i, state.maxAge) && sourceAllowed(i, state.blockedSources));

    // Relax constraints step by step until the hand can be filled.
    const tiers: ContentItem[][] = [
      pool.filter((i) => fitsTime(i, state.timeBudget) && !recent.has(i.id) && !shown.has(i.id)),
      pool.filter((i) => fitsTime(i, state.timeBudget) && !shown.has(i.id)),
      // only once everything that fits has been shown today do repeats come back
      ...(shown.size ? [pool.filter((i) => fitsTime(i, state.timeBudget))] : []),
    ];

    const need = size - keep.length;
    const picked: ContentItem[] = [];
    const formatCount: Record<string, number> = {};
    for (const id of keep) {
      const f = LIBRARY.find((i) => i.id === id)?.format;
      if (f) formatCount[f] = (formatCount[f] ?? 0) + 1;
    }

    const taste = tasteOf(state, day);
    const fit = (i: ContentItem) => interestScore(i, state) + tasteScore(i, taste);
    const weigh = (i: ContentItem) => fit(i) + rand() * 2.5;

    for (const tier of tiers) {
      const scored = tier
        .filter((i) => !picked.includes(i))
        .map((i) => ({ i, w: weigh(i) }))
        .sort((a, b) => b.w - a.w);

      const matches = scored.filter((s) => fit(s.i) > 0);
      const wanderers = scored.filter((s) => fit(s.i) <= 0);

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

    // Still short (a narrow How recent or time setting): never deal a near-empty stack. Bring in what's closest:
    // the newest pieces that fit your time first, then pieces of any length
    if (picked.length < need) {
      const ok = (i: ContentItem) => !excluded.has(i.id) && !picked.includes(i) && !shown.has(i.id) && state.formats.includes(i.format) && sourceAllowed(i, state.blockedSources);
      const newest = (i: ContentItem) => (i.date ? Date.parse(i.date) : i.year ? Date.UTC(i.year, 6) : 0);
      const near = (list: ContentItem[]) => list.sort((a, b) => fit(b) + newest(b) / 2.6e10 - (fit(a) + newest(a) / 2.6e10));
      for (const extra of [
        near(LIBRARY.filter((i) => ok(i) && fitsTime(i, state.timeBudget))),
        near(LIBRARY.filter((i) => ok(i))),
      ]) {
        for (const i of extra) {
          if (picked.length >= need) break;
          if (!picked.includes(i)) picked.push(i);
        }
      }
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

/** Order a path gently: short way in first, the deepest piece (often a book) last. */
function orderGentle(items: ContentItem[]): ContentItem[] {
  return [...items].sort((a, b) => {
    const wa = a.format === 'book' ? 10_000 : a.minutes;
    const wb = b.format === 'book' ? 10_000 : b.minutes;
    return wa - wb;
  });
}

async function buildPathLocal(topic: string, state: AppState): Promise<PathPlan> {
  const excluded = new Set<string>([
    ...state.notInterested,
    ...state.finished.map((f) => f.itemId),
    ...state.paths.filter((p) => p.finishedOn.some((d) => d === null)).flatMap((p) => p.itemIds),
  ]);
  const pool = LIBRARY.filter((i) => !excluded.has(i.id) && fitsAge(i, state.maxAge) && sourceAllowed(i, state.blockedSources));

  const direct = pool
    .map((i) => ({ i, s: textMatchScore(topic, i) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);

  const picked: ContentItem[] = [];
  const perFormat: Record<string, number> = {};
  const take = (i: ContentItem, cap: number) => {
    if (picked.includes(i) || picked.length >= PATH_LENGTH) return;
    if ((perFormat[i.format] ?? 0) >= cap) return;
    picked.push(i);
    perFormat[i.format] = (perFormat[i.format] ?? 0) + 1;
  };
  // Mix formats: at most 2 of any one kind from direct matches…
  direct.forEach(({ i }) => take(i, 2));
  const directIds = () => picked.filter((i) => direct.some((d) => d.i === i && d.s >= 3)).length;

  // …then nearby picks from the same topics (still mixed), and only then relax the format cap.
  const topicIds = new Set(picked.flatMap((i) => i.topics));
  const nearby = pool
    .filter((i) => !direct.some((d) => d.i === i))
    .map((i) => ({
      i,
      s: i.topics.filter((t) => topicIds.has(t)).length * 2 + i.topics.filter((t) => state.interests.includes(t)).length,
    }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);
  // only real keyword hits count; alias-only hits and "nearby" pieces made paths that wandered off topic
  const strong = direct.filter((d) => d.s >= 3);
  picked.length = 0;
  for (const k of Object.keys(perFormat)) delete perFormat[k];
  strong.forEach(({ i }) => take(i, 2));
  strong.forEach(({ i }) => take(i, PATH_LENGTH));
  // neighbours from the same topics only when the subject is clearly one Whim knows (two or more real hits)
  if (strong.length >= 2) nearby.forEach(({ i }) => take(i, 2));
  const directMatches = directIds();

  return { topic, itemIds: orderGentle(picked).map((i) => i.id), directMatches };
}

