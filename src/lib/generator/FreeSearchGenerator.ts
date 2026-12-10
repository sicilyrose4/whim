import { fitsAge, getItem, rememberFound } from '../library';
import type { AppState, ContentItem, Format } from '../types';
import { PATH_LENGTH, type ContentGenerator, type HandContext, type PathPlan } from './ContentGenerator';
import { LocalTagGenerator, STOPWORDS } from './LocalTagGenerator';
import { isPaywalled } from '../paywalls';

/**
 * Finds new pieces for whims and paths with free, keyless public search APIs,
 * called straight from the browser (all four allow it). No server, no account, no cost.
 *
 *   articles          essays from long-form magazines (Aeon, Quanta, Smithsonian…), free to read,
 *                     found through the Hacker News archive search
 *   podcast episodes  iTunes Search
 *   books             Open Library
 *   (last resort)     Wikipedia, only when the others come up short
 *
 * There's no free keyless source for good video, so videos still come from the library.
 * The daily stack also stays on the hand-picked library. Any failure falls back to it.
 */

// no rush: a good answer is worth a few more seconds ("Finding results…" shows meanwhile)
const TIMEOUT = 15000;
const EXTRA_STOP = new Set(['is', 'we', 'us', 'our', 'your', 'my', 'me', 'i', 'it', 'a', 'an', 'of', 'to', 'in', 'on', 'or', 'be', 'so', 'if', 'at', 'by']);

