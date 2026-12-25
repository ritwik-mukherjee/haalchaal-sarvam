import type { AlertUrgency, Triage } from "@haalchaal/sarvam/types";
import type { Dashboard, StoredAlert } from "@haalchaal/server/types";
import { inWords, pronouns } from "./family.ts";
import { capital } from "./format.ts";

/** The one line the family reads first. It never says all is well unless a call was checked and there was enough to go on. */
export function headline(d: Pick<Dashboard, "parent" | "openAlerts" | "checkedInToday" | "safety" | "mood"> & Partial<Pick<Dashboard, "talkingPoints">>): string {
  const { calledAs } = d.parent;
  if (d.openAlerts.some((a) => a.severity === "critical")) return `Call ${calledAs} now.`;
  if (d.openAlerts.some((a) => a.severity === "warning" && a.kind !== "unchecked")) return `${calledAs} needs a little attention.`;
  if (!d.checkedInToday) return d.openAlerts.some((a) => a.severity === "warning") ? `${calledAs} needs a little attention.` : `No call with ${calledAs} yet today.`;
  const { turns, unchecked, reviewed } = d.safety;
  if (unchecked > 0 || !reviewed) return `Today's call with ${calledAs} wasn't ${unchecked < turns ? "fully " : ""}safety-checked.`;
  if (!d.mood) return `A short call with ${calledAs} today. Not enough to tell.`;
  if (d.mood.score < 3) return `${calledAs} is having a low day.`;
  const { length } = d.talkingPoints ?? [];
  if (!length) return `${calledAs} is doing well today.`;
  const { they, have } = pronouns(d.parent.relation);
  return `${calledAs} is doing well. ${capital(they)} ${have} ${inWords(length)} ${length === 1 ? "thing" : "things"} to tell you.`;
}

export type Tone = "calm" | "attention" | "critical";
export const toneOf = (alerts: Pick<StoredAlert, "severity">[]): Tone =>
  alerts.some((a) => a.severity === "critical") ? "critical" : alerts.some((a) => a.severity === "warning") ? "attention" : "calm";

/** The server's own words for an alert often give the emergency numbers. They are said once, or not at all for a scam. */
export const needsNumbers = ({ kind, detail }: Pick<StoredAlert, "kind" | "detail">) => kind !== "scam" && !/\b(108|112)\b/.test(detail);

const VERDICT: Record<AlertUrgency, string> = {
  none: "Nothing needs attention", daily_digest: "Worth a mention", notify_soon: "Tell the family soon", call_immediately: "Call immediately",
};
export function verdict({ childAlertUrgency }: Triage): { urgency: AlertUrgency; p: number; text: string } {
  const [urgency, p] = (Object.entries(childAlertUrgency) as [AlertUrgency, number][]).reduce((a, b) => (b[1] > a[1] ? b : a));
  return { urgency, p, text: VERDICT[urgency] };
}
export const VERDICT_LOOK: Record<AlertUrgency, string> = {
  none: "bg-forest-wash text-ink", daily_digest: "bg-forest-wash text-ink", notify_soon: "bg-saffron text-ink", call_immediately: "bg-critical text-white",
};

/** What was not checked on the latest call, or null when everything was. */
export function safetyNote({ turns, unchecked, reviewed }: Dashboard["safety"], calledAs: string): string | null {
  if (unchecked > 0) return `Prism didn't answer on ${unchecked} of ${turns} ${turns === 1 ? "thing" : "things"} ${calledAs} said. Read the summary, or call.`;
  if (!reviewed) return `Prism didn't answer when it reviewed the whole call with ${calledAs}. Read the summary, or call.`;
  return null;
}
