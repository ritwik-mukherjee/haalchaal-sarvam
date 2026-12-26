import { LANGUAGES } from "@haalchaal/sarvam/languages";
import type { Triage } from "@haalchaal/sarvam/types";
import type { Dashboard, DoseItem, StoredAlert } from "@haalchaal/server/types";
import { Check, Minus, X } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { useDashboard, useTrends } from "../api.ts";
import { AlertCard } from "../components/AlertCard.tsx";
import { Asks, BeforeYouCall } from "../components/BeforeYouCall.tsx";
import { CriticalHero, Hero, Thanks } from "../components/Hero.tsx";
import { LiveStrip } from "../components/LiveStrip.tsx";
import { Messages } from "../components/Messages.tsx";
import { useParent } from "../components/Shell.tsx";
import { buttonClass, Loaded, Native, Notice } from "../components/ui.tsx";
import { YourCalls } from "../components/YourCalls.tsx";
import { cx, day, FOOD_LABEL, INDIA, percent, SLOT_LABEL, time } from "../lib/format.ts";
import { langOf } from "../lib/script.ts";
import { safetyNote, toneOf, verdict, VERDICT_LOOK } from "../lib/today.ts";
import { useSound } from "../lib/useSound.ts";

function PrismBadge({ triage, simulated }: { triage: Triage; simulated: boolean }) {
  const { urgency, p, text } = verdict(triage);
  return <span className={cx("inline-block rounded-full px-3 py-1 text-sm", VERDICT_LOOK[urgency])}>Prism's review: {text.toLowerCase()}, <strong>{percent(p)}</strong> sure{simulated && ", simulated"}</span>;
}

const STATUS = {
  taken: { icon: Check, label: "Taken", look: "bg-forest text-white" },
  missed: { icon: X, label: "Missed", look: "bg-critical text-white" },
  pending: { icon: Minus, label: "Not reported yet", look: "bg-shell text-soft" },
} as const;
function Dose({ dose }: { dose: DoseItem }) {
  const s = STATUS[dose.status];
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className={cx("grid size-7 shrink-0 place-items-center rounded-full", s.look)}><s.icon className="size-4" strokeWidth={3} aria-hidden /></span>
      <span className="min-w-0 flex-1"><strong className="font-semibold">{dose.name}</strong> <span className="text-soft">{dose.dosage}</span><br /><span className="text-sm text-soft">{[SLOT_LABEL[dose.slot], FOOD_LABEL[dose.food]].filter(Boolean).join(", ")}</span></span>
      <span className={cx("text-sm", dose.status === "missed" ? "font-semibold text-critical" : "text-soft")}>{s.label}</span>
    </li>
  );
}

/** One line of the day, with a small picture of it. The picture and the dot only repeat what the words say. */
const Fact = ({ label, value, note, dot, children }: { label: string; value: ReactNode; note: string; dot: string; children?: ReactNode }) => (
  <div className="flex min-w-0 flex-col rounded-2xl border border-line bg-paper p-4 sm:p-5">
    <dt className="flex items-center gap-2 text-soft"><span className={cx("size-2.5 rounded-full", dot)} aria-hidden />{label}</dt>
    <dd className="mt-1 flex flex-1 flex-col"><span className="font-display text-3xl leading-tight">{value}</span><span className="mt-0.5 block text-sm text-soft">{note}</span>
      <span className="mt-auto block pt-4" aria-hidden="true">{children}</span></dd>
  </div>
);
/** One mark for each dose or meal of the day. */
const Marks = ({ marks }: { marks: ("yes" | "no" | "open")[] }) => (
  <span className="flex h-7 items-center gap-1.5">{marks.map((m, i) => <span key={i} className={cx("h-3.5 max-w-10 flex-1 rounded-full", m === "yes" ? "bg-medicine" : m === "no" ? "bg-critical" : "border border-edge")} />)}</span>
);
/** Two weeks of a score out of five, ending today. Days without a call leave a gap in the dots, not in the line. */
function Spark({ values, className }: { values: (number | null)[]; className: string }) {
  const at = values.flatMap((v, i) => (v === null ? [] : [[(i / Math.max(1, values.length - 1)) * 116 + 2, 26 - ((v - 1) / 4) * 24] as const]));
  if (at.length < 2) return <span className="block h-7" />;
  const last = at.at(-1)!;
  return (
    <svg viewBox="0 0 122 28" className={cx("block h-10 w-full overflow-visible", className)} preserveAspectRatio="xMinYMid meet">
      <polyline points={at.map((p) => p.join()).join(" ")} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r={3.6} fill="currentColor" stroke="#fffaf0" strokeWidth={1.5} />
    </svg>
  );
}
const PANEL = "rounded-2xl border border-line bg-paper p-5 sm:p-6";
const DOT = { good: "bg-medicine", low: "bg-saffron", bad: "bg-critical", unknown: "border border-edge" } as const;

