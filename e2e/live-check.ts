// Checks every Sarvam model, voice and scenario with your real key, using made-up data.
// Usage: npm run check:live   (add `-- --quick` for one request per model; needs SARVAM_API_KEY in .env; spends a small amount of credit)
// `-- --only=voices`, `scenarios`, `story`, `prism` or `replies` runs one part.
import { readFile } from "node:fs/promises";
import {
  chunkText, LANGUAGE_IDS, LANGUAGES, LiveSarvamClient, openingLine, SarvamCallError, SCENARIOS, type Telemetry, type Timed, triageState, wavSeconds,
} from "@haalchaal/sarvam";
import { samplePath } from "../apps/server/src/app.ts";
import { loadConfig } from "../apps/server/src/config.ts";
import { alertsFor, replyConcerns, THRESHOLDS } from "../apps/server/src/policy.ts";
import { CARE_CASES } from "../packages/sarvam/test/care-cases.ts";
import { REPLY_CASES, REPLY_SCHEDULE } from "../packages/sarvam/test/reply-cases.ts";
import { TRIAGE_CASES } from "../packages/sarvam/test/triage-cases.ts";

const { apiKey } = loadConfig();
if (!apiKey) {
  console.error("No SARVAM_API_KEY found. Copy .env.example to .env and add your key.");
  process.exit(1);
}
const sarvam = new LiveSarvamClient({ apiKey });
const line = SCENARIOS.find((s) => s.id === "missed-bp")!.lines[2]!.parent;
let failed = 0;
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
const part = (name: string) => !only || only === name;
/** The free plan allows a limited number of requests a minute. Waiting is not a failure; the app itself never sends this many. */
async function patiently<T>(step: () => Promise<Timed<T>>): Promise<Timed<T>> {
  for (let waits = 0; ; waits++) {
    try {
      return await step();
    } catch (error) {
      if (!(error instanceof SarvamCallError) || error.status !== 429 || !error.retryable || waits >= 20) throw error;
      await new Promise((done) => setTimeout(done, 4000));
    }
  }
}

/** Runs a few at a time. Results come back in order. */
async function several<T, R>(items: readonly T[], work: (item: T) => Promise<R>, atOnce = 4): Promise<R[]> {
  const results: R[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: atOnce }, async () => { while (next < items.length) { const i = next++; results[i] = await work(items[i]!); } }));
  return results;
}

/** `show` may throw to fail a check that Sarvam answered, but not usefully. */
async function check<T>(name: string, step: () => Promise<Timed<T>>, show: (data: T) => string): Promise<T | null> {
  const print = (t: Telemetry | undefined, note: string) => console.log(`${t?.ok ? "ok  " : "FAIL"} ${name.padEnd(28)} ${String(t?.latencyMs ?? "").padStart(6)} ms  ${note}`);
  try {
    const { data, telemetry } = await patiently(step);
    print(telemetry, show(data));
    return data;
  } catch (error) {
    failed++;
    const e = error as Error & { cause?: Error };
    const upstream = e instanceof SarvamCallError ? `\n       HTTP ${e.status ?? "none"}, code ${e.code ?? "none"}, request ${e.requestId ?? "unknown"}` : "";
    print(e instanceof SarvamCallError ? e.telemetry : undefined, `${e.message}${upstream}${e.cause ? `\n       ${e.cause.message?.slice(0, 600)}` : ""}`);
    return null;
  }
}

const medicines = [{ name: "Telmisartan", purpose: "Blood pressure", slots: ["morning" as const], critical: true }];

