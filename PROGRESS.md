# HaalChaal progress

| Milestone | State |
|---|---|
| M1 Scaffold, schema, seed data | Done |
| M2 Sarvam package | Next |
| M3 Backend API | |
| M4 Dashboard and navigation | |
| M5 Live call studio | |
| M6 Scanner, memories, trends, alerts | |
| M7 End-to-end verification | |
| M8 README and demo script | |

## Decisions

- **SDK version.** The brief asks for `sarvamai@^1.1.26`. On 25 Dec npm's latest stable release is 1.1.25 and 1.1.26 exists only as an alpha, so that range does not install. We use 1.1.25, which has every endpoint we need.
- **npm workspaces, no build step for packages.** The server runs TypeScript with `tsx`; only the web app is bundled.
- **`node:sqlite`** instead of `better-sqlite3`, so there is no native module to compile. Needs Node 22.13 or newer.
- **Days follow India's calendar**, because the parent's day is what matters, not the server's or the child's.
- **Default call time is 2 pm in Pune**, which is 8:30 am in London. By then the morning and afternoon medicines are due and the night one is not, hence "3 of 4 taken".
- **All people, doctors and phone numbers are made up.** Phone numbers are deliberately unusable.
- **`BRIEF.md` is git-ignored** because the repo will be public and the brief contains judging strategy.

## Checks

- M1: 6 tests pass (Indian-day maths, 14 seeded days, no future-dated calls, no reseeding). Typecheck, lint and build pass.
