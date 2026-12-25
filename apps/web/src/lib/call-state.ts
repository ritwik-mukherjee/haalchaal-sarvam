import type { LanguageId } from "@haalchaal/sarvam/languages";
import type { Telemetry, Triage } from "@haalchaal/sarvam/types";
import type { CallEnd, StoredAlert, Turn, TurnResult } from "@haalchaal/server/types";
import type { ScenarioInfo } from "../api.ts";

export interface Line { key: string; role: "parent" | "agent"; text: string; english: string | null }
/** What is happening right now. "ready" means it is the parent's turn; "mic" that the microphone is still opening; "fetching" that a ready-made line is on its way. */
export type Phase = "idle" | "connecting" | "agent" | "ready" | "mic" | "recording" | "thinking" | "fetching" | "parent" | "ending" | "ended";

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
  alerts: StoredAlert[];
  telemetry: Telemetry[];
  warnings: string[];
  /** Why the call can't be heard, if it can't. */
  soundNote: string | null;
  error: string | null;
  result: CallEnd | null;
}
export const EMPTY: CallState = {
  phase: "idle", scenario: null, language: "hinglish", lines: [], nextLine: 0, autoplay: true, triage: null, triageMissing: false,
  alerts: [], telemetry: [], warnings: [], soundNote: null, error: null, result: null,
};

export const lineOf = ({ id, role, text, english }: Turn): Line => ({ key: `t${id}`, role, text, english });
export const withLines = (state: CallState, ...lines: Line[]): CallState =>
  ({ ...state, lines: [...state.lines, ...lines.filter((l) => !state.lines.some((known) => known.key === l.key))] });

/** What Prism and the other models said about a turn. */
export const judged = (state: CallState, turn: TurnResult): CallState => ({
  ...state, triage: turn.triage ?? state.triage, triageMissing: turn.triage === null, alerts: turn.alerts, telemetry: turn.telemetry, warnings: turn.warnings,
});

/** A turn that is saved on the server but was cut short on screen, because the call was being ended. Safe to apply twice. */
export function settled(state: CallState, turn: TurnResult): CallState {
  const shown = withLines(state, lineOf(turn.parent), lineOf(turn.reply));
  return state.phase === "ended" ? shown : judged(shown, turn);
}

export function finished(state: CallState, result: CallEnd): CallState {
  const { call } = result;
  return {
    ...state, phase: "ended", result, error: null, telemetry: result.telemetry, warnings: result.warnings,
    triage: call?.triage ?? state.triage, triageMissing: call !== null && call.triage === null,
  };
}
