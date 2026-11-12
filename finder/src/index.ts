/**
 * Whim finder: POST a whim or path topic, get back real long-form pieces from the web.
 *
 * Claude searches the web (server-side web_search tool), then hands its picks back
 * through a strict `share_pieces` tool so the shape is always valid. Every link is
 * then checked here before it reaches the app, so Whim never shows a made-up URL.
 */
import Anthropic from '@anthropic-ai/sdk';

interface Env {
  ANTHROPIC_API_KEY: string;
  ALLOWED_ORIGINS: string;
}

const FORMATS = ['article', 'longread', 'podcast', 'video', 'documentary', 'book'] as const;
type Format = (typeof FORMATS)[number];

interface FindRequest {
  kind: 'whim' | 'path';
  query: string;
  interests?: string[];
  formats?: Format[];
  /** titles already in the user's library, saved or finished, so nothing repeats */
  avoid?: string[];
}

interface Piece {
  title: string;
  creator: string;
  source: string;
  url: string;
  format: Format;
  minutes: number;
  year: number | null;
  blurb: string;
  why: string;
  thumb?: string;
}

const MODEL = 'claude-opus-5-5';

const SYSTEM = `You find things for Whim, a calm, finite app that replaces doomscrolling with long-form content: essays, longreads, podcast episodes, thoughtful videos, documentaries and books.

Someone has a passing curiosity (a question or a topic). Use web search to find specific, real pieces that genuinely speak to it, then call share_pieces once with your picks.

What a good pick looks like:
- One specific piece, not a homepage, search page, listicle or channel. A single episode page, a single video, a single article, or a book's page (publisher, Open Library, Bookshop or Wikipedia).
- Worth someone's quiet attention: made by a thoughtful writer, host, filmmaker or scholar. Prefer depth and craft over news, hot takes, SEO content and anything paywalled when a free equivalent is as good.
- The url must be one you saw in your search results, copied exactly. Never guess or construct a URL.
- minutes is an honest estimate of one sitting (an article's reading time, an episode or video's runtime) or the whole book (about 1.5 minutes per page).
- blurb: one or two plain, warm sentences on what the piece is, no hype. why: one short line, written to the person, on how it answers their curiosity.
- Mix formats when the person allows several. Respect the formats they allow.`;

const SHARE_TOOL = {
  name: 'share_pieces',
  description: 'Hand your final picks back to Whim. Call this exactly once, after searching.',
  strict: true,
  input_schema: {
    type: 'object' as const,
    properties: {
      pieces: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            creator: { type: 'string', description: 'Author, host, director or channel' },
            source: { type: 'string', description: 'Publication, show, channel or publisher' },
            url: { type: 'string' },
            format: { type: 'string', enum: [...FORMATS] },
            minutes: { type: 'integer' },
            year: { type: ['integer', 'null'] },
            blurb: { type: 'string' },
            why: { type: 'string' },
          },
          required: ['title', 'creator', 'source', 'url', 'format', 'minutes', 'year', 'blurb', 'why'],
          additionalProperties: false,
        },
      },
    },
    required: ['pieces'],
    additionalProperties: false,
  },
};

function cors(origin: string | null, env: Env): Record<string, string> {
  const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());
  const ok = origin && allowed.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? origin : allowed[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

const json = (body: unknown, status: number, headers: Record<string, string>) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });

function clean(s: unknown, max: number): string {
  return typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

function parseRequest(body: unknown): FindRequest | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const kind = b.kind === 'path' ? 'path' : b.kind === 'whim' ? 'whim' : null;
  const query = clean(b.query, 240);
  if (!kind || !query) return null;
  const list = (v: unknown, n: number, len: number) =>
    Array.isArray(v) ? v.map((x) => clean(x, len)).filter(Boolean).slice(0, n) : [];
  const formats = list(b.formats, 6, 20).filter((f): f is Format => (FORMATS as readonly string[]).includes(f));
  return { kind, query, interests: list(b.interests, 12, 60), formats, avoid: list(b.avoid, 80, 120) };
}

function userPrompt(r: FindRequest): string {
  const count = r.kind === 'path' ? 5 : 3;
  const formats = r.formats?.length ? r.formats.join(', ') : FORMATS.join(', ');
  const lines = [
    r.kind === 'path'
      ? `Build a path of exactly ${count} pieces about: "${r.query}". Order them as a suggested route from a gentle way in to the deep end (the first short and welcoming, the last the deepest, often a book). Use at least three different formats if allowed.`
      : `Find ${count} pieces that answer or explore this whim: "${r.query}". Lead with the piece that answers it most directly.`,
    `Formats this person reads, watches or listens to: ${formats}.`,
  ];
  if (r.interests?.length) lines.push(`Their broader interests, for flavor only: ${r.interests.join(', ')}.`);
  if (r.avoid?.length) lines.push(`They already have these, so skip them: ${r.avoid.join('; ')}.`);
  lines.push('Search first, then call share_pieces once.');
  return lines.join('\n');
}

/** Every URL that appeared in a web search result, so picks can be checked against what Claude actually saw. */
function seenUrls(content: Anthropic.Beta.BetaContentBlock[]): Set<string> {
  const seen = new Set<string>();
  for (const block of content) {
    if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
      for (const r of block.content) if (r.type === 'web_search_result') seen.add(normUrl(r.url));
    }
  }
  return seen;
}

