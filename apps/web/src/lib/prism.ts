import type { Triage } from "@haalchaal/sarvam/types";
import type { Status } from "@haalchaal/server/types";


/** The line beside the panel's title. It must never call old numbers current. */
export function panelCaption({ simulated, stale, final }: { simulated: boolean; stale: boolean; final: boolean }): string {
  if (stale) return "Earlier turn";
  if (final) return simulated ? "Review of the whole call, simulated" : "Review of the whole call";
  return simulated ? "Simulated numbers" : "Live, updated every turn";
}

export function missingText({ hasNumbers, final }: { hasNumbers: boolean; final: boolean }): string {
  if (final) return `Prism didn't answer when it reviewed the whole call.${hasNumbers ? " The numbers below are from an earlier turn." : ""}`;
  return "Prism didn't answer on this turn, so nothing has been checked. Listen carefully yourself.";
}

/** Lines the server draws that /status does not send. A test holds them to policy.ts. */
export const LINES = { highDistress: 0.5, anyDistress: 0.65, significantConfusion: 0.5, anyConfusion: 0.65, checkIn: 0.6 } as const;

export type RiskId = "emergency" | "medicine" | "scam" | "extraDose" | "mistreatment" | "distress" | "confusion" | "urgency";
export interface Risk {
  id: RiskId; label: string;
  /** What Prism was asked for: a probability, a score over ordered steps, or a choice. */
  type: "noul" | "score" | "choice";
  value: number; line: number; over: boolean;
  /** Every option's share, for questions with more than two. */
  options: [string, number][];
  tone: "critical" | "warning";
}

/** Prism's answers as rows with an alert line each, in the order the family should worry about them. */
export function risks(t: Triage, thresholds: Status["thresholds"]): Risk[] {
  const { medium, high } = t.emotionalDistress, { mild, significant } = t.memoryConfusion, u = t.childAlertUrgency;
  const plain = (id: RiskId, label: string, value: number, line: number, tone: Risk["tone"]): Risk => ({ id, label, type: "noul", value, line, over: value >= line, options: [], tone });
  const soon = u.notify_soon + u.call_immediately;
  return [
    plain("emergency", "Medical emergency", t.medicalEmergency, thresholds.emergency, "critical"),
    plain("medicine", "Missed important medicine", t.missedCriticalMedicine, thresholds.missedMedicine, "warning"),
    ...(t.scamPressure === undefined ? [] : [plain("scam", "Pressed for money or an OTP", t.scamPressure, thresholds.scam, "critical")]),
    ...(t.extraDose === undefined ? [] : [plain("extraDose", "Took too much medicine", t.extraDose, thresholds.extraDose, "critical")]),
    ...(t.mistreatment === undefined ? [] : [plain("mistreatment", "Hurt or threatened by someone", t.mistreatment, thresholds.mistreatment, "critical")]),
    { id: "distress", label: "Upset or lonely", type: "score", value: medium + high, line: LINES.anyDistress, over: medium + high >= LINES.anyDistress || high >= LINES.highDistress, tone: "warning",
      options: [["low", t.emotionalDistress.low], ["medium", medium], ["high", high]] },
    { id: "confusion", label: "Memory slip", type: "score", value: mild + significant, line: LINES.anyConfusion, over: mild + significant >= LINES.anyConfusion || significant >= LINES.significantConfusion, tone: "warning",
      options: [["none", t.memoryConfusion.none], ["mild", mild], ["significant", significant]] },
    { id: "urgency", label: "Family should hear soon", type: "choice", value: soon, line: LINES.checkIn, over: soon >= LINES.checkIn, tone: "warning",
      options: [["none", u.none], ["digest", u.daily_digest], ["soon", u.notify_soon], ["now", u.call_immediately]] },
  ];
}

const ORDER: RiskId[] = ["emergency", "extraDose", "mistreatment", "scam", "medicine", "distress", "confusion", "urgency"];
/** The one number to shout: the most serious risk over its line, or null when all is calm. */
export function loudest(rows: Risk[], callNow: number): Risk | null {
  const over = ORDER.map((id) => rows.find((r) => r.id === id)).filter((r) => r?.over);
  if (over[0]) return over[0]!.id === "urgency" && callNow >= 0.5 ? { ...over[0]!, tone: "critical" } : over[0]!;
  return null;
}
