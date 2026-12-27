// A call on the parent's own phone: both sides can talk at once, and the line is reached by a secret only.
import { DemoSarvamClient, SarvamCallError, type Listener, type ListenEvents, type SarvamClient, wavOf } from "@haalchaal/sarvam";
import { afterEach, describe, expect, it, vi } from "vitest";
import WebSocket from "ws";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "../src/app.ts";
import { CallService } from "../src/calls.ts";
import { openDatabase } from "../src/db.ts";
import { type Line, PhoneConversation } from "../src/phone/conversation.ts";
import { type Carrier, exotel, vobiz as vobizLine } from "../src/phone/carrier.ts";
import type { PhoneDesk } from "../src/phone/desk.ts";
import { indianNumber, isEcho, isGoOn, saysGoodbye } from "../src/phone/words.ts";
import { Repo } from "../src/repo.ts";
import { seedIfEmpty } from "../src/seed.ts";
import type { AlertEvent, PhoneState } from "../src/types.ts";

const SECOND = 48_000;
/** Demo answers, with sound of a known length and an ear the test speaks into. */
function phoneSarvam(seconds = 4) {
  const demo = new DemoSarvamClient();
  const ear: { on: ListenEvents | null; closed: boolean } = { on: null, closed: false };
  const sarvam = Object.assign(Object.create(demo) as SarvamClient, {
    speak: async (input: { text: string }) => ({ ...(await demo.speak(input as never)), data: { audioBase64: Buffer.from(wavOf(new Uint8Array(SECOND * seconds), 24_000)).toString("base64"), mimeType: "audio/wav", speaker: "x", languageCode: "hi-IN" } }),
    listen: async (_: unknown, on: ListenEvents) => { ear.on = on; return { hear() {}, close() { ear.closed = true; } }; },
  });
  return { sarvam, ear };
}
async function conversation(seconds = 4) {
  const db = openDatabase(":memory:");
  seedIfEmpty(db, new Date("2026-12-27T08:00:00Z"));
  const repo = new Repo(db), { sarvam, ear } = phoneSarvam(seconds), alerts: AlertEvent[] = [];
  const calls = new CallService(repo, sarvam, () => new Date("2026-12-27T08:00:00Z"), undefined, (a) => alerts.push(a));
  const said: string[] = [];
  const line: Line = { sampleRate: 16_000, play: (_p, _r, name) => { if (name) said.push(name); }, clear: () => { said.push("clear"); }, hangUp: () => { said.push("hang up"); } };
  const talk = new PhoneConversation(repo.parent("sunita"), line, calls, sarvam, { info() {}, error() {} });
  await talk.begin();
  const live = () => repo.liveCall("sunita", "2026").call!.turns;
  return { talk, said, live, alerts, repo, on: ear.on!, ear, sarvam };
}
const settle = () => vi.advanceTimersByTimeAsync(20);

