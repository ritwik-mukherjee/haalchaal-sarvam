import type { Dashboard } from "@haalchaal/server/types";
import { BellRing, Check, CloudSun, type LucideIcon, Moon, PhoneCall, PhoneIncoming, Pill, Send, Sun, Utensils, X } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { cx, dayOf, FOOD_LABEL, INDIA, SLOT_LABEL, time } from "../lib/format.ts";
import { useNow } from "../lib/useNow.ts";

const PARTS = [
  { slot: "morning", icon: Sun, until: 12 }, { slot: "afternoon", icon: CloudSun, until: 17 }, { slot: "night", icon: Moon, until: 24 },
] as const;
const MEAL_PART: Record<string, (typeof PARTS)[number]["slot"]> = { breakfast: "morning", lunch: "afternoon", snack: "afternoon", snacks: "afternoon", dinner: "night" };
const hourOf = (at: string | Date) => Number(new Date(at).toLocaleString("en-GB", { timeZone: INDIA, hour: "2-digit", hour12: false })) % 24;
const partOf = (hour: number) => PARTS.find((p) => hour < p.until)!.slot;

const LOOK = {
  good: "bg-forest text-white", bad: "bg-critical text-white", warm: "bg-terracotta text-white", open: "border border-edge bg-paper text-soft",
} as const;
const Row = ({ icon: Icon, look, children, aside }: { icon: LucideIcon; look: keyof typeof LOOK; children: ReactNode; aside?: string | undefined }) => (
  <li className="flex items-start gap-3 py-2">
    <span className={cx("grid size-7 shrink-0 place-items-center rounded-full", LOOK[look])}><Icon className="size-4" aria-hidden /></span>
    <span className="min-w-0 flex-1 pt-0.5 leading-snug">{children}</span>
    {aside && <span className="shrink-0 pt-0.5 text-sm text-soft tabular-nums">{aside}</span>}
  </li>
);

/** The parent's day in three parts: what is known, when the companion called, and what is still to come. */
export function DayLine({ d }: { d: Dashboard }) {
  const now = useNow(), { parent, latestCall: call } = d;
  const today = dayOf(now.toISOString()), here = partOf(hourOf(now));
  const callToday = call && dayOf(call.endedAt) === today ? call : null;
  const plannedHour = Number(parent.callTime.slice(0, 2));
  const planned = time(new Date(`2026-01-01T${parent.callTime}:00+05:30`));
  return (
    <section aria-labelledby="day-line" className="mt-5 overflow-hidden rounded-2xl border border-line bg-paper">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 px-5 pt-5 sm:px-6">
        <h2 id="day-line" className="text-2xl">{parent.calledAs}'s day</h2>
        <p className="text-sm text-soft">As {parent.calledAs} told it. Times are in {parent.city}. <Link to="/medicines" className="inline-block py-1 font-semibold text-terracotta hover:underline">Change the schedule</Link></p>
      </div>
      <ol className="mt-3 grid md:grid-cols-3">
        {PARTS.map(({ slot, icon: Icon }) => {
          const doses = d.medicines.items.filter((m) => m.slot === slot);
          const meals = d.meals.filter((m) => (MEAL_PART[m.meal.toLowerCase()] ?? "afternoon") === slot);
          const alerts = d.openAlerts.filter((a) => a.severity !== "info" && dayOf(a.createdAt) === today && partOf(hourOf(a.createdAt)) === slot);
          const sent = d.messages.filter((m) => dayOf(m.createdAt) === today && partOf(hourOf(m.createdAt)) === slot);
          const called = callToday && partOf(hourOf(callToday.endedAt)) === slot, due = !d.checkedInToday && partOf(plannedHour) === slot;
          return (
            <li key={slot} className={cx("border-line p-5 max-md:border-t sm:px-6 md:border-l md:first:border-l-0", slot === here && "bg-saffron-wash")}>
              <h3 className="flex items-center gap-2 text-lg"><Icon className="size-5 text-terracotta" aria-hidden />{SLOT_LABEL[slot]}{slot === here && <span className="ml-auto rounded-full bg-ink px-2.5 py-0.5 font-sans text-sm text-white">Now</span>}</h3>
              <ul className="mt-2">
                {doses.map((m) => (
                  <Row key={m.medicineId} icon={m.status === "missed" ? X : m.status === "taken" ? Check : Pill} look={m.status === "taken" ? "good" : m.status === "missed" ? "bad" : "open"} aside={m.status === "taken" ? "Taken" : m.status === "missed" ? "Missed" : "Not known yet"}>{m.name} <span className="text-sm text-soft">{[m.dosage, FOOD_LABEL[m.food]].filter(Boolean).join(", ")}</span></Row>
                ))}
                {meals.map((m) => <Row key={m.meal} icon={Utensils} look={m.eaten ? "good" : "bad"} aside={m.eaten ? "Eaten" : "Skipped"}><span className="capitalize">{m.meal}</span></Row>)}
                {called && <Row icon={PhoneIncoming} look="warm" aside={time(callToday.endedAt, INDIA)}>Meena called</Row>}
                {due && <Row icon={PhoneCall} look="open" aside={planned}>Usual time for a check-in</Row>}
                {alerts.map((a) => <Row key={a.id} icon={BellRing} look="bad" aside={time(a.createdAt)}>{a.title}</Row>)}
                {sent.map((m) => <Row key={m.id} icon={Send} look="open" aside={time(m.createdAt)}>Message from {m.from}</Row>)}
              </ul>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
