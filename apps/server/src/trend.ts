import type { Direction } from "./types.ts";

/** Too few points and any line has a direction. */
const ENOUGH = 8;
/** On the 1 to 5 scale, over the whole window. */
const NOTABLE = 0.3;

/**
 * Which way a score is going, by the Theil-Sen slope: the median of the slopes between every two days.
 * One bad day barely moves it, unlike a first-week against second-week average.
 */
export function drift(values: (number | null)[]): { change: number; label: Direction } | null {
  const points = values.flatMap((value, day) => (value === null ? [] : [{ value, day }]));
  if (points.length < ENOUGH) return null;
  const slopes = points.flatMap((a, i) => points.slice(i + 1).map((b) => (b.value - a.value) / (b.day - a.day))).sort((a, b) => a - b);
  const change = Math.round(slopes[Math.floor(slopes.length / 2)]! * (values.length - 1) * 10) / 10 || 0;
  return { change, label: change <= -NOTABLE ? "falling" : change >= NOTABLE ? "rising" : "steady" };
}
