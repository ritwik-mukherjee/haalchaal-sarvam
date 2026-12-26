import type { LanguageId } from "@haalchaal/sarvam/languages";
import type { Telemetry, Triage } from "@haalchaal/sarvam/types";
import type { CallEnd, ReplyCheck, StoredAlert, Turn, TurnResult } from "@haalchaal/server/types";
import type { ScenarioInfo } from "../api.ts";

export interface Line { key: string; role: "parent" | "agent"; text: string; english: string | null }
/** What is happening right now. "ready" means it is the parent's turn; "mic" that the microphone is still opening; "fetching" that a ready-made line is on its way. */
export type Phase = "idle" | "connecting" | "agent" | "ready" | "mic" | "recording" | "thinking" | "fetching" | "parent" | "ending" | "ended";

/** What Prism made of one thing the parent said. `triage` is null when it did not answer. */
export interface Judgement { key: string; said: string; english: string | null; triage: Triage | null }

export interface CallState {
  phase: Phase;
  scenario: ScenarioInfo | null;
  language: LanguageId;
  lines: Line[];
  nextLine: number;
  autoplay: boolean;
  /** Prism's last answer. Read it together with triageMissing. */
  triage: Triage | null;
  /** True when Prism failed on the latest turn, so `triage` is about an earlier one. */
  triageMissing: boolean;
  /** Every turn so far, oldest first, so a climb can be seen. */
  history: Judgement[];
  alerts: StoredAlert[];
  /** Alerts raised or made stronger by the latest turn. */
  fresh: StoredAlert[];
  /** Prism's check of the companion's last reply. Null when it was a prepared line, which needs none. */
  replyCheck: ReplyCheck | null;
  /** How many steps of the pipeline to show as done for the latest turn. See pipeline.ts. */
  step: number;
  telemetry: Telemetry[];
  warnings: string[];
  /** Why the call can't be heard, if it can't. */
  soundNote: string | null;
  error: string | null;
  /** The microphone opens by itself when it is the parent's turn. */
  handsFree: boolean;
  /** Times in a row that it opened and nobody spoke. */
  misses: number;
  result: CallEnd | null;
}
export const EMPTY: CallState = {
  phase: "idle", scenario: null, language: "hinglish", lines: [], nextLine: 0, autoplay: true, triage: null, triageMissing: false,
  history: [], alerts: [], fresh: [], replyCheck: null, step: 0, telemetry: [], warnings: [], soundNote: null, error: null, handsFree: true, misses: 0, result: null,
};

/** A ready-made line that is being spoken and has not reached the server yet. */
export const PENDING = "pending";
export const lineOf = ({ id, role, text, english }: Turn): Line => ({ key: `t${id}`, role, text, english });
export const withLines = (state: CallState, ...lines: Line[]): CallState =>
  ({ ...state, lines: [...state.lines, ...lines.filter((l) => !state.lines.some((known) => known.key === l.key))] });

/** What Prism and the other models said about a turn. */
export function judged(state: CallState, turn: TurnResult): CallState {
  const { key, text, english } = lineOf(turn.parent);
  const seen = state.history.some((h) => h.key === key);
  return {
    ...state, triage: turn.triage ?? state.triage, triageMissing: turn.triage === null, alerts: turn.alerts, telemetry: turn.telemetry, warnings: turn.warnings,
    history: seen ? state.history : [...state.history, { key, said: text, english, triage: turn.triage }],
    fresh: seen ? state.fresh : turn.alerts.filter((a) => !state.alerts.some((b) => b.id === a.id && b.createdAt === a.createdAt)),
    replyCheck: turn.replyCheck ?? null, misses: 0,
  };
}

/** The alerts on screen. A new one waits for its own step, and from then on it stays, through the next line too. */
export const shownAlerts = ({ step, alerts, fresh }: Pick<CallState, "step" | "alerts" | "fresh">): StoredAlert[] =>
  step === 2 ? alerts.filter((a) => !fresh.includes(a)) : alerts;

/** Whether the microphone may open by itself now. After two silences in a row it waits to be asked. */
export const mayListen = (s: Pick<CallState, "phase" | "scenario" | "handsFree" | "misses">): boolean =>
  s.phase === "ready" && s.scenario === null && s.handsFree && s.misses < 2;

/** A turn that is saved on the server but was cut short on screen, because the call was being ended. Safe to apply twice. */
export function settled(state: CallState, turn: TurnResult): CallState {
  const shown = withLines({ ...state, lines: state.lines.filter((l) => l.key !== PENDING) }, lineOf(turn.parent), lineOf(turn.reply));
  return state.phase === "ended" ? shown : judged(shown, turn);
}

export function finished(state: CallState, result: CallEnd): CallState {
  const { call } = result;
  return {
    ...state, lines: state.lines.filter((l) => l.key !== PENDING), phase: "ended", result, error: null, telemetry: result.telemetry, warnings: result.warnings,
    triage: call?.triage ?? state.triage, triageMissing: call !== null && call.triage === null,
  };
}
