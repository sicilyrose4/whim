import THUMBS from '../data/thumbs.json';
import { getItem } from './library';

/** A real image for each piece: saved in public/thumbs for the library, the page's preview image for found pieces. */
export function thumbFor(id: string): string | undefined {
  const file = (THUMBS as Record<string, string>)[id];
  if (file) return `${import.meta.env.BASE_URL}thumbs/${file}`;
  return getItem(id)?.thumb;
}