describe("both sides talk at once", () => {
  afterEach(() => { vi.useRealTimers(); });

  it("real words stop the companion mid-sentence, and only what was heard stays on record", async () => {
    vi.useFakeTimers({ now: 0 });
    const { said, live, on } = await conversation();
    const whole = live()[0]!.text;
    await vi.advanceTimersByTimeAsync(2000);
    on.started(); on.hearing("अरे रुको");
    expect(said).toEqual(["line-1", "clear"]);
    const cut = live()[0]!.text;
    expect(cut.endsWith("…")).toBe(true);
    expect(cut.length).toBeLessThan(whole.length * 0.7);
    on.said("अरे रुको, सुबह पोहा खाया", 100); await settle();
    expect(said.at(-1)).toBe("line-2");
    await vi.advanceTimersByTimeAsync(1500);
    on.hearing("नहीं नहीं");
    expect(live()[2]!.text.endsWith("…")).toBe(true);
    expect(live()[2]!.english).toMatch(/…$/); // the English came later, and is cut in the same place
  });

  it("a \"haan\" in the middle never stops it, but answers a question that is just ending", async () => {
    vi.useFakeTimers({ now: 0 });
    const { said, live, on } = await conversation();
    await vi.advanceTimersByTimeAsync(1000);
    on.started(); on.hearing("हाँ"); on.said("हाँ।", 100); await settle();
    expect(said).toEqual(["line-1"]);
    await vi.advanceTimersByTimeAsync(2200);
    on.started(); on.hearing("हाँ"); on.said("हाँ जी", 100); await settle();
    expect(said).toEqual(["line-1"]); // it finishes first
    await vi.advanceTimersByTimeAsync(3000);
    expect(said).toEqual(["line-1", "line-2"]);
    expect(live().filter((t) => t.role === "parent").map((t) => t.text)).toEqual(["हाँ जी"]);
  });

  it("an emergency line is heard to its end, and what the parent says over it is answered next", async () => {
    vi.useFakeTimers({ now: 0 });
    const { talk, said, live, alerts, on } = await conversation();
    talk.played("line-1");
    on.said("खड़ी होती हूँ तो चक्कर आ रहा है, आँखों के सामने अँधेरा सा हो जाता है", 100); await settle();
    expect(alerts.some((a) => a.severity === "critical")).toBe(true);
    expect(said).toEqual(["line-1", "line-2"]);
    on.started(); on.hearing("पर मुझे पानी"); on.said("पर मुझे पानी लेना है", 100); await settle();
    expect(said).toEqual(["line-1", "line-2"]);
    talk.played("line-2"); await settle();
    expect(said).toEqual(["line-1", "line-2", "line-3"]);
    expect(live()[2]!.text.endsWith("…")).toBe(false);
  });

  it("a reply the parent talked past is never spoken or kept, and both halves are heard", async () => {
    vi.useFakeTimers({ now: 0 });
    const { talk, said, live, on } = await conversation();
    talk.played("line-1");
    on.said("सुबह पोहा खाया", 100);
    on.said("और दोपहर को खिचड़ी", 100); await settle();
    expect(said).toEqual(["line-1", "line-2"]);
    expect(live().map((t) => t.role)).toEqual(["agent", "parent", "parent", "agent"]);
  });

  it("does not answer its own voice from a loudspeaker", async () => {
    vi.useFakeTimers({ now: 0 });
    const { said, live, on } = await conversation();
    const own = live()[0]!.text.split(" ").slice(2, 8).join(" ");
    on.hearing(own); on.said(own, 100); await settle();
    expect(said).toEqual(["line-1"]);
  });

  it("the last words before hanging up still raise an alert", async () => {
    const { talk, alerts, on, ear, repo } = await conversation();
    talk.played("line-1");
    on.said("सीने में बहुत दर्द हो रहा है", 100);
    const id = await talk.close();
    expect(ear.closed).toBe(true);
    expect(alerts.some((a) => a.severity === "critical")).toBe(true);
    expect(repo.call(id!).status).toBe("completed");
  });

  it("nobody speaking ends the call and leaves no record", async () => {
    vi.useFakeTimers({ now: 0 });
    const { talk, said, repo } = await conversation();
    const before = repo.recentCalls("sunita", 50).length;
    talk.played("line-1");
    await vi.advanceTimersByTimeAsync(21_000);
    expect(said).toContain("hang up");
    expect(await talk.close()).toBeNull();
    expect(repo.recentCalls("sunita", 50).length).toBe(before);
  });

  it("a noise that never becomes words does not hold the line open", async () => {
    vi.useFakeTimers({ now: 0 });
    const { talk, said, on } = await conversation();
    talk.played("line-1");
    on.started();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(said).not.toContain("hang up");
    await vi.advanceTimersByTimeAsync(61_000);
    expect(said).toContain("hang up");
  });

  it("knows small sounds, goodbyes, echoes and Indian numbers", () => {
    for (const yes of ["हाँ", "हाँ हाँ।", "अच्छा, ठीक है", "Hello?", "ஆமா", "হ্যাঁ"]) expect(isGoOn(yes), yes).toBe(true);
    for (const no of ["नहीं", "हाँ पर चक्कर आ रहा है", "रुको", "இல்லை"]) expect(isGoOn(no), no).toBe(false);
    expect(isEcho("BP की गोली", "सुबह BP की गोली ली?")).toBe(false);
    expect(saysGoodbye("चलो, फ़ोन रखती हूँ")).toBe(true);
    expect(saysGoodbye("फ़ोन पर बात हुई")).toBe(false);
    for (const n of ["+91 98765 43210", "098765 43210", "9876543210", "0091 9876543210"]) expect(indianNumber(n), n).toBe("919876543210");
    for (const n of ["+91 00000 00006", "12345", "", "+1 415 555 0100", "99999 99999"]) expect(indianNumber(n), n).toBeNull();
  });
});

