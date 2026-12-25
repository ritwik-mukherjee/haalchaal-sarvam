import type { Frequency, ScannedMedicine } from "@haalchaal/sarvam/types";
import type { Medicine, PrescriptionResult } from "@haalchaal/server/types";
import type { ConfirmMedicine } from "../api.ts";
import { day, FOOD_LABEL, SLOT_LABEL } from "./format.ts";

export type Row = ConfirmMedicine & {
  key: number; include: boolean; confidence: number | null;
  /** The name as it was read, so an edit can be told from the original. */
  readAs: string;
  match: Medicine | null; ended: string | null;
};

// Same rule as addByDefault in packages/sarvam/src/vision.ts, whose entry point would bring the SDK into the browser.
export const addByDefault = (m: Pick<ScannedMedicine, "frequency" | "slots">) => m.frequency === "daily" && m.slots.length > 0;

/** Suggests "important" where a missed dose matters. Many prescriptions don't say what a medicine is for, so names count too. The family has the final say. */
export const looksImportant = (m: { name: string; genericName?: string; purpose: string }) =>
  /pressure|\bbp\b|diabet|sugar|heart|thyroid|blood thinner|epilep|seizure|parkinson|dementia|alzheimer/i.test(m.purpose)
  || /telmi|telma|sartan|amlod|amlong|\w+olol\b|\w+april\b|metformin|glycomet|gli(mepiride|clazide|pizide)|gliptin|gliflozin|insulin|ecosprin|clopid|warfarin|acitrom|xaban|thyro|eltroxin|digoxin|levetiracetam|phenytoin|valpro|carbamazepine|levodopa|syndopa|donepezil/i.test(`${m.name} ${m.genericName ?? ""}`);

export const toRows = ({ scan, matches, ended }: Pick<PrescriptionResult, "scan" | "matches" | "ended">): Row[] =>
  scan.medicines.map((m, key) => {
    const match = matches[key] ?? null, over = ended[key] ?? null;
    return { ...m, key, readAs: m.name, match, ended: over, include: addByDefault(m) && !over, critical: match?.critical || looksImportant(m) };
  });

export const toConfirm = (rows: Row[]): ConfirmMedicine[] =>
  rows.filter((r) => r.include).map(({ key: _k, include: _i, confidence: _c, readAs: _r, match: _m, ended: _e, ...m }) => ({ ...m, name: m.name.trim() }));

const FREQUENCY: Record<Exclude<Frequency, "daily">, string> = {
  alternate_days: "Alternate days", weekly: "Weekly", as_needed: "Only when needed", other: "Not a daily medicine", unclear: "How often is unclear",
};
export function frequencyNote({ frequency, include }: Pick<Row, "frequency" | "include">): string | null {
  if (frequency === "daily") return null;
  return include ? `${FREQUENCY[frequency]}: if you add it, the companion will ask about it every day` : `${FREQUENCY[frequency]}: not added to the daily schedule`;
}

const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** What adding this row would do to the schedule: "New", "No change" or "Changes: ...". `today` is the date in India. */
export function effect(r: Row, today: string): string {
  if (r.name.trim() !== r.readAs) return "Name edited: it is matched to the schedule when you add it";
  const { match } = r;
  if (!match) return "New";
  const slots = (list: Medicine["slots"]) => list.map((s) => SLOT_LABEL[s].toLowerCase()).join(" and ") || "no time";
  const changes: string[] = [];
  const compare = (label: string, before: string, after: string) => { if (before !== after) changes.push(`${label} ${before || "blank"} to ${after || "blank"}`); };
  compare("dose", match.dosage, r.dosage.trim());
  compare("time", slots(match.slots), slots(r.slots));
  compare("food", FOOD_LABEL[match.food] || "any time", FOOD_LABEL[r.food] || "any time");
  if (match.critical !== r.critical) changes.push(r.critical ? "now important" : "no longer important");
  // An important or ongoing medicine keeps going whatever the paper says. See the confirm route.
  if (match.endDate && r.critical) changes.push("no end date");
  else if (match.endDate && r.durationDays) compare("last day", day(match.endDate), day(addDays(today, r.durationDays - 1)));
  return changes.length ? `Changes: ${changes.join(", ")}` : "No change";
}

export const MAX_FILE = 15 * 1024 * 1024;

/** Names typed with commas between them, each once. The server keeps at most eight, of 80 letters each. */
export const aliasList = (typed: string): string[] =>
  [...new Set(typed.split(/[,\n]/).map((name) => name.replace(/\s+/g, " ").trim().slice(0, 80)).filter(Boolean))].slice(0, 8);
