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
}

/**
 * Everything Whim needs from a "brain". The local implementation scores the
 * seed library by tags; a Claude-backed implementation can slot in later for
 * open-ended topics (see ClaudeGenerator.ts) without touching the UI.
 */
export interface ContentGenerator {
  dealHand(ctx: HandContext): string[];
  reasonFor(item: ContentItem, state: AppState): string;
}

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
