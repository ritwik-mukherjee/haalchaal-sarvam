// which dose a statement lands on.
import { DemoSarvamClient, type SarvamClient } from "@haalchaal/sarvam";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { reportedSlots } from "../src/calls.ts";
import { openDatabase } from "../src/db.ts";
import { seedIfEmpty } from "../src/seed.ts";
import type { CallEnd, CallStart, Medicine, PrescriptionResult, Trends } from "../src/types.ts";

const ist = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`);
const med = (slots: Medicine["slots"]): Medicine => ({ id: "m", parentId: "p", name: "Metformin", dosage: "", purpose: "", slots, food: "any", aliases: [], critical: true, source: "manual", startDate: "2026-12-01", endDate: null });

function world(seededAt: Date, sarvam: SarvamClient = new DemoSarvamClient()) {
  const db = openDatabase(":memory:");
  seedIfEmpty(db, seededAt);
  const clock = { at: seededAt };
  const app = createApp({ db, sarvam, now: () => clock.at });
  const api = async <T>(method: string, path: string, body?: unknown) => {
    const r = await app.request(`/api${path}`, { method, ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { "content-type": "application/json" } }) });
    return { status: r.status, body: (await r.json()) as T };
  };
  const call = async (parentId: string, text: string, endAt?: Date) => {
    const { callId } = (await api<CallStart>("POST", "/calls", { parentId })).body;
    await api("POST", `/calls/${callId}/turns`, { text });
    if (endAt) clock.at = endAt;
    return (await api<CallEnd>("POST", `/calls/${callId}/end`)).body;
  };
  const doses = (medicineId: string, date: string) => Object.fromEntries(
    (db.prepare("SELECT slot,status FROM doses WHERE medicine_id=? AND date=? ORDER BY slot").all(medicineId, date) as { slot: string; status: string }[]).map((r) => [r.slot, r.status]));
  const twiceADay = async () => {
    const scan = (await api<PrescriptionResult>("POST", "/parents/sunita/prescriptions/scan", { sampleId: "hypertension" })).body;
    await api("POST", `/prescriptions/${scan.id}/confirm`, { medicines: scan.scan.medicines.map((m) => ({ ...m, critical: true })) });
  };
  return { api, db, call, doses, clock, twiceADay };
}

describe("the rule", () => {
  it("fills due slots nobody has reported, and corrects only the latest when all are reported", () => {
    expect(reportedSlots(med(["morning", "night"]), 20, ["morning"])).toEqual([{ slot: "night", day: 0 }]);
    expect(reportedSlots(med(["morning", "night"]), 20, [])).toEqual([{ slot: "morning", day: 0 }, { slot: "night", day: 0 }]);
    expect(reportedSlots(med(["morning", "night"]), 20, ["morning", "night"])).toEqual([{ slot: "night", day: 0 }]);
    expect(reportedSlots(med(["morning"]), 15, ["morning"])).toEqual([{ slot: "morning", day: 0 }]);
  });
  it("sends a dose that is not due yet to yesterday, never to the future", () => {
    expect(reportedSlots(med(["night"]), 11)).toEqual([{ slot: "night", day: -1 }]);
    expect(reportedSlots(med(["afternoon", "night"]), 9)).toEqual([{ slot: "night", day: -1 }]);
    expect(reportedSlots(med(["night"]), 19)).toEqual([{ slot: "night", day: 0 }]);
  });
});

describe("twice a day", () => {
  it('"I forgot the Metformin" at 8 pm records tonight\'s dose and leaves the morning alone', async () => {
    const w = world(ist("2026-12-26", "15:30"));
    await w.twiceADay();
    w.clock.at = ist("2026-12-26", "20:00");
    await w.call("sunita", "Metformin ki goli bhool gayi");
    expect(w.doses("sunita-metformin", "2026-12-26")).toEqual({ morning: "taken", night: "missed" });
    const today = (await w.api<Trends>("GET", "/parents/sunita/trends")).body.days.at(-1)!;
    expect(today).toMatchObject({ taken: 3, missed: 1, adherence: 75 });
  });
  it('"I took the Metformin" at 8 pm does not erase a miss recorded that morning', async () => {
    const w = world(ist("2026-12-26", "09:00"));
    await w.twiceADay();
    await w.call("sunita", "Metformin ki goli bhool gayi"); // corrects the seeded morning dose: the only due slot
    expect(w.doses("sunita-metformin", "2026-12-26")).toEqual({ morning: "missed" });
    w.clock.at = ist("2026-12-26", "20:00");
    await w.call("sunita", "Metformin tablet le li");
    expect(w.doses("sunita-metformin", "2026-12-26")).toEqual({ morning: "missed", night: "taken" });
  });
  it("a call left open from 10 am to 8 pm records only what was due when she spoke", async () => {
    const w = world(ist("2026-12-27", "09:00"));
    await w.twiceADay();
    w.clock.at = ist("2026-12-27", "10:00");
    await w.call("sunita", "Metformin tablet le li", ist("2026-12-27", "20:00"));
    expect(w.doses("sunita-metformin", "2026-12-27")).toEqual({ morning: "taken" });
  });
});

describe("night tablets", () => {
  it("a call that crosses midnight records the missed night dose on the day it was said", async () => {
    const w = world(ist("2026-12-26", "15:30"));
    w.clock.at = ist("2026-12-26", "23:50");
    const end = await w.call("sunita", "Atorvastatin ki goli bhool gayi", ist("2026-12-27", "00:10"));
    expect(end.call!.date).toBe("2026-12-26");
    expect(w.doses("sunita-atorvastatin", "2026-12-26")).toEqual({ night: "missed" });
  });
  it('"I took the Donepezil" at 11:30 am never marks tonight\'s dose', async () => {
    const w = world(ist("2026-12-26", "11:30"));
    await w.call("raghavan", "Donepezil மாத்திரை போட்டுக்கிட்டேன்");
    expect(w.doses("raghavan-donepezil", "2026-12-26")).toEqual({}); // tonight is still to come
    expect(w.doses("raghavan-donepezil", "2026-12-25")).toEqual({ night: "taken" }); // yesterday was already on record
  });
  it('"I forgot it last night" fills yesterday when yesterday was not reported', async () => {
    const w = world(ist("2026-12-26", "11:30"));
    w.db.exec("DELETE FROM doses WHERE medicine_id='raghavan-donepezil' AND date='2026-12-25'"); // as it would be after a real daytime call
    await w.call("raghavan", "Donepezil மாத்திரை மறந்துட்டேன்");
    expect(w.doses("raghavan-donepezil", "2026-12-25")).toEqual({ night: "missed" });
    expect(w.doses("raghavan-donepezil", "2026-12-26")).toEqual({});
  });
});
