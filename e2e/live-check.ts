// Calls every Sarvam model once with your real key, using made-up data.
// Usage: npm run check:live   (needs SARVAM_API_KEY in .env; spends a small amount of credit)
import { readFile } from "node:fs/promises";
import { LANGUAGE_IDS, LANGUAGES, LiveSarvamClient, openingLine, SCENARIOS, type Telemetry, type Timed, triageState } from "@haalchaal/sarvam";
import { samplePath } from "../apps/server/src/app.ts";
import { loadConfig } from "../apps/server/src/config.ts";

const { apiKey } = loadConfig();
if (!apiKey) {
  console.error("No SARVAM_API_KEY found. Copy .env.example to .env and add your key.");
  process.exit(1);
}
const sarvam = new LiveSarvamClient({ apiKey });
const line = SCENARIOS.find((s) => s.id === "missed-bp")!.lines[2]!.parent;
let failed = 0;

async function check<T>(name: string, step: () => Promise<Timed<T>>, show: (data: T) => string): Promise<T | null> {
  const print = (t: Telemetry | undefined, note: string) => console.log(`${t?.ok ? "ok  " : "FAIL"} ${name.padEnd(28)} ${String(t?.latencyMs ?? "").padStart(6)} ms  ${note}`);
  try {
    const { data, telemetry } = await step();
    print(telemetry, show(data));
    return data;
  } catch (error) {
    failed++;
    const e = error as Error & { telemetry?: Telemetry; cause?: Error };
    print(e.telemetry, `${e.message}${e.cause ? `\n       ${e.cause.message.slice(0, 600)}` : ""}`);
    return null;
  }
}

const speech = await check("bulbul:v4-flash", () => sarvam.speak({ text: line.text, language: "hinglish" }), (d) => `${Math.round((d.audioBase64!.length * 3) / 4096)} KB of audio`);
if (speech?.audioBase64) {
  const audio = Buffer.from(speech.audioBase64, "base64");
  await check("saaras:v4", () => sarvam.transcribe({ audio, mimeType: "audio/wav", language: "hinglish", keyterms: ["Telmisartan"] }), (d) => `heard: ${d.transcript}`);
}
const medicines = [{ name: "Telmisartan", purpose: "Blood pressure", slots: ["morning" as const], critical: true }];
const at = new Date();
const state = triageState({ at, calledAs: "Amma", age: 74, conditions: "High blood pressure", medicines, turns: [], latest: line.text });
await check("sarvam-prism", () => sarvam.triage({ state }), (d) => `emergency ${d.medicalEmergency.toFixed(2)}, call now ${d.childAlertUrgency.call_immediately.toFixed(2)}`);
const turns = [{ role: "parent" as const, text: line.text }];
await check("sarvam-105b-conversations", () => sarvam.converse({ system: "Reply in one short, kind sentence in Hindi.", turns, language: "hinglish", names: { address: "Amma", child: "Rohan" } }), (d) => d);
await check("sarvam-105b", () => sarvam.extract({
  parentName: "Sunita Sharma", calledAs: "Amma", childName: "Rohan", relation: "Mother", at: { weekday: "Saturday", time: "2:05 pm", hour: 14 },
  medicines: medicines.map((m) => ({ ...m, due: m.slots })), turns, language: "hinglish",
}), (d) => d.summary);
await check("mayura:v1", () => sarvam.translate({ text: line.text, source: "hi-IN", target: "en-IN" }), (d) => d.text!);
await check("sarvam-translate:v1", () => sarvam.translate({ text: line.text, source: "hi-IN", target: "ur-IN" }), (d) => d.text!);
await check("sarvam-vision-v1", async () => sarvam.scanPrescription({ file: await readFile(samplePath("hypertension")), filename: "sample.png", mimeType: "image/png" }), (d) => d.medicines.map((m) => `${m.name} ${m.dosage} [${m.slots.join(", ")}]`).join("; ") || "no medicines read");
for (const language of LANGUAGE_IDS) {
  await check(`voice: ${language}`, () => sarvam.speak({ text: openingLine(language, "Amma"), language }), (d) => `${d.speaker}, ${LANGUAGES[language].code}`);
}
console.log(failed ? `\n${failed} failed` : "\nEvery Sarvam model answered.");
process.exit(failed ? 1 : 0);
