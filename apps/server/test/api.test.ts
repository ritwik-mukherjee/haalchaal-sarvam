import { DemoSarvamClient, SarvamCallError, SCENARIOS, type SarvamClient } from "@haalchaal/sarvam";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { openDatabase, type Db } from "../src/db.ts";
import { seedIfEmpty } from "../src/seed.ts";
import type { CallEnd, CallStart, Dashboard, Medicine, Memory, Parent, PrescriptionResult, StoredAlert, Trends, TurnResult } from "../src/types.ts";

const NOW = new Date("2026-12-26T10:00:00Z"); // 15:30 in India
let db: Db;
let app: ReturnType<typeof createApp>;

function setup(sarvam: SarvamClient = new DemoSarvamClient(), now = NOW) {
  db = openDatabase(":memory:");
  seedIfEmpty(db, now);
  app = createApp({ db, sarvam, now: () => now });
}
beforeEach(() => setup());

async function api<T>(method: string, path: string, body?: unknown): Promise<{ status: number; body: T & { error?: { message: string } } }> {
  const form = body instanceof FormData;
  const response = await app.request(`/api${path}`, {
    method, ...(body === undefined ? {} : { body: form ? body : JSON.stringify(body), ...(form ? {} : { headers: { "content-type": "application/json" } }) }),
  });
  return { status: response.status, body: (await response.json()) as never };
}
const dashboard = async (id = "sunita") => (await api<Dashboard>("GET", `/parents/${id}/dashboard`)).body;

async function playScenario(id: string, lines = Infinity) {
  const scenario = SCENARIOS.find((s) => s.id === id)!;
  const start = await api<CallStart>("POST", "/calls", { parentId: scenario.parentId, scenarioId: id });
  expect(start.status).toBe(201);
  const callId = start.body.callId;
  const turns: TurnResult[] = [];
  for (let i = 0; i < Math.min(lines, scenario.lines.length); i++) {
    const turn = await api<TurnResult>("POST", `/calls/${callId}/turns`, { scenarioLine: i });
    expect(turn.status).toBe(200);
    turns.push(turn.body);
  }
  return { callId, turns, start: start.body };
}

describe("status and parents", () => {
  it("reports the mode and every model in use", async () => {
    const { body } = await api<{ mode: string; models: { id: string }[] }>("GET", "/status");
    expect(body.mode).toBe("demo");
    expect(body.models.map((m) => m.id)).toEqual([
      "saaras:v4", "sarvam-prism", "sarvam-105b-conversations", "bulbul:v4-flash", "sarvam-105b", "mayura:v1", "sarvam-translate:v1", "sarvam-vision-v1",
    ]);
  });
  it("lists both parents", async () => {
    expect((await api<Parent[]>("GET", "/parents")).body.map((p) => p.id)).toEqual(["sunita", "raghavan"]);
  });
  it("saves a new language and corrects a voice that cannot speak it", async () => {
    const parent = (await api<Parent[]>("GET", "/parents")).body[0]!;
    const { status, body } = await api<Parent>("PUT", "/parents/sunita", { ...parent, language: "marathi", contacts: [{ name: "Asha", relation: "Sister", phone: "+91 00000 00009" }] });
    expect(status).toBe(200);
    expect(body.language).toBe("marathi");
    expect(body.voice).toBe("ishita_mr_conversational");
    expect(body.contacts.map((c) => c.name)).toEqual(["Asha"]);
  });
  it("rejects bad settings and unknown parents", async () => {
    const parent = (await api<Parent[]>("GET", "/parents")).body[0]!;
    expect((await api("PUT", "/parents/sunita", { ...parent, callTime: "25:99" })).status).toBe(400);
    expect((await api("PUT", "/parents/sunita", { ...parent, language: "klingon" })).status).toBe(400);
    expect((await api("GET", "/parents/nobody/dashboard")).status).toBe(404);
  });
  it("blocks writes from other websites", async () => {
    const r = await app.request("http://localhost:8788/api/calls", { method: "POST", headers: { origin: "https://evil.example", host: "localhost:8788", "content-type": "application/json" }, body: "{}" });
    expect(r.status).toBe(403);
  });
});

describe("dashboard", () => {
  it("shows the seeded day", async () => {
    const d = await dashboard();
    expect([d.medicines.taken, d.medicines.total]).toEqual([3, 4]);
    expect(d.medicines.items.find((i) => i.slot === "night")!.status).toBe("pending");
    expect(d.meals.filter((m) => m.eaten).map((m) => m.meal)).toEqual(["breakfast", "lunch"]);
    expect(d.mood!.score).toBe(4.2);
    expect(d.openAlerts).toEqual([]);
    expect(d.latestCall!.highlights[0]!.english).toMatch(/methi/);
    expect(d.safety).toEqual({ turns: 3, unchecked: 0, reviewed: true });
  });
  it("says so when there was no call today", async () => {
    app = createApp({ db, sarvam: new DemoSarvamClient(), now: () => new Date("2026-12-28T10:00:00Z") });
    const d = await dashboard();
    expect(d.checkedInToday).toBe(false);
    expect(d.medicines.taken).toBe(0);
    expect(d.mood).toBeNull();
    expect(d.latestCall!.date).toBe("2026-12-26");
  });
});

