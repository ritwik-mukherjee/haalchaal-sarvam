import type { Slot } from "@haalchaal/sarvam/types";

export const INDIA = "Asia/Kolkata";
export const time = (at: string | Date, timeZone = INDIA) =>
  new Date(at).toLocaleTimeString("en-IN", { timeZone, hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase();
/** For plain YYYY-MM-DD days, which have no time zone. */
export const day = (date: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-IN", { timeZone: "UTC", ...options });
export const dayOf = (at: string) => new Date(at).toLocaleDateString("en-IN", { timeZone: INDIA, day: "numeric", month: "short" });
export const percent = (p: number) => (p > 0 && p < 0.01 ? "<1%" : `${Math.round(p * 100)}%`);
export const SLOT_LABEL: Record<Slot, string> = { morning: "Morning", afternoon: "Afternoon", night: "Night" };
export const FOOD_LABEL = { before_food: "before food", after_food: "after food", any: "" } as const;
/** Lower-cases the first letter only, so names survive: "Missing Aarav" becomes "missing Aarav". */
export const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;
export function ago(at: string | Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - new Date(at).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${plural(minutes, "minute")} ago`;
  if (minutes < 24 * 60) return `${plural(Math.floor(minutes / 60), "hour")} ago`;
  return `${plural(Math.floor(minutes / (24 * 60)), "day")} ago`;
}
/** "12 minutes ago, 2:05 pm in Pune, 8:35 am for you". The date is added once it was not today in India. */
export function whenFor(at: string, now: Date, city: string, childTimezone: string): string {
  const here = time(at), there = time(at, childTimezone);
  return [ago(at, now), dayOf(at) !== dayOf(now.toISOString()) && dayOf(at), `${here} in ${city}`, there !== here && `${there} for you`].filter(Boolean).join(", ");
}
