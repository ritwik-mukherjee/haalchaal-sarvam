import type { Triage } from "@haalchaal/sarvam/types";
import type { CallEnd, TurnResult } from "@haalchaal/server/types";
import { describe, expect, it } from "vitest";
import { EMPTY, finished, judged, settled, shownAlerts, withLines } from "../src/lib/call-state.ts";

const calm = { medicalEmergency: 0.03 } as Triage;
const turn = (triage: Triage | null): TurnResult => ({
  parent: { id: 7, role: "parent", text: "चक्कर", english: "dizzy" }, reply: { id: 8, role: "agent", text: "बैठ जाइए", english: "sit down" },
  parentAudio: null, audio: null, triage, alerts: [], telemetry: [], warnings: ["late"],
} as unknown as TurnResult);

describe("the call's state", () => {
  it("marks an earlier answer as old when Prism misses a turn", () => {
    const after = judged({ ...EMPTY, triage: calm }, turn(null));
    expect(after).toMatchObject({ triage: calm, triageMissing: true });
    expect(judged(after, turn(calm)).triageMissing).toBe(false);
  });
  it("shows a turn that was cut short once, however far it had got", () => {
    const half = withLines({ ...EMPTY, phase: "ending" }, { key: "t7", role: "parent", text: "चक्कर", english: "dizzy" });
    const once = settled(half, turn(calm));
    expect(once.lines.map((l) => l.key)).toEqual(["t7", "t8"]);
    expect(once.phase).toBe("ending");
    expect(settled(once, turn(calm)).lines).toHaveLength(2);
  });
  it("does not let a late turn replace the review of the whole call", () => {
    const review = { medicalEmergency: 0.9 } as Triage;
    const ended = finished(EMPTY, { call: { triage: review }, memory: null, alerts: [], telemetry: [], warnings: [] } as unknown as CallEnd);
    expect(settled(ended, turn(calm)).triage).toBe(review);
  });
  it("knows a failed review from a call with nothing in it", () => {
    const end = (call: unknown) => finished({ ...EMPTY, triage: calm }, { call, memory: null, alerts: [], telemetry: [], warnings: [] } as unknown as CallEnd);
    expect(end({ triage: null }).triageMissing).toBe(true);
    expect(end(null).triageMissing).toBe(false);
  });
  it("keeps an urgent alert up while the next line is on its way", () => {
    const urgent = { id: "a", severity: "critical" } as never;
    const at = (step: number) => shownAlerts({ step, alerts: [urgent], fresh: [urgent] });
    expect(at(2)).toEqual([]); // judged, and the alert's own step is next
    expect(at(3)).toEqual([urgent]);
    expect(at(0)).toEqual([urgent]); // the next turn has begun
    expect(at(1)).toEqual([urgent]);
  });
});