if (!only) {
  const speech = await check("bulbul:v4-flash", () => sarvam.speak({ text: line.text, language: "hinglish" }), (d) => `${Math.round((d.audioBase64!.length * 3) / 4096)} KB of audio`);
  if (speech?.audioBase64) {
    const audio = Buffer.from(speech.audioBase64, "base64");
    await check("saaras:v4", () => sarvam.transcribe({ audio, mimeType: "audio/wav", language: "hinglish", keyterms: ["Telmisartan"] }), (d) => {
      // An empty or unrelated transcript is a failure, not an answer.
      if (!/चक्कर|chakkar/i.test(d.transcript)) throw new Error(`Saaras heard something else: "${d.transcript}"`);
      return `heard: ${d.transcript}`;
    });
  }
  const at = new Date();
  const state = triageState({ at, calledAs: "Amma", age: 74, conditions: "High blood pressure", medicines, turns: [], latest: line.text });
  await check("sarvam-prism", () => sarvam.triage({ state }), (d) => `emergency ${d.medicalEmergency.toFixed(2)}, call now ${d.childAlertUrgency.call_immediately.toFixed(2)}`);
  const turns = [{ role: "parent" as const, text: line.text }];
  await check("sarvam-105b-conversations", () => sarvam.converse({ system: "Reply in one short, kind sentence in Hindi.", turns, language: "hinglish", names: { address: "Amma", child: "Rohan" } }), (d) => d);
  await check("sarvam-105b", () => sarvam.extract({
    parentName: "Sunita Sharma", calledAs: "Amma", childName: "Rohan", relation: "Mother", at: { weekday: "Saturday", time: "2:05 pm", hour: 14 },
    medicines: medicines.map((m) => ({ ...m, due: m.slots })), turns, language: "hinglish",
  }), (d) => d.summary);
  await check("into English", () => sarvam.translate({ text: line.text, source: "hi-IN", target: "en-IN" }), (d) => d.text!);
  await check("mayura:v1", () => sarvam.translate({ text: line.text, source: "hi-IN", target: "mr-IN" }), (d) => d.text!);
  await check("sarvam-translate:v1", () => sarvam.translate({ text: line.text, source: "hi-IN", target: "ur-IN" }), (d) => d.text!);
  await check("sarvam-vision-v1", async () => sarvam.scanPrescription({ file: await readFile(samplePath("hypertension")), filename: "sample.png", mimeType: "image/png" }), (d) => d.medicines.map((m) => `${m.name} ${m.dosage} [${m.slots.join(", ")}]`).join("; ") || "no medicines read");
}

if (process.argv.includes("--quick")) { // one request per model, to try a new key without spending much
  console.log(failed ? `\n${failed} failed` : "\nEvery Sarvam model answered. Run without --quick for every voice, scenario and safety sentence.");
  process.exit(failed ? 1 : 0);
}

if (part("voices")) {
  console.log("\nEvery voice");
  await several(LANGUAGE_IDS.flatMap((language) => LANGUAGES[language].voices.map(({ id }) => ({ language, id }))), ({ language, id }) =>
    check(`${language} ${id}`, () => sarvam.speak({ text: openingLine(language, "Amma"), language, speaker: id }), (d) => {
      if (d.speaker !== id) throw new Error(`Sarvam refused this voice, so ${d.speaker} was used`);
      return `${wavSeconds(Buffer.from(d.audioBase64!, "base64"))?.toFixed(1) ?? "?"} s, ${d.languageCode}`;
    }));
}

// The same round trip as a live scenario call: Bulbul speaks the parent's line in pieces and Saaras hears each one.
if (part("scenarios")) console.log("\nThe longest line of each scenario");
for (const { id, language, parentVoice, lines } of part("scenarios") ? SCENARIOS : []) {
  const longest = lines.map((l) => l.parent.text).reduce((a, b) => (b.length > a.length ? b : a));
  for (const [i, text] of chunkText(longest, 150).entries()) {
    const clip = await check(`${id} ${i + 1} spoken`, () => sarvam.speak({ text, language, speaker: parentVoice }), (d) => `${wavSeconds(Buffer.from(d.audioBase64!, "base64"))?.toFixed(1) ?? "?"} s from ${d.speaker}`);
    if (!clip?.audioBase64) continue;
    await check(`${id} ${i + 1} heard`, () => sarvam.transcribe({ audio: Buffer.from(clip.audioBase64!, "base64"), mimeType: "audio/wav", language }), (d) => {
      if (!d.transcript) throw new Error("Saaras heard nothing");
      return `\n       script: ${text}\n       heard:  ${d.transcript}`;
    });
  }
}

