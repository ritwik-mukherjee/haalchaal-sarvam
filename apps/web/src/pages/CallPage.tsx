import { LANGUAGES } from "@haalchaal/sarvam/languages";
import type { CallPage as Page, Parent, Turn } from "@haalchaal/server/types";
import { Gift } from "lucide-react";
import { Link, useParams } from "react-router";
import { useCallPage, useStatus } from "../api.ts";
import { AlertCard } from "../components/AlertCard.tsx";
import { PrismPanel } from "../components/PrismPanel.tsx";
import { useParent } from "../components/Shell.tsx";
import { buttonClass, Card, Loaded, Native, PageTitle } from "../components/ui.tsx";
import { cx, day, INDIA, percent, time } from "../lib/format.ts";
import { loudest, risks } from "../lib/prism.ts";
import { langOf } from "../lib/script.ts";

/** One finished call: every line in both languages, what Prism made of each, and the write-up. */
export function CallPage() {
  const { parent } = useParent();
  const { callId = "" } = useParams();
  return <Loaded query={useCallPage(parent.id, callId)}>{(page) => <Read page={page} parent={parent} />}</Loaded>;
}

function Read({ page: { call, turns, alerts }, parent }: { page: Page; parent: Parent }) {
  const thresholds = useStatus().data?.thresholds;
  const code = LANGUAGES[call.language].code;
  const heard = turns.filter((t) => t.role === "parent");
  if (call.parentId !== parent.id) return <><PageTitle title="This call is with someone else">Choose the other parent in the menu to read it.</PageTitle><Link to="/" className={buttonClass()}>Go to Today</Link></>;
  return (
    <>
      <PageTitle title={day(call.date, { weekday: "long", day: "numeric", month: "long" })}>
        {parent.calledAs}'s check-in, {time(call.startedAt, INDIA)} in {parent.city}, in {LANGUAGES[call.language].label}.{call.simulated && " Simulated."}
      </PageTitle>
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          <Card><h2 className="text-2xl">In short</h2><p className="mt-2 text-lg leading-relaxed">{call.extraction.summary}</p></Card>
          {alerts.map((a) => <AlertCard key={a.id} alert={a} parent={parent} compact />)}
          <section>
            <h2 className="text-2xl">The conversation</h2>
            {turns.length ? <ol className="mt-3 space-y-3">{turns.map((t) => <Said key={t.id} turn={t} call={call} parent={parent} thresholds={thresholds} />)}</ol>
              : <p className="mt-2 text-soft">Only the summary was kept for this call.</p>}
          </section>
          <Link to="/trends" className={buttonClass("secondary")}>See the last two weeks</Link>
        </div>
        {thresholds && heard.length > 0 && (
          <PrismPanel className="xl:sticky xl:top-6" triage={call.triage} simulated={call.simulated} missing={call.triage === null} final thresholds={thresholds} replyCheck={null} code={code}
            history={heard.map((t) => ({ key: String(t.id), said: t.kept ? "…" : t.text, english: t.english, triage: t.triage }))} />
        )}
      </div>
    </>
  );
}

function Said({ turn: t, call, parent, thresholds }: { turn: Turn; call: Page["call"]; parent: Parent; thresholds: Parameters<typeof risks>[1] | undefined }) {
  const theirs = t.role === "parent";
  const loud = t.triage && thresholds ? loudest(risks(t.triage, thresholds), t.triage.childAlertUrgency.call_immediately) : null;
  return (
    <li className={cx("w-fit max-w-[92%] rounded-2xl px-4 py-2.5", theirs ? "ml-auto rounded-br-sm bg-saffron-wash" : "rounded-bl-sm bg-forest-wash")}>
      <p className="text-sm text-soft">{theirs ? parent.calledAs : "The companion"}</p>
      {t.kept ? <p className="flex items-center gap-2"><Gift className="size-4 shrink-0 text-terracotta" aria-hidden />{theirs ? `${parent.calledAs} asked to keep this one. It isn't about health or safety.` : "The answer is left out too."}</p> : (
        <>
          <p className="text-lg"><Native lang={langOf(t.text, call.language)}>{t.text}</Native></p>
          {t.english && <p className="text-soft">{t.english}</p>}
        </>
      )}
      {loud && <p className={cx("mt-1.5 inline-block rounded-full px-3 py-0.5 text-sm font-semibold text-white", loud.tone === "critical" ? "bg-critical" : "bg-terracotta")}>Prism: {loud.label.toLowerCase()}, {percent(loud.value)}{call.simulated && ", simulated"}</p>}
      {theirs && !t.triage && <p className="mt-1.5 text-sm font-semibold text-critical">Prism didn't check this line</p>}
      {t.replyCheck?.verdict === "replaced" && <p className="mt-1.5 text-sm font-semibold text-terracotta">Prism stopped the first reply, so a prepared line was spoken.</p>}
    </li>
  );
}
