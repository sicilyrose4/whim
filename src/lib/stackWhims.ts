import { markSearching } from './searching';
import type { Dispatch } from 'react';
import type { AppState, ContentItem } from './types';
import { generator } from './generator';
import { aboutQuestion } from './generator/LocalTagGenerator';
import { fitsTime } from './generator/ContentGenerator';
import { fitsAge, getItem } from './library';
import { thumbFor } from './thumbs';

/** Where whim pieces go in the 7-card stack: a few cards in, so they never swap out the card you're looking at. */
const SLOTS = [3, 6];
let running = false;

/** Today's stack gets one or two NEW pieces about recent whims: searched fresh, never what the whim already found. */
export async function addWhimPieces(state: AppState, day: number, dispatch: Dispatch<any>) {
  if (running || state.handWhims?.[day]) return;
  // recent whims, a different one leading each day
  const recent = [...state.whims].filter((w) => day - w.createdDay <= 30).sort((a, b) => b.createdDay - a.createdDay).slice(0, 6);
  if (!recent.length) return markDone(dispatch, day, []);
  // a whim that already has a card in today's stack doesn't get another
  const inHand = (state.hands[day] ?? []).map(getItem).filter((i): i is ContentItem => !!i);
  const order = recent
    .map((_, k) => recent[(k + day) % recent.length])
    .filter((w) => !inHand.some((i) => aboutQuestion(w.searchedAs ?? w.text, i)));
  if (!order.length) return markDone(dispatch, day, []);

  running = true;
  markSearching('stack', true);
  try {
    // anything you've had already: whim results, earlier stacks, saved, finished, passed on
    const used = new Set<string>([
      ...state.whims.flatMap((w) => w.matchedItemIds),
      ...Object.values(state.hands).flat(),
      ...Object.values(state.handSeen ?? {}).flat(),
      ...state.saved.map((s) => s.itemId),
      ...state.finished.map((f) => f.itemId),
      ...state.paths.flatMap((p) => p.itemIds ?? []),
    ]);
    const asked = { ...state, notInterested: [...state.notInterested, ...used] };
    const picks: string[] = [];
    for (const w of order) {
      if (picks.length >= SLOTS.length) break;
      const text = w.searchedAs ?? w.text;
      const plan = await generator.buildPath(text, asked).catch(() => null);
      if (!plan) continue;
      const fresh = plan.itemIds
        .filter((id) => !used.has(id) && !picks.includes(id))
        .map(getItem)
        .filter((i): i is ContentItem => !!i && fitsAge(i, state.maxAge) && fitsTime(i, state.timeBudget) && aboutQuestion(text, i));
      // a card with a real picture first
      const best = fresh.find((i) => thumbFor(i.id)) ?? fresh[0];
      if (best) picks.push(best.id);
    }
    markDone(dispatch, day, picks);
  } finally {
    running = false;
    markSearching('stack', false);
  }
}

function markDone(dispatch: Dispatch<any>, day: number, picks: string[]) {
  dispatch({
    type: 'update',
    fn: (s: AppState): AppState => {
      const hand = [...(s.hands[day] ?? [])];
      const acted = s.handActed[day] ?? [];
      let k = 0;
      for (const slot of SLOTS) {
        if (k >= picks.length) break;
        // never swap out a card you've already opened, saved or passed on
        if (slot < hand.length && !acted.includes(hand[slot])) hand[slot] = picks[k++];
        else if (slot >= hand.length) hand.push(picks[k++]);
      }
      return { ...s, hands: { ...s.hands, [day]: hand }, handWhims: { ...s.handWhims, [day]: true } };
    },
  });
}