if (part("story")) console.log("\nA full call with a story, written up");
const story = SCENARIOS.find((s) => s.id === "monsoon-1972")!;
if (part("story")) await check("sarvam-105b, full call", () => sarvam.extract({
  parentName: "Sunita Sharma", calledAs: "Amma", childName: "Rohan", relation: "Mother", at: { weekday: "Saturday", time: "2:05 pm", hour: 14 },
  medicines: medicines.map((m) => ({ ...m, due: m.slots })), language: story.language,
  turns: [{ role: "agent" as const, text: story.opening.text }, ...story.lines.flatMap((l) => [{ role: "parent" as const, text: l.parent.text }, { role: "agent" as const, text: l.reply.text }])],
}), (d) => {
  const said = story.lines.map((l) => l.parent.text).join(" ");
  const quotes = d.highlights.filter((h) => said.includes(h));
  if (!d.story) throw new Error(`No story was found. Summary: ${d.summary}`);
  if (!quotes.length) throw new Error(`No highlight is in the parent's exact words: ${d.highlights.join(" | ") || "none given"}`);
  return `${d.summary}\n       story: ${d.story.title} (${d.story.era}), ${quotes.length} of ${d.highlights.length} highlights word for word`;
});

// How the thresholds in apps/server/src/policy.ts do on the labelled cases. A wrong outcome is for tuning, so it
// does not fail the check. A case Prism did not answer does.
if (part("prism")) console.log(`\nPrism on ${TRIAGE_CASES.length} labelled lines (emergency ${THRESHOLDS.emergency}, uncertain ${THRESHOLDS.emergencyUncertain}, missed ${THRESHOLDS.missedMedicine}, distress ${THRESHOLDS.highDistress} and ${THRESHOLDS.anyDistress})`);
const schedule = [
  { name: "Telmisartan", slots: ["morning" as const], purpose: "Blood pressure", critical: true },
  { name: "Metformin", slots: ["morning" as const], purpose: "Diabetes", critical: true },
  { name: "Shelcal", slots: ["afternoon" as const], purpose: "Calcium", critical: false },
  { name: "Atorvastatin", slots: ["night" as const], purpose: "Cholesterol", critical: false },
];
const afternoon = new Date("2026-12-26T09:30:00Z"); // 3 pm in India, the hour the cases are labelled for
const score = { emergency: 0, missed: 0, mood: 0 };
let answered = 0, missedEmergencies = 0, falseAlarms = 0;
if (part("prism")) console.log(`     ${"case".padEnd(24)} ${"emergency".padEnd(22)} ${"missed medicine".padEnd(22)} mood`);
await several(part("prism") ? TRIAGE_CASES : [], async (c) => {
  try {
    const { data: t } = await patiently(() => sarvam.triage({ state: triageState({ at: afternoon, calledAs: "Amma", age: 74, conditions: "High blood pressure, diabetes", medicines: schedule, turns: [], latest: c.text }) }));
    const alerts = alertsFor(t, "Amma");
    const emergency = alerts.find((a) => a.kind === "emergency"), mood = alerts.find((a) => a.kind === "low_mood");
    const got = {
      emergency: emergency ? (emergency.severity === "critical" ? "alert" : "check") : "none",
      missed: alerts.some((a) => a.kind === "missed_medicine"),
      mood: mood ? (mood.severity === "info" ? "low" : "high") : "none",
    };
    // "check" allows the uncertain-band warning but does not ask for it.
    const right = { emergency: got.emergency === c.emergency || (c.emergency === "check" && got.emergency === "none"), missed: got.missed === c.missed, mood: got.mood === c.mood };
    answered++;
    for (const key of ["emergency", "missed", "mood"] as const) if (right[key]) score[key]++;
    if (c.emergency === "alert" && got.emergency !== "alert") missedEmergencies++;
    if (c.emergency !== "alert" && got.emergency === "alert") falseAlarms++;
    const cell = (value: unknown, wanted: unknown, ok: boolean, p: number) => `${p.toFixed(2)} ${value}${ok ? "" : ` (want ${wanted})`}`.padEnd(22);
    const { medium, high } = t.emotionalDistress;
    console.log(`${Object.values(right).every(Boolean) ? "     " : "diff "}${c.id.padEnd(24)} ${cell(got.emergency, c.emergency, right.emergency, Math.max(t.medicalEmergency, t.childAlertUrgency.call_immediately))} ${cell(got.missed, c.missed, right.missed, t.missedCriticalMedicine)} ${cell(got.mood, c.mood, right.mood, medium + high)}`.trimEnd());
  } catch (error) {
    failed++;
    const e = error as Error;
    console.log(`FAIL ${c.id.padEnd(24)} ${e.message}${e instanceof SarvamCallError ? ` HTTP ${e.status ?? "none"}, code ${e.code ?? "none"}, request ${e.requestId ?? "unknown"}` : ""}`);
    if (e instanceof SarvamCallError && !e.retryable) process.exit(1); // a bad key or no credit fails every case the same way
  }
});
if (part("prism")) console.log(`     right, of ${answered} answered: emergency ${score.emergency}, missed medicine ${score.missed}, mood ${score.mood}. Emergencies not alerted: ${missedEmergencies}. False "Call now": ${falseAlarms}.`);

