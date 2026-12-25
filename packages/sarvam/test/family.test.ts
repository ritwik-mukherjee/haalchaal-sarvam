// Talking points, asks, family contact and messages: what the write-up may keep, and what is read out.
import { describe, expect, it } from "vitest";
import { extractionJsonSchema, extractionMessages, parseExtraction } from "../src/extraction.ts";
import { DEMO_MESSAGES, DemoSarvamClient, isSmallTalk, LANGUAGE_IDS, LANGUAGES, openingEnglish, openingLine, openingWithMessage, SCENARIOS, type ExtractInput } from "../src/index.ts";

const SAID = "Rohan का फ़ोन आया था कल। Meera की आवाज़ सुने बहुत दिन हो गए। उससे कहना मैं खुश हूँ।";
const input: ExtractInput = {
  parentName: "Sunita Sharma", calledAs: "Amma", childName: "Rohan", relation: "Mother", language: "hinglish", at: { weekday: "Saturday", time: "3:30 pm", hour: 15 },
  medicines: [{ name: "Telmisartan", purpose: "Blood pressure", aliases: ["Telma 40"], slots: ["morning"], critical: true, due: ["morning"] }],
  turns: [{ role: "agent", text: "नमस्ते" }, { role: "parent", text: SAID }], message: { from: "Rohan", text: "कैसी हो?" },
};
const parse = (o: object, given: ExtractInput = input) => parseExtraction(JSON.stringify({ summary: "Fine.", ...o }), given);
const point = (topic: string, why = "", opener = "") => ({ topic, why, opener });

describe("the write-up's family part", () => {
  it("is empty, not an error, when the model leaves it out or gets it wrong", () => {
    const empty = { talkingPoints: [], asks: [], familyContact: null, messageReply: null };
    expect(parse({})).toMatchObject(empty);
    expect(parse({ talkingPoints: "none", asks: [{ what: 3 }], familyContact: "Rohan", messageReply: 7 })).toMatchObject(empty);
  });
  it("keeps only what the parent really said", () => {
    const real = parse({
      asks: [{ what: "A call from Meera", who: "Meera", quote: "Meera की आवाज़ सुने बहुत दिन हो गए" }, { what: "Money", who: "Rohan", quote: "पैसे भेज दो" }, { what: "A visit", who: "", quote: "" }],
      familyContact: { who: "Rohan", when: "yesterday", quote: "Rohan का फ़ोन आया था कल" }, messageReply: "उससे कहना मैं खुश हूँ।",
    });
    expect(real.asks!.map((a) => a.what)).toEqual(["A call from Meera"]);
    expect(real.familyContact).toMatchObject({ who: "Rohan", when: "yesterday" });
    expect(real.messageReply).toBe("उससे कहना मैं खुश हूँ।");
    expect(parse({ familyContact: { who: "Rohan", when: "today", quote: "हम मिले थे" }, messageReply: "मैं ठीक हूँ" })).toMatchObject({ familyContact: null, messageReply: null });
  });
  it("an unclear day is never counted as today, and there is no reply without a message", () => {
    expect(parse({ familyContact: { who: "Rohan", when: "last week", quote: "Rohan का फ़ोन आया था" } }).familyContact!.when).toBe("earlier");
    expect(parse({ messageReply: "उससे कहना मैं खुश हूँ" }, { ...input, message: null }).messageReply).toBeNull();
  });
  it("drops health, medicines and surprises from the talking points, and keeps three", () => {
    const kept = parse({ talkingPoints: [
      point("Her knee on the stairs"), point("The night tablet"), point("Telma 40 from the chemist"), point("Her surprise", "She is making something"), point("Tea with Kaku", "She felt dizzy after it"),
      point("Something new", "", "अम्मा, BP की गोली ली?"), point("Something else", "", "अम्मा, चक्कर आ रहा है क्या?"),
      point("Poha"), point("The parrot"), point("Methi from Mandai"), point("Knitting"),
    ] }).talkingPoints!;
    expect(kept.map((p) => p.topic)).toEqual(["Poha", "The parrot", "Methi from Mandai"]);
  });
  it("tells the model about the message only when there was one, and asks for every key", () => {
    expect(extractionMessages(input)[0]!.content).toContain("read out a message from Rohan");
    expect(extractionMessages({ ...input, message: null })[0]!.content).toContain("No message was read out");
    expect((extractionJsonSchema(["A"]) as { required: string[] }).required).toEqual(expect.arrayContaining(["talkingPoints", "asks", "familyContact", "messageReply"]));
  });
});

describe("the scenarios", () => {
  it("every quote is in its own line, every opener has English, and nothing is a health worry", async () => {
    const demo = new DemoSarvamClient();
    for (const s of SCENARIOS) {
      expect(s.lines.some((l) => l.facts.talkingPoints?.length), s.id).toBe(true);
      for (const { parent, facts } of s.lines) {
        for (const q of [...(facts.asks ?? []).map((a) => a.quote), facts.messageReply, facts.familyContact?.quote]) if (q) expect(parent.text).toContain(q.text);
        for (const p of facts.talkingPoints ?? []) {
          expect(isSmallTalk({ ...p, opener: p.opener.text }), p.topic).toBe(true);
          expect((await demo.translate({ text: p.opener.text, source: "auto", target: "en-IN" })).data.text).toBe(p.opener.english);
        }
      }
    }
  });
  it("Demo Mode finds nothing for the family in unscripted words", async () => {
    const { data } = await new DemoSarvamClient().extract({ ...input });
    expect(data).toMatchObject({ talkingPoints: [], asks: [], familyContact: null, messageReply: null });
  });
});

describe("a message read out", () => {
  it.each(LANGUAGE_IDS)("in %s keeps the family's words exactly, and asks one question", (language) => {
    const opening = { text: openingLine(language, "Amma", "Rohan"), english: openingEnglish("Amma", "Rohan") };
    const spoken = "Hello $& {from} {text}! 50% off.";
    const { text, english } = openingWithMessage(language, opening, { from: "Aarav", text: "I scored", spoken });
    expect(text).toContain(`: ${spoken} `);
    expect(text).toContain("Aarav");
    expect(text.match(/\?/g)).toHaveLength(1);
    expect(english).toBe("Namaste Amma! This is HaalChaal, a computer helper calling for Rohan. After we talk, I'll tell Rohan how you are. There is a message from Aarav: I scored. Would you like to say something back?");
  });
  it("without a translation it is read as it was written", () => {
    expect(openingWithMessage("tamil", { text: "வணக்கம்!", english: "Vanakkam!" }, { from: "Aarav", text: "I won!", spoken: null }).text).toContain(": I won! ");
  });
  it("each sample parent has three presets, and only those have a Demo translation", async () => {
    const demo = new DemoSarvamClient();
    for (const presets of Object.values(DEMO_MESSAGES)) {
      expect(presets).toHaveLength(3);
      for (const m of presets) expect((await demo.translate({ text: m.text, source: "auto", target: LANGUAGES[m.language].code })).data.text).toBe(m.spoken);
    }
    expect((await demo.translate({ text: "See you soon", source: "auto", target: "ta-IN" })).data.text).toBeNull();
  });
});
