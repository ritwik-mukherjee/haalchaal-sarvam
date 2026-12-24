import type { LanguageId } from "@haalchaal/sarvam/languages";
import type { Speech, Telemetry, Triage } from "@haalchaal/sarvam/types";
import type { CallEnd, Parent, StoredAlert, TurnResult } from "@haalchaal/server/types";
import { LANGUAGES } from "@haalchaal/sarvam/languages";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, refreshAll, type ScenarioInfo } from "../api.ts";
import { pause, play, record, type Recorder, unlockAudio } from "./audio.ts";

export interface Line { key: string; role: "parent" | "agent"; text: string; english: string | null }
/** What is happening right now. "ready" means it is the parent's turn. */
export type Phase = "idle" | "connecting" | "agent" | "ready" | "recording" | "thinking" | "parent" | "ending" | "ended";

interface State {
  phase: Phase;
  scenario: ScenarioInfo | null;
  language: LanguageId;
  lines: Line[];
  nextLine: number;
  autoplay: boolean;
  triage: Triage | null;
  /** True when Prism failed on the latest turn. */
  triageMissing: boolean;
  alerts: StoredAlert[];
  telemetry: Telemetry[];
  warnings: string[];
  error: string | null;
  result: CallEnd | null;
}
const EMPTY: State = {
  phase: "idle", scenario: null, language: "hinglish", lines: [], nextLine: 0, autoplay: true, triage: null, triageMissing: false,
  alerts: [], telemetry: [], warnings: [], error: null, result: null,
};
const message = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Try again.");

export function useCall(parent: Parent, demo: boolean) {
  const [state, setState] = useState<State>(EMPTY);
  const latest = useRef(state);
  latest.current = state;
  const patch = useCallback((p: Partial<State>) => setState((s) => ({ ...s, ...p })), []);

  const callId = useRef<string | null>(null);
  const spoke = useRef(false);
  const sound = useRef(new AbortController());
  const recorder = useRef<Recorder | null>(null);

  const hush = useCallback(() => {
    sound.current.abort();
    sound.current = new AbortController();
    recorder.current?.cancel();
    recorder.current = null;
  }, []);

  // Leaving mid-call still writes up what was said.
  useEffect(() => () => {
    hush();
    if (callId.current) void api.endCall(callId.current).then(refreshAll, () => {});
    callId.current = null;
  }, [hush]);

  const say = async (speech: Speech | null, text: string, language: LanguageId, pitch = 1) => {
    // A playback problem must not end the call: the words are on screen either way.
    await play(speech, text, LANGUAGES[language].code, sound.current.signal, pitch).catch(() => {});
  };

  const start = async (scenario: ScenarioInfo | null) => {
    unlockAudio();
    const language = scenario?.language ?? parent.language;
    setState({ ...EMPTY, phase: "connecting", scenario, language });
    spoke.current = false;
    try {
      const call = await api.startCall(parent.id, scenario?.id ?? null);
      callId.current = call.callId;
      const signal = sound.current.signal;
      patch({ phase: "agent", lines: [{ key: "opening", role: "agent", text: call.opening.text, english: call.opening.english }], telemetry: call.telemetry, warnings: call.warnings });
      await say(call.audio, call.opening.text, language);
      if (!signal.aborted) patch({ phase: "ready" });
    } catch (error) {
      patch({ phase: "idle", error: message(error) });
    }
  };

  /** Plays a finished turn in the order it happened: heard, judged, answered. */
  const present = async (turn: TurnResult, language: LanguageId, scripted: boolean, signal: AbortSignal) => {
    spoke.current = true;
    const { parent: heard, reply } = turn;
    setState((s) => ({ ...s, lines: [...s.lines, { key: `t${heard.id}`, role: "parent", text: heard.text, english: heard.english }], ...(scripted ? { phase: "parent" as const } : {}) }));
    if (scripted) await say(turn.parentAudio, heard.text, language, 0.8);
    if (signal.aborted) return;
    patch({ triage: turn.triage ?? latest.current.triage, triageMissing: turn.triage === null, alerts: turn.alerts, telemetry: turn.telemetry, warnings: turn.warnings });
    if (scripted) { patch({ phase: "thinking" }); await pause(650, signal); }
    if (signal.aborted) return;
    setState((s) => ({ ...s, phase: "agent", lines: [...s.lines, { key: `t${reply.id}`, role: "agent", text: reply.text, english: reply.english }] }));
    await say(turn.audio, reply.text, language);
    if (!signal.aborted) patch({ phase: "ready" });
  };

  const send = async (input: Parameters<typeof api.turn>[1], scripted: boolean) => {
    const id = callId.current;
    if (!id) return;
    const signal = sound.current.signal;
    patch({ phase: scripted ? "parent" : "thinking", error: null });
    try {
      const turn = await api.turn(id, input);
      // The turn is saved even if the call was ended while waiting.
      if (signal.aborted) return;
      if (scripted) patch({ nextLine: latest.current.nextLine + 1 });
      await present(turn, latest.current.language, scripted, signal);
    } catch (error) {
      if (!signal.aborted) patch({ phase: "ready", error: message(error), autoplay: false });
    }
  };

  const playNext = () => send({ scenarioLine: latest.current.nextLine }, true);
  const sendText = (text: string) => send({ text }, false);

  const talk = async () => {
    const signal = sound.current.signal;
    patch({ error: null });
    try {
      const session = await record(LANGUAGES[latest.current.language].code, demo);
      if (signal.aborted) return session.cancel();
      recorder.current = session;
      patch({ phase: "recording" });
      const { audio, hint } = await session.done;
      recorder.current = null;
      const form = new FormData();
      form.set("audio", audio, "turn");
      if (hint) form.set("hint", hint);
      await send(form, false);
    } catch (error) {
      if (!signal.aborted) patch({ phase: "ready", error: message(error) });
    }
  };
  const stopTalking = () => recorder.current?.stop();

  const end = async () => {
    const id = callId.current;
    if (!id) return;
    hush();
    patch({ phase: "ending", error: null });
    try {
      // The server handles one request per call, so a turn still in flight may need a moment.
      let result: CallEnd | null = null;
      for (let attempt = 0; result === null; attempt++) {
        try {
          result = await api.endCall(id);
        } catch (error) {
          if (attempt >= 20 || !message(error).startsWith("Still working")) throw error;
          await new Promise((done) => setTimeout(done, 1000));
        }
      }
      callId.current = null;
      patch({ phase: "ended", result, telemetry: result.telemetry, warnings: result.warnings, triage: result.call?.triage ?? latest.current.triage, triageMissing: result.call !== null && result.call.triage === null });
      await refreshAll();
    } catch (error) {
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
