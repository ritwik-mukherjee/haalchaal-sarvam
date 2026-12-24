# HaalChaal हालचाल

**A daily check-in call for your parents, in their own language. A calm dashboard for you, wherever you live.**

Built for the Sarvam Year-End Hackathon, in the **Call Family More** track.

![A live call. Amma says she feels dizzy, and the triage panel shows an 84% chance of a medical emergency.](docs/call.png)

## The problem

You ask "sab theek hai?" and the answer is always "haan, sab theek hai". Then you find out weeks later about the missed BP tablets, the skipped lunches, or the question that got asked twice.

HaalChaal makes the call you can't always make. It chats with your parent in Hindi, Marathi, Tamil or eight other languages, listens for what matters, and tells you only when you are needed. It also keeps the stories they tell along the way.

It is there to help you call more, not less. Every alert ends in the same button: **I called Amma**.

## Try it in two minutes

You need Node 22.13 or newer.

```bash
npm install
npm start
```

Open <http://localhost:8788>. With no API key it runs in **Demo Mode**: scripted calls, simulated decisions, and your browser's own voice. The database creates and fills itself.

### Go live with Sarvam

```bash
cp .env.example .env      # paste your key from https://indus.sarvam.ai
npm run check:live        # calls every model once and prints the result
npm start
```

The banner at the top turns green and says **Live**. For development, `npm run dev` serves the web app on port 5178 and the API on 8788.

## How Sarvam is used

| Model | What it does here | Why it matters |
|---|---|---|
| `saaras:v4` | Hears the parent, in `codemix` mode | Keeps "BP" and "tablet" in English and the rest in native script. The parent's medicine names go in as `keyterms`, so they are recognised. |
| `sarvam-prism` | Answers five typed questions on every turn | Gives calibrated probabilities instead of text to parse. Alerts are thresholds on those numbers. |
| `sarvam-105b-conversations` | Holds the conversation | Warm, short replies, steered by what Prism just decided. |
| `bulbul:v4-flash` | Speaks, with a voice for each language | Pace 0.92, a little slower for older ears. |
| `sarvam-105b` | Writes up the finished call | Medicines, meals, mood, recall, a summary and any story, as validated JSON. |
| `sarvam-vision-v1` | Reads prescriptions and medicine strips | Understands `1-0-1` dosing and fills the daily schedule. |
| `mayura:v1` | Translates calls and stories into English | The original and the translation sit side by side. |
| `sarvam-translate:v1` | Covers the other scheduled languages | Lets a story be read in all 22. |

Everything goes through the official `sarvamai` SDK, wrapped in [`packages/sarvam`](packages/sarvam/src/live.ts).

### Prism decides first

Most voice agents ask one large model to be kind *and* spot an emergency. HaalChaal separates the two:

```mermaid
flowchart LR
  A([Parent speaks]) --> B[saaras:v4<br/>hears]
  B --> C[sarvam-prism<br/>judges]
  C -->|over a threshold| D[(Alert saved)]
  C -->|steers the reply| E[sarvam-105b-conversations<br/>answers]
  E --> F[bulbul:v4-flash<br/>speaks]
  E --> G[mayura:v1<br/>translates]
  F --> A
```

- **The alert is saved before the reply is written.** If the conversation model fails at the worst moment, the family still gets the alert, and the parent still hears a prepared safe line.
- **The decision shapes the reply.** At a high emergency probability, the conversation model is told to ask them to sit down, not to change the subject.
- **Thresholds are uneven on purpose.** A critical alert needs only 50%, because a false alarm costs one phone call. See [`policy.ts`](apps/server/src/policy.ts).
- **All three question types are used in one request:** `noul` for yes or no, `score` for ordered levels, `choice` for what to do. See [`prism.ts`](packages/sarvam/src/prism.ts).

When the call ends:

```mermaid
flowchart LR
  H([Call ends]) --> I[sarvam-105b<br/>writes it up]
  I --> J[sarvam-prism<br/>reviews the whole call]
  I --> K[mayura:v1<br/>translates the story]
  J --> L[(SQLite)]
  K --> L
  L --> M[Today, Trends, Alerts, Memories]
```

## What's inside

| | |
|---|---|
| ![Today](docs/today.png) **Today.** How your parent is, in one sentence. | ![Scanner](docs/scan.png) **Prescription scanner.** Nothing is added until you check it. |
| ![Memories](docs/memories.png) **Memories.** Their stories, in their words. | **Also:** 14-day trends, an alert feed, and a profile with 11 languages and their Bulbul voices. |

```
apps/web          React 19, Vite, Tailwind v4, Recharts
apps/server       Hono, SQLite through node:sqlite, the call pipeline and alert policy
packages/sarvam   Typed Sarvam client: live, and a Demo Mode with the same interface
e2e               Browser tests and the live key check
```

## Two-minute demo script

1. **0:00, Today.** "This is Rohan in London, checking on Amma in Pune. One sentence tells him how she is."
2. **0:15, Call.** Play **Amma forgot her BP pill and feels dizzy**. "Watch the panel on the right. That's Sarvam Prism, answering five questions after every line."
3. **0:35.** She forgets the tablet. *Missed an important medicine* jumps to 96%. "The companion reassures her and says not to take two together. Prism's decision steered that."
4. **0:50.** She feels dizzy. The panel turns red. "The alert is already on Rohan's dashboard, and the call is still going."
5. **1:05, End call.** "Sarvam 105B writes it up." Open the dashboard: **Call Amma now**.
6. **1:20, Call.** Play the **1972 Pune monsoon story**, in Marathi. End the call after the story and open **Memories**. "Bulbul can read it back. Mayura has translated it."
7. **1:40, Medicines.** Click a sample prescription. "Sarvam Vision reads 1-0-1, Rohan checks it, and the companion will ask about it tomorrow."
8. **1:55.** "HaalChaal. So the next time you ask how they are, you already know, and you can just talk."

In Live Mode, the parent's lines in these calls are spoken by Bulbul and then transcribed by Saaras, so one click runs the whole pipeline. You can also hold a real conversation with your microphone.

## Safety and honesty

- **Not a medical device.** Mood and recall scores are estimates from conversation. The companion never suggests medicines or doses.
- **Demo Mode says so.** Results are labelled as simulated, no latency is invented, and it won't pretend to read your own prescription.
- **Missing is not safe.** If Prism doesn't answer, the screen says nothing was checked. It never shows a zero.
- **Quotes are checked.** A quote in the summary is dropped if the parent never said it.
- **Private by default.** Data stays in a local SQLite file. In Live Mode, audio, text and scans go to Sarvam. There is no login, so the server accepts connections from this computer only.
- **Everyone in the sample data is made up.**

### Not built yet

- Calls start in the browser. There is no phone line or automatic scheduling, so the saved call time is only a note.
- Alerts appear on the dashboard. They are not sent by SMS, email or push.

## Tests

```bash
npm run check        # types, lint, unit and API tests, build
npm run e2e          # 8 browser flows with accessibility checks (needs Google Chrome)
npm run check:live   # every Sarvam model, with your key
```

The live client is tested through the real SDK with only the network replaced, so paths, headers, bodies and response handling are all checked.

## Submission checklist

- [ ] Add a key and run `npm run check:live`
- [ ] Make the GitHub repo public and push
- [ ] Record the two-minute demo in Live Mode
- [ ] Commit every day until 29 December
- [ ] Post about it and tag Sarvam
- [ ] Submit to the **Call Family More** track before 12:00 AM IST on 30 December
