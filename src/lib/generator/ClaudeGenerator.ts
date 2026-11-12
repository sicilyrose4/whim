import { interestLabel } from '../../data/interests';
import { allItems, rememberFound } from '../library';
import type { AppState, ContentItem, Format } from '../types';
import { PATH_LENGTH, type ContentGenerator, type HandContext, type PathPlan } from './ContentGenerator';
import { LocalTagGenerator } from './LocalTagGenerator';

/**
 * Finds fresh pieces on the web for whims and paths through the Whim finder
 * (finder/, a Cloudflare Worker that asks Claude with web search and checks every link).
 * The daily stack still deals from the hand-picked library. Any failure falls
 * back to the library, so Whim never breaks when the finder is away.
 */

/** Set in .env.local (dev) or .env.production (build): VITE_WHIM_FINDER_URL=https://whim-finder.<you>.workers.dev */
export const FINDER_URL = (import.meta.env.VITE_WHIM_FINDER_URL as string | undefined)?.trim() || '';

interface FoundPiece {
  title: string;
  creator: string;
  source: string;
  url: string;
  format: Format;
  minutes: number;
  year: number | null;
  blurb: string;
  why: string;
  thumb?: string;
}

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
}

function idFor(url: string) {
  let h = 2166136261;
  for (let i = 0; i < url.length; i++) h = Math.imul(h ^ url.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

function toItem(p: FoundPiece, query: string): ContentItem {
  return {
    id: `web-${slug(p.title)}-${idFor(p.url)}`,
    title: p.title,
    creator: p.creator,
    source: p.source,
    year: p.year ?? undefined,
    url: p.url,
    format: p.format,
    minutes: p.minutes,
    topics: [],
    keywords: query.toLowerCase().split(/\W+/).filter((w) => w.length > 3),
    blurb: p.blurb,
    why: p.why,
    thumb: p.thumb,
    foundFor: query,
  };
}

async function find(kind: 'whim' | 'path', query: string, state: AppState): Promise<ContentItem[]> {
  if (!FINDER_URL) throw new Error('no finder');
  // tell the finder what you already have so it doesn't bring the same things back
  const have = new Set([
    ...state.saved.map((s) => s.itemId),
    ...state.finished.map((f) => f.itemId),
    ...state.paths.flatMap((p) => p.itemIds),
    ...state.whims.flatMap((w) => w.matchedItemIds),
  ]);
  const avoid = allItems()
    .filter((i) => have.has(i.id) || i.id.startsWith('web-'))
    .map((i) => i.title)
    .slice(0, 80);

  const res = await fetch(FINDER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kind,
      query,
      formats: state.formats,
      interests: [...state.interests.map(interestLabel), ...state.customInterests],
      avoid,
    }),
    signal: AbortSignal.timeout(150_000),
  });
  if (!res.ok) throw new Error(`finder ${res.status}`);
  const data = (await res.json()) as { items?: FoundPiece[] };
  const items = (data.items ?? []).map((p) => toItem(p, query));
  rememberFound(items);
  return items;
}

export class ClaudeGenerator implements ContentGenerator {
  constructor(private local = new LocalTagGenerator()) {}

  readonly searchesWeb = true;

  dealHand(ctx: HandContext): string[] {
    return this.local.dealHand(ctx);
  }

  reasonFor(item: ContentItem, state: AppState): string {
    return item.why ?? this.local.reasonFor(item, state);
  }

  /** Quick library matches, used while the web search runs in the background. */
  answerWhim(text: string, state: AppState): Promise<string[]> {
    return this.local.answerWhim(text, state);
  }

  /** The slow part: search the web for a whim. Returns found ids, or null if the finder couldn't be reached. */
  async searchWhim(text: string, state: AppState): Promise<string[] | null> {
    try {
      return (await find('whim', text, state)).map((i) => i.id);
    } catch {
      return null; // finder unreachable: leave the whim pending and try again next visit
    }
  }

  async buildPath(topic: string, state: AppState): Promise<PathPlan> {
    try {
      const found = await find('path', topic, state);
      if (found.length >= 3) {
        const ids = found.slice(0, PATH_LENGTH).map((i) => i.id);
        // fewer than five survived the link check: top up from the library's take on it
        if (ids.length < PATH_LENGTH) {
          const local = await this.local.buildPath(topic, state);
          for (const id of local.itemIds) if (ids.length < PATH_LENGTH && !ids.includes(id)) ids.push(id);
        }
        return { topic, itemIds: ids, directMatches: Math.min(found.length, PATH_LENGTH) };
      }
    } catch {
      /* fall through to the library */
    }
    return this.local.buildPath(topic, state);
  }
}
