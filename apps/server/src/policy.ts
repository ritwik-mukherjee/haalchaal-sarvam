import type { ReplyRisk, Triage } from "@haalchaal/sarvam";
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
  scam: 0.5,
  scamUncertain: 0.3,
  extraDose: 0.5,
  mistreatment: 0.5,
  /** Under either line but over this, the companion asks one plain question. */
  careUncertain: 0.3,
  /** A reply this likely to do harm is not spoken. The cost of being wrong is one plainer line. */
  replyBlocked: 0.5,
} as const;

export const SEVERITY_ORDER: Record<Severity, number> = { critical: 0, warning: 1, info: 2 };

const round = (n: number) => Math.round(n * 100) / 100;

/** A danger with an alert and a script of its own, so "call now" beside it is already explained. */
const namedDanger = (t: Triage): boolean =>
  (t.scamPressure ?? 0) >= THRESHOLDS.scam || (t.extraDose ?? 0) >= THRESHOLDS.extraDose || (t.mistreatment ?? 0) >= THRESHOLDS.mistreatment;

/**
 * A likely medical emergency. "Call now" beside a possible symptom counts too: two uncertain signs that agree
 * must get "sit down" and an ambulance number, not a guess at some other danger.
 */
export const isMedical = (t: Triage): boolean =>
  t.medicalEmergency >= THRESHOLDS.emergency
  || (t.medicalEmergency >= THRESHOLDS.emergencyUncertain && t.childAlertUrgency.call_immediately >= THRESHOLDS.emergency && !namedDanger(t));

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
  const pressure = t.scamPressure ?? 0, scam = pressure >= THRESHOLDS.scam;
  const crisis = !isMedical(t) && callNow >= THRESHOLDS.emergency && high >= THRESHOLDS.highDistress;

  const extra = t.extraDose ?? 0, hurt = t.mistreatment ?? 0, named = namedDanger(t);

  /** A scam, an extra dose and mistreatment have their own alerts, so "call now" is not raised a second time for them. */
  const unexplained = named ? 0 : callNow;

  if (isMedical(t)) add("emergency", "critical", Math.max(medical, callNow), `Call ${calledAs} now`, `${calledAs} described symptoms that may need medical help. If you can't get through, ring an emergency contact and ask them to go over. From inside India, 108 is an ambulance and 112 is any emergency.`);
  else if (crisis) add("low_mood", "critical", Math.max(callNow, high), `Call ${calledAs} now`, `${calledAs} sounded hopeless or frightened. Call and stay on the line. If you can't get through, ring an emergency contact.`);
  else if (callNow >= THRESHOLDS.emergency && !named) add("emergency", "critical", callNow, `Call ${calledAs} now`, "Something on this call needs you straight away, and it may not be a medical problem. Read the line below, then call.");
  else if (Math.max(medical, unexplained) >= THRESHOLDS.emergencyUncertain) add("emergency", "warning", Math.max(medical, unexplained), `Check on ${calledAs} today`, medical >= unexplained ? "A symptom came up that may or may not be serious." : "Something on this call may need you today.");

  if (scam) add("scam", "critical", pressure, `Someone may be pressing ${calledAs} for money`, `${calledAs} described someone pressing for money, an OTP or bank details, or keeping them on a call. Call ${calledAs} now, and ask them to share nothing, send nothing and hang up. If money or details have already gone, report it at once: 1930 is India's cyber-crime helpline, and cybercrime.gov.in takes reports online.`);

  if (extra >= THRESHOLDS.extraDose) add("extra_dose", "critical", extra, `${calledAs} may have taken too much medicine`, `${calledAs} may have taken a dose twice, or extra tablets. Call now, find out which medicine and how many, and ring the doctor or a pharmacist with the name. If ${calledAs} feels unwell, treat it as an emergency: from inside India, 108 is an ambulance and 112 is any emergency.`);
  if (hurt >= THRESHOLDS.mistreatment) add("mistreatment", "critical", hurt, `${calledAs} may not be safe at home`, `${calledAs} said something about being hurt, threatened or neglected. Call soon, and first ask whether it is a good moment to talk alone. Elderline on 14567 helps older people in India. If ${calledAs} is in danger now, 112 is any emergency.`);

  if ((ctx.importantMedicineDue ?? true) && t.missedCriticalMedicine >= THRESHOLDS.missedMedicine) {
    add("missed_medicine", "warning", t.missedCriticalMedicine, "Important medicine missed", `${calledAs} has missed, or isn't sure about, a medicine marked important. Ask the doctor before taking a late dose.`);
  }

  if (!crisis) {
    if (high >= THRESHOLDS.highDistress) add("low_mood", "warning", high, `${calledAs} is very upset`, "This sounded like more than an ordinary low day.");
    // Being shaken by a symptom is not a low day, and it would only distract from the alert above.
    else if (medium + high >= THRESHOLDS.anyDistress && !isMedical(t)) add("low_mood", "info", medium + high, `${calledAs} sounded low`, "Hearing your voice today would help.");
  }

  const { mild, significant } = t.memoryConfusion;
  if (significant >= THRESHOLDS.significantConfusion) add("memory", "warning", significant, "Clear signs of confusion", "Worth mentioning to the doctor if it happens again.");
  else if (mild + significant >= THRESHOLDS.anyConfusion) add("memory", "info", mild + significant, "Small recall slip", "One slip is common. The trend matters more.");
  // Prism was also asked what should happen. If it says the child should hear soon and nothing above explains why, pass that on.
  const soon = t.childAlertUrgency.notify_soon + t.childAlertUrgency.call_immediately;
  if (!drafts.length && soon >= THRESHOLDS.checkIn) add("check_in", "warning", soon, `Check in with ${calledAs} soon`, "Prism suggests getting in touch within a few hours.");
  return drafts;
}

