import { asksToKeep } from "@haalchaal/sarvam";
import { alertsFor, THRESHOLDS } from "./policy.ts";
import { addDays } from "./time.ts";
import type { FamilyCalls, Turn } from "./types.ts";

export interface FamilyCallRow { date: string; who: string }
/** How far back the mood comparison looks: four weeks. */
export const MOOD_DAYS = 28;
/** Under this many days on either side, an average says nothing. */
const ENOUGH = 3;

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
/** The Monday of a date's week. Dates are calendar days in India. */
export const weekStart = (date: string) => addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));
const mean = (values: number[]) => Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;

/** Mood on the day of a real call and the day after, against every other day that has a mood. A pattern, not a proof. */
export function moodEffect(called: ReadonlySet<string>, moods: ReadonlyMap<string, number>): FamilyCalls["moodEffect"] {
  const after: number[] = [], otherwise: number[] = [];
  for (const [date, mood] of moods) (called.has(date) || called.has(addDays(date, -1)) ? after : otherwise).push(mood);
  return after.length < ENOUGH || otherwise.length < ENOUGH ? null : { after: mean(after), otherwise: mean(otherwise), days: moods.size };
}

/** `calls` newest first. `moods` holds each day's mood in the window being compared. */
export function familySummary(calls: FamilyCallRow[], moods: ReadonlyMap<string, number>, today: string): FamilyCalls {
  const past = calls.filter((c) => c.date <= today);
  const monday = weekStart(today), lastMonday = addDays(monday, -7);
  const last = past[0];
  return {
    lastSpoke: last ? { date: last.date, who: last.who, daysAgo: daysBetween(last.date, today) } : null,
    thisWeek: past.filter((c) => c.date >= monday).length,
    lastWeek: past.filter((c) => c.date >= lastMonday && c.date < monday).length,
    moodEffect: moodEffect(new Set(past.map((c) => c.date)), moods),
  };
}

/**
 * A call as the family may read it. A line the parent asked to keep, and the answer to it, are left out, but only when
 * Prism checked that line, found nothing the family should know about, and heard no distress. A symptom, a missed
 * tablet, a scam or a low mood is never hidden, and neither is a line nobody checked.
 */
export function asFamilyReads(turns: Turn[], calledAs: string): Turn[] {
  let keeping = false;
  return turns.map((turn) => {
    if (turn.role === "parent") {
      keeping = turn.triage !== null && asksToKeep(turn.text) && turn.triage.emotionalDistress.low >= 0.7
        && turn.triage.medicalEmergency < THRESHOLDS.careUncertain && !alertsFor(turn.triage, calledAs).length;
    }
    return keeping ? { ...turn, text: "", english: null, replyCheck: null, kept: true as const } : turn;
  });
}
