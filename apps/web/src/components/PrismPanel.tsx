import type { Triage } from "@haalchaal/sarvam/types";
import type { ReactNode } from "react";
import { cx, percent } from "../lib/format.ts";

const VERDICT = {
  none: { text: "Nothing needs attention", look: "bg-forest-wash text-ink" },
  daily_digest: { text: "Mention it in the daily summary", look: "bg-forest-wash text-ink" },
  notify_soon: { text: "Tell the family soon", look: "bg-saffron text-ink" },
  call_immediately: { text: "Call immediately", look: "bg-critical text-white" },
} as const;

function Row({ label, type, value, children }: { label: string; type: string; value: string; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline gap-2">
        <span className="font-semibold">{label}</span>
        <code className="text-xs text-soft">{type}</code>
        <span className="ml-auto text-lg font-semibold tabular-nums">{value}</span>
      </div>
      {children}
    </div>
  );
}

/** A yes/no probability. The tick is the level that raises an alert. */
function Meter({ label, value, threshold }: { label: string; value: number; threshold: number }) {
  const over = value >= threshold;
  return (
    <Row label={label} type="noul" value={percent(value)}>
      <div className="relative h-3 rounded-r-sm bg-shell" role="img" aria-label={`${label}: ${percent(value)}. Alerts at ${percent(threshold)}.`} title={`${percent(value)}. Alerts at ${percent(threshold)}.`}>
        <div className={cx("h-full rounded-r-sm transition-[width] duration-700", over ? "bg-critical" : "bg-memory")} style={{ width: `${Math.max(1, value * 100)}%` }} />
        <span className="absolute -inset-y-1 border-l-[1.5px] border-dashed border-ink" style={{ left: `${threshold * 100}%` }} />
      </div>
      <p className={cx("mt-1 text-sm", over ? "font-semibold text-critical" : "text-soft")}>{over ? `Over the ${percent(threshold)} alert line` : `Alerts at ${percent(threshold)}`}</p>
    </Row>
  );
}

const STEPS = { 3: ["bg-step-1", "bg-step-3", "bg-step-4"], 4: ["bg-step-1", "bg-step-2", "bg-step-3", "bg-step-4"] } as const;

/** Every option's probability. The segments always add up to 100%. */
function Spread({ label, type, options }: { label: string; type: string; options: [string, number][] }) {
  const steps = STEPS[options.length as 3 | 4];
  const top = options.reduce((a, b) => (b[1] > a[1] ? b : a));
  return (
    <Row label={label} type={type} value={`${top[0]} ${percent(top[1])}`}>
      <div className="flex h-3 gap-0.5" aria-hidden="true">
        {options.map(([name, p], i) => <span key={name} title={`${name}: ${percent(p)}`} className={cx("h-full min-w-0.5 transition-[flex-grow] duration-700 last:rounded-r-sm", steps[i])} style={{ flexGrow: p, flexBasis: 0 }} />)}
      </div>
      <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-soft">
        {options.map(([name, p], i) => <li key={name} className="flex items-center gap-1.5"><span className={cx("size-2.5 rounded-xs", steps[i])} aria-hidden />{name} <span className="tabular-nums">{percent(p)}</span></li>)}
      </ul>
    </Row>
  );
}

export function PrismPanel({ triage, simulated, missing }: { triage: Triage | null; simulated: boolean; missing: boolean }) {
  const top = triage && (Object.entries(triage.childAlertUrgency) as [keyof typeof VERDICT, number][]).reduce((a, b) => (b[1] > a[1] ? b : a));
  return (
    <section aria-label="Sarvam Prism triage" className="rounded-2xl border border-line bg-paper p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-2xl">Sarvam Prism triage</h2>
        <span className="text-sm text-soft">{simulated ? "Simulated numbers" : "Live, updated every turn"}</span>
      </div>
      {triage && top ? (
        <>
          <p aria-live="polite" className={cx("mt-4 rounded-xl px-4 py-3 text-lg font-semibold transition-colors", VERDICT[top[0]].look)}>{VERDICT[top[0]].text}</p>
          <div className="mt-5 space-y-5">
            <Meter label="Medical emergency" value={triage.medicalEmergency} threshold={0.5} />
            <Meter label="Missed an important medicine" value={triage.missedCriticalMedicine} threshold={0.6} />
            <Spread label="Emotional distress" type="score" options={Object.entries(triage.emotionalDistress)} />
            <Spread label="Memory confusion" type="score" options={Object.entries(triage.memoryConfusion)} />
            <Spread label="Alert urgency" type="choice" options={[["none", triage.childAlertUrgency.none], ["digest", triage.childAlertUrgency.daily_digest], ["soon", triage.childAlertUrgency.notify_soon], ["now", triage.childAlertUrgency.call_immediately]]} />
          </div>
        </>
      ) : (
        <p className={cx("mt-3", missing ? "font-semibold text-critical" : "text-soft")}>
          {missing ? "Prism didn't answer on this turn, so nothing has been checked. Listen carefully yourself." : "After each thing the parent says, Prism answers five questions with a probability for every option. They appear here."}
        </p>
      )}
    </section>
  );
}
