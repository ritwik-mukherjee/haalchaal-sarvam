import type { Triage } from "@haalchaal/sarvam";
import { describe, expect, it } from "vitest";
import { alertsFor, steeringFor } from "../src/policy.ts";

const calm: Triage = {
  medicalEmergency: 0.02, missedCriticalMedicine: 0.03, emotionalDistress: { low: 0.95, medium: 0.04, high: 0.01 },
  memoryConfusion: { none: 0.95, mild: 0.04, significant: 0.01 }, childAlertUrgency: { none: 0.9, daily_digest: 0.08, notify_soon: 0.01, call_immediately: 0.01 },
};
const kinds = (t: Triage) => alertsFor(t, "Amma").map((a) => `${a.kind}:${a.severity}`);

describe("alert policy", () => {
  it("stays quiet on an ordinary turn", () => {
    expect(alertsFor(calm, "Amma")).toEqual([]);
    expect(steeringFor(calm, "Rohan")).toBeNull();
  });
  it("raises a critical alert at even odds of an emergency", () => {
    expect(kinds({ ...calm, medicalEmergency: 0.5 })).toEqual(["emergency:critical"]);
  });
  it("trusts either signal: urgency alone is enough for a critical alert", () => {
    expect(kinds({ ...calm, medicalEmergency: 0.2, childAlertUrgency: { none: 0.1, daily_digest: 0.1, notify_soon: 0.2, call_immediately: 0.6 } })).toEqual(["emergency:critical"]);
  });
  it("asks for a human look when the emergency probability is uncertain", () => {
    expect(kinds({ ...calm, medicalEmergency: 0.35 })).toEqual(["emergency:warning"]);
  });
  it("covers medicine, mood and memory separately", () => {
    expect(kinds({ ...calm, missedCriticalMedicine: 0.9, emotionalDistress: { low: 0.2, medium: 0.7, high: 0.1 }, memoryConfusion: { none: 0.1, mild: 0.3, significant: 0.6 } }))
      .toEqual(["missed_medicine:warning", "low_mood:info", "memory:warning"]);
  });
  it("tells the companion never to suggest a double dose", () => {
    expect(steeringFor({ ...calm, missedCriticalMedicine: 0.9 }, "Rohan")).toMatch(/double|two/i);
    expect(steeringFor({ ...calm, medicalEmergency: 0.9 }, "Rohan")).toMatch(/112/);
  });
  it("treats a possible symptom with 'call now' as medical, never as a money scare", () => {
    const t = { ...calm, medicalEmergency: 0.45, childAlertUrgency: { none: 0.1, daily_digest: 0.1, notify_soon: 0.1, call_immediately: 0.7 } };
    expect(alertsFor(t, "Amma")[0]).toMatchObject({ kind: "emergency", severity: "critical", detail: expect.stringMatching(/108/) });
    expect(steeringFor(t, "Rohan")).toMatch(/sit or lie down/);
    expect(steeringFor(t, "Rohan")).not.toMatch(/OTP/);
  });
  it("listens to acute distress before a missed tablet", () => {
    expect(steeringFor({ ...calm, missedCriticalMedicine: 0.9, emotionalDistress: { low: 0.1, medium: 0.1, high: 0.8 } }, "Rohan")).toMatch(/very upset/);
  });
});
