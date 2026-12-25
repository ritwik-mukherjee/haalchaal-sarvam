import { LANGUAGES } from "@haalchaal/sarvam/languages";
import type { CallEnd, Parent, Status } from "@haalchaal/server/types";
import { Mic, Pause, Phone, PhoneOff, Play, Send, Square } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useAlerts, useScenarios, useStatus } from "../api.ts";
import { AlertCard } from "../components/AlertCard.tsx";
import { PrismPanel } from "../components/PrismPanel.tsx";
import { useParent } from "../components/Shell.tsx";
import { TelemetryBar } from "../components/TelemetryBar.tsx";
import { Button, buttonClass, Card, Loaded, Native, Notice, PageTitle } from "../components/ui.tsx";
import { VoiceOrb } from "../components/VoiceOrb.tsx";
import { browserCanListen } from "../lib/audio.ts";
import type { Phase } from "../lib/call-state.ts";
import { capital, cx, lowerFirst, tel } from "../lib/format.ts";
import { useCall } from "../lib/useCall.ts";

export function Call() {
  const { parent } = useParent();
  const status = useStatus();
  return <Loaded query={status}>{({ mode, thresholds }) => <Studio parent={parent} demo={mode === "demo"} thresholds={thresholds} />}</Loaded>;
}

function Studio({ parent, demo, thresholds }: { parent: Parent; demo: boolean; thresholds: Status["thresholds"] }) {
  const { setInCall } = useParent();
  const call = useCall(parent, demo);
  const { state } = call;
  const running = state.phase !== "idle" && state.phase !== "ended";
  useEffect(() => {
    setInCall(running);
    return () => setInCall(false);
  }, [running, setInCall]);
  if (state.phase === "idle") return <Start parent={parent} demo={demo} error={state.error} onStart={call.start} />;
  return (
    <>
      <h1 className="sr-only">Call with {parent.calledAs}</h1>
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_24rem]">
        <div className="min-w-0 space-y-5">
          {state.phase === "ended" && state.result
            ? <Result result={state.result} parent={parent} onAgain={call.clear} />
            : <Stage parent={parent} demo={demo} call={call} />}
          <Transcript call={call} parent={parent} />
        </div>
        <div className="space-y-5 max-xl:contents">
          {state.phase !== "ended" && state.alerts.filter((a) => a.severity === "critical").map((a) => <CriticalAlert key={a.id} parent={parent} title={a.title} />)}
          <PrismPanel triage={state.triage} simulated={demo} missing={state.triageMissing} final={state.phase === "ended"} thresholds={thresholds} />
        </div>
      </div>
      <div className="mt-5"><TelemetryBar telemetry={state.telemetry} label={state.phase === "ended" ? "Sarvam models used to write up the call" : "Sarvam models used on the last turn, in order"} /></div>
    </>
  );
}

