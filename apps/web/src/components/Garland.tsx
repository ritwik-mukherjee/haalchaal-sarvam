import type { TrendDay } from "@haalchaal/server/types";
import { capital, cx, day } from "../lib/format.ts";
import { inWords } from "../lib/family.ts";

const sag = (i: number, n: number) => Math.sin(((i + 0.5) / n) * Math.PI);

const Marigold = () => (
  <svg viewBox="0 0 40 40" className="size-full overflow-visible" aria-hidden="true">
    {[["#d9622b", 13.5, 8.2, 0], ["#eeac3f", 9, 7, 0.35], ["#ffc766", 4, 5, 0]].map(([fill, away, r, turn]) =>
      Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 2 * Math.PI + (turn as number); return <circle key={`${fill}${i}`} cx={20 + Math.cos(a) * (away as number)} cy={20 + Math.sin(a) * (away as number)} r={r as number} fill={fill as string} />; }))}
  </svg>
);
const Bud = () => <svg viewBox="0 0 40 40" className="size-full" aria-hidden="true"><path d="M20 9Q33 20 20 34Q7 20 20 9Z" fill="#5d8f58" /><path d="M20 12V31" stroke="#22473a" strokeWidth={1.6} /></svg>;

/** The days hung up as a garland: a marigold for each day the family and the parent really spoke, a leaf for each other day. */
export function Garland({ days }: { days: TrendDay[] }) {
  const spoke = days.filter((d) => d.familyCall), n = days.length;
  const words = `${capital(inWords(spoke.length))} of the last ${n} days`;
  return (
    <div>
      <div role="img" aria-label={spoke.length ? `Days you or the family spoke: ${spoke.map((d) => day(d.date)).join(", ")}` : "No real calls are marked in these days"} className="relative pb-7 [--f:1.45rem] sm:[--f:2.6rem]">
        <svg viewBox={`0 0 ${n} 28`} preserveAspectRatio="none" className="absolute inset-x-0 h-7 w-full overflow-visible" style={{ top: "calc(var(--f) / 2)" }} aria-hidden="true">
          <path d={`M0 0${days.map((_, i) => `L${i + 0.5} ${(sag(i, n) * 28).toFixed(2)}`).join("")}L${n} 0`} fill="none" stroke="#e3a13a" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="relative flex">
          {days.map((d, i) => (
            <span key={d.date} title={`${day(d.date)}${d.familyCall ? ", you or the family spoke" : ""}`} className="flex min-w-0 flex-1 flex-col items-center" style={{ transform: `translateY(${(sag(i, n) * 28).toFixed(1)}px)` }}>
              <span className="size-(--f)">{d.familyCall ? <Marigold /> : <Bud />}</span>
              <span className={cx("mt-0.5 text-sm text-white/90 tabular-nums sm:mt-1", i % 2 === 0 && "max-[25rem]:invisible")}>{Number(d.date.slice(8))}</span>
            </span>
          ))}
        </div>
      </div>
      <p className="mt-3 text-white/90">{spoke.length ? `${words} have a marigold. Those are the days you or the family really spoke.` : "A marigold is added for each day you or the family really speak."}</p>
    </div>
  );
}
