// Today's scores, alert grouping and reopening, and stories kept in the parent's words.
import { DemoSarvamClient, SCENARIOS, type SarvamClient, type Triage } from "@haalchaal/sarvam";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { inTheirWords } from "../src/calls.ts";
import { openDatabase } from "../src/db.ts";
import { seedIfEmpty } from "../src/seed.ts";
import type { CallEnd, CallStart, Dashboard, Memory, StoredAlert, TurnResult } from "../src/types.ts";

const NOW = new Date("2026-12-26T10:00:00Z");
function world(sarvam: SarvamClient = new DemoSarvamClient()) {
  const db = openDatabase(":memory:");
  seedIfEmpty(db, NOW);
  const clock = { at: NOW };
  const app = createApp({ db, sarvam, now: () => clock.at });
  const api = async <T>(method: string, path: string, body?: unknown) => {
    const r = await app.request(`/api${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { "content-type": "application/json" } }) });
    return { status: r.status, body: (await r.json()) as T };
  };
  const start = async (parentId = "sunita", scenarioId: string | null = null) => (await api<CallStart>("POST", "/calls", { parentId, scenarioId })).body.callId;
  const say = (callId: string, text: string) => api<TurnResult>("POST", `/calls/${callId}/turns`, { text });
  const end = (callId: string) => api<CallEnd>("POST", `/calls/${callId}/end`);
  const play = async (id: string, lines = Infinity) => {
    const scenario = SCENARIOS.find((s) => s.id === id)!;
    const callId = await start(scenario.parentId, id);
    for (let i = 0; i < Math.min(lines, scenario.lines.length); i++) await api("POST", `/calls/${callId}/turns`, { scenarioLine: i });
    return callId;
  };
  return { api, start, say, end, play, clock, dashboard: async (id = "sunita") => (await api<Dashboard>("GET", `/parents/${id}/dashboard`)).body };
}

describe("a score and its words come from the same call", () => {
  it("a second, score-less call leaves the morning's mood and label together", async () => {
    const w = world();
    const callId = await w.start();
    await w.say(callId, "हाँ बेटा, बाद में बात करते हैं");
    await w.end(callId);
    const d = await w.dashboard();
    expect(d.mood).toEqual({ score: 4.2, label: "Warm and cheerful" });
    expect(d.checkedInToday).toBe(true);
  });
  it("memory keeps its cue", async () => {
    const w = world();
    await w.end(await w.play("missed-bp"));
    const second = await w.start();
    await w.say(second, "ठीक है");
    await w.end(second);
    expect((await w.dashboard()).memory).toEqual({ score: 3.8, cues: ["Forgot the morning blood pressure tablet"] });
  });
  it("a day with no call still says so", async () => {
    const w = world();
    w.clock.at = new Date("2026-12-28T10:00:00Z");
    expect(await w.dashboard()).toMatchObject({ checkedInToday: false, mood: null, memory: null });
  });
});

describe("alerts", () => {
  it("three rehearsals show one alert of each kind with a count, and one real call answers them all", async () => {
    const w = world();
    for (let run = 0; run < 3; run++) await w.end(await w.play("missed-bp"));
    const open = (await w.dashboard()).openAlerts;
    expect(open.map((a) => [a.title, a.count])).toEqual([["Call Amma now", 3], ["Important medicine missed", 3]]);
    await w.api("POST", `/alerts/${open[0]!.id}/resolve`, { resolution: "called" });
    expect((await w.dashboard()).openAlerts).toEqual([]);
    const all = (await w.api<StoredAlert[]>("GET", "/parents/sunita/alerts")).body;
    expect(all.filter((a) => a.kind === "emergency").every((a) => a.resolution === "called")).toBe(true);
  });
  it("reading an alert answers only its own kind", async () => {
    const w = world();
    await w.end(await w.play("missed-bp"));
    await w.api("POST", `/alerts/${(await w.dashboard()).openAlerts[0]!.id}/resolve`, { resolution: "reviewed" });
    expect((await w.dashboard()).openAlerts.map((a) => a.title)).toEqual(["Important medicine missed"]);
  });
  it("a second answer never overwrites the first", async () => {
    const w = world();
    await w.play("missed-bp", 3);
    const id = (await w.dashboard()).openAlerts[0]!.id;
    await w.api("POST", `/alerts/${id}/resolve`, { resolution: "called" });
    w.clock.at = new Date("2026-12-26T12:00:00Z");
    const again = await w.api<StoredAlert>("POST", `/alerts/${id}/resolve`, { resolution: "reviewed" });
    expect(again.body).toMatchObject({ resolution: "called", resolvedAt: NOW.toISOString() });
  });
  it("the post-call review does not reopen what the child already dealt with", async () => {
    const sarvam = new DemoSarvamClient();
    const triage = sarvam.triage.bind(sarvam);
    sarvam.triage = async (input) => { const r = await triage(input); if (input.state.summary !== undefined) (r.data as Triage).medicalEmergency += 0.01; return r; };
    const w = world(sarvam);
    const callId = await w.play("missed-bp", 3);
    const emergency = (await w.dashboard()).openAlerts.find((a) => a.kind === "emergency")!;
    await w.api("POST", `/alerts/${emergency.id}/resolve`, { resolution: "called" });
    w.clock.at = new Date("2026-12-26T10:05:00Z");
    await w.end(callId);
    const after = (await w.api<StoredAlert[]>("GET", "/parents/sunita/alerts")).body.find((a) => a.id === emergency.id)!;
    expect(after).toMatchObject({ resolution: "called", probability: 0.85, createdAt: emergency.createdAt });
  });
  it("but a review that is more severe than anything heard does reopen it", async () => {
    const calm: Triage = {
      medicalEmergency: 0.02, missedCriticalMedicine: 0.03, emotionalDistress: { low: 0.95, medium: 0.04, high: 0.01 },
      memoryConfusion: { none: 0.95, mild: 0.04, significant: 0.01 }, childAlertUrgency: { none: 0.9, daily_digest: 0.08, notify_soon: 0.01, call_immediately: 0.01 },
    };
    const sarvam = Object.assign(new DemoSarvamClient(), {
      triage: async (input: { state: { summary?: string } }) => ({
        data: { ...calm, medicalEmergency: input.state.summary === undefined ? 0.35 : 0.9 },
        telemetry: { model: "sarvam-prism" as const, product: "Sarvam Prism", endpoint: "/v2/systemone", latencyMs: 0, simulated: true, ok: true },
      }),
    }) as SarvamClient;
    const w = world(sarvam);
    const callId = await w.start();
    const warning = (await w.say(callId, "सिर भारी है")).body.alerts[0]!;
    expect(warning.severity).toBe("warning");
    await w.api("POST", `/alerts/${warning.id}/resolve`, { resolution: "reviewed" });
    const end = await w.end(callId);
    expect(end.body.alerts[0]).toMatchObject({ id: warning.id, severity: "critical", resolution: null });
  });
});

describe("stories in their words", () => {
  it("accepts the parent's own sentences, re-punctuated or lightly trimmed", () => {
    const said = "बहात्तर साली महाराष्ट्रात मोठा दुष्काळ होता पाऊसच आला नाही आज भिजायचं";
    expect(inTheirWords("बहात्तर साली महाराष्ट्रात मोठा दुष्काळ होता. पाऊसच आला नाही!", said)).toBe(true);
    expect(inTheirWords("बहात्तर साली महाराष्ट्रात मोठा दुष्काळ होता. आम्ही मुंबईला गेलो.", said)).toBe(false);
    expect(inTheirWords("", said)).toBe(false);
  });
  it("treats composed and decomposed letters as the same", () => {
    expect(inTheirWords("सफ\u093Cाई में लगी थी", "सुबह से सफ़ाई में लगी थी".normalize("NFC").toLowerCase())).toBe(true);
    expect(inTheirWords("स\u095Eाई में लगी थी", "सुबह से सफ़ाई में लगी थी".normalize("NFC").toLowerCase())).toBe(true); // U+095E is the one-code-point form
  });
  it("replaces an invented story with what she actually said, and says so", async () => {
    const sarvam = new DemoSarvamClient();
    const extract = sarvam.extract.bind(sarvam);
    sarvam.extract = async (input) => { const r = await extract(input); r.data.story = { title: "The gold watch", theme: "family", era: "1960", original: "मेरे पिताजी ने मुझे सोने की घड़ी दी थी।" }; return r; };
    const w = world(sarvam);
    const callId = await w.start();
    await w.say(callId, "आज बहुत अकेली लग रही है");
    const end = await w.end(callId);
    expect(end.body.memory!.original).toBe("आज बहुत अकेली लग रही है");
    expect(end.body.warnings.join(" ")).toMatch(/exact words/);
  });
  it("does not save an empty story or the same story twice", async () => {
    const sarvam = new DemoSarvamClient();
    const extract = sarvam.extract.bind(sarvam);
    let blank = true;
    sarvam.extract = async (input) => { const r = await extract(input); if (blank) r.data.story = { title: "", theme: "family", era: "", original: "  " }; return r; };
    const w = world(sarvam);
    const before = (await w.api<Memory[]>("GET", "/parents/sunita/memories")).body.length;
    const callId = await w.start();
    await w.say(callId, "ठीक हूँ");
    expect((await w.end(callId)).body.memory).toBeNull();
    blank = false;
    const first = await w.end(await w.play("monsoon-1972"));
    const second = await w.end(await w.play("monsoon-1972"));
    expect(second.body.memory!.id).toBe(first.body.memory!.id);
    expect((await w.api<Memory[]>("GET", "/parents/sunita/memories")).body.length).toBe(before + 1);
  });
});
