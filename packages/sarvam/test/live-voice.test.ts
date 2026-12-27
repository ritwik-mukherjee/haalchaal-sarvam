// Voices, long text, long audio and timeouts, through the real SDK with a fake network.
import { afterEach, describe, expect, it, vi } from "vitest";
import { CallService } from "../../../apps/server/src/calls.ts";
import { openDatabase } from "../../../apps/server/src/db.ts";
import { Repo } from "../../../apps/server/src/repo.ts";
import { seedIfEmpty } from "../../../apps/server/src/seed.ts";
import { chunkText, joinBase64Wavs, joinWavs, LANGUAGE_IDS, LANGUAGES, LiveSarvamClient, pcmOf, SCENARIOS, wavSeconds } from "../src/index.ts";

function makeWav(seconds: number, { rate = 24000, extraChunk = false, streamed = false } = {}): Uint8Array {
  const pcm = Buffer.alloc(Math.round(seconds * rate) * 2, 7);
  const list = extraChunk ? Buffer.from([0x4c, 0x49, 0x53, 0x54, 5, 0, 0, 0, 1, 2, 3, 4, 5, 0]) : Buffer.alloc(0); // "LIST", odd size and a pad byte
  const head = Buffer.alloc(36);
  head.write("RIFF", 0); head.writeUInt32LE(36 + list.length + pcm.length, 4); head.write("WAVEfmt ", 8); head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34);
  const data = Buffer.alloc(8);
  data.write("data", 0); data.writeUInt32LE(streamed ? 0xffffffff : pcm.length, 4);
  return Buffer.concat([head, list, data, pcm]);
}
const base64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");
const seconds = (audio: string | null) => wavSeconds(Buffer.from(audio!, "base64"));

interface Spoken { text: string; speaker: string; language_code: string }
/** Bulbul and Saaras. One second of audio per request, unless the test says otherwise. */
function voices(answer: (body: Spoken) => [number, unknown] = () => [200, { request_id: "r", audios: [base64(makeWav(1))] }]) {
  const spoken: Spoken[] = [];
  let heard = 0;
  const network = async (input: unknown, init?: RequestInit) => {
    const request = new Request(input as string, init?.body instanceof ReadableStream ? { ...init, duplex: "half" } as RequestInit : init);
    if (new URL(request.url).pathname === "/speech-to-text") return Response.json({ request_id: "r", transcript: `part ${++heard}`, language_code: "mr-IN" });
    const body = await request.json() as Spoken;
    spoken.push(body);
    const [status, reply] = answer(body);
    return Response.json(reply, { status });
  };
  return { client: new LiveSarvamClient({ apiKey: "k", fetch: network as typeof fetch, maxRetries: 0 }), spoken, heard: () => heard };
}
const badSpeaker = [400, { error: { message: "Unknown speaker. Pick one of: a, b", code: "invalid_request_error" } }] as [number, unknown];
const good = [200, { request_id: "r", audios: [base64(makeWav(1))] }] as [number, unknown];

describe("wav helpers", () => {
  it("measures a clip whatever its header says", () => {
    expect(wavSeconds(makeWav(3.5))).toBeCloseTo(3.5);
    expect(wavSeconds(makeWav(2, { extraChunk: true }))).toBeCloseTo(2);
    expect(wavSeconds(makeWav(31, { streamed: true }))).toBeCloseTo(31);
    expect(wavSeconds(makeWav(1.25, { rate: 16000 }))).toBeCloseTo(1.25);
  });
  it("answers null for anything else, including a cut-off header", () => {
    expect(wavSeconds(new Uint8Array(100))).toBeNull();
    expect(wavSeconds(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]))).toBeNull();
    const cut = Buffer.alloc(44);
    cut.write("RIFF", 0); cut.write("WAVELIST", 8); cut.writeUInt32LE(12, 16); cut.write("fmt ", 32); cut.writeUInt32LE(16, 36);
    expect(wavSeconds(cut)).toBeNull();
  });
  it("joins clips and rewrites both sizes", () => {
    const joined = joinWavs([makeWav(4), makeWav(5.5, { extraChunk: true }), makeWav(2.25)]);
    expect(wavSeconds(joined)).toBeCloseTo(11.75);
    const view = new DataView(joined.buffer);
    expect(view.getUint32(4, true)).toBe(joined.length - 8);
    expect(view.getUint32(40, true)).toBe(joined.length - 44);
  });
  it("refuses mixed formats, and passes a single clip through", () => {
    expect(() => joinWavs([makeWav(1), makeWav(1, { rate: 16000 })])).toThrow();
    expect(() => joinWavs([])).toThrow();
    expect(joinBase64Wavs(["UklGRg=="])).toBe("UklGRg==");
  });
});

