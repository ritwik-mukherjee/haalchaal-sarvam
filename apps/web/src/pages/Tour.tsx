import { LANGUAGES } from "@haalchaal/sarvam/languages";
import type { Parent, Status } from "@haalchaal/server/types";
import { Pause, Play, SkipForward } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { api, refreshAll, useParents, useScenarios, useStatus } from "../api.ts";
import { Kolam } from "../components/Kolam.tsx";
import { type PhoneMode, PhoneScreen } from "../components/PhoneScreen.tsx";
import { Pipeline } from "../components/TelemetryBar.tsx";
import { Button, buttonClass, Loaded, Native, Notice } from "../components/ui.tsx";
import { chime, unlockAudio } from "../lib/audio.ts";
import { cx } from "../lib/format.ts";
import { FEATURED } from "../lib/teasers.ts";
import { useCall } from "../lib/useCall.ts";
import { useCallKeys } from "../lib/useCallKeys.ts";
import { phoneMode } from "./ParentPhone.tsx";

type Scene = "gate" | "call" | "ringing" | "family" | "story" | "talk" | "end";
/** How long each scene after the call stays up. */
const HOLD_MS: Partial<Record<Scene, number>> = { ringing: 5000, family: 7000, story: 15_000, talk: 9000 };
const AFTER: Partial<Record<Scene, Scene>> = { ringing: "family", family: "story", story: "talk", talk: "end" };
const CHAPTERS: [string, Scene[]][] = [["The call", ["call"]], ["He rings her", ["ringing", "family"]], ["1972", ["story"]], ["Something to talk about", ["talk"]]];
const DURING_THE_CALL = [
  "HaalChaal calls her every afternoon, in her own Hinglish.",
  "Before anything answers her, Sarvam Prism judges what she just said.",
  "She forgot her BP tablet. The companion tells her not to take two together.",
  "The alert was saved before the reply was written. She is still on the phone.",
  "She is sitting down, and her neighbour is on the way.",
];
const CAPTION: Record<Exclude<Scene, "gate" | "call">, string> = {
  ringing: "So I rang her. That is the only thing this app ever asks me to do.",
  family: "It clears the alert, and counts a real call between us.",
  story: "Most days there is no alarm. On another call she told it about 1972, the evening it finally rained.",
  talk: "So when I ring, I already know how she is. And we can just talk.",
  end: "",
};

/** A scene in the frame can be scrolled to and pressed from here, because it is the same site. */
const inFrame = (frame: HTMLIFrameElement | null, selector: string, text: RegExp) =>
  [...frame?.contentDocument?.querySelectorAll<HTMLElement>(selector) ?? []].find((e) => text.test(e.textContent ?? ""));

export function Tour() {
  const parents = useParents(), status = useStatus();
  const parent = parents.data?.find((p) => p.id === "sunita") ?? parents.data?.[0];
  return (
    <div className="grid h-dvh bg-sand p-4 [&>p]:place-self-center">
      <Loaded query={status}>{(s) => (parent ? <Show key={parent.id} parent={parent} status={s} /> : <p role="status">Loading</p>)}</Loaded>
    </div>
  );
}

