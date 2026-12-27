# How HaalChaal uses Sarvam

Every call goes through the official [`sarvamai`](https://www.npmjs.com/package/sarvamai) SDK in one place, [`packages/sarvam/src/live.ts`](../packages/sarvam/src/live.ts), with phone listening beside it in [`listen.ts`](../packages/sarvam/src/listen.ts).

| Product | Model ID | SDK call | Endpoint | What it does here |
|---|---|---|---|---|
| Saaras v4 | `saaras:v4` | `speechToText.transcribe` | `/speech-to-text` | Hears the parent, `mode: "codemix"`, with the family's names as `keyterms`, and never their medicines ([why](LIVE_RESULTS.md)) |
| Saaras v4, realtime | `saaras:v4` | `speechToTextRealtimeStreaming.connect` | `/speech-to-text-realtime/ws` | Hears a whole [phone call](PHONE.md) as it happens, also while the companion speaks, so the parent can interrupt |
| Sarvam Prism | `sarvam-prism` | `decisions.create` | `/v2/systemone` | Judges every line, checks the companion's own reply, and reviews the finished call |
| Sarvam 105B Conversations | `sarvam-105b-conversations` | `chat.completionsV2` | `/v2/chat/completions` | Holds the conversation, steered by Prism, and puts calls and stories into English |
| Bulbul v4 Flash | `bulbul:v4-flash` | `textToSpeech.convert` | `/text-to-speech` | Speaks, with voices for all 11 languages, `pace: 0.92` |
| Sarvam 105B | `sarvam-105b` | `chat.completionsV2` | `/v2/chat/completions` | Writes up the call with `response_format: json_schema`, and looks once more for a story if the write-up has none |
| Mayura | `mayura:v1` | `text.translate` | `/translate` | Family messages into the parent's language, and English when the conversation model does not answer |
| Sarvam Translate | `sarvam-translate:v1` | `text.translate` | `/translate` | Stories into the other scheduled languages |
| Sarvam Vision | `sarvam-vision-v1` | `docAi.extract`, `getStatus`, `getResults` | `/doc-ai/v1/job/extract` | Reads prescriptions, `mode: "advanced"`, `auto_orient: true` |
| Transliterate | | `text.transliterate` | `/transliterate` | Lets a child who cannot read the script say an opening line aloud |

## Prism does three jobs

1. **Every line the parent says**: `medical_emergency`, `missed_critical_medicine`, `money_or_otp_pressure`, `extra_dose` and `mistreatment` (`noul`), `emotional_distress` and `memory_confusion_flag` (`score`), `child_alert_urgency` (`choice`). One request, so the conversation is billed once.
2. **Every reply the companion writes**, before it is spoken: `suggests_treatment`, `changes_a_dose`, `helps_take_it_late`, `stops_a_medicine`, `false_reassurance` and `asks_for_money`.
3. **The finished call**, with the same decisions reworded for the whole conversation.

The questions are in [`prism.ts`](../packages/sarvam/src/prism.ts). They name what must not count: a denial, the past, someone else, a figure of speech.

## Check it yourself

```bash
npm run check:live
```

With your key in `.env`, this calls every model and voice, runs each ready-made call's longest line through Bulbul and Saaras, and prints how Prism does on the labelled sentences and replies. `npm run check:live -- --quick` makes one request per model. `-- --only=prism` runs one part: `voices`, `scenarios`, `story`, `prism` or `replies`. On a plan with a low rate limit it waits and carries on.
