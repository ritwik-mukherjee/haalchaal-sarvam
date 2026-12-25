import { createSarvamClient, LANGUAGE_IDS, LANGUAGES } from "@haalchaal/sarvam";
import { EXAMPLES, PARENT_UI, parentUi } from "@haalchaal/sarvam/parent-ui";
import type { TriageMedicine } from "@haalchaal/sarvam/types";
import { describe, expect, it } from "vitest";

const bp: TriageMedicine = { name: "Telmisartan", purpose: "Blood pressure", slots: ["morning"] };
const judge = async (text: string) => (await createSarvamClient({ apiKey: undefined, forceDemo: true }).triage({
  state: {
    now: { weekday: "Friday", time: "2 pm", hour: 14, partOfDay: "afternoon" }, parent: { calledAs: "Amma", age: 74, conditions: "" },
    medicines: { importantDueNow: [bp], importantLater: [], other: [] }, conversation: [{ speaker: "parent", text }], latestParentLine: text,
  },
})).data;

describe.each(LANGUAGE_IDS)("the parent's screen in %s", (id) => {
  const ui = parentUi(id, { address: "Amma", child: "Rohan" });
  it("has every word, with the names filled in and no English letters", () => {
    expect(Object.keys(PARENT_UI[id]).sort()).toEqual(Object.keys(PARENT_UI.hindi).sort());
    for (const [key, text] of Object.entries(ui)) expect(text.replace("{name}", ""), key).not.toMatch(/[A-Za-z{}]/);
    expect(ui.ring).toContain("{name}");
  });
  it("is written in the language's own script", () => {
    const script = /\p{Script=Devanagari}|\p{Script=Tamil}|\p{Script=Telugu}|\p{Script=Bengali}|\p{Script=Kannada}|\p{Script=Gujarati}|\p{Script=Malayalam}|\p{Script=Oriya}|\p{Script=Gurmukhi}/u;
    expect(LANGUAGES[id].native).toMatch(script);
    for (const text of Object.values(ui)) expect(text).toMatch(script);
  });
  it("offers examples that Demo Mode understands", async () => {
    const [tablet, dizzy, lonely] = await Promise.all(EXAMPLES[id].map((e) => judge(e.text)));
    expect(tablet!.missedCriticalMedicine).toBeGreaterThan(0.5);
    expect(dizzy!.medicalEmergency).toBeGreaterThan(0.5);
    expect(lonely!.emotionalDistress.low).toBeLessThan(0.5);
  });
});
