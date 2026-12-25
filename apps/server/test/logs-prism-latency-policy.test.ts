// server logs, the safety net when Prism does not answer, turn latency, and the alert policy.
import { DemoSarvamClient, LiveSarvamClient, SarvamCallError, type SarvamClient, type Triage } from "@haalchaal/sarvam";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { openDatabase } from "../src/db.ts";
import { alertsFor, steeringFor } from "../src/policy.ts";
import { seedIfEmpty } from "../src/seed.ts";
import type { CallEnd, CallStart, Dashboard, TurnResult } from "../src/types.ts";

const NOW = new Date("2026-12-26T10:00:00Z");
const down = (model: "sarvam-prism" | "sarvam-105b-conversations") =>
  new SarvamCallError(`${model} is down`, { model, product: model, endpoint: "/", latencyMs: 5, simulated: false, ok: false, error: "down" }, { retryable: true });

function world(sarvam: SarvamClient = new DemoSarvamClient()) {
  const db = openDatabase(":memory:");
  seedIfEmpty(db, NOW);
  const lines: string[] = [];
  const app = createApp({ db, sarvam, now: () => NOW, log: { info: (l) => lines.push(`info ${l}`), error: (l) => lines.push(`error ${l}`) } });
  const api = async <T>(method: string, path: string, body?: unknown) => {
    const r = await app.request(`/api${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { "content-type": "application/json" } }) });
    return { status: r.status, headers: r.headers, body: (await r.json()) as T };
  };
  const start = async () => (await api<CallStart>("POST", "/calls", { parentId: "sunita" })).body.callId;
  return { db, api, start, lines, dashboard: async () => (await api<Dashboard>("GET", "/parents/sunita/dashboard")).body };
}

describe("the terminal says what happened", () => {
  const chat = (content: string) => ({ id: "c", object: "chat.completion", created: 1, model: "m", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content } }] });
  const REASON = "Unsupported parameter: 'reasoning_effort' is not accepted together with response_format";
  const live = (reject: string) => new LiveSarvamClient({ apiKey: "k-secret", maxRetries: 0, fetch: (async (input: unknown, init?: RequestInit) => {
    const request = new Request(input as string, init);
    const body = await request.json() as { model: string };
    if (body.model === reject) return Response.json({ error: { message: REASON, code: "invalid_request_error" } }, { status: 400 });
    if (new URL(request.url).pathname === "/translate") return Response.json({ request_id: "r", translated_text: "English", source_language_code: "hi-IN" });
    if (new URL(request.url).pathname === "/text-to-speech") return Response.json({ request_id: "r", audios: ["UklGRg=="] });
    return Response.json(chat("अम्मा, बैठ जाइए।"));
  }) as typeof fetch });

  it("one line per request, with an id the browser also receives", async () => {
    const w = world();
    const r = await w.api("GET", "/parents");
    expect(w.lines).toHaveLength(1);
    expect(w.lines[0]).toMatch(/^info [0-9a-f]{8} GET \/api\/parents 200 \d+ms$/);
    expect(w.lines[0]).toContain(r.headers.get("x-request-id")!);
  });
  it("a refused write-up is logged with Sarvam's own reason; the browser still gets the safe message", async () => {
    const w = world(live("sarvam-105b"));
    const callId = await w.start();
    await w.api("POST", `/calls/${callId}/turns`, { text: "ठीक हूँ" });
    const end = await w.api<CallEnd & { error?: unknown }>("POST", `/calls/${callId}/end`);
    expect(end.status).toBe(200); // not retryable, so the call is saved without a write-up
    expect(JSON.stringify(end.body)).not.toContain("reasoning_effort");
    const errors = w.lines.filter((l) => l.startsWith("error"));
    expect(errors.some((l) => l.includes("sarvam-105b") && l.includes("HTTP 400") && l.includes("reasoning_effort"))).toBe(true);
    expect(w.lines.join("\n")).not.toContain("k-secret");
  });
  it("a refused Prism request mid-call is logged too", async () => {
    const w = world(live("sarvam-prism"));
    const callId = await w.start();
    const turn = await w.api<TurnResult>("POST", `/calls/${callId}/turns`, { text: "ठीक हूँ" });
    expect(turn.body.triage).toBeNull();
    expect(w.lines.some((l) => l.startsWith("error sarvam sarvam-prism /v2/systemone HTTP 400") && l.includes("reasoning_effort"))).toBe(true);
  });
});

describe("when Prism does not answer", () => {
  it("with the conversation model also down, chest pain gets the urgent line and the family gets an alert", async () => {
    const sarvam = Object.assign(new DemoSarvamClient(), { triage: () => Promise.reject(down("sarvam-prism")), converse: () => Promise.reject(down("sarvam-105b-conversations")) });
    const w = world(sarvam);
    const turn = await w.api<TurnResult>("POST", `/calls/${await w.start()}/turns`, { text: "मेरे सीने में बहुत दर्द हो रहा है, साँस नहीं आ रही" });
    expect(turn.body.reply.text).toContain("112");
    expect(turn.body.triage).toBeNull(); // the panel still says nothing was checked
    expect(turn.body.alerts).toHaveLength(1);
    expect(turn.body.alerts[0]).toMatchObject({ kind: "unchecked", severity: "warning", probability: null, title: "The safety check did not run" });
    expect((await w.dashboard()).openAlerts[0]!.excerpt).toContain("सीने");
  });
  it("an ordinary line raises nothing mid-call, and the finished call is marked as not checked", async () => {
    const sarvam = Object.assign(new DemoSarvamClient(), { triage: () => Promise.reject(down("sarvam-prism")) });
    const w = world(sarvam);
    const callId = await w.start();
    const turn = await w.api<TurnResult>("POST", `/calls/${callId}/turns`, { text: "अभी पोहा खाया" });
    expect(turn.body.alerts).toEqual([]);
    const end = await w.api<CallEnd>("POST", `/calls/${callId}/end`);
    expect(end.body.call!.triage).toBeNull();
    expect(end.body.alerts.map((a) => [a.kind, a.probability])).toEqual([["unchecked", null]]);
    expect(end.body.alerts[0]!.detail).toMatch(/part of this call/);
  });
  it("nothing extra is raised when Prism works", async () => {
    const w = world();
    const callId = await w.start();
    await w.api("POST", `/calls/${callId}/turns`, { text: "अभी पोहा खाया" });
    expect((await w.api<CallEnd>("POST", `/calls/${callId}/end`)).body.alerts).toEqual([]);
  });
});

describe("one round trip fewer", () => {
  it("a turn takes three steps in a row, not four, and the telemetry order does not change", async () => {
    const STEP = 120; // long enough that a busy machine cannot blur three steps into four
    const demo = new DemoSarvamClient();
    for (const name of ["triage", "converse", "speak", "translate"] as const) {
      const real = (demo[name] as (input: never) => Promise<unknown>).bind(demo);
      (demo as unknown as Record<string, unknown>)[name] = async (input: never) => { await new Promise((r) => setTimeout(r, STEP)); return real(input); };
    }
    const w = world(demo);
    const callId = await w.start();
    const began = performance.now();
    const turn = await w.api<TurnResult>("POST", `/calls/${callId}/turns`, { text: "नमस्ते बेटा" });
    const total = performance.now() - began;
    expect(total).toBeGreaterThanOrEqual(3 * STEP - 5);
    expect(total).toBeLessThan(4 * STEP - 5); // was 4 steps
    expect(turn.body.telemetry.map((t) => t.model)).toEqual(["sarvam-prism", "sarvam-105b-conversations", "sarvam-prism", "bulbul:v4-flash", "mayura:v1", "mayura:v1"]);
    expect(turn.body.parent.english).toBeNull(); // unscripted text: Demo Mode has no translation, as before
  });
});

describe("the policy", () => {
  const calm: Triage = {
    medicalEmergency: 0.02, missedCriticalMedicine: 0.03, emotionalDistress: { low: 0.95, medium: 0.04, high: 0.01 },
    memoryConfusion: { none: 0.95, mild: 0.04, significant: 0.01 }, childAlertUrgency: { none: 0.9, daily_digest: 0.08, notify_soon: 0.01, call_immediately: 0.01 },
  };
  it('Prism\'s "notify soon" is acted on when nothing more specific fired', () => {
    const t: Triage = { ...calm, childAlertUrgency: { none: 0.02, daily_digest: 0.06, notify_soon: 0.9, call_immediately: 0.02 } };
    expect(alertsFor(t, "Amma").map((a) => `${a.kind}:${a.severity}:${a.probability}`)).toEqual(["check_in:warning:0.92"]);
    expect(steeringFor(t, "Rohan")).toMatch(/one gentle question/);
  });
  it("is not added on top of a specific alert, and stays quiet on a calm turn", () => {
    const t: Triage = { ...calm, missedCriticalMedicine: 0.9, childAlertUrgency: { none: 0.03, daily_digest: 0.18, notify_soon: 0.71, call_immediately: 0.08 } };
    expect(alertsFor(t, "Amma").map((a) => a.kind)).toEqual(["missed_medicine"]);
    expect(alertsFor(calm, "Amma")).toEqual([]);
    expect(steeringFor(calm, "Rohan")).toBeNull();
  });
  it("the uncertain emergency band now steers the companion", () => {
    expect(steeringFor({ ...calm, medicalEmergency: 0.45 }, "Rohan")).toMatch(/one plain question/);
  });
  it("every sample alert follows from the triage stored on its call", () => {
    const { db } = world();
    const rows = db.prepare("SELECT a.id, a.kind, a.severity, a.probability, c.triage FROM alerts a JOIN calls c ON c.id = a.call_id ORDER BY a.id").all() as { id: string; kind: string; severity: string; probability: number; triage: string }[];
    expect(rows).toHaveLength(5);
    for (const row of rows) {
      expect(alertsFor(JSON.parse(row.triage) as Triage, "Amma"), row.id).toContainEqual(expect.objectContaining({ kind: row.kind, severity: row.severity, probability: row.probability }));
    }
    // And the other way round: a missed important dose always has its alert, on the call that reported it.
    const missed = db.prepare("SELECT d.medicine_id m, (SELECT count(*) FROM alerts a WHERE a.call_id=d.call_id AND a.kind='missed_medicine') n FROM doses d JOIN medicines m ON m.id=d.medicine_id WHERE d.status='missed' AND m.critical=1 ORDER BY 1").all();
    expect(missed.map((r) => ({ ...r }))).toEqual([{ m: "raghavan-apixaban", n: 1 }, { m: "sunita-telmisartan", n: 1 }]);
  });
});
