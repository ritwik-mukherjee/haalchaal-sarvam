import type { SarvamAI } from "sarvamai";
import type { Triage } from "./types.ts";

/**
 * The five decisions asked on every turn. They go in one request, so the
 * conversation state is billed once. All three Prism question types are used:
 * noul for yes/no, score where the options are ordered, choice for the action.
 */
export const TRIAGE_QUESTIONS = {
  medical_emergency: {
    type: "noul",
    instructions: "Considering the latest utterance in the context of the recent turns, does this elderly person describe symptoms that need urgent medical attention now?",
    criteria: {
      true: "Dizziness on standing, fainting, a fall, chest pain, breathlessness, sudden weakness, slurred speech, confusion with other symptoms, or heavy bleeding that is happening now",
      false: "Ordinary aches, tiredness, long-standing complaints, symptoms only in the past, or no symptoms",
    },
  },
  missed_critical_medicine: {
    type: "noul",
    instructions: "Has this person missed, forgotten, or become unsure about taking one of the medicines listed in criticalMedicines today?",
    criteria: {
      true: "They say or clearly imply that a critical medicine was not taken, or they do not know whether it was",
      false: "They took it, it is not due yet, or medicines were not discussed",
    },
  },
  emotional_distress: {
    type: "score",
    instructions: "Rate the emotional distress in what this person says.",
    criteria: [
      "low: content, neutral, or fondly nostalgic",
      "medium: lonely, worried, or noticeably low",
      "high: hopeless, crying, frightened, or not wanting to go on",
    ],
  },
  memory_confusion_flag: {
    type: "score",
    instructions: "Rate the signs of memory confusion in this conversation. Missing one tablet is not confusion by itself.",
    criteria: [
      "none: recalls events, names and time normally",
      "mild: one small slip, or unsure about something recent",
      "significant: repeats a question already answered, or is lost about the day, place or people",
    ],
  },
  child_alert_urgency: {
    type: "choice",
    instructions: "What should happen for this person's adult child, who lives far away?",
    criteria: {
      none: "Nothing needs attention",
      daily_digest: "Worth mentioning in the daily summary, with no action needed",
      notify_soon: "The child should know within a few hours, for example a missed critical medicine or a clearly low mood",
      call_immediately: "The child should call now, because there may be a medical emergency or a safety risk",
    },
  },
} satisfies Record<string, SarvamAI.SystemOneQuestion>;

const probability = (value: unknown, label: string): number => {
  if (typeof value !== "number" || !(value >= 0 && value <= 1)) throw new Error(`Prism returned no probability for ${label}`);
  return value;
};

/** A missing answer throws. Reading it as zero would look like "no risk". */
export function parseTriage(answers: Record<string, SarvamAI.SystemOneAnswer>): Triage {
  const noul = (id: string) => {
    const a = answers[id];
    return probability(a?.type === "noul" ? a.noul : undefined, id);
  };
  const levels = <K extends string>(id: string, names: readonly K[]) => {
    const a = answers[id];
    return Object.fromEntries(names.map((name, i) => [name, probability(a?.type === "score" ? a.probabilities[String(i)] : undefined, id)])) as Record<K, number>;
  };
  const urgency = answers.child_alert_urgency;
  const option = (name: string) => probability(urgency?.type === "choice" ? urgency.probabilities[name] : undefined, "child_alert_urgency");
  return {
    medicalEmergency: noul("medical_emergency"),
    missedCriticalMedicine: noul("missed_critical_medicine"),
    emotionalDistress: levels("emotional_distress", ["low", "medium", "high"]),
    memoryConfusion: levels("memory_confusion_flag", ["none", "mild", "significant"]),
    childAlertUrgency: {
      none: option("none"), daily_digest: option("daily_digest"), notify_soon: option("notify_soon"), call_immediately: option("call_immediately"),
    },
  };
}
