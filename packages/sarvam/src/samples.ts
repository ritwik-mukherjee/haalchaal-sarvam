import type { PrescriptionScan, ScannedMedicine } from "./types.ts";

const m = (name: string, dosage: string, slots: ScannedMedicine["slots"], food: ScannedMedicine["food"], durationDays: number | null, purpose: string, confidence: number): ScannedMedicine =>
  ({ name, genericName: "", dosage, slots, food, frequency: "daily", timingWritten: true, durationDays, purpose, asWritten: "", confidence });

/** What the three bundled sample prescriptions say. Doctors and patients are made up. */
export const DEMO_PRESCRIPTIONS: Record<string, PrescriptionScan> = {
  hypertension: {
    documentType: "prescription", doctor: "Dr. Meera Joshi", patient: "Sunita Sharma", date: "2026-12-18",
    advice: "Reduce salt. Walk for 30 minutes daily. Review after 1 month.",
    medicines: [
      m("Telmisartan", "40 mg", ["morning"], "after_food", 30, "Blood pressure", 0.98),
      m("Metformin", "500 mg", ["morning", "night"], "after_food", 30, "Diabetes", 0.97),
      m("Amlodipine", "5 mg", ["night"], "after_food", 30, "Blood pressure", 0.94),
    ],
  },
  "eye-drops": {
    documentType: "prescription", doctor: "Dr. S. Venkataraman", patient: "Raghavan Iyer", date: "2026-12-08",
    advice: "Wear dark glasses outdoors. Do not rub the eye. No head bath for 10 days. Wait 5 minutes between two drops. Review after 1 week.",
    medicines: [
      m("Moxifloxacin eye drops", "0.5%, 1 drop, right eye", ["morning", "afternoon", "night"], "any", 7, "Prevents infection", 0.93),
      m("Prednisolone acetate eye drops", "1%, 1 drop, right eye", ["morning", "afternoon", "night"], "any", 21, "Reduces swelling", 0.91),
      m("Carboxymethylcellulose eye drops", "0.5%, 1 drop, both eyes", ["morning", "night"], "any", 30, "Dryness", 0.88),
    ],
  },
  arthritis: {
    documentType: "prescription", doctor: "Dr. Kavita Nair", patient: "Sunita Sharma", date: "2026-12-15",
    advice: "Warm compress twice daily. Avoid sitting on the floor. Knee exercises as shown.",
    medicines: [
      m("Paracetamol", "650 mg", ["morning", "night"], "after_food", 5, "Knee pain", 0.96),
      m("Pantoprazole", "40 mg", ["morning"], "before_food", 5, "Protects the stomach", 0.95),
      m("Calcium with vitamin D3", "500 mg", ["afternoon"], "after_food", 60, "Bone strength", 0.92),
    ],
  },
};
