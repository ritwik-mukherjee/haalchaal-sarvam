import type { Slot } from "@haalchaal/sarvam/types";
import type { Bilingual, DoctorData, Medicine, Parent } from "@haalchaal/server/types";
import { pronouns } from "./family.ts";
import { capital, day, FOOD_LABEL, INDIA, SLOT_LABEL } from "./format.ts";

export interface MedicineLine { id: string; name: string; dosage: string; purpose: string; when: string; critical: boolean; taken: number; reported: number; missed: string[] }
export interface Concern { date: string; what: string; quote: Bilingual | null }
export interface DoctorSheet {
  medicines: MedicineLine[];
  offSchedule: string[];
  concerns: Concern[];
  recall: { date: string; what: string }[];
  /** Days with a mood score, and those under 3 of 5. */
  mood: { days: number; low: string[] };
  skippedMeals: { date: string; meals: string }[];
  poorSleep: string[];
  daysWithCall: number;
}

/** Alerts that a doctor would want to hear about, in words that make no claim of their own. */
const SAID: Partial<Record<string, string>> = { emergency: "Described symptoms on a call", low_mood: "Sounded low or upset" };
const indiaDay = (at: string) => new Date(at).toLocaleDateString("en-CA", { timeZone: INDIA });
const missedOn = (date: string, slot: Slot, slots: Slot[]) => (slots.length > 1 ? `${day(date)} (${SLOT_LABEL[slot].toLowerCase()})` : day(date));
const newestFirst = <T extends { date: string }>(list: T[]) => list.sort((a, b) => b.date.localeCompare(a.date));

/** `calls` newest first, as the server sends them. */
export function doctorSheet({ medicines, doses, calls, alerts }: DoctorData): DoctorSheet {
  const line = (m: Medicine): MedicineLine => {
    const own = doses.filter((d) => d.medicineId === m.id);
    return {
      id: m.id, name: m.name, dosage: m.dosage, purpose: m.purpose, critical: m.critical,
      when: [m.slots.map((s) => SLOT_LABEL[s]).join(" and "), FOOD_LABEL[m.food]].filter(Boolean).join(", "),
      taken: own.filter((d) => d.status === "taken").length, reported: own.length,
      missed: own.filter((d) => d.status === "missed").map((d) => missedOn(d.date, d.slot, m.slots)),
    };
  };
  const moods = new Map<string, number>();
  for (const c of calls) if (c.extraction.moodScore !== null && !moods.has(c.date)) moods.set(c.date, c.extraction.moodScore);
  const skipped = new Map<string, Set<string>>();
  for (const c of calls.toReversed()) for (const m of c.extraction.meals) if (!m.eaten) skipped.set(c.date, (skipped.get(c.date) ?? new Set()).add(m.meal));
  return {
    medicines: medicines.map(line),
    offSchedule: [...new Set(calls.flatMap((c) => c.extraction.offSchedule ?? []))],
    concerns: newestFirst<Concern>([
      ...alerts.flatMap((a) => { const what = SAID[a.kind]; return what ? [{ date: indiaDay(a.createdAt), what, quote: { original: a.excerpt, english: a.excerptEnglish } }] : []; }),
      ...calls.flatMap((c) => (c.extraction.complaints ?? []).map((what) => ({ date: c.date, what: capital(what), quote: null }))),
    ]),
    // Good recall is noted on calls too. From 4 of 5 up it is ordinary, so only what was said on a lower day is a slip.
    recall: newestFirst(calls.flatMap((c) => ((c.extraction.memoryScore ?? 5) >= 4 ? [] : c.extraction.memoryCues).map((what) => ({ date: c.date, what: capital(what) })))),
    mood: { days: moods.size, low: [...moods].filter(([, score]) => score < 3).map(([date]) => date).sort() },
    skippedMeals: [...skipped].map(([date, meals]) => ({ date, meals: [...meals].join(" and ") })),
    poorSleep: [...new Set(calls.filter((c) => c.extraction.sleep === "poor").map((c) => c.date))].sort(),
    daysWithCall: new Set(calls.map((c) => c.date)).size,
  };
}

/** A first draft for the family to change. Each one asks, and none of them suggests an answer. */
export function questions(sheet: DoctorSheet, { calledAs, relation }: Pick<Parent, "calledAs" | "relation">): string[] {
  const { they } = pronouns(relation);
  const missed = sheet.medicines.filter((m) => m.missed.length && m.critical).map((m) => m.name);
  const symptom = sheet.concerns.find((c) => c.what === SAID.emergency);
  const slips = new Set(sheet.recall.map((r) => r.date)).size;
  return [
    symptom && `On ${day(symptom.date)} ${calledAs} described the symptoms above. Do they need a check?`,
    missed.length && `What should ${calledAs} do when ${they} ${they === "they" ? "miss" : "misses"} a dose of ${missed.join(" or ")}?`,
    slips > 1 && `${calledAs} had small slips of recall on ${slips} days. Is it worth a proper memory test?`,
    `Are all of these medicines still right for ${calledAs} together?`,
  ].filter((q): q is string => Boolean(q));
}

/** The doctor among the family's contacts, if there is one. */
export const doctorOf = (parent: Pick<Parent, "contacts">) => parent.contacts.find((c) => /^dr\b/i.test(c.name) || /doctor|physician|ologist/i.test(c.relation)) ?? null;
