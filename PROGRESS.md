# HaalChaal progress

| Milestone | State |
|---|---|
| M1 Scaffold, schema, seed data | Done |
| M2 Sarvam package | Done |
| M3 Backend API | Next |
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
- **Live client is tested on the wire, not against Sarvam.** The real SDK runs with a fake `fetch`, so paths, headers, bodies and parsing are checked. No API key was available during the build, so no request has reached Sarvam's servers yet.
- **Prism uses all three question types** in one request: `noul` for the two yes/no questions, `score` for distress and confusion (ordered levels), `choice` for alert urgency.
- **A missing Prism answer is an error**, never read as zero risk.
- **Demo Mode never passes itself off as real.** Results are flagged `simulated`, latency is not faked, unknown text is reported as untranslated, and it refuses to "scan" a user's own prescription because made-up medicines would be unsafe.
- **Voices** are typed against the SDK's speaker list. Bulbul v4 Flash has no Malayalam or Odia personas, so those use the Hindi companion voices with the right language code, as Sarvam's docs advise.
- **The 1972 story is set in a drought year**, because Maharashtra had a severe one. The story is about the evening it finally rained.
- **A fourth scenario in Tamil** was added for the second parent, to show memory and mood triage.

## Checks

- M1: 6 tests pass (Indian-day maths, 14 seeded days, no future-dated calls, no reseeding). Typecheck, lint and build pass.
- M2: 59 tests pass. Typecheck and lint pass.
