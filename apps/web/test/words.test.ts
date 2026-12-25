import type { Dashboard } from "@haalchaal/server/types";
import { describe, expect, it } from "vitest";
import { ago, lowerFirst, tel, whenFor } from "../src/lib/format.ts";
import { missingText, panelCaption } from "../src/lib/prism.ts";
import { langOf } from "../src/lib/script.ts";
import { headline, safetyNote } from "../src/lib/today.ts";
import { directionText, dosesText, mealsText } from "../src/lib/trends.ts";
import { browserCode, longestWait, pickVoice, readingTime, sentences, silentNote } from "../src/lib/voice.ts";

describe("times", () => {
  const now = new Date("2026-12-25T08:47:00Z");
  it("says how long ago, then the time in both places", () => {
    expect(whenFor("2026-12-25T08:35:00Z", now, "Pune", "Europe/London")).toBe("12 minutes ago, 2:05 pm in Pune, 8:35 am for you");
  });
  it("adds the date once it was another day in India, and drops a second time that is the same", () => {
    expect(whenFor("2026-12-23T08:35:00Z", now, "Pune", "Asia/Kolkata")).toBe("2 days ago, 23 Dec, 2:05 pm in Pune");
  });
  it.each([["2026-12-25T08:46:40Z", "just now"], ["2026-12-25T08:46:00Z", "1 minute ago"], ["2026-12-25T07:40:00Z", "1 hour ago"], ["2026-12-25T09:00:00Z", "just now"]])("%s is %s", (at, text) => {
    expect(ago(at, now)).toBe(text);
  });
  it("keeps names in a mood label, and digits in a phone link", () => {
    expect(lowerFirst("Missing Aarav")).toBe("missing Aarav");
    expect(tel("+91 98220 (12345)")).toBe("tel:+919822012345");
  });
});

describe("today's headline", () => {
  const view = (over: object) => headline({
    parent: { calledAs: "Amma" }, openAlerts: [], checkedInToday: true, safety: { turns: 3, unchecked: 0, reviewed: true }, mood: { score: 4, label: "Bright" }, ...over,
  } as unknown as Dashboard);
  it("says all is well only when the call was checked and there was enough to tell", () => {
    expect(view({})).toBe("Amma is doing well today.");
    expect(view({ mood: null })).toBe("A short call with Amma today. Not enough to tell.");
    expect(view({ safety: { turns: 3, unchecked: 3, reviewed: true } })).toBe("Today's call with Amma wasn't safety-checked.");
    expect(view({ safety: { turns: 3, unchecked: 1, reviewed: true } })).toBe("Today's call with Amma wasn't fully safety-checked.");
    expect(view({ safety: { turns: 0, unchecked: 0, reviewed: false } })).toBe("Today's call with Amma wasn't safety-checked.");
  });
  it("puts alerts first", () => {
    const safety = { turns: 3, unchecked: 1, reviewed: false };
    expect(view({ safety, openAlerts: [{ severity: "critical", kind: "emergency" }] })).toBe("Call Amma now.");
    expect(view({ safety, openAlerts: [{ severity: "warning", kind: "missed_medicine" }] })).toBe("Amma needs a little attention.");
    expect(view({ safety, openAlerts: [{ severity: "warning", kind: "unchecked" }] })).toBe("Today's call with Amma wasn't fully safety-checked.");
    expect(view({ checkedInToday: false })).toBe("No call with Amma yet today.");
  });
  it("counts what Prism missed", () => {
    expect(safetyNote({ turns: 4, unchecked: 2, reviewed: true }, "Amma")).toBe("Prism didn't answer on 2 of 4 things Amma said. Read the summary, or call.");
    expect(safetyNote({ turns: 4, unchecked: 0, reviewed: false }, "Amma")).toMatch(/whole call/);
    expect(safetyNote({ turns: 0, unchecked: 0, reviewed: true }, "Amma")).toBeNull();
  });
});

