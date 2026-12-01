// Turns the library's whole shows, channels and sites ("per episode", "per video") into specific pieces:
// real episodes, videos and articles, read from each source's free public listings.
//   podcasts  Apple Podcasts listings (iTunes lookup)
//   videos    the channel's YouTube feed (and each video's page for its length)
//   writing   the site's RSS feed
// Each show/channel/site is kept in the library but marked `retired`, so saved copies still open,
// and the stack only ever deals the specific pieces. Run: node --max-http-header-size=65536 scripts/specific-pieces.mjs
import fs from 'node:fs';

const LIB = 'src/data/library.json';
const PER_SOURCE = 2;
const UA = { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15', 'accept-language': 'en-US,en;q=0.9' };

const lib = JSON.parse(fs.readFileSync(LIB, 'utf8'));

// sources whose homepage blocks scripts or points at the wrong feed: where their pieces really are
const FEEDS = {
  'atlas-obscura': 'https://www.atlasobscura.com/feeds/latest',
  'emergence-magazine': 'https://emergencemagazine.org/feed/',
  lithub: 'https://lithub.com/feed/',
  quanta: 'https://www.quantamagazine.org/feed/',
  'nasa-earth-observatory': 'https://science.nasa.gov/feed/earth-observatory/image-of-the-day',
};
// no working feed: read the newest essays from the site's sitemap
const SITEMAPS = { 'emergence-magazine': 'https://emergencemagazine.org/essay-sitemap.xml' };
const CHANNELS = {
  smarthistory: { page: 'https://www.youtube.com/@smarthistory-art-history' },
  'tiny-desk': { page: 'https://www.youtube.com/@nprmusic', only: /tiny desk concert/i },
};
// node scripts/specific-pieces.mjs smarthistory tiny-desk  → only those
const ONLY = process.argv.slice(2);
// a whole show, channel or site: "per episode" pieces, or ones whose link is a homepage or channel page
const isGeneral = (i) => {
  if (String(i.lengthNote ?? '').startsWith('per ')) return true;
  try { const path = new URL(i.url).pathname.replace(/\/$/, ''); return path === '' || /^\/@[\w.-]+$/.test(path); } catch { return false; }
};
const general = lib.filter((i) => (ONLY.length ? ONLY.includes(i.id) : isGeneral(i) && i.format !== 'documentary' && i.format !== 'book') && !i.retired && !i.id.includes('--'));

async function get(url, json = false) {
  const r = await fetch(url, { headers: UA, redirect: 'follow', signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return json ? r.json() : r.text();
}

const decode = (s) =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&rsquo;|&lsquo;/g, '’').replace(/&rdquo;|&ldquo;/g, '"').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&hellip;/g, '…');
const strip = (s) => decode(decode(s ?? '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, 'i')); return m ? m[1] : ''; };
const attr = (xml, name, a) => { const m = xml.match(new RegExp(`<${name}[^>]*\\s${a}="([^"]+)"`, 'i')); return m ? decode(m[1]) : ''; };
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

const PROMO = /(use code|check out|% off|sponsor|patreon|support (the|this|our|me)|subscribe|merch|link in|sign up|appeared first on|made by humans|generative ai|ai voices|follow (me|us)|free trial|stay on top of|dashboard|icymi|members? (kunger|gwen)|live stream excerpt|answers questions from)/i;

/** a sentence or two, no ads, links or sign-offs */
function blurbOf(text) {
  let t = strip(text)
    .replace(/https?:\/\/\S+/g, '')
    .replace(/(learn more about your ad choices|see omnystudio|sponsored by|support (the|this) show|subscribe|patreon|become a member|our sponsors|this episode is brought|advertis)[\s\S]*$/i, '')
    .replace(/\s+/g, ' ').trim();
  if (!t) return '';
  // drop promo and boilerplate sentences wherever they sit
  const sentences = (t.match(/[^.!?]+[.!?]+["”’]?/g) ?? [t]).filter((s) => !PROMO.test(s));
  if (!sentences.length) return '';
  let out = '';
  for (const s of sentences) { if ((out + s).length > 170) break; out += s; }
  if (!out) out = t.slice(0, 160).replace(/\s+\S*$/, '') + '…';
  return out.trim();
}
const cleanTitle = (t) => strip(t).replace(/^(ep(isode)?\.?\s*#?\d+\s*(\.\.\.|…|[:|–.-])\s*|#\d+\s*[:|–-]?\s*|\d+\s*[:|.–-]\s*)/i, '').replace(/\s*\|\s*[^|]*$/, (m) => (m.length < 40 ? '' : m)).trim();
const SKIP = /\b(trailer|teaser|bonus|announcement|introducing|coming soon|rebroadcast|revisiting|reheat|icymi|encore|best of|q&a|live show tickets|ad-free|preview|mailbag|update:|shorts?)\b|#shorts/i;
// Whim is for things that keep: skip pieces tied to this week's politics and news
// sponsored podcast promos on article sites, and anything for children (Whim isn't a kids' source)
const OFF = /^podcast:|\b(children[’']?s books?|kids[’']? books?|for kids|picture books?)\b/i;
const NEWSY = /\b(trump|biden|harris|vance|hegseth|musk|maga|gop|republicans?|democrats?|congress|senate|election|administration|tariffs?|ice raids?|white house)\b/i;

function score(parent, text) {
  const t = text.toLowerCase();
  return parent.keywords.reduce((n, k) => n + (t.includes(k.toLowerCase()) ? 1 : 0), 0);
}
function pick(parent, cands) {
  const seen = new Set();
  return cands
    .filter((c) => c.title && c.url && !SKIP.test(c.title) && !OFF.test(c.title) && !NEWSY.test(`${c.title} ${c.blurb}`))
    .map((c) => ({ ...c, s: score(parent, `${c.title} ${c.blurb}`) }))
    .sort((a, b) => b.s - a.s || (b.date ?? '').localeCompare(a.date ?? ''))
    .filter((c) => (seen.has(c.title) ? false : seen.add(c.title)))
    .slice(0, PER_SOURCE);
}

async function podcastPieces(p) {
  const term = encodeURIComponent(p.title.replace(/[!:]/g, ''));
  const s = await get(`https://itunes.apple.com/search?term=${term}&media=podcast&entity=podcast&limit=8`, true);
  const want = p.title.toLowerCase().replace(/[^a-z0-9]/g, '');
  const show = s.results.find((r) => r.collectionName.toLowerCase().replace(/[^a-z0-9]/g, '').startsWith(want)) ?? s.results[0];
  if (!show) return [];
  const l = await get(`https://itunes.apple.com/lookup?id=${show.collectionId}&media=podcast&entity=podcastEpisode&limit=80`, true);
  const eps = l.results
    .filter((r) => r.wrapperType === 'podcastEpisode' && (r.trackTimeMillis ?? 0) > 10 * 60000)
    .map((r) => ({
      title: cleanTitle(r.trackName),
      url: r.trackViewUrl,
      blurb: blurbOf(r.description ?? r.shortDescription ?? ''),
      minutes: Math.round(r.trackTimeMillis / 60000),
      date: r.releaseDate?.slice(0, 10),
      thumb: r.artworkUrl600 ?? show.artworkUrl600,
    }));
  return pick(p, eps);
}

async function channelId(p) {
  let page = CHANNELS[p.id]?.page ?? (p.url.includes('youtube.com') ? p.url : null);
  if (!page) {
    const html = await get(p.url);
    const m = html.match(/https?:\/\/(?:www\.)?youtube\.com\/(@[\w.-]+|channel\/UC[\w-]{22}|c\/[\w.-]+|user\/[\w.-]+)/i);
    if (!m) return null;
    page = `https://www.youtube.com/${m[1]}`;
  }
  const html = await get(page);
  const m = p.url.includes('watch?v=')
    ? html.match(/"channelId":"(UC[\w-]{22})"/)
    : html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/) ?? html.match(/"externalId":"(UC[\w-]{22})"/) ?? html.match(/"channelId":"(UC[\w-]{22})"/);
  return m?.[1] ?? null;
}

async function videoPieces(p) {
  const id = await channelId(p);
  if (!id) return [];
  const xml = await get(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`);
  const entries = xml.split('<entry>').slice(1).map((e) => {
    const vid = tag(e, 'yt:videoId');
    return { vid, title: strip(tag(e, 'title')), url: `https://www.youtube.com/watch?v=${vid}`, blurb: blurbOf(tag(e, 'media:description')), date: tag(e, 'published').slice(0, 10), thumb: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg` };
  });
  const only = CHANNELS[p.id]?.only;
  const ranked = entries.filter((c) => (!only || only.test(c.title)) && !SKIP.test(c.title) && !NEWSY.test(`${c.title} ${c.blurb}`)).map((c) => ({ ...c, s: score(p, `${c.title} ${c.blurb}`) })).sort((a, b) => b.s - a.s || b.date.localeCompare(a.date));
  const out = [];
  for (const c of ranked) {
    if (out.length >= PER_SOURCE) break;
    // real length from the video's page; skip Shorts and clips under 3 minutes
    const html = await get(c.url).catch(() => '');
    const secs = +(html.match(/"lengthSeconds":"(\d+)"/)?.[1] ?? 0);
    if (secs < 180) continue;
    out.push({ ...c, minutes: Math.max(1, Math.round(secs / 60)), blurb: c.blurb || p.blurb });
  }
  return out;
}

async function feedUrl(site) {
  const html = await get(site);
  const m = html.match(/<link[^>]+type="application\/(?:rss|atom)\+xml"[^>]*>/i);
  const href = m && attr(m[0], 'link', 'href');
  if (href) return new URL(href, site).href;
  for (const path of ['/feed', '/rss', '/feed.xml', '/rss.xml', '/feeds/all.rss']) {
    const u = new URL(path, site).href;
    const x = await get(u).catch(() => '');
    if (/<(rss|feed)[\s>]/.test(x)) return u;
  }
  return null;
}

async function ogImage(url) {
  const html = await get(url).catch(() => '');
  const m = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i) ?? html.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:image"/i);
  const words = strip((html.match(/<p[\s>][\s\S]*?<\/p>/gi) ?? []).join(' ')).split(' ').length;
  return { image: m ? decode(m[1]) : undefined, words };
}

async function sitemapPieces(p) {
  const xml = await get(SITEMAPS[p.id]);
  const locs = [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)].map((m) => ({ url: m[1], date: m[2]?.slice(0, 10) }));
  const recent = locs.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')).slice(0, 12);
  const items = [];
  for (const l of recent) {
    const html = await get(l.url).catch(() => '');
    const meta = (prop) => decode(html.match(new RegExp(`<meta[^>]+(?:property|name)="${prop}"[^>]+content="([^"]*)"`, 'i'))?.[1] ?? '');
    const title = strip(meta('og:title').replace(/\s*[|–-]\s*Emergence Magazine\s*$/i, ''));
    const words = strip((html.match(/<p[\s>][\s\S]*?<\/p>/gi) ?? []).join(' ')).split(' ').length;
    if (title) items.push({ title, url: l.url, blurb: blurbOf(meta('og:description')), date: l.date, thumb: meta('og:image') || undefined, minutes: words > 300 ? Math.max(3, Math.round(words / 230)) : p.minutes });
  }
  return pick(p, items);
}

async function writingPieces(p) {
  if (SITEMAPS[p.id]) return sitemapPieces(p);
  const f = FEEDS[p.id] ?? (await feedUrl(p.url));
  if (!f) return [];
  const xml = await get(f);
  const items = (xml.includes('<item') ? xml.split(/<item[\s>]/).slice(1) : xml.split('<entry').slice(1)).map((e) => {
    const link = strip(tag(e, 'link')) || attr(e, 'link', 'href');
    const body = tag(e, 'content:encoded') || tag(e, 'content');
    return {
      title: strip(tag(e, 'title')),
      url: link,
      blurb: blurbOf(tag(e, 'description') || tag(e, 'summary') || body),
      date: (() => { const d = new Date(strip(tag(e, 'pubDate') || tag(e, 'published') || tag(e, 'updated') || tag(e, 'dc:date'))); return isNaN(d) ? undefined : d.toISOString().slice(0, 10); })(),
      thumb: attr(e, 'media:content', 'url') || attr(e, 'media:thumbnail', 'url') || attr(e, 'enclosure', 'url') || undefined,
      words: strip(body).split(' ').length,
    };
  });
  const chosen = pick(p, items.filter((i) => /^https?:/.test(i.url)));
  for (const c of chosen) {
    if (!c.thumb || c.words < 300) {
      const og = await ogImage(c.url);
      c.thumb ||= og.image;
      if (c.words < 300) c.words = og.words;
    }
    c.minutes = c.words > 300 ? Math.max(3, Math.round(c.words / 230)) : p.minutes;
  }
  return chosen;
}

const added = [];
const failed = [];
for (const p of general) {
  try {
    const pieces = p.format === 'podcast' ? await podcastPieces(p) : p.format === 'video' ? await videoPieces(p) : await writingPieces(p);
    if (!pieces.length) { failed.push(p.id); continue; }
    for (const c of pieces) {
      added.push({
        id: `${p.id}--${slug(c.title)}`,
        title: c.title,
        creator: p.creator,
        source: p.format === 'video' || p.format === 'podcast' ? p.title.replace(/ essays$/i, '') : p.source,
        ...(c.date ? { date: c.date, year: +c.date.slice(0, 4) } : {}),
        url: c.url,
        format: p.format,
        minutes: c.minutes,
        topics: p.topics,
        keywords: p.keywords,
        blurb: c.blurb || p.blurb,
        ...(c.thumb ? { thumb: c.thumb } : {}),
      });
    }
    p.retired = true;
    console.log(`✓ ${p.id}: ${pieces.map((c) => c.title).join(' / ')}`);
  } catch (e) {
    failed.push(p.id);
    console.log(`✗ ${p.id}: ${e.message}`);
  }
}

const ids = new Set(lib.map((i) => i.id));
const fresh = added.filter((a) => !ids.has(a.id));
// same layout as the file already uses: one piece per line
fs.writeFileSync(LIB, '[\n' + [...lib, ...fresh].map((i) => '  ' + JSON.stringify(i).replace(/","/g, '", "').replace(/":/g, '": ').replace(/,"/g, ', "')).join(',\n') + '\n]\n');
console.log(`\nadded ${fresh.length} specific pieces, retired ${general.length - failed.length} shows/channels/sites; kept as-is: ${failed.join(', ') || 'none'}`);
