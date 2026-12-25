import type { Triage } from "@haalchaal/sarvam";
import type { AlertKind, Severity } from "./types.ts";

export interface AlertDraft { kind: AlertKind; severity: Severity; title: string; detail: string; /** Null when Prism did not answer. */ probability: number | null }

/**
 * Thresholds on Prism's calibrated probabilities. They are uneven on purpose:
 * a false alarm costs one phone call, a missed emergency costs far more. So a
 * critical alert needs only even odds, and the uncertain band below it still
 * asks for a human look.
 */
export const THRESHOLDS = {
  emergency: 0.5,
  emergencyUncertain: 0.3,
  missedMedicine: 0.6,
  highDistress: 0.5,
  anyDistress: 0.65,
  significantConfusion: 0.5,
  anyConfusion: 0.65,
  /** Prism's own answer to "what should happen": notify soon or call now, when nothing more specific fired. */
  checkIn: 0.6,
} as const;

export const SEVERITY_ORDER: Record<Severity, number> = { critical: 0, warning: 1, info: 2 };

const emergencyRisk = (t: Triage) => Math.max(t.medicalEmergency, t.childAlertUrgency.call_immediately);
const round = (n: number) => Math.round(n * 100) / 100;

export function alertsFor(t: Triage, calledAs: string): AlertDraft[] {
  const drafts: AlertDraft[] = [];
  const add = (kind: AlertKind, severity: Severity, probability: number, title: string, detail: string) =>
    drafts.push({ kind, severity, title, detail, probability: round(probability) });

  const risk = emergencyRisk(t);
  if (risk >= THRESHOLDS.emergency) add("emergency", "critical", risk, `Call ${calledAs} now`, `${calledAs} may need medical help. If you can't get through, ring an emergency contact.`);
  else if (risk >= THRESHOLDS.emergencyUncertain) add("emergency", "warning", risk, `Check on ${calledAs} today`, "Symptoms came up that may or may not be serious.");

  if (t.missedCriticalMedicine >= THRESHOLDS.missedMedicine) {
    add("missed_medicine", "warning", t.missedCriticalMedicine, "Important medicine missed", `${calledAs} has missed, or isn't sure about, a medicine marked important. Ask the doctor before taking a late dose.`);
  }

  const { medium, high } = t.emotionalDistress;
  if (high >= THRESHOLDS.highDistress) add("low_mood", "warning", high, `${calledAs} is very upset`, "This sounded like more than an ordinary low day.");
  else if (medium + high >= THRESHOLDS.anyDistress) add("low_mood", "info", medium + high, `${calledAs} sounded low`, "Hearing your voice today would help.");

  const { mild, significant } = t.memoryConfusion;
  if (significant >= THRESHOLDS.significantConfusion) add("memory", "warning", significant, "Clear signs of confusion", "Worth mentioning to the doctor if it happens again.");
  else if (mild + significant >= THRESHOLDS.anyConfusion) add("memory", "info", mild + significant, "Small recall slip", "One slip is common. The trend matters more.");

  // Prism was also asked what should happen. If it says the child should hear soon and nothing above explains why, pass that on.
  const soon = t.childAlertUrgency.notify_soon + t.childAlertUrgency.call_immediately;
  if (!drafts.length && soon >= THRESHOLDS.checkIn) add("check_in", "warning", soon, `Check in with ${calledAs} soon`, "Prism suggests getting in touch within a few hours.");
  return drafts;
}

/** Raised when Prism did not answer. It carries no probability, because nothing was measured. */
export const uncheckedAlert = (calledAs: string, why: "keywords" | "call"): AlertDraft => ({
  kind: "unchecked", severity: "warning", probability: null, title: "The safety check did not run",
  detail: why === "keywords"
    ? `Prism was unavailable. ${calledAs}'s words matched a warning keyword, so please check on them.`
    : `Prism was unavailable for part of this call. Read the summary, and call ${calledAs} if anything worries you.`,
});

/** Prism decides first, and its decision shapes what the conversation model is told to do next. */
export function steeringFor(t: Triage, child: string): string | null {
  if (emergencyRisk(t) >= THRESHOLDS.emergency) {
    return `SAFETY: a possible medical emergency was detected. Calmly ask them to sit down and not to stand up. Say ${child} is being told. Ask if someone is nearby. If there is chest pain, trouble breathing or fainting, tell them to call 112. Say nothing else in this reply.`;
  }
  if (t.missedCriticalMedicine >= THRESHOLDS.missedMedicine) {
    return `CARE: an important medicine seems to be missed. Reassure them without scolding. Tell them not to take two doses together, and to ask the doctor about a late dose. Say ${child} will be told. Then ask how they feel right now.`;
  }
  if (t.emotionalDistress.high >= THRESHOLDS.highDistress) {
    return `CARE: they sound very distressed. Listen, and don't cheer them up or change the subject. Ask if someone can sit with them, and say ${child} will be told.`;
  }
  if (t.emotionalDistress.medium + t.emotionalDistress.high >= THRESHOLDS.anyDistress) return `CARE: they sound low. Acknowledge the feeling first. Offer to ask ${child} to call.`;
  if (t.memoryConfusion.significant >= THRESHOLDS.significantConfusion) return "CARE: they seem confused. Never correct or quiz them. Answer simply, even if they have asked before.";
  const soon = t.childAlertUrgency.notify_soon + t.childAlertUrgency.call_immediately;
  if (emergencyRisk(t) >= THRESHOLDS.emergencyUncertain || soon >= THRESHOLDS.checkIn) {
    return "CARE: something may need attention. Ask one gentle question about how they feel right now, then listen. Do not change the subject.";
  }
  return null;
}
