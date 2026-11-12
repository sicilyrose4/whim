# Whim

*Follow a passing curiosity.* A calm, finite alternative to doomscrolling: a daily hand of seven long-form things worth your time, five-day paths into a topic, and a place to catch passing questions.

Class project prototype (IXD). Vite + React + TypeScript, plain CSS, all data in `localStorage`. No backend, no login, no API key.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:5190. On a phone on the same Wi‑Fi, use the "Network" address Vite prints.

## Screens

| Screen | What it does |
|---|---|
| Onboarding | Interests (pills + "Other"), formats, theme + accent |
| Today | 7-card hand (Open / Save for later / Not interested), "I have…" time picker, format pills, path steps, whims that came back |
| Shelf | Saved and Finished, format + length filters, "Pick one for me", item drawer with notes |
| Paths | Name a topic → 5 pieces in a suggested order; all open any time, the next unfinished one is highlighted |
| Whims | Quick capture (+), a curated stack comes back once Whim has searched, turn any whim into a path |
| Settings | Quiet tally, edit interests/formats/look, **Next day →** (demo), **Reset demo data** |

## Where things live

- `src/data/library.json`: the seed library (75 real items). Books link to Wikipedia, shows to their official sites; `TODO_URL` marks a link still to verify.
- `src/data/interests.ts`: interest pills, aliases used for matching, formats.
- `src/lib/themes.ts`: the 6 themes and 6 accents (all AA contrast). Change colors here.
- `src/styles/global.css`: type, spacing, buttons, pills, motion.
- `src/lib/generator/`: the "brain". `LocalTagGenerator` scores the library by tags and deals the daily stack. `ClaudeGenerator` sends whims and path topics to the finder for fresh pieces from the web, falling back to the library on any failure. `index.ts` picks one: the web version only when `VITE_WHIM_FINDER_URL` is set.
- `finder/`: the Whim finder, a Cloudflare Worker that asks Claude (with web search) for real pieces and checks every link. Setup steps in `finder/README.md`.
- Found pieces are saved in localStorage under `whim:found` and work everywhere library items do.
- `src/lib/actions.ts`: all state changes (hand, shelf, paths, whims).

## Principles

Finite on purpose: no infinite scroll, no autoplay, no streaks. A hand ends with "That's today's hand." Respects `prefers-reduced-motion`; visible focus everywhere; real buttons and labels.
