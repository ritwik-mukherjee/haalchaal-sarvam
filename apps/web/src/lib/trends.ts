import type { TrendDay, Trends } from "@haalchaal/server/types";
import { capital } from "./format.ts";

export function directionText(d: Trends["direction"]["mood"]): string {
  if (!d) return "Too few days to say which way it is going.";
  const size = Math.abs(d.change).toFixed(1);
  if (d.label === "steady") return "Holding steady over the two weeks.";
  return d.label === "rising" ? `Going up, by about ${size} over the two weeks.` : `Going down, by about ${size} over the two weeks.`;
}

/** "2 of 4 doses taken, 1 missed, 1 not reported" */
export function dosesText({ taken, missed, scheduled }: Pick<TrendDay, "taken" | "missed" | "scheduled">): string {
  const total = Math.max(scheduled, taken + missed);
  if (!total) return "No medicines on the schedule";
  const silent = total - taken - missed;
  if (silent === total) return "No doses reported";
  return [`${taken} of ${total} doses taken`, missed && `${missed} missed`, silent && `${silent} not reported`].filter(Boolean).join(", ");
}

export const mealsText = (meals: TrendDay["meals"]) =>
  meals.map((m) => `${capital(m.meal)}: ${m.eaten ? m.detail || "eaten" : "skipped"}`).join(". ") || "No meals mentioned";
