import { DemoSarvamClient, SarvamCallError, type SarvamClient, type Triage } from "@haalchaal/sarvam";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { openDatabase } from "../src/db.ts";
import { alertsFor, steeringFor, THRESHOLDS } from "../src/policy.ts";
import { seedIfEmpty } from "../src/seed.ts";
import type { CallEnd, CallPage, CallStart, LiveCall, TurnResult } from "../src/types.ts";

const NOW = new Date("2026-12-26T10:00:00Z"); // Saturday, 3:30 pm in India
const calm: Triage = {
  medicalEmergency: 0.02, missedCriticalMedicine: 0.02, emotionalDistress: { low: 0.95, medium: 0.04, high: 0.01 }, memoryConfusion: { none: 0.95, mild: 0.04, significant: 0.01 },
  childAlertUrgency: { none: 0.93, daily_digest: 0.05, notify_soon: 0.01, call_immediately: 0.01 }, scamPressure: 0.02, extraDose: 0.02, mistreatment: 0.02,
};
const callNow = { none: 0.02, daily_digest: 0.05, notify_soon: 0.17, call_immediately: 0.76 };

function world(sarvam: SarvamClient = new DemoSarvamClient(() => NOW)) {
  const db = openDatabase(":memory:");
  seedIfEmpty(db, NOW);
  const app = createApp({ db, sarvam, now: () => NOW });
  const api = async <T>(method: string, path: string, body?: unknown) => {
    const r = await app.request(`/api${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { "content-type": "application/json" } }) });
    return { status: r.status, body: await r.json() as T };
  };
  const start = async () => (await api<CallStart>("POST", "/calls", { parentId: "sunita" })).body.callId;
  const say = async (id: string, text: string) => (await api<TurnResult>("POST", `/calls/${id}/turns`, { text })).body;
  return { api, start, say };
}
/** Prism and the conversation model are both unreachable. */
function offline(): SarvamClient {
  const demo = new DemoSarvamClient(() => NOW);
  const fail = (model: "sarvam-prism" | "sarvam-105b-conversations") => () => Promise.reject(new SarvamCallError("down", { model, product: "x", endpoint: "/x", latencyMs: 0, simulated: false, ok: false }, { retryable: true }));
  return Object.assign(demo, { triage: fail("sarvam-prism"), converse: fail("sarvam-105b-conversations") });
}

describe("too much medicine and mistreatment", () => {
  it.each([["extraDose", "extra_dose"], ["mistreatment", "mistreatment"]] as const)("%s has one alert of its own, even with 'call now'", (signal, kind) => {
    const t = { ...calm, childAlertUrgency: callNow };
    expect(alertsFor({ ...t, [signal]: THRESHOLDS[signal] }, "Amma").map((a) => `${a.kind}:${a.severity}`)).toEqual([`${kind}:critical`]);
    expect(alertsFor({ ...calm, [signal]: THRESHOLDS[signal] - 0.01 }, "Amma")).toEqual([]);
    expect(steeringFor({ ...calm, [signal]: 0.9 }, "Rohan")).toMatch(/^SAFETY\./);
    expect(steeringFor({ ...calm, [signal]: 0.9 }, "Rohan", { raised: [{ kind, severity: "critical" }] })).toMatch(/^SAFETY, continuing/);
    expect(steeringFor({ ...calm, [signal]: THRESHOLDS.careUncertain }, "Rohan")).toMatch(/^CHECK\./);
  });
  it("a symptom comes first", () => {
    const t = { ...calm, extraDose: 0.9, medicalEmergency: 0.8 };
    expect(alertsFor(t, "Amma").map((a) => a.kind)).toEqual(["emergency", "extra_dose"]);
    expect(steeringFor(t, "Rohan")).toMatch(/medical help/);
  });
  it("reads a call saved before these were asked", () => {
    const { extraDose: _e, mistreatment: _m, ...old } = calm;
    expect(alertsFor(old, "Amma")).toEqual([]);
  });
  it("is raised during the call and written up truthfully", async () => {
    const w = world(), id = await w.start();
    const turn = await w.say(id, "BP की गोली दो बार ले ली");
    expect(turn.alerts.map((a) => a.kind)).toEqual(["extra_dose"]);
    expect(turn.reply.english).toMatch(/don't take any more tablets/);
    const end = (await w.api<CallEnd>("POST", `/calls/${id}/end`)).body;
    expect(end.call!.extraction.summary).toMatch(/More than the usual dose/);
    expect(end.alerts.map((a) => a.kind)).toEqual(["extra_dose"]);
  });
});

describe("with Prism and the conversation model both down", () => {
  it.each([
    ["घर में gas की बदबू आ रही है", /बाहर निकल/, 1], ["BP की गोली दो बार ले ली", /और कोई tablet मत/, 1], ["बहू मुझे मारती है", /14567/, 1], ["आज कौन सा दिन है?", /शनिवार/, 0],
  ] as const)("%s still gets the right line", async (text, line, alerts) => {
    const w = world(offline()), turn = await w.say(await w.start(), text);
    expect(turn.reply.text).toMatch(line);
    expect(turn.alerts).toHaveLength(alerts);
    if (alerts) expect(turn.alerts[0]).toMatchObject({ kind: "unchecked", probability: null });
  });
  it("never tells someone who smells gas to sit down", async () => {
    const w = world(offline());
    expect((await w.say(await w.start(), "घर में gas की बदबू आ रही है")).reply.text).not.toMatch(/बैठ/);
  });
});

describe("reading a finished call", () => {
  it("gives every line, the alerts, and refuses while the call is going on", async () => {
    const w = world(), id = await w.start();
    await w.say(id, "मुझे चक्कर आ रहा है");
    expect((await w.api("GET", `/calls/${id}`)).status).toBe(409);
    await w.api("POST", `/calls/${id}/end`);
    const { body } = await w.api<CallPage>("GET", `/calls/${id}`);
    expect(body.turns.map((t) => t.role)).toEqual(["agent", "parent", "agent"]);
    expect(body.alerts[0]).toMatchObject({ kind: "emergency", severity: "critical" });
  });
  it("leaves out a happy surprise and its answer, on the page and on the live strip", async () => {
    const w = world(), id = await w.start();
    await w.say(id, "Rohan को मत बताना, sweater बन रहा है");
    const live = (await w.api<LiveCall>("GET", "/parents/sunita/live")).body.call!;
    await w.say(id, "अभी पोहा खाया");
    await w.api("POST", `/calls/${id}/end`);
    const { turns } = (await w.api<CallPage>("GET", `/calls/${id}`)).body;
    expect(turns.map((t) => t.kept ?? false)).toEqual([false, true, true, false, false]);
    for (const shown of [live.turns, turns]) expect(JSON.stringify(shown)).not.toContain("sweater");
  });
  it.each(["Rohan को मत बताना, मुझे चक्कर आ रहा है", "Rohan को मत बताना, BP की गोली भूल गई", "Rohan को मत बताना, कल मैं गिर गई थी", "Rohan को मत बताना, बहुत अकेली लग रही है", "Rohan को मत बताना, कोई फ़ोन पर OTP मांग रहा है"])("never hides health, safety or sadness: %s", async (text) => {
    const w = world(), id = await w.start();
    await w.say(id, text);
    await w.api("POST", `/calls/${id}/end`);
    expect((await w.api<CallPage>("GET", `/calls/${id}`)).body.turns[1]!.text).toBe(text);
  });
  it("never hides a line that Prism did not check", async () => {
    const w = world(offline()), id = await w.start(), text = "Rohan को मत बताना, sweater बन रहा है";
    await w.say(id, text);
    await w.api("POST", `/calls/${id}/end`);
    expect((await w.api<CallPage>("GET", `/calls/${id}`)).body.turns[1]!.text).toBe(text);
  });
});
