import { FORMATS } from '../data/interests';
import type { ContentItem } from './types';

export const SINGULAR: Record<ContentItem['format'], string> = {
  article: 'Article',
  longread: 'Long read',
  podcast: 'Podcast',
  video: 'Video',
  documentary: 'Documentary',
  book: 'Book',
};

export function lengthLabel(item: ContentItem): string {
  const m = item.minutes;
  let base: string;
  if (item.format === 'book') base = `~${Math.round(m / 60)} hrs`;
  else if (m < 60) base = `${m} min`;
  else {
    const h = Math.floor(m / 60);
    const r = m % 60;
    base = r ? `${h} hr ${r} min` : `${h} hr`;
  }
  return item.lengthNote ? `${base} ${item.lengthNote}` : base;
}

export function formatInfo(item: ContentItem) {
  return FORMATS.find((f) => f.id === item.format)!;
}

/** e.g. "WATCH · DOCUMENTARY · 85 MIN" */
export function metaLine(item: ContentItem): string {
  const f = formatInfo(item);
  return [f.verb, SINGULAR[item.format], lengthLabel(item)].join(' · ');
}

/** "An article · 25 min" — used for path steps that haven't unlocked yet. */
export function hiddenLabel(item: ContentItem): string {
  const noun = SINGULAR[item.format].toLowerCase();
  return `${/^[aeiou]/.test(noun) ? 'An' : 'A'} ${noun} · ${lengthLabel(item)}`;
}
