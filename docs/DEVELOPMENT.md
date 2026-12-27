# Development

You need Node 22.22 or newer, 24, or 26. Google Chrome is needed only for the browser flows.

| Command | What it does |
|---|---|
| `npm start` | Builds the web app and serves everything on <http://localhost:8788> |
| `npm run dev` | Web app with hot reload on 5178, API on 8788 |
| `npm run check` | Types, lint, unit and API tests, build |
| `npm run e2e` | Browser flows on ports 8789 and 5179, with a throwaway database. `E2E_SHOTS=folder` keeps screenshots. After a build, `E2E_PART=1/6 npx tsx e2e/run.ts` runs one of six parts, and parts can run side by side. |
| `npm run check:live` | Calls every Sarvam model with your key. Spends a little credit. `-- --quick` makes one request per model, and `-- --only=prism` runs one part. |
| `npm run phone:rehearse` | Holds a live two-way phone call with a stand-in phone service. Spends a little credit. |
| `npm run phone` | Opens the phone line and starts the app. See [PHONE.md](PHONE.md). |
| `npm run reset` | Deletes the local data and restores the sample family |

| Setting in `.env` | Default | Meaning |
|---|---|---|
| `SARVAM_API_KEY` | empty | Empty means Demo Mode |
| `SARVAM_DEMO_MODE` | `false` | `true` forces Demo Mode even with a key |
| `PORT` | `8788` | API and built app |
| `HAALCHAAL_DB` | `./data/haalchaal.db` | The SQLite file |
| `EXOTEL_SID`, `EXOTEL_API_KEY`, `EXOTEL_API_TOKEN`, `EXOTEL_NUMBER` | empty | A phone line with a free trial. Empty means no phone calls |
| `VOBIZ_AUTH_ID`, `VOBIZ_AUTH_TOKEN`, `VOBIZ_NUMBER` | empty | The same, with Vobiz |
| `PHONE_PUBLIC_URL`, `PHONE_PORT` | set by `npm run phone`, `8790` | Where the phone service reaches this computer |

## Rules worth knowing

- A new Sarvam call goes on `SarvamClient` with a live and a demo version. The demo version says `simulated: true` and never invents data. Phone listening is the exception: it is Live Mode only.
- When you change a request, assert its path and body in `packages/sarvam/test/live.test.ts`, which runs the real SDK with only the network replaced.
- A ready-made call is an entry in `SCENARIOS`. A new language needs a voice, prepared lines, cue words, and a native speaker to read them.
- Everyone in the sample data is made up. Keep it that way.
