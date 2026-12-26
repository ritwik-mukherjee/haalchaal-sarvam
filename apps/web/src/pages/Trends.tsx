import type { LanguageId } from "@haalchaal/sarvam/languages";
import type { TrendDay } from "@haalchaal/server/types";
import { Phone } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAlerts, useDashboard, useTrends } from "../api.ts";
import { AlertCard } from "../components/AlertCard.tsx";
import { Garland } from "../components/Garland.tsx";
import { useParent } from "../components/Shell.tsx";
import { Button, buttonClass, Card, Loaded, Native } from "../components/ui.tsx";
import { moodEffectCaveat, moodEffectText } from "../lib/family.ts";
import { cx, day } from "../lib/format.ts";
import { langOf } from "../lib/script.ts";
import { directionText, dosesText, mealsText } from "../lib/trends.ts";

const average = (values: (number | null)[]) => {
  const known = values.filter((v) => v !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
};
const AXIS = { tick: { fill: "#55635b", fontSize: 13 }, tickLine: false, axisLine: false } as const;

export function Trends() {
  const { parent } = useParent();
  const trends = useTrends(parent.id);
  const [table, setTable] = useState(false);
  const effect = useDashboard(parent.id).data?.family.moodEffect ?? null;
  return (
    <>
      <header className="on-dark dusk mb-5 overflow-hidden rounded-3xl px-5 py-7 text-white sm:px-10 sm:py-9">
        <h1 className="text-4xl sm:text-5xl">The last 14 days</h1>
        <p className="mt-2 mb-6 max-w-[60ch] text-lg text-white/90">One low day is ordinary. Look for a line that keeps going the same way.</p>
        {trends.data && <Garland days={trends.data.days} />}
      </header>
      <Loaded query={trends}>
        {({ days, direction }) => {
          const adherence = average(days.map((d) => d.adherence));
          const mood = average(days.map((d) => d.mood));
          const memory = average(days.map((d) => d.memory));
          return (
            <>
              <div className="mb-3 flex flex-wrap justify-between gap-x-5"><Link to="/doctor" className={buttonClass("quiet")}>Take this to the doctor</Link><Button kind="quiet" onClick={() => setTable(!table)}>{table ? "Show as charts" : "Show as a table"}</Button></div>
              {table ? <DataTable days={days} /> : (
                <div className="grid gap-5 lg:grid-cols-2">
                  <ChartCard className="lg:col-span-2" title="Medicines taken" note={adherence === null ? "No reports yet" : `${Math.round(adherence)}% on average`} direction={days.some((d) => d.missed) ? "A day with a missed dose is in terracotta." : ""}>
                    <BarChart accessibilityLayer={false} data={days.map((d) => ({ ...d, fill: d.missed ? "var(--color-mood)" : "var(--color-medicine)" }))} margin={{ top: 8, right: 4, left: 0 }}>
                      <CartesianGrid vertical={false} stroke="#ebdcc3" />
                      <XAxis dataKey="date" tickFormatter={(d: string) => day(d)} minTickGap={28} {...AXIS} />
                      <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tickFormatter={(v: number) => `${v}%`} width={48} {...AXIS} />
                      <Tooltip cursor={{ fill: "#ebdcc3", opacity: 0.5 }} content={<Tip render={(d) => (d.adherence === null ? "Nothing reported" : `${d.taken} of ${d.taken + d.missed} taken`)} />} />
                      <Bar dataKey="adherence" fill="var(--color-medicine)" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ChartCard>
                  <ScoreChart days={days} field="mood" color="var(--color-mood)" title="Mood" calls note={mood === null ? "No scores yet" : `${mood.toFixed(1)} of 5 on average`} direction={directionText(direction.mood)} />
                  <ScoreChart days={days} field="memory" color="var(--color-memory)" title="Memory recall" note={memory === null ? "No scores yet" : `${memory.toFixed(1)} of 5 on average`} direction={directionText(direction.memory)} />
                  {effect && (
                    <section className="grid items-center gap-x-10 gap-y-5 rounded-2xl bg-saffron-wash p-5 sm:p-6 lg:col-span-2 lg:grid-cols-2">
                      <div><h2 className="text-2xl">Mood and your calls</h2><p className="mt-2 text-lg">{moodEffectText(effect, parent.calledAs)}</p><p className="mt-1 text-sm text-soft">{moodEffectCaveat(effect.days)}</p></div>
                      <div className="space-y-3" aria-hidden="true">
                        {([["Around the days you spoke", effect.after, "bg-terracotta"], ["On the other days", effect.otherwise, "bg-edge"]] as const).map(([label, score, fill]) => (
                          <div key={label}><p className="flex items-baseline justify-between">{label}<span className="font-display text-2xl">{score.toFixed(1)}</span></p><div className="mt-1 h-3 rounded-full bg-paper"><div className={cx("h-full rounded-full", fill)} style={{ width: `${((score - 1) / 4) * 100}%` }} /></div></div>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              )}
              <p className="mt-3 text-soft">Mood and recall are estimated from what was said on calls. They are not a medical test.</p>
              <DayByDay days={days} language={parent.language} />
            </>
          );
        }}
      </Loaded>
      <AlertFeed />
    </>
  );
}

function ChartCard({ title, note, direction, className, footer, children }: { title: string; note: string; direction?: string; footer?: React.ReactNode; className?: string; children: React.ReactElement }) {
  return (
    <Card className={cx("min-w-0", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3"><h2 className="text-2xl">{title}</h2><p className="text-soft">{note}</p></div>
      {direction && <p className="mt-1">{direction}</p>}
      <div className="mt-4 h-52" role="img" aria-label={`${title}, last 14 days. ${note}. ${direction ?? ""} A table version is available above.`}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 400, height: 208 }}>{children}</ResponsiveContainer>
      </div>
      {footer}
    </Card>
  );
}

function ScoreChart({ days, field, color, title, note, direction, calls = false }: { /** Marks the days on which the family really spoke. */ calls?: boolean; direction: string; days: TrendDay[]; field: "mood" | "memory"; color: string; title: string; note: string }) {
  const last = days.findLastIndex((d) => d[field] !== null);
  const spoke = calls ? days.filter((d) => d.familyCall) : [];
  return (
    <ChartCard title={title} note={note} direction={direction} footer={spoke.length > 0 && (
        <p className="mt-3 flex items-start gap-2 text-sm"><Phone className="mt-0.5 size-4 shrink-0 fill-terracotta text-terracotta" aria-hidden />A day you or the family spoke: {spoke.map((d) => day(d.date)).join(", ")}</p>
    )}>
      <LineChart accessibilityLayer={false} data={days} margin={{ top: 26, right: 30, left: 0 }}>
        <CartesianGrid vertical={false} stroke="#ebdcc3" />
        <XAxis dataKey="date" tickFormatter={(d: string) => day(d)} minTickGap={28} {...AXIS} />
        <YAxis domain={[1, 5]} ticks={[1, 3, 5]} width={28} {...AXIS} />
        {spoke.map((d) => <ReferenceLine key={d.date} x={d.date} stroke="var(--color-terracotta)" strokeOpacity={0.45} strokeDasharray="2 4" label={<CallMark />} />)}
        <Tooltip cursor={{ stroke: "#55635b", strokeWidth: 1 }} content={<Tip render={(d) => (d[field] === null ? "No score" : `${d[field]!.toFixed(1)} of 5${calls && d.familyCall ? ", and the family spoke" : ""}`)} />} />
        <Line dataKey={field} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" isAnimationActive={false}
          activeDot={{ r: 5, stroke: "#fffaf0", strokeWidth: 2, fill: color }}
          dot={({ cx: x, cy: y, index }: { cx?: number; cy?: number; index?: number }) => (index === last && x !== undefined && y !== undefined
            ? <g key="last"><circle cx={x} cy={y} r={5} fill={color} stroke="#fffaf0" strokeWidth={2} /><text x={x + 9} y={y + 5} fill="#1f2f29" fontSize={14} fontWeight={600}>{days[last]![field]!.toFixed(1)}</text></g>
            : <g key={index} />)} />
      </LineChart>
    </ChartCard>
  );
}

/** A small receiver above the chart, over the day of a real call. Recharts passes the box of the line it labels. */
function CallMark({ viewBox }: { viewBox?: { x?: number; y?: number } }) {
  if (viewBox?.x === undefined || viewBox.y === undefined) return null;
  return <Phone x={viewBox.x - 7} y={viewBox.y - 19} width={14} height={14} fill="var(--color-terracotta)" color="var(--color-terracotta)" aria-hidden />;
}

function Tip({ active, payload, render }: { active?: boolean; payload?: readonly { payload: TrendDay }[]; render: (d: TrendDay) => string }) {
  const d = payload?.[0]?.payload;
  if (!active || !d) return null;
  return <div className="max-w-64 rounded-lg border border-line bg-white px-3 py-2 shadow-md"><strong className="font-semibold">{render(d)}</strong><br /><span className="text-sm text-soft">{day(d.date, { weekday: "short", day: "numeric", month: "short" })}</span>{d.label && <span className="block text-sm">{d.label}</span>}</div>;
}

function DataTable({ days }: { days: TrendDay[] }) {
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-left tabular-nums">
        <caption className="sr-only">Medicines, mood and recall by day</caption>
        <thead><tr className="border-b border-line text-soft">{["Day", "Medicines taken", "Mood", "Recall", "Family call", "What happened"].map((h) => <th key={h} scope="col" className="py-2 pr-4 font-normal">{h}</th>)}</tr></thead>
        <tbody>
          {days.toReversed().map((d) => (
            <tr key={d.date} className="border-b border-line align-top last:border-0 [&>td]:py-2 [&>td]:pr-4">
              <th scope="row" className="py-2 pr-4 font-semibold">{day(d.date)}</th>
              <td>{d.adherence === null ? "Not reported" : `${d.taken} of ${d.taken + d.missed}`}</td><td>{d.mood?.toFixed(1) ?? "No score"}</td><td>{d.memory?.toFixed(1) ?? "No score"}</td><td>{d.familyCall ? "Yes" : "No"}</td><td className="min-w-40">{d.label}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function DayByDay({ days, language }: { days: TrendDay[]; language: LanguageId }) {
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-3xl">Day by day</h2>
      <Card className="!py-3">
        <ol className="divide-y divide-line">
          {days.toReversed().map((d) => (
            <li key={d.date} className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[9rem_1fr]">
              <h3 className="text-xl">{day(d.date, { weekday: "short", day: "numeric", month: "short" })}{d.familyCall && <Phone className="ml-2 inline size-4 fill-terracotta text-terracotta" role="img" aria-label="The family spoke that day" />}</h3>
              {d.callId ? (
                <div className="min-w-0">
                  {d.label && <p className="font-semibold">{d.label}</p>}
                  <p className="text-soft">{dosesText(d)}. {mealsText(d.meals)}.</p>
                  {d.summary && <p className="mt-1">{d.summary}</p>}
                  {d.quote && (
                    <blockquote className="mt-2 border-l-3 border-terracotta pl-3">
                      <Native lang={langOf(d.quote.original, language)}>“{d.quote.original}”</Native>
                      {d.quote.english && <p className="text-soft">{d.quote.english}</p>}
                    </blockquote>
                  )}
                  <Link to={`/calls/${d.callId}`} aria-label={`Read the call of ${day(d.date)}`} className={cx(buttonClass("quiet"), "mt-1")}>Read the call</Link>
                </div>
              ) : <p className="text-soft">No call</p>}
            </li>
          ))}
        </ol>
      </Card>
    </section>
  );
}

function AlertFeed() {
  const { parent } = useParent();
  const [show, setShow] = useState<"open" | "all">("open");
  return (
    <section className="mt-10">
      <Loaded query={useAlerts(parent.id)}>
        {(alerts) => {
          const open = alerts.filter((a) => !a.resolution);
          const list = show === "open" ? open : alerts;
          return (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-3xl">Alerts</h2>
                <div className="flex rounded-full border border-edge bg-paper p-1" role="group" aria-label="Which alerts to show">
                  {([["open", `Open (${open.length})`], ["all", `All (${alerts.length})`]] as const).map(([id, label]) => (
                    <button key={id} type="button" aria-pressed={show === id} onClick={() => setShow(id)} className={cx("min-h-11 rounded-full px-4", show === id ? "bg-forest font-semibold text-white" : "text-soft hover:text-ink")}>{label}</button>
                  ))}
                </div>
              </div>
              {list.length ? <div className="grid items-start gap-4 xl:grid-cols-2">{list.map((a) => <AlertCard key={a.id} alert={a} parent={parent} />)}</div>
                : <p className="text-soft">Nothing is waiting for you.</p>}
            </>
          );
        }}
      </Loaded>
    </section>
  );
}
