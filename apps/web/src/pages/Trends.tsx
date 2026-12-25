import type { LanguageId } from "@haalchaal/sarvam/languages";
import type { TrendDay } from "@haalchaal/server/types";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAlerts, useTrends } from "../api.ts";
import { AlertCard } from "../components/AlertCard.tsx";
import { useParent } from "../components/Shell.tsx";
import { Button, Card, Loaded, Native, PageTitle } from "../components/ui.tsx";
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
  const [table, setTable] = useState(false);
  return (
    <>
      <PageTitle title="The last 14 days">One low day is ordinary. Look for a line that keeps going the same way.</PageTitle>
      <Loaded query={useTrends(parent.id)}>
        {({ days, direction }) => {
          const adherence = average(days.map((d) => d.adherence));
          const mood = average(days.map((d) => d.mood));
          const memory = average(days.map((d) => d.memory));
          return (
            <>
              <div className="mb-3 flex justify-end"><Button kind="quiet" onClick={() => setTable(!table)}>{table ? "Show as charts" : "Show as a table"}</Button></div>
              {table ? <DataTable days={days} /> : (
                <div className="grid gap-5 lg:grid-cols-2">
                  <ChartCard className="lg:col-span-2" title="Medicines taken" note={adherence === null ? "No reports yet" : `${Math.round(adherence)}% on average`}>
                    <BarChart data={days} margin={{ top: 8, right: 4, left: 0 }}>
                      <CartesianGrid vertical={false} stroke="#ebdcc3" />
                      <XAxis dataKey="date" tickFormatter={(d: string) => day(d)} minTickGap={28} {...AXIS} />
                      <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tickFormatter={(v: number) => `${v}%`} width={48} {...AXIS} />
                      <Tooltip cursor={{ fill: "#ebdcc3", opacity: 0.5 }} content={<Tip render={(d) => (d.adherence === null ? "Nothing reported" : `${d.taken} of ${d.taken + d.missed} taken`)} />} />
                      <Bar dataKey="adherence" fill="var(--color-medicine)" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ChartCard>
                  <ScoreChart days={days} field="mood" color="var(--color-mood)" title="Mood" note={mood === null ? "No scores yet" : `${mood.toFixed(1)} of 5 on average`} direction={directionText(direction.mood)} />
                  <ScoreChart days={days} field="memory" color="var(--color-memory)" title="Memory recall" note={memory === null ? "No scores yet" : `${memory.toFixed(1)} of 5 on average`} direction={directionText(direction.memory)} />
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

function ChartCard({ title, note, direction, className, children }: { title: string; note: string; direction?: string; className?: string; children: React.ReactElement }) {
  return (
    <Card className={cx("min-w-0", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3"><h2 className="text-2xl">{title}</h2><p className="text-soft">{note}</p></div>
      {direction && <p className="mt-1">{direction}</p>}
      <div className="mt-4 h-52" role="img" aria-label={`${title}, last 14 days. ${note}. ${direction ?? ""} A table version is available above.`}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 400, height: 208 }}>{children}</ResponsiveContainer>
      </div>
    </Card>
  );
}

function ScoreChart({ days, field, color, title, note, direction }: { direction: string; days: TrendDay[]; field: "mood" | "memory"; color: string; title: string; note: string }) {
  const last = days.findLastIndex((d) => d[field] !== null);
  return (
    <ChartCard title={title} note={note} direction={direction}>
      <LineChart data={days} margin={{ top: 14, right: 30, left: 0 }}>
        <CartesianGrid vertical={false} stroke="#ebdcc3" />
        <XAxis dataKey="date" tickFormatter={(d: string) => day(d)} minTickGap={28} {...AXIS} />
        <YAxis domain={[1, 5]} ticks={[1, 3, 5]} width={28} {...AXIS} />
        <Tooltip cursor={{ stroke: "#55635b", strokeWidth: 1 }} content={<Tip render={(d) => (d[field] === null ? "No score" : `${d[field]} of 5`)} />} />
        <Line dataKey={field} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" isAnimationActive={false}
          activeDot={{ r: 5, stroke: "#fffaf0", strokeWidth: 2, fill: color }}
          dot={({ cx: x, cy: y, index }: { cx?: number; cy?: number; index?: number }) => (index === last && x !== undefined && y !== undefined
            ? <g key="last"><circle cx={x} cy={y} r={5} fill={color} stroke="#fffaf0" strokeWidth={2} /><text x={x + 9} y={y + 5} fill="#1f2f29" fontSize={14} fontWeight={600}>{days[last]![field]}</text></g>
            : <g key={index} />)} />
      </LineChart>
    </ChartCard>
  );
}

function Tip({ active, payload, render }: { active?: boolean; payload?: readonly { payload: TrendDay }[]; render: (d: TrendDay) => string }) {
  const d = payload?.[0]?.payload;
  if (!active || !d) return null;
  return <div className="rounded-lg border border-line bg-white px-3 py-2 shadow-md"><strong className="font-semibold">{render(d)}</strong><br /><span className="text-sm text-soft">{day(d.date, { weekday: "short", day: "numeric", month: "short" })}</span></div>;
}

function DataTable({ days }: { days: TrendDay[] }) {
  return (
    <Card className="overflow-x-auto">
      <table className="w-full text-left tabular-nums">
        <caption className="sr-only">Medicines, mood and recall by day</caption>
        <thead><tr className="border-b border-line text-soft">{["Day", "Medicines taken", "Mood", "Recall"].map((h) => <th key={h} scope="col" className="py-2 pr-4 font-normal">{h}</th>)}</tr></thead>
        <tbody>
          {days.toReversed().map((d) => (
            <tr key={d.date} className="border-b border-line last:border-0">
              <th scope="row" className="py-2 pr-4 font-semibold">{day(d.date)}</th>
              <td>{d.adherence === null ? "Not reported" : `${d.taken} of ${d.taken + d.missed}`}</td><td>{d.mood ?? "No score"}</td><td>{d.memory ?? "No score"}</td>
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
      <Card className="!py-2">
        <ol className="divide-y divide-line">
          {days.toReversed().map((d) => (
            <li key={d.date} className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[8rem_1fr]">
              <h3 className="font-sans font-semibold">{day(d.date, { weekday: "short", day: "numeric", month: "short" })}</h3>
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
                <div className="flex rounded-full border border-line bg-paper p-1" role="group" aria-label="Which alerts to show">
                  {([["open", `Open (${open.length})`], ["all", `All (${alerts.length})`]] as const).map(([id, label]) => (
                    <button key={id} type="button" aria-pressed={show === id} onClick={() => setShow(id)} className={cx("rounded-full px-4 py-1.5", show === id ? "bg-forest font-semibold text-white" : "text-soft hover:text-ink")}>{label}</button>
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
