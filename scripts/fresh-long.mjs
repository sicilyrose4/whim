// Free long-form (and talks): full-length documentaries and talk channels on YouTube (each channel's feed,
// with each video's real length), and free classic books from Standard Ebooks (most popular per subject,
// with their real word counts). Replaces the last run's pieces (ids starting long--).
// Run: node --max-http-header-size=65536 scripts/fresh-long.mjs
import fs from 'node:fs';

const LIB = 'src/data/library.json';
const UA = { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15', 'accept-language': 'en-US,en;q=0.9' };
// [channel handle, format, topics, minimum minutes]
const CHANNELS = [
  ['@DWDocumentary', 'documentary', ['society', 'nature', 'history'], 20],
  ['@frontline', 'documentary', ['society'], 20],
  ['@NOVAPBS', 'documentary', ['space', 'nature', 'technology'], 15],
  ['@FreeDocumentary', 'documentary', ['history', 'nature', 'travel'], 25],
  ['@FreeDocumentaryNature', 'documentary', ['nature'], 25],
  ['@FreeDocumentaryHistory', 'documentary', ['history'], 25],
  ['@TimelineChannel', 'documentary', ['history'], 25],
  ['@RealStories', 'documentary', ['society'], 25],
  ['@journeymanpictures', 'documentary', ['society', 'travel'], 15],
  ['@NatGeo', 'documentary', ['nature', 'travel'], 20],
  ['@PBSTerra', 'video', ['nature', 'space'], 6],
  ['@TED', 'video', ['mind', 'technology', 'society'], 6],
  ['@bigthink', 'video', ['philosophy', 'mind'], 4],
  ['@Vox', 'video', ['society', 'economics'], 5],
  ['@veritasium', 'video', ['space', 'technology'], 8],
  ['@kurzgesagt', 'video', ['space', 'nature'], 6],
  ['@pbsspacetime', 'video', ['space'], 8],
  ['@NewYorker', 'video', ['film', 'art', 'society'], 6],
  ['@thegreatcoursesplus', 'video', ['history', 'philosophy'], 15],
  ['@Wendoverproductions', 'video', ['economics', 'travel', 'cities'], 10],
  ['@CityBeautiful', 'video', ['cities', 'design'], 8],
  ['@NotJustBikes', 'video', ['cities'], 8],
  ['@Smarthistory-art-history', 'video', ['art', 'history'], 4],
  ['@NPRMusic', 'video', ['music'], 10],
  ['@Eater', 'video', ['food'], 6],
  ['@Bonappetit', 'video', ['food'], 8],
];
// Standard Ebooks subject → topics (and the narrower interest it most fits)
const SUBJECTS = [
  ['philosophy', ['philosophy'], ''], ['poetry', ['writing'], 'poetry'], ['fiction', ['writing'], 'fiction'], ['mystery', ['writing'], 'fiction'],
  ['science-fiction', ['writing', 'technology'], 'fiction'], ['adventure', ['writing', 'travel'], 'fiction'], ['travel', ['travel'], ''],
  ['memoir', ['history', 'writing'], ''], ['autobiography', ['history'], ''], ['nonfiction', ['society', 'history'], ''], ['spirituality', ['philosophy'], 'religion'],
  ['drama', ['writing'], ''], ['satire', ['writing', 'society'], 'fiction'], ['shorts', ['writing'], 'fiction'], ['horror', ['writing'], 'fiction'],
];
const CLICKBAIT = /\(#\d|#\d|!!|\?\?|\bshocking\b|you won'?t believe|\binsane\b|\bcrazy\b|\bdestroyed\b|\bexposed\b|gone wrong|\btop \d+\b|^\d+ |\b\d+ (things|facts|reasons|ways|animals|signs|secrets|mistakes)\b|\bvs\.?\b|\bprank|\bchallenge\b|\bmust see\b|[\u{1F300}-\u{1FAFF}☀-➿]|\b[A-Z]{5,}\b/iu; // not Whim's tone
const PER_CHANNEL = 8, PER_SUBJECT = 10;
const SKIP = /\b(trailer|#shorts|shorts|teaser|live ?stream|livestream|stream|premiere|q&a|ama|merch|sponsor|clip|preview|kids?|children'?s)\b/i;

const lib = JSON.parse(fs.readFileSync(LIB, 'utf8'));
const src = fs.readFileSync('src/data/interests.ts', 'utf8');
const SUBS = [...src.matchAll(/\{ id: '([\w-]+)', label: '([^']+)', group: '\w+', parent: '([\w-]+)', aliases: \[([^\]]*)\]/g)].map((m) => ({
  id: m[1], label: m[2], parent: m[3], words: [m[2], ...[...m[4].matchAll(/'([^']+)'/g)].map((a) => a[1])].map((w) => w.toLowerCase()),
}));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url) {
  for (let t = 0; t < 3; t++) {
    try { const r = await fetch(url, { headers: UA, redirect: 'follow', signal: AbortSignal.timeout(20000) }); if (r.ok) return await r.text(); if (r.status === 404) return ''; } catch {}
    await sleep(2000 * (t + 1));
  }
  return '';
}
async function pool(list, n, fn) { const out = []; let k = 0; await Promise.all(Array.from({ length: n }, async () => { while (k < list.length) { const i = k++; out[i] = await fn(list[i]); } })); return out; }
const decode = (s) => String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&rsquo;|&lsquo;/g, '’').replace(/&rdquo;|&ldquo;/g, '"').replace(/&mdash;/g, '—').replace(/&hellip;/g, '…');
const strip = (s) => decode(decode(s).replace(/<[^>]+>/g, ' ')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (x, n) => { const m = x.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`, 'i')); return m ? m[1] : ''; };
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const PROMO = /(subscribe|patreon|sponsor|merch|follow (us|me)|http|www\.|\.com\b|instagram|tiktok|twitter|facebook|support (us|the)|join (us|this channel)|#)/i;
const blurbOf = (t) => { const parts = strip(t).split(/(?<=[.!?])\s+/).filter((p) => p.length > 20 && !PROMO.test(p)); let b = ''; for (const p of parts) { if ((b + ' ' + p).length > 220) break; b = (b + ' ' + p).trim(); } return b || (parts[0] ?? '').slice(0, 200); };
const subsOf = (text) => SUBS.filter((s) => s.words.some((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text)));

const out = [];
// documentaries and talks
for (const [handle, format, topics, minMin] of CHANNELS) {
  const page = await get(`https://www.youtube.com/${handle}`);
  const id = (page.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/) ?? page.match(/"externalId":"(UC[\w-]{22})"/) ?? [])[1];
  const name = strip((page.match(/<meta property="og:title" content="([^"]+)"/) ?? [])[1] ?? handle.slice(1));
  if (!id) { console.log(handle.padEnd(26), 'no channel'); continue; }
  const xml = await get(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`);
  const entries = (xml.match(/<entry>[\s\S]*?<\/entry>/g) ?? []).map((e) => ({ vid: tag(e, 'yt:videoId'), title: strip(tag(e, 'title')), desc: tag(e, 'media:description'), date: tag(e, 'published').slice(0, 10) }))
    .filter((e) => e.vid && !SKIP.test(e.title) && !CLICKBAIT.test(e.title));
  const lens = await pool(entries, 4, async (e) => { const h = await get(`https://www.youtube.com/watch?v=${e.vid}`); const m = h.match(/"lengthSeconds":"(\d+)"/); return m ? +m[1] / 60 : 0; });
  let k = 0;
  entries.forEach((e, i) => {
    const m = Math.round(lens[i]);
    if (k >= PER_CHANNEL || m < minMin || m > 240) return;
    const subs = subsOf(`${e.title} ${e.desc.slice(0, 500)}`);
    out.push({ id: `long--yt--${e.vid}`, title: e.title, creator: name, source: 'YouTube', date: e.date, year: +e.date.slice(0, 4), url: `https://www.youtube.com/watch?v=${e.vid}`,
      format: m >= 40 && format === 'video' ? 'documentary' : format, minutes: m, topics: [...new Set([...topics, ...subs.map((s) => s.parent)])], keywords: subs.map((s) => s.label.toLowerCase()).slice(0, 6),
      blurb: blurbOf(e.desc) || `${name}.`, thumb: `https://i.ytimg.com/vi/${e.vid}/hqdefault.jpg` });
    k++;
  });
  console.log(handle.padEnd(26), k);
}
// free classic books
const seenBooks = new Set();
for (const [subject, topics, sub] of SUBJECTS) {
  const list = await get(`https://standardebooks.org/subjects/${subject}?sort=popularity`);
  const paths = [...new Set([...list.matchAll(/href="(\/ebooks\/[a-z0-9-]+\/[a-z0-9-]+(?:\/[a-z0-9-]+)?)"/g)].map((m) => m[1]))].filter((p) => !seenBooks.has(p)).slice(0, PER_SUBJECT + 4);
  const books = await pool(paths, 4, async (p) => {
    const h = await get(`https://standardebooks.org${p}`);
    if (!h || /childrens|juvenile/i.test(h.match(/<ul class="tags">[\s\S]*?<\/ul>/)?.[0] ?? '')) return null;
    const title = strip((h.match(/<h1 property="schema:name">([^<]+)/) ?? [])[1]);
    const author = strip((h.match(/schema:author"[\s\S]*?schema:name">([^<]+)/) ?? [])[1]);
    const words = +((h.match(/"schema:wordCount" content="(\d+)"/) ?? [])[1] ?? 0);
    const i = h.indexOf('property="schema:description"');
    const desc = i > 0 ? blurbOf(h.slice(i, i + 3000).replace(/^[^>]*>/, '')) : '';
    const year = +((desc.match(/\b(1[4-9]\d\d)\b/) ?? [])[1] ?? 0);
    if (!title || !words || desc.length < 40) return null;
    return { p, title, author, words, desc, year };
  });
  let k = 0;
  for (const b of books) {
    if (!b || k >= PER_SUBJECT || seenBooks.has(b.p)) continue;
    seenBooks.add(b.p);
    const subs = subsOf(`${b.title} ${b.desc}`);
    const keywords = [...new Set([...(sub ? [SUBS.find((s) => s.id === sub)?.label.toLowerCase()] : []), ...subs.map((s) => s.label.toLowerCase())])].filter(Boolean).slice(0, 6);
    out.push({ id: `long--se--${slug(b.p.split('/')[3])}`, title: b.title, creator: b.author, source: 'Standard Ebooks (free)', ...(b.year ? { year: b.year } : {}),
      url: `https://standardebooks.org${b.p}`, format: 'book', minutes: Math.max(60, Math.round(b.words / 250)), topics: [...new Set([...topics, ...subs.map((s) => s.parent)])], keywords,
      blurb: b.desc, thumb: `https://standardebooks.org${b.p}/downloads/cover.jpg` });
    k++;
  }
  console.log(`books: ${subject}`.padEnd(26), k);
}
const seen = new Set();
const fresh = out.filter((i) => !seen.has(i.id) && seen.add(i.id));
const kept = JSON.parse(fs.readFileSync(LIB, 'utf8')).filter((i) => !i.id.startsWith('long--'));
fs.writeFileSync(LIB, '[\n' + [...kept, ...fresh].map((i) => '  ' + JSON.stringify(i)).join(',\n') + '\n]\n');
console.log('long-form pieces:', fresh.length);
