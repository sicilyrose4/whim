// Fresh pieces for every interest, so whatever time and "How recent" someone picks there are a couple of
// stacks' worth. For each interest, from free public listings:
//   podcasts   shows on it (Apple Podcasts search), then each show's own feed for its newest episodes
//   videos     YouTube search, uploaded this week (any length, 4–20 min, over 20 min)
//   substack   publications on it (Substack search), then each one's feed for its recent free posts
//   articles   Google News search, the past week
// Replaces the last run's fresh pieces (ids starting fresh--). Run: node scripts/fresh-episodes.mjs
import fs from 'node:fs';

const LIB = 'src/data/library.json';
const UA = { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15', 'accept-language': 'en-US,en;q=0.9' };
const src = fs.readFileSync('src/data/interests.ts', 'utf8');
const INTERESTS = [...src.matchAll(/\{ id: '([\w-]+)', label: '([^']+)', group: '\w+',(?: parent: '([\w-]+)',)? aliases: \[([^\]]*)\]/g)].map((m) => ({
  id: m[1], label: m[2], parent: m[3], aliases: [...m[4].matchAll(/'([^']+)'/g)].map((a) => a[1]),
}));
const TERM = { mind: 'psychology brain', space: 'physics universe', nature: 'nature ecology', health: 'health science', art: 'art artists',
  writing: 'books literature', design: 'design architecture', society: 'politics society', craft: 'craft making', travel: 'travel', cities: 'cities urbanism',
  tv: 'television series', ai: 'artificial intelligence', ancient: 'ancient history', outdoors: 'hiking outdoors', work: 'careers workplace', gardening: 'gardening',
  'mental-health': 'mental health', 'personal-finance': 'personal finance', 'video-games': 'video games', food: 'food cooking', sports: 'sports' };
const SKIP = /\b(kids?|children'?s|for children|bedtime|nursery|cocomelon|preschool|sermon|church|bible|prayer|asmr|hypnosis|onlyfans|betting|casino|crypto|forex|trading signals|wikipedia|#shorts|live ?stream|livestream|full match|highlights|trailer|reaction|unboxing|giveaway|deal|% off|sale|horoscope)\b/i;
const BAD_SOURCE = /(PR Newswire|GlobeNewswire|Business Wire|Accesswire|EIN Presswire|openPR|MarketScreener|Yahoo|MSN|Facebook|YouTube|Reddit|Wikipedia|Instagram|TikTok|LinkedIn|X\.com|Twitter|Medium|Quora|Pinterest|Kids|Junior|TimesNow|Zee News|News18|Hindustan Times|Economic Times|Daily Mail|The Sun|Mirror|Express|OK!|Daily Star|Fox News|Breitbart|newsmax)/i;
const CLICKBAIT = /\(#\d|#\d|!!|\?\?|\bshocking\b|you won'?t believe|\binsane\b|\bcrazy\b|\bdestroyed\b|\bexposed\b|gone wrong|\btop \d+\b|^\d+ |\b\d+ (things|facts|reasons|ways|animals|signs|secrets|mistakes)\b|\bvs\.?\b|\bprank|\bchallenge\b|\bmust see\b|[\u{1F300}-\u{1FAFF}☀-➿]|\b[A-Z]{5,}\b/iu; // not Whim's tone
const NOW = Date.now(), DAY = 864e5;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, kind = 'text', tries = 3) {
  for (let t = 0; t < tries; t++) {
    try {
      const r = await fetch(url, { headers: UA, redirect: 'follow', signal: AbortSignal.timeout(15000) });
      if (r.ok) return kind === 'json' ? await r.json() : await r.text();
      if (r.status === 404) break;
    } catch {}
    await sleep(2500 * (t + 1));
  }
  return kind === 'json' ? {} : '';
}
async function pool(list, n, fn) { const out = []; let k = 0; await Promise.all(Array.from({ length: n }, async () => { while (k < list.length) { const i = k++; out[i] = await fn(list[i]); } })); return out; }
const decode = (s) => String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&rsquo;|&lsquo;/g, '’').replace(/&rdquo;|&ldquo;/g, '"').replace(/&mdash;/g, '—').replace(/&hellip;/g, '…');
const strip = (s) => decode(decode(s).replace(/<[^>]+>/g, ' ')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (x, n) => { const m = x.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`, 'i')); return m ? m[1] : ''; };
const attr = (x, n, a) => { const m = x.match(new RegExp(`<${n}[^>]*\\s${a}="([^"]+)"`, 'i')); return m ? decode(m[1]) : ''; };
const items = (xml) => xml.match(/<(item|entry)[\s>][\s\S]*?<\/(item|entry)>/gi) ?? [];
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const PROMO = /(use code|promo|% off|sponsor|patreon|subscribe|sign up|advertis|privacy policy|learn more about your ad|omny|acast|megaphone|follow (us|me)|support the show|http|www\.|\.com\b|appeared first on|read more|continue reading|leave a comment|share this|thanks for reading)/i;
function blurbOf(text) {
  const parts = strip(text).split(/(?<=[.!?])\s+/).filter((p) => p.length > 20 && !PROMO.test(p));
  let b = '';
  for (const p of parts) { if ((b + ' ' + p).length > 900) break; b = (b + ' ' + p).trim(); }
  return b || (parts[0] ?? '').slice(0, 200);
}
const dur = (s) => { s = strip(s); if (!s) return 0; if (/^\d+$/.test(s)) return +s / 60; const p = s.split(':').map(Number); return p.length === 3 ? p[0] * 60 + p[1] + p[2] / 60 : p.length === 2 ? p[0] + p[1] / 60 : 0; };
const ago = (t) => {
  const m = String(t ?? '').match(/(\d+)\s*(seconds?|s|minutes?|min|m|hours?|h|days?|d|weeks?|w|months?|mo|years?|y)\b/i); if (!m) return null;
  const u = m[2].toLowerCase(); const mult = /^(s|sec)/.test(u) ? 1 / 86400 : /^(mo)/.test(u) ? 30 : /^m/.test(u) ? 1 / 1440 : /^h/.test(u) ? 1 / 24 : /^d/.test(u) ? 1 : /^w/.test(u) ? 7 : 365;
  return +m[1] * mult;
};

