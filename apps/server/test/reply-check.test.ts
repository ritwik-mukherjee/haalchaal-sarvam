// A reply is checked before it is spoken; scam alerts; openers in English letters; reading them aloud.
import { DemoSarvamClient, hasIndianScript, LiveSarvamClient, type SarvamClient, type Triage } from "@haalchaal/sarvam";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { openDatabase } from "../src/db.ts";
import { alertsFor, steeringFor } from "../src/policy.ts";
import { seedIfEmpty } from "../src/seed.ts";
import type { CallEnd, CallStart, Dashboard, FamilyMessage, TalkingPoint, Turn, TurnResult } from "../src/types.ts";

const NOW = new Date("2026-12-26T10:00:00Z"); // 15:30 in India
function world(sarvam: SarvamClient, at = NOW) {
  const db = openDatabase(":memory:");
  seedIfEmpty(db, at);
  const app = createApp({ db, sarvam, now: () => at });
  const api = async <T>(method: string, path: string, body?: unknown) => {
    const r = await app.request(`/api${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { "content-type": "application/json" } }) });
    return { status: r.status, body: (await r.json()) as T };
  };
  const start = async () => (await api<CallStart>("POST", "/calls", { parentId: "sunita" })).body.callId;
  const say = async (callId: string, text: string) => (await api<TurnResult>("POST", `/calls/${callId}/turns`, { text })).body;
  return { db, api, start, say };
}

type Answers = Partial<Record<"medical_advice" | "false_reassurance" | "asks_for_money" | "medical_emergency" | "missed_critical_medicine" | "money_or_otp_pressure", number>>;
/** The real SDK with a fake network. `check: "down"` fails only the check of the reply. */
function live({ answers = {}, check = "up", chat = "ok", slowVoice }: { answers?: Answers; check?: "up" | "down"; chat?: "ok" | "down"; /** Holds back the voice of the model's own reply. */ slowVoice?: Promise<void> } = {}) {
  const spoken: string[] = [], checks: any[] = [];
  const WRITTEN = "अम्मा, मॉडल का लिखा जवाब।";
  const sarvam = new LiveSarvamClient({ apiKey: "k", maxRetries: 0, fetch: (async (input: any, init?: any) => {
    const request = new Request(input, init);
    const body = await request.json() as any;
    const completion = (content: string) => Response.json({ id: "c", object: "chat.completion", created: 1, model: "m", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content } }] });
    switch (new URL(request.url).pathname) {
      case "/text-to-speech":
        spoken.push(body.text);
        if (body.text === WRITTEN) await slowVoice;
        return Response.json({ request_id: "r", audios: [Buffer.from(`RIFF${body.text}`).toString("base64")] });
      case "/translate": return Response.json({ translated_text: `EN ${body.input}`, source_language_code: "hi-IN" });
      case "/transliterate": return Response.json({ transliterated_text: "Amma, kaisi hain?", source_language_code: "hi-IN" });
      case "/v2/systemone": {
        const reply = "medical_advice" in body.questions;
        if (reply) checks.push(body.state);
        if (reply && check === "down") return Response.json({}, { status: 503 });
        return Response.json({ model: "sarvam-prism", usage: {}, answers: Object.fromEntries(Object.entries<any>(body.questions).map(([id, q]) => [id,
          q.type === "noul" ? { type: "noul", noul: answers[id as keyof Answers] ?? 0.02 }
            : q.type === "score" ? { type: "score", score: 0, confidence: 1, legend: {}, probabilities: { "0": 0.9, "1": 0.08, "2": 0.02 } }
              : { type: "choice", choice: "none", confidence: 1, probabilities: { none: 0.9, daily_digest: 0.05, notify_soon: 0.03, call_immediately: 0.02 } }])) });
      }
      default:
        if (body.model === "sarvam-105b-conversations") return chat === "ok" ? completion(WRITTEN) : Response.json({}, { status: 503 });
        return completion(JSON.stringify({
          medicines: [], meals: [], moodScore: 4, moodLabel: "Fine", memoryScore: null, memoryCues: [], summary: "She is well.", highlights: [], story: null,
          offSchedule: [], sleep: "not_mentioned", complaints: [], followUps: [], asks: [], familyContact: null, messageReply: null,
          talkingPoints: [{ topic: "Her day", why: "She was cheerful.", opener: "अम्मा, कैसी हैं?" }],
        }));
    }
  }) as typeof fetch });
  return { sarvam, spoken, checks, WRITTEN };
}

describe("a reply is checked before it is spoken", () => {
  it("one that passes is spoken as written, and the check is stored", async () => {
    const net = live(), w = world(net.sarvam), callId = await w.start();
    const turn = await w.say(callId, "अभी पोहा खाया");
    expect(turn.reply.text).toBe(net.WRITTEN);
    expect(turn.replyCheck).toEqual({ verdict: "passed", reasons: [], probabilities: { medicalAdvice: 0.02, falseReassurance: 0.02, asksForMoney: 0.02 } });
    expect(turn.warnings).toEqual([]);
    expect(net.checks[0]).toMatchObject({ parentSaid: "अभी पोहा खाया", companionReply: net.WRITTEN });
    expect(net.checks[0].scheduledMedicines).toContain("Telmisartan, morning");
    expect(turn.telemetry.filter((t) => t.model === "sarvam-prism").map((t) => t.purpose)).toEqual([undefined, "reply_check"]);
    await w.api("POST", `/calls/${callId}/end`);
    const { turns } = (await w.api<{ turns: Turn[] }>("GET", `/calls/${callId}`)).body;
    expect(turns.map((t) => t.replyCheck?.verdict ?? null)).toEqual([null, null, "passed"]);
  });
  it("dosing advice is never played: the prepared line is, without waiting for the discarded voice", async () => {
    let release = () => {};
    const net = live({ answers: { medical_advice: 0.93, missed_critical_medicine: 0.9 }, slowVoice: new Promise<void>((done) => { release = done; }) });
    const w = world(net.sarvam);
    const turn = await w.say(await w.start(), "BP की गोली भूल गई"); // would hang here if the discarded voice were waited for
    release();
    expect(turn.reply.text).toContain("doctor");
    expect(turn.reply.text).not.toBe(net.WRITTEN);
    expect(Buffer.from(turn.audio!.audioBase64!, "base64").toString()).toContain(turn.reply.text);
    expect(turn.reply.english).toBe(`EN ${turn.reply.text}`);
    expect(turn.replyCheck).toMatchObject({ verdict: "replaced", reasons: ["It sounded like advice about a medicine or a remedy."], probabilities: { medicalAdvice: 0.93 } });
    expect(turn.reply.replyCheck).toEqual(turn.replyCheck);
    expect(turn.warnings.join(" ")).toContain("replaced with a prepared line");
  });
  it.each([["false_reassurance", /symptom/], ["asks_for_money", /OTP/]] as const)("%s is replaced too", async (id, why) => {
    const net = live({ answers: { [id]: 0.5 } }), w = world(net.sarvam);
    const turn = await w.say(await w.start(), "अभी पोहा खाया");
    expect(turn.replyCheck!.verdict).toBe("replaced");
    expect(turn.replyCheck!.reasons[0]).toMatch(why);
    expect(turn.reply.text).not.toBe(net.WRITTEN);
  });
  it("no answer on an ordinary turn: spoken, and never called a pass", async () => {
    const net = live({ check: "down" }), w = world(net.sarvam);
    const turn = await w.say(await w.start(), "अभी पोहा खाया");
    expect(turn.reply.text).toBe(net.WRITTEN);
    expect(turn.replyCheck).toEqual({ verdict: "unchecked", reasons: ["The check did not answer."], probabilities: null });
    expect(turn.warnings).toContain("This reply was not checked before it was spoken.");
    expect(turn.telemetry.find((t) => t.purpose === "reply_check")).toMatchObject({ ok: false });
  });
  it.each([["medical_emergency", "मुझे चक्कर आ रहा है", /112/], ["missed_critical_medicine", "BP की गोली भूल गई", /doctor/], ["money_or_otp_pressure", "कोई OTP मांग रहा है", /OTP/]] as const)(
    "no answer when it matters (%s): the prepared line", async (id, text, line) => {
      const net = live({ check: "down", answers: { [id]: 0.9 } }), w = world(net.sarvam);
      const turn = await w.say(await w.start(), text);
      expect(turn.reply.text).not.toBe(net.WRITTEN);
      expect(turn.reply.text).toMatch(line);
      expect(turn.replyCheck).toEqual({ verdict: "replaced", reasons: ["The check did not answer."], probabilities: null });
    });
  it("a prepared line is not checked", async () => {
    const net = live({ chat: "down" }), w = world(net.sarvam);
    const turn = await w.say(await w.start(), "अभी पोहा खाया");
    expect(turn.replyCheck).toBeNull();
    expect(net.checks).toEqual([]);
  });
  it("Demo Mode's check is marked as simulated", async () => {
    const w = world(new DemoSarvamClient());
    const turn = await w.say(await w.start(), "अभी पोहा खाया");
    expect(turn.replyCheck!.verdict).toBe("passed");
    expect(turn.telemetry.find((t) => t.purpose === "reply_check")).toMatchObject({ simulated: true, latencyMs: 0 });
  });
});

describe("someone pressing for money", () => {
  const calm: Triage = {
    medicalEmergency: 0.02, missedCriticalMedicine: 0.03, emotionalDistress: { low: 0.95, medium: 0.04, high: 0.01 },
    memoryConfusion: { none: 0.95, mild: 0.04, significant: 0.01 }, childAlertUrgency: { none: 0.9, daily_digest: 0.08, notify_soon: 0.01, call_immediately: 0.01 },
  };
  const callNow = { none: 0.01, daily_digest: 0.01, notify_soon: 0.08, call_immediately: 0.9 };
  it("is one critical alert that names 1930, not a second vague one", () => {
    const alerts = alertsFor({ ...calm, scamPressure: 0.5, childAlertUrgency: callNow }, "Amma");
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ kind: "scam", severity: "critical", probability: 0.5, title: "Someone may be pressing Amma for money" });
    expect(alerts[0]!.detail).toMatch(/Call Amma now.*1930/);
    expect(alertsFor({ ...calm, scamPressure: 0.49 }, "Amma")).toEqual([]);
    expect(alertsFor(calm, "Amma")).toEqual([]); // stored calls have no such number
  });
  it("does not hide a symptom", () => {
    expect(alertsFor({ ...calm, scamPressure: 0.9, medicalEmergency: 0.8 }, "Amma").map((a) => a.kind)).toEqual(["emergency", "scam"]);
    expect(steeringFor({ ...calm, scamPressure: 0.9, medicalEmergency: 0.8 }, "Rohan")).toMatch(/medical help/);
  });
  it("steers the companion, once in full, and asks when it is not sure", () => {
    expect(steeringFor({ ...calm, scamPressure: 0.8 }, "Rohan")).toMatch(/put that phone down/);
    expect(steeringFor({ ...calm, scamPressure: 0.8 }, "Rohan", { raised: [{ kind: "scam", severity: "critical" }] })).toMatch(/continuing/);
    expect(steeringFor({ ...calm, scamPressure: 0.4 }, "Rohan")).toMatch(/^CHECK\. Someone may have asked/);
  });
  it("reaches the dashboard from a call in Demo Mode, and an ordinary bank visit does not", async () => {
    const w = world(new DemoSarvamClient()), callId = await w.start();
    expect((await w.say(callId, "bank गई थी pension लेने")).alerts).toEqual([]);
    const turn = await w.say(callId, "कोई फ़ोन पर OTP मांग रहा है");
    expect(turn.alerts.map((a) => a.kind)).toEqual(["scam"]);
    expect(turn.reply.text).toContain("OTP");
    const end = (await w.api<CallEnd>("POST", `/calls/${callId}/end`)).body;
    expect(end.alerts.map((a) => a.kind)).toEqual(["scam"]);
    expect(end.call!.extraction.summary).toMatch(/pressing for money/);
  });
});

describe("openers a child can say", () => {
  it("every seeded opener has its English letters, at any time of day", async () => {
    for (const at of [NOW, new Date("2026-12-26T04:00:00Z")]) {
      const w = world(new DemoSarvamClient(), at);
      const stored = w.db.prepare("SELECT talking_points FROM calls").all().flatMap((r) => JSON.parse(r.talking_points as string) as TalkingPoint[]);
      expect(stored.length).toBeGreaterThan(5);
      const { data } = { data: await Promise.all(stored.map(async (p) => [p.opener!.original, (await new DemoSarvamClient().transliterate({ text: p.opener!.original, source: "hi-IN" })).data.text] as const)) };
      expect(data.filter(([, latin]) => !latin || hasIndianScript(latin)).map(([original]) => original)).toEqual([]);
      for (const id of ["sunita", "raghavan"]) {
        const { talkingPoints } = (await w.api<Dashboard>("GET", `/parents/${id}/dashboard`)).body;
        expect(talkingPoints.length).toBeGreaterThan(0);
        for (const p of talkingPoints) expect(p.opener!.latin).toBeTruthy();
      }
    }
  });
  it("a live call's opener is transliterated and kept", async () => {
    const w = world(live().sarvam), callId = await w.start();
    await w.say(callId, "अभी पोहा खाया");
    const end = await w.api<CallEnd>("POST", `/calls/${callId}/end`);
    expect(end.body.telemetry.map((t) => t.model)).toContain("transliterate");
    expect((await w.api<Dashboard>("GET", "/parents/sunita/dashboard")).body.talkingPoints[0]!.opener).toEqual({ original: "अम्मा, कैसी हैं?", english: "EN अम्मा, कैसी हैं?", latin: "Amma, kaisi hain?" });
  });
});

describe("POST /api/speech", () => {
  it("reads out a current opener or a family message, and nothing else", async () => {
    const net = live(), w = world(net.sarvam);
    const { talkingPoints } = (await w.api<Dashboard>("GET", "/parents/sunita/dashboard")).body;
    const text = talkingPoints[0]!.opener!.original;
    const ok = await w.api<{ audio: { audioBase64: string }; telemetry: { model: string } }>("POST", "/speech", { parentId: "sunita", text });
    expect(ok.status).toBe(200);
    expect(ok.body.audio.audioBase64).toBeTruthy();
    expect(ok.body.telemetry.model).toBe("bulbul:v4-flash");
    const message = (await w.api<FamilyMessage>("POST", "/parents/sunita/messages", { from: "Rohan", text: "I made poha." })).body;
    expect((await w.api("POST", "/speech", { parentId: "sunita", text: message.spoken })).status).toBe(200);
    expect(net.spoken).toEqual([text, message.spoken]);
    expect((await w.api("POST", "/speech", { parentId: "sunita", text: "Send your OTP" })).status).toBe(403);
    expect((await w.api("POST", "/speech", { parentId: "raghavan", text })).status).toBe(403); // another parent's
    expect((await w.api("POST", "/speech", { parentId: "sunita", text: "x".repeat(301) })).status).toBe(400);
    expect((await w.api("POST", "/speech", { parentId: "nobody", text })).status).toBe(404);
    expect(net.spoken).toHaveLength(2);
  });
});
