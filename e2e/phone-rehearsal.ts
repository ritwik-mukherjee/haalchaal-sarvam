// A phone call without a phone: this stands in for the phone service (Exotel, or Vobiz with --vobiz) and for the parent, while Sarvam's real models do their part.
// The parent talks over the companion on purpose. Saves both sides as a recording. Run: npm run phone:rehearse
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createSarvamClient, pcmOf, wavOf } from "@haalchaal/sarvam";
import WebSocket from "ws";

const EXOTEL = !process.argv.includes("--vobiz");
const ROOT = resolve(import.meta.dirname, "..");
process.loadEnvFile(resolve(ROOT, ".env"));
const sarvam = createSarvamClient({ apiKey: process.env.SARVAM_API_KEY });
if (sarvam.mode !== "live") { console.error("This needs SARVAM_API_KEY in .env."); process.exit(1); }
const [API, PHONE, VOBIZ] = EXOTEL ? [8794, 8795, 8796] : [8791, 8792, 8793];
const RATE = 16_000, FRAME = RATE / 50 * 2; // 20 ms
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** When the parent speaks: seconds after the companion starts its nth line, or after it falls silent. */
const SCRIPT: { over?: number; text: string }[] = [
  { over: 3, text: "अरे सुनो सुनो, आज सुबह मैंने पोहा बनाया था।" },
  { over: 1.2, text: "हाँ हाँ।" },
  { text: "हाँ ठीक हूँ, बस BP की गोली भूल गई आज।" },
  { over: 1.5, text: "रुको, खड़ी होती हूँ तो चक्कर आ रहा है, आँखों के सामने अँधेरा सा हो जाता है।" },
  { text: "ठीक है, मैं बैठ गई हूँ।" },
];
const voices = await Promise.all(SCRIPT.map(async ({ text }) => {
  const kept = join(ROOT, "data/rehearsal-voice", `${createHash("sha256").update(text).digest("hex").slice(0, 12)}.wav`);
  if (!existsSync(kept)) {
    const ask = () => sarvam.speak({ text, language: "hindi", speaker: "suman_hi_companion" });
    const { data } = await ask().catch(ask);
    mkdirSync(join(ROOT, "data/rehearsal-voice"), { recursive: true });
    writeFileSync(kept, Buffer.from(data.audioBase64!, "base64"));
  }
  const { pcm, sampleRate } = pcmOf(readFileSync(kept))!;
  const from = new Int16Array(new Uint8Array(pcm).buffer), out = new Int16Array(Math.floor(from.length * RATE / sampleRate));
  for (let i = 0; i < out.length; i++) { const at = i * sampleRate / RATE, a = Math.floor(at); out[i] = from[a]! + ((from[a + 1] ?? from[a]!) - from[a]!) * (at - a); }
  return Buffer.from(out.buffer);
}));

let dialled: (order: string) => void = () => {};
const order = new Promise<string>((done) => { dialled = done; });
const vobiz = createServer((q, r) => { let body = ""; q.on("data", (d) => { body += d; }).on("end", () => { if (q.method === "POST") dialled(body); r.end('{"request_uuid":"rehearsal","Call":{"Sid":"rehearsal"}}'); }); }).listen(VOBIZ, "127.0.0.1");
const server = spawn(process.execPath, ["--import", "tsx", "apps/server/src/main.ts"], {
  cwd: ROOT, stdio: ["ignore", "ignore", "pipe"],
  env: { ...process.env, PORT: String(API), SARVAM_DEMO_MODE: "false", HAALCHAAL_DB: join(mkdtempSync(join(tmpdir(), "haalchaal-")), "call.db"), PHONE_PORT: String(PHONE), PHONE_PUBLIC_URL: `http://127.0.0.1:${PHONE}`, EXOTEL_SID: EXOTEL ? "rehearsal" : "", EXOTEL_API_KEY: "rehearsal", EXOTEL_API_TOKEN: "rehearsal", EXOTEL_NUMBER: "08000000001", VOBIZ_AUTH_ID: "rehearsal", VOBIZ_AUTH_TOKEN: "rehearsal", VOBIZ_NUMBER: "918000000001", PHONE_API_URL: `http://127.0.0.1:${VOBIZ}` },
});
server.stderr.on("data", (d) => process.stderr.write(d));
process.on("exit", () => server.kill());
const api = async <T>(method: string, path: string, body?: unknown) => (await fetch(`http://127.0.0.1:${API}/api${path}`, { method, ...(body ? { body: JSON.stringify(body) } : {}) })).json() as Promise<T>;
for (let i = 0; i < 60 && !(await fetch(`http://127.0.0.1:${API}/api/status`).catch(() => null)); i++) await wait(250);
const parent = (await api<{ id: string }[]>("GET", "/parents")).find((p) => p.id === "sunita")!;
await api("PUT", "/parents/sunita", { ...parent, phone: "98765 43210" });
console.log("Ringing:", (await api<{ stage: string }>("POST", "/parents/sunita/phone")).stage);

const live = EXOTEL ? new URLSearchParams(await order).get("StreamUrl")! : />(ws[^<]+)</.exec(await (await fetch(JSON.parse(await order).answer_url, { method: "POST" })).text())![1]!;
await wait(5000); // it rings for a while before anybody picks up
const ws = new WebSocket(live);
await new Promise((open) => ws.once("open", open));
const began = Date.now(), at = () => ((Date.now() - began) / 1000).toFixed(1).padStart(5);
ws.send(JSON.stringify({ event: "start", start: EXOTEL ? { stream_sid: "s", media_format: { encoding: "base64", sample_rate: String(RATE) } } : { streamId: "s", mediaFormat: { encoding: "audio/x-l16", sampleRate: RATE } } }));

