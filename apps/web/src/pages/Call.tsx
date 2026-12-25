import { LANGUAGES } from "@haalchaal/sarvam/languages";
import type { Parent, Status } from "@haalchaal/server/types";
import { useEffect, useRef } from "react";
import { useStatus } from "../api.ts";
import { CallResult } from "../components/call/CallResult.tsx";
import { Announcer, CallStage, SavedAlerts, Transcript } from "../components/call/CallStage.tsx";
import { CallStart } from "../components/call/CallStart.tsx";
import { PrismPanel, PrismStrip } from "../components/PrismPanel.tsx";
import { useParent } from "../components/Shell.tsx";
import { Pipeline, TelemetryBar } from "../components/TelemetryBar.tsx";
import { Loaded } from "../components/ui.tsx";
import { percent } from "../lib/format.ts";
import { loudest, risks } from "../lib/prism.ts";
import { useCall } from "../lib/useCall.ts";
import { useStudioBox } from "../lib/useStudioBox.ts";

export function Call() {
  const { parent } = useParent();
  const status = useStatus();
  return <Loaded query={status}>{({ mode, thresholds }) => <Studio parent={parent} demo={mode === "demo"} thresholds={thresholds} />}</Loaded>;
}

function Studio({ parent, demo, thresholds }: { parent: Parent; demo: boolean; thresholds: Status["thresholds"] }) {
  const { setInCall } = useParent();
  const call = useCall(parent, demo);
  const { state } = call;
  const { phase, triage, triageMissing, history, lines } = state;
  const ended = phase === "ended", running = phase !== "idle" && !ended;
  const box = useStudioBox(running);
  const called = useRef(false);
  useEffect(() => {
    setInCall(running);
    if (running) called.current = true;
    return () => setInCall(false);
  }, [running, setInCall]);
  // Each view starts at its own top, not where the last one was scrolled to.
  useEffect(() => { if (called.current) window.scrollTo(0, 0); }, [running, ended]);

  if (phase === "idle") return <CallStart demo={demo} error={state.error} onStart={call.start} returning={called.current} />;
  const code = LANGUAGES[state.language].code;
  const panel = (className: string) => (
    <PrismPanel triage={triage} history={history} simulated={demo} missing={triageMissing} final={ended} thresholds={thresholds} replyCheck={state.replyCheck} code={code} className={className} />
  );
  const title = <h1 className="sr-only">Call with {parent.calledAs}{state.scenario && `: ${state.scenario.title}`}</h1>;

  if (ended && state.result) {
    return (
      <>
        {title}
        <div className="grid items-start gap-5 xl:grid-cols-[1fr_24rem]">
          <div className="min-w-0 space-y-5">
            <CallResult result={state.result} parent={parent} onAgain={call.clear} />
            <details className="group">
              <summary className="min-h-11 cursor-pointer py-2 font-semibold text-terracotta">Read the whole conversation, {lines.length} lines</summary>
              <Transcript lines={lines} code={code} parent={parent} className="mt-2" empty="Nothing was said." />
            </details>
          </div>
          {panel("")}
        </div>
        <div className="mt-5"><TelemetryBar telemetry={state.telemetry} label="Sarvam models used to write up the call" /></div>
      </>
    );
  }

  // The alert appears when its step lights, before the answer does.
  const saved = state.step >= 3 ? state.alerts : state.alerts.filter((a) => !state.fresh.includes(a));
  const loud = triage && !triageMissing ? loudest(risks(triage, thresholds), triage.childAlertUrgency.call_immediately) : null;
  const verdict = !triage || triageMissing ? "" : loud ? `${loud.label}, ${percent(loud.value)}, over its alert line` : "nothing over an alert line";
  return (
    <>
      {title}
      <Announcer state={state} parent={parent} verdict={verdict} />
      <div ref={box.ref} style={box.style} className="flex flex-col gap-3">
        <Pipeline state={state} className="shrink-0 max-xl:order-last" />
        <div className="flex min-h-0 flex-1 flex-col gap-3 xl:grid xl:grid-cols-[minmax(0,1fr)_23.5rem]">
          <div className="flex min-h-0 min-w-0 flex-col gap-3 max-xl:contents">
            <CallStage parent={parent} demo={demo} call={call} className="xl:max-h-[64%] xl:min-h-56 xl:shrink-0" />
            <div className="sticky top-2 z-10 xl:hidden"><PrismStrip triage={triage} missing={triageMissing} thresholds={thresholds} /></div>
            <SavedAlerts alerts={saved} parent={parent} />
            <Transcript lines={lines.slice(0, -1)} code={code} parent={parent} className="max-xl:max-h-[45dvh] xl:flex-1" empty="Each line moves here once the next one starts." />
          </div>
          {panel("xl:min-h-0 xl:overflow-y-auto")}
        </div>
      </div>
    </>
  );
}