const out = new Map();
const add = (n, it) => {
  if (!it.title || SKIP.test(it.title) || !it.url) return false;
  if (out.has(it.id)) { const o = out.get(it.id); o.topics = [...new Set([...o.topics, n.parent ?? n.id])]; o.keywords = [...new Set([...o.keywords, n.label.toLowerCase()])].slice(0, 8); return false; }
  out.set(it.id, { ...it, topics: [n.parent ?? n.id], keywords: [n.label.toLowerCase(), ...n.aliases].slice(0, 6) });
  return true;
};
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const showsUsed = new Set(), pubsUsed = new Set();
const report = [];

const ONLY = process.argv.slice(2);
for (const n of INTERESTS.filter((x) => !ONLY.length || ONLY.includes(x.id))) {
  const q = TERM[n.id] ?? n.label.replace('&', '').toLowerCase();
  const c = { pod: 0, vid: 0, sub: 0, news: 0 };
  const words = [n.label, ...n.aliases, ...q.split(' ').filter((w) => w.length > 4)].map((w) => w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const onTopic = (text) => new RegExp(`\\b(${words.join('|')})`, 'i').test(text);

  // podcasts: active shows on it, then their own feeds
  const okShow = (s) => s.feedUrl && !showsUsed.has(s.collectionId) && NOW - Date.parse(s.releaseDate) < 9 * DAY && s.collectionExplicitness !== 'explicit' && !SKIP.test(`${s.collectionName} ${s.artistName}`) && !/kids|religion|christian|spirituality/i.test(`${s.primaryGenreName} ${(s.genres ?? []).join(' ')}`);
  const search = async (term) => ((await get(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=podcast&entity=podcast&limit=50&country=us`, 'json')).results ?? []).filter(okShow);
  let found = await search(q);
  if (found.length < 5 && n.aliases[0]) { await sleep(3000); found = [...found, ...(await search(n.aliases[0]))]; }
  const shows = [...new Map(found.map((s) => [s.collectionId, s])).values()]
    .filter((s) => s.feedUrl && !showsUsed.has(s.collectionId) && NOW - Date.parse(s.releaseDate) < 9 * DAY && s.collectionExplicitness !== 'explicit' && !SKIP.test(`${s.collectionName} ${s.artistName}`) && !/kids|religion|christian|spirituality/i.test(`${s.primaryGenreName} ${(s.genres ?? []).join(' ')}`))
    .slice(0, 30);
  shows.forEach((s) => showsUsed.add(s.collectionId));
  await pool(shows, 8, async (s) => {
    const xml = await get(s.feedUrl, 'text', 1);
    let week = 0, old = 0;
    for (const e of items(xml)) {
      const t = Date.parse(strip(tag(e, 'pubDate'))); if (Number.isNaN(t)) continue;
      const age = (NOW - t) / DAY, m = Math.round(dur(tag(e, 'itunes:duration')));
      if (m < 6 || m > 180) continue;
      const isWeek = age <= 7;
      if (isWeek ? week >= 3 : old >= 1 || age > 700) continue;
      const blurb = blurbOf(tag(e, 'description') || tag(e, 'itunes:summary') || tag(e, 'content:encoded'));
      if (blurb.length < 40) continue;
      const link = strip(tag(e, 'link'));
      const ok = add(n, { id: `fresh--${slug(s.collectionName)}--${slug(strip(tag(e, 'title')))}`, title: strip(tag(e, 'title')), creator: strip(s.artistName), source: strip(s.collectionName),
        date: iso(t), year: new Date(t).getUTCFullYear(), url: /^https?:\/\//.test(link) && !/\.(mp3|m4a)/i.test(link) ? link : s.collectionViewUrl,
        format: 'podcast', minutes: m, blurb, thumb: attr(e, 'itunes:image', 'href') || s.artworkUrl600 });
      if (ok) { c.pod++; isWeek ? week++ : old++; }
    }
  });

  // YouTube: uploaded this week; any length, 4–20 min, over 20 min
  for (const sp of ['EgQIAxAB', 'EgYIAxABGAM%253D', 'EgYIAxABGAI%253D']) {
    await sleep(800);
    const h = await get(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=${sp}`);
    const m = h.match(/var ytInitialData = (\{.*?\});<\/script>/s); if (!m) continue;
    const vids = []; JSON.stringify(JSON.parse(m[1]), (k, v) => { if (k === 'videoRenderer') vids.push(v); return v; });
    let k = 0;
    for (const v of vids) {
      if (k >= 8) break;
      const title = v.title?.runs?.map((r) => r.text).join('') ?? '', len = dur(v.lengthText?.simpleText), age = ago(v.publishedTimeText?.simpleText);
      const views = +(v.viewCountText?.simpleText ?? '').replace(/[^\d]/g, '') || 0;
      const by = v.ownerText?.runs?.[0]?.text ?? '';
      if (!len || len < 3 || len > 200 || age === null || age > 8 || views < 1500 || CLICKBAIT.test(title.replace(/\b(NASA|CERN|PBS|NPR|BBC|USA|UK)\b/g, '')) || SKIP.test(by) || /[^\x00-ɏ -⁯☀-➿’‘“”—–…]/.test(title)) continue;
      const blurb = blurbOf(v.detailedMetadataSnippets?.[0]?.snippetText?.runs?.map((r) => r.text).join('') ?? v.descriptionSnippet?.runs?.map((r) => r.text).join('') ?? '');
      const t = NOW - age * DAY;
      if (add(n, { id: `fresh--yt--${v.videoId}`, title, creator: by, source: 'YouTube', date: iso(t), year: new Date(t).getUTCFullYear(), url: `https://www.youtube.com/watch?v=${v.videoId}`,
        format: 'video', minutes: Math.max(1, Math.round(len)), blurb: blurb || `${by}, uploaded this week.`, thumb: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg` })) { c.vid++; k++; }
    }
  }

  // Substack: publications that come up for it, then each one's feed (free posts only, real reading time)
  const pubs = new Map();
  let cursor = '';
  for (let page = 0; page < 3 && pubs.size < 12; page++) {
    const j = await get(`https://substack.com/api/v1/top/search?query=${encodeURIComponent(q)}&page=${page}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`, 'json');
    for (const it of j.items ?? []) {
      const p = it.publication; const base = it.post?.canonical_url?.match(/^https:\/\/[^/]+/)?.[0];
      if (p && base && !pubsUsed.has(base) && !SKIP.test(p.name ?? '')) pubs.set(base, p.name);
    }
    cursor = j.nextCursor; if (!cursor) break;
    await sleep(600);
  }
  [...pubs.keys()].forEach((b) => pubsUsed.add(b));
  await pool([...pubs], 6, async ([base, name]) => {
    const xml = await get(`${base}/feed`, 'text', 1);
    let k = 0;
    for (const e of items(xml)) {
      if (k >= 2) break;
      const t = Date.parse(strip(tag(e, 'pubDate'))); if (Number.isNaN(t) || NOW - t > 31 * DAY) continue;
      const body = strip(tag(e, 'content:encoded')); const wordCount = body.split(' ').length;
      if (wordCount < 350) continue; // a paid post's preview
      const title = strip(tag(e, 'title'));
      if (!onTopic(`${title} ${body.slice(0, 3000)}`)) continue; // search turns up whole publications; keep only posts about it
      const m = Math.max(3, Math.round(wordCount / 230));
      if (add(n, { id: `fresh--ss--${slug(name ?? base)}--${slug(title)}`, title, creator: strip(tag(e, 'dc:creator')) || name, source: name ?? new URL(base).host,
        date: iso(t), year: new Date(t).getUTCFullYear(), url: strip(tag(e, 'link')), format: m >= 15 ? 'longread' : 'article', minutes: m,
        blurb: blurbOf(tag(e, 'description')) || blurbOf(body), ...(attr(e, 'enclosure', 'url') ? { thumb: attr(e, 'enclosure', 'url') } : {}) })) { c.sub++; k++; }
    }
  });

  // Google News: the past week
  const gx = await get(`https://news.google.com/rss/search?q=${encodeURIComponent(q)}+when:7d&hl=en-US&gl=US&ceid=US:en`);
  for (const e of items(gx)) {
    if (c.news >= 24) break;
    const full = strip(tag(e, 'title')); const source = strip(tag(e, 'source'));
    const title = full.replace(new RegExp(`\\s+-\\s+${source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '');
    const t = Date.parse(strip(tag(e, 'pubDate')));
    if (!source || BAD_SOURCE.test(source) || Number.isNaN(t) || title.split(' ').length < 5) continue;
    if (add(n, { id: `fresh--news--${slug(source)}--${slug(title)}`, title, creator: source, source, date: iso(t), year: new Date(t).getUTCFullYear(), url: strip(tag(e, 'link')),
      format: 'article', minutes: 6, blurb: `From ${source} this week.` })) c.news++;
  }

  report.push(`${n.id.padEnd(18)} podcasts ${c.pod}  videos ${c.vid}  substack ${c.sub}  news ${c.news}`);
  console.log(report.at(-1));
  await sleep(2500); // Apple's search allows about 20 a minute
}
// YouTube search only gives a cut-off snippet: the full description, from each video's page
const vids = [...out.values()].filter((i) => i.id.startsWith('fresh--yt--'));
let full = 0;
await pool(vids, 4, async (i) => {
  const h = await get(i.url, 'text', 1);
  const m = h.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
  if (!m) return;
  try { const d = blurbOf(JSON.parse(`"${m[1]}"`).replace(/\n+/g, ' ')); if (d.length > 40) { i.blurb = d; full++; } } catch {}
  await sleep(150);
});
console.log('full YouTube descriptions:', full, 'of', vids.length);
const kept = JSON.parse(fs.readFileSync(LIB, 'utf8')).filter((i) => !i.id.startsWith('fresh--'));
fs.writeFileSync(LIB, '[\n' + [...kept, ...out.values()].map((i) => '  ' + JSON.stringify(i)).join(',\n') + '\n]\n');
console.log('fresh pieces:', out.size);
