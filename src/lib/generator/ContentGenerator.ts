import type { AppState, ContentItem, TimeBudget } from '../types';

/** Why a card was dealt — shown on the card so suggestions never feel random. */
export interface Dealt {
  item: ContentItem;
  reason: string;
}

export interface HandContext {
  state: AppState;
  day: number;
  /** ids already in today's hand that should stay (cards the user has acted on) */
  keep: string[];
  size: number;
  /** pieces to leave out unless there is nothing else (Refresh stack: everything already shown today) */
  avoid?: string[];
  /** varies the shuffle so each refresh deals differently */
  seed?: string;
}

/**
 * Everything Whim needs from a "brain". LocalTagGenerator scores the seed library by tags;
 * FreeSearchGenerator adds free public search for whims and paths, without touching the UI.
 */
export interface PathPlan {
  topic: string;
  itemIds: string[]; // 5, ordered gentle → deep
  /** how many steps matched the topic directly (the rest are nearby picks from your interests) */
  directMatches: number;
}

export interface ContentGenerator {
  dealHand(ctx: HandContext): string[];
  reasonFor(item: ContentItem, state: AppState): string;
  /** Async so a network-backed (Claude) generator can implement it later. */
  buildPath(topic: string, state: AppState): Promise<PathPlan>;
  /** Up to 3 item ids that speak to a captured question. */
  answerWhim(text: string, state: AppState): Promise<string[]>;
  /** the same words with typos fixed, or the words as they were */
  fixSpelling?(text: string): Promise<string>;
}

export const PATH_LENGTH = 5;

export function fitsTime(item: ContentItem, budget: TimeBudget | null): boolean {
  if (!budget) return true;
  const m = item.minutes;
  switch (budget) {
    case '10':
      return m <= 15;
    case '30':
      return m > 8 && m <= 40;
    case '60':
      return m > 25 && m <= 75 && item.format !== 'book';
    case 'evening':
      return m > 40; // long films, deep episodes, or starting a book
  }
}