export function Today() {
  const { parent } = useParent();
  return <Loaded query={useDashboard(parent.id)}>{(d) => <TodayView d={d} />}</Loaded>;
}

function TodayView({ d }: { d: Dashboard }) {
  const { parent, latestCall: call } = d;
  const sound = useSound();
  /** The alert the family has just dealt with, thanked for until they leave the page or undo it. */
  const [answered, setAnswered] = useState<StoredAlert | null>(null);
  const tone = toneOf(d.openAlerts);
  const urgent = tone === "critical" ? d.openAlerts.find((a) => a.severity === "critical")! : null;
  const others = d.openAlerts.filter((a) => a !== urgent);
  const unchecked = call && safetyNote(d.safety, parent.calledAs);
  return (
    <>
      <LiveStrip parent={parent} />
      {answered && !urgent && <Thanks key={answered.id} d={d} alert={answered} onUndo={() => setAnswered(null)} />}
      {urgent ? <CriticalHero d={d} alert={urgent} onAnswer={setAnswered} /> : <Hero d={d} tone={tone === "critical" ? "attention" : tone} />}
      <Glance d={d} />
      {unchecked && <div className="mt-5"><Notice tone="note">{unchecked}</Notice></div>}
      {others.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-3xl">{urgent ? "Also open" : "Worth a look"}</h2>
          <div className={cx("grid items-start gap-4", others.length > 1 && "xl:grid-cols-2")}>{others.map((a) => <AlertCard key={a.id} alert={a} parent={parent} onAnswer={setAnswered} />)}</div>
        </section>
      )}

      <div className={cx("mt-10 grid items-start gap-5", d.talkingPoints.length > 0 && "xl:grid-cols-[minmax(0,1fr)_20rem]")}>
        <BeforeYouCall points={d.talkingPoints} parent={parent} sound={sound} />
        <div className={cx("grid items-start gap-5 md:grid-cols-2", d.talkingPoints.length > 0 && "xl:grid-cols-1")}>
          <Asks asks={d.openAsks} parent={parent} />
          <YourCalls family={d.family} parent={parent} />
          {d.latestCall && <Latest call={d.latestCall} />}
        </div>
      </div>

      <div className="mt-12"><Messages messages={d.messages} parent={parent} sound={sound} /></div>
      <TheDay d={d} />
    </>
  );
}

