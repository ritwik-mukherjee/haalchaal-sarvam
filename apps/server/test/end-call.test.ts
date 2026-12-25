// End always terminates, End waits for a turn, and abandoned calls are swept.
import { DemoSarvamClient, SarvamCallError, SCENARIOS, type SarvamClient } from "@haalchaal/sarvam";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { openDatabase, type Db } from "../src/db.ts";
import { seedIfEmpty } from "../src/seed.ts";
import type { CallEnd, CallStart, Dashboard, StoredAlert, TurnResult } from "../src/types.ts";

const NOW = new Date("2026-12-26T10:00:00Z");
function world(sarvam: SarvamClient = new DemoSarvamClient(), db: Db = openDatabase(":memory:"), options: { sweepOnBoot?: boolean } = {}) {
  seedIfEmpty(db, NOW);
  const clock = { at: NOW };
  const app = createApp({ db, sarvam, now: () => clock.at, ...options });
  const api = async <T>(method: string, path: string, body?: unknown) => {
    const r = await app.request(`/api${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { "content-type": "application/json" } }) });
    return { status: r.status, body: (await r.json()) as T & { error?: { message: string; retryable: boolean; code?: string } } };
  };
  const start = async (scenarioId: string | null = null) => (await api<CallStart>("POST", "/calls", { parentId: "sunita", scenarioId })).body.callId;
  const play = async (id: string, lines: number) => {
    const callId = await start(id);
    for (let i = 0; i < Math.min(lines, SCENARIOS.find((s) => s.id === id)!.lines.length); i++) await api("POST", `/calls/${callId}/turns`, { scenarioLine: i });
    return callId;
  };
  const active = () => (db.prepare("SELECT id FROM calls WHERE status='active'").all() as { id: string }[]).map((r) => r.id);
  return { db, api, start, play, active, clock, dashboard: async () => (await api<Dashboard>("GET", "/parents/sunita/dashboard")).body };
}
const failure = (retryable: boolean) => new SarvamCallError("sarvam-105b is down", { model: "sarvam-105b", product: "Sarvam 105B", endpoint: "/", latencyMs: 5, simulated: false, ok: false, error: "down" }, { retryable });
const gate = () => { let open!: () => void; const wait = new Promise<void>((r) => { open = r; }); return { wait, open }; };
const tick = () => new Promise((r) => setTimeout(r, 15));

describe("End always terminates", () => {
  it("a write-up that is refused for good is saved without one, on the first End", async () => {
    const w = world(Object.assign(new DemoSarvamClient(), { extract: () => Promise.reject(failure(false)) }));
    const callId = await w.play("missed-bp", 3);
    const end = await w.api<CallEnd>("POST", `/calls/${callId}/end`);
    expect(end.status).toBe(200);
    expect(end.body.warnings).toEqual(["sarvam-105b is down The call was saved without a write-up."]);
    expect(end.body.call!.extraction).toMatchObject({ moodScore: null, medicines: [], story: null });
    expect(end.body.call!.extraction.summary).toMatch(/write-up is not available/);
    expect(end.body.call!.triage!.medicalEmergency).toBe(0.84); // Prism still reviewed the call
    expect(end.body.alerts.map((a) => a.kind)).toEqual(["emergency", "missed_medicine"]);
    expect(w.active()).toEqual([]);
    expect((await w.api("GET", `/calls/${callId}`)).status).toBe(200); // the alert's call can be read
  });

  it("a passing failure is a 502 once, then the second End saves it", async () => {
    const w = world(Object.assign(new DemoSarvamClient(), { extract: () => Promise.reject(failure(true)) }));
    const callId = await w.play("missed-bp", 3);
    expect((await w.api("POST", `/calls/${callId}/end`)).status).toBe(502);
    expect((await w.api("POST", `/calls/${callId}/end`)).status).toBe(200);
    expect(w.active()).toEqual([]);
  });
});

describe("End waits, and abandoned calls are swept", () => {
  it("an End that arrives during a turn waits for it and then ends the call", async () => {
    const hold = gate();
    const sarvam = new DemoSarvamClient();
    const converse = sarvam.converse.bind(sarvam);
    sarvam.converse = async (input) => { await hold.wait; return converse(input); };
    const w = world(sarvam);
    const callId = await w.start();
    const turn = w.api<TurnResult>("POST", `/calls/${callId}/turns`, { text: "मुझे चक्कर आ रहा है" });
    await tick();
    const end = w.api<CallEnd>("POST", `/calls/${callId}/end`); // what the web sends on unmount
    const second = await w.api("POST", `/calls/${callId}/turns`, { text: "दो" }); // a second turn is still refused
    expect(second.status).toBe(409);
    expect(second.body.error).toMatchObject({ code: "busy", retryable: true });
    hold.open();
    expect((await turn).status).toBe(200);
    const ended = await end;
    expect(ended.status).toBe(200);
    expect(ended.body.call!.id).toBe(callId);
    expect(w.active()).toEqual([]);
    expect(((await w.api<{ turns: unknown[] }>("GET", `/calls/${callId}`)).body.turns).length).toBe(3); // the held turn was written up too
  });

  it("two Ends at once give one write-up and the same record twice", async () => {
    let writeUps = 0;
    const sarvam = new DemoSarvamClient();
    const extract = sarvam.extract.bind(sarvam);
    sarvam.extract = async (input) => { writeUps++; await tick(); return extract(input); };
    const w = world(sarvam);
    const callId = await w.play("monsoon-1972", 2);
    const [a, b] = await Promise.all([w.api<CallEnd>("POST", `/calls/${callId}/end`), w.api<CallEnd>("POST", `/calls/${callId}/end`)]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(writeUps).toBe(1);
    expect(b.body.memory!.title).toBe("The evening it finally rained"); // the second caller still gets the story
    expect((w.db.prepare("SELECT count(*) n FROM memories WHERE call_id=?").get(callId) as { n: number }).n).toBe(1);
  });

  it("starting a new call ends that parent's abandoned ones: empty calls are deleted, spoken ones are written up", async () => {
    const w = world();
    const empty = await w.start();
    const spoken = await w.start();
    await w.api("POST", `/calls/${spoken}/turns`, { text: "मुझे चक्कर आ रहा है" });
    expect(w.active()).toEqual([empty, spoken]);

    w.clock.at = new Date(NOW.getTime() + 10 * 60_000);
    const soon = await w.start(); // ten minutes later: too early to call them abandoned
    await tick();
    expect(w.active()).toEqual([empty, spoken, soon]);

    w.clock.at = new Date(NOW.getTime() + 40 * 60_000);
    const fresh = await w.start();
    await tick();
    expect(w.active()).toEqual([fresh]);
    expect((await w.api("GET", `/calls/${empty}`)).status).toBe(404); // nothing was said, so nothing was kept
    const written = await w.api<{ call: { extraction: { summary: string } } }>("GET", `/calls/${spoken}`);
    expect(written.status).toBe(200);
    expect(written.body.call.extraction.summary).toMatch(/need attention now/);
    const alert = (await w.api<StoredAlert[]>("GET", "/parents/sunita/alerts")).body.find((a) => a.callId === spoken)!;
    expect(alert.kind).toBe("emergency");
  });

  it("a restart sweeps what the last run left behind", async () => {
    const first = world();
    const spoken = await first.start();
    await first.api("POST", `/calls/${spoken}/turns`, { text: "Telmisartan tablet le li" });
    await first.start();
    expect(first.active()).toHaveLength(2);
    // The next day the server starts again on the same database.
    const db = first.db;
    const app = createApp({ db, sarvam: new DemoSarvamClient(), now: () => new Date("2026-12-27T10:00:00Z"), sweepOnBoot: true });
    await tick();
    expect((db.prepare("SELECT count(*) n FROM calls WHERE status='active'").get() as { n: number }).n).toBe(0);
    expect((await app.request(`/api/calls/${spoken}`)).status).toBe(200);
  });
});