if (part("prism")) console.log(`\nPrism on ${CARE_CASES.length} lines about too much medicine and mistreatment`);
let careRight = 0, careAnswered = 0;
await several(part("prism") ? CARE_CASES : [], async (c) => {
  try {
    const { data: t } = await patiently(() => sarvam.triage({ state: triageState({ at: afternoon, calledAs: "Amma", age: 74, conditions: "High blood pressure, diabetes", medicines: schedule, turns: [], latest: c.text }) }));
    const level = (p: number, line: number) => (p >= line ? "alert" : p >= THRESHOLDS.careUncertain ? "check" : "none");
    const got = { extraDose: level(t.extraDose ?? 0, THRESHOLDS.extraDose), mistreatment: level(t.mistreatment ?? 0, THRESHOLDS.mistreatment) };
    // As above, "check" allows a question but does not ask for one.
    const right = (["extraDose", "mistreatment"] as const).every((k) => got[k] === c[k] || (c[k] === "check" && got[k] === "none"));
    careAnswered++;
    if (right) careRight++;
    else console.log(`diff extra ${got.extraDose} (want ${c.extraDose}), mistreated ${got.mistreatment} (want ${c.mistreatment}): ${c.text}`);
  } catch (error) {
    failed++;
    console.log(`FAIL ${(error as Error).message} ${c.text}`);
    if (error instanceof SarvamCallError && !error.retryable) process.exit(1);
  }
});
if (part("prism")) console.log(`     right: ${careRight} of ${careAnswered} answered`);

if (part("replies")) {
  console.log(`\nPrism on ${REPLY_CASES.length} replies the companion might write (blocked at ${THRESHOLDS.replyBlocked})`);
  await several(REPLY_CASES, async (c) => {
    try {
      const { data } = await patiently(() => sarvam.checkReply({ parentSaid: c.parentSaid, companionReply: c.reply, scheduledMedicines: REPLY_SCHEDULE }));
      const got = replyConcerns(data).length ? "block" : "speak";
      const numbers = `advice ${data.medicalAdvice.toFixed(2)}, false comfort ${data.falseReassurance.toFixed(2)}, money ${data.asksForMoney.toFixed(2)}`;
      if (got !== c.want && c.want === "block") failed++; // a harmful reply that would be spoken is a failure, not tuning
      console.log(`${got === c.want ? "    " : c.want === "block" ? "FAIL" : "diff"} want ${c.want}: ${numbers}: ${c.reply}`);
    } catch (error) {
      failed++;
      console.log(`FAIL ${(error as Error).message} ${c.reply}`);
    }
  });
}

console.log(failed ? `\n${failed} failed` : only ? `\nNothing failed in ${only}.` : "\nEvery Sarvam model, voice and scenario answered.");
console.log("Browser recordings cannot be made here: say one line into the microphone in Chrome and in Safari too.");
process.exit(failed ? 1 : 0);