describe("a call where Amma feels dizzy", () => {
  it("raises the alert during the call, not after it", async () => {
    const { turns, callId } = await playScenario("missed-bp", 3);
    expect(turns[0]!.alerts).toEqual([]);
    expect(turns[1]!.alerts.map((a) => a.kind)).toEqual(["missed_medicine"]);
    expect(turns[2]!.alerts.find((a) => a.kind === "emergency")).toMatchObject({ severity: "critical", probability: 0.84 });
    const d = await dashboard();
    expect(d.openAlerts[0]).toMatchObject({ kind: "emergency", callId });
    expect(d.openAlerts[0]!.excerpt).toBe(turns[2]!.parent.text);
    expect(d.openAlerts[0]!.excerptEnglish).toMatch(/dizzy/);
  });
  it("reports every model that ran on a turn, in order", async () => {
    const { turns } = await playScenario("missed-bp", 1);
    expect(turns[0]!.telemetry.map((t) => t.model)).toEqual(["saaras:v4", "sarvam-prism", "sarvam-105b-conversations", "sarvam-prism", "bulbul:v4-flash", "mayura:v1", "mayura:v1"]);
  });
  it("updates medicines, mood and alerts when the call ends", async () => {
    const { callId } = await playScenario("missed-bp");
    const end = await api<CallEnd>("POST", `/calls/${callId}/end`);
    expect(end.status).toBe(200);
    expect(end.body.call!.triage!.medicalEmergency).toBe(0.84);
    const d = await dashboard();
    expect(d.latestCall!.id).toBe(callId);
    expect(d.medicines.items.find((i) => i.name === "Telmisartan")!.status).toBe("missed");
    expect(d.medicines.items.find((i) => i.name === "Metformin")!.status).toBe("taken"); // from the earlier call
    expect(d.openAlerts.map((a) => a.kind).sort()).toEqual(["emergency", "missed_medicine"]);
    const trends = (await api<Trends>("GET", "/parents/sunita/trends?days=14")).body;
    expect(trends.days).toHaveLength(14);
    expect(trends.days.at(-1)).toMatchObject({ date: "2026-12-26", taken: 2, missed: 1, mood: d.mood!.score });
  });
  it("cannot be ended twice or continued afterwards", async () => {
    const { callId } = await playScenario("missed-bp", 1);
    await api("POST", `/calls/${callId}/end`);
    const again = await api<CallEnd>("POST", `/calls/${callId}/end`); // a repeated End is safe and returns the saved record
    expect(again.status).toBe(200);
    expect(again.body.call!.id).toBe(callId);
    expect((await api("POST", `/calls/${callId}/turns`, { text: "हाँ" })).status).toBe(409);
  });
});

describe("a call with a story", () => {
  it("saves it to Memories with an English translation", async () => {
    const { callId } = await playScenario("monsoon-1972");
    await api("POST", `/calls/${callId}/end`);
    const memories = (await api<Memory[]>("GET", "/parents/sunita/memories")).body;
    expect(memories[0]).toMatchObject({ callId, era: "1972", language: "marathi" });
    expect(memories[0]!.translations["en-IN"]).toMatch(/drought/);
  });
  it("offers a voice for a story, and is honest about missing demo translations", async () => {
    const [m] = (await api<Memory[]>("GET", "/parents/sunita/memories")).body;
    expect((await api<{ audio: { speaker: string } }>("POST", `/memories/${m!.id}/speech`)).status).toBe(200);
    const t = await api("POST", `/memories/${m!.id}/translate`, { target: "ta-IN" });
    expect(t.status).toBe(409);
    expect(t.body.error!.message).toMatch(/Demo Mode/);
    expect((await api("POST", `/memories/${m!.id}/translate`, { target: "xx" })).status).toBe(400);
  });
});

