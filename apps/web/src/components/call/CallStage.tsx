import { EXAMPLES } from "@haalchaal/sarvam/parent-ui";
import { LANGUAGES } from "@haalchaal/sarvam/languages";
import type { Parent, StoredAlert } from "@haalchaal/server/types";
import { type LucideIcon, Mic, MicOff, Pause, Phone, PhoneOff, Play, Send, SkipForward, Square } from "lucide-react";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { browserCanListen } from "../../lib/audio.ts";
import type { CallState, Line, Phase } from "../../lib/call-state.ts";
import { cx, tel, time } from "../../lib/format.ts";
import type { Call } from "../../lib/useCall.ts";
import { useCallKeys } from "../../lib/useCallKeys.ts";
import { Button, Card, Native, Notice } from "../ui.tsx";
import { VoiceOrb } from "../VoiceOrb.tsx";

const phaseText = (phase: Phase, name: string): string => ({
  idle: "", connecting: "Connecting", agent: "Companion speaking", ready: `Your turn, ${name}`, mic: "Opening the microphone", recording: "Listening",
  thinking: "Thinking", fetching: "Sarvam is preparing the next line", parent: `${name} speaking`, ending: "Writing up the call", ended: "Call ended",
})[phase];

const Key = ({ children }: { children: string }) => <kbd className="ml-1 hidden rounded border border-current/40 px-1.5 font-sans text-xs font-normal opacity-80 min-[1700px]:inline" aria-hidden="true">{children}</kbd>;

const Round = ({ label, icon: Icon, hint, onClick }: { label: string; icon: LucideIcon; hint: string; onClick: () => void }) => (
  <button type="button" aria-label={label} title={`${label} (${hint})`} onClick={onClick} className="flex h-11 min-w-11 items-center justify-center rounded-full border border-white/60 px-3 hover:bg-white/10"><Icon className="size-4.5" aria-hidden /><Key>{hint}</Key></button>
);

/** Large enough to read across a room, and smaller only when a story would not fit. */
const nativeSize = (text: string) => (text.length > 220 ? "text-lg xl:text-xl" : text.length > 110 ? "text-xl xl:text-2xl short:text-[1.4rem]" : "text-2xl xl:text-[2rem] short:text-[1.65rem]");

function Subtitle({ line, parent, code, named }: { /** True when the status above already says who is speaking. */ named: boolean; line: Line | undefined; parent: Parent; code: string }) {
  if (!line) return <p className="min-h-16 text-white/85">The conversation appears here, with the English beneath it.</p>;
  return (
    <div key={line.key} className="rise">
      <p className={cx("text-sm font-semibold text-saffron", named && "sr-only")}>{line.role === "parent" ? parent.calledAs : "Companion"}</p>
      <p className="[text-wrap:pretty]"><Native lang={code} className={cx("font-display !leading-[1.45]", nativeSize(line.text))}>{line.text}</Native></p>
      {line.english && <p className={cx("mt-1.5 leading-snug [text-wrap:pretty]", line.english.length > 260 ? "text-base" : "text-lg xl:text-xl short:text-lg")}>{line.english}</p>}
    </div>
  );
}

