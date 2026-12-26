import type { Telemetry } from "@haalchaal/sarvam/types";
import type { ReplyCheck, StoredAlert } from "@haalchaal/server/types";

export type StepId = "hears" | "judges" | "alert" | "answers" | "checks" | "speaks";
export interface Step {
  id: StepId; label: string; model: string;
  /** "0.4 s", "simulated", "failed", or why it was not needed. */
  note: string;
  look: "done" | "skipped" | "failed" | "alarm";
}

const time = (ms: number) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);

export const LABELS: [StepId, string, string][] = [
  ["hears", "Saaras hears", "saaras:v4"], ["judges", "Prism judges", "sarvam-prism"], ["alert", "Alert saved", "before any reply"],
  ["answers", "105B answers", "sarvam-105b-conversations"], ["checks", "Prism checks the reply", "sarvam-prism"], ["speaks", "Bulbul speaks", "bulbul:v4-flash"],
];

/**
 * One turn, in the order it happened. The alert is saved between Prism's decision and the reply, which is the order the
 * server works in: nobody has to wait for a language model to finish a sentence before the family is told.
 */
export function pipeline({ telemetry, fresh, replyCheck, checked }: {
  telemetry: Telemetry[]; fresh: StoredAlert[]; replyCheck: ReplyCheck | null;
  /** False when Prism did not answer, so there was no decision to save. */
  checked: boolean;
}): Step[] {
  const step = (id: StepId, find: (t: Telemetry) => boolean, absent: string): Step => {
    const [, label, model] = LABELS.find(([known]) => known === id)!;
    const calls = telemetry.filter(find);
    if (!calls.length) return { id, label, model, note: absent, look: "skipped" };
    // A model that was asked twice, for a second voice say, failed only if every try did.
    if (calls.every((c) => !c.ok)) return { id, label, model: calls[0]!.model, note: "failed", look: "failed" };
    const [last] = calls.filter((c) => c.ok).slice(-1);
    return { id, label, model: last!.model, look: "done", note: last!.simulated ? "simulated" : last!.cached ? "from cache" : time(Math.max(...calls.map((c) => c.latencyMs))) };
  };
  const judges = step("judges", (t) => t.model === "sarvam-prism" && !t.purpose, "not asked");
  const worst = fresh[0];
  return [
    step("hears", (t) => t.model === "saaras:v4", "typed instead"),
    judges,
    {
      id: "alert", label: worst ? "Alert saved" : "No alert needed", model: "before any reply", note: worst ? "on the dashboard" : checked ? "nothing over a line" : "not checked",
      look: worst?.severity === "critical" ? "alarm" : worst ? "done" : checked ? "skipped" : "failed",
    },
    step("answers", (t) => t.model === "sarvam-105b-conversations" && t.purpose !== "translation", "prepared line"),
    { ...step("checks", (t) => t.model === "sarvam-prism" && t.purpose === "reply_check", "prepared line"), ...(replyCheck?.verdict === "replaced" ? { look: "alarm" as const, note: "reply replaced" } : {}) },
    step("speaks", (t) => t.model === "bulbul:v4-flash" && !t.purpose, "text only"),
  ];
}

export function replyCheckText(check: ReplyCheck): string {
  if (check.verdict === "passed") return "Reply checked: no medical advice";
  return check.verdict === "replaced" ? "Reply replaced" : "Reply not checked";
}
