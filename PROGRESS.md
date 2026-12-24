# HaalChaal progress

| Milestone | State |
|---|---|
| M1 Scaffold, schema, seed data | Done |
| M2 Sarvam package | Done |
| M3 Backend API | Done |
| M4 Dashboard and navigation | Done |
| M5 Live call studio | Done |
| M6 Scanner, memories, trends, alerts | Done |
| M7 End-to-end verification | Done |
| M8 README and demo script | Done |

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
- **Turn order is hear, judge, reply, speak.** Prism runs before the conversation model so its decision can steer the reply, and so an alert is saved before anything else can fail.
- **Alert thresholds are uneven on purpose.** A critical alert needs only 50%, and 30 to 50% still asks for a check. A false alarm costs a phone call; a missed emergency costs far more.
- **If the conversation model fails mid-call**, a prepared line in the parent's language is used and the screen says so.
- **Quotes are checked.** A highlight from the 105B summary is dropped if the parent never said it.
- **"30 days" on a prescription does not end an important or ongoing medicine.** Otherwise the app would silently stop tracking it.
- **"I missed it" only counts for doses already due**, using the hour in India.
- **Live scenarios are a real round trip.** Bulbul speaks the parent's line and Saaras transcribes that audio, so one click exercises the full pipeline.
- **No login, so the server listens on localhost only** and rejects writes from other origins.
- **Sample prescriptions are real PNG images** marked as samples, so Sarvam Vision reads them for real in Live Mode.
- **The kolam is the visual signature.** It is computed, not drawn: the path of a 45° ray in a box, which gives the single unbroken line of a sikku kolam.
- **Fonts are Anek and Tiro**, both Indian type families that cover Latin and Indian scripts, bundled so nothing loads from a CDN.
- **Chart colours were run through a contrast and colour-blindness validator**, not chosen by eye.
- **Seeded "today" always has a finished call**, even before the 2 pm call time, so a fresh install never opens on an empty dashboard. Before lunchtime in India the seeded lunch is therefore early.
- **Calls are started by hand.** The call time is saved but there is no scheduler or phone line, and Settings says so.
- **Recording stops after 2.2 seconds of silence**, longer than usual because older speakers pause mid-sentence, and always before Saaras's 30 second limit.
- **In Demo Mode the browser's own speech recognition listens**, and the screen warns that it may send audio to the browser maker's service.
- **Leaving a call by navigating away still writes it up**, so an alert is never left without its summary.
- **Nothing scanned reaches the schedule until the family confirms it.** Names read with under 90% confidence are marked "check closely", and "important" is suggested from the purpose but stays editable.
- **Three single-measure charts instead of one combined chart**, because percentages and 1 to 5 scores do not share an axis. A table view shows the same data.
- **The browser suite is a plain script** (`npm run e2e`) using the installed Chrome, so there is no browser download.

## Checks

- M1: 6 tests pass (Indian-day maths, 14 seeded days, no future-dated calls, no reseeding). Typecheck, lint and build pass.
- M2: 59 tests pass. Typecheck and lint pass.
- M3: 96 tests pass, including model failures mid-call. Server smoke-tested over HTTP on 8788.
- M4: typecheck, lint and build pass. In Chrome: Today and Settings at 1360 and 390 px, no console errors, no sideways scroll. Language change persists, parent switch and reset work.
- M5: driven in Chrome. The dizziness scenario plays itself in 55 seconds and raises the alert on the third line. Typed turns, a fake microphone, ending, and leaving mid-call all work.
- M6: driven in Chrome. Scan, confirm, schedule and dashboard update; own-file refusal in Demo Mode; add and remove medicine; story playback; alert review; charts and table.
- M7: 97 unit and API tests pass, including one that runs the real server and SDK with only the network replaced. 8 browser flows pass, covering accessibility (axe, WCAG 2.2 AA), sideways scroll at 1360 and 360 px, console errors and a lost server.
- M7 found and fixed a real bug: in `npm run dev`, Vite's proxy rewrote the Host header and the API rejected every write from the app itself. The browser suite now covers it.
- M7: with an invalid key, Sarvam's real servers were reached and the app explained the rejection. **A successful live call has not been tested**, because no key was available.
- M8: a fresh clone was installed and run by following the README. 97 tests and all 8 browser flows pass there too.

## Still to do by hand

- Add a key and run `npm run check:live`. It calls every model and tests a voice in all 11 languages.
- Have a native speaker read the prepared lines in `packages/sarvam/src/replies.ts` and `scenarios.ts`. They were written by an AI and have not been reviewed.

ALL_MILESTONES_COMPLETE