function Start({ parent, demo, error, onStart }: { parent: Parent; demo: boolean; error: string | null; onStart: ReturnType<typeof useCall>["start"] }) {
  const scenarios = useScenarios();
  const language = LANGUAGES[parent.language];
  return (
    <>
      <PageTitle title={`Check in with ${parent.calledAs}`}>Hold a real conversation through your microphone, or play a ready-made call.</PageTitle>
      {error && <div className="mb-5"><Notice>{error}</Notice></div>}
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.25fr]">
        <section className="rounded-3xl bg-forest p-7 text-white">
          <h2 className="text-3xl">Talk to the companion</h2>
          <p className="mt-2 text-white/90">Speak as {parent.calledAs} would, in {language.label} <Native lang={language.code}>({language.native})</Native>. The companion listens, replies aloud, and Prism checks every turn.</p>
          {demo && <p className="mt-3 text-white/80">In Demo Mode your browser does the listening and may send audio to its own speech service. Replies come from a small set of prepared lines.</p>}
          <Button large className="mt-6 !bg-saffron !text-ink hover:!bg-[#f0b452]" onClick={() => onStart(null)}><Phone className="size-5" aria-hidden />Start live call</Button>
        </section>
        <section>
          <h2 className="text-2xl">Play a ready-made call</h2>
          <p className="text-soft">{demo ? "Scripted lines, spoken by your browser." : "Bulbul speaks the parent's lines and Saaras has to understand them."}</p>
          <Loaded query={scenarios}>
            {(list) => (
              <>
                <ul className="mt-3 space-y-3">
                  {list.filter((s) => s.parentId === parent.id).map((s) => (
                    <li key={s.id}>
                      <button type="button" onClick={() => onStart(s)} className="group flex w-full items-center gap-4 rounded-2xl border border-line bg-paper p-4 text-left transition-colors hover:border-terracotta">
                        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-terracotta text-white group-hover:bg-terracotta-dark"><Play className="size-5 fill-current" aria-hidden /></span>
                        <span className="min-w-0"><span className="block font-display text-xl">{s.title}</span><span className="text-soft">{s.languageLabel}. {s.description}</span></span>
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-soft">Switch parent in the menu for {list.filter((s) => s.parentId !== parent.id).map((s) => s.languageLabel).filter((l, i, all) => all.indexOf(l) === i).join(" and ")} calls.</p>
              </>
            )}
          </Loaded>
        </section>
      </div>
    </>
  );
}

const phaseText = (phase: Phase, name: string): string => ({
  idle: "", connecting: "Connecting", agent: "The companion is speaking", ready: `Your turn, ${name}`, mic: "Opening the microphone", recording: "Listening",
  thinking: "Thinking", fetching: "Sarvam is preparing the next line", parent: `${name} is speaking`, ending: "Writing up the call", ended: "Call ended",
})[phase];

function Stage({ parent, demo, call }: { parent: Parent; demo: boolean; call: ReturnType<typeof useCall> }) {
  const { state } = call;
  const { phase, scenario } = state;
  const [text, setText] = useState("");
  const canListen = !demo || browserCanListen();
  const parentSide = phase === "mic" || phase === "recording" || phase === "parent" || phase === "ready";
  const finished = scenario !== null && state.nextLine >= scenario.lines && phase === "ready";
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || phase !== "ready") return;
    void call.sendText(text.trim());
    setText("");
  };
  return (
    <section className="rounded-3xl bg-forest px-5 pt-7 pb-6 text-white">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate text-white/80">{scenario ? scenario.title : `Live call in ${LANGUAGES[state.language].label}`}</p>
        <Button onClick={call.end} busy={phase === "ending"} disabled={phase === "connecting"} className="shrink-0 !bg-white !text-critical hover:!bg-critical-wash"><PhoneOff className="size-4" aria-hidden />End call</Button>
      </div>
      <div className="mt-5"><VoiceOrb active={["agent", "recording", "parent"].includes(phase)} color={parentSide ? "#e3a13a" : "#f0c9a8"} /></div>
      <p role="status" className="mt-3 text-center font-display text-2xl">{finished ? "That's the whole call. End it to see the write-up." : scenario && phase === "ready" ? (state.autoplay ? "Next line coming" : "Paused") : phaseText(phase, parent.calledAs)}</p>
      {phase === "recording" && <Seconds />}

      {scenario ? (
        !finished && (
          <div className="mt-5 flex justify-center gap-3">
            <Button kind="secondary" onClick={() => call.setAutoplay(!state.autoplay)}>
              {state.autoplay ? <><Pause className="size-4" aria-hidden />Pause after this line</> : <><Play className="size-4" aria-hidden />Keep playing</>}
            </Button>
            {!state.autoplay && <Button kind="secondary" disabled={phase !== "ready"} onClick={call.playNext}>Next line</Button>}
          </div>
        )
      ) : (
        <div className="mx-auto mt-5 max-w-lg">
          <div className="flex justify-center">
            {phase === "recording"
              ? <Button large onClick={call.stopTalking} className="!bg-white !text-ink"><Square className="size-4 fill-current" aria-hidden />I've finished speaking</Button>
              : <Button large onClick={call.talk} disabled={phase !== "ready" || !canListen} className="!bg-saffron !text-ink hover:!bg-[#f0b452]"><Mic className="size-5" aria-hidden />Speak</Button>}
          </div>
          {!canListen && <p className="mt-3 text-center">This browser can't listen in Demo Mode. Type instead.</p>}
          <form onSubmit={submit} className="mt-5 flex gap-2">
            <input className="field" aria-label="Type what you would say" placeholder="Or type here" lang={LANGUAGES[state.language].code} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
            <Button type="submit" kind="secondary" disabled={phase !== "ready" || !text.trim()} aria-label="Send"><Send className="size-5" aria-hidden /></Button>
          </form>
          {demo && <p className="mt-2 text-center text-sm text-white/75">Try “BP की गोली भूल गई” or “मुझे चक्कर आ रहा है”.</p>}
        </div>
      )}
      <div className="mt-4 space-y-2 empty:hidden">
        {state.error && <Notice>{state.error}</Notice>}
        {state.soundNote && <Notice tone="note">{state.soundNote}</Notice>}
        {state.warnings.map((w) => <Notice key={w} tone="note">{w}</Notice>)}
      </div>
    </section>
  );
}

/** How long the microphone has been open. Not read out: "Listening" already is. */
function Seconds() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return <p aria-hidden="true" className="text-center text-white/80 tabular-nums">{seconds} s</p>;
}