describe("the voice list", () => {
  it("gives Malayalam and Odia their own voices, and keeps the defaults saved parents rely on", () => {
    for (const { id } of LANGUAGES.malayalam.voices) expect(id).toContain("_ml_");
    for (const { id } of LANGUAGES.odia.voices) expect(id).toContain("_or_");
    expect(LANGUAGES.odia.code).toBe("od-IN");
    expect(LANGUAGES.tamil.voices[0].id).toBe("gokul_ta_narration");
    expect(LANGUAGES.telugu.voices[0].id).toBe("sravani_te_companion");
  });
  it("knows the gender of every new voice", () => {
    const gender = Object.fromEntries(LANGUAGE_IDS.flatMap((id) => LANGUAGES[id].voices.map((v) => [v.name, v.gender])));
    for (const name of ["Anagha", "Nimisha", "Rashmita", "Soumya", "Sravani", "Meenakshi"]) expect(gender[name], name).toBe("female");
    for (const name of ["Midhun", "Niranjan", "Charan"]) expect(gender[name], name).toBe("male");
  });
  it("has every scenario's parent voice", () => {
    for (const s of SCENARIOS) expect(LANGUAGES[s.language].voices.map((v) => v.id), s.id).toContain(s.parentVoice);
  });
});

describe("speak", () => {
  it("asks for small phone sound on a phone call, and hands it on as an ordinary clip", async () => {
    const asked: Record<string, unknown>[] = [];
    const { client } = voices((body) => { asked.push(body as never); return [200, { request_id: "r", audios: [base64(new Uint8Array([0xff, 0x80, 0x00, 0xf0]))] }]; });
    const { data } = await client.speak({ text: "नमस्ते", language: "hindi", forPhone: true });
    expect(asked[0]).toMatchObject({ speech_sample_rate: 8000, output_audio_codec: "mulaw" });
    const { pcm, sampleRate } = pcmOf(Buffer.from(data.audioBase64!, "base64"))!;
    expect(sampleRate).toBe(8000);
    expect([...new Int16Array(new Uint8Array(pcm).buffer)]).toEqual([0, 32124, -32124, 120]); // the values in the G.711 table
  });
  it("tries the language's other voices when one is refused, matching gender first, and reports the one used", async () => {
    const { client, spoken } = voices((b) => (b.speaker === "nimisha_ml_companion" ? good : badSpeaker));
    const { data } = await client.speak({ text: "നമസ്കാരം", language: "malayalam" });
    expect(spoken.map((s) => s.speaker)).toEqual(["anagha_ml_companion", "nimisha_ml_companion"]);
    expect(spoken[1]!.language_code).toBe("ml-IN");
    expect(data.speaker).toBe("nimisha_ml_companion");
  });
  it("ends with the Hindi companion voice, then gives up", async () => {
    const { client, spoken } = voices(() => badSpeaker);
    await expect(client.speak({ text: "ନମସ୍କାର", language: "odia" })).rejects.toMatchObject({ status: 400 });
    expect(spoken.map((s) => s.speaker)).toEqual(["rashmita_or_companion", "soumya_or_stories", "niranjan_or_companion", "roopa_hi_companion"]);
  });
  it("does not try other voices when a 400 is about something else", async () => {
    const { client, spoken } = voices(() => [400, { error: { message: "text is not valid", code: "x" } }]);
    await expect(client.speak({ text: "a", language: "hindi" })).rejects.toMatchObject({ status: 400 });
    expect(spoken).toHaveLength(1);
  });
  it("speaks all of a long text, in one voice, as one clip", async () => {
    const { client, spoken } = voices((b) => (b.speaker === "ishita_mr_conversational" ? badSpeaker : good));
    const text = "पाऊस पडला आणि सगळे भिजले. ".repeat(140).trim();
    const { data } = await client.speak({ text, language: "marathi" });
    const pieces = spoken.slice(1);
    expect(pieces.length).toBeGreaterThan(3);
    expect(pieces.map((s) => s.text).join(" ")).toBe(text);
    for (const s of pieces) expect(s.text.length).toBeLessThanOrEqual(800);
    expect(new Set(pieces.map((s) => s.speaker))).toEqual(new Set([data.speaker]));
    expect(seconds(data.audioBase64)).toBeCloseTo(pieces.length);
  });
  it.each(["", "  \n", "…"])("reports %j as nothing to read, without asking Sarvam", async (text) => {
    const { client, spoken } = voices();
    await expect(client.speak({ text, language: "hindi" })).rejects.toMatchObject({ message: expect.stringMatching(/nothing to read/i), retryable: false });
    expect(spoken).toHaveLength(0);
  });
  it("reuses a clip for the same voice, language and text, and says so", async () => {
    const { client, spoken } = voices();
    const first = await client.speak({ text: "नमस्ते", language: "hindi" });
    const again = await client.speak({ text: "नमस्ते", language: "hindi" });
    expect(spoken).toHaveLength(1);
    expect(again.data).toEqual(first.data);
    expect(first.telemetry.cached).toBeUndefined();
    expect(again.telemetry).toMatchObject({ model: "bulbul:v4-flash", ok: true, simulated: false, cached: true, latencyMs: 0 });
    await client.speak({ text: "नमस्ते", language: "hindi", speaker: "suman_hi_companion" });
    await client.speak({ text: "नमस्ते", language: "hinglish" });
    expect(spoken).toHaveLength(3);
  });
  it("keeps the 60 clips used most recently, and never a failure", async () => {
    const { client, spoken } = voices((b) => (b.text === "bad" ? [503, {}] : good));
    const say = (text: string) => client.speak({ text, language: "hindi" });
    for (let i = 0; i < 60; i++) await say(`line ${i}`);
    await say("line 0"); // used again, so line 1 is now the oldest
    await say("line 60");
    expect(spoken).toHaveLength(61);
    expect((await say("line 0")).telemetry.cached).toBe(true);
    expect((await say("line 1")).telemetry.cached).toBeUndefined();
    await say("bad").catch(() => {});
    await say("bad").catch(() => {});
    expect(spoken.filter((s) => s.text === "bad")).toHaveLength(2);
  });
});

