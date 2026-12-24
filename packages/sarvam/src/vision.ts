import type { FoodTiming, PrescriptionScan, ScannedMedicine, Slot } from "./types.ts";

const text = (description: string) => ({ type: "string", description });
const flag = (description: string) => ({ type: "boolean", description });

/** Document AI accepts only type, properties, items, description and enum. */
export const PRESCRIPTION_SCHEMA = {
  type: "object",
  properties: {
    doctor_name: text("Name of the prescribing doctor"),
    patient_name: text("Name of the patient"),
    date: text("Date on the prescription, as YYYY-MM-DD"),
    advice: text("General advice on diet, exercise or follow-up, in English"),
    medicines: {
      type: "array",
      description: "Every medicine prescribed, or the medicine named on the strip",
      items: {
        type: "object",
        properties: {
          name: text("Medicine name without form or strength, for example Telmisartan"),
          dosage: text("Strength or amount per dose, for example 40 mg or 1 drop"),
          morning: flag("True if taken in the morning. In the 1-0-1 notation this is the first digit. OD means morning unless stated otherwise"),
          afternoon: flag("True if taken in the afternoon. In the 1-0-1 notation this is the second digit"),
          night: flag("True if taken in the evening or at night. In the 1-0-1 notation this is the last digit. BD means morning and night, HS means night"),
          food_timing: { type: "string", enum: ["before_food", "after_food", "any"], description: "AC means before food, PC means after food" },
          duration_days: { type: "integer", description: "Length of the course in days" },
          purpose: text("What it is for, only if written on the document"),
        },
      },
    },
  },
};

export const VISION_INSTRUCTIONS =
  "This is an Indian doctor's prescription or a medicine strip, possibly handwritten or in more than one script. Copy what is written. Leave a field empty when it cannot be read. Never guess a medicine name or a dose.";

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const record = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** Rows without a readable name are dropped. Rows without timing are kept, and the family fills the timing in. */
export function parsePrescription(result: Record<string, unknown>, annotations: Record<string, unknown>): PrescriptionScan {
  const rows = Array.isArray(result.medicines) ? result.medicines : [];
  const notes = Array.isArray(annotations?.medicines) ? annotations.medicines : [];
  const medicines = rows.flatMap((row, i): ScannedMedicine[] => {
    const r = record(row);
    const name = str(r.name);
    if (!name) return [];
    const confidence = record(record(notes[i]).name).confidence;
    const food = str(r.food_timing);
    return [{
      name,
      dosage: str(r.dosage),
      slots: (["morning", "afternoon", "night"] as const satisfies Slot[]).filter((slot) => r[slot] === true),
      food: (food === "before_food" || food === "after_food" ? food : "any") satisfies FoodTiming,
      durationDays: typeof r.duration_days === "number" && r.duration_days > 0 ? Math.round(r.duration_days) : null,
      purpose: str(r.purpose),
      confidence: typeof confidence === "number" ? confidence : null,
    }];
  });
  return {
    doctor: str(result.doctor_name) || null, patient: str(result.patient_name) || null,
    date: str(result.date) || null, advice: str(result.advice) || null, medicines,
  };
}