describe("the Prism panel", () => {
  it("never calls old numbers live", () => {
    expect(panelCaption({ simulated: false, stale: true, final: false })).toBe("Earlier turn");
    expect(panelCaption({ simulated: false, stale: true, final: true })).toBe("Earlier turn");
    expect(panelCaption({ simulated: false, stale: false, final: true })).toBe("Review of the whole call");
    expect(panelCaption({ simulated: false, stale: false, final: false })).toMatch(/^Live/);
    expect(missingText({ hasNumbers: true, final: false })).toMatch(/nothing has been checked/);
    expect(missingText({ hasNumbers: false, final: true })).not.toMatch(/numbers/);
  });
});

describe("trends in words", () => {
  it("covers every dose on the schedule", () => {
    expect(dosesText({ taken: 2, missed: 1, scheduled: 4 })).toBe("2 of 4 doses taken, 1 missed, 1 not reported");
    expect(dosesText({ taken: 0, missed: 0, scheduled: 4 })).toBe("No doses reported");
    expect(dosesText({ taken: 3, missed: 0, scheduled: 2 })).toBe("3 of 3 doses taken");
    expect(dosesText({ taken: 0, missed: 0, scheduled: 0 })).toBe("No medicines on the schedule");
  });
  it("gives the direction and the meals", () => {
    expect(directionText({ change: -0.62, label: "falling" })).toBe("Going down, by about 0.6 over the two weeks.");
    expect(directionText(null)).toMatch(/^Too few days/);
    expect(mealsText([{ meal: "lunch", eaten: true, detail: "dal rice" }, { meal: "dinner", eaten: false, detail: "" }])).toBe("Lunch: dal rice. Dinner: skipped");
  });
});

describe("the browser's voice", () => {
  it("speaks every word, a sentence at a time", () => {
    const text = "पाऊस आला. आम्ही भिजलो! Dose is 2.5 mg today. मग घरी गेलो। शेवट";
    expect(sentences(text)).toEqual(["पाऊस आला.", "आम्ही भिजलो!", "Dose is 2.5 mg today.", "मग घरी गेलो।", "शेवट"]);
    expect(sentences("नमस्ते")).toEqual(["नमस्ते"]);
  });
  it("allows more time than the slowest voice needs, however long the story", () => {
    expect(longestWait("x".repeat(321))).toBeGreaterThan(321 * 90);
    expect(readingTime("x".repeat(1000))).toBe(25_000);
  });
  it("finds a voice by language, and Odia by its standard code", () => {
    const voices = [{ lang: "en-GB" }, { lang: "hi_IN" }, { lang: "or-IN" }];
    expect(pickVoice(voices, "hi-IN")).toEqual({ voice: voices[1], borrowed: false });
    expect(pickVoice(voices, "od-IN")).toEqual({ voice: voices[2], borrowed: false });
    expect(pickVoice(voices, "mr-IN")).toEqual({ voice: voices[1], borrowed: true }); // the same script, read by a Hindi voice
    expect(pickVoice(voices, "ta-IN")).toBeUndefined();
    expect(browserCode("od-IN")).toBe("or-IN");
  });
  it("says when there is no sound", () => {
    expect(silentNote("no-voice", "marathi", "call", true)).toBe("No Marathi voice in this browser, so there is no sound.");
    expect(silentNote("failed", "hinglish", "story", false)).toBe("Your browser's Hindi voice didn't work, so this story is shown without sound.");
    expect(silentNote("spoken", "marathi", "call", true)).toBeNull();
    expect(silentNote("stopped", "marathi", "call", true)).toBeNull();
  });
  it("tags a quote by its script, and by the parent's language where scripts are shared", () => {
    expect(langOf("छत्री बंद केली", "marathi")).toBe("mr-IN");
    expect(langOf("छत्री बंद केली", "tamil")).toBe("hi-IN");
    expect(langOf("ಕನ್ನಡ", "hinglish")).toBe("kn-IN");
    expect(langOf("BP tablet", "tamil")).toBe("ta-IN");
  });
});
