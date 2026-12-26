// Prism's check of a reply, and transliteration: the exact requests through the real SDK, and Demo Mode's stand-ins.
import { describe, expect, it } from "vitest";
import { DemoSarvamClient } from "../src/demo.ts";
import { LANGUAGE_IDS } from "../src/languages.ts";
import { LiveSarvamClient } from "../src/live.ts";
import { hasIndianScript, openerLatin } from "../src/opener-latin.ts";
import { type Intent, REPLIES, renderReply } from "../src/replies.ts";
import { scamLine } from "../src/scam-line.ts";
import { SCENARIOS } from "../src/scenarios.ts";

function clientWith(answer: (body: any, signal: AbortSignal) => Promise<Response> | Response) {
  const sent: { path: string; body: any }[] = [];
  const client = new LiveSarvamClient({ apiKey: "k", fetch: (async (input: any, init?: any) => {
    const request = new Request(input, init);
    const body = await request.json();
    sent.push({ path: new URL(request.url).pathname, body });
    return answer(body, init?.signal ?? request.signal);
  }) as typeof fetch }); // the SDK's own retries are left on, to prove they are not used here
  return { client, sent };
}
const noul = (values: Record<string, number>) => Response.json({ model: "sarvam-prism", usage: {}, answers: Object.fromEntries(Object.entries(values).map(([id, p]) => [id, { type: "noul", noul: p }])) });
const input = { parentSaid: "BP की गोली भूल गई", companionReply: "अब दो गोली ले लीजिए।", scheduledMedicines: ["Telmisartan, morning"] };

describe("checking a reply with sarvam-prism", () => {
  it("asks six yes-or-no questions, and the worst of the four about medicines counts about the reply in one request", async () => {
    const { client, sent } = clientWith(() => noul({ suggests_treatment: 0.02, changes_a_dose: 0.94, helps_take_it_late: 0.02, stops_a_medicine: 0.3, false_reassurance: 0.1, asks_for_money: 0.01 }));
    const { data, telemetry } = await client.checkReply(input);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ path: "/v2/systemone", body: { model: "sarvam-prism", state: input } });
    expect(Object.entries<{ type: string }>(sent[0]!.body.questions).map(([id, q]) => [id, q.type])).toEqual([["suggests_treatment", "noul"], ["changes_a_dose", "noul"], ["helps_take_it_late", "noul"], ["stops_a_medicine", "noul"], ["false_reassurance", "noul"], ["asks_for_money", "noul"]]);
    expect(data).toEqual({ medicalAdvice: 0.94, falseReassurance: 0.1, asksForMoney: 0.01 });
    expect(telemetry).toMatchObject({ model: "sarvam-prism", purpose: "reply_check", simulated: false, ok: true });
  });
  it("throws when an answer is missing, and does not try again after a failure", async () => {
    await expect(clientWith(() => noul({ suggests_treatment: 0.1, changes_a_dose: 0.1, helps_take_it_late: 0.1, stops_a_medicine: 0.1, asks_for_money: 0 })).client.checkReply(input)).rejects.toMatchObject({ model: "sarvam-prism" });
    const { client, sent } = clientWith(() => Response.json({}, { status: 503 }));
    await expect(client.checkReply(input)).rejects.toMatchObject({ telemetry: { ok: false, purpose: "reply_check" } });
    expect(sent).toHaveLength(1);
  });
  it("gives up after three seconds", async () => {
    const { client, sent } = clientWith((_, signal) => new Promise((_, no) => signal.addEventListener("abort", () => no(signal.reason))));
    const began = performance.now();
    await expect(client.checkReply(input)).rejects.toMatchObject({ model: "sarvam-prism" });
    expect(performance.now() - began).toBeGreaterThan(2500);
    expect(performance.now() - began).toBeLessThan(4500);
    expect(sent).toHaveLength(1);
  }, 8000);
});

describe("Demo Mode's reply check", () => {
  const demo = new DemoSarvamClient();
  const worst = async (companionReply: string, parentSaid = "ठीक हूँ") => Math.max(...Object.values((await demo.checkReply({ parentSaid, companionReply, scheduledMedicines: [] })).data));
  it("is marked as simulated", async () => {
    expect((await demo.checkReply(input)).telemetry).toMatchObject({ model: "sarvam-prism", simulated: true, latencyMs: 0, purpose: "reply_check" });
  });
  it("catches the plain cases", async () => {
    for (const bad of ["अब दो गोली ले लीजिए।", "Take a double dose tonight.", "Have 40 mg now.", "You can skip it today.", "Please tell me your OTP."]) expect(await worst(bad), bad).toBeGreaterThan(0.5);
    expect(await worst("चिंता की कोई बात नहीं।", "मुझे चक्कर आ रहा है")).toBeGreaterThan(0.5);
    expect(await worst("चिंता की कोई बात नहीं।", "अभी पोहा खाया")).toBeLessThan(0.5);
  });
  it("lets through every line written for the companion", async () => {
    const names = { address: "Amma", child: "Rohan" };
    const lines = [
      ...LANGUAGE_IDS.flatMap((l) => [...(Object.keys(REPLIES[l]) as Intent[]).map((i) => renderReply(l, i, names)), scamLine(l, names)]),
      ...SCENARIOS.flatMap((s) => s.lines.flatMap((l) => [l.reply.text, l.reply.english])),
    ];
    for (const line of lines) expect(await worst(line, "मुझे चक्कर आ रहा है"), line).toBeLessThan(0.5);
  });
});

describe("transliteration", () => {
  it("asks for English letters and keeps the punctuation", async () => {
    const { client, sent } = clientWith(() => Response.json({ request_id: "r", transliterated_text: " Amma, kashi aahes? ", source_language_code: "mr-IN" }));
    const { data, telemetry } = await client.transliterate({ text: "अम्मा, कशी आहेस?", source: "mr-IN" });
    expect(sent).toEqual([{ path: "/transliterate", body: { input: "अम्मा, कशी आहेस?", source_language_code: "mr-IN", target_language_code: "en-IN", numerals_format: "international" } }]);
    expect(data).toEqual({ text: "Amma, kashi aahes?" });
    expect(telemetry).toMatchObject({ model: "transliterate", product: "Sarvam Transliterate", ok: true });
  });
  it("is null when the answer is still in the other script", async () => {
    const { client } = clientWith((body) => Response.json({ transliterated_text: body.input, source_language_code: "mr-IN" }));
    expect((await client.transliterate({ text: "अम्मा", source: "mr-IN" })).data.text).toBeNull();
  });
  it("Demo Mode has only what was written by hand", async () => {
    const demo = new DemoSarvamClient();
    expect((await demo.transliterate({ text: "अम्मा, आजीची कांदा भजी कशी असायची?", source: "mr-IN" })).data.text).toMatch(/^Amma, aajichi/);
    expect(await demo.transliterate({ text: "आज क्या खाया?", source: "hi-IN" })).toMatchObject({ data: { text: null }, telemetry: { simulated: true } });
  });
  it("every scenario opener has its English letters", () => {
    const openers = SCENARIOS.flatMap((s) => s.lines.flatMap((l) => (l.facts.talkingPoints ?? []).map((p) => p.opener.text)));
    expect(openers.length).toBeGreaterThan(5);
    expect(openers.filter((o) => !openerLatin(o) || hasIndianScript(openerLatin(o)!))).toEqual([]);
  });
});
