import type { Dashboard, StoredAlert } from "@haalchaal/server/types";
import { Check, Phone } from "lucide-react";
import { Link } from "react-router";
import { cx, day, INDIA, tel, time, whenFor } from "../lib/format.ts";
import { lateNote, pronouns, weekText } from "../lib/family.ts";
import { headline, needsNumbers, type Tone } from "../lib/today.ts";
import { useFocusOnMount } from "../lib/useFocus.ts";
import { useNow } from "../lib/useNow.ts";
import { Excerpt, useAnswer, usePrismSays } from "./AlertCard.tsx";
import { HomeWindow } from "./HomeWindow.tsx";
import { Kolam } from "./Kolam.tsx";
import { Button, buttonClass } from "./ui.tsx";

/** The parent's own window, with the sky as it is there now. On an urgent day it stays, so the alert is still about a person. */
function Home({ d, urgent = false }: { d: Dashboard; urgent?: boolean }) {
  const now = useNow();
  const { they } = pronouns(d.parent.relation);
  return (
    <svg viewBox="0 0 340 560" className="pointer-events-none absolute right-6 bottom-0 h-[min(94%,29rem)] w-auto max-xl:hidden" aria-hidden="true">
      <HomeWindow plain={urgent} place="india" who={they === "he" ? "father" : "mother"} now={now} timeZone={INDIA} label={`${d.parent.city}, ${time(now)}`} />
    </svg>
  );
}

const FRAME = "on-dark relative overflow-hidden rounded-3xl px-6 py-7 text-white sm:px-10 sm:py-10";
const PILL = "w-full sm:w-auto";

function Clocks({ d }: { d: Dashboard }) {
  const now = useNow();
  const { city, childCity, childTimezone } = d.parent;
  return <p className="text-white/85">{time(now)} in {city}, {time(now, childTimezone)} in {childCity}</p>;
}

/** This hero shows only once nothing urgent is open, so the write-up's "Please call her now." has been answered. */
const answeredSummary = (summary: string) => summary.replace(/\s*Please call [^.]{1,40} now\./i, "");

/** On a day when nothing is wrong, or only a little. The real call comes first, the companion's check-in second. */
export function Hero({ d, tone }: { d: Dashboard; tone: Exclude<Tone, "critical"> }) {
  const { parent, latestCall: call } = d;
  const { calledAs } = parent;
  const late = lateNote(useNow(), parent.city);
  return (
    <section className={cx(FRAME, "dusk", tone === "attention" && "border-l-8 border-saffron")}>
      <Home d={d} />
      <div className="relative xl:max-w-[calc(100%-18.5rem)]">
        <Clocks d={d} />
        <h1 className="mt-2 text-4xl sm:text-5xl">{headline(d)}</h1>
        <p className="mt-4 text-lg leading-relaxed text-white/90">
          {call ? `${!d.checkedInToday ? `Last check-in, ${day(call.date)}: ` : d.openAlerts.some((a) => a.createdAt > call.endedAt) ? "On the check-in before this one: " : ""}${answeredSummary(call.extraction.summary)}` : `Start a first check-in to see how ${calledAs} is doing.`}
        </p>
        {late && <p className="mt-3 text-saffron">{late}</p>}
        <div className="mt-7 flex flex-wrap items-center gap-3">
          {parent.phone
            ? <a href={tel(parent.phone)} className={cx(buttonClass("saffron", true), PILL)}><Phone className="size-5" aria-hidden />Call {calledAs}</a>
            : <Link to="/settings" className={cx(buttonClass("saffron", true), PILL)}><Phone className="size-5" aria-hidden />Add {calledAs}'s number</Link>}
          <Link to="/call" className={cx(buttonClass("onDark", true), PILL)}>Start a check-in</Link>
        </div>
        {parent.phone && <p className="mt-3 text-white/85 tabular-nums">{parent.phone}</p>}
      </div>
    </section>
  );
}

/** When something on a call needs the family now. Only what helps them ring stays on it. */
export function CriticalHero({ d, alert, onAnswer }: { d: Dashboard; alert: StoredAlert; onAnswer: (alert: StoredAlert) => void }) {
  const { parent } = d;
  const { calledAs } = parent;
  const now = useNow();
  const prismSays = usePrismSays();
  const { resolve, busy, error } = useAnswer(onAnswer);
  const title = headline(d);
  return (
    <section className={cx(FRAME, "bg-critical")} aria-labelledby="urgent">
      <Home d={d} urgent />
      <div className="relative xl:max-w-[calc(100%-18.5rem)]">
        <h1 id="urgent" className="text-5xl sm:text-6xl">{title}</h1>
        {!title.startsWith(alert.title) && <p className="mt-3 text-xl font-semibold">{alert.title}</p>}
        <Excerpt alert={alert} parent={parent} className="mt-5 border-saffron text-xl" />
        <p className="mt-2 text-sm text-white/85">
          Said {whenFor(alert.createdAt, now, parent.city, parent.childTimezone)}.{alert.probability !== null && ` ${prismSays(alert.probability)}.`}{(alert.count ?? 1) > 1 && ` Raised ${alert.count} times.`}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {/* Ringing comes first. Saying that it was done comes after, and leads only when there is no number to ring. */}
          {parent.phone && <a href={tel(parent.phone)} className={cx(buttonClass("saffron", true), PILL)}><Phone className="size-5" aria-hidden />Call {calledAs}<span className="font-normal tabular-nums max-sm:hidden">{parent.phone}</span></a>}
          <Button kind={parent.phone ? "onDark" : "saffron"} large className={PILL} busy={busy} onClick={() => resolve.mutate({ id: alert.id, resolution: "called" })}><Check className="size-5" aria-hidden />I called {calledAs}</Button>
        </div>
        {error && <p role="alert" className="mt-3 font-semibold">{error.message}</p>}
        <p className="mt-6 leading-relaxed">{alert.detail}{needsNumbers(alert) && " From inside India, 108 is an ambulance and 112 is any emergency."}</p>
        {parent.contacts.length > 0 && (
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {parent.contacts.map((c) => (
              <li key={c.id}>
                <a href={tel(c.phone)} className="flex min-h-14 items-center gap-3 rounded-xl border border-white/50 px-4 py-2 hover:bg-white/10">
                  <Phone className="size-5 shrink-0" aria-hidden /><span><strong className="font-semibold">Ring {c.name}</strong>{c.relation && <span className="block text-sm text-white/85">{c.relation}</span>}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/** What the family sees after ringing: the line closes, the call counts, and a slip can be taken back. */
export function Thanks({ d, alert, onUndo }: { d: Dashboard; alert: StoredAlert; onUndo: () => void }) {
  const { calledAs } = d.parent;
  const called = alert.resolution === "called";
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const { reopen, busy, error } = useAnswer(onUndo);
  return (
    <section className="rise mb-5 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-3xl border border-saffron bg-saffron-wash px-6 py-5">
      {called && <Kolam columns={3} rows={4} joining className="h-24 w-auto text-terracotta" weight={0.2} />}
      <div className="min-w-0 flex-1 basis-60">
        <h2 ref={heading} tabIndex={-1} className={called ? "text-3xl" : "text-xl"}>{called ? `You called ${calledAs}.` : "Marked as reviewed."}</h2>
        {called && <p className="mt-1">Nothing here does more good than your voice. {weekText(d.family)}</p>}
        {error && <p role="alert" className="mt-1 text-critical">{error.message}</p>}
      </div>
      <Button kind="quiet" busy={busy} onClick={() => reopen.mutate(alert.id)}>Undo</Button>
    </section>
  );
}