function Show({ parent, status }: { parent: Parent; status: Status }) {
  const demo = status.mode === "demo";
  const scenarios = useScenarios();
  const call = useCall(parent, demo);
  const { state } = call;
  const [scene, setScene] = useState<Scene>("gate");
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);

  const begin = async () => {
    unlockAudio(); // sound needs this click
    setBusy(true); setError(null);
    try {
      const scenario = scenarios.data?.find((s) => s.id === FEATURED);
      if (!scenario) throw new Error("The ready-made calls have not loaded yet. Try again.");
      await api.reset();
      await refreshAll();
      setPaused(false); setScene("call");
      await call.start(scenario);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The tour could not start. Try again.");
    } finally { setBusy(false); }
  };

  const done = scene === "call" && state.scenario !== null && state.phase === "ready" && state.nextLine >= state.scenario.lines;
  useEffect(() => { if (done && !paused) void call.end(); }, [done, paused]); // oxlint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (scene === "call" && state.phase === "ended") setScene("ringing"); }, [scene, state.phase]);
  useEffect(() => { if (state.fresh.length) chime(); }, [state.fresh]);

  /** What really happens on the server and on his screen as each scene begins. */
  useEffect(() => {
    const act = async () => {
      if (scene === "family") {
        const button = inFrame(frame.current, "button", /^I called/);
        if (button) return button.click();
        const open = (await api.alerts(parent.id)).find((a) => !a.resolution);
        if (open) await api.resolveAlert(open.id, "called");
        frame.current?.contentWindow?.dispatchEvent(new Event("haalchaal:refresh"));
      }
      if (scene === "story") {
        const { callId } = await api.startCall(parent.id, "monsoon-1972");
        for (const scenarioLine of [0, 1]) await api.turn(callId, { scenarioLine });
        await api.endCall(callId);
        frame.current?.contentWindow?.dispatchEvent(new Event("haalchaal:refresh"));
      }
      if (scene === "talk") setTimeout(() => inFrame(frame.current, "h2, h3", /talk about|before you call/i)?.scrollIntoView({ behavior: "smooth", block: "center" }), 1500);
    };
    act().catch((e: unknown) => setError(e instanceof Error ? e.message : "This part of the tour could not be shown."));
  }, [scene, parent.id]);
  useEffect(() => {
    const next = AFTER[scene];
    if (!next || paused) return;
    const timer = setTimeout(() => setScene(next), HOLD_MS[scene]);
    return () => clearTimeout(timer);
  }, [scene, paused]);

  const toggle = () => { if (scene === "call") call.setAutoplay(paused); setPaused(!paused); };
  const skip = () => { if (scene === "call") call.next(); else setScene((s) => AFTER[s] ?? s); };
  useCallKeys({ p: toggle, n: skip });
  const keys = useRef({ toggle, skip });
  keys.current = { toggle, skip };
  const playing = scene !== "gate" && scene !== "end";
  useEffect(() => {
    if (!playing) return;
    const press = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest("button, a, input")) return;
      if (e.key === " ") { e.preventDefault(); keys.current.toggle(); }
      if (e.key === "ArrowRight") { e.preventDefault(); keys.current.skip(); }
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, [playing]);

  if (scene === "gate" || scene === "end") {
    return (
      <Cover>
        {scene === "gate" ? (
          <>
            <h1 className="text-4xl sm:text-5xl">Every Sunday I ask my mother how she is.</h1>
            <Native lang="hi-IN" className="mt-6 block font-display text-4xl text-saffron">“सब ठीक है, बेटा।”</Native>
            <p className="mt-2 text-xl">“Everything is fine, dear.” She lives alone in Pune. I live in London.</p>
            {error && <div className="mt-6 text-left"><Notice>{error}</Notice></div>}
            <Button kind="saffron" large className="mt-9" busy={busy} disabled={!scenarios.data} onClick={begin}><Play className="size-5 fill-current" aria-hidden />Restore the sample family and start</Button>
            <p className="mt-4">This deletes anything you have added or changed. About two minutes, with sound.</p>
            <Link to="/call" className="mt-3 inline-flex min-h-11 items-center underline underline-offset-4">Keep my data and go back</Link>
          </>
        ) : (
          <>
            <h1 className="text-5xl">Call her. You already know how she is.</h1>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Link to="/" className={buttonClass("saffron", true)}>Open the dashboard</Link>
              <Link to="/call" className={buttonClass("onDark", true)}>Try a call yourself</Link>
              <Button kind="onDark" large onClick={() => { call.clear(); setScene("gate"); }}>Watch again</Button>
            </div>
          </>
        )}
      </Cover>
    );
  }

  const mode: PhoneMode = scene === "call" ? phoneMode(state) : scene === "ringing" ? "ringing" : scene === "family" ? "family" : "ended";
  const line = state.lines.at(-1);
  const failed = error ?? state.error;
  return (
    <main className="mx-auto flex min-h-0 w-full max-w-[1840px] flex-col gap-3">
      <h1 className="sr-only">The two-minute tour</h1>
      <div className="flex items-baseline justify-between gap-4 px-1">
        <p className="font-display text-xl">{parent.calledAs}, {parent.city}</p>
        <span className="rounded-full border border-line bg-paper px-3 py-0.5 text-sm">{demo ? "Demo data, simulated models" : "Live on Sarvam"}</span>
        <p className="font-display text-xl">{parent.childName}, {parent.childCity}</p>
      </div>
      <div className="flex min-h-0 flex-1 gap-5">
        <div className="aspect-[9/18] h-full max-w-[32vw] shrink-0 overflow-hidden rounded-[2.4rem] border-[9px] border-ink bg-forest shadow-xl [&_main]:pointer-events-none" inert>
          <PhoneScreen parent={parent} language={state.language} mode={mode} line={state.lines.findLast((l) => l.role === "agent")?.text ?? null} alerts={scene === "call" ? state.alerts : []}
            on={{ start: () => {}, speak: () => {}, said: () => {}, end: () => {} }} />
        </div>
        <iframe ref={frame} title={`${parent.childName}'s dashboard`} src={`${scene === "story" ? "/memories" : "/"}?parent=${parent.id}&embed=1`} className="min-w-0 flex-1 rounded-2xl border-[9px] border-ink bg-sand shadow-xl" />
      </div>
      {scene === "call" && <Pipeline state={state} className="shrink-0" />}
      <div className="on-dark flex min-h-36 shrink-0 items-center gap-6 rounded-3xl bg-forest px-7 py-4 text-white">
        <div className="min-w-0 flex-1">
          <p aria-live="polite" className="font-display text-2xl leading-snug xl:text-3xl">{scene === "call" ? DURING_THE_CALL[Math.min(state.history.length, DURING_THE_CALL.length - 1)] : CAPTION[scene]}</p>
          {scene === "call" && line && <p className="mt-2 line-clamp-2 text-lg"><span className="font-semibold text-saffron">{line.role === "parent" ? parent.calledAs : "Companion"}: </span><span lang={line.english ? "en" : LANGUAGES[state.language].code}>{line.english ?? line.text}</span></p>}
          {scene === "call" && state.soundNote && <p className="mt-1 text-sm">{state.soundNote}</p>}
          {failed && <p role="alert" className="mt-2 font-semibold text-saffron">{failed} <Link to="/call" className="underline">Leave the tour</Link></p>}
          <ol className="mt-3 flex gap-2 text-sm" aria-label="Chapters">
            {CHAPTERS.map(([name, scenes]) => <li key={name} aria-current={scenes.includes(scene) ? "step" : undefined} className={cx("flex-1 border-t-2 pt-1", scenes.includes(scene) ? "border-saffron font-semibold" : "border-white/35")}>{name}</li>)}
          </ol>
        </div>
        <Button kind="onDark" onClick={toggle}>{paused ? <><Play className="size-4" aria-hidden />Resume</> : <><Pause className="size-4" aria-hidden />Pause</>}</Button>
        <Button kind="onDark" onClick={skip}><SkipForward className="size-4" aria-hidden />Next</Button>
      </div>
    </main>
  );
}

const Cover = ({ children }: { children: ReactNode }) => (
  <main className="on-dark relative grid place-items-center overflow-hidden rounded-3xl bg-forest p-8 text-center text-white">
    <Kolam columns={8} rows={9} className="pointer-events-none absolute inset-0 m-auto h-[130%] w-auto text-saffron opacity-12" weight={0.08} />
    <div className="relative max-w-3xl">{children}</div>
  </main>
);
