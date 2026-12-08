import video from '../assets/brand/video.svg';
import audio from '../assets/brand/audio.svg';
import article from '../assets/brand/article.svg';
import book from '../assets/brand/book.svg';
import type { ContentItem } from '../lib/types';

/** The four kinds Whim shows (Figma 177:15). Documentaries count as video, podcasts as audio, long reads as articles. */
export type Kind = 'video' | 'audio' | 'article' | 'book';

export const kindOf = (item: ContentItem): Kind =>
  item.format === 'video' || item.format === 'documentary'
    ? 'video'
    : item.format === 'podcast'
      ? 'audio'
      : item.format === 'book'
        ? 'book'
        : 'article';

export const KIND_LABEL: Record<Kind, string> = { video: 'Video', audio: 'Audio', article: 'Article', book: 'Book' };

/** Sage for things you watch or hear, sand for things you read (Figma 155:154). */
export const toneOf = (item: ContentItem) => {
  const k = kindOf(item);
  return k === 'video' || k === 'audio' ? 'is-sage' : 'is-sand';
};

// natural sizes from the Figma; the mic is tall, so it's drawn at the same height as the book
const ICONS: Record<Kind, { src: string; w: number; h: number }> = {
  video: { src: video, w: 19, h: 15.2 },
  audio: { src: audio, w: 11.57, h: 18 },
  article: { src: article, w: 18, h: 15.23 },
  book: { src: book, w: 13, h: 18 },
};

/** the icon file and Figma size for a kind, for drawing it bigger or in another colour */
export const iconFor = (k: Kind) => ICONS[k];

export function FormatIcon({ item, kind, className = '', label = false }: { item?: ContentItem; kind?: Kind; className?: string; label?: boolean }) {
  const k = kind ?? kindOf(item!);
  const i = ICONS[k];
  return (
    <img
      className={`format-icon ${className}`}
      src={i.src}
      width={i.w}
      height={i.h}
      alt={label ? KIND_LABEL[k] : ''}
      aria-hidden={label ? undefined : true}
    />
  );
}