/** The parent's phone: plays what it is sent at the speed of sound, and forgets it when told to. */
let queue: { pcm?: Buffer; mark?: string }[] = [], playing = false, spokeAt = 0, endedAt = 0, quietAt = Date.now(), stopAsked = 0, cleared = false;
const left: Buffer[] = [], right: Buffer[] = [];
ws.on("message", (raw) => {
  const m = JSON.parse(String(raw));
  if (m.event === "playAudio" || m.event === "media") {
    const from = Buffer.from(m.media.payload, "base64"), ratio = (m.media.sampleRate ?? RATE) / RATE, out = Buffer.alloc(Math.floor(from.length / 2 / ratio) * 2);
    for (let i = 0; i < out.length / 2; i++) out.writeInt16LE(from.readInt16LE(Math.floor(i * ratio) * 2), i * 2);
    for (let i = 0; i < out.length; i += FRAME) queue.push({ pcm: Buffer.concat([out.subarray(i, i + FRAME), Buffer.alloc(Math.max(0, FRAME - (out.length - i)))]) });
  } else if (m.event === "checkpoint" || m.event === "mark") queue.push({ mark: m.name ?? m.mark.name });
  else if (m.event === "clearAudio" || m.event === "clear") { console.log(`${at()}s  companion stops${stopAsked ? `, ${Date.now() - stopAsked} ms after she started talking` : ""}`); queue = []; cleared = true; }
  else if (m.event === "stop") ws.close();
});
let step = 0, speaking: Buffer | null = null, offset = 0;
const finished = new Promise<void>((done) => {
  const start = Date.now(); let n = 0;
  const timer = setInterval(() => {
    while (Date.now() - start >= n * 20) {
      n++;
      while (queue[0]?.mark) { const name = queue.shift()!.mark; ws.send(JSON.stringify(EXOTEL ? { event: "mark", mark: { name } } : { event: "playedStream", name })); }
      const theirs = queue.shift()?.pcm;
      if (theirs && !playing) { playing = true; spokeAt = Date.now(); console.log(`${at()}s  companion speaks${stopAsked ? `, ${spokeAt - quietAt} ms after her last word` : `, ${spokeAt - began} ms after she picked up`}`); }
      if (!theirs && playing) { playing = false; quietAt = Date.now(); if (!cleared) endedAt = quietAt; cleared = false; }
      const next = SCRIPT[step];
      if (!speaking && next && (next.over ? playing && Date.now() - spokeAt > next.over * 1000 : !playing && endedAt > stopAsked && Date.now() - quietAt > 900)) {
        speaking = voices[step++]!; offset = 0; stopAsked = Date.now(); console.log(`${at()}s  Amma: ${next.text}`);
      }
      let mine = Buffer.alloc(FRAME);
      if (speaking) { mine = Buffer.concat([speaking.subarray(offset, offset + FRAME), Buffer.alloc(Math.max(0, FRAME - (speaking.length - offset)))]); offset += FRAME; if (offset >= speaking.length) { speaking = null; quietAt = Date.now(); } }
      if (ws.readyState === ws.OPEN) ws.send(JSON.stringify({ event: "media", media: { payload: mine.toString("base64") } }));
      left.push(mine); right.push(theirs ?? Buffer.alloc(FRAME));
    }
    const over = !next() && !speaking && !playing && endedAt > stopAsked && Date.now() - quietAt > 1500;
    if (over || ws.readyState !== ws.OPEN || Date.now() - start > 100_000) { clearInterval(timer); done(); }
  }, 5);
});
const next = () => SCRIPT[step];
await finished;
ws.close();
console.log(`${at()}s  she hangs up`);
let state = await api<{ stage: string; callId: string | null }>("GET", "/parents/sunita/phone");
for (let i = 0; i < 80 && state.stage !== "done" && state.stage !== "failed"; i++) { await wait(500); state = await api("GET", "/parents/sunita/phone"); }
const page = await api<{ turns: { role: string; text: string; english: string; telemetry: { product: string; latencyMs: number }[] }[]; alerts: { title: string; severity: string }[]; call: { extraction: { summary: string } } }>("GET", `/calls/${state.callId}`);
console.log("\nOn record:"); for (const t of page.turns) console.log(`  ${t.role === "parent" ? "Amma     " : "Companion"} ${t.text}\n            ${t.english}\n            ${t.telemetry.map((m) => `${m.product} ${m.latencyMs} ms`).join(", ")}`);
console.log("\nAlerts:", page.alerts.map((a) => `${a.title} (${a.severity})`).join(", ") || "none", "\nWrite-up:", page.call.extraction.summary);
// Amma in the left ear, the companion in the right.
const both = Buffer.alloc(left.length * FRAME * 2);
for (const [f, l] of left.entries()) for (let i = 0; i < FRAME / 2; i++) { both.writeInt16LE(l.readInt16LE(i * 2), (f * FRAME + i * 2) * 2); both.writeInt16LE(right[f]!.readInt16LE(i * 2), (f * FRAME + i * 2) * 2 + 2); }
const wav = Buffer.from(wavOf(both, RATE)); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(RATE * 4, 28); wav.writeUInt16LE(4, 32);
const out = resolve(ROOT, process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "data/phone-rehearsal.wav");
writeFileSync(out, wav);
console.log("\nRecording:", out);
vobiz.close(); server.kill();
process.exit(state.stage === "done" ? 0 : 1);
