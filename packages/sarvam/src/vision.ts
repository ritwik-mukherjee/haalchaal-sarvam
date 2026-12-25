// Document AI accepts only type, properties, items, description and enum in a schema.
import { DOCUMENT_TYPES, type FoodTiming, FREQUENCIES, type PrescriptionScan, type ScannedMedicine, type Slot } from "./types.ts";

const text = (description: string) => ({ type: "string", description });
const flag = (description: string) => ({ type: "boolean", description });
const pick = (values: string[], description: string) => ({ type: "string", enum: values, description });


export const PRESCRIPTION_SCHEMA = {
  type: "object",
  properties: {
    document_type: pick([...DOCUMENT_TYPES], "What this document is. prescription: a doctor's written list of medicines. medicine_strip: a strip, bottle or box of one medicine. other: anything that is not about medicines"),
    doctor_name: text("Name of the prescribing doctor"),
    patient_name: text("Name of the patient, as written"),
    date: text("Date written on the document, as YYYY-MM-DD. Indian documents put the day first: 05/06/2026 is 5 June 2026"),
    advice: text("General advice on diet, exercise or follow-up, in English"),
    medicines: {
      type: "array",
      description: "Every medicine prescribed, one entry each, in the order written. For a strip or box, the one medicine it holds. Empty for a lab report, a bill, or anything that is not a prescription or a medicine pack. Tests, investigations and advice are not medicines. Skip lines that are crossed out",
      items: {
        type: "object",
        properties: {
          as_written: text("The whole line for this medicine, copied exactly as written, so that a person can check it against the paper"),
          name: text("The medicine's name exactly as written, including letters or numbers that belong to the name (Telma-AM, Glycomet GP 1), without Tab., Cap., Syp. or Inj. and without the strength"),
          generic_name: text("The salt or composition, only if it is printed or written on the document, as on a strip (Telmisartan IP). Empty otherwise. Never work it out from a brand name"),
          dosage: text("Strength, and the amount per dose when it is not one unit: 40 mg; 1 drop; half tablet; 2 tablets; 5 ml"),
          frequency: pick([...FREQUENCIES], "daily for 1-0-1, OD, BD, TDS, QID or HS. alternate_days for alternate days. weekly for once a week. as_needed for SOS, PRN or 'if pain'. unclear when it cannot be read"),
          morning: flag("True if a dose is taken in the morning: the first position in 1-0-1 (also written 1+0+1 or with Devanagari numerals), BD or BID, TDS or TID, QID, or the word morning in any language"),
          afternoon: flag("True if a dose is taken at midday or in the afternoon: the middle position in 1-0-1, TDS or TID, QID"),
          night: flag("True if a dose is taken in the evening, at night or at bedtime: the last position in 1-0-1, BD or BID, TDS or TID, QID, HS"),
          timing_written: flag("True only if the time of day is actually written. False when it is OD or 'once daily' with no time, or cannot be read. Then leave morning, afternoon and night false"),
          food_timing: pick(["before_food", "after_food", "any"], "before_food for AC, BF, BBF, empty stomach, or 'before food' in any language. after_food for PC, AF, or 'after food' in any language. any when nothing is written"),
          duration_days: { type: "integer", description: "Length of the course in days: 'x 5 days' is 5; '2 weeks' or 2/52 is 14; '1 month' or 1/12 is 30. Leave empty for 'to continue' or when it is not written" },
          purpose: text("What it is for, only if written on the document"),
        },
      },
    },
  },
};

export const VISION_INSTRUCTIONS = [
  "This should be an Indian doctor's prescription or a medicine strip. It may be handwritten, photographed at an angle, and written in English mixed with Hindi, Marathi, Tamil or another Indian language.",
  "First decide document_type. If it is not a prescription or a medicine pack, return an empty medicines list.",
  "Copy names and numbers exactly as written. Do not correct a spelling, turn a brand name into its generic, or fill in a usual dose or timing.",
  "If a word or a number cannot be read with confidence, leave that field empty. Never choose the nearest likely medicine.",
  "Doctors' shorthand: 1-0-1 is morning-afternoon-night. OD once a day, BD or BID twice, TDS or TID three times, QID four times, HS at bedtime, SOS or PRN only when needed. AC, BF or BBF before food; PC or AF after food. x 5/7 is five days, x 2/52 two weeks, x 1/12 one month.",
].join(" ");

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const record = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const oneOf = <T extends string>(values: readonly T[], v: unknown): T | null => (values as readonly string[]).includes(str(v)) ? (str(v) as T) : null;

/** Rows without a readable name are dropped. Anything that is not a prescription or a pack yields no medicines. */
export function parsePrescription(result: Record<string, unknown>, annotations: Record<string, unknown>): PrescriptionScan {
  const documentType = oneOf(DOCUMENT_TYPES, result.document_type);
  const usable = documentType === null || documentType === "prescription" || documentType === "medicine_strip";
  const rows = usable && Array.isArray(result.medicines) ? result.medicines : [];
  const notes = Array.isArray(annotations?.medicines) ? annotations.medicines : [];
  const medicines = rows.flatMap((row, i): ScannedMedicine[] => {
    const r = record(row), note = record(notes[i]);
    const name = str(r.name);
    if (!name) return [];
    const slots = (["morning", "afternoon", "night"] as const satisfies Slot[]).filter((slot) => r[slot] === true);
    // A found field carries a confidence above 0. One that was not found reports 0, which is not "sure it is false".
    const read = ["name", "dosage", ...slots].map((field) => record(note[field]).confidence).filter((c): c is number => typeof c === "number");
    const food = str(r.food_timing);
    return [{
      name,
      genericName: str(r.generic_name),
      dosage: str(r.dosage),
      slots,
      food: (food === "before_food" || food === "after_food" ? food : "any") satisfies FoodTiming,
      frequency: oneOf(FREQUENCIES, r.frequency) ?? "unclear",
      timingWritten: r.timing_written === true && slots.length > 0,
      durationDays: typeof r.duration_days === "number" && r.duration_days > 0 ? Math.round(r.duration_days) : null,
      purpose: str(r.purpose),
      asWritten: str(r.as_written),
      confidence: read.length ? Math.min(...read) : null,
    }];
  });
  return {
    documentType, doctor: str(result.doctor_name) || null, patient: str(result.patient_name) || null,
    date: str(result.date) || null, advice: str(result.advice) || null, medicines,
  };
}

/** True when the names share no word, so the family is asked before a spouse's prescription is added. */
export function differentPatient(patient: string | null, parentName: string): boolean {
  const words = (s: string) => new Set(s.toLowerCase().replace(/\b(mrs?|ms|smt|shri|sri|dr)\b\.?/g, " ").split(/[^\p{L}]+/u).filter((w) => w.length > 1));
  if (!patient) return false;
  const a = words(patient), b = words(parentName);
  return a.size > 0 && ![...a].some((w) => b.has(w));
}

/** Only a daily medicine with a written time belongs on a daily schedule without a second look. */
export const addByDefault = (m: ScannedMedicine): boolean => m.frequency === "daily" && m.slots.length > 0;
