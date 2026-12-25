import type { Dashboard, DoctorData } from "@haalchaal/server/types";
import { describe, expect, it } from "vitest";
import { doctorOf, doctorSheet, questions } from "../src/lib/doctor.ts";
import { lastSpokeText, lateNote, messageStatus, moodEffectText, pronouns, weekText } from "../src/lib/family.ts";
import { aliasList } from "../src/lib/scan.ts";
import { htmlLang } from "../src/lib/script.ts";
import { headline, needsNumbers, toneOf } from "../src/lib/today.ts";

describe("calling the parent", () => {
  it("takes pronouns from the relation, and guesses nothing", () => {
    expect(pronouns("Mother").they).toBe("she");
    expect(pronouns("Father-in-law").they).toBe("he");
    expect(pronouns("Grandmother").their).toBe("her");
    expect(pronouns("Parent").they).toBe("they");
  });
  it("says when they last spoke, as a fact", () => {
    const last = (daysAgo: number, who = "Rohan") => lastSpokeText({ date: "2026-12-20", who, daysAgo }, "Amma", "Rohan");
    expect(last(0)).toBe("You spoke to Amma today.");
    expect(last(1)).toBe("You spoke to Amma yesterday.");
    expect(last(6)).toBe("You last spoke to Amma six days ago.");
    expect(last(1, "Aarav")).toBe("Aarav spoke to Amma yesterday.");
    expect(lastSpokeText(null, "Amma", "Rohan")).toMatch(/^Your first call/);
  });
  it("never scolds about a quiet week", () => {
    expect(weekText({ thisWeek: 0, lastWeek: 3 })).toBe("Three times last week. This week is still open.");
    expect(weekText({ thisWeek: 0, lastWeek: 0 })).toBe("This week is still open.");
    expect(weekText({ thisWeek: 1, lastWeek: 3 })).toBe("Once this week, three times last week.");
    expect(weekText({ thisWeek: 3, lastWeek: 1 })).toBe("Three times this week, up from once last week.");
    expect(weekText({ thisWeek: 2, lastWeek: 0 })).toBe("Twice this week.");
  });
  it("does not claim a lift that is not there", () => {
    expect(moodEffectText({ after: 4.1, otherwise: 3.6, days: 14 }, "Amma")).not.toMatch(/No lift/);
    expect(moodEffectText({ after: 3.6, otherwise: 3.6, days: 14 }, "Amma")).toMatch(/No lift/);
  });
  it("warns when it is late in India", () => {
    expect(lateNote(new Date("2026-12-25T18:00:00Z"), "Pune")).toMatch(/late in Pune/);
    expect(lateNote(new Date("2026-12-25T09:00:00Z"), "Pune")).toBeNull();
  });
  it("says where a message has got to", () => {
    expect(messageStatus({ status: "waiting", deliveredAt: null }, "Amma")).toBe("Waiting for the next check-in with Amma");
    expect(messageStatus({ status: "answered", deliveredAt: "2026-12-25T08:34:00Z" }, "Amma")).toBe("Read out to Amma at 2:04 pm, 25 Dec");
  });
});

describe("today", () => {
  const view = (relation: string, count: number) => headline({
    parent: { calledAs: "Amma", relation }, openAlerts: [], checkedInToday: true, safety: { turns: 3, unchecked: 0, reviewed: true }, mood: { score: 4, label: "Bright" }, talkingPoints: Array.from({ length: count }, () => ({ topic: "", why: "", opener: null })),
  } as unknown as Dashboard);
  it("leads with what the parent has to tell", () => {
    expect(view("Mother", 3)).toBe("Amma is doing well. She has three things to tell you.");
    expect(view("Parent", 1)).toBe("Amma is doing well. They have one thing to tell you.");
    expect(view("Mother", 0)).toBe("Amma is doing well today.");
  });
  it("takes its colour from the worst open alert", () => {
    expect(toneOf([{ severity: "info" }])).toBe("calm");
    expect(toneOf([{ severity: "info" }, { severity: "warning" }])).toBe("attention");
    expect(toneOf([{ severity: "warning" }, { severity: "critical" }])).toBe("critical");
  });
  it("gives the emergency numbers once", () => {
    expect(needsNumbers({ kind: "emergency", detail: "From inside India, 108 is an ambulance and 112 is any emergency." })).toBe(false);
    expect(needsNumbers({ kind: "low_mood", detail: "Call and stay on the line." })).toBe(true);
    expect(needsNumbers({ kind: "scam", detail: "1930 is India's cyber-crime helpline." })).toBe(false);
  });
});

