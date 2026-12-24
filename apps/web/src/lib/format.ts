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
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");
