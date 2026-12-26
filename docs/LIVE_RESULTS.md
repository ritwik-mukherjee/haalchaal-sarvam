# What the real models taught us

Results from 26 December 2026, with a real Sarvam key and made-up data. `npm run check:live` repeats them. Numbers move a little between runs.

## What changed after the first live run

| What we saw | What we did |
|---|---|
| With medicine names as hints, Saaras heard "calcium" as "Glycomet", which raised a false overdose alert. It heard मेथी (fenugreek) as "Metformin", and "Telma" as "Telma 40". | Saaras is hinted with the family's names only. It then heard each of these correctly, twice. |
| Mayura translates each line alone. "Breakfast is done" became "good to hear you're still awake". | The conversation model translates into English. Mayura is the fallback. |
| Prism's one question about "medical advice" stopped ordinary goodbyes and reminders. | Four narrow questions: a treatment, a changed dose, help to take a late one, a stopped medicine. |
| "I'm not dizzy" scored up to 0.80 for "call now". "Call me soon!" to a grandson scored 0.55. | The questions say what a denial is, and that wanting a chat is not urgent. |
| The write-up marked tablets as missed that nobody had mentioned, and "I'll take it later" as missed. | Each dose needs the parent's own words. "Later" and "not mentioned" are answers of their own. |
| The companion told Amma "you already said you took it, do you remember?", because an earlier record said so. | What she says now is right, and it never asks whether she remembers. |
| English read "Amma, I'm feeling dizzy", as if the companion were ill. | The translator is told who is speaking. |
| The urgent alert quoted "Yes, I'm sitting down". | It quotes the first line that named the symptom. |
| The write-up left out the 1972 story. | A second look asks for a story alone. The model picks sentences by number, so it cannot change a word. |

## Prism on the labelled sentences

| | Result |
|---|---|
| Emergency | 153 of 157 as labelled. No labelled emergency went without an alert. Two false "call now" alerts. |
| Important medicine missed | 155 of 157. For the other two, the companion asks once. |
| Mood | 148 of 157. Most of the differences are distress read beside a serious symptom. |
| Too much medicine, and mistreatment | 43 of 44. |

The sentences were written for this project and the questions were tuned on them, so expect lower numbers on real speech.

## Still wrong

- "I'm not dizzy" in Odia still raises "call now".
- After a double dose, the companion's own "take no more tablets, ring the doctor" can be blocked as advice. The prepared line that is spoken instead says the same thing.
- In 30 test write-ups, five had a slip: a tablet left out (three), a second tablet marked missed, and an ordinary morning saved as a story. A story from Appa's childhood was also usually not saved.
- A live turn takes about 2 to 4 seconds in a ready-made call, which includes Bulbul speaking the parent's line.
- The voices are Bulbul's, not older people on real phones in noisy rooms.