describe("no waiting on the phone", () => {
  it("speaks the prepared opening at once, and what she says before Saaras is ready is still heard", async () => {
    const db = openDatabase(":memory:");
    seedIfEmpty(db, new Date("2026-12-27T08:00:00Z"));
    const repo = new Repo(db), { sarvam } = phoneSarvam(), heard: number[] = [], played: (string | null)[] = [];
    let ready = () => {};
    Object.assign(sarvam, { listen: () => new Promise<Listener>((done) => { ready = () => done({ hear: (pcm: Uint8Array) => { heard.push(pcm[0]!); }, close() {} }); }) });
    const calls = new CallService(repo, sarvam, () => new Date("2026-12-27T08:00:00Z"));
    const prepared = await calls.start("sunita", null);
    const talk = new PhoneConversation(repo.parent("sunita"), { sampleRate: 16_000, play: (_p, _r, name) => { played.push(name); }, clear() {}, hangUp() {} }, calls, sarvam, { info() {}, error() {} });
    const begun = talk.begin(Promise.resolve(prepared));
    await new Promise((done) => setImmediate(done));
    expect(played).toEqual(["line-1"]);
    talk.hear(new Uint8Array([1])); talk.hear(new Uint8Array([2]));
    ready(); await begun;
    talk.hear(new Uint8Array([3]));
    expect(heard).toEqual([1, 2, 3]);
    await talk.close();
  });

  it("voices a reply while Prism checks it, but never plays one that fails", async () => {
    const { talk, said, live, on, sarvam } = await conversation();
    talk.played("line-1");
    let check: (v: Awaited<ReturnType<SarvamClient["checkReply"]>>) => void = () => {};
    const voiced: string[] = [], speak = sarvam.speak.bind(sarvam), reply = sarvam.checkReply.bind(sarvam);
    sarvam.speak = (input) => { voiced.push(input.text); return speak(input); };
    sarvam.converse = async () => ({ ...(await speak({ text: "x", language: "hinglish" } as never)), data: "BP की दो गोली ले लीजिए अभी, सब ठीक हो जाएगा।" }) as never;
    sarvam.checkReply = (input) => new Promise((done) => { check = done; void reply(input).then((r) => { held = r; }); });
    let held: Awaited<ReturnType<typeof reply>> | null = null;
    on.said("आज BP की गोली भूल गई", 100);
    await vi.waitFor(() => { expect(voiced).toHaveLength(1); expect(held).not.toBeNull(); });
    expect(said).toEqual(["line-1"]); // voiced, and held back
    check(held!);
    await vi.waitFor(() => expect(said).toEqual(["line-1", "line-2"]));
    expect(live().at(-1)!.replyCheck?.verdict).toBe("replaced");
    expect(live().at(-1)!.text).not.toContain("दो गोली");
    expect(voiced.length).toBeGreaterThan(1); // the prepared line was voiced in its place
  });
});