describe("long audio", () => {
  it("refuses a WAV over 29.5 seconds before sending it", async () => {
    const { client, heard } = voices();
    const hear = (length: number) => client.transcribe({ audio: makeWav(length), mimeType: "audio/wav", language: "marathi" });
    await expect(hear(29.6)).rejects.toMatchObject({ message: expect.stringMatching(/longer than 30 seconds/), retryable: false });
    expect(heard()).toBe(0);
    expect((await hear(29.4)).data.transcript).toBe("part 1");
  });
  it("sends a long scenario line through in pieces and puts it back together", async () => {
    const line = SCENARIOS.find((s) => s.id === "monsoon-1972")!.lines[1]!.parent.text;
    const pieces = chunkText(line, 150);
    expect(pieces.join(" ")).toBe(line);
    const { client, spoken, heard } = voices();
    const now = new Date("2026-12-26T10:00:00Z");
    const db = openDatabase(":memory:");
    seedIfEmpty(db, now);
    const calls = new CallService(new Repo(db), client, () => now);
    const { callId } = await calls.start("sunita", "monsoon-1972");
    spoken.length = 0;
    const turn = await calls.takeTurn(callId, { kind: "scenario", line: 1 });
    expect(pieces).toHaveLength(3);
    expect(spoken.slice(0, 3).map((s) => s.text).sort()).toEqual([...pieces].sort());
    expect(new Set(spoken.slice(0, 3).map((s) => s.speaker))).toEqual(new Set(["rupali_mr_stories"]));
    expect(heard()).toBe(3);
    expect(turn.parent.text.split(" part ").length).toBe(3);
    expect(seconds(turn.parentAudio!.audioBase64)).toBeCloseTo(3);
    expect(turn.telemetry.slice(0, 6).map((t) => t.model)).toEqual(Array(3).fill(["bulbul:v4-flash", "saaras:v4"]).flat());
  });
});

describe("while the parent is waiting", () => {
  afterEach(() => { vi.useRealTimers(); });
  const chat = { system: "", language: "hindi" as const, names: { address: "", child: "" }, turns: [{ role: "parent" as const, text: "हाँ" }] };
  const steps: [string, number, (c: LiveSarvamClient) => Promise<unknown>][] = [
    ["converse", 12, (c) => c.converse(chat)],
    ["transcribe", 20, (c) => c.transcribe({ audio: new Uint8Array([1]), mimeType: "audio/webm", language: "hindi" })],
    ["translate", 8, (c) => c.translate({ text: "नमस्ते", source: "hi-IN", target: "mr-IN" })],
    ["speak", 11, (c) => c.speak({ text: "नमस्ते", language: "hindi" })],
  ];
  it.each(steps)("%s gives up after %i seconds, without a second try", async (_, limit, step) => {
    vi.useFakeTimers();
    let requests = 0;
    const silent = (_input: unknown, init?: RequestInit) => new Promise<Response>((_done, fail) => {
      requests++;
      init?.signal?.addEventListener("abort", () => fail(new DOMException("aborted", "AbortError")));
    });
    let outcome: unknown = "waiting";
    step(new LiveSarvamClient({ apiKey: "k", fetch: silent as typeof fetch })).then(() => { outcome = "answered"; }, (e) => { outcome = e; });
    await vi.advanceTimersByTimeAsync(limit * 1000 - 200);
    expect(requests).toBe(1);
    expect(outcome).toBe("waiting");
    await vi.advanceTimersByTimeAsync(400);
    expect(outcome).toMatchObject({ name: "SarvamCallError", retryable: true });
    expect(requests).toBe(1);
  });
  it("converse is not retried after an error, because the prepared line is the retry", async () => {
    let requests = 0;
    const down = async () => { requests++; return Response.json({}, { status: 503 }); };
    await expect(new LiveSarvamClient({ apiKey: "k", fetch: down as typeof fetch }).converse(chat)).rejects.toMatchObject({ status: 503 });
    expect(requests).toBe(1);
  });
});
