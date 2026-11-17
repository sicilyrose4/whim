import { INTERESTS } from '../data/interests';
import type { ContentItem, Format } from './types';

/** The first web address in some shared text ("Look at this https://…"), or null. */
export function findUrl(text: string | null | undefined): string | null {
  if (!text) return null;
  const m = text.match(/https?:\/\/[^\s<>"']+/i);
  if (m) return m[0].replace(/[).,;!?]+$/, '');
  // a bare "aeon.co/essays/…" works too
  const bare = text.trim().match(/^(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/\S*)?$/i);
  return bare ? `https://${bare[0]}` : null;
}

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

/** What kind of thing a link is, from where it lives. */
function formatFor(url: string): Format {
  const h = host(url);
  const path = (() => {
    try {
      return new URL(url).pathname;
    } catch {
      return '';
    }
  })();
  if (/(^|\.)(youtube\.com|youtu\.be|vimeo\.com|ted\.com|nebula\.tv|dailymotion\.com)$/.test(h)) return 'video';
  if (/(^|\.)(podcasts\.apple\.com|overcast\.fm|pocketcasts\.com|castbox\.fm|podbean\.com)$/.test(h)) return 'podcast';
  if (h === 'open.spotify.com' && /^\/(episode|show)\//.test(path)) return 'podcast';
  if (/(^|\.)(goodreads\.com|openlibrary\.org|bookshop\.org|books\.google\.com|storygraph\.com|thestorygraph\.com)$/.test(h)) return 'book';
  if (/(^|\.)amazon\.[a-z.]+$/.test(h) && /\/dp\//.test(path)) return 'book';
  return 'article';
}

const GUESS_MINUTES: Record<Format, number> = { article: 10, longread: 20, video: 15, documentary: 90, podcast: 45, book: 300 };

/** Which of Whim's interests the words touch, so a saved link feeds the stack's sense of your taste too. */
function topicsFor(text: string): string[] {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
  return INTERESTS.filter((i) => [i.label, ...i.aliases].some((a) => t.includes(` ${a.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `)))
    .slice(0, 3)
    .map((i) => i.id);
}

interface Microlink {
  status: string;
  data?: { title?: string; description?: string; publisher?: string; author?: string; image?: { url?: string }; date?: string };
}
interface Noembed {
  title?: string;
  author_name?: string;
  provider_name?: string;
  thumbnail_url?: string;
  error?: string;
}

const getJSON = async <T,>(url: string): Promise<T> => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<T>;
};

/** Turn a link into a piece for Saved: its title, who made it, a picture and what kind of thing it is.
 *  Microlink (free, no key) reads any page; noembed knows video sites better; failing both, the address itself. */
export async function lookUpLink(rawUrl: string): Promise<ContentItem> {
  const url = rawUrl.trim();
  const site = host(url);
  const format = formatFor(url);
  let title = '';
  let creator = '';
  let source = '';
  let blurb = '';
  let thumb: string | undefined;
  let year: number | undefined;

  const [meta, embed] = await Promise.allSettled([
    getJSON<Microlink>(`https://api.microlink.io/?url=${encodeURIComponent(url)}`),
    format === 'video' || format === 'podcast' ? getJSON<Noembed>(`https://noembed.com/embed?url=${encodeURIComponent(url)}`) : Promise.reject(),
  ]);
  if (embed.status === 'fulfilled' && !embed.value.error) {
    title = embed.value.title ?? '';
    creator = embed.value.author_name ?? '';
    source = embed.value.provider_name ?? '';
    thumb = embed.value.thumbnail_url;
  }
  if (meta.status === 'fulfilled' && meta.value.status === 'success' && meta.value.data) {
    const d = meta.value.data;
    title ||= d.title ?? '';
    creator ||= d.author ?? '';
    source ||= d.publisher ?? '';
    blurb = d.description ?? '';
    thumb ||= d.image?.url;
    if (d.date) year = new Date(d.date).getFullYear() || undefined;
  }

  // nothing came back: make the best of the address ("aeon.co/essays/the-joy-of-boredom" → "The joy of boredom")
  if (!title) {
    const slug = (() => {
      try {
        return decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean).pop() ?? '');
      } catch {
        return '';
      }
    })()
      .replace(/\.[a-z]+$/i, '')
      .replace(/[-_]+/g, ' ')
      .trim();
    title = slug && !/^\d+$/.test(slug) ? slug.charAt(0).toUpperCase() + slug.slice(1) : site;
  }
  source ||= site;
  // a site's name in its own title ("The joy of boredom | Aeon") is noise on a tile
  title = title.replace(new RegExp(`\\s*[|·–—-]\\s*${source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i'), '').trim();

  return {
    id: `mine-${Date.now().toString(36)}`,
    title: title.slice(0, 160),
    creator: creator || source,
    source,
    year,
    url,
    format,
    minutes: GUESS_MINUTES[format],
    lengthNote: 'Saved from the web',
    topics: topicsFor(`${title} ${blurb}`),
    keywords: [],
    blurb: blurb ? blurb.slice(0, 240) : `Something you saved from ${source}.`,
    thumb,
    why: 'You saved this from the web',
  };
}
