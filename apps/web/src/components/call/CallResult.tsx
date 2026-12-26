import type { CallEnd, Parent } from "@haalchaal/server/types";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { useAlerts } from "../../api.ts";
import { capital, cx, lowerFirst } from "../../lib/format.ts";
import { useFocusOnMount } from "../../lib/useFocus.ts";
import { AlertCard } from "../AlertCard.tsx";
import { Button, buttonClass, Card, Notice } from "../ui.tsx";

/** The write-up beside Prism's review (`panel`), with what is urgent across the top and the smaller alerts below. */
export function CallResult({ result, parent, panel, transcript, onAgain }: { result: CallEnd; parent: Parent; panel: ReactNode; transcript: ReactNode; onAgain: () => void }) {
  const { call, memory } = result;
  const heading = useFocusOnMount<HTMLHeadingElement>();
  // One "I called" can settle several alerts, so the saved copies are replaced by the server's as they change.
  const current = useAlerts(parent.id).data;
  const alerts = result.alerts.map((a) => current?.find((c) => c.id === a.id) ?? a);
  if (!call) {
    return <Card><h2 ref={heading} tabIndex={-1} className="text-3xl outline-none">Nothing was saved</h2><p className="mt-2 text-soft">{parent.calledAs} didn't say anything on this call.</p><Button className="mt-5" onClick={onAgain}>Back to calls</Button></Card>;
  }
  const { medicines, meals, moodScore, moodLabel, memoryCues, summary } = call.extraction;
  const rows: [string, string][] = [
    ["Medicines", medicines.map((m) => `${m.name} ${m.status}`).join(", ") || "Not mentioned"],
    ["Meals", meals.map((m) => `${capital(m.meal)}: ${m.eaten ? m.detail || "eaten" : "skipped"}`).join(", ") || "Not mentioned"],
    ["Mood", moodScore === null ? "Not enough to tell" : [`${moodScore} of 5`, lowerFirst(moodLabel)].filter(Boolean).join(", ")],
    ["Memory", memoryCues.join(". ") || "Nothing noted"],
  ];
  const others = alerts.filter((a) => a.severity !== "critical");
  const card = (a: (typeof alerts)[number]) => <AlertCard key={a.id} alert={a} parent={parent} compact />;
  return (
    <>
      {/* What needs doing comes before what was said. */}
      {alerts.filter((a) => a.severity === "critical").map(card)}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-3">
          <Card>
            <h2 ref={heading} tabIndex={-1} className="text-3xl outline-none">Call summary</h2>
            <p className="mt-3 text-lg leading-relaxed">{summary}</p>
            <dl className="mt-5 divide-y divide-line border-y border-line">
              {rows.map(([k, v]) => <div key={k} className="grid gap-x-4 py-2.5 sm:grid-cols-[7rem_1fr]"><dt className="text-soft">{k}</dt><dd>{v}</dd></div>)}
            </dl>
            {memory && <p className="mt-4 rounded-xl bg-forest-wash px-4 py-3">“{memory.title}” is saved. <Link to="/memories" className="font-semibold text-terracotta underline underline-offset-4">Read it in Memories</Link></p>}
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/" className={buttonClass()}>See today's dashboard</Link>
              <Button kind="secondary" onClick={onAgain}>Start another call</Button>
            </div>
          </Card>
          {transcript}
        </div>
        {panel}
      </div>
      {others.length > 0 && <div className={cx("grid items-start gap-5", others.length > 1 && "xl:grid-cols-2")}>{others.map(card)}</div>}
      {result.warnings.map((w) => <Notice key={w} tone="note">{w}</Notice>)}
    </>
  );
}
