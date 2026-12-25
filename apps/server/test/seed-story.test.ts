// The sample family's fortnight: right for the hour, right about last night, and nothing given away.
import type { CallExtraction } from "@haalchaal/sarvam";
import { DemoSarvamClient } from "@haalchaal/sarvam";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { openDatabase } from "../src/db.ts";
import { seedIfEmpty } from "../src/seed.ts";
import { drift } from "../src/trend.ts";
import type { Dashboard, StoredAlert, Trends } from "../src/types.ts";

const ist = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`);
function seeded(now: Date) {
  const db = openDatabase(":memory:");
  seedIfEmpty(db, now);
  const app = createApp({ db, sarvam: new DemoSarvamClient(() => now), now: () => now });
  const get = async <T>(path: string) => (await (await app.request(`/api${path}`)).json()) as T;
  return { db, get, dashboard: (id = "sunita") => get<Dashboard>(`/parents/${id}/dashboard`), trends: async (id = "sunita") => get<Trends>(`/parents/${id}/trends`) };
}

describe("the last sample day depends on the hour in India", () => {
  it("before 8 am there has been no call today, and yesterday is complete but for the night", async () => {
    const w = seeded(ist("2026-12-26", "00:10"));
    const d = await w.dashboard();
    expect(d).toMatchObject({ date: "2026-12-26", checkedInToday: false, mood: null, meals: [], medicines: { taken: 0, total: 4 } });
    expect(d.latestCall!.date).toBe("2026-12-25");
    expect((w.db.prepare("SELECT count(DISTINCT date) n FROM calls WHERE parent_id='sunita'").get() as { n: number }).n).toBe(14);
  });
  it("in the morning she has had breakfast and two tablets, and lunch is still to come", async () => {
    const w = seeded(ist("2026-12-26", "08:30"));
    const d = await w.dashboard();
    expect(d).toMatchObject({ checkedInToday: true, medicines: { taken: 2, total: 4 } });
    expect(d.meals.map((m) => m.meal)).toEqual(["breakfast"]);
    expect(d.latestCall!.extraction.summary).toMatch(/this morning/);
    expect((await w.dashboard("raghavan")).meals.map((m) => m.meal)).toEqual(["breakfast"]);
  });
  it("after lunch both parents have had lunch, and only the night doses are open", async () => {
    const w = seeded(ist("2026-12-26", "12:30"));
    for (const [id, taken, total] of [["sunita", 3, 4], ["raghavan", 3, 5]] as const) {
      const d = await w.dashboard(id);
      expect([d.medicines.taken, d.medicines.total]).toEqual([taken, total]);
      expect(d.meals.map((m) => m.meal)).toEqual(["breakfast", "lunch"]);
      expect(d.medicines.items.filter((i) => i.status === "pending").every((i) => i.slot === "night")).toBe(true);
    }
  });
});

describe("what the sample calls say", () => {
  const w = seeded(ist("2026-12-26", "15:30"));
  it("a night tablet and a dinner are reported on the next day's call", () => {
    const rows = w.db.prepare(`SELECT date, call_id FROM doses WHERE slot='night' UNION ALL SELECT date, call_id FROM meals WHERE meal='dinner'`).all() as { date: string; call_id: string }[];
    expect(rows.length).toBeGreaterThan(50);
    for (const r of rows) expect(Date.parse(r.call_id.slice(-10)) - Date.parse(r.date)).toBe(86_400_000);
  });
  it("every quote is something the parent said, wherever the conversation is kept", () => {
    const calls = w.db.prepare("SELECT id, highlights FROM calls WHERE id IN (SELECT call_id FROM turns) ORDER BY parent_id DESC").all() as { id: string; highlights: string }[];
    expect(calls.map((c) => c.id)).toEqual(["sunita-2026-12-26", "raghavan-2026-12-26"]);
    for (const c of calls) {
      const said = (w.db.prepare("SELECT text FROM turns WHERE call_id=? AND role='parent'").all(c.id) as { text: string }[]).map((t) => t.text).join(" ");
      for (const h of JSON.parse(c.highlights) as { original: string }[]) expect(said).toContain(h.original);
    }
  });
  it.each(["08:30", "15:30"])("seeded at %s, the surprise is mentioned and never named", (time) => {
    const { db } = seeded(ist("2026-12-26", time));
    const everything = JSON.stringify([db.prepare("SELECT extraction, highlights FROM calls").all(), db.prepare("SELECT text, english FROM turns").all()]);
    expect(everything).not.toMatch(/sweater|lips are sealed|one sleeve/i);
    const last = db.prepare("SELECT extraction FROM calls WHERE id='sunita-2026-12-26'").get() as { extraction: string };
    expect((JSON.parse(last.extraction) as CallExtraction).summary).toContain("a surprise");
  });
  it("the visits on her sample papers appear on the days they are dated", async () => {
    const day = (await w.trends()).days.find((d) => d.date === "2026-12-18")!;
    expect(day.summary).toMatch(/148\/92/);
  });
  it("Appa has a doctor, someone nearby, and one open alert", async () => {
    const d = await w.dashboard("raghavan");
    expect(d.parent.contacts.map((c) => c.name)).toEqual(["Mani", "Dr. S. Lakshmanan", "Lakshmi"]);
    expect(d.openAlerts.map((a) => `${a.kind}:${a.severity}:${a.probability}`)).toEqual(["memory:info:0.68"]);
    const all = await w.get<StoredAlert[]>("/parents/raghavan/alerts");
    expect(all.map((a) => [a.kind, a.resolution])).toEqual([["missed_medicine", "called"], ["low_mood", "called"], ["memory", null]]);
  });
});

describe("day by day", () => {
  it("each day carries its words, its meals and how many doses were due", async () => {
    const { days } = await seeded(ist("2026-12-26", "15:30")).trends();
    expect(days.at(-1)).toMatchObject({ callId: "sunita-2026-12-26", label: "Warm and cheerful", taken: 3, missed: 0, scheduled: 4, quote: { english: expect.stringMatching(/methi/) } });
    expect(days.at(-2)!.meals.map((m) => m.meal)).toEqual(["breakfast", "lunch", "dinner"]);
    expect(days[5]).toMatchObject({ label: "Missing family", summary: expect.stringMatching(/house feels big/) });
  });
  it("a day without a call is empty, not a guess", async () => {
    const w = seeded(ist("2026-12-26", "00:10"));
    expect((await w.trends()).days.at(-1)).toEqual({ date: "2026-12-26", taken: 0, missed: 0, adherence: null, mood: null, memory: null, scheduled: 4, familyCall: false, callId: null, label: null, summary: null, quote: null, meals: [] });
  });
  it("Appa's recall is drifting down and Amma's one bad day is not a trend", async () => {
    const w = seeded(ist("2026-12-26", "15:30"));
    expect((await w.trends("raghavan")).direction.memory).toEqual({ change: -0.4, label: "falling" });
    expect((await w.trends("sunita")).direction).toMatchObject({ mood: { label: "steady" }, memory: { change: 0, label: "steady" } });
  });
  it("too few days have no direction", () => {
    expect(drift([1, 2, 3, 4, 5, null, null, 4, 3])).toBeNull();
    expect(drift([1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5])).toEqual({ change: 3.5, label: "rising" });
  });
});
