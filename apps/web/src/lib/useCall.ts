import type { LanguageId } from "@haalchaal/sarvam/languages";
import type { Speech } from "@haalchaal/sarvam/types";
import type { CallEnd, Parent, TurnResult } from "@haalchaal/server/types";
import { LANGUAGES } from "@haalchaal/sarvam/languages";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, refreshAll, type ScenarioInfo } from "../api.ts";
import { ListenError, pause, play, record, type Recorder, SoundError, unlockAudio } from "./audio.ts";
import { type CallState, EMPTY, finished, judged, lineOf, mayListen, PENDING, settled, withLines } from "./call-state.ts";
import { readingTime, silentNote, type Speaker, wasSilent } from "./voice.ts";

const message = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Try again.");

/** The server waits for a running turn and answers a repeated request with the same record, so asking again is safe. */
async function endCall(id: string, retries: number): Promise<CallEnd> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await api.endCall(id);
    } catch (error) {
      if (!(error instanceof ApiError) || !error.retryable || attempt >= retries) throw error;
      await new Promise((done) => setTimeout(done, 1000));
    }
  }
}
/** Pauses that make a Demo Mode call feel like one. With real models the waiting is real, and nothing is added to it. */
const DEMO_MS = { step: 280, nextLine: 900 };
/** How fast the pipeline lights up while a reply is already being spoken. */
const STEP_MS = 90;
/** Room to breathe before the microphone opens by itself, and longer after it heard nothing. */
const LISTEN_MS = { first: 350, again: 2500 };

/** What the parent says in a ready-made call. In Demo Mode it is spoken before the server is told, as it would be in life. */
async function scriptOf(id: string): Promise<{ text: string; english: string }[]> {
  const { SCENARIOS } = await import("@haalchaal/sarvam/scenarios");
  return SCENARIOS.find((s) => s.id === id)?.lines.map((l) => l.parent) ?? [];
}

/** For a call the family has walked away from: nobody is there to press End again. */
const endQuietly = (id: string) => void endCall(id, 5).catch(() => {}).then(refreshAll);