function normUrl(u: string): string {
  try {
    const url = new URL(u);
    url.hash = '';
    return `${url.host.replace(/^www\./, '')}${url.pathname.replace(/\/$/, '')}${url.search}`;
  } catch {
    return u;
  }
}

async function askClaude(client: Anthropic, r: FindRequest): Promise<{ pieces: Piece[]; seen: Set<string> }> {
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: userPrompt(r) }];
  const seen = new Set<string>();
  let nudged = false;

  for (let turn = 0; turn < 5; turn++) {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium' },
      system: SYSTEM,
      tools: [{ type: 'web_search_20260209', name: 'web_search', max_uses: r.kind === 'path' ? 8 : 5 }, SHARE_TOOL],
      messages,
    });
    seenUrls(response.content).forEach((u) => seen.add(u));

    if (response.stop_reason === 'refusal') throw new Error('refused');

    const share = response.content.find(
      (b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use' && b.name === 'share_pieces',
    );
    if (share) {
      const input = share.input as { pieces?: Piece[] };
      return { pieces: Array.isArray(input.pieces) ? input.pieces : [], seen };
    }

    messages.push({ role: 'assistant', content: response.content });
    // a long search can pause mid-turn: send it straight back and the server carries on
    if (response.stop_reason === 'pause_turn') continue;
    if (nudged) break;
    nudged = true;
    messages.push({ role: 'user', content: 'Please call share_pieces now with the best pieces you found.' });
  }
  return { pieces: [], seen };
}

const YT = /(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{11})/;

/** Open the page: drop dead links, and pick up its preview image for the card. */
async function checkLink(p: Piece, seen: Set<string>): Promise<Piece | null> {
  let url: URL;
  try {
    url = new URL(p.url);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const wasSeen = seen.has(normUrl(p.url));

  const yt = p.url.match(YT);
  try {
    const res = await fetch(p.url, {
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; WhimFinder/0.1)', Accept: 'text/html' },
      signal: AbortSignal.timeout(7000),
    });
    // Many good sites turn bots away (403/429). Trust those only if Claude saw the link in search.
    if (res.status === 404 || res.status === 410) return null;
    if (!res.ok && !wasSeen) return null;
    let thumb = yt ? `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg` : undefined;
    if (!thumb && res.ok && (res.headers.get('content-type') ?? '').includes('html')) {
      thumb = await previewImage(res, res.url || p.url);
    } else {
      res.body?.cancel();
    }
    return { ...p, thumb };
  } catch {
    return wasSeen ? { ...p, thumb: yt ? `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg` : undefined } : null;
  }
}

/** Read only the <head> (first ~96 KB) for og:image / twitter:image. */
async function previewImage(res: Response, base: string): Promise<string | undefined> {
  const reader = res.body?.getReader();
  if (!reader) return undefined;
  const decoder = new TextDecoder();
  let html = '';
  while (html.length < 96_000) {
    const { done, value } = await reader.read();
    if (done) break;
    html += decoder.decode(value, { stream: true });
    if (html.includes('</head>')) break;
  }
  reader.cancel().catch(() => {});
  const m =
    html.match(/<meta[^>]+(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image)["'][^>]*content=["']([^"']+)["']/i) ??
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image|twitter:image)["']/i);
  if (!m) return undefined;
  try {
    const u = new URL(m[1].replace(/&amp;/g, '&'), base);
    return u.protocol === 'https:' ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

function tidy(p: Piece): Piece {
  return {
    title: clean(p.title, 200),
    creator: clean(p.creator, 120),
    source: clean(p.source, 120),
    url: clean(p.url, 600),
    format: (FORMATS as readonly string[]).includes(p.format) ? p.format : 'article',
    minutes: Math.min(3000, Math.max(1, Math.round(Number(p.minutes) || 10))),
    year: typeof p.year === 'number' && p.year > 0 && p.year < 3000 ? p.year : null,
    blurb: clean(p.blurb, 400),
    why: clean(p.why, 200),
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const headers = cors(request.headers.get('Origin'), env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return json({ error: 'POST a { kind, query } body' }, 405, headers);

    const origin = request.headers.get('Origin');
    if (origin && !env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).includes(origin)) {
      return json({ error: 'origin not allowed' }, 403, headers);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return json({ error: 'bad json' }, 400, headers);
    }
    const r = parseRequest(body);
    if (!r) return json({ error: 'need kind ("whim" or "path") and query' }, 400, headers);

    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
    try {
      const { pieces, seen } = await askClaude(client, r);
      const avoid = new Set((r.avoid ?? []).map((t) => t.toLowerCase()));
      const candidates = pieces
        .map(tidy)
        .filter((p) => p.title && p.url && !avoid.has(p.title.toLowerCase()))
        .filter((p) => !r.formats?.length || r.formats.includes(p.format));
      const checked = (await Promise.all(candidates.map((p) => checkLink(p, seen)))).filter(
        (p): p is Piece => p !== null,
      );
      return json({ items: checked }, 200, headers);
    } catch (err) {
      if (err instanceof Anthropic.RateLimitError) return json({ error: 'busy, try later' }, 429, headers);
      if (err instanceof Anthropic.AuthenticationError) return json({ error: 'finder key is not set up' }, 500, headers);
      if (err instanceof Anthropic.APIError) return json({ error: `claude error ${err.status}` }, 502, headers);
      return json({ error: err instanceof Error ? err.message : 'failed' }, 502, headers);
    }
  },
};