function Transcript({ call, parent }: { call: ReturnType<typeof useCall>; parent: Parent }) {
  const { lines, language, phase } = call.state;
  const code = LANGUAGES[language].code;
  const box = useRef<HTMLOListElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" }); }, [lines.length]);
  return (
    <Card>
      <h2 className="text-2xl">Transcript</h2>
      {!lines.length && <p className="mt-2 text-soft">The conversation appears here in {LANGUAGES[language].label} and English.</p>}
      <ol ref={box} aria-live="polite" tabIndex={0} aria-label="Conversation" className={cx("mt-3 space-y-4", phase !== "ended" && "max-h-[26rem] overflow-y-auto pr-2")}>
        {lines.map((l) => (
          <li key={l.key} className={cx("rise max-w-[88%] rounded-2xl px-4 py-3", l.role === "parent" ? "ml-auto rounded-br-sm bg-saffron-wash" : "rounded-bl-sm bg-forest-wash")}>
            <span className="text-sm text-soft">{l.role === "parent" ? parent.calledAs : "Companion"}</span>
            <Native lang={code} className="block text-lg">{l.text}</Native>
            {l.english && <span className="mt-1 block text-soft">{l.english}</span>}
          </li>
        ))}
      </ol>
    </Card>
  );
}

function CriticalAlert({ parent, title }: { parent: Parent; title: string }) {
  return (
    <section role="alert" className="rise rounded-2xl bg-critical p-5 text-white max-xl:order-first">
      <h2 className="text-2xl">{title}</h2>
      <p className="mt-1">This alert is already on {parent.childName}'s dashboard.</p>
      {parent.contacts.length > 0 && (
        <ul className="mt-3 space-y-1">
          {parent.contacts.map((c) => <li key={c.id}><a href={tel(c.phone)} className="font-semibold underline underline-offset-4">Ring {c.name}</a>{c.relation && <span className="text-white/85">, {c.relation.toLowerCase()}</span>}</li>)}
        </ul>
      )}
    </section>
  );
}

function Result({ result, parent, onAgain }: { result: CallEnd; parent: Parent; onAgain: () => void }) {
  const { call, memory } = result;
  // One "I called" can settle several alerts, so the saved copies are replaced by the server's as they change.
  const current = useAlerts(parent.id).data;
  const alerts = result.alerts.map((a) => current?.find((c) => c.id === a.id) ?? a);
  if (!call) {
    return <Card><h2 className="text-3xl">Nothing was saved</h2><p className="mt-2 text-soft">{parent.calledAs} didn't say anything on this call.</p><Button className="mt-5" onClick={onAgain}>Back to calls</Button></Card>;
  }
  const { medicines, meals, moodScore, moodLabel, memoryCues, summary } = call.extraction;
  const rows: [string, string][] = [
    ["Medicines", medicines.map((m) => `${m.name} ${m.status}`).join(", ") || "Not mentioned"],
    ["Meals", meals.map((m) => `${capital(m.meal)}: ${m.eaten ? m.detail || "eaten" : "skipped"}`).join(", ") || "Not mentioned"],
    ["Mood", moodScore === null ? "Not enough to tell" : [`${moodScore} of 5`, lowerFirst(moodLabel)].filter(Boolean).join(", ")],
    ["Memory", memoryCues.join(". ") || "Nothing noted"],
  ];
  return (
    <>
      <Card>
        <h2 className="text-3xl">Call summary</h2>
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
      {alerts.map((a) => <AlertCard key={a.id} alert={a} parent={parent} compact />)}
      {result.warnings.map((w) => <Notice key={w} tone="note">{w}</Notice>)}
    </>
  );
}