export function CallStage({ parent, demo, call, className }: { parent: Parent; demo: boolean; call: Call; className?: string }) {
  const { state } = call;
  const { phase, scenario } = state;
  const code = LANGUAGES[state.language].code;
  const heading = useRef<HTMLParagraphElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const finished = scenario !== null && state.nextLine >= scenario.lines && phase === "ready";
  const status = finished ? "That's the whole call. End it to see the write-up."
    : scenario && phase === "ready" ? (state.autoplay ? "Next line coming" : "Paused")
      : phase === "ready" && state.misses ? "Didn't catch that" : phaseText(phase, parent.calledAs);
  const parentSide = ["mic", "recording", "parent", "ready"].includes(phase);
  const listening = phase === "mic" || phase === "recording";
  const pauseOrPlay = () => (scenario ? call.setAutoplay(!state.autoplay) : state.handsFree ? call.pauseListening() : call.resumeListening());
  const canEnd = phase !== "ending" && phase !== "connecting";
  useCallKeys({ n: call.next, p: pauseOrPlay, e: () => { if (canEnd) void call.end(); } });

  return (
    <section aria-label="The call" className={cx("on-dark relative flex flex-col rounded-3xl bg-forest p-4 text-white sm:px-6 sm:py-5 short:py-4", className)}>
      <div className="flex shrink-0 items-center gap-3 sm:gap-4">
        <VoiceOrb active={["agent", "recording", "parent"].includes(phase)} color={parentSide ? "#e3a13a" : "#f0c9a8"} className={cx("w-14 shrink-0 sm:w-19", scenario && "max-sm:hidden")} />
        <div className="min-w-0 flex-1">
          <p ref={heading} tabIndex={-1} className="font-display text-lg leading-tight outline-none sm:text-xl">{status}{phase === "recording" && <Seconds />}</p>
        </div>
        {scenario && canEnd && !finished && (
          <div className="flex shrink-0 gap-2">
            <Round label={state.autoplay ? "Pause after this line" : "Keep playing"} icon={state.autoplay ? Pause : Play} hint="P" onClick={pauseOrPlay} />
            <Round label="Next line" icon={SkipForward} hint="N" onClick={call.next} />
          </div>
        )}
        <Button onClick={call.end} busy={phase === "ending"} disabled={phase === "connecting"} aria-label="End call" className="shrink-0 !bg-white !text-critical hover:!bg-critical-wash max-sm:!size-11 max-sm:!p-0"><PhoneOff className="size-4" aria-hidden /><span className="max-sm:hidden">End call</span><Key>E</Key></Button>
      </div>

      <div className="mt-3 min-h-0 flex-1 overflow-y-auto sm:pl-1" tabIndex={0} role="group" aria-label="What is being said now"><Subtitle line={state.lines.at(-1)} parent={parent} code={code} named={phase === "agent" || phase === "parent"} /></div>

      {!scenario && canEnd && <Turn call={call} demo={demo} code={code} listening={listening} onPause={pauseOrPlay} />}

      <div className="mt-3 shrink-0 space-y-2 empty:hidden">
        {state.error && <Notice>{state.error}</Notice>}
        {state.soundNote && <p role="status" className="text-sm text-white/90">{state.soundNote}</p>}
        {state.warnings.map((w) => <p key={w} role="status" className="text-sm text-white/90">{w}</p>)}
      </div>
    </section>
  );
}

