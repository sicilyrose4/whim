// Recent articles for every interest, from the free RSS feeds of well-known publications. Each feed has the
// broad topics it covers; a piece also gets the narrower interests its title and summary talk about.
// Replaces the last run's articles. Run: node scripts/fresh-articles.mjs
import fs from 'node:fs';

const LIB = 'src/data/library.json';
const PER_FEED = 10;
const UA = { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15' };
const FEEDS = [
  ['Aeon', 'https://aeon.co/feed.rss', ['philosophy', 'mind', 'society']],
  ['Psyche', 'https://psyche.co/feed', ['mind']],
  ['Quanta Magazine', 'https://www.quantamagazine.org/feed/', ['space', 'nature']],
  ['NASA', 'https://www.nasa.gov/feed/', ['space']],
  ['Smithsonian', 'https://www.smithsonianmag.com/rss/latest_articles/', ['history', 'art', 'nature']],
  ['JSTOR Daily', 'https://daily.jstor.org/feed/', ['history', 'society']],
  ['Archaeology', 'https://www.archaeology.org/rss', ['history']],
  ['The Conversation', 'https://theconversation.com/us/articles.atom', ['society', 'health']],
  ['Knowable Magazine', 'https://knowablemagazine.org/rss', ['nature', 'health']],
  ['Science News', 'https://www.sciencenews.org/feed', ['nature', 'space', 'health']],
  ['NPR Health', 'https://feeds.npr.org/1128/rss.xml', ['health']],
  ['NPR Science', 'https://feeds.npr.org/1007/rss.xml', ['nature', 'space']],
  ['NPR Books', 'https://feeds.npr.org/1032/rss.xml', ['writing']],
  ['NPR Music', 'https://feeds.npr.org/1039/rss.xml', ['music']],
  ['NPR Business', 'https://feeds.npr.org/1006/rss.xml', ['economics']],
  ['Mongabay', 'https://news.mongabay.com/feed/', ['nature']],
  ['Grist', 'https://grist.org/feed/', ['nature']],
  ['Inside Climate News', 'https://insideclimatenews.org/feed/', ['nature']],
  ['Lit Hub', 'https://lithub.com/feed/', ['writing']],
  ['Poetry Foundation', 'https://www.poetryfoundation.org/rss/harriet.rss', ['writing']],
  ['Dezeen', 'https://www.dezeen.com/feed/', ['design']],
  ['Colossal', 'https://www.thisiscolossal.com/feed/', ['art', 'craft']],
  ['PetaPixel', 'https://petapixel.com/feed/', ['art']],
  ['Make:', 'https://makezine.com/feed/', ['craft']],
  ['Eater', 'https://www.eater.com/rss/index.xml', ['food']],
  ['The Verge', 'https://www.theverge.com/rss/index.xml', ['technology']],
  ['Ars Technica', 'https://feeds.arstechnica.com/arstechnica/index', ['technology']],
  ['Polygon', 'https://www.polygon.com/rss/index.xml', ['technology', 'film']],
  ['IndieWire', 'https://www.indiewire.com/feed/', ['film']],
  ['RogerEbert.com', 'https://www.rogerebert.com/feed', ['film']],
  ['Vogue', 'https://www.vogue.com/feed/rss', ['design']],
  ['Outside', 'https://www.outsideonline.com/feed/', ['travel', 'health']],
  ['Atlas Obscura', 'https://www.atlasobscura.com/feeds/latest', ['travel', 'history']],
  ['Condé Nast Traveler', 'https://www.cntraveler.com/feed/rss', ['travel']],
  ['Next City', 'https://nextcity.org/feeds/daily', ['cities']],
  ['Gardenista', 'https://www.gardenista.com/feed/', ['nature', 'design']],
  ['Kiplinger', 'https://www.kiplinger.com/feeds/all', ['economics']],
  ['Harvard Business Review', 'http://feeds.hbr.org/harvardbusiness', ['economics']],
  ['Cal Newport', 'https://calnewport.com/feed/', ['mind', 'technology']],
  ['Religion News Service', 'https://religionnews.com/feed/', ['philosophy', 'society']],
  ['Tricycle', 'https://tricycle.org/feed/', ['philosophy']],
  ['The Ringer', 'https://www.theringer.com/rss/index.xml', ['sports', 'film']],
  ['NPR Sports', 'https://feeds.npr.org/1055/rss.xml', ['sports']],
  ['NPR Politics', 'https://feeds.npr.org/1014/rss.xml', ['society']],
  // long-form
  ['Longreads', 'https://longreads.com/feed/', ['society', 'writing']],
  ['Noema', 'https://www.noemamag.com/feed/', ['philosophy', 'technology', 'society']],
  ['Nautilus', 'https://nautil.us/feed/', ['space', 'nature', 'mind']],
  ['Hakai Magazine', 'https://hakaimagazine.com/feed/', ['nature']],
  ['Undark', 'https://undark.org/feed/', ['health', 'nature', 'technology']],
  ['The Public Domain Review', 'https://publicdomainreview.org/rss.xml', ['history', 'art']],
  ['Works in Progress', 'https://worksinprogress.co/feed/', ['economics', 'technology']],
  ['ProPublica', 'https://www.propublica.org/feeds/propublica/main', ['society']],
  ['The Marginalian', 'https://www.themarginalian.org/feed/', ['philosophy', 'writing', 'art']],
  ['Asterisk', 'https://asteriskmag.com/feed', ['technology', 'economics']],
  ['Places Journal', 'https://placesjournal.org/feed/', ['cities', 'design']],
  ['The Believer', 'https://www.thebeliever.net/feed/', ['writing', 'art']],
];

const lib = JSON.parse(fs.readFileSync(LIB, 'utf8'));
const src = fs.readFileSync('src/data/interests.ts', 'utf8');
const SUBS = [...src.matchAll(/\{ id: '([\w-]+)', label: '([^']+)', group: '\w+', parent: '([\w-]+)', aliases: \[([^\]]*)\]/g)].map((m) => ({
  id: m[1], label: m[2], parent: m[3], words: [m[2], ...[...m[4].matchAll(/'([^']+)'/g)].map((a) => a[1])].map((w) => w.toLowerCase()),
}));
const SKIP = /\b(deal|deals|sale|% off|best .* to buy|gift guide|coupon|promo code|sponsored|newsletter|podcast:|live updates|kids?|children's)\b/i;
const decode = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&rsquo;|&lsquo;/g, '’').replace(/&rdquo;|&ldquo;/g, '"').replace(/&mdash;/g, '—').replace(/&hellip;/g, '…');
const strip = (s) => decode(decode(s ?? '').replace(/<[^>]+>/g, ' ')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (x, n) => { const m = x.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`, 'i')); return m ? m[1] : ''; };
const attr = (x, n, a) => { const m = x.match(new RegExp(`<${n}[^>]*\\s${a}="([^"]+)"`, 'i')); return m ? decode(m[1]) : ''; };
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const PROMO = /(appeared first on|read more|continue reading|subscribe|sign up|the post .* first appeared)/i;
const blurbOf = (t) => { const parts = strip(t).split(/(?<=[.!?])\s+/).filter((p) => p.length > 20 && !PROMO.test(p)); let b = ''; for (const p of parts) { if ((b + ' ' + p).length > 220) break; b = (b + ' ' + p).trim(); } return b || (parts[0] ?? '').slice(0, 200); };