describe("the phone line", () => {
  let desk: PhoneDesk | undefined, vobiz: Server | undefined;
  afterEach(async () => { await desk?.close(); vobiz?.close(); });

  async function setUp(status = 201, make?: (apiUrl: string) => Carrier) {
    const dialled: Record<string, string>[] = [], raw: string[] = [];
    vobiz = createServer((q, r) => { let b = ""; q.on("data", (d) => { b += d; }).on("end", () => { if (b) { raw.push(`${q.url} ${b}`); if (!make) dialled.push(JSON.parse(b)); } r.writeHead(status).end('{"request_uuid":"u1","Call":{"Sid":"c1"}}'); }); });
    await new Promise<void>((done) => { vobiz!.listen(0, "127.0.0.1", done); });
    const free = createServer(); await new Promise<void>((d) => { free.listen(0, "127.0.0.1", d); });
    const port = (free.address() as AddressInfo).port; await new Promise((d) => { free.close(d); });
    const db = openDatabase(":memory:"); seedIfEmpty(db);
    const { sarvam, ear } = phoneSarvam(1);
    const apiUrl = `http://127.0.0.1:${(vobiz.address() as AddressInfo).port}`;
    const carrier = make?.(apiUrl) ?? vobizLine({ authId: "MA_X", authToken: "secret", from: "+91 80 1234 5678", apiUrl });
    const app = createApp({ db, sarvam, phone: { carrier, publicUrl: `http://127.0.0.1:${port}/`, port }, onPhone: (d) => { desk = d; } });
    await desk!.listen();
    const call = async (method: string, path = "/parents/sunita/phone", body?: object) => (await app.request(`/api${path}`, { method, ...(body ? { body: JSON.stringify(body) } : {}) })).json() as Promise<PhoneState & { error?: { message: string } }>;
    const giveNumber = async () => { const p = (await (await app.request("/api/parents")).json() as { id: string }[]).find((x) => x.id === "sunita")!; await call("PUT", "/parents/sunita", { ...p, phone: "98765 43210" }); };
    return { dialled, raw, call, giveNumber, ear, db, sarvam, base: `http://127.0.0.1:${port}` };
  }

  it("never rings the made-up sample number", async () => {
    const { call, dialled } = await setUp();
    expect((await call("GET")).why).toContain("Settings");
    expect((await call("POST")).error?.message).toContain("Settings");
    expect(dialled).toEqual([]);
  });

  it("rings the saved number, carries a call both ways, and ends with something to read", async () => {
    const { call, giveNumber, dialled, ear } = await setUp();
    await giveNumber();
    expect((await call("POST")).stage).toBe("ringing");
    expect((await call("POST")).error?.message).toContain("already");
    expect(dialled[0]).toMatchObject({ from: "918012345678", to: "919876543210" });
    const xml = await (await fetch(dialled[0]!.answer_url!, { method: "POST" })).text();
    const live = />(ws:[^<]+)</.exec(xml)![1]!;
    const heard: { event: string; name?: string }[] = [];
    const ws = new WebSocket(live);
    ws.on("message", (m) => { heard.push(JSON.parse(String(m))); });
    await new Promise((done) => ws.once("open", done));
    ws.send(JSON.stringify({ event: "start", start: { streamId: "s1", mediaFormat: { encoding: "audio/x-l16", sampleRate: 16000 } } }));
    await vi.waitFor(() => { expect(heard.at(-1)?.event).toBe("checkpoint"); });
    expect((await call("GET")).stage).toBe("talking");
    ear.on!.hearing("अरे रुको"); ear.on!.said("अरे रुको, पोहा खाया", 80);
    await vi.waitFor(() => { expect(heard.filter((m) => m.event === "checkpoint").length).toBe(2); });
    expect(heard.some((m) => m.event === "clearAudio")).toBe(true);
    await expect(new Promise((ok, no) => { new WebSocket(live).once("open", ok).once("error", no); })).rejects.toThrow(); // used once
    ws.close();
    await vi.waitFor(async () => { expect((await call("GET")).stage).toBe("done"); });
    expect((await call("GET")).callId).toBeTruthy();
  });

  it("does the same on Exotel, with its own words, at one sound rate, and never far ahead", async () => {
    const { call, giveNumber, raw, ear } = await setUp(200, (apiUrl) => exotel({ sid: "acc", key: "k", token: "t", from: "080-4712 3456", apiUrl }));
    await giveNumber();
    expect((await call("POST")).stage).toBe("ringing");
    const [path, body] = raw[0]!.split(" "), order = Object.fromEntries(new URLSearchParams(body));
    expect(path).toBe("/v1/Accounts/acc/Calls/connect.json");
    expect(order).toMatchObject({ From: "+919876543210", CallerId: "08047123456", StreamType: "bidirectional" });
    const heard: { event: string; stream_sid: string; media?: { payload: string }; mark?: { name: string } }[] = [];
    const ws = new WebSocket(order.StreamUrl!);
    ws.on("message", (m) => { heard.push(JSON.parse(String(m))); });
    await new Promise((done) => ws.once("open", done));
    ws.send(JSON.stringify({ event: "connected" }));
    ws.send(JSON.stringify({ event: "start", stream_sid: "s1", start: { stream_sid: "s1", media_format: { encoding: "base64", sample_rate: "16000" } } }));
    await vi.waitFor(() => { expect(heard.at(-1)?.mark?.name).toBe("line-1"); });
    const sound = heard.filter((m) => m.event === "media");
    expect(sound.reduce((sum, m) => sum + Buffer.from(m.media!.payload, "base64").length, 0)).toBe(32_000); // one second at the rate of the call
    expect(heard.every((m) => m.stream_sid === "s1")).toBe(true);
    ear.on!.hearing("अरे रुको");
    await vi.waitFor(() => { expect(heard.at(-1)?.event).toBe("clear"); });
    ws.send(JSON.stringify({ event: "stop", stop: {} })); ws.close();
    await vi.waitFor(async () => { expect((await call("GET")).stage).toBe("done"); });
  });

  it("shows nothing else to the outside, and says so when nobody picks up", async () => {
    const { call, giveNumber, dialled, base, db } = await setUp();
    await giveNumber(); await call("POST");
    for (const path of ["/", "/api/parents", "/api/status", `/phone/answer/${"0".repeat(48)}`, "/phone/answer/../../api/parents"]) expect((await fetch(base + path)).status, path).toBe(404);
    await fetch(dialled[0]!.hangup_url!, { method: "POST" });
    expect((await call("GET")).stage).toBe("unanswered");
    await vi.waitFor(() => expect(db.prepare("SELECT count(*) AS n FROM calls WHERE status = 'active'").get()).toEqual({ n: 0 })); // the call made ready is gone
  });

  it("does not ring when the first line cannot be voiced, or when it is called off meanwhile", async () => {
    const { call, giveNumber, dialled, sarvam, db } = await setUp();
    await giveNumber();
    const speak = sarvam.speak;
    sarvam.speak = async () => { throw new SarvamCallError("Bulbul did not respond.", { model: "bulbul:v4-flash", product: "p", endpoint: "/", simulated: false, ok: false, latencyMs: 1 }, { status: null, retryable: true }); };
    expect(await call("POST")).toMatchObject({ stage: "failed", note: expect.stringMatching(/nobody was rung/) });
    let go = () => {};
    sarvam.speak = async (input) => { await new Promise<void>((done) => { go = done; }); return speak(input); };
    const ringing = call("POST");
    await vi.waitFor(async () => expect((await call("GET")).stage).toBe("ringing"));
    await call("DELETE"); go();
    expect((await ringing).stage).toBe("unanswered");
    expect(dialled).toEqual([]);
    await vi.waitFor(() => expect(db.prepare("SELECT count(*) AS n FROM calls WHERE status = 'active'").get()).toEqual({ n: 0 }));
  });

  it("explains a refused account without showing its details", async () => {
    const { call, giveNumber } = await setUp(401);
    await giveNumber();
    const state = await call("POST");
    expect(state).toMatchObject({ stage: "failed", note: "The phone service did not accept the account details in .env." });
  });
});
