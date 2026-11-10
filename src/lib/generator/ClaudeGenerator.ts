/**
 * Placeholder for a Claude-backed generator. Not wired up: Whim runs fully on
 * LocalTagGenerator with no API key.
 *
 * How it would plug in later:
 *   1. Add a tiny server route (Claude API keys must never ship to the browser).
 *   2. That route sends the user's interests / whim / path topic plus the
 *      library (or permission to search the web) to Claude and asks for
 *      structured JSON: { items: [{ title, creator, source, url, format, minutes, why }] }.
 *   3. Implement ContentGenerator here by calling that route, validating the
 *      JSON and falling back to LocalTagGenerator on any error.
 *   4. Swap the export in LocalTagGenerator.ts → `export const generator = new ClaudeGenerator()`.
 *
 * Every URL Claude returns should be checked (HEAD request) before display,
 * so the "never invent links" rule from the seed data still holds.
 */
export {};
