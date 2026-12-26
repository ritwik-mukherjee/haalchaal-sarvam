import { SCENARIOS } from "@haalchaal/sarvam/scenarios";
import type { StoredAlert } from "@haalchaal/server/types";
import { describe, expect, it } from "vitest";
import { THRESHOLDS } from "../../server/src/policy.ts";
import { mayListen } from "../src/lib/call-state.ts";
import { pipeline } from "../src/lib/pipeline.ts";
import { LINES, loudest, risks } from "../src/lib/prism.ts";
import { TEASERS } from "../src/lib/teasers.ts";
import { voiceGate } from "../src/lib/voice.ts";

const status = { emergency: 0.5, missedMedicine: 0.5, scam: 0.5, extraDose: 0.5, mistreatment: 0.5, replyBlocked: 0.5 };

describe("the call studio", () => {
  it("draws the same alert lines as the server", () => expect(THRESHOLDS).toMatchObject(LINES));
  it("quotes only what is said in each call", () => {
    for (const s of SCENARIOS) expect(s.lines.map((l) => l.parent.text).join(" ")).toContain(TEASERS[s.id]!.text.replace(/[।.]$/, ""));
  });
  it("shouts the emergency before the tablet, and nothing on a calm line", () => {
    const { lines } = SCENARIOS.find((s) => s.id === "missed-bp")!;
    const loud = lines.map(({ triage: t }) => loudest(risks(t, status), t.childAlertUrgency.call_immediately)?.id ?? null);
    expect(loud).toEqual([null, "medicine", "emergency", "emergency"]);
  });
  it("saves the alert before the answer", () => {
    const steps = pipeline({ telemetry: [], fresh: [{ severity: "critical" } as StoredAlert], replyCheck: null, checked: true });
    expect(steps.map((s) => s.id)).toEqual(["hears", "judges", "alert", "answers", "checks", "speaks"]);
    expect(steps[2]).toMatchObject({ label: "Alert saved", look: "alarm" });
  });
  it("opens the microphone by itself only on the parent's turn, and gives up after two silences", () => {
    const turn = { phase: "ready", scenario: null, handsFree: true, misses: 0 } as const;
    expect([turn, { ...turn, misses: 2 }, { ...turn, handsFree: false }, { ...turn, phase: "agent" as const }].map(mayListen)).toEqual([true, false, false, false]);
  });
  it.each([["a quiet room and a soft voice", 0.01, 0.07], ["a noisy hall", 0.3, 0.75]])("tells speech from %s", (_, room, voice) => {
    const speaks = voiceGate();
    for (let ms = 0; ms < 400; ms += 60) speaks(room, ms);
    expect(speaks(voice, 460)).toBe(true);
    expect(speaks(room, 520)).toBe(false);
  });
});
