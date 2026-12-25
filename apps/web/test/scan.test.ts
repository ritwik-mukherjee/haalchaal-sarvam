import type { ScannedMedicine } from "@haalchaal/sarvam/types";
import type { Medicine, PrescriptionResult } from "@haalchaal/server/types";
import { addByDefault as serverRule } from "@haalchaal/sarvam";
import { describe, expect, it } from "vitest";
import { addByDefault, effect, frequencyNote, looksImportant, toConfirm, toRows } from "../src/lib/scan.ts";

const TODAY = "2026-12-25";
const read = (over: Partial<ScannedMedicine> = {}): ScannedMedicine => ({
  name: "Telma 40", genericName: "", dosage: "40 mg", slots: ["morning"], food: "after_food", frequency: "daily", timingWritten: true,
  durationDays: null, purpose: "", asWritten: "Tab Telma 40 1-0-0", confidence: 0.95, ...over,
});
const scheduled = (over: Partial<Medicine> = {}): Medicine => ({
  id: "m1", parentId: "p", name: "Telmisartan", dosage: "40 mg", purpose: "Blood pressure", slots: ["morning"], food: "after_food", aliases: ["Telma 40"],
  critical: true, source: "manual", startDate: "2026-12-01", endDate: null, ...over,
});
const rows = (medicines: ScannedMedicine[], matches: (Medicine | null)[] = [], ended: (string | null)[] = []) =>
  toRows({ scan: { medicines } as PrescriptionResult["scan"], matches, ended });
const row = (over: Partial<ScannedMedicine> = {}, match: Medicine | null = null, ended: string | null = null) => rows([read(over)], [match], [ended])[0]!;

describe("which rows start ticked", () => {
  it("follows the same rule as the server's package", () => {
    for (const m of [read(), read({ frequency: "weekly" }), read({ slots: [] }), read({ frequency: "unclear" })]) expect(addByDefault(m)).toBe(serverRule(m));
  });
  it("leaves out anything not daily and any course already over", () => {
    expect(row().include).toBe(true);
    expect(row({ frequency: "weekly" }).include).toBe(false);
    expect(row({}, null, "2026-12-20").include).toBe(false);
  });
  it("says what happens to a weekly medicine", () => {
    expect(frequencyNote(row({ frequency: "weekly" }))).toBe("Weekly: not added to the daily schedule");
    expect(frequencyNote({ frequency: "weekly", include: true })).toMatch(/every day/);
    expect(frequencyNote(row())).toBeNull();
  });
});

describe("importance", () => {
  it("is kept from the schedule, or suggested by the purpose or the name", () => {
    expect(row({ name: "Shelcal" }, scheduled()).critical).toBe(true);
    expect(row({ name: "Shelcal" }, scheduled({ critical: false })).critical).toBe(false);
    expect(row().critical).toBe(true);
    expect(looksImportant({ name: "X", purpose: "Diabetes" })).toBe(true);
  });
  it.each(["Metoprolol", "Amlodipine", "Donepezil"])("%s matters", (name) => expect(looksImportant({ name, purpose: "" })).toBe(true));
  it.each(["Paracetamol", "Pantoprazole", "Calcium with vitamin D3", "Shelcal"])("%s does not", (name) => expect(looksImportant({ name, purpose: "" })).toBe(false));
});

describe("what a row would do", () => {
  it("is new, no change, or a list of changes", () => {
    expect(effect(row(), TODAY)).toBe("New");
    expect(effect(row({}, scheduled()), TODAY)).toBe("No change");
    expect(effect(row({ dosage: "80 mg", slots: ["morning", "night"] }, scheduled()), TODAY)).toBe("Changes: dose 40 mg to 80 mg, time morning to morning and night");
    expect(effect({ ...row({}, scheduled()), critical: false }, TODAY)).toBe("Changes: no longer important");
  });
  it("compares the last day of a course", () => {
    const match = scheduled({ critical: false, endDate: "2026-12-29" });
    expect(effect({ ...row({ durationDays: 5 }, match), critical: false }, TODAY)).toBe("No change");
    expect(effect({ ...row({ durationDays: 7 }, match), critical: false }, TODAY)).toBe("Changes: last day 29 Dec to 31 Dec");
  });
  it("does not trust an old match once the name is edited", () => {
    expect(effect({ ...row({}, scheduled()), name: "Telma AM" }, TODAY)).toMatch(/^Name edited/);
  });
});

it("sends only ticked rows, without the page's own fields", () => {
  const [first, second] = rows([read({ name: " Telma 40 " }), read({ frequency: "weekly" })]);
  const sent = toConfirm([first!, second!]);
  expect(sent).toHaveLength(1);
  expect(sent[0]!.name).toBe("Telma 40");
  for (const field of ["key", "include", "confidence", "match", "ended", "readAs"]) expect(sent[0]).not.toHaveProperty(field);
});
