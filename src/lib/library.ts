import raw from '../data/library.json';
import type { ContentItem } from './types';

export const LIBRARY = raw as ContentItem[];

const byId = new Map(LIBRARY.map((i) => [i.id, i]));

export function getItem(id: string): ContentItem | undefined {
  return byId.get(id);
}

export function hasRealUrl(item: ContentItem): boolean {
  return item.url !== 'TODO_URL';
}