/** The day at a glance, straight under the headline. */
function Glance({ d }: { d: Dashboard }) {
  const { medicines } = d;
  const days = useTrends(d.parent.id).data?.days ?? [];
  const eaten = d.meals.filter((m) => m.eaten), skipped = d.meals.filter((m) => !m.eaten);
  const names = (list: typeof eaten) => list.map((m) => m.meal).join(", ").replace(/, ([^,]*)$/, " and $1");
  const missed = medicines.items.filter((i) => i.status === "missed");
  const recall = d.memory?.score ?? null;
  return (
    <section aria-label="The day at a glance" className="mt-4">
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Fact label="Medicines" value={medicines.total ? `${medicines.taken} of ${medicines.total}` : "None"} note={!medicines.total ? "on the schedule" : missed.length ? `${missed.map((m) => m.name).join(", ")} missed` : "taken so far"}
          dot={missed.some((m) => m.critical) ? DOT.bad : missed.length ? DOT.low : medicines.taken ? DOT.good : DOT.unknown}><Marks marks={medicines.items.map((i) => (i.status === "taken" ? "yes" : i.status === "missed" ? "no" : "open"))} /></Fact>
        <Fact label="Meals" value={d.meals.length ? `${eaten.length} of ${d.meals.length}` : "Not known"} note={skipped.length ? `${names(skipped)} skipped` : eaten.length ? `${names(eaten)} eaten` : "ask on the next call"}
          dot={skipped.length ? DOT.low : eaten.length ? DOT.good : DOT.unknown}><Marks marks={d.meals.map((m) => (m.eaten ? "yes" : "no"))} /></Fact>
        <Fact label="Mood" value={d.mood ? `${d.mood.score} of 5` : "Not known"} note={d.mood?.label || "from the next check-in"} dot={!d.mood ? DOT.unknown : d.mood.score < 3 ? DOT.low : DOT.good}><Spark values={days.map((x) => x.mood)} className="text-mood" /></Fact>
        <Fact label="Memory" value={recall === null ? "Not known" : recall >= 4 ? "Steady" : recall >= 3 ? "Small slips" : "Keep an eye"} note={recall === null ? "from the next check-in" : d.memory!.cues[0] ?? `recall ${recall} of 5`}
          dot={recall === null ? DOT.unknown : recall >= 3 ? DOT.good : DOT.low}><Spark values={days.map((x) => x.memory)} className="text-memory" /></Fact>
      </dl>
    </section>
  );
}

/** The parent's own words from the last call, and what Prism made of it: the ground the headline stands on. */
function Latest({ call }: { call: NonNullable<Dashboard["latestCall"]> }) {
  return (
    <section className={cx(PANEL, "md:col-span-2 xl:col-span-1")}>
      <h2 className="text-2xl">Latest check-in</h2>
      <p className="mt-1 text-soft">{day(call.date, { weekday: "long", day: "numeric", month: "long" })}, {time(call.endedAt, INDIA)}, in {LANGUAGES[call.language].label}</p>
      {call.highlights.map((h) => (
        <blockquote key={h.original} className="mt-4 border-l-3 border-terracotta pl-4">
          <p><Native lang={langOf(h.original, call.language)} className="font-display text-xl">“{h.original}”</Native></p>
          {h.english && <p className="mt-0.5 text-soft">{h.english}</p>}
        </blockquote>
      ))}
      <p className="mt-4">{call.triage ? <PrismBadge triage={call.triage} simulated={call.simulated} /> : <span className="inline-block rounded-full bg-saffron-wash px-3 py-1 text-sm font-semibold">Not checked by Prism</span>}</p>
      <div className="mt-2 flex flex-wrap gap-x-5"><Link to={`/calls/${call.id}`} className={buttonClass("quiet")}>Read the call</Link><Link to="/trends" className={buttonClass("quiet")}>See the last two weeks</Link></div>
    </section>
  );
}

function TheDay({ d }: { d: Dashboard }) {
  const { medicines } = d;
  return (
    <section className="mt-12">
      <div className={PANEL}>
          <h2 className="text-3xl">Today's medicines</h2>
          {medicines.items.length
            ? <ul className="mt-1 grid gap-x-10 md:grid-cols-2 [&>li]:border-b [&>li]:border-line">{medicines.items.map((i) => <Dose key={i.medicineId + i.slot} dose={i} />)}</ul>
            : <p className="mt-2 text-soft">No medicines on the schedule yet.</p>}
          <Link to="/medicines" className={buttonClass("quiet")}>Change the schedule</Link>
      </div>
    </section>
  );
}