const out = [];
const counts = {};
for (const [name, url, topics] of FEEDS) {
  let xml = '';
  try { const r = await fetch(url, { headers: UA, redirect: 'follow', signal: AbortSignal.timeout(20000) }); if (r.ok) xml = await r.text(); } catch {}
  const entries = xml.match(/<(item|entry)[\s>][\s\S]*?<\/(item|entry)>/gi) ?? [];
  let n = 0;
  for (const e of entries) {
    if (n >= PER_FEED) break;
    const title = strip(tag(e, 'title'));
    const link = attr(e, 'link', 'href') || strip(tag(e, 'link')) || strip(tag(e, 'guid'));
    const dateS = strip(tag(e, 'pubDate')) || strip(tag(e, 'published')) || strip(tag(e, 'updated')) || strip(tag(e, 'dc:date'));
    const t = Date.parse(dateS);
    if (!title || !/^https?:/.test(link) || Number.isNaN(t) || SKIP.test(title)) continue;
    const body = tag(e, 'content:encoded') || tag(e, 'content');
    const summary = tag(e, 'description') || tag(e, 'summary') || body;
    const blurb = blurbOf(summary);
    if (blurb.length < 40) continue;
    const words = strip(body).split(' ').length;
    const minutes = Math.max(4, Math.min(40, Math.round((words > 300 ? words : 1400) / 230)));
    const text = `${title} ${blurb}`.toLowerCase();
    const subs = SUBS.filter((s) => s.words.some((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(text)));
    const thumb = attr(e, 'media:content', 'url') || attr(e, 'media:thumbnail', 'url') || (/image/.test(attr(e, 'enclosure', 'type')) ? attr(e, 'enclosure', 'url') : '') || ((body || summary).match(/<img[^>]+src="([^"]+)"/i)?.[1] ?? '') || (decode(body || summary).match(/<img[^>]+src="([^"]+)"/i)?.[1] ?? '');
    out.push({
      id: `news--${slug(name)}--${slug(title)}`, title, creator: strip(tag(tag(e, 'author'), 'name')) || strip(tag(e, 'dc:creator')) || name, source: name,
      date: new Date(t).toISOString().slice(0, 10), year: new Date(t).getUTCFullYear(), url: link,
      format: minutes >= 15 ? 'longread' : 'article', minutes,
      topics: [...new Set([...topics, ...subs.map((s) => s.parent)])], keywords: subs.map((s) => s.label.toLowerCase()).slice(0, 6), blurb,
      ...(thumb && /^https?:/.test(thumb) ? { thumb } : {}),
    });
    n++;
  }
  console.log(name.padEnd(26), n, entries.length ? '' : 'no feed');
}
for (const i of out) for (const k of i.keywords) counts[k] = (counts[k] ?? 0) + 1;
const seen = new Set();
const fresh = out.filter((i) => !seen.has(i.id) && seen.add(i.id));
const kept = JSON.parse(fs.readFileSync(LIB, 'utf8')).filter((i) => !i.id.startsWith('news--'));
// one piece per line, like the rest of the library
fs.writeFileSync(LIB, '[\n' + [...kept, ...fresh].map((i) => '  ' + JSON.stringify(i)).join(',\n') + '\n]\n');
console.log('articles:', fresh.length, 'with images:', fresh.filter((i) => i.thumb).length);
console.log('narrow interests covered:', JSON.stringify(counts));
