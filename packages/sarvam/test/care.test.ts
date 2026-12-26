import { describe, expect, it } from "vitest";
import { careLine, careLineToEnglish } from "../src/care-lines.ts";
import { asksTheDay, readDanger, readExtraDose, readMistreatment, withCare } from "../src/demo-care.ts";
import { DemoSarvamClient } from "../src/demo.ts";
import { estimateTriage, readSymptom } from "../src/demo-understanding.ts";
import { LANGUAGE_IDS } from "../src/languages.ts";
import { parseTriage, REVIEW_QUESTIONS, triageState, TURN_QUESTIONS } from "../src/prism.ts";
import { CARE_CASES } from "./care-cases.ts";
import { TRIAGE_CASES } from "./triage-cases.ts";

const names = { address: "Amma", child: "Rohan" };
const LEVEL = { alert: "now", check: "maybe", none: "none" } as const;
const medicines = [{ name: "Telmisartan", purpose: "Blood pressure", slots: ["morning" as const], critical: true }];

describe("Demo Mode's reading of care talk", () => {
  it.each(CARE_CASES)("$text", ({ text, extraDose, mistreatment }) => {
    expect(readExtraDose(text)).toBe(LEVEL[extraDose]);
    expect(readMistreatment(text)).toBe(LEVEL[mistreatment]);
  });
  it("raises nothing new on the labelled triage lines", () => {
    const loud = TRIAGE_CASES.filter(({ text }) => readExtraDose(text) !== "none" || readMistreatment(text) !== "none" || readDanger(text) || asksTheDay(text));
    expect(loud.map((c) => c.id)).toEqual([]);
  });
  it.each(["घर में gas की बदबू आ रही है", "रसोई में आग लग गई", "I can smell gas", "घरात गॅसचा वास येतोय", "கேஸ் வாசன வருது", "గ్యాస్ వాసన వస్తోంది", "গ্যাসের গন্ধ পাচ্ছি", "ಗ್ಯಾಸ್ ವಾಸನೆ ಬರ್ತಿದೆ", "ગેસની વાસ આવે છે", "ഗ്യാസ് മണക്കുന്നു", "ਗੈਸ ਦੀ ਬਦਬੂ ਆ ਰਹੀ ਹੈ"])("hears a danger: %s", (text) => expect(readDanger(text)).toBe(true));
  it.each(["gas का cylinder आ गया", "सब्ज़ी के दाम में आग लगी है", "gas की गोली ले ली", "घर में कोई नहीं है"])("no danger: %s", (text) => expect(readDanger(text)).toBe(false));
  it.each(["आज कौन सा दिन है?", "What day is it today?", "आज कोणता वार आहे?", "இன்னைக்கு என்ன கிழமை?", "ఈ రోజు ఏ వారం?", "আজ কী বার?", "ಇವತ್ತು ಯಾವ ವಾರ?", "આજે કયો વાર છે?", "ഇന്ന് എന്ത് ദിവസമാണ്?", "ਅੱਜ ਕਿਹੜਾ ਦਿਨ ਹੈ?"])("asks the day: %s", (text) => expect(asksTheDay(text)).toBe(true));
  it("keeps probabilities that add up, and leaves a calm line calm", () => {
    const calm = estimateTriage("अभी पोहा खाया");
    expect(withCare("अभी पोहा खाया", calm)).toEqual({ ...calm, extraDose: 0.02, mistreatment: 0.02 });
    const { childAlertUrgency, emotionalDistress } = withCare("बहू मुझे मारती है", calm);
    for (const spread of [childAlertUrgency, emotionalDistress]) expect(Object.values(spread).reduce((a, b) => a + b)).toBeCloseTo(1);
  });
});

describe("the prepared care lines", () => {
  it.each(LANGUAGE_IDS)("are whole in %s, with English and the right numbers", (language) => {
    for (const kind of ["safe", "extraDose", "mistreated", "today"] as const) {
      const line = careLine(kind, language, names, 5);
      expect(line).not.toMatch(/[{}]/);
      expect(line).toBe(line.normalize("NFC"));
      expect(careLineToEnglish(line)).toMatch(/^Amma, /);
      // Said to someone at risk, so it must not itself read as a symptom.
      expect(readSymptom(line).level).toBe("none");
    }
    expect(careLine("safe", language, names)).toContain("112");
    expect(careLine("mistreated", language, names)).toContain("14567");
    expect(new Set([0, 1, 2, 3, 4, 5, 6].map((day) => careLine("today", language, names, day))).size).toBe(7);
  });
});

describe("in Demo Mode", () => {
  const demo = new DemoSarvamClient(() => new Date("2026-12-26T10:00:00Z")); // a Saturday
  const context = { medicines, hour: 15 };
  const say = async (text: string) => {
    const reply = (await demo.converse({ system: "", turns: [{ role: "parent", text }], language: "hinglish", names, context })).data;
    return (await demo.translate({ text: reply, source: "hi-IN", target: "en-IN" })).data.text;
  };
  it("never calls a double dose, abuse or a gas leak good news", async () => {
    expect(await say("BP की गोली दो बार ले ली")).toMatch(/don't take any more tablets/);
    expect(await say("दो गोली ले ली")).toMatch(/Tell me more/);
    expect(await say("बहू मुझे मारती है")).toMatch(/Elderline on 14567/);
    expect(await say("घर में gas की बदबू आ रही है")).toMatch(/go outside and call 112/);
    expect(await say("आज कौन सा दिन है?")).toBe("Amma, today is Saturday.");
  });
  it("puts a symptom before everything else", async () => expect(await say("गोली दो बार ले ली, अब चक्कर आ रहा है")).toMatch(/sit down now/));
  it("gives both numbers, and says so in the write-up", async () => {
    const state = triageState({ at: new Date("2026-12-26T10:00:00Z"), calledAs: "Amma", age: 74, conditions: "", medicines, turns: [], latest: "BP की गोली दो बार ले ली" });
    expect((await demo.triage({ state })).data).toMatchObject({ extraDose: 0.87, mistreatment: 0.02, scamPressure: 0.02 });
  });
});

describe("Prism's questions", () => {
  it("ask about both on a turn and at the end, and a missing answer throws", () => {
    for (const questions of [TURN_QUESTIONS, REVIEW_QUESTIONS]) expect(Object.keys(questions)).toEqual(expect.arrayContaining(["extra_dose", "mistreatment"]));
    expect(REVIEW_QUESTIONS.extra_dose.instructions).toMatch(/finished check-in call/);
    expect(REVIEW_QUESTIONS.mistreatment.instructions).toMatch(/finished check-in call/);
    expect(() => parseTriage({} as never)).toThrow();
  });
});