export function useCall(parent: Parent, demo: boolean) {
  const [state, setState] = useState<CallState>(EMPTY);
  const latest = useRef(state);
  latest.current = state;
  const patch = useCallback((p: Partial<CallState>) => setState((s) => ({ ...s, ...p })), []);

  const callId = useRef<string | null>(null);
  const sound = useRef(new AbortController());
  const recorder = useRef<Recorder | null>(null);
  const recordingSince = useRef(0);
  const script = useRef<{ text: string; english: string }[]>([]);
  /** Cuts the line being spoken short, and nothing else. */
  const line = useRef(new AbortController());
  /** The sound signal the microphone was opened under, from the click until its turn is over. */
  const mic = useRef<AbortSignal | null>(null);

  const hush = useCallback(() => {
    sound.current.abort();
    sound.current = new AbortController();
    recorder.current?.cancel();
    recorder.current = null;
  }, []);

  // Leaving mid-call still writes up what was said, whether by a link or by closing the tab.
  useEffect(() => {
    const leave = () => { if (callId.current) navigator.sendBeacon(`/api/calls/${callId.current}/end`); };
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      hush();
      if (callId.current) endQuietly(callId.current);
      callId.current = null;
    };
  }, [hush]);

  const say = async (speech: Speech | null, text: string, language: LanguageId, call: AbortSignal, who: Speaker = "companion") => {
    line.current = new AbortController();
    const signal = AbortSignal.any([call, line.current.signal]);
    // A playback problem must not end the call: the words are on screen either way.
    let note: string | null, silent = true;
    try {
      const outcome = await play(speech, text, LANGUAGES[language].code, signal, who);
      note = silentNote(outcome, language, "call", demo);
      silent = wasSilent(outcome);
    } catch (error) {
      note = error instanceof SoundError ? error.message : "This line could not be played. The words are on screen.";
    }
    if (signal.aborted) return;
    if (note !== latest.current.soundNote) patch({ soundNote: note });
    if (silent) await pause(readingTime(text), signal);
  };

  const start = async (scenario: ScenarioInfo | null) => {
    unlockAudio();
    const { signal } = sound.current;
    const language = scenario?.language ?? parent.language;
    setState({ ...EMPTY, phase: "connecting", scenario, language });
    try {
      script.current = scenario && demo ? await scriptOf(scenario.id) : [];
      const call = await api.startCall(parent.id, scenario?.id ?? null);
      if (signal.aborted) return endQuietly(call.callId); // the page was left while connecting
      callId.current = call.callId;
      patch({ phase: "agent", lines: [lineOf(call.opening)], telemetry: call.telemetry, warnings: call.warnings });
      await say(call.audio, call.opening.text, language, signal);
      if (!signal.aborted) patch({ phase: "ready" });
    } catch (error) {
      if (!signal.aborted) patch({ phase: "idle", error: message(error) });
    }
  };

  /** Plays a finished turn in the order it happened: heard, judged, saved, answered, checked, spoken. */
  const present = async (turn: TurnResult, language: LanguageId, scripted: boolean, signal: AbortSignal) => {
    setState((s) => withLines({ ...s, lines: s.lines.filter((l) => l.key !== PENDING) }, lineOf(turn.parent)));
    if (scripted && turn.parentAudio) {
      patch({ phase: "parent" });
      await say(turn.parentAudio, turn.parent.text, language, signal, "parent");
      if (signal.aborted) return;
      patch({ phase: "thinking" });
    }
    const light = async (ms: number) => {
      for (let step = 1; step <= 6; step++) {
        if (signal.aborted) return;
        // The panel moves when Prism's step lights, so the eye can follow one thing at a time.
        setState((s) => (step === 2 ? { ...judged(s, turn), step } : step > s.step ? { ...s, step } : s));
        if (step < 6) await pause(ms, signal);
      }
    };
    setState((s) => ({ ...s, telemetry: turn.telemetry }));
    if (scripted && demo) await light(DEMO_MS.step);
    else { setState((s) => judged(s, turn)); void light(STEP_MS); }
    if (signal.aborted) return;
    setState((s) => ({ ...withLines(s, lineOf(turn.reply)), phase: "agent", ...(scripted && demo ? { step: 6 } : {}) }));
    await say(turn.audio, turn.reply.text, language, signal);
    if (!signal.aborted) patch({ phase: "ready", step: 6 });
  };

  const send = async (input: Parameters<typeof api.turn>[1], scripted: boolean) => {
    const id = callId.current;
    if (!id) return;
    const { signal } = sound.current;
    const opening = latest.current.lines[0]?.key;
    /** Nothing from this turn may land in a later call. */
    const update = (change: (s: CallState) => CallState) => setState((s) => (s.lines[0]?.key === opening ? change(s) : s));
    const known = scripted ? script.current[latest.current.nextLine] : undefined;
    try {
      if (known) {
        setState((s) => ({ ...withLines(s, { key: PENDING, role: "parent", ...known }), phase: "parent", step: 0, error: null }));
        await say(null, known.text, latest.current.language, signal, "parent");
        if (signal.aborted) return;
      }
      patch({ phase: scripted && !known ? "fetching" : "thinking", step: 0, error: null });
      const turn = await api.turn(id, input);
      // The turn is saved even if End was pressed while waiting, so a ready-made line must not be sent again.
      if (scripted) update((s) => ({ ...s, nextLine: s.nextLine + 1 }));
      if (!signal.aborted) await present(turn, latest.current.language, scripted, signal);
      if (signal.aborted) update((s) => settled(s, turn));
    } catch (error) {
      if (!signal.aborted) setState((s) => ({ ...s, lines: s.lines.filter((l) => l.key !== PENDING), phase: "ready", error: message(error), autoplay: false, misses: s.misses + 1 }));
    }
  };

  const playNext = () => send({ scenarioLine: latest.current.nextLine }, true);
  /** Typing wins over an open microphone. */
  const sendText = (text: string) => {
    if (latest.current.phase === "mic" || latest.current.phase === "recording") hush();
    return send({ text }, false);
  };
  /** On to the next thing: cuts the line being spoken short, or starts the next one if the call is waiting. */
  const next = () => {
    const { phase, scenario, nextLine } = latest.current;
    if (phase === "agent" || phase === "parent") line.current.abort();
    else if (phase === "ready" && scenario && nextLine < scenario.lines) void playNext();
  };

  const talk = async () => {
    const { signal } = sound.current;
    if (mic.current === signal || latest.current.phase !== "ready") return;
    mic.current = signal;
    patch({ phase: "mic", error: null });
    try {
      const session = await record(LANGUAGES[latest.current.language].code, demo, () => { if (!signal.aborted) patch({ phase: "thinking" }); });
      if (signal.aborted) {
        session.done.catch(() => {});
        return session.cancel();
      }
      recorder.current = session;
      recordingSince.current = performance.now();
      patch({ phase: "recording" });
      const { audio, hint } = await session.done;
      recorder.current = null;
      const form = new FormData();
      form.set("audio", audio, "turn");
      if (hint) form.set("hint", hint);
      await send(form, false);
    } catch (error) {
      if (signal.aborted) return;
      recorder.current = null;
      const blocked = error instanceof ListenError && error.why === "blocked";
      setState((s) => ({ ...s, phase: "ready", error: message(error), misses: s.misses + 1, handsFree: s.handsFree && !blocked }));
    } finally {
      if (mic.current === signal) mic.current = null;
    }
  };
  /** Speak and Stop are one button, so the second click of a double click must not stop the recording. */
  const stopTalking = () => { if (performance.now() - recordingSince.current > 600) recorder.current?.stop(); };

  /** Stops the microphone from opening by itself, and closes it if it is open. What was half said is dropped. */
  const pauseListening = () => {
    if (latest.current.phase === "mic" || latest.current.phase === "recording") { hush(); patch({ phase: "ready" }); }
    patch({ handsFree: false });
  };
  const resumeListening = () => patch({ handsFree: true, misses: 0, error: null });
  const listens = mayListen(state), { misses } = state;
  useEffect(() => {
    if (!listens) return;
    const timer = setTimeout(() => void talk(), misses ? LISTEN_MS.again : LISTEN_MS.first);
    return () => clearTimeout(timer);
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [listens, misses]);

  const end = async () => {
    const id = callId.current;
    if (!id) return;
    hush();
    patch({ phase: "ending", error: null });
    try {
      const result = await endCall(id, 0);
      if (callId.current !== id) return;
      callId.current = null;
      setState((s) => finished(s, result));
      await refreshAll();
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        // The call is gone, after a reset in another tab for example. There is nothing left to end.
        callId.current = null;
        setState({ ...EMPTY, error: error.message });
        return refreshAll();
      }
      patch({ phase: "ready", error: message(error), autoplay: false });
    }
  };

  // Scenarios run by themselves until paused or finished.
  const { phase, scenario, autoplay, nextLine } = state;
  useEffect(() => {
    if (phase !== "ready" || !scenario || !autoplay || nextLine >= scenario.lines) return;
    const timer = setTimeout(() => void playNext(), demo ? DEMO_MS.nextLine : 0);
    return () => clearTimeout(timer);
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, scenario, autoplay, nextLine, demo]);

  return { state, start, next, playNext, sendText, talk, stopTalking, pauseListening, resumeListening, end, setAutoplay: (autoplay: boolean) => patch({ autoplay }), clear: () => setState(EMPTY) };
}
export type Call = ReturnType<typeof useCall>;
