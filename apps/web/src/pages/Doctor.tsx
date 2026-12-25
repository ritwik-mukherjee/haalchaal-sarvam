import type { DoctorData, Parent } from "@haalchaal/server/types";
import { Printer } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { useDoctor, useStatus } from "../api.ts";
import { useParent } from "../components/Shell.tsx";
import { Button, buttonClass, Loaded, Native, PageTitle } from "../components/ui.tsx";
import { doctorOf, doctorSheet, questions } from "../lib/doctor.ts";
import { cx, day } from "../lib/format.ts";
import { langOf } from "../lib/script.ts";

export function Doctor() {
  const { parent } = useParent();
  return (
    <>
      <div className="print:hidden">
        <PageTitle title="Take this to the doctor">Two weeks of check-ins on one page, in {parent.calledAs}'s own words where it matters.</PageTitle>
        <div className="-mt-2 mb-6 flex flex-wrap gap-2"><Button onClick={() => window.print()}><Printer className="size-5" aria-hidden />Print or save as PDF</Button><Link to="/medicines" className={buttonClass("secondary")}>Correct the medicines</Link></div>
      </div>
      <Loaded query={useDoctor(parent.id)}>{(data) => <Sheet data={data} parent={parent} />}</Loaded>
    </>
  );
}

const FAINT = "text-[#444]";
const Part = ({ title, note, children }: { title: string; note?: string; children: ReactNode }) => (
  <section className="mt-6 break-inside-avoid print:mt-3">
    <h3 className="border-b border-black/60 pb-1 text-xl print:text-[12.5pt]">{title}</h3>
    {note && <p className={cx("mt-1 text-sm print:text-[8.4pt]", FAINT)}>{note}</p>}
    {children}
  </section>
);
const Dated = ({ date, children }: { date: string; children: ReactNode }) => (
  <li className="grid grid-cols-[4rem_1fr] gap-x-3 py-1 print:py-0.5"><span className="font-semibold tabular-nums">{day(date)}</span><div className="min-w-0">{children}</div></li>
);
/** One sheet has to hold it all. What is left out is always counted. */
const MOST = 5;
const More = ({ count, what }: { count: number; what: string }) => (count > 0 ? <p className={cx("text-sm", FAINT)}>And {count} more {what}, in HaalChaal under Trends.</p> : null);

