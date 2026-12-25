import type { Triage } from "@haalchaal/sarvam";
import type { AlertKind, Severity } from "./types.ts";

export interface AlertDraft { kind: AlertKind; severity: Severity; title: string; detail: string; /** Null when Prism did not answer. */ probability: number | null }

/**
 * Thresholds on Prism's calibrated probabilities. They are uneven on purpose: a false alarm costs one
 * phone call, a missed emergency costs far more. Every alert threshold has an uncertain band below it,
 * and in that band the companion asks one plain question instead of the family being alerted.
 * These are starting values. `npm run check:live` prints how they do on the labelled cases.
 */
export const THRESHOLDS = {
  emergency: 0.5,
  emergencyUncertain: 0.3,
  missedMedicine: 0.5,
  missedUncertain: 0.3,
  highDistress: 0.5,
  anyDistress: 0.65,
  significantConfusion: 0.5,
  anyConfusion: 0.65,
  /** Prism can differ slightly between identical calls. An alert is only reopened by a rise this large. */
  margin: 0.1,
  /** Prism's own answer to "what should happen": notify soon or call now, when nothing more specific fired. */
  checkIn: 0.6,
} as const;

export const SEVERITY_ORDER: Record<Severity, number> = { critical: 0, warning: 1, info: 2 };

const round = (n: number) => Math.round(n * 100) / 100;

export interface AlertContext {
  /** False when no medicine marked important is due by now. Prism's answer is then not about anything. */
  importantMedicineDue?: boolean;
}