describe("free conversation", () => {
  const start = async () => (await api<CallStart>("POST", "/calls", { parentId: "sunita" })).body.callId;
  it("takes typed text", async () => {
    const { body } = await api<TurnResult>("POST", `/calls/${await start()}/turns`, { text: "मुझे चक्कर आ रहा है" });
    expect(body.alerts[0]!.severity).toBe("critical");
    expect(body.reply.text).toContain("112");
    expect(body.telemetry.map((t) => t.model)).not.toContain("saaras:v4");
  });
  it("takes recorded audio with the browser's transcript as the demo hint", async () => {
    const form = new FormData();
    form.set("audio", new File([new Uint8Array(2000)], "turn.webm", { type: "audio/webm;codecs=opus" }));
    form.set("hint", "खाना खा लिया");
    const { status, body } = await api<TurnResult>("POST", `/calls/${await start()}/turns`, form);
    expect(status).toBe(200);
    expect(body.parent.text).toBe("खाना खा लिया");
  });
  it("asks again when nothing was heard", async () => {
    const form = new FormData();
    form.set("audio", new File([new Uint8Array(2000)], "turn.webm", { type: "audio/webm" }));
    const { status, body } = await api("POST", `/calls/${await start()}/turns`, form);
    expect(status).toBe(422);
    expect(body.error!.message).toMatch(/hear/i);
  });
  it("discards a call where the parent never spoke", async () => {
    const id = await start();
    const { body } = await api<CallEnd>("POST", `/calls/${id}/end`);
    expect(body.call).toBeNull();
    expect((await dashboard()).latestCall!.id).toBe("sunita-2026-12-26");
  });
  it("rejects empty, oversized and malformed turns", async () => {
    const id = await start();
    expect((await api("POST", `/calls/${id}/turns`, { text: "  " })).status).toBe(400);
    expect((await api("POST", `/calls/${id}/turns`, { text: "x".repeat(2001) })).status).toBe(400);
    expect((await api("POST", `/calls/${id}/turns`, { scenarioLine: 0 })).status).toBe(400);
    expect((await app.request(`/api/calls/${id}/turns`, { method: "POST", headers: { "content-type": "application/json" }, body: "{" })).status).toBe(400);
  });
});

describe("when Sarvam has trouble", () => {
  const fail = (model: "sarvam-prism" | "sarvam-105b-conversations" | "bulbul:v4-flash" | "sarvam-105b") =>
    Promise.reject(new SarvamCallError(`${model} is down`, { model, product: model, endpoint: "/", latencyMs: 5, simulated: false, ok: false, error: "down" }, { retryable: true }));

  it("still raises the emergency alert and gives safe advice when the conversation model fails", async () => {
    setup(Object.assign(new DemoSarvamClient(), { converse: () => fail("sarvam-105b-conversations") }));
    const { turns } = await playScenario("missed-bp", 3);
    expect(turns[2]!.alerts.some((a) => a.kind === "emergency")).toBe(true);
    expect(turns[2]!.reply.text).toContain("112");
    expect(turns[2]!.warnings.join()).toMatch(/down/);
  });
  it("keeps talking without triage and says triage is missing", async () => {
    setup(Object.assign(new DemoSarvamClient(), { triage: () => fail("sarvam-prism") }));
    const { turns, callId } = await playScenario("normal-morning", 1);
    expect(turns[0]!.triage).toBeNull();
    expect(turns[0]!.warnings).toHaveLength(1);
    expect((await api<CallEnd>("POST", `/calls/${callId}/end`)).body.call!.triage).toBeNull();
    expect((await dashboard()).safety).toEqual({ turns: 1, unchecked: 1, reviewed: false }); // missing is not safe
  });
  it("returns the reply without audio when speech fails", async () => {
    setup(Object.assign(new DemoSarvamClient(), { speak: () => fail("bulbul:v4-flash") }));
    const { turns } = await playScenario("normal-morning", 1);
    expect(turns[0]!.reply.text).toBeTruthy();
    expect(turns[0]!.audio).toBeNull();
  });
  it("keeps the call open so the summary can be retried", async () => {
    const sarvam = new DemoSarvamClient();
    const extract = sarvam.extract.bind(sarvam);
    setup(Object.assign(sarvam, { extract: () => fail("sarvam-105b") }));
    const { callId } = await playScenario("normal-morning");
    expect((await api("POST", `/calls/${callId}/end`)).status).toBe(502);
    Object.assign(sarvam, { extract });
    expect((await api("POST", `/calls/${callId}/end`)).status).toBe(200);
  });
  it("drops quotes the parent never said", async () => {
    const sarvam = new DemoSarvamClient();
    const extract = sarvam.extract.bind(sarvam);
    sarvam.extract = async (input) => { const r = await extract(input); r.data.highlights.push("मैंने यह कभी नहीं कहा"); return r; };
    setup(sarvam);
    const { callId } = await playScenario("missed-bp");
    const { body } = await api<CallEnd>("POST", `/calls/${callId}/end`);
    expect(body.call!.highlights.length).toBeGreaterThan(0);
    expect(body.call!.highlights.map((h) => h.original)).not.toContain("मैंने यह कभी नहीं कहा");
  });
});