function Sheet({ data, parent }: { data: DoctorData; parent: Parent }) {
  const sheet = doctorSheet(data);
  const demo = useStatus().data?.mode === "demo";
  const { calledAs } = parent;
  const doctor = doctorOf(parent);
  const [ask, setAsk] = useNotes(parent.id, () => questions(sheet, parent).map((q) => `• ${q}`).join("\n"));
  const dates = (list: string[]) => list.map((d) => day(d)).join(", ");
  return (
    <article className="mx-auto max-w-[56rem] bg-white p-5 leading-snug text-black shadow-[0_1px_3px_rgb(31_47_41/0.2),0_12px_32px_-12px_rgb(31_47_41/0.25)] sm:p-12 print:max-w-none print:p-0 print:shadow-none">
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2 border-b-2 border-black pb-3">
        <div>
          <h2 className="text-3xl print:text-[19pt]">{parent.name}</h2>
          <p>{parent.age} years, {parent.city}{parent.phone && `, ${parent.phone}`}</p>
          {parent.conditions && <p><strong className="font-semibold">Known conditions:</strong> {parent.conditions}</p>}
        </div>
        <div className="text-sm sm:text-right">
          <p className="font-semibold">{day(data.from)} to {day(data.to, { day: "numeric", month: "short", year: "numeric" })}</p>
          <p>{doctor && `For ${doctor.name}. `}From {parent.childName}, {parent.childCity}</p>
          <p>Check-ins on {sheet.daysWithCall} of 14 days</p>
        </div>
      </header>

      <Part title="Medicines" note={`As ${calledAs} told it on check-in calls. Nobody counted the tablets.`}>
        {sheet.medicines.length ? (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Medicines table">
            <table className="mt-1 w-full text-left">
              <thead><tr className={cx("text-sm", FAINT)}>{["Medicine", "When", "Said taken", "Said missed"].map((h) => <th key={h} scope="col" className="py-1 pr-4 font-normal">{h}</th>)}</tr></thead>
              <tbody>
                {sheet.medicines.map((m) => (
                  <tr key={m.id} className="border-t border-black/15 align-top [&>*]:py-1.5 print:[&>*]:py-1">
                    <th scope="row" className="pr-4 font-normal"><strong className="font-semibold">{m.name}</strong> {m.dosage}{m.purpose && <span className={cx("block text-sm", FAINT)}>{m.purpose}</span>}</th>
                    <td className="pr-4">{m.when}</td>
                    <td className="pr-4 whitespace-nowrap tabular-nums">{m.reported ? `${m.taken} of ${m.reported}` : "Not asked"}</td>
                    <td className={m.missed.length ? "font-semibold" : ""}>{m.missed.join(", ") || "None"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="mt-2">No medicines on the schedule.</p>}
        {sheet.offSchedule.length > 0 && <p className="mt-2"><strong className="font-semibold">Also said to take:</strong> {sheet.offSchedule.join(", ")}</p>}
      </Part>

      <Part title="Symptoms and concerns">
        {sheet.concerns.length ? (
          <ul className="mt-1">
            {sheet.concerns.slice(0, MOST).map((c, i) => (
              <Dated key={i} date={c.date}>
                <p>{c.what}{c.quote && ":"}</p>
                {c.quote && <p><Native lang={langOf(c.quote.original, parent.language)} className="font-semibold">“{c.quote.original}”</Native>{c.quote.english && <span className="block">{c.quote.english}</span>}</p>}
              </Dated>
            ))}
          </ul>
        ) : <p className="mt-2">Nothing came up on these calls.</p>}
        <More count={sheet.concerns.length - MOST} what={sheet.concerns.length - MOST === 1 ? "concern" : "concerns"} />
      </Part>

      <div className="grid gap-x-10 sm:grid-cols-2 print:grid-cols-2">
        <Part title="Recall in conversation" note="Noticed while talking. An estimate, not a memory test.">
          {sheet.recall.length ? <ul className="mt-1">{sheet.recall.slice(0, MOST).map((r, i) => <Dated key={i} date={r.date}>{r.what}</Dated>)}</ul> : <p className="mt-2">No slips noticed.</p>}
          <More count={sheet.recall.length - MOST} what="notes" />
        </Part>
        <Part title="Mood, meals and sleep" note="Judged from conversation. Not measured.">
          <ul className="mt-1 space-y-1">
            <li><strong className="font-semibold">Mood:</strong> {!sheet.mood.days ? "not known" : sheet.mood.low.length ? `low on ${sheet.mood.low.length} of ${sheet.mood.days} days (${dates(sheet.mood.low)})` : `no low days in ${sheet.mood.days}`}</li>
            <li><strong className="font-semibold">Meals skipped:</strong> {sheet.skippedMeals.map((m) => `${m.meals} on ${day(m.date)}`).join(", ") || "none mentioned"}</li>
            <li><strong className="font-semibold">Slept badly:</strong> {dates(sheet.poorSleep) || "not mentioned"}</li>
          </ul>
        </Part>
      </div>

      <Part title="Questions to ask">
        <textarea aria-label="Questions to ask. Change these before you print." rows={5} value={ask} onChange={(e) => setAsk(e.target.value)}
          className="mt-2 block field-sizing-content w-full resize-none rounded-lg border border-edge bg-white p-3 leading-relaxed print:mt-1 print:border-0 print:p-0" />
        <p className={cx("mt-1 text-sm print:hidden", FAINT)}>These are only a start. Put them in your own words. They are kept in this browser.</p>
      </Part>

      <footer className={cx("mt-6 border-t border-black/60 pt-2 text-sm print:mt-3 print:text-[8.4pt]", FAINT)}>
        Prepared by the family with HaalChaal from what {calledAs} said on check-in calls. Self-reported, and not a medical record.{demo && " Demo Mode: this family is made up."}
      </footer>
    </article>
  );
}

/** The family's own questions, kept in this browser once they have been changed. */
function useNotes(parentId: string, draft: () => string) {
  const key = `questions:${parentId}`;
  const [typed, setTyped] = useState<string | null>(() => { try { return localStorage.getItem(key); } catch { return null; } });
  const set = (text: string) => { setTyped(text); try { localStorage.setItem(key, text); } catch { /* kept until the page is closed */ } };
  return [typed ?? draft(), set] as const;
}
