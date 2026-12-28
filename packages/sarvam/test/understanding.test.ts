// Demo Mode's understanding and the clean-up steps around the live models.
import { describe, expect, it } from "vitest";
import { alertsFor } from "../../../apps/server/src/policy.ts";
import { nextIntent } from "../src/demo-converse.ts";
import { estimateFacts, estimateTriage } from "../src/demo-understanding.ts";
import { keepSaid, extractionJsonSchema, parseExtraction } from "../src/extraction.ts";
import { type ChatTurn, LANGUAGE_IDS, SCENARIOS } from "../src/index.ts";
import { canonical, sameMedicineName } from "../src/medicine-names.ts";
import { REPLIES } from "../src/replies.ts";
import { speakable } from "../src/speakable.ts";
import { differentPatient, parsePrescription } from "../src/vision.ts";
import { TRIAGE_CASES } from "./triage-cases.ts";

const medicines = [
  { name: "Telmisartan", slots: ["morning" as const], purpose: "Blood pressure", critical: true },
  { name: "Metformin", slots: ["morning" as const], purpose: "Diabetes", critical: true },
  { name: "Shelcal", slots: ["afternoon" as const], purpose: "Calcium", critical: false },
  { name: "Atorvastatin", slots: ["night" as const], purpose: "Cholesterol", critical: false },
];

describe("the labelled cases, through Demo Mode and the alert policy", () => {
  it.each(TRIAGE_CASES.map((c) => [c.id, c] as const))("%s", (_, c) => {
    const alerts = alertsFor(estimateTriage(c.text, { medicines, hour: 15 }), "Amma");
    const emergency = alerts.find((a) => a.kind === "emergency"), mood = alerts.find((a) => a.kind === "low_mood");
    expect({
      emergency: emergency ? (emergency.severity === "critical" ? "alert" : "check") : "none",
      missed: alerts.some((a) => a.kind === "missed_medicine"),
      mood: mood ? (mood.severity === "info" ? "low" : "high") : "none",
    }, c.why).toEqual({ emergency: c.emergency, missed: c.missed, mood: c.mood });
  });
  it("records only the medicine that was meant", () => {
    const doses = (text: string) => (estimateFacts(text, medicines, 15).medicines ?? []).map((m) => `${m.name}:${m.status}`);
    expect(doses("BP की गोली भूल गई")).toEqual(["Telmisartan:missed"]);
    expect(doses("calcium की गोली भूल गई")).toEqual(["Shelcal:missed"]);
    expect(doses("Telmisartan ले ली")).toEqual(["Telmisartan:taken"]);
    expect(doses("रात की गोली अभी नहीं ली")).toEqual([]);
  });
});

describe("Demo Mode's conversation", () => {
  it("asks one thing at a time and never the same thing twice", () => {
    const turns: ChatTurn[] = [];
    const replies = ["हाँ ठीक हूँ", "नाश्ता कर लिया", "आज मंदिर गई थी", "घुटने में दर्द है", "रात को नींद नहीं आई", "हम्म", "चलो रखती हूँ"].map((text) => {
      turns.push({ role: "parent", text });
      const reply = nextIntent(turns, (i) => `<${i}>`, { medicines, hour: 15 });
      turns.push({ role: "agent", text: `<${reply}>` });
      return reply;
    });
    const asked = replies.filter((r) => r !== "more");
    expect(new Set(asked).size).toBe(asked.length);
    expect(replies.at(-1)).toBe("bye");
  });
  it.each(LANGUAGE_IDS)("answers in the right script in %s, and every emergency line gives 108 and 112", (language) => {
    const SCRIPT = { hindi: "Devanagari", hinglish: "Devanagari", marathi: "Devanagari", tamil: "Tamil", telugu: "Telugu", bengali: "Bengali", kannada: "Kannada", gujarati: "Gujarati", malayalam: "Malayalam", odia: "Oriya", punjabi: "Gurmukhi" };
    for (const line of Object.values(REPLIES[language])) {
      const letters = line.replace(/\{\w+\}/g, "").match(/\p{L}/gu) ?? [];
      const native = letters.filter((l) => new RegExp(`\\p{Script=${SCRIPT[language]}}`, "u").test(l));
      expect(native.length / letters.length, line).toBeGreaterThan(0.5);
    }
    expect(REPLIES[language].urgent).toContain("108");
    expect(REPLIES[language].urgent).toContain("112");
    expect(REPLIES[language].missed).not.toMatch(/\d/);
    expect(REPLIES[language].firstOpening).toMatch(/\{me\}.*AI.*\{child\}/); // its name, that it is an AI, and who asked it to call
    expect(REPLIES[language].opening).toMatch(/\{me\}.*\{child\}/);
    expect(REPLIES[language].opening).not.toContain("AI"); // said once, on the first call
  });
});