/** "why do we dream?" → "dream" */
export function searchTerms(text: string): string {
  const words = text
    .toLowerCase()
    .replace(/[’']/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOPWORDS.has(w) && !EXTRA_STOP.has(w));
  return (words.length ? words : [text.trim().toLowerCase()]).slice(0, 5).join(' ');
}

/** Everyday words that say little about the subject on their own ("live", "long", "work", "make"…).
 *  They help a search, but a match on them alone doesn't make a piece about what you asked. */
const GENERIC = new Set([
  'live', 'lives', 'living', 'long', 'longer', 'work', 'works', 'working', 'make', 'makes', 'made', 'get', 'gets', 'got',
  'happen', 'happens', 'become', 'becomes', 'start', 'started', 'mean', 'means', 'really', 'actually', 'big', 'bigger',
  'small', 'little', 'good', 'bad', 'best', 'worst', 'first', 'last', 'old', 'new', 'many', 'much', 'more', 'most',
  'people', 'person', 'thing', 'things', 'way', 'ways', 'use', 'used', 'uses', 'come', 'came', 'go', 'goes', 'went',
  'know', 'think', 'feel', 'look', 'looks', 'see', 'take', 'takes', 'keep', 'keeps', 'need', 'want', 'like', 'stay',
  'stays', 'world', 'life', 'time', 'times', 'day', 'days', 'year', 'years', 'today', 'still', 'ever', 'never', 'always',
  'up', 'down', 'out', 'off', 'over', 'under', 'into', 'fast', 'slow', 'high', 'low', 'far', 'end', 'part', 'kind', 'kinds', 'lot', 'lots', 'able', 'every', 'other', 'same',
]);

/** The words that name the subject: "how do tortoises live so long" → ["tortoises"]. */
export function coreTerms(text: string): string[] {
  const words = searchTerms(text).split(' ');
  const core = words.filter((w) => !GENERIC.has(w));
  return core.length ? core : words;
}

/** Whole-word match, allowing a plural or possessive: "tortoise" finds "tortoises" and "tortoise's", but "live" doesn't find "olive". */
const hasWord = (text: string, word: string) => {
  // tortoises → tortoise, boxes → box, glasses → glass (but "bus" stays "bus")
  const stem = word.replace(/(x|ch|sh|ss)es$/, '$1').replace(/([^su])s$/, '$1').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${stem}(s|es|'s|’s)?\\b`, 'i').test(text);
};

/** About the subject: every subject word is there, and at least half of everything asked. */
function isAbout(text: string, query: string): boolean {
  const all = searchTerms(query).split(' ');
  const core = coreTerms(query);
  // short subjects need every word; longer ones can skip a middle word ("midwest startups" for "midwest tech startups")
  const subjectOk =
    core.length < 3
      ? core.every((w) => hasWord(text, w))
      : hasWord(text, core[0]) && hasWord(text, core[core.length - 1]) && core.filter((w) => hasWord(text, w)).length >= Math.ceil(core.length * 0.6);
  return subjectOk && all.filter((w) => hasWord(text, w)).length >= Math.ceil(all.length / 2);
}

/**
 * Words that usually come with the subject, from the opening of its Wikipedia article
 * ("tortoise" → reptile, shell, species, galápagos…). A podcast that only puns on the word
 * ("Be the Tortoise!" on a Bitcoin show) shares none of them, so it's left out.
 */
type Context = Set<string> | null;

async function subjectContext(query: string): Promise<Context> {
  try {
    const core = coreTerms(query).join(' ');
    const data = await getJSON<{ query?: { pages: Record<string, WikiPage> } }>(
      `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${q(core)}&gsrlimit=1` +
        `&prop=extracts&exintro=1&explaintext=1&exsentences=6`,
    );
    const pages = Object.values(data.query?.pages ?? {});
    // the article has to be about the subject itself: "makeup industry" landed on one makeup brand, whose words
    // (its founder, its city) then threw out good episodes about the industry
    if (!pages.some((p) => coreTerms(query).some((w) => hasWord(p.title, w)))) return null;
    const text = pages.map((p) => p.extract ?? '').join(' ').toLowerCase();
    // the asked words themselves (in any form) aren't evidence: "tortoise" in a pun title isn't context
    const stem = (w: string) => w.replace(/s$/, '');
    const asked = new Set(searchTerms(query).split(' ').flatMap((w) => [w, stem(w), w.replace(/es$/, '')]));
    const words = text
      .replace(/[’']/g, '')
      .split(/[^a-z\u00e0-\u00ff]+/)
      .filter((w) => w.length > 3 && !STOPWORDS.has(w) && !EXTRA_STOP.has(w) && !GENERIC.has(w) && !asked.has(w) && !asked.has(stem(w)));
    const set = new Set(words);
    return set.size >= 8 ? set : null; // too little to go on: don't filter with it
  } catch {
    return null; // offline or no article: fall back to word matching alone
  }
}

/** How many of the subject's usual words a piece uses (each counted once). */
const contextHits = (text: string, ctx: Set<string>) => {
  const seen = new Set(
    text
      .toLowerCase()
      .replace(/[’']/g, '')
      .split(/[^a-z\u00e0-\u00ff]+/)
      .filter((w) => ctx.has(w) || ctx.has(w.replace(/s$/, ''))),
  );
  return seen.size;
};

async function getJSON<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) });
  if (!res.ok) throw new Error(`${res.status}`);
  return (await res.json()) as T;
}

const q = encodeURIComponent;

/** First sentence or two of a description, without HTML. */
function shortBlurb(text: string, max = 220): string {
  const plain = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
  return end > 60 ? cut.slice(0, end + 1) : `${cut.replace(/\s+\S*$/, '')}…`;
}

const titleHasAll = (title: string, terms: string) => {
  const t = title.toLowerCase();
  return terms.split(' ').every((w) => t.includes(w.replace(/s$/, '')));
};


function base(query: string, why: string): Pick<ContentItem, 'topics' | 'keywords' | 'why' | 'foundFor'> {
  return { topics: [], keywords: searchTerms(query).split(' '), why, foundFor: query };
}

/* ───────── sources ───────── */

interface ItunesEpisode {
  trackId: number;
  trackName: string;
  collectionName: string;
  artistName?: string;
  trackViewUrl: string;
  trackTimeMillis?: number;
  releaseDate?: string;
  description?: string;
  shortDescription?: string;
  artworkUrl600?: string;
  artworkUrl160?: string;
  genres?: ({ name?: string } | string)[];
}

// Whim is for grown-ups: no shows made for children (iTunes asks question-style searches straight into kids' science shows)
const KIDS_GENRE = /kids|family|language learning/i;
const KIDS_TEXT = /\b(kids?|children'?s?|for children|junior|preschool|little ones|tweens?|for families|family podcast)\b/i;
// audiobook spam, ghost stories and conspiracy shows ride on any keyword
const JUNK_SHOW = /audiobook|bedtime|sleep|drift off|storytime|read aloud|paranormal|conspirac|\bufo|\baliens?\b|revealing the truth|mysteries|hidden history|chemtrail|full documentary|church|sermon|ministr/i;
// a chapter of a book read aloud isn't an episode about it
const JUNK_EPISODE = /\b(chapter|ch\.) ?\d|\(version \d|dramatic reading|audiobook/i;
// shows from these shelves lead when there's a choice
const SOLID_GENRE = /history|science|society|culture|arts|language|philosophy|documentary|nature|technology|education/i;
const genreName = (g: { name?: string } | string) => (typeof g === 'string' ? g : g.name ?? '');
const genreOk = (r: ItunesEpisode, _query?: string) =>
  !JUNK_SHOW.test(r.collectionName ?? '') &&
  !JUNK_EPISODE.test(r.trackName ?? '') &&
  !(r.genres ?? []).some((g) => /courses|drama|alternative health|mental health/i.test(genreName(g)));
const solid = (r: ItunesEpisode) => (r.genres ?? []).some((g) => SOLID_GENRE.test(genreName(g)));
const forAdults = (r: ItunesEpisode) =>
  !(r.genres ?? []).some((g) => KIDS_GENRE.test(typeof g === 'string' ? g : g.name ?? '')) &&
  !KIDS_TEXT.test(r.collectionName ?? '') &&
  !KIDS_TEXT.test(r.trackName ?? '');

async function podcasts(query: string, why: string, ctx: Context = null): Promise<ContentItem[]> {
  const terms = searchTerms(query);
  // iTunes matches whole questions well ("why do we dream?" finds episodes with that title)
  const search = (term: string) =>
    getJSON<{ results: ItunesEpisode[] }>(
      `https://itunes.apple.com/search?term=${q(term)}&media=podcast&entity=podcastEpisode&limit=200`,
    ).then((d) => d.results.filter(forAdults));
  let results = await search(query.replace(/[?!.]+$/, ''));
  // a famous title's first hits are all readings of the book: look deep, and by the bare topic too
  const coreWords = coreTerms(query);
  if (coreWords.length >= 3) {
    const seen = new Set(results.map((r) => r.trackId));
    const more = await search(`${coreWords[0]} ${coreWords[coreWords.length - 1]}`).catch(() => [] as ItunesEpisode[]);
    results = [...results, ...more.filter((r) => !seen.has(r.trackId))];
  }
  if (results.filter((r) => genreOk(r, query)).length < 8) {
    const seen = new Set(results.map((r) => r.trackId));
    results = [...results, ...(await search(terms)).filter((r) => !seen.has(r.trackId))];
  }
  // episodes that name the topic lead; keep iTunes' order otherwise
  results.sort(
    (a, b) =>
      Number(titleHasAll(b.trackName ?? '', terms)) - Number(titleHasAll(a.trackName ?? '', terms)) ||
      Number(solid(b)) - Number(solid(a)),
  );
  // a whole show about the subject is fine, a passing pun in a title isn't (see onTopic)
  const seenShows = new Set<string>();
  const core = coreTerms(query);
  // on topic: the episode title names the subject ("tortoise"), and title + description cover the question
  const onTopic = (r: ItunesEpisode) => {
    const text = `${r.trackName} ${r.description ?? r.shortDescription ?? ''}`;
    // most of the subject words in the title, and the whole question covered by title + description
    const inTitle = core.filter((w) => hasWord(r.trackName, w)).length;
    if (inTitle < Math.ceil(core.length * 0.6) || !isAbout(text, query)) return false;
    // and really about it: a show named for the subject, or an episode that talks like it's about the subject
    return !ctx || core.every((w) => hasWord(r.collectionName, w)) || contextHits(text, ctx) >= 2;
  };
  return results
    .filter((r) => r.trackViewUrl && r.trackName && (r.trackTimeMillis ?? 0) >= 12 * 60_000 && genreOk(r, query) && onTopic(r))
    .filter((r) => (seenShows.has(r.collectionName) ? false : (seenShows.add(r.collectionName), true)))
    .map((r) => ({
      ...base(query, why),
      id: `free-pod-${r.trackId}`,
      title: undouble(r.trackName),
      creator: r.collectionName,
      source: r.collectionName,
      year: r.releaseDate ? new Date(r.releaseDate).getFullYear() : undefined,
      date: r.releaseDate || undefined,
      url: r.trackViewUrl,
      format: 'podcast' as Format,
      minutes: Math.round((r.trackTimeMillis ?? 30 * 60_000) / 60_000),
      blurb: shortBlurb(r.shortDescription || r.description || `An episode of ${r.collectionName}.`),
      thumb: (r.artworkUrl600 || r.artworkUrl160)?.replace(/^http:/, 'https:'),
    }));
}

interface OpenLibraryDoc {
  key: string;
  subject?: string[];
  title: string;
  author_name?: string[];
  first_publish_year?: number;
  number_of_pages_median?: number;
  cover_i?: number;
  readinglog_count?: number;
}

const FICTION = /fiction|juvenile|novel|comic|picture book|children|kids|young adult|readers|fantasy|romance/;

// made for children, whatever the subject
const FOR_KIDS = /juvenile|children|kids|picture book|pop-up|toy and movable|board book|alphabet|readers|young adult|grades \d/;

async function books(query: string, why: string, ctx: Context = null): Promise<ContentItem[]> {
  const fields = 'key,title,subject,author_name,first_publish_year,number_of_pages_median,cover_i,readinglog_count';
  const search = (term: string) =>
    getJSON<{ docs: OpenLibraryDoc[] }>(
      `https://openlibrary.org/search.json?q=${q(term)}&language=eng&limit=25&fields=${fields}`,
    ).then((d) => d.docs);
  const core = coreTerms(query);
  const subjectsOf = (d: OpenLibraryDoc) => (d.subject ?? []).slice(0, 40).join(' ').toLowerCase();
  const titleNames = (d: OpenLibraryDoc) => core.every((w) => hasWord(d.title, w));
  const subject = core.join(' ');
  const [general, about] = await Promise.all([
    search(subject),
    // books *about* it (criticism, history, the making of…) are often little-read, so they get their own search
    search(`title:(${subject}) subject:("history and criticism" OR criticism OR history OR biography OR "motion pictures" OR science)`).catch(() => []),
  ]);
  const picks = [
    // nonfiction people actually read, that's really about the topic
    ...general
      .filter((d) => (d.readinglog_count ?? 0) >= 8)
      .filter((d) => {
        const subjects = subjectsOf(d);
        // the famous work itself counts when you ask about it by name ("wizard of oz" → Baum's novel)
        if (searchTerms(query).split(' ').every((w) => hasWord(d.title, w)) && (d.readinglog_count ?? 0) >= 300) return true;
        return (
          !FICTION.test(subjects) &&
          core.every((w) => hasWord(`${d.title} ${subjects}`, w)) &&
          (!ctx || contextHits(`${d.title} ${subjects}`, ctx) >= 1)
        );
      }),
    // a book of criticism or history named for it, for grown-ups
    ...about.filter((d) => {
      const subjects = subjectsOf(d);
      return (
        titleNames(d) &&
        !FOR_KIDS.test(subjects) &&
        /criticism|history|biograph|science|essays/.test(subjects) &&
        (!ctx || contextHits(`${d.title} ${subjects}`, ctx) >= 1)
      );
    }),
  ]
    .filter((d) => d.cover_i && d.author_name?.length)
    .sort((a, b) => (b.readinglog_count ?? 0) - (a.readinglog_count ?? 0))
    // one edition per book
    .filter((d, i, all) => all.findIndex((x) => x.key === d.key || (x.title.toLowerCase() === d.title.toLowerCase() && x.author_name?.[0] === d.author_name?.[0])) === i);
  return picks.map((d) => {
      const pages = d.number_of_pages_median ?? 250;
      const author = d.author_name![0];
      return {
        ...base(query, why),
        id: `free-book-${d.key.split('/').pop()}`,
        title: d.title,
        creator: author,
        source: 'Open Library',
        year: d.first_publish_year,
        url: `https://openlibrary.org${d.key}`,
        format: 'book' as Format,
        minutes: Math.round(pages * 1.5),
        lengthNote: `${pages} pages`,
        blurb: `A ${pages}-page book by ${author}${d.first_publish_year ? `, first published in ${d.first_publish_year}` : ''}.`,
        thumb: `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg`,
      };
    });
}

interface WikiPage {
  pageid: number;
  title: string;
  index: number;
  length?: number;
  extract?: string;
  thumbnail?: { source: string };
}


/* Long-form magazines, free to read (no hard paywalls). Tier 1 leads. */
// Only magazines that are free to read, no subscription or article limit (see paywalls.ts).
const MAGAZINES_1 = [
  'aeon.co', 'psyche.co', 'quantamagazine.org', 'smithsonianmag.com', 'knowablemagazine.org', 'noemamag.com',
  'hakaimagazine.com', 'undark.org', 'sapiens.org', 'emergencemagazine.org', 'publicdomainreview.org',
  'worksinprogress.co', 'asteriskmag.com', '99percentinvisible.org', 'atlasobscura.com', 'damninteresting.com',
  'lithub.com', 'longreads.com', 'thewalrus.ca', 'bigthink.com', 'mentalfloss.com', 'theconversation.com',
  'themarginalian.org', 'openculture.com', 'propublica.org', 'waitbutwhy.com', 'paulgraham.com',
  'daily.jstor.org', 'lareviewofbooks.org', 'restofworld.org', 'publicbooks.org', 'theamericanscholar.org',
  'nautil.us', 'thereader.mitpress.mit.edu', 'theprepared.org', 'reasonstobecheerful.world', 'popula.com',
];
const MAGAZINES_2 = ['techcrunch.com', 'theverge.com', 'axios.com', 'geekwire.com', 'siliconprairienews.com', 'bbc.com', 'bbc.co.uk', 'theguardian.com', 'npr.org', 'vox.com', 'arstechnica.com', 'grist.org', 'nasa.gov'];

const onList = (host: string, list: string[]) => list.some((d) => host === d || host.endsWith(`.${d}`));

interface HnHit {
  objectID: string;
  title: string;
  url?: string;
  points?: number;
  created_at_i: number;
}

const bareUrl = (u?: string) => (u ?? '').replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/$/, '');
const sameStory = (a: HnHit, b: HnHit) => bareUrl(a.url) === bareUrl(b.url) || a.title.trim().toLowerCase() === b.title.trim().toLowerCase();
/** "Why Do Cats Purr?Why Do Cats Purr?" → "Why Do Cats Purr?" (some feeds repeat the title) */
const undouble = (t: string) => {
  const s = t.trim();
  const half = s.length / 2;
  return s.length % 2 === 0 && s.slice(0, half) === s.slice(half) ? s.slice(0, half) : s;
};

// Substack writers: any newsletter can turn up, so only ones enough readers upvoted
const SUBSTACK_MIN_POINTS = 25;
const substackName = (host: string) =>
  host.endsWith('.substack.com')
    ? host.replace(/\.substack\.com$/, '').replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : null;

/* Magazines on WordPress that let any site search them (checked: they answer with CORS). Searched directly,
   so a piece turns up even if nobody posted it to Hacker News. */
const WORDPRESS = [
  'daily.jstor.org', 'www.publicbooks.org', 'www.themarginalian.org', '99percentinvisible.org', 'longreads.com',
  'www.openculture.com', 'www.noemamag.com', 'hakaimagazine.com', 'www.theamericanscholar.org',
];

interface WpPost {
  id: number;
  link: string;
  date?: string;
  title: { rendered: string };
  excerpt?: { rendered: string };
}

const unhtml = (t: string) =>
  t
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#8217;|&rsquo;/g, '’')
    .replace(/&#8216;|&lsquo;/g, '‘')
    .replace(/&#8220;|&ldquo;/g, '“')
    .replace(/&#8221;|&rdquo;/g, '”')
    .replace(/&#8211;|&ndash;/g, '–')
    .replace(/&#8212;|&mdash;/g, '—')
    .replace(/&#038;|&amp;/g, '&')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&hellip;|&#8230;/g, '…')
    .replace(/\s+/g, ' ')
    .trim();

// weekly picks and reading lists are about everything at once
const ROUNDUP = /\b(top \d+|best of|reading list|links|weekend reads|this week|roundup|newsletter)\b/i;

async function wordpress(query: string, why: string): Promise<ContentItem[]> {
  const phrase = searchTerms(query).split(' ').length > 1 ? `"${query.trim().replace(/[?!.]+$/, '')}"` : searchTerms(query);
  const lists = await Promise.allSettled(
    WORDPRESS.map(async (site) => {
      const posts = await getJSON<WpPost[]>(
        `https://${site}/wp-json/wp/v2/posts?search=${q(phrase)}&per_page=6&_fields=id,link,date,title,excerpt`,
      );
      const host = site.replace(/^www\./, '');
      const name = MAGAZINE_NAMES[host] ?? host;
      return posts
        .map((p) => ({ p, title: unhtml(p.title.rendered), excerpt: unhtml(p.excerpt?.rendered ?? '') }))
        // the headline names the subject, or the opening is plainly about it
        .filter(({ p, title, excerpt }) => !ROUNDUP.test(title) && !isPaywalled(p.link) && (isAbout(title, query) || (coreTerms(query).some((w) => hasWord(title, w)) && isAbout(`${title} ${excerpt}`, query))))
        .map(({ p, title, excerpt }, rank) => ({
          rank: isAbout(title, query) ? rank : rank + 10, // a headline match leads
          item: {
            ...base(query, why),
            id: `free-wp-${host.replace(/\W+/g, '-')}-${p.id}`,
            title,
            creator: name,
            source: name,
            year: p.date ? new Date(p.date).getFullYear() : undefined,
            date: p.date || undefined,
            url: p.link,
            format: 'longread' as Format,
            minutes: 15,
            lengthNote: 'about 15 min',
            blurb: excerpt ? shortBlurb(excerpt) : `A piece from ${name} on ${query.trim().replace(/[?!.]+$/, '')}.`,
          } as ContentItem,
        }));
    }),
  );
  // round-robin across magazines, headline matches first
  const ok = lists.map((l) => (l.status === 'fulfilled' ? l.value.sort((a, b) => a.rank - b.rank) : []));
  const out: { rank: number; item: ContentItem }[] = [];
  for (let k = 0; ok.some((l) => l.length > k); k++) for (const l of ok) if (l[k]) out.push(l[k]);
  return out.sort((a, b) => Number(a.rank >= 10) - Number(b.rank >= 10)).map((x) => x.item);
}

async function magazines(query: string, why: string, ctx: Context = null): Promise<ContentItem[]> {
  const [hn, wp] = await Promise.all([
    blocked.has('news') ? ([] as ContentItem[]) : hackerNews(query, why, ctx).catch(() => [] as ContentItem[]),
    blocked.has('indie') ? ([] as ContentItem[]) : wordpress(query, why).catch(() => [] as ContentItem[]),
  ]);
  // headline matches from both, then the rest; one copy of each piece
  const strong = (i: ContentItem) => isAbout(i.title, query);
  const tier1 = (i: ContentItem) => onList(new URL(i.url).hostname.replace(/^www\./, ''), MAGAZINES_1);
  return [
    ...hn.filter((i) => strong(i) && tier1(i)),
    ...wp.filter(strong),
    ...hn.filter((i) => strong(i) && !tier1(i)),
    ...wp.filter((i) => !strong(i)),
    ...hn.filter((i) => !strong(i)),
  ].filter(
    (i, n, all) => all.findIndex((x) => bareUrl(x.url) === bareUrl(i.url)) === n,
  );
}

async function hackerNews(query: string, why: string, ctx: Context = null): Promise<ContentItem[]> {
  const terms = searchTerms(query);
  const find = (words: string) =>
    getJSON<{ hits: HnHit[] }>(`https://hn.algolia.com/api/v1/search?query=${q(words)}&tags=story&hitsPerPage=200`).then((d) => d.hits);
  const subject = coreTerms(query).join(' ');
  // every word must match, so "bridges stay" finds nothing: search the subject words too
  const core = coreTerms(query);
  // a longer topic also gets a search on its key words ("midwest startups"), whose hits are checked the same way
  const keyWords = core.length >= 3 ? `${core[0]} ${core[core.length - 1]}` : null;
  const [exactHits, keyHits] = await Promise.all([find(terms), keyWords ? find(keyWords).catch(() => [] as HnHit[]) : Promise.resolve([] as HnHit[])]);
  const exact = [...exactHits, ...keyHits.filter((h) => !exactHits.some((x) => x.objectID === h.objectID))];
  // the subject word alone is loose ("bridge" → Intel's Sandy Bridge), so only the long-form magazines from that search
  const loose =
    subject === terms
      ? []
      : (await find(subject)).filter((h) => {
          try {
            return onList(new URL(h.url ?? '').hostname.replace(/^www\./, ''), MAGAZINES_1);
          } catch {
            return false;
          }
        });
  const looseIds = new Set(loose.map((h) => h.objectID));
  const subjectOnly = coreTerms(query);
  return [...exact, ...loose]
    .map((h, rank) => {
      let host = '';
      try {
        host = new URL(h.url ?? '').hostname.replace(/^www\./, '');
      } catch {
        /* no link */
      }
      const substack = host.endsWith('.substack.com') && (h.points ?? 0) >= SUBSTACK_MIN_POINTS;
      const listed = onList(host, MAGAZINES_1) ? 1 : onList(host, MAGAZINES_2) || substack ? 2 : 0;
      // anywhere else that's free to read counts too, as long as plenty of readers upvoted it
      const open = !!host && !/(^|\.)(medium\.com|youtube\.com|github\.com|twitter\.com|x\.com|reddit\.com)$/.test(host);
      // (a real headline, not a little web toy like "Cat purr generator")
      const tier = listed || (open && (h.points ?? 0) >= 40 && h.title.split(/\s+/).length >= 5 ? 3 : 0);
      return { h, host, tier, rank };
    })
    // a real magazine piece whose headline names every part of the topic
    .filter(
      ({ h, tier }) =>
        tier > 0 &&
        !/^(show|ask|tell|launch) hn\b/i.test(h.title) &&
        !isPaywalled(h.url) &&
        // a subject-word-only hit also has to sound like the subject ("bridge" in a maths headline doesn't)
        (looseIds.has(h.objectID)
          ? subjectOnly.every((w) => hasWord(h.title, w)) && (!ctx || contextHits(h.title, ctx) >= 1)
          : isAbout(h.title, query)),
    )
    // nothing written for children ("Curious Kids:" columns, kids.nationalgeographic.com)
    .filter(({ h, host }) => !/(^|\.)kids?\./.test(host) && !/\/kids?\//.test(h.url ?? '') && !KIDS_TEXT.test(h.title))
    .sort((a, b) => a.tier - b.tier || a.rank - b.rank)
    // the same story posted twice is one piece
    .filter(({ h }, i, all) => all.findIndex((x) => sameStory(x.h, h)) === i)
    .map(({ h, host }) => {
      const sub = substackName(host);
      const known = Object.keys(MAGAZINE_NAMES).find((d) => host === d || host.endsWith(`.${d}`));
      const name = sub ? `${sub} on Substack` : known ? MAGAZINE_NAMES[known] : host.split('.').slice(-2).join('.');
      return {
        ...base(query, why),
        id: `free-mag-${h.objectID}`,
        title: h.title.replace(/\s*\((19|20)\d\d\)$/, ''),
        creator: name,
        source: name,
        year: Number(h.title.match(/\(((?:19|20)\d\d)\)$/)?.[1]) || new Date(h.created_at_i * 1000).getFullYear(),
        // a "(2015)" title is an old piece shared again: only the year is known then
        date: /\((19|20)\d\d\)$/.test(h.title) ? undefined : new Date(h.created_at_i * 1000).toISOString(),
        url: h.url!,
        format: 'longread' as Format,
        minutes: 15,
        lengthNote: 'about 15 min',
        blurb: `A piece from ${name} on ${query.trim().replace(/[?!.]+$/, '')}.`,
      };
    });
}

const MAGAZINE_NAMES: Record<string, string> = {
  'aeon.co': 'Aeon', 'psyche.co': 'Psyche', 'nautil.us': 'Nautilus', 'quantamagazine.org': 'Quanta Magazine',
  'theatlantic.com': 'The Atlantic', 'newyorker.com': 'The New Yorker', 'smithsonianmag.com': 'Smithsonian',
  'knowablemagazine.org': 'Knowable Magazine', 'noemamag.com': 'Noema', 'hakaimagazine.com': 'Hakai Magazine',
  'undark.org': 'Undark', 'sapiens.org': 'Sapiens', 'emergencemagazine.org': 'Emergence', 'orionmagazine.org': 'Orion',
  'publicdomainreview.org': 'The Public Domain Review', 'worksinprogress.co': 'Works in Progress',
  'asteriskmag.com': 'Asterisk', '99percentinvisible.org': '99% Invisible', 'atlasobscura.com': 'Atlas Obscura',
  'damninteresting.com': 'Damn Interesting', 'lithub.com': 'Literary Hub', 'theparisreview.org': 'The Paris Review',
  'nybooks.com': 'The New York Review', 'lrb.co.uk': 'London Review of Books', 'harpers.org': 'Harper’s',
  'longreads.com': 'Longreads', 'thebeliever.net': 'The Believer', 'thewalrus.ca': 'The Walrus', 'granta.com': 'Granta',
  'bigthink.com': 'Big Think', 'mentalfloss.com': 'Mental Floss', 'theconversation.com': 'The Conversation',
  'theguardian.com': 'The Guardian', 'bbc.com': 'BBC', 'npr.org': 'NPR', 'scientificamerican.com': 'Scientific American',
  'nationalgeographic.com': 'National Geographic', 'newscientist.com': 'New Scientist', 'vox.com': 'Vox',
  'wired.com': 'Wired', 'technologyreview.com': 'MIT Technology Review', 'theverge.com': 'The Verge',
  'popularmechanics.com': 'Popular Mechanics', 'themarginalian.org': 'The Marginalian', 'openculture.com': 'Open Culture',
  'propublica.org': 'ProPublica', 'waitbutwhy.com': 'Wait But Why', 'paulgraham.com': 'Paul Graham',
  'arstechnica.com': 'Ars Technica', 'bbc.co.uk': 'BBC', 'techcrunch.com': 'TechCrunch', 'axios.com': 'Axios', 'geekwire.com': 'GeekWire', 'siliconprairienews.com': 'Silicon Prairie News', 'grist.org': 'Grist', 'nasa.gov': 'NASA',
  'daily.jstor.org': 'JSTOR Daily', 'lareviewofbooks.org': 'Los Angeles Review of Books', 'restofworld.org': 'Rest of World',
  'publicbooks.org': 'Public Books', 'theamericanscholar.org': 'The American Scholar', 'thereader.mitpress.mit.edu': 'The MIT Press Reader',
  'theprepared.org': 'The Prepared', 'reasonstobecheerful.world': 'Reasons to be Cheerful', 'popula.com': 'Popula',
};

/* ───────── putting it together ───────── */

type Source = (query: string, why: string, ctx: Context) => Promise<ContentItem[]>;
const SOURCES: { format: Format[]; run: Source; ids: string[] }[] = [
  { format: ['longread', 'article'], run: magazines, ids: ['news', 'indie'] },
  { format: ['podcast'], run: podcasts, ids: ['podcasts'] },
  { format: ['book'], run: books, ids: ['books'] },
];
/** the sources this search may use (Settings → Sources); set at the start of each search */
let blocked = new Set<string>();

/** Search every source the person's formats allow, in parallel. Lists keep each source's own ranking.
 *  Wikipedia comes back separately: it only fills in when the main sources come up short. */
async function searchAll(query: string, state: AppState): Promise<{ main: ContentItem[][]; extra: ContentItem[]; older: ContentItem[][] }> {
  const why = `Because you wondered: ${query.trim()}`;
  const skip = new Set([...state.notInterested, ...state.finished.map((f) => f.itemId)]);
  const fresh = (items: ContentItem[]) => items.filter((i) => !skip.has(i.id));
  const keep = (items: ContentItem[]) => fresh(items).filter((i) => fitsAge(i, state.maxAge));
  blocked = new Set(state.blockedSources ?? []);
  const open = SOURCES.filter((s) => s.ids.some((id) => !blocked.has(id)));
  const picked = open.filter((s) => s.format.some((f) => state.formats.includes(f)));
  // formats with no free source yet (video only, say) shouldn't mean finding nothing: then search every open source
  const allowed = picked.length ? picked : open;
  const ctx = await subjectContext(query);
  const [wiki, ...results] = await Promise.allSettled([
    Promise.resolve([] as ContentItem[]), // no Wikipedia: the user asked for real sources only
    ...allowed.map((s) => s.run(query, why, ctx)),
  ]);
  return {
    main: results.map((r) => (r.status === 'fulfilled' ? keep(r.value) : [])),
    extra: wiki.status === 'fulfilled' ? keep(wiki.value) : [],
    // older than How recent allows: a whim is a question, so when nothing new answers it the best older pieces do
    older: results.map((r) => (r.status === 'fulfilled' ? fresh(r.value).filter((i) => !fitsAge(i, state.maxAge)) : [])),
  };
}

/** Take round-robin across sources so one kind doesn't crowd out the rest. */
function interleave(lists: ContentItem[][], n: number): ContentItem[] {
  const out: ContentItem[] = [];
  for (let k = 0; out.length < n && lists.some((l) => l.length > k); k++) {
    for (const l of lists) if (l[k] && out.length < n) out.push(l[k]);
  }
  return out;
}

/** Gentle way in first (short reads and listens), the deepest piece (a book) last. */
function orderGentle(items: ContentItem[]): ContentItem[] {
  return [...items].sort((a, b) => (a.format === 'book' ? 1e5 : a.minutes) - (b.format === 'book' ? 1e5 : b.minutes));
}


/* ───────── spelling ───────── */

/** Damerau–Levenshtein distance (a swap of two letters counts as one edit). */
function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

interface DatamuseWord { word: string; tags?: string[] }
const freqOf = (w: DatamuseWord) => Number(w.tags?.find((t) => t.startsWith('f:'))?.slice(2) ?? 0);
const spellCache = new Map<string, string | null>();

/** A better spelling for one word, or null if it's fine (or there's nothing clearly better). */
async function fixWord(word: string): Promise<string | null> {
  if (spellCache.has(word)) return spellCache.get(word)!;
  const list = await getJSON<DatamuseWord[]>(`https://api.datamuse.com/words?sp=${q(word)}&md=f&max=10`);
  const exact = list.find((w) => w.word === word);
  let best: string | null = null;
  // a real word, even a rare one ("brutalism", "hygge"), stays as it is
  if (!exact || freqOf(exact) < 0.01) {
    const limit = word.length < 6 ? 1 : 2;
    const floor = Math.max(0.05, (exact ? freqOf(exact) : 0) * 100); // only swap for something far more common
    const pick = list
      .filter((w) => w.word !== word && !w.word.includes(' ') && freqOf(w) >= floor)
      .map((w) => ({ w: w.word, d: editDistance(word, w.word), f: freqOf(w) }))
      .filter((c) => c.d <= limit)
      .sort((a, b) => a.d - b.d || b.f - a.f)[0];
    best = pick?.w ?? null;
  }
  spellCache.set(word, best);
  return best;
}

/** how many finds a whim aims for: four fill two rows of tiles evenly */
export const WHIM_FINDS = 4;

export class FreeSearchGenerator implements ContentGenerator {
  constructor(private local = new LocalTagGenerator()) {}

  dealHand(ctx: HandContext): string[] {
    return this.local.dealHand(ctx);
  }

  reasonFor(item: ContentItem, state: AppState): string {
    return item.why ?? this.local.reasonFor(item, state);
  }

  /** Typos shouldn't sink a search. Each unknown word gets the closest common word (Datamuse, free, no key):
   *  closest spelling first, then the most used ("soticism" → stoicism, not the rarer "scoticism").
   *  Real words are never touched (Wikipedia's "did you mean" turned "stoicism" into "soticism"). */
  async fixSpelling(text: string): Promise<string> {
    try {
      const words = text.split(/(\s+)/);
      let changed = false;
      const fixedWords = await Promise.all(
        words.map(async (raw) => {
          const m = raw.match(/^([^a-z]*)([a-z]+)([^a-z]*)$/i);
          if (!m || m[2].length < 4 || STOPWORDS.has(m[2].toLowerCase())) return raw;
          const better = await fixWord(m[2].toLowerCase());
          if (!better) return raw;
          changed = true;
          const cased = m[2][0] === m[2][0].toUpperCase() ? better[0].toUpperCase() + better.slice(1) : better;
          return m[1] + cased + m[3];
        }),
      );
      return changed ? fixedWords.join('') : text;
    } catch {
      return text; // can't check: search with the words as typed
    }
  }

  async answerWhim(text: string, state: AppState): Promise<string[]> {
    try {
      const { main, extra, older } = await searchAll(text, state);
      const picks = interleave(main, WHIM_FINDS);
      for (const i of extra) if (picks.length < WHIM_FINDS) picks.push(i);
      // recent first; if How recent leaves too few, the newest of the older matches fill in (closest to what you set)
      const when = (i: ContentItem) => (i.date ? Date.parse(i.date) : i.year ? Date.UTC(i.year, 0) : 0);
      if (picks.length < WHIM_FINDS) for (const i of interleave(older.map((l) => [...l].sort((a, b) => when(b) - when(a))), WHIM_FINDS - picks.length)) picks.push(i);
      if (picks.length) {
        rememberFound(picks);
        const ids = picks.map((i) => i.id);
        // short on results: let the library's best guesses fill in
        if (ids.length < WHIM_FINDS) for (const id of await this.localAbout(text, state)) if (ids.length < WHIM_FINDS) ids.push(id);
        return ids;
      }
    } catch {
      /* offline or a source is down: the library still answers */
    }
    return this.localAbout(text, state);
  }

  /** The library's matches, only if they're really about what was asked (no "nearby" guesses on a whim). */
  private async localAbout(text: string, state: AppState): Promise<string[]> {
    return (await this.local.answerWhim(text, state)).filter((id) => this.isAboutItem(id, text));
  }

  private isAboutItem(id: string, text: string): boolean {
    const i = getItem(id);
    return !!i && isAbout(`${i.title} ${i.blurb} ${(i.keywords ?? []).join(' ')} ${i.topics.join(' ')}`, text);
  }

  async buildPath(asked: string, state: AppState): Promise<PathPlan> {
    // a typo shouldn't send the path somewhere else: search (and title the path) with the fixed words
    const fixed = await this.fixSpelling(asked);
    const topic = fixed === asked ? asked : fixed.charAt(0).toUpperCase() + fixed.slice(1);
    // the library's pieces that are really about it (never "nearby" filler: a path has to make sense)
    const local = await this.local.buildPath(fixed, state);
    try {
      const { main, extra } = await searchAll(fixed, state);
      // a path wants variety: up to two from any one source, then the rest of each source if it's short
      const picks = interleave(main.map((l) => l.slice(0, 2)), PATH_LENGTH);
      for (const i of interleave(main.map((l) => l.slice(2)), PATH_LENGTH)) if (picks.length < PATH_LENGTH) picks.push(i);
      for (const i of extra) if (picks.length < PATH_LENGTH) picks.push(i);
      rememberFound(picks);
      const ids = orderGentle(picks).map((i) => i.id);
      for (const id of local.itemIds) if (ids.length < PATH_LENGTH && !ids.includes(id) && this.isAboutItem(id, fixed)) ids.push(id);
      return { topic, itemIds: ids, directMatches: ids.length };
    } catch {
      /* offline: the library's on-topic pieces, if any */
    }
    return { ...local, topic };
  }
}
