import type { FamilyCalls, FamilyMessage } from "@haalchaal/server/types";
import { dayOf, time } from "./format.ts";

export interface Pronouns { they: string; them: string; their: string; have: string; do: string }
const SHE: Pronouns = { they: "she", them: "her", their: "her", have: "has", do: "does" };
const HE: Pronouns = { they: "he", them: "him", their: "his", have: "has", do: "does" };
const THEY: Pronouns = { they: "they", them: "them", their: "their", have: "have", do: "do" };
/** From what the family wrote as the relation, such as "Mother" or "Father-in-law". Never from a name. */
export function pronouns(relation: string): Pronouns {
  if (/\b(grand)?(mother|mum|mom|mummy|ma|aunt|aunty|auntie|sister|wife|nani|dadi)\b/i.test(relation)) return SHE;
  if (/\b(grand)?(father|dad|daddy|papa|uncle|brother|husband|nana|dada)\b/i.test(relation)) return HE;
  return THEY;
}

const WORDS = ["none", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
export const inWords = (n: number) => WORDS[n] ?? String(n);
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${inWords(n)} times`);
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "You last spoke two days ago." A plain fact, whatever the number is. */
export function lastSpokeText(last: FamilyCalls["lastSpoke"], calledAs: string, childName: string): string {
  if (!last) return `Your first call with ${calledAs} will show up here.`;
  const when = last.daysAgo === 0 ? "today" : last.daysAgo === 1 ? "yesterday" : `${inWords(last.daysAgo)} days ago`;
  if (last.who !== childName) return `${last.who} spoke to ${calledAs} ${when}.`;
  return last.daysAgo < 2 ? `You spoke to ${calledAs} ${when}.` : `You last spoke to ${calledAs} ${when}.`;
}

/** This week beside last week. A quiet week is still open, never a failure. */
export function weekText({ thisWeek, lastWeek }: Pick<FamilyCalls, "thisWeek" | "lastWeek">): string {
  const last = lastWeek ? `${times(lastWeek)} last week` : "";
  if (!thisWeek) return last ? `${sentence(last)}. This week is still open.` : "This week is still open.";
  if (!last) return `${sentence(times(thisWeek))} this week.`;
  return `${sentence(times(thisWeek))} this week${thisWeek > lastWeek ? `, up from ${times(lastWeek)} last week` : `, ${last}`}.`;
}

/** The pattern between real calls and mood, in words. Only ever shown with its caveat. */
export function moodEffectText({ after, otherwise }: NonNullable<FamilyCalls["moodEffect"]>, calledAs: string): string {
  const by = Math.round((after - otherwise) * 10) / 10;
  const base = `Around the days you spoke, ${calledAs}'s mood averaged ${after.toFixed(1)} of 5. On the other days, ${otherwise.toFixed(1)}.`;
  return by > 0 ? base : `${base} No lift to see here yet.`;
}
export const moodEffectCaveat = (days: number) => `From ${days} days of conversations, and mood is an estimate. A pattern, not a proof.`;

const at = (iso: string) => `${time(iso)}, ${dayOf(iso)}`;
export function messageStatus(m: Pick<FamilyMessage, "status" | "deliveredAt">, calledAs: string): string {
  if (m.status === "waiting") return `Waiting for the next check-in with ${calledAs}`;
  return `Read out to ${calledAs}${m.deliveredAt ? ` at ${at(m.deliveredAt)}` : ""}`;
}

/** Said beside the clock when a call now would wake the house. */
export function lateNote(now: Date, city: string): string | null {
  const hour = Number(now.toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit" }).slice(0, 2));
  return hour >= 22 || hour < 6 ? `It is late in ${city}. Morning there may be kinder.` : null;
}
