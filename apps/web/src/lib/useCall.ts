import type { LanguageId } from "@haalchaal/sarvam/languages";
import type { Speech } from "@haalchaal/sarvam/types";
import type { CallEnd, Parent, TurnResult } from "@haalchaal/server/types";
import { LANGUAGES } from "@haalchaal/sarvam/languages";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, refreshAll, type ScenarioInfo } from "../api.ts";
import { pause, play, record, type Recorder, SoundError, unlockAudio } from "./audio.ts";
import { type CallState, EMPTY, finished, judged, lineOf, settled, withLines } from "./call-state.ts";
import { readingTime, silentNote } from "./voice.ts";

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

  const say = async (speech: Speech | null, text: string, language: LanguageId, signal: AbortSignal, pitch = 1) => {
    // A playback problem must not end the call: the words are on screen either way.
    let note: string | null;
    try {
      note = silentNote(await play(speech, text, LANGUAGES[language].code, signal, pitch), language, "call", demo);
    } catch (error) {
      note = error instanceof SoundError ? error.message : "This line could not be played. The words are on screen.";
    }
    if (signal.aborted) return;
    if (note !== latest.current.soundNote) patch({ soundNote: note });
    if (note) await pause(readingTime(text), signal);
  };

  const start = async (scenario: ScenarioInfo | null) => {
    unlockAudio();
    const { signal } = sound.current;
    const language = scenario?.language ?? parent.language;
    setState({ ...EMPTY, phase: "connecting", scenario, language });
    try {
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

  /** Plays a finished turn in the order it happened: heard, judged, answered. */
  const present = async (turn: TurnResult, language: LanguageId, scripted: boolean, signal: AbortSignal) => {
    setState((s) => ({ ...withLines(s, lineOf(turn.parent)), ...(scripted ? { phase: "parent" as const } : {}) }));
    if (scripted) await say(turn.parentAudio, turn.parent.text, language, signal, 0.8);
    if (signal.aborted) return;
    setState((s) => judged(s, turn));
    if (scripted) { patch({ phase: "thinking" }); await pause(650, signal); }
    if (signal.aborted) return;
    setState((s) => ({ ...withLines(s, lineOf(turn.reply)), phase: "agent" }));
    await say(turn.audio, turn.reply.text, language, signal);
    if (!signal.aborted) patch({ phase: "ready" });
  };

  const send = async (input: Parameters<typeof api.turn>[1], scripted: boolean) => {
    const id = callId.current;
    if (!id) return;
    const { signal } = sound.current;
    const opening = latest.current.lines[0]?.key;
    /** Nothing from this turn may land in a later call. */
    const update = (change: (s: CallState) => CallState) => setState((s) => (s.lines[0]?.key === opening ? change(s) : s));
    patch({ phase: scripted ? "fetching" : "thinking", error: null });
    try {
      const turn = await api.turn(id, input);
      // The turn is saved even if End was pressed while waiting, so a ready-made line must not be sent again.
      if (scripted) update((s) => ({ ...s, nextLine: s.nextLine + 1 }));
      if (!signal.aborted) await present(turn, latest.current.language, scripted, signal);
      if (signal.aborted) update((s) => settled(s, turn));
    } catch (error) {
      if (!signal.aborted) patch({ phase: "ready", error: message(error), autoplay: false });
    }
  };

  const playNext = () => send({ scenarioLine: latest.current.nextLine }, true);
  const sendText = (text: string) => send({ text }, false);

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
      if (!signal.aborted) { recorder.current = null; patch({ phase: "ready", error: message(error) }); }
    } finally {
      if (mic.current === signal) mic.current = null;
    }
  };
  /** Speak and Stop are one button, so the second click of a double click must not stop the recording. */
  const stopTalking = () => { if (performance.now() - recordingSince.current > 600) recorder.current?.stop(); };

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
    const timer = setTimeout(() => void playNext(), 900);
    return () => clearTimeout(timer);
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, scenario, autoplay, nextLine]);

  return { state, start, playNext, sendText, talk, stopTalking, end, setAutoplay: (autoplay: boolean) => patch({ autoplay }), clear: () => setState(EMPTY) };
}