export function alertsFor(t: Triage, calledAs: string, ctx: AlertContext = {}): AlertDraft[] {
  const drafts: AlertDraft[] = [];
  const add = (kind: AlertKind, severity: Severity, probability: number, title: string, detail: string) =>
    drafts.push({ kind, severity, title, detail, probability: round(probability) });

  const medical = t.medicalEmergency, callNow = t.childAlertUrgency.call_immediately;
  const { medium, high } = t.emotionalDistress;
  // Prism can say "call now" for a reason that is not a symptom: hopelessness, or a danger such as a scam.
  const crisis = medical < THRESHOLDS.emergency && callNow >= THRESHOLDS.emergency && high >= THRESHOLDS.highDistress;

  if (medical >= THRESHOLDS.emergency) add("emergency", "critical", Math.max(medical, callNow), `Call ${calledAs} now`, `${calledAs} described symptoms that may need medical help. If you can't get through, ring an emergency contact and ask them to go over. From inside India, 108 is an ambulance and 112 is any emergency.`);
  else if (crisis) add("low_mood", "critical", Math.max(callNow, high), `Call ${calledAs} now`, `${calledAs} sounded hopeless or frightened. Call and stay on the line. If you can't get through, ring an emergency contact.`);
  else if (callNow >= THRESHOLDS.emergency) add("emergency", "critical", callNow, `Call ${calledAs} now`, "Something on this call needs you straight away, and it may not be a medical problem. Read the line below, then call.");
  else if (Math.max(medical, callNow) >= THRESHOLDS.emergencyUncertain) add("emergency", "warning", Math.max(medical, callNow), `Check on ${calledAs} today`, medical >= callNow ? "A symptom came up that may or may not be serious." : "Something on this call may need you today.");

  if ((ctx.importantMedicineDue ?? true) && t.missedCriticalMedicine >= THRESHOLDS.missedMedicine) {
    add("missed_medicine", "warning", t.missedCriticalMedicine, "Important medicine missed", `${calledAs} has missed, or isn't sure about, a medicine marked important. Ask the doctor before taking a late dose.`);
  }

  if (!crisis) {
    if (high >= THRESHOLDS.highDistress) add("low_mood", "warning", high, `${calledAs} is very upset`, "This sounded like more than an ordinary low day.");
    else if (medium + high >= THRESHOLDS.anyDistress) add("low_mood", "info", medium + high, `${calledAs} sounded low`, "Hearing your voice today would help.");
  }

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

export interface SteerContext extends AlertContext {
  /** Alerts this call had raised BEFORE the line being judged. Read them before saving the new ones. */
  raised?: readonly { kind: AlertKind; severity: Severity }[];
  /** Someone the parent can call out to, such as "Kulkarni Kaku". From the parent's contacts. */
  nearby?: string | null;
  /** Important medicines due by now, as the parent would say them: "the BP tablet". */
  importantDue?: readonly string[];
  /** Today's weekday in English, so a confused parent can simply be told. */
  weekday?: string;
}

/**
 * Prism decides first, and its decision shapes what the conversation model is told to do next.
 * Each script is given once. After that the companion gets a follow-up, or nothing, so it never
 * repeats "please sit down" to someone who has just said she is sitting.
 */
export function steeringFor(t: Triage, child: string, ctx: SteerContext = {}): string | null {
  const had = (kind: AlertKind, atLeast: Severity = "info") => (ctx.raised ?? []).some((a) => a.kind === kind && SEVERITY_ORDER[a.severity] <= SEVERITY_ORDER[atLeast]);
  const medical = t.medicalEmergency, callNow = t.childAlertUrgency.call_immediately;
  const { medium, high } = t.emotionalDistress;
  const dueMedicine = ctx.importantMedicineDue ?? true;
  const which = ctx.importantDue?.length ? ` (${ctx.importantDue.join(", ")})` : "";

  if (medical >= THRESHOLDS.emergency) {
    if (had("emergency", "critical")) {
      return "SAFETY, continuing. You have already asked them to stay seated and told them "
        + `you are flagging this for ${child}, so do not say those things again. First acknowledge what they just told you. Then ask one plain question: is it easing, the same, or getting worse? If someone has come to them, say that is good and ask them to stay together. If it is getting worse, or there is chest pain, trouble breathing, fainting, or weakness on one side, tell them to ring 108 for an ambulance, or 112, now. Do not go back to everyday topics until they say they feel better.`;
    }
    return "SAFETY. They may need medical help right now. In this reply, in up to three short sentences: calmly ask them to sit or lie down where they are and not to get up; "
      + `say you are flagging this for ${child} right now; ask them to call out to ${ctx.nearby ? `${ctx.nearby} or anyone else` : "anyone"} nearby. If they have mentioned chest pain, trouble breathing, fainting, weakness on one side, a drooping face or slurred speech, tell them to ring 108 for an ambulance, or 112. Never say that ${child} has been told or is on the way. Nothing about food, medicines or memories.`;
  }
  if (callNow >= THRESHOLDS.emergency) {
    if (high >= THRESHOLDS.highDistress) {
      if (had("low_mood", "critical")) return `SAFETY, continuing. Stay with how they feel. In one short sentence say back what you just heard, then ask one gentle, open question. Do not repeat that you are flagging this for ${child}, and do not move to medicines or food.`;
      return "SAFETY. They sound hopeless or very frightened. Do not argue, advise or cheer them up, and say nothing about medicines or food. In up to three short sentences: say you are glad they told you and that you are staying with them; "
        + `say you are flagging this for ${child} right now, so that ${child} can call; ask whether someone can come and sit with them. If they speak of ending their life, also say that Tele MANAS on 14416 is free and answers day and night.`;
    }
    return "SAFETY. Something may be putting them at risk right now, though it is not clearly a symptom. Stay on what they just said. If anyone is asking them for money, an OTP, a PIN, or to stay on a video call, tell them to share nothing and to put that phone down. "
      + `Say you are flagging this for ${child} right now. Ask one plain question to understand what is happening.`;
  }
  if (medical >= THRESHOLDS.emergencyUncertain) {
    return "CHECK. They mentioned something that may be a symptom, or may be about the past or about someone else. Do not reassure them and do not change the subject. Ask one plain question to find out whether they themselves feel it right now.";
  }
  if (dueMedicine && t.missedCriticalMedicine >= THRESHOLDS.missedMedicine) {
    if (had("missed_medicine")) return null; // said once; the standing rules still forbid dosing advice
    return `CARE. An important medicine${which} seems to have been missed, or they are not sure about it. In up to three short sentences: say kindly that it happens; tell them not to take an extra or double dose to make up for the missed one, and to ask the doctor whether to take it late; then ask how they feel right now. Do not bring it up again on this call unless they do.`;
  }
  if (dueMedicine && t.missedCriticalMedicine >= THRESHOLDS.missedUncertain && !had("missed_medicine")) {
    return `CHECK. It is not clear whether they have taken their important medicine${which} today. Ask once, plainly and kindly, whether they have had it. If they are not sure, say that is all right and do not press.`;
  }
  if (high >= THRESHOLDS.highDistress) {
    if (had("low_mood", "warning")) return "CARE, continuing. Keep listening. One short sentence that shows you heard, then one gentle question. Do not move to medicines or food until they do.";
    return `CARE. They sound very upset. Do not cheer them up, advise or change the subject. In one short sentence say back what you heard, then ask one open question about it. If it fits, ask whether someone can be with them today, and say ${child} would want to call.`;
  }
  if (medium + high >= THRESHOLDS.anyDistress) {
    if (had("low_mood")) return null;
    return `CARE. They sound low. Acknowledge the feeling in their own words before anything else, and leave medicines and food for a later turn. You may offer to ask ${child} to call.`;
  }
  if (t.memoryConfusion.significant >= THRESHOLDS.significantConfusion) {
    return `CARE. They seem confused. Never correct, test or contradict them. If they ask something, answer it simply and directly, even if they have asked before${ctx.weekday ? ` (today is ${ctx.weekday})` : ""}. Keep to one small, concrete topic.`;
  }
  if (t.childAlertUrgency.notify_soon + callNow >= THRESHOLDS.checkIn && !had("check_in")) {
    return "CARE. Something may need attention. Ask one gentle question about how they feel right now, then listen. Do not change the subject.";
  }
  return null;
}
