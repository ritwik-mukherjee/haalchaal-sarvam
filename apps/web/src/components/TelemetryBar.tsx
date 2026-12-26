import type { Telemetry } from "@haalchaal/sarvam/types";
import { BellRing, Check, CircleAlert, Ear, MessageCircle, Minus, Scale, ShieldCheck, Volume2 } from "lucide-react";
import type { CallState } from "../lib/call-state.ts";
import { cx } from "../lib/format.ts";
import { LABELS, pipeline, type StepId } from "../lib/pipeline.ts";

const PURPOSE = { reply_check: "Prism, checking the reply", discarded_reply: "a reply that was not used", translation: "Sarvam 105B, into English" } as const;

/** Which Sarvam models wrote up the call, in order, with real latencies. Repeated calls for one purpose are grouped. */
export function TelemetryBar({ telemetry, label }: { telemetry: Telemetry[]; label: string }) {
  if (!telemetry.length) return null;
  const groups = new Map<string, Telemetry[]>();
  for (const t of telemetry) {
    const key = `${t.model} ${t.purpose ?? ""}`;
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  return (
    <section aria-label={label} className="rounded-2xl border border-line bg-paper px-5 py-4">
      <h2 className="font-sans text-sm text-soft">{label}</h2>
      <ol className="mt-2 flex flex-wrap gap-x-6 gap-y-2.5">
        {[...groups].map(([key, calls]) => {
          const failed = calls.some((c) => !c.ok);
          const slowest = Math.max(...calls.map((c) => c.latencyMs));
          const { product, model, endpoint, purpose, simulated } = calls[0]!;
          return (
            <li key={key} title={endpoint}>
              <span className="block font-semibold">{purpose ? PURPOSE[purpose] : product}</span>
              <code className="text-xs text-soft">{model}</code>
              <span className={cx("ml-2 text-sm tabular-nums", failed ? "font-semibold text-critical" : "text-soft")}>
                {failed ? "failed" : simulated ? "simulated" : `${slowest.toLocaleString("en-IN")} ms`}{calls.length > 1 && `, ${calls.length} calls`}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const ICON: Record<StepId, typeof Ear> = { hears: Ear, judges: Scale, alert: BellRing, answers: MessageCircle, checks: ShieldCheck, speaks: Volume2 };

/** One turn's journey through Sarvam's models, lighting up in the order it happens. The alert comes before the answer. */
export function Pipeline({ state, className }: { state: Pick<CallState, "phase" | "telemetry" | "fresh" | "replyCheck" | "triageMissing" | "history" | "step">; className?: string }) {
  const { phase, telemetry, fresh, replyCheck, triageMissing, history } = state;
  const started = history.length > 0;
  const steps = pipeline({ telemetry, fresh, replyCheck, checked: !triageMissing });
  // Before the first turn there is nothing to report, and while the parent talks the last turn is over.
  const lit = started ? state.step : 0;
  const waiting = phase === "thinking" || phase === "fetching";
  return (
    <section aria-label="What Sarvam did on this turn" className={cx("rounded-2xl border border-line bg-paper px-3 py-2", className)}>
      <ol className="flex">
        {LABELS.map(([id, label, model], i) => {
          const step = steps[i]!, done = i < lit, next = waiting && i === lit;
          const Icon = !done ? ICON[id] : step.look === "failed" ? CircleAlert : step.look === "skipped" ? Minus : id === "alert" ? BellRing : Check;
          return (
            <li key={id} className="flex min-w-0 items-center gap-2 px-1 max-lg:flex-1 lg:not-last:flex-auto max-lg:flex-col max-lg:gap-1 max-lg:px-0.5 max-lg:text-center">
              <span className={cx("grid size-7 shrink-0 place-items-center rounded-full border transition-colors duration-300",
                !done ? (next ? "animate-pulse border-saffron bg-saffron-wash text-ink motion-reduce:animate-none" : "border-line text-soft")
                  : step.look === "alarm" ? "border-critical bg-critical text-white" : step.look === "failed" ? "border-critical bg-critical-wash text-critical"
                    : step.look === "skipped" ? "border-line bg-shell text-ink" : id === "alert" ? "border-terracotta bg-terracotta text-white" : "border-forest bg-forest text-white")}>
                <Icon className="size-3.5" aria-hidden />
              </span>
              <span className="min-w-0 leading-tight">
                <span className={cx("block text-[13px] font-semibold lg:whitespace-nowrap max-lg:text-xs", done ? (step.look === "alarm" ? "text-critical" : "text-ink") : "text-soft")}>{done ? step.label : label}</span>
                <span className="block truncate text-xs text-soft max-lg:hidden" title={model}>{done ? step.note : id === "alert" ? "before any reply" : model}</span>
              </span>
              {i < LABELS.length - 1 && <span className={cx("h-0.5 min-w-1.5 flex-1 rounded-full transition-colors duration-300 max-lg:hidden", i + 1 < lit ? "bg-forest" : "bg-line")} aria-hidden />}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
