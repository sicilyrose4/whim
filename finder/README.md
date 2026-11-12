# Whim finder

A tiny Cloudflare Worker that finds **new** pieces on the web for whims and paths.
Whim sends it a question or topic; Claude (Opus 5.5) searches the web, picks 3 pieces for a
whim or 5 for a path, and the Worker opens every link to drop dead ones and grab a preview
image. The Anthropic API key lives only here, never in the app.

Without the finder, Whim still works: whims and paths fall back to the built-in library.

## Set it up (about 10 minutes, one time)

1. **Get an Anthropic API key.** Sign in at console.anthropic.com → API keys → Create key.
   Add a few dollars of credit, and under Limits set a **monthly spend limit** (for example $5)
   so the finder can never cost more than you expect.
2. **Make a free Cloudflare account** at dash.cloudflare.com.
3. In Terminal:

   ```bash
   cd ~/Documents/whim/finder
   npm install
   npx wrangler login
   npx wrangler secret put ANTHROPIC_API_KEY
   npx wrangler deploy
   ```

   `secret put` asks you to paste the key (it's stored by Cloudflare, not in any file).
   `deploy` prints your finder's address, like `https://whim-finder.<you>.workers.dev`.

4. **Point the app at it.** In `~/Documents/whim`, make two files with that address:

   - `.env.local` (used by `npm run dev`)
   - `.env.production.local` (used by `npm run build` for the live site)

   each containing one line:

   ```
   VITE_WHIM_FINDER_URL=https://whim-finder.<you>.workers.dev
   ```

   Restart `npm run dev`. Both files are git-ignored.

## What it costs

Each whim or path is one Claude request with up to 5 (whim) or 8 (path) web searches:
roughly 3 to 10 cents each. A class demo with a few dozen whims is a couple of dollars at most.

## Notes

- Only the sites in `ALLOWED_ORIGINS` (wrangler.toml) can call it from a browser:
  the GitHub Pages site and localhost:5190. Add yours there if the app moves, then deploy again.
- A path search takes about a minute. Whims search in the background right after you catch
  them, which suits Whim: they only come back the next day anyway.
- If a search fails (offline, finder down), the whim stays "pending" and is tried again the
  next time Whim opens; paths fall back to the library right away.
- Logs: `npx wrangler tail` shows requests live.
- Free Cloudflare Workers allow 10 ms of CPU per request. Waiting on Claude and the link checks
  doesn't count, so this should fit; if you ever see "exceeded CPU" errors in `wrangler tail`,
  the $5/month Workers plan removes the limit.