describe("the page for the doctor", () => {
  const call = (date: string, extraction: object) => ({ date, extraction: { medicines: [], meals: [], moodScore: null, memoryScore: null, memoryCues: [], ...extraction } });
  const data = {
    from: "2026-12-12", to: "2026-12-25",
    medicines: [
      { id: "a", name: "Apixaban", dosage: "5 mg", purpose: "Blood thinner", slots: ["morning", "night"], food: "any", critical: true },
      { id: "b", name: "Shelcal", dosage: "", purpose: "", slots: ["afternoon"], food: "after_food", critical: false },
    ],
    doses: [
      { medicineId: "a", date: "2026-12-18", slot: "morning", status: "taken" }, { medicineId: "a", date: "2026-12-18", slot: "night", status: "missed" },
    ],
    calls: [
      call("2026-12-24", { moodScore: 4.5, memoryScore: 4.8, memoryCues: ["Recalled a childhood game in detail"] }),
      call("2026-12-20", { moodScore: 2.5, memoryScore: 3.4, memoryCues: ["asked twice what day it was"], complaints: ["knee pain"], sleep: "poor", meals: [{ meal: "lunch", eaten: false, detail: "" }] }),
      call("2026-12-20", { moodScore: 4, memoryScore: null }),
    ],
    alerts: [
      { kind: "emergency", createdAt: "2026-12-22T20:00:00Z", excerpt: "चक्कर आ रहा है", excerptEnglish: "I feel dizzy" },
      { kind: "scam", createdAt: "2026-12-21T09:00:00Z", excerpt: "OTP", excerptEnglish: null },
    ],
  } as unknown as DoctorData;
  const sheet = doctorSheet(data);
  it("counts only what was said about each medicine", () => {
    expect(sheet.medicines[0]).toMatchObject({ taken: 1, reported: 2, missed: ["18 Dec (night)"], when: "Morning and Night" });
    expect(sheet.medicines[1]).toMatchObject({ taken: 0, reported: 0, missed: [], when: "Afternoon, after food" });
  });
  it("lists symptoms by their day in India, and leaves a scam out", () => {
    expect(sheet.concerns.map((c) => [c.date, c.what])).toEqual([["2026-12-23", "Described symptoms on a call"], ["2026-12-20", "Knee pain"]]);
  });
  it("does not call good recall a slip", () => {
    expect(sheet.recall).toEqual([{ date: "2026-12-20", what: "Asked twice what day it was" }]);
  });
  it("uses the day's latest mood, and names skipped meals and bad nights", () => {
    expect(sheet.mood).toEqual({ days: 2, low: ["2026-12-20"] });
    expect(sheet.skippedMeals).toEqual([{ date: "2026-12-20", meals: "lunch" }]);
    expect(sheet.poorSleep).toEqual(["2026-12-20"]);
    expect(sheet.daysWithCall).toBe(2);
  });
  it("asks, and never answers", () => {
    const asked = questions(sheet, { calledAs: "Appa", relation: "Father" });
    expect(asked[1]).toBe("What should Appa do when he misses a dose of Apixaban?");
    expect(asked.every((q) => q.endsWith("?"))).toBe(true);
  });
  it("finds the family's doctor", () => {
    expect(doctorOf({ contacts: [{ id: "1", name: "Mani", relation: "Friend", phone: "" }, { id: "2", name: "S. Rao", relation: "Cardiologist", phone: "" }] })?.name).toBe("S. Rao");
    expect(doctorOf({ contacts: [] })).toBeNull();
  });
});

it("reads other names from a line of text", () => {
  expect(aliasList(" Telma 40,  BP  की गोली, ,Telma 40")).toEqual(["Telma 40", "BP की गोली"]);
  expect(aliasList(Array.from({ length: 12 }, (_, i) => `n${i}`).join(","))).toHaveLength(8);
});
it("tags Odia with its standard code", () => {
  expect(htmlLang("od-IN")).toBe("or-IN");
  expect(htmlLang("mr-IN")).toBe("mr-IN");
});
