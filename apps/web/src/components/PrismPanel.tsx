import type { Triage } from "@haalchaal/sarvam/types";
import type { ReplyCheck, Status } from "@haalchaal/server/types";
import { ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import type { Judgement } from "../lib/call-state.ts";
import { cx, percent } from "../lib/format.ts";
import { replyCheckText } from "../lib/pipeline.ts";
import { loudest, missingText, panelCaption, type Risk, risks } from "../lib/prism.ts";
import { Native } from "./ui.tsx";

const QUIET = {
  none: "Nothing needs attention", daily_digest: "Mention it in the daily summary", notify_soon: "Tell the family soon", call_immediately: "Call immediately",
} as const;
const topUrgency = (t: Triage) => (Object.entries(t.childAlertUrgency) as [keyof typeof QUIET, number][]).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
const FILL = { critical: "bg-critical", warning: "bg-terracotta" } as const;
const TURNS = 8;
const RARE: Risk["id"][] = ["scam", "extraDose", "mistreatment"];

type Past = (number | null)[];
/** One bar for each thing the parent has said, against the alert line. */
function Climb({ past, line, tone, className }: { past: Past; line: number; tone: Risk["tone"]; className: string }) {
  return (
    <span className={cx("relative flex items-end gap-[3px]", className)} aria-hidden="true">
      {past.slice(-TURNS).map((v, i) => (
        <span key={i} title={v === null ? "Prism didn't answer" : percent(v)}
          className={cx("w-2 rounded-t-[2px] transition-[height] duration-700", v === null ? "border border-dashed border-critical" : v >= line ? FILL[tone] : "bg-forest/45")}
          style={{ height: v === null ? "100%" : `${Math.max(6, v * 100)}%` }} />
      ))}
      <span className="absolute inset-x-0 border-t border-dashed border-ink/60" style={{ bottom: `${line * 100}%` }} />
    </span>
  );
}

/** During a call only what crossed its line is spelled out. The review afterwards shows every option Prism gave. */
function Row({ risk, past, detail }: { risk: Risk; past: Past; detail: boolean }) {
  const { label, type, value, line, over, tone, options } = risk;
  const heard = past.filter((v) => v !== null);
  return (
    <li>
      <div className="flex items-end gap-2">
        <span className="font-semibold leading-tight">{label}</span>
        {detail && <code className="text-xs leading-tight text-soft">{type}</code>}
        {detail ? <Climb past={past} line={line} tone={tone} className="ml-auto h-6" /> : <span className="ml-auto" />}
        <span className={cx("w-13 text-right text-lg leading-tight font-semibold tabular-nums", over && (tone === "critical" ? "text-critical" : "text-terracotta"))}>{percent(value)}</span>
      </div>
      <div className="relative mt-1.5 h-2 rounded-full bg-shell" aria-hidden="true">
        <div className={cx("h-full rounded-full transition-[width] duration-700", over ? FILL[tone] : "bg-forest")} style={{ width: `${Math.max(1.5, value * 100)}%` }} />
        <span className="absolute -inset-y-1 w-0.5 rounded-full bg-ink ring-2 ring-paper" style={{ left: `${line * 100}%` }} />
      </div>
      <p className={cx("mt-1 flex justify-between gap-2 text-xs text-soft short:sr-only", !detail && !over && "sr-only")}>
        <span className={cx(over && "font-semibold text-ink")}>{over ? "Over its alert line" : `Alerts at ${percent(line)}`}</span>
        {detail && options.length > 0 && <span className="tabular-nums">{options.map(([name, p]) => `${name} ${percent(p)}`).join(", ")}</span>}
      </p>
      {heard.length > 1 && <span className="sr-only">Turn by turn: {past.map((v) => (v === null ? "no answer" : percent(v))).join(", ")}.</span>}
    </li>
  );
}

const CHECK = { passed: { icon: ShieldCheck, look: "text-forest" }, replaced: { icon: ShieldAlert, look: "text-terracotta" }, unchecked: { icon: ShieldQuestion, look: "text-critical" } } as const;
/** Prism's second job: reading what the companion was about to say. */
export function ReplyChecked({ check }: { check: ReplyCheck }) {
  const { icon: Icon, look } = CHECK[check.verdict];
  return (
    <p className={cx("flex items-start gap-2 text-sm font-semibold", look)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{replyCheckText(check)}{check.reasons.length > 0 && <span className="font-normal text-ink">. {check.reasons.join(" ")}</span>}</span>
    </p>
  );
}

/** The one number that matters, as large as the panel allows, and the words that caused it. */
function Loud({ risk, past, said, code }: { risk: Risk; past: Past; said: Judgement | undefined; code: string }) {
  const critical = risk.tone === "critical";
  return (
    <div className={cx("on-dark rounded-xl px-4 pt-3 pb-3.5 text-white", critical ? "alarm bg-critical" : "rise bg-terracotta")}>
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="font-semibold leading-tight">{risk.label}</p>
          <p className="font-display text-[4.25rem] leading-[1.05] short:text-[3.5rem] tabular-nums">{percent(risk.value)}</p>
        </div>
        <span className="mb-2.5 rounded-md bg-white/95 px-2 pt-1.5"><Climb past={past} line={risk.line} tone={risk.tone} className="h-16 [&>span:not(:last-child)]:w-3" /></span>
      </div>
      {said && (
        <p className="mt-1 border-t border-white/30 pt-2 text-sm leading-snug">
          <span className="sr-only">Because of these words: </span>
          <Native lang={code} className="line-clamp-2 !leading-normal short:line-clamp-1">“{said.said}”</Native>
          {said.english && <span className="line-clamp-2 short:line-clamp-1">{said.english}</span>}
        </p>
      )}
    </div>
  );
}

export function PrismPanel({ triage, history, simulated, missing, final, thresholds, replyCheck, code, className }: {
  /** Prism's last answer. When `missing` is true it is about an earlier turn and is labelled so. */
  triage: Triage | null;
  history: Judgement[];
  simulated: boolean; missing: boolean;
  /** True once the call has ended and the numbers are about all of it. */
  final: boolean;
  thresholds: Status["thresholds"];
  replyCheck: ReplyCheck | null;
  /** The call's language, for the parent's words. */
  code: string;
  className?: string;
}) {
  const rows = triage ? risks(triage, thresholds) : [];
  const loud = triage && !missing ? loudest(rows, triage.childAlertUrgency.call_immediately) : null;
  // Dangers that are rare by nature get a bar only when they rise. Until then one line says they were checked.
  const rest = rows.filter((r) => r.id !== loud?.id);
  const quiet = rest.filter((r) => RARE.includes(r.id) && !r.over && r.value < 0.3), full = rest.filter((r) => !quiet.includes(r));
  const pasts = history.map((h) => (h.triage ? risks(h.triage, thresholds) : null));
  const past = (id: Risk["id"]): Past => pasts.map((p) => (p ? p.find((r) => r.id === id)?.value ?? null : null));
  // After the call, the words shown are the ones that scored highest on this risk.
  const worst = loud && (final ? history[past(loud.id).reduce((best: number, v, i, all) => ((v ?? 0) > (all[best] ?? 0) ? i : best), 0)] : history.at(-1));
  return (
    <section id="prism" aria-label="Sarvam Prism triage" tabIndex={-1} className={cx("relative flex flex-col rounded-2xl border border-line bg-paper p-4 sm:p-5", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="text-xl">Sarvam Prism triage</h2>
        <span className="text-sm text-soft">{panelCaption({ simulated, stale: missing && triage !== null, final: final && triage !== null })}</span>
      </div>
      {missing && <p role="alert" className="mt-3 rounded-xl bg-critical px-4 py-3 font-semibold text-white">{missingText({ hasNumbers: triage !== null, final })}</p>}
      {triage ? (
        <>
          <div className="mt-3">
            {missing ? <p className="font-semibold">Prism's last answer, from an earlier turn</p>
              : loud ? <Loud key={loud.id} risk={loud} past={past(loud.id)} said={worst ?? undefined} code={code} />
                : <p className="rounded-xl bg-forest-wash px-4 py-2.5 font-semibold">{QUIET[topUrgency(triage)]}</p>}
          </div>
          <ul className={cx("mt-4 flex flex-col gap-3.5 short:gap-2.5", missing && "grayscale")}>
            {full.map((r) => <Row key={r.id} risk={r} past={past(r.id)} detail={final} />)}
          </ul>
          {quiet.length > 0 && (
            <p className="mt-3 border-t border-line pt-2 text-sm text-soft">Also checked: {quiet.map((r, i) => <span key={r.id} className="tabular-nums">{i > 0 && ", "}{r.label.toLowerCase().replace("otp", "OTP")} <span className="font-semibold text-ink">{percent(r.value)}</span></span>)}</p>
          )}
        </>
      ) : !missing && (
        <div className="mt-3 text-soft">
          <p>After each thing the parent says, Prism answers these questions with a probability for every option.</p>
          <ul className="mt-3 divide-y divide-line border-y border-line text-ink">
            {["Is this a medical emergency?", "Was an important medicine missed?", "Are they upset or lonely?", "Is their memory slipping?", "Is someone pressing them for money?", "Did they take too much medicine?", "Is someone hurting them?", "How soon should the family hear?"].map((q) => <li key={q} className="py-2">{q}</li>)}
          </ul>
        </div>
      )}
      {replyCheck && !final && <div className="mt-3 border-t border-line pt-2.5"><ReplyChecked check={replyCheck} /></div>}
    </section>
  );
}

/** One line of the panel, kept beside the conversation on a phone. */
export function PrismStrip({ triage, missing, thresholds }: { triage: Triage | null; missing: boolean; thresholds: Status["thresholds"] }) {
  const rows = triage ? risks(triage, thresholds) : [];
  const loud = triage && !missing ? loudest(rows, triage.childAlertUrgency.call_immediately) : null;
  const text = missing ? "Prism didn't answer this turn" : !triage ? "Prism is listening" : loud ? loud.label : QUIET[topUrgency(triage)];
  return (
    <a href="#prism" className={cx("flex min-h-12 items-center gap-3 rounded-xl border px-4 py-1.5 transition-colors",
      missing ? "border-critical bg-critical-wash text-critical" : loud ? (loud.tone === "critical" ? "border-critical bg-critical text-white" : "border-terracotta bg-terracotta text-white") : "border-line bg-paper")}>
      <span className="min-w-0 flex-1 truncate font-semibold">{text}</span>
      {loud ? <span className="font-display text-3xl leading-none tabular-nums">{percent(loud.value)}</span>
        : triage && !missing && <span className="shrink-0 text-sm text-soft tabular-nums">Emergency {percent(triage.medicalEmergency)}</span>}
      <span className="sr-only">. See all of Prism's answers</span>
    </a>
  );
}