describe("alerts", () => {
  it("can be marked as called, once", async () => {
    await playScenario("missed-bp", 3);
    const id = (await dashboard()).openAlerts[0]!.id;
    const { body } = await api<StoredAlert>("POST", `/alerts/${id}/resolve`, { resolution: "called" });
    expect(body).toMatchObject({ resolution: "called", resolvedAt: NOW.toISOString() });
    expect((await dashboard()).openAlerts.map((a) => a.id)).not.toContain(id);
    expect((await api("POST", `/alerts/${id}/resolve`, { resolution: "ignored" })).status).toBe(400);
    expect((await api("POST", "/alerts/none/resolve", { resolution: "called" })).status).toBe(404);
  });
});

describe("prescriptions", () => {
  const scan = () => api<PrescriptionResult>("POST", "/parents/sunita/prescriptions/scan", { sampleId: "hypertension" });
  it("adds confirmed medicines to the schedule and updates ones already there", async () => {
    const { status, body } = await scan();
    expect(status).toBe(200);
    expect((await dashboard()).medicines.total).toBe(4); // nothing changes until the family confirms
    const medicines = body.scan.medicines.map((m) => ({ ...m, critical: true }));
    const confirmed = await api<{ added: Medicine[]; updated: Medicine[] }>("POST", `/prescriptions/${body.id}/confirm`, { medicines });
    expect(confirmed.body.added.map((m) => m.name)).toEqual(["Amlodipine"]);
    expect(confirmed.body.updated.map((m) => m.name)).toEqual(["Telmisartan", "Metformin"]);
    const d = await dashboard();
    expect(d.medicines.total).toBe(6); // Metformin gains a night dose, Amlodipine is new
    expect((await api("POST", `/prescriptions/${body.id}/confirm`, { medicines })).status).toBe(409);
  });
  it("will not add a medicine without a time of day", async () => {
    const { body } = await scan();
    const medicines = body.scan.medicines.map((m) => ({ ...m, slots: [], critical: false }));
    expect((await api("POST", `/prescriptions/${body.id}/confirm`, { medicines })).status).toBe(400);
  });
  it("checks what the file really is, and explains the demo limit", async () => {
    const upload = (bytes: number[], name: string, type: string) => {
      const form = new FormData();
      form.set("file", new File([new Uint8Array(bytes)], name, { type }));
      return api("POST", "/parents/sunita/prescriptions/scan", form);
    };
    expect((await upload([1, 2, 3, 4], "rx.png", "image/png")).status).toBe(415);
    const png = await upload([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], "rx.png", "image/png");
    expect(png.status).toBe(502);
    expect(png.body.error!.message).toMatch(/SARVAM_API_KEY/);
  });
  it("ends a fixed course on time", async () => {
    const { body } = await api<PrescriptionResult>("POST", "/parents/raghavan/prescriptions/scan", { sampleId: "eye-drops" });
    await api("POST", `/prescriptions/${body.id}/confirm`, { medicines: body.scan.medicines.map((m) => ({ ...m, critical: false })) });
    const names = async (day: string) => {
      app = createApp({ db, sarvam: new DemoSarvamClient(), now: () => new Date(`${day}T10:00:00Z`) });
      return new Set((await dashboard("raghavan")).medicines.items.map((i) => i.name));
    };
    // Written on 8 December for 21 days, and scanned on the 26th: the course is counted from the paper, not from the scan.
    expect(await names("2026-12-28")).toContain("Prednisolone acetate eye drops"); // day 21
    expect(await names("2026-12-29")).not.toContain("Prednisolone acetate eye drops");
  });
  it("never lets an important or ongoing medicine drop off the schedule", async () => {
    const { body } = await scan();
    await api("POST", `/prescriptions/${body.id}/confirm`, { medicines: body.scan.medicines.map((m) => ({ ...m, critical: m.name === "Amlodipine" })) });
    app = createApp({ db, sarvam: new DemoSarvamClient(), now: () => new Date("2027-03-01T10:00:00Z") });
    const names = (await dashboard()).medicines.items.map((i) => i.name);
    expect(names).toContain("Telmisartan"); // was ongoing before the scan
    expect(names).toContain("Amlodipine"); // marked important
  });
  it("adds and removes medicines by hand", async () => {
    const { status, body } = await api<Medicine>("POST", "/parents/sunita/medicines", { name: "Vitamin B12", dosage: "1 tablet", slots: ["morning"], food: "any", purpose: "", critical: false });
    expect(status).toBe(201);
    expect((await dashboard()).medicines.total).toBe(5);
    expect((await api("DELETE", `/medicines/${body.id}`)).status).toBe(200);
    expect((await dashboard()).medicines.total).toBe(4);
  });
});

describe("reset", () => {
  it("restores the sample family", async () => {
    await playScenario("missed-bp", 3);
    expect((await api("POST", "/reset")).status).toBe(200);
    const d = await dashboard();
    expect(d.openAlerts).toEqual([]);
    expect(d.medicines.taken).toBe(3);
  });
});
