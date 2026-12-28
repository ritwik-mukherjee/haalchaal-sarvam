# HaalChaal हालचाल

**A daily check-in call for your parents, in their own language. And a reason for you to ring them.**

Built for the Sarvam Year-End Hackathon, in the **Call Family More** track.

![The landing page. Amma at her window in Pune says in Hindi that everything is fine. Rohan stands at his in London. One gold kolam line joins their phones.](docs/landing.png)

![The guided tour in Demo Mode. On the left, Amma's phone tells her in Hindi to sit down and shows who to ring. On the right, Rohan's dashboard says "Call Amma now" while she is still talking. The numbers are simulated.](docs/tour.png)

**[Watch 15 seconds of a live call](https://ritwik-mukherjee.github.io/haalchaal-sarvam/)**, unedited, on Sarvam's real models. The family is made up: Bulbul speaks Amma's lines, and Saaras has to understand them.

## The problem

You ask "sab theek hai?" and the answer is always "haan, sab theek hai". Then you find out weeks later about the missed BP tablets, the skipped lunches, or the question that got asked twice.

HaalChaal chats with your parent every day in Hindi, Marathi, Tamil or eight other languages. It listens for what matters and tells you when you are needed. The rest of the time it gives you something better to talk about: the story she told, the sweater she is knitting, the concert he is going to.

## Why it fits Call Family More

- **The main button is "Call Amma".** Not "start the AI".
- **Before you call.** Three things to ask about, in her language, with English letters if you can't read the script.
- **Promises become to-dos.** If Appa is told someone will ask Aarav to ring, that appears on your list.
- **Messages travel both ways.** Type "Thatha, I scored a goal". The companion says it in Tamil and brings back his answer.
- **It counts the calls you make**, not the calls the AI makes.

## Try it

You need Node 22.22 or newer, 24, or 26.

```bash
npm install
npm start
```

- <http://localhost:8788> is the family's dashboard.
- <http://localhost:8788/tour> is the landing page and the guided tour: the parent's phone and the dashboard, side by side.
- <http://localhost:8788/try> is the page for somebody new. They ask for a call on their phone, or talk in the browser.

![The page for someone new. "Meena calls. You be Amma." Below it, a form to get a call on your phone, and a button to talk in the browser.](docs/try.png)

With no key it runs in **Demo Mode**. To go live:

```bash
cp .env.example .env      # paste your key from https://indus.sarvam.ai
npm run check:live        # calls every model and voice, and prints the result
npm start
```

## What is real today

| | Demo Mode (no key) | Live Mode (with a Sarvam key) |
|---|---|---|
| Hearing | Your browser's speech recognition, or typing | `saaras:v4` |
| Speaking | Your browser's voice, if it has one | `bulbul:v4-flash` |
| Replies | Prepared lines, chosen by a small word list | `sarvam-105b-conversations` |
| Safety decisions | Simulated numbers, labelled as such | `sarvam-prism` |
| Call write-up | Built from the scripted lines | `sarvam-105b` |
| Prescriptions | The three bundled samples only | `sarvam-vision-v1` |
| Translation | The bundled lines only | `sarvam-105b-conversations` into English, `mayura:v1`, `sarvam-translate:v1` |

**Status on 26 December 2026.** Live Mode runs against Sarvam's servers. All five ready-made calls complete from the first word to the write-up, with Bulbul speaking the parent's lines and Saaras hearing them. Every model and all 30 voices answer. What the real models changed, and what they still get wrong, is in [docs/LIVE_RESULTS.md](docs/LIVE_RESULTS.md). No older person has used it yet.

**Languages.** The prepared lines were drafted and cross-checked by AI. They have not been read by native speakers yet. [The review sheet](docs/LANGUAGE_REVIEW.md) is ready for them.

## Prism decides first

Most voice agents ask one large model to be kind *and* spot an emergency. HaalChaal separates the two:

```mermaid
flowchart LR
  A([Parent speaks]) --> B[saaras:v4<br/>hears]
  B --> C[sarvam-prism<br/>judges]
  C -->|over a line| D[(Alert saved<br/>and sent to the dashboard)]
  C -->|steers| E[sarvam-105b-conversations<br/>answers]
  E --> F[sarvam-prism<br/>checks the reply]
  F -->|safe| G[bulbul:v4-flash<br/>speaks]
  F -->|not safe| H[A prepared line] --> G
  G --> A
```

- **The alert is saved before the reply is written.** If the conversation model fails at the worst moment, the family still gets it, and the parent still hears a safe line.
- **Prism checks the companion too.** A reply that sounds like dosing advice, makes light of a symptom or asks for money is never spoken.
- **It watches for scams, double doses and mistreatment.** Pressure for money or an OTP, a tablet taken twice, or someone hurting them is an urgent alert, each with its own words. A smell of gas gets "go outside", not "sit down".
- **Missing is not safe.** If Prism does not answer, the screen says nothing was checked.
- **It knows what does not count.** "I'm not dizzy", a story from 1972 and a neighbour's chest pain should not raise an emergency. Labelled sentences in 11 languages test this in Demo Mode, and `npm run check:live` runs the same set through the real Prism.

Every model, endpoint and setting is in [docs/SARVAM.md](docs/SARVAM.md).

## What's inside

| | |
|---|---|
| ![The Today screen. "Amma is doing well. She has three things to tell you", with a Call Amma button and questions to ask her in Hindi.](docs/today.png) | ![The call screen. The conversation in Hindi and English beside Prism's answers, with medical emergency at 84%. Simulated.](docs/call.png) |
| ![The prescription scanner, with each medicine waiting to be checked against the paper.](docs/scan.png) | ![The Memories screen, with a painting of a couple pushing a borrowed scooter beside a 1974 story, in her own words and in English.](docs/memories.png) |

- **A call to their own phone**: nothing to install or learn. They pick up and talk, and can interrupt. [How it works, and how to set up a line](docs/PHONE.md).
- **A page for someone new** (`/try`): leave a number, or call in the browser. A number is never rung by itself. The family sees the request and presses Ring.
- **The parent's screen** (`/p/sunita`): the same two-way call in a browser, with one button, very large type, only their own language, and no scores.
- **Today**: how they are in one sentence, their day in three parts, then what to ask, what they asked for, and your calls.
- **The call**: transcript in both languages with Prism's eight answers after every line. Any finished call can be read again, line by line, from an alert or from its day.
- **Memories**: their stories in their words, and in their own recorded voice when they told it by microphone.
- **Medicines**: a prescription scanner that adds nothing until you check it.
- **Trends**: fourteen days you can read, not only chart.

```
apps/web          React 19, Vite, Tailwind v4, Recharts
apps/server       Hono, SQLite through node:sqlite, the call pipeline and alert policy
packages/sarvam   Typed Sarvam client: live, and a Demo Mode with the same interface
e2e               Browser flows and the live key check
```

More: [architecture](docs/ARCHITECTURE.md), [design decisions](docs/DECISIONS.md), [development](docs/DEVELOPMENT.md).

## Safety and honesty

- **Not a medical device.** Mood and recall scores are estimates from conversation.
- **It says what it is.** The companion has a plain first name. On the very first call it says that it is an AI, and it answers honestly whenever it is asked. After that it opens with its name, that you asked it to call, and a question about the day.
- **No cloned voices.** Copying a family member's voice is how older people get defrauded.
- **Quotes are checked.** Words the parent did not say are dropped.
- **A surprise stays a surprise.** If she asks to keep a gift from you, that line is left out of the call you read. Nothing about health, safety, money or a low mood is ever left out, and neither is a line Prism did not check.
- **Private by default.** Data and recordings stay in a local file. In Live Mode, audio, text, scans and the profile go to Sarvam. There is no login, so the dashboard answers this computer only. A phone call also passes through the phone service.
- **Not proven yet:** the phone call works end to end against a stand-in phone service. One real phone has rung and been answered, but no whole conversation has been held over a real line.
- **Not built yet:** automatic scheduling, and alerts by SMS or push. Alerts reach an open dashboard.
- **Everyone in the sample data is made up.**

## Tests

```bash
npm run check        # types, lint, unit and API tests, build
npm run e2e          # browser flows with accessibility checks (needs Google Chrome)
npm run check:live   # every Sarvam model, with your key
npm run phone:rehearse   # a whole two-way phone call, without a phone
```

## Licence

[MIT](LICENSE). Third-party material is listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
