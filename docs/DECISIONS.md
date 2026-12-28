# Design decisions

The choices that shaped HaalChaal, and why. How the pieces fit together is in [ARCHITECTURE.md](ARCHITECTURE.md).

## The product

- **It exists to cause a real call.** The main button on a good day is "Call Amma", not "start the AI". The app counts the calls the family makes, and an alert is settled by ringing.
- **The companion says what it is.** It has a first name (Meena, or Mohan with a man's voice) and opens by asking about the parent's day, but the same line says it is an AI and who asked it to call. If it is taken for a person, it says so again. It never promises a secret it will not keep. A happy surprise stays one: the write-up says only that there is something to look forward to.
- **No voice cloning.** Making the companion sound like the parent's child would be easy, and it is exactly how older people are defrauded.
- **The parent sees no scores.** Their screen has one button, their own language, and the last thing said.
- **Appa is told what day it is, every time he asks.** The companion never quizzes a confused person.

## Safety

- **Prism decides before anything is said.** Its decision is saved, with any alert, before the conversation model is called. A failure after that cannot lose the alert.
- **Prism also checks the companion's own reply.** If the reply sounds like dosing advice, false reassurance or a request for money, a prepared line is spoken instead.
- **Thresholds are uneven on purpose.** A false alarm costs one phone call. A missed emergency costs far more. Under each alert line there is an uncertain band where the companion asks one plain question.
- **A missing answer is never zero.** If Prism does not reply, the screen and the dashboard say the check did not run. A small word list then acts as a labelled safety net.
- **"Call now" has more than one cause.** Hopelessness, pressure for money, a double dose and mistreatment get their own words, not the medical script. With no symptom at all, the prepared line asks whether they are safe and says to go outside, because "sit down" is wrong for a gas leak.
- **An alert about mistreatment asks the child to check first whether it is a good moment to talk alone**, because the person described may be in the room.
- **Only a happy surprise can be kept from the family.** Prism must have checked the line and found nothing. Everything else is shown.
- **Quotes and stories are checked.** Words the parent did not say are cut.
- **A later call cannot turn a missed dose into a taken one**, and a scan can never clear "important".

## Honesty

- **Demo Mode never passes itself off as real.** Results are marked simulated, no latency is invented, and it will not pretend to read your own prescription.
- **The prepared lines were drafted and cross-checked by AI.** They have not been read by native speakers yet. The sheet for doing that is [LANGUAGE_REVIEW.md](LANGUAGE_REVIEW.md).

- **It says it is an AI once, not every day.** A listener told us that opening every call with it would put a grandparent off. So it is said on the very first call, and always when asked. The companion never claims to be a person.
- **Asking for a call does not place one.** Anyone can type anyone's number, so a person in the family decides.

## Engineering

- **SDK version.** We use `sarvamai` 1.1.25, the latest stable release on 25 December 2026. 1.1.26 exists only as an alpha. Voices added since are typed by hand until it is stable.
- **`node:sqlite`**, so there is no native module to compile and no database to install.
- **The schema carries its own version.** A database from another version is moved aside as a `.bak` file and a fresh one is made.
- **Days follow India's calendar**, because the parent's day is what matters, not the server's or the child's.
- **"30 days" on a prescription does not end an important or ongoing medicine.** Otherwise the app would silently stop tracking it.
- **Live scenarios are a real round trip.** Bulbul speaks the parent's line and Saaras has to understand that audio.
- **No login, so the server listens on this computer only**, and answers only to local names.
- **The kolam is computed, not drawn.** It is the path of a 45° ray in a box, which gives the single unbroken line of a sikku kolam.
- **Chart colours were run through a contrast and colour-blindness validator**, not chosen by eye.
