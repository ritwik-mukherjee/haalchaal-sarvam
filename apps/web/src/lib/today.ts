import type { Dashboard } from "@haalchaal/server/types";

/** The one line the family reads first. It never says all is well unless a call was checked and there was enough to go on. */
export function headline(d: Pick<Dashboard, "parent" | "openAlerts" | "checkedInToday" | "safety" | "mood">): string {
  const { calledAs } = d.parent;
  if (d.openAlerts.some((a) => a.severity === "critical")) return `Call ${calledAs} now.`;
  if (d.openAlerts.some((a) => a.severity === "warning" && a.kind !== "unchecked")) return `${calledAs} needs a little attention.`;
  if (!d.checkedInToday) return d.openAlerts.some((a) => a.severity === "warning") ? `${calledAs} needs a little attention.` : `No call with ${calledAs} yet today.`;
  const { turns, unchecked, reviewed } = d.safety;
  if (unchecked > 0 || !reviewed) return `Today's call with ${calledAs} wasn't ${unchecked < turns ? "fully " : ""}safety-checked.`;
  if (!d.mood) return `A short call with ${calledAs} today. Not enough to tell.`;
  if (d.mood.score < 3) return `${calledAs} is having a low day.`;
  return `${calledAs} is doing well today.`;
}

/** What was not checked on the latest call, or null when everything was. */
export function safetyNote({ turns, unchecked, reviewed }: Dashboard["safety"], calledAs: string): string | null {
  if (unchecked > 0) return `Prism didn't answer on ${unchecked} of ${turns} ${turns === 1 ? "thing" : "things"} ${calledAs} said. Read the summary, or call.`;
  if (!reviewed) return `Prism didn't answer when it reviewed the whole call with ${calledAs}. Read the summary, or call.`;
  return null;
}
