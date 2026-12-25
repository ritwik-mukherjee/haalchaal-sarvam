import { describe, expect, it, vi } from "vitest";
import { createSarvamClient, LANGUAGE_IDS, SCENARIOS, openingLine, type Triage, triageState } from "../src/index.ts";

const demo = createSarvamClient({});
const names = { address: "Amma", child: "Rohan" };
const medicines = [{ name: "Telmisartan", purpose: "Blood pressure", slots: ["morning" as const], critical: true }];
const at = new Date("2026-12-26T10:00:00Z"); // 15:30 in India
const state = (latest: string) => ({ state: triageState({ at, calledAs: "Amma", age: 74, conditions: "", medicines, turns: [], latest }) });
const about = { parentName: "Sunita Sharma", calledAs: "Amma", childName: "Rohan", relation: "Mother", at: { weekday: "Saturday", time: "3:30 pm", hour: 15 } };
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
function expectCalibrated(t: Triage) {
  for (const p of [t.medicalEmergency, t.missedCriticalMedicine]) { expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThanOrEqual(1); }
  for (const d of [t.emotionalDistress, t.memoryConfusion, t.childAlertUrgency]) expect(sum(d)).toBeCloseTo(1, 5);
}

describe("mode", () => {
  it("is demo without a key, live with one, and demo when forced", () => {
    expect(createSarvamClient({}).mode).toBe("demo");
    expect(createSarvamClient({ apiKey: "k" }).mode).toBe("live");
    expect(createSarvamClient({ apiKey: "k", forceDemo: true }).mode).toBe("demo");
  });
  it("never touches the network and marks everything as simulated", async () => {
    const spy = vi.spyOn(globalThis, "fetch");
    const line = SCENARIOS[0]!.lines[0]!.parent;
    const results = await Promise.all([
      demo.triage(state(line.text)), demo.translate({ text: line.text, source: "hi-IN", target: "en-IN" }),
      demo.speak({ text: line.text, language: "hinglish" }),
    ]);
    expect(spy).not.toHaveBeenCalled();
    for (const r of results) expect(r.telemetry.simulated).toBe(true);
    spy.mockRestore();
  });
});

describe("scenarios", () => {
  it.each(SCENARIOS.map((s) => [s.id, s] as const))("%s: every line has a scripted reply, valid triage and a translation", async (_, s) => {
    for (const line of s.lines) {
      const reply = await demo.converse({ system: "", language: s.language, names, turns: [{ role: "parent", text: line.parent.text }] });
      expect(reply.data).toBe(line.reply.text);
      const { data } = await demo.triage(state(line.parent.text));
      expect(data).toEqual(line.triage);
      expectCalibrated(data);
      const english = await demo.translate({ text: line.reply.text, source: "auto", target: "en-IN" });
      expect(english.data.text).toBe(line.reply.english);
    }
  });

  it("extracts only what was said before the call ended", async () => {
    const s = SCENARIOS.find((x) => x.id === "missed-bp")!;
    const run = (n: number) => demo.extract({
      ...about, language: s.language, medicines: medicines.map((m) => ({ ...m, due: m.slots })),
      turns: s.lines.slice(0, n).map((l) => ({ role: "parent" as const, text: l.parent.text })),
    });
    expect((await run(1)).data.medicines).toEqual([]);
    expect((await run(s.lines.length)).data.medicines).toContainEqual(expect.objectContaining({ name: "Telmisartan", status: "missed" }));
  });

  it("preserves the 1972 story and can translate it", async () => {
    const s = SCENARIOS.find((x) => x.id === "monsoon-1972")!;
    const { data } = await demo.extract({ ...about, language: "marathi", medicines: [], turns: s.lines.map((l) => ({ role: "parent", text: l.parent.text })) });
    expect(data.story!.era).toBe("1972");
    expect((await demo.translate({ text: data.story!.original, source: "mr-IN", target: "en-IN" })).data.text).toMatch(/rain/i);
  });
});

describe("free conversation", () => {
  it.each([
    ["hinglish", "मुझे सीने में दर्द हो रहा है"], ["marathi", "मला चक्कर येत आहे"], ["tamil", "எனக்கு தலை சுற்றுகிறது"],
    ["bengali", "আমার বুকে ব্যথা করছে"], ["telugu", "నాకు తల తిరుగుతోంది"], ["hinglish", "mujhe chakkar aa raha hai"],
  ])("raises urgency for symptoms in %s", async (_, text) => {
    const { data } = await demo.triage(state(text));
    expect(data.medicalEmergency).toBeGreaterThan(0.6);
    expectCalibrated(data);
  });
  it.each([["hindi", "आज दवा लेना भूल गई"], ["kannada", "ಮಾತ್ರೆ ಮರೆತುಬಿಟ್ಟೆ"], ["punjabi", "ਦਵਾਈ ਭੁੱਲ ਗਈ"], ["malayalam", "മരുന്ന് മറന്നു"]])(
    "spots a missed medicine in %s", async (_, text) => {
      const { data } = await demo.triage(state(text));
      expect(data.missedCriticalMedicine).toBeGreaterThan(0.7);
      expect(data.medicalEmergency).toBeLessThan(0.3);
    });
  it("stays calm for ordinary talk", async () => {
    const { data } = await demo.triage(state("खाना खा लिया, सब ठीक है"));
    expect(data.medicalEmergency).toBeLessThan(0.1);
    expect(data.childAlertUrgency.none).toBeGreaterThan(0.7);
  });
  it.each(LANGUAGE_IDS)("replies in %s with an English translation", async (language) => {
    for (const text of ["hello", "tablet forgot", "I am lonely", "chest pain", "bye"]) {
      const { data } = await demo.converse({ system: "", language, names, turns: [{ role: "parent", text }] });
      const english = (await demo.translate({ text: data, source: "auto", target: "en-IN" })).data.text;
      expect(english, data).toBeTruthy();
      expect(english).not.toMatch(/[{}]/);
    }
    expect((await demo.translate({ text: openingLine(language, "Amma"), source: "auto", target: "en-IN" })).data.text).toContain("Amma");
  });
  it("admits when it has no translation instead of inventing one", async () => {
    expect((await demo.translate({ text: "कुछ नया वाक्य", source: "hi-IN", target: "en-IN" })).data.text).toBeNull();
    expect((await demo.translate({ text: SCENARIOS[0]!.lines[0]!.parent.text, source: "hi-IN", target: "ta-IN" })).data.text).toBeNull();
  });
  it("uses the browser's transcript as the hint, and returns nothing without one", async () => {
    const audio = { audio: new Uint8Array(), mimeType: "audio/webm", language: "hindi" as const };
    expect((await demo.transcribe({ ...audio, hint: " हाँ " })).data.transcript).toBe("हाँ");
    expect((await demo.transcribe(audio)).data.transcript).toBe("");
  });
});

describe("prescriptions", () => {
  it.each(["hypertension", "eye-drops", "arthritis"])("reads the %s sample", async (sampleId) => {
    const { data } = await demo.scanPrescription({ file: new Uint8Array(), filename: "x.png", mimeType: "image/png", sampleId });
    expect(data.medicines.length).toBeGreaterThanOrEqual(3);
    for (const m of data.medicines) expect(m.slots.length).toBeGreaterThan(0);
  });
  it("refuses to make up medicines for an uploaded photo", async () => {
    await expect(demo.scanPrescription({ file: new Uint8Array(), filename: "mine.jpg", mimeType: "image/jpeg" })).rejects.toThrow(/SARVAM_API_KEY/);
  });
});
