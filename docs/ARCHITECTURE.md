# Architecture

HaalChaal is one Node process and one browser app. There is no queue, no cloud service of its own, and no build step for the server.

| Piece | Path | What it does |
|---|---|---|
| Web app | `apps/web` | React 19, Vite, Tailwind v4, Recharts. The child's dashboard, the parent's phone screen (`/p/:parentId`) and the landing page with the side-by-side tour (`/tour`). |
| API server | `apps/server` | Hono on Node, SQLite through `node:sqlite`. Owns the call pipeline, the alert policy and every SQL statement. |
| Sarvam client | `packages/sarvam` | One interface, `SarvamClient`, with two implementations: live (the official `sarvamai` SDK) and demo (no network, every result marked simulated). |
| Checks | `e2e` | Browser flows in Chrome, and a script that calls every Sarvam model with a real key. |

The server picks the client once, at start-up: Live when `SARVAM_API_KEY` is set and `SARVAM_DEMO_MODE` is not `true`.

## One turn of a call

`CallService.takeTurn` in [`calls.ts`](../apps/server/src/calls.ts).

1. **Hear.** Saaras transcribes in `codemix` mode, with the family's names as key terms. Typed text is used as it is.
2. **Judge.** Prism gets the time, which important medicines are due, and the conversation. It answers eight typed questions in one request.
3. **Save.** The line, Prism's answer and any alert are stored in one transaction. An open dashboard hears about the alert at once.
4. **Reply.** Sarvam 105B Conversations gets a prompt rebuilt for this turn. Each care instruction is given once, then followed up, so it never repeats "please sit down" to someone who is sitting.
5. **Check the reply, and speak it.** Prism checks the reply while Bulbul prepares the voice. A reply that fails is thrown away and a prepared line is spoken.
6. **Translate.** Sarvam 105B Conversations puts both lines into English. If it does not answer, Mayura does.

On a [phone call](PHONE.md) Saaras listens the whole time. Prism still checks the whole reply first; then the first sentence is voiced and played while the rest is prepared, and the English is filled in without anyone waiting for it.

One request at a time is allowed per call. An "end" waits for the turn in progress.

## When a call ends

1. Sarvam 105B writes up the call as JSON. It is read field by field: a bad value becomes "not known", and only a missing summary fails.
2. Quotes, stories, requests and doses are dropped unless the parent said them. A tablet nobody spoke about stays "not known".
3. Prism reviews the whole call, with questions worded for a finished call.
4. In one transaction: doses, meals, alerts, the story, promises made to the parent, and any real family call they mentioned.

A call nobody ends is written up after 15 minutes.

## When a model fails

| Step | What happens |
|---|---|
| Saaras | A plain message. Nothing is saved. They can speak again or type. |
| Prism, judging | The call carries on. The screen and the dashboard say the check did not run. A word list can still raise a labelled warning. |
| 105B Conversations | A prepared line in the parent's language, chosen from Prism's decision. |
| Prism, checking the reply | On an urgent turn the prepared line is used. Otherwise the reply is spoken and marked unchecked. |
| Bulbul | The words stay on screen, and the browser's voice reads them if it can. |
| Translation | Mayura is tried next. If that fails too, the line is shown without English. |
| 105B write-up | The first passing failure can be retried. After that the call is saved without a write-up. |

## From probabilities to alerts

[`policy.ts`](../apps/server/src/policy.ts). The values are starting points. `npm run check:live` prints how they do on the labelled sentences in [`triage-cases.ts`](../packages/sarvam/test/triage-cases.ts).

| Signal | Alert at | Between |
|---|---|---|
| Medical emergency, or "call now" | 0.50, critical | 0.30 to 0.50: a warning, and one clarifying question |
| Pressure for money or an OTP | 0.50, critical | 0.30 to 0.50: one clarifying question |
| Too much medicine taken | 0.50, critical | 0.30 to 0.50: one clarifying question |
| Hurt, threatened or neglected by someone | 0.50, critical | 0.30 to 0.50: one gentle question |
| Important medicine missed (only if one is due) | 0.50, warning | 0.30 to 0.50: one clarifying question |
| High distress | 0.50, warning. Critical with "call now" | |
| Medium or high distress | 0.65, for information | |
| Significant confusion | 0.50, warning | |
| Mild or significant confusion | 0.65, for information | |

Open alerts of one kind are shown as one card. A dealt-with alert comes back only for something clearly worse.

## Data

One SQLite file, filled with a sample family on first run. Profiles, medicines, calls and their turns, doses, meals, alerts, stories, scans, family messages, promises, real family calls, and the parent's own recordings. Recordings can be deleted in Settings. Every query is in [`repo.ts`](../apps/server/src/repo.ts).

## Security and privacy

- There is no login, so the server listens on `127.0.0.1` and refuses requests addressed to any other name, for reads as well as writes.
- A phone call needs a way in from outside. That is a separate server with three addresses, each with a one-call secret, and never the dashboard. See [PHONE.md](PHONE.md).
- Uploads are limited to 15 MB and identified by their own bytes.
- Text from the family, a scan or an earlier call is marked as information in the prompts, never as instructions.
- Sarvam's error text goes to the terminal, never to the browser.
- In Live Mode, audio, transcripts, scans and the profile go to Sarvam. In Demo Mode nothing does, though a browser's own speech recognition may use its maker's service.