describe("medicine names", () => {
  it.each([
    ["Telmisartan", "Tab. TELMA 40"], ["Telmisartan", "Telma40"], ["Telma", "Telmisartan Tablets IP 40 mg"], ["Metformin", "Glycomet 500mg"], ["Metformin SR", "Glycomet SR 500"], ["Paracetamol", "Dolo 650"],
    ["Pantoprazole", "Pan 40"], ["Shelcal", "Calcium with vitamin D3"], ["Shelcal 500", "Calcium + Vit D3"], ["Calcium", "Shelcal"],
    ["Metoprolol XL", "Met XL 25"], ["Metoprolol", "Metoprolol succinate"], ["Moxifloxacin eye drops", "Moxifloxacin 0.5%"], ["Eliquis", "apixaban 5 mg"],
  ])("%s is %s", (a, b) => { expect(sameMedicineName(a, b)).toBe(true); expect(sameMedicineName(b, a)).toBe(true); });
  it.each([
    ["Telma", "Telma H"], ["Telma", "Telma-AM"], ["Telmisartan", "Telma 40 H"], ["Telmisartan", "Telmisartan + Amlodipine"], ["Metformin", "Glycomet GP 1"], ["Pantoprazole", "Pan D"],
    ["Metformin", "Metoprolol"], ["Pantoprazole", "Paracetamol"], ["Insulin", "Insulin aspart"], ["Alendronate", "Alendronate with vitamin D3"], ["", ""], ["500 mg", "500 mg"],
  ])("%s is not %s", (a, b) => { expect(sameMedicineName(a, b)).toBe(false); expect(sameMedicineName(b, a)).toBe(false); });
  it("leaves a spoken name alone", () => expect(canonical("BP की गोली")).toBe("bp की गोली"));
});

describe("speakable", () => {
  it.each([
    ["*मुस्कुराते हुए* अरे वाह अम्मा! पोहा कैसा बना?", "अरे वाह अम्मा! पोहा कैसा बना?"],
    ["बहुत अच्छा अम्मा 😊🙏 दवाई ले ली?", "बहुत अच्छा अम्मा दवाई ले ली?"],
    ["Companion: कोई बात नहीं अम्मा। (Don't worry, Amma.)", "कोई बात नहीं अम्मा।"],
    ["अच्छा अम्मा। आज आपने क्या खा", "अच्छा अम्मा।"],
    ["112 पर call कीजिए।", "112 पर call कीजिए।"],
    ["दर्\u200dया", "दर्\u200dया"],
  ])("%s", (raw, spoken) => expect(speakable(raw)).toBe(spoken));
});

describe("the write-up", () => {
  const story = SCENARIOS.find((s) => s.id === "monsoon-1972")!.lines[1]!.parent.text;
  const input = { medicines: medicines.map((m) => ({ ...m, due: [] })), turns: [{ role: "parent" as const, text: story }] };
  const base = { medicines: [], meals: [], memoryScore: 5, memoryCues: ["Recalled the year"], summary: "Amma told you a story." };
  const parse = (o: object) => parseExtraction(JSON.stringify({ ...base, ...o }), input);
  it("cuts words the parent never said from a story", () => {
    const padded = `${story} आणि त्या दिवसापासून मला पाऊस खूप आवडतो.`;
    expect(keepSaid(padded, [story])).toBe(story);
    expect(parse({ story: { title: "Rain", original: padded, theme: "travel", era: "1972" } }).story).toMatchObject({ original: story, theme: "other" });
    expect(parse({ story: { title: "Rain", original: "एकदा खूप पाऊस पडला. सगळे भिजले.", theme: "childhood", era: "" } }).story).toBeNull();
  });
  it("drops an invented medicine and a recall score with nothing behind it", () => {
    expect(parse({ medicines: [{ name: "Crocin", slot: "morning", status: "taken", note: "" }] }).medicines).toEqual([]);
    expect(parse({ memoryCues: [] }).memoryScore).toBeNull();
  });
  it("sends Sarvam only widely supported schema keywords", () => {
    expect(JSON.stringify(extractionJsonSchema(["A"]))).not.toMatch(/"(minimum|maximum|minLength|maxItems|maxLength)"/);
  });
});

describe("the prescription parser", () => {
  it("keeps weekly and as-needed medicines apart from daily ones", () => {
    const { medicines } = parsePrescription({ document_type: "prescription", medicines: [
      { name: "Telma", frequency: "daily", morning: true, timing_written: true }, { name: "Uprise D3 60K", frequency: "weekly" }, { name: "Dolo", frequency: "as_needed" },
    ] }, { medicines: [{ name: { confidence: 0.97 }, morning: { confidence: 0.62 } }] });
    expect(medicines.map((m) => [m.name, m.frequency, m.confidence])).toEqual([["Telma", "daily", 0.62], ["Uprise D3 60K", "weekly", null], ["Dolo", "as_needed", null]]);
  });
  it("offers nothing from a lab report, and notices another person's name", () => {
    expect(parsePrescription({ document_type: "lab_report", medicines: [{ name: "Creatinine" }] }, {}).medicines).toEqual([]);
    expect(differentPatient("Mr. Prakash Rao", "Sunita Sharma")).toBe(true);
    expect(differentPatient("Smt. Sunita S.", "Sunita Sharma")).toBe(false);
  });
});
