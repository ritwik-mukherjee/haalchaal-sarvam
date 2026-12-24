import type { Telemetry } from "@haalchaal/sarvam/types";
import { cx } from "../lib/format.ts";

/** Which Sarvam models ran, in order, with real latencies. Repeated calls to one model are grouped. */
export function TelemetryBar({ telemetry, label }: { telemetry: Telemetry[]; label: string }) {
  if (!telemetry.length) return null;
  const groups = new Map<string, Telemetry[]>();
  for (const t of telemetry) groups.set(t.model, [...(groups.get(t.model) ?? []), t]);
  return (
    <section aria-label={label} className="rounded-2xl border border-line bg-paper px-5 py-4">
      <h2 className="font-sans text-sm text-soft">{label}</h2>
      <ol className="mt-2 flex flex-wrap gap-x-6 gap-y-2.5">
        {[...groups].map(([model, calls]) => {
          const failed = calls.some((c) => !c.ok);
          const slowest = Math.max(...calls.map((c) => c.latencyMs));
          return (
            <li key={model} title={calls[0]!.endpoint}>
              <span className="block font-semibold">{calls[0]!.product}</span>
              <code className="text-xs text-soft">{model}</code>
              <span className={cx("ml-2 text-sm tabular-nums", failed ? "font-semibold text-critical" : "text-soft")}>
                {failed ? "failed" : calls[0]!.simulated ? "simulated" : `${slowest.toLocaleString("en-IN")} ms`}{calls.length > 1 && `, ${calls.length} calls`}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