/** The parent's turn in a real conversation: the microphone opens by itself, and typing or a tap also works. */
function Turn({ call, demo, code, listening, onPause }: { call: Call; demo: boolean; code: string; listening: boolean; onPause: () => void }) {
  const { state } = call;
  const [text, setText] = useState("");
  const canListen = !demo || browserCanListen();
  const open = state.phase === "ready" || listening;
  const send = (words: string) => { if (open && words.trim()) { setText(""); void call.sendText(words.trim()); } };
  const submit = (e: FormEvent) => { e.preventDefault(); send(text); };
  return (
    <div className="mt-3 shrink-0">
      <div className="flex flex-wrap items-center gap-2.5">
        {state.phase === "recording"
          ? <Button onClick={call.stopTalking} className="!bg-white !text-ink"><Square className="size-4 fill-current" aria-hidden />I've finished speaking</Button>
          : <Button kind="saffron" onClick={call.talk} aria-disabled={state.phase !== "ready" || !canListen} className="aria-disabled:opacity-55"><Mic className="size-5" aria-hidden />Speak</Button>}
        {canListen && (
          <Button kind="onDark" onClick={onPause}>{state.handsFree ? <><MicOff className="size-4" aria-hidden />Pause listening</> : <><Mic className="size-4" aria-hidden />Listen by itself</>}<Key>P</Key></Button>
        )}
        <form onSubmit={submit} className="flex min-w-56 flex-1 gap-2">
          <input className="field" aria-label="Type what you would say" placeholder="Or type here" lang={code} maxLength={2000} enterKeyHint="send" autoCapitalize="sentences" value={text}
            onChange={(e) => { setText(e.target.value); if (state.handsFree && e.target.value) call.pauseListening(); }} />
          <Button type="submit" kind="onDark" aria-disabled={!open || !text.trim()} aria-label="Send" className="!px-4 aria-disabled:opacity-55"><Send className="size-5" aria-hidden /></Button>
        </form>
      </div>
      {!canListen && <p className="mt-2 text-sm">This browser can't listen in Demo Mode. Type, or tap a line below.</p>}
      <ul className="mt-2.5 flex flex-wrap gap-2" aria-label="Lines to try">
        {EXAMPLES[state.language].map((e) => (
          <li key={e.text}>
            <button type="button" onClick={() => send(e.text)} aria-disabled={!open} className="min-h-11 rounded-xl border border-white/35 px-3 py-1 text-left leading-tight hover:border-saffron hover:bg-white/10 aria-disabled:opacity-55">
              <Native lang={code} className="block !leading-snug">{e.text}</Native><span className="block text-xs text-white/85">{e.english}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** How long the microphone has been open. Not read out: "Listening" already is. */
function Seconds() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return <span aria-hidden="true" className="ml-2 text-white/80 tabular-nums">{seconds} s</span>;
}

export function Transcript({ lines, code, parent, className, empty }: { lines: Line[]; code: string; parent: Parent; className?: string; empty: ReactNode }) {
  const box = useRef<HTMLOListElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" }); }, [lines.length]);
  // An alert arriving above takes some of this box's height, which would hide the newest line.
  useEffect(() => {
    const list = box.current;
    if (!list) return;
    let height = list.clientHeight;
    const watcher = new ResizeObserver(() => {
      if (list.clientHeight < height) list.scrollTop += height - list.clientHeight;
      height = list.clientHeight;
    });
    watcher.observe(list);
    return () => watcher.disconnect();
  }, []);
  return (
    <Card className={cx("relative flex min-h-0 flex-col !p-4 sm:!px-5", className)}>
      <h2 className="text-xl short:sr-only">Transcript</h2>
      {!lines.length && <p className="mt-1 text-soft">{empty}</p>}
      <ol ref={box} tabIndex={0} aria-label="Conversation" className="relative mt-2 short:mt-0 min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1">
        {lines.map((l) => (
          <li key={l.key} className={cx("rise w-fit max-w-[92%] rounded-2xl px-3.5 py-2", l.role === "parent" ? "ml-auto rounded-br-sm bg-saffron-wash" : "rounded-bl-sm bg-forest-wash")}>
            <span className="sr-only">{l.role === "parent" ? parent.calledAs : "Companion"}: </span>
            <Native lang={code} className="block !leading-normal">{l.text}</Native>
            {l.english && <span className="block leading-snug text-soft">{l.english}</span>}
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** Reads out each line once, in English, and the two moments that matter. Everything else on the page stays quiet. */
export function Announcer({ state, parent, verdict }: { state: CallState; parent: Parent; verdict: string }) {
  const last = state.lines.at(-1);
  return (
    <>
      <p role="log" aria-live="polite" className="sr-only">{last && `${last.role === "parent" ? parent.calledAs : "Companion"}: ${last.english ?? last.text}`}</p>
      <p aria-live="polite" className="sr-only">{verdict && `Prism: ${verdict}`}</p>
    </>
  );
}

/** What has been put on the child's dashboard so far. Urgent ones carry the people to ring. */
export function SavedAlerts({ alerts, parent }: { alerts: StoredAlert[]; parent: Parent }) {
  const [worst] = alerts;
  if (!worst) return null;
  const urgent = worst.severity === "critical";
  return (
    <section role="alert" className={cx("shrink-0 rounded-2xl px-4 py-3 sm:px-5", urgent ? "alarm on-dark bg-critical text-white" : "rise border border-saffron bg-saffron-wash")}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <h2 className="text-xl">{worst.title}</h2>
          <p className="text-sm">On {parent.childName}'s dashboard since {time(worst.createdAt)}</p>
        </div>
        {urgent && (
          <ul className="flex gap-2 max-sm:w-full max-sm:flex-col">
            {[...parent.contacts, { id: "108", name: "108", phone: "108" }].map((c) => (
              <li key={c.id}><a href={tel(c.phone)} aria-label={c.id === "108" ? "Ring 108 for an ambulance" : `Ring ${c.name}`} className="flex min-h-11 items-center gap-2 rounded-xl bg-white px-3 text-sm font-semibold text-critical max-sm:min-h-14 max-sm:text-lg"><Phone className="size-4 shrink-0" aria-hidden />{c.name}</a></li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
