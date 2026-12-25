// medicine matching, course end dates, and validation messages.
import { DemoSarvamClient } from "@haalchaal/sarvam";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { findMedicine } from "../src/calls.ts";
import { openDatabase } from "../src/db.ts";
import { seedIfEmpty } from "../src/seed.ts";
import type { CallStart, Dashboard, Medicine, Parent, PrescriptionResult } from "../src/types.ts";

const NOW = new Date("2026-12-26T10:00:00Z");
function world() {
  const db = openDatabase(":memory:");
  seedIfEmpty(db, NOW);
  const clock = { at: NOW };
  const app = createApp({ db, sarvam: new DemoSarvamClient(), now: () => clock.at });
  const api = async <T>(method: string, path: string, body?: unknown) => {
    const r = await app.request(`/api${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { "content-type": "application/json" } }) });
    return { status: r.status, body: (await r.json()) as T & { error?: { message: string } } };
  };
  return { db, api, clock };
}

describe("which medicine, and for how long", () => {
  it("an exact name wins over a longer or shorter one", () => {
    const list = [{ name: "Metformin" }, { name: "Metformin SR" }, { name: "Calcium with vitamin D3" }];
    expect(findMedicine(list, "Metformin SR")!.name).toBe("Metformin SR");
    expect(findMedicine(list, "metformin")!.name).toBe("Metformin");
    expect(findMedicine(list, "Metformin 500")!.name).toBe("Metformin"); // still forgiving when there is no exact match
    expect(findMedicine(list, "Calcium")!.name).toBe("Calcium with vitamin D3");
    expect(findMedicine(list, "Amlodipine")).toBeUndefined();
  });

  it('a call that says "Metformin SR" records the night tablet, not the morning one', async () => {
    const w = world();
    await w.api<Medicine>("POST", "/parents/sunita/medicines", { name: "Metformin SR", dosage: "500 mg", purpose: "", slots: ["night"], food: "after_food", critical: true });
    w.clock.at = new Date("2026-12-26T15:00:00Z"); // 20:30 in India
    const { callId } = (await w.api<CallStart>("POST", "/calls", { parentId: "sunita" })).body;
    await w.api("POST", `/calls/${callId}/turns`, { text: "Metformin SR tablet le li" });
    await w.api("POST", `/calls/${callId}/end`);
    const items = (await w.api<Dashboard>("GET", "/parents/sunita/dashboard")).body.medicines.items.filter((i) => i.name.startsWith("Metformin"));
    expect(items.map((i) => [i.name, i.slot, i.status])).toEqual([["Metformin", "morning", "taken"], ["Metformin SR", "night", "taken"]]);
  });

  it("a fixed course read again without a duration keeps its last day", async () => {
    const w = world();
    const end = () => (w.db.prepare("SELECT end_date FROM medicines WHERE name='Carboxymethylcellulose eye drops'").get() as { end_date: string | null }).end_date;
    const first = (await w.api<PrescriptionResult>("POST", "/parents/sunita/prescriptions/scan", { sampleId: "eye-drops" })).body;
    await w.api("POST", `/prescriptions/${first.id}/confirm`, { medicines: first.scan.medicines.map((m) => ({ ...m, critical: false })) });
    expect(end()).toBe("2027-01-06"); // 30 days from 8 December, the date on the paper
    const second = (await w.api<PrescriptionResult>("POST", "/parents/sunita/prescriptions/scan", { sampleId: "eye-drops" })).body;
    const strip = second.scan.medicines.filter((m) => m.name.startsWith("Carboxymethylcellulose")).map((m) => ({ ...m, durationDays: null, critical: false }));
    await w.api("POST", `/prescriptions/${second.id}/confirm`, { medicines: strip });
    expect(end()).toBe("2027-01-06"); // 30 days from 8 December, the date on the paper
  });

  it("a new medicine with no duration is still open-ended, an important one never ends, and a finished course is not added", async () => {
    const w = world();
    const scan = (await w.api<PrescriptionResult>("POST", "/parents/sunita/prescriptions/scan", { sampleId: "arthritis" })).body; // written on 15 December
    const rows = scan.scan.medicines.map((m) => ({ ...m, durationDays: m.name === "Paracetamol" ? null : m.durationDays, critical: m.name.startsWith("Calcium") }));
    const done = await w.api<{ added: Medicine[]; updated: Medicine[]; skipped: string[] }>("POST", `/prescriptions/${scan.id}/confirm`, { medicines: rows });
    expect(done.body.added.map((m) => [m.name, m.endDate])).toEqual([["Paracetamol", null]]);
    expect(done.body.skipped).toEqual(["Pantoprazole"]); // five days from the 15th were over on the 19th
    // Shelcal is calcium with vitamin D3, so there is no second calcium tablet at lunch.
    expect(done.body.updated.map((m) => [m.name, m.critical, m.endDate])).toEqual([["Shelcal", true, null]]);
  });
});

describe("what a person is told when a field is wrong", () => {
  it("every message names the field in plain words and says what to do", async () => {
    const w = world();
    const parent = (await w.api<Parent[]>("GET", "/parents")).body[0]!;
    const put = async (change: Record<string, unknown>) => (await w.api("PUT", "/parents/sunita", { ...parent, ...change })).body.error!.message;
    const { callId } = (await w.api<CallStart>("POST", "/calls", { parentId: "sunita" })).body;
    const messages = {
      callTime: await put({ callTime: "25:99" }),
      timezone: await put({ childTimezone: "Mars/Olympus" }),
      age: await put({ age: 39 }),
      ageText: await put({ age: "old" }),
      name: await put({ name: "  " }),
      longName: await put({ name: "x".repeat(81) }),
      contact: await put({ contacts: [{ name: "Asha", relation: "", phone: "" }] }),
      language: await put({ language: "klingon" }),
      both: (await w.api("POST", `/calls/${callId}/turns`, { text: "x", scenarioLine: 0 })).body.error!.message,
      longTurn: (await w.api("POST", `/calls/${callId}/turns`, { text: "x".repeat(2001) })).body.error!.message,
      slots: (await w.api("POST", "/parents/sunita/medicines", { name: "B12", dosage: "", purpose: "", slots: [], food: "any", critical: false })).body.error!.message,
      resolution: (await w.api("POST", "/alerts/seed-alert-3/resolve", { resolution: "ignored" })).body.error!.message,
    };
    expect(messages).toEqual({
      callTime: "Call time: Enter a time such as 14:00.",
      timezone: "Your time zone: Choose a time zone from the list.",
      age: "Age: Enter an age of 40 or more.",
      ageText: "Age: Enter an age in years.",
      name: "Name: This can't be left empty.",
      longName: "Name: Keep this to 80 characters or fewer.",
      contact: "Emergency contacts, row 1, Phone: This can't be left empty.",
      language: "Language: Choose one of the 11 languages.",
      both: "The request was not in the expected form.",
      longTurn: "The request was not in the expected form.",
      slots: "Time of day: Choose at least one time of day.",
      resolution: "Answer: This is not valid.",
    });
    for (const message of Object.values(messages)) expect(message).not.toMatch(/pattern|Too small|Too big|Invalid (option|input|string)|expected (string|number|array|one)|>=|<=/i);
  });
});
