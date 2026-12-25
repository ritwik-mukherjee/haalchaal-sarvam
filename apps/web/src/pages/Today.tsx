import { LANGUAGES } from "@haalchaal/sarvam/languages";
import type { AlertUrgency, Triage } from "@haalchaal/sarvam/types";
import type { Dashboard, DoseItem } from "@haalchaal/server/types";
import { Check, Minus, Phone, X } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { useDashboard } from "../api.ts";
import { AlertCard } from "../components/AlertCard.tsx";
import { Kolam } from "../components/Kolam.tsx";
import { useParent } from "../components/Shell.tsx";
import { buttonClass, Card, Loaded, Native, Notice } from "../components/ui.tsx";
import { capital, cx, day, FOOD_LABEL, INDIA, percent, SLOT_LABEL, time } from "../lib/format.ts";
import { headline, safetyNote } from "../lib/today.ts";
import { useNow } from "../lib/useNow.ts";

const URGENCY_TEXT: Record<AlertUrgency, string> = {
  none: "nothing needs attention", daily_digest: "worth a mention", notify_soon: "tell the family soon", call_immediately: "call immediately",
};
function PrismBadge({ triage }: { triage: Triage }) {
  const [top, p] = (Object.entries(triage.childAlertUrgency) as [AlertUrgency, number][]).reduce((a, b) => (b[1] > a[1] ? b : a));
  return <span className="inline-block rounded-full bg-shell px-3 py-1 text-sm">Sarvam Prism is <strong>{percent(p)}</strong> sure: {URGENCY_TEXT[top]}</span>;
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

const Tile = ({ label, value, note }: { label: string; value: ReactNode; note: string }) => (
  <div className="bg-paper px-5 py-4">
    <dt className="text-soft">{label}</dt>
    <dd><span className="font-display text-2xl leading-tight sm:text-3xl">{value}</span><span className="mt-0.5 block text-sm text-soft">{note}</span></dd>
  </div>
);
const outOf = (score: number, of: number) => <>{score}<span className="text-lg text-soft"> of {of}</span></>;

export function Today() {
  const { parent } = useParent();
  return <Loaded query={useDashboard(parent.id)}>{(d) => <TodayView d={d} />}</Loaded>;
}

function TodayView({ d }: { d: Dashboard }) {
  const { parent, latestCall: call } = d;
  const now = useNow();
  const unchecked = call && safetyNote(d.safety, parent.calledAs);
  const eaten = d.meals.filter((m) => m.eaten);
  const skipped = d.meals.filter((m) => !m.eaten);
  const recall = d.memory?.score ?? null;
  return (
    <>
      <section className="relative overflow-hidden rounded-3xl bg-forest px-6 py-8 text-white sm:px-10 sm:py-10">
        <Kolam columns={4} rows={7} className="absolute -top-10 -right-24 h-[30rem] text-white/12 max-lg:hidden" weight={0.12} />
        <div className="relative max-w-[36rem]">
          <p className="text-white/80">{time(now)} in {parent.city}, {time(now, parent.childTimezone)} in {parent.childCity}</p>
          <h1 className="mt-2 text-4xl sm:text-5xl">{headline(d)}</h1>
          <p className="mt-4 text-lg leading-relaxed text-white/90">
            {call ? (d.checkedInToday ? call.extraction.summary : `Last call, ${day(call.date)}: ${call.extraction.summary}`) : `Start a first call to see how ${parent.calledAs} is doing.`}
          </p>
          <Link to="/call" className="mt-7 inline-flex items-center gap-2.5 rounded-full bg-saffron px-7 py-3.5 text-lg font-semibold text-ink transition-colors hover:bg-[#f0b452]">
            <Phone className="size-5" aria-hidden />Start live check-in call
          </Link>
        </div>
      </section>
      {unchecked && <div className="mt-5"><Notice tone="note">{unchecked}</Notice></div>}

      <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-4">
        <Tile label="Medicines" value={d.medicines.total ? <>{d.medicines.taken}<span className="text-lg text-soft"> of {d.medicines.total}</span></> : "None"} note={d.medicines.total ? "taken today" : "on the schedule"} />
        <Tile label="Meals" value={eaten.length ? eaten.map((m) => capital(m.meal)).join(", ").replace(/, ([^,]*)$/, " and $1") : skipped.length ? "Skipped" : "Not known"}
          note={skipped.length ? `${skipped.map((m) => capital(m.meal)).join(", ")} skipped` : eaten.length ? "eaten so far" : "ask on the next call"} />
        <Tile label="Mood" value={d.mood ? outOf(d.mood.score, 5) : "Not known"} note={d.mood?.label || "from the next call"} />
        <Tile label="Memory" value={recall === null ? "Not known" : recall >= 4 ? "Steady" : recall >= 3 ? "Small slips" : "Watch"} note={recall === null ? "from the next call" : d.memory!.cues[0] ?? `recall ${recall} of 5`} />
      </dl>

      {d.openAlerts.length > 0 && (
        <section className="mt-9">
          <h2 className="mb-3 text-2xl">Alerts</h2>
          <div className="grid gap-4 xl:grid-cols-2">{d.openAlerts.map((a) => <AlertCard key={a.id} alert={a} parent={parent} />)}</div>
        </section>
      )}

      <div className="mt-9 grid items-start gap-5 lg:grid-cols-[1fr_1.1fr]">
        <Card>
          <h2 className="text-2xl">Today's medicines</h2>
          {d.medicines.items.length
            ? <ul className="mt-2 divide-y divide-line">{d.medicines.items.map((i) => <Dose key={i.medicineId + i.slot} dose={i} />)}</ul>
            : <p className="mt-2 mb-3 text-soft">No medicines on the schedule yet.</p>}
          <Link to="/medicines" className={buttonClass("quiet")}>Change the schedule</Link>
        </Card>
        {call && (
          <Card>
            <h2 className="text-2xl">Latest call</h2>
            <p className="mt-1 text-soft">{day(call.date, { weekday: "long", day: "numeric", month: "long" })}, {time(call.endedAt, INDIA)}, in {LANGUAGES[call.language].label}{call.simulated && ". Simulated"}</p>
            {call.highlights.map((h) => (
              <blockquote key={h.original} className="mt-4 border-l-3 border-terracotta pl-4">
                <Native lang={LANGUAGES[call.language].code} className="font-display text-xl leading-relaxed">“{h.original}”</Native>
                {h.english && <p className="mt-1 text-soft">{h.english}</p>}
              </blockquote>
            ))}
            {!d.checkedInToday || <p className="mt-4 text-soft">{eaten.map((m) => m.detail && `${capital(m.meal)}: ${m.detail}`).filter(Boolean).join(". ")}</p>}
            <p className="mt-4">{call.triage ? <PrismBadge triage={call.triage} /> : <span className="inline-block rounded-full bg-saffron-wash px-3 py-1 text-sm font-semibold">Not checked by Prism</span>}</p>
          </Card>
        )}
      </div>
    </>
  );
}
