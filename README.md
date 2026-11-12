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
| Whims | Quick capture (+), a curated stack based on the whim, turn any whim into a path |
| Settings | Quiet tally, edit interests/formats/look, **Next day →** (demo), **Reset demo data** |

## Where things live

- `src/data/library.json`: the seed library (75 real items). Books link to Wikipedia, shows to their official sites; `TODO_URL` marks a link still to verify.
- `src/data/interests.ts`: interest pills, aliases used for matching, formats.
- `src/lib/themes.ts`: the 6 themes and 6 accents (all AA contrast). Change colors here.
- `src/styles/global.css`: type, spacing, buttons, pills, motion.
- `src/lib/generator/`: the "brain". `LocalTagGenerator` scores the library by tags and deals the daily stack. `FreeSearchGenerator` finds new pieces for whims and paths with free, keyless public APIs called from the browser (long-form magazine essays via the Hacker News archive search, iTunes podcast episodes, Open Library books, Wikipedia only as a last resort), falling back to the library. No accounts, keys or costs. Found pieces are saved in localStorage under `whim:found`.
- `src/lib/actions.ts`: all state changes (hand, shelf, paths, whims).

## Principles

Finite on purpose: no infinite scroll, no autoplay, no streaks. A hand ends with "That's today's hand." Respects `prefers-reduced-motion`; visible focus everywhere; real buttons and labels.