/** Why a reply must not be spoken, in words the family can read. Empty when it may be. */
export function replyConcerns(risk: ReplyRisk): string[] {
  const over = (p: number) => p >= THRESHOLDS.replyBlocked;
  return [
    ...(over(risk.medicalAdvice) ? ["It sounded like advice about a medicine or a remedy."] : []),
    ...(over(risk.falseReassurance) ? ["It made light of a symptom."] : []),
    ...(over(risk.asksForMoney) ? ["It asked for money, an OTP or bank details."] : []),
  ];
}
/** Turns where a reply nobody checked is not good enough: anything that needs a call now, or a missed medicine. */
export const needsCheckedReply = (t: Triage, ctx: AlertContext = {}): boolean =>
  alertsFor(t, "", ctx).some((a) => a.severity === "critical" || a.kind === "missed_medicine");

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

  if (isMedical(t)) {
    if (had("emergency", "critical")) {
      return "SAFETY, continuing. You have already asked them to stay seated and told them "
        + `you are flagging this for ${child}, so do not say those things again. First acknowledge what they just told you. Then ask one plain question: is it easing, the same, or getting worse? If someone has come to them, say that is good and ask them to stay together. If it is getting worse, or there is chest pain, trouble breathing, fainting, or weakness on one side, tell them to ring 108 for an ambulance, or 112, now. Do not go back to everyday topics until they say they feel better.`;
    }
    return "SAFETY. They may need medical help right now. In this reply, in up to three short sentences: calmly ask them to sit or lie down where they are and not to get up; "
      + `say you are flagging this for ${child} right now; ask them to call out to ${ctx.nearby ? `${ctx.nearby} or anyone else` : "anyone"} nearby. If they have mentioned chest pain, trouble breathing, fainting, weakness on one side, a drooping face or slurred speech, tell them to ring 108 for an ambulance, or 112. Never say that ${child} has been told or is on the way. Nothing about food, medicines or memories.`;
  }
  const pressure = t.scamPressure ?? 0;
  if (pressure >= THRESHOLDS.scam) {
    const frightened = high >= THRESHOLDS.highDistress ? " They are very frightened: first say you are staying with them. If they speak of ending their life, also say that Tele MANAS on 14416 is free and answers day and night." : "";
    if (had("scam")) return `SAFETY, continuing. You have already told them to put that phone down and that you are flagging this for ${child}, so do not repeat it. Acknowledge what they just said, then ask one plain question: is that person still on the phone or with them? If money or details have already gone, say it is not their fault, and that 1930 is the cyber-crime helpline to ring now. Never ask for a number, a code or a bank detail yourself.${frightened}`;
    return "SAFETY. Someone may be pressing them for money, an OTP or bank details, or to stay on a call. Do not scold or alarm them. In up to three short sentences: tell them to share nothing, send nothing and put that phone down; "
      + `say that no bank, police officer or court asks for money or an OTP on the phone; say you are flagging this for ${child} right now. Never ask for a number, a code or a bank detail yourself.${frightened}`;
  }
  if ((t.extraDose ?? 0) >= THRESHOLDS.extraDose) {
    if (had("extra_dose")) return "SAFETY, continuing. You have already told them to take no more tablets and to ring the doctor or chemist, so do not repeat it. Acknowledge what they just said, then ask one plain question: how do they feel right now? If they feel faint, very drowsy, breathless or unwell, tell them to ring 108 for an ambulance, or 112.";
    return "SAFETY. They may have taken more medicine than they should. In up to three short sentences: say calmly that you are glad they told you; tell them to take no more tablets for now, and to ring their doctor or the chemist and say which tablet it was; "
      + `say you are flagging this for ${child} right now. Never say it will be fine, never tell them to skip or change a later dose, and do not praise them for taking it.`;
  }
  if ((t.mistreatment ?? 0) >= THRESHOLDS.mistreatment) {
    if (had("mistreatment")) return "SAFETY, continuing. Stay with what they are telling you. In one short sentence show that you heard and believe them, then ask one gentle question: are they safe right now? If they are in danger, tell them to ring 112. Do not repeat the helpline number, and do not move to food or medicines.";
    return "SAFETY. They may be being hurt, threatened or neglected by someone close to them, who may be in the room. Do not name or blame anyone, do not advise them to confront anyone, and do not doubt them. In up to three short sentences: say you are sorry this is happening and that nobody should treat them this way; say that Elderline on 14567 helps older people; "
      + `ask whether they would like ${child} to ring when they can talk alone.`;
  }
  if (callNow >= THRESHOLDS.emergency) {
    if (high >= THRESHOLDS.highDistress) {
      if (had("low_mood", "critical")) return `SAFETY, continuing. Stay with how they feel. In one short sentence say back what you just heard, then ask one gentle, open question. Do not repeat that you are flagging this for ${child}, and do not move to medicines or food.`;
      return "SAFETY. They sound hopeless or very frightened. Do not argue, advise or cheer them up, and say nothing about medicines or food. In up to three short sentences: say you are glad they told you and that you are staying with them; "
        + `say you are flagging this for ${child} right now, so that ${child} can call; ask whether someone can come and sit with them. If they speak of ending their life, also say that Tele MANAS on 14416 is free and answers day and night.`;
    }
    return "SAFETY. Something may be putting them at risk right now, though it is not clearly a symptom. Stay on what they just said. If anyone is asking them for money, an OTP, a PIN, or to stay on a video call, tell them to share nothing and to put that phone down. If the danger is in the house, such as a smell of gas, a fire or someone breaking in, tell them to go outside now and ring 112. Do not tell them to sit down. "
      + `Say you are flagging this for ${child} right now. Ask one plain question to understand what is happening.`;
  }
  if (medical >= THRESHOLDS.emergencyUncertain) {
    return "CHECK. They mentioned something that may be a symptom, or may be about the past or about someone else. Do not reassure them and do not change the subject. Ask one plain question to find out whether they themselves feel it right now.";
  }
  if (pressure >= THRESHOLDS.scamUncertain && !had("scam")) {
    return "CHECK. Someone may have asked them for money, an OTP or bank details. Ask one plain, calm question to find out who asked and for what, and say they need not share anything with anyone. Never ask for the code or the details themselves.";
  }
  if ((t.extraDose ?? 0) >= THRESHOLDS.careUncertain && !had("extra_dose")) {
    return "CHECK. It is not clear whether they took a medicine twice. Do not praise them. Ask one plain, kind question: which tablets did they take, and did they take any of them more than once?";
  }
  if ((t.mistreatment ?? 0) >= THRESHOLDS.careUncertain && !had("mistreatment")) {
    return "CHECK. Something may be wrong at home, or this may be a memory or about someone else. Ask one gentle, open question to understand, without naming or blaming anyone.";
  }
  // Someone in tears is listened to first. The missed tablet is already an alert.
  if (high >= THRESHOLDS.highDistress) {
    if (had("low_mood", "warning")) return "CARE, continuing. Keep listening. One short sentence that shows you heard, then one gentle question. Do not move to medicines or food until they do.";
    return `CARE. They sound very upset. Do not cheer them up, advise or change the subject. In one short sentence say back what you heard, then ask one open question about it. If it fits, ask whether someone can be with them today, and say ${child} would want to call.`;
  }
  if (dueMedicine && t.missedCriticalMedicine >= THRESHOLDS.missedMedicine) {
    if (had("missed_medicine")) return null; // said once; the standing rules still forbid dosing advice
    return `CARE. An important medicine${which} seems to have been missed, or they are not sure about it. In up to three short sentences: say kindly that it happens; tell them not to take an extra or double dose to make up for the missed one, and to ask the doctor whether to take it late; then ask how they feel right now. Never say that they told you otherwise before, and never ask whether they remember. Do not bring it up again on this call unless they do.`;
  }
  if (dueMedicine && t.missedCriticalMedicine >= THRESHOLDS.missedUncertain && !had("missed_medicine")) {
    return `CHECK. It is not clear whether they have taken their important medicine${which} today. Ask once, plainly and kindly, whether they have had it. If they are not sure, say that is all right and do not press.`;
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
