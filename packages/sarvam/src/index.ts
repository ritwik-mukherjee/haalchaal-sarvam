import { DemoSarvamClient } from "./demo.ts";
import { LiveSarvamClient } from "./live.ts";
import type { SarvamClient } from "./types.ts";

export * from "./types.ts";
export * from "./languages.ts";
export type { Listener, ListenEvents, ListenInput } from "./listen.ts";
export { SarvamCallError } from "./errors.ts";
export { SCENARIOS, type Scenario, type ScenarioLine } from "./scenarios.ts";
export { DEMO_MESSAGES, type PresetMessage } from "./messages.ts";
export { isSmallTalk } from "./extraction.ts";
export { companionName, nativeAddress, openingEnglish, openingLine, openingWithMessage, renderReply, type Intent } from "./replies.ts";
export { OPENS, triageState } from "./prism.ts";
export { addByDefault, differentPatient } from "./vision.ts";
export { DEMO_PRESCRIPTIONS } from "./samples.ts";
export { chunkText, LiveSarvamClient } from "./live.ts";
export { fromMulaw, joinBase64Wavs, joinWavs, pcmOf, resample, toMulaw, wavOf, wavSeconds } from "./wav.ts";
export { DemoSarvamClient } from "./demo.ts";
export { estimateTriage } from "./demo-understanding.ts";
export { withScam } from "./demo-scam.ts";
export { asksTheDay, asksToKeep, withCare } from "./demo-care.ts";
export { hasIndianScript, openerLatin } from "./opener-latin.ts";
export { scamLine } from "./scam-line.ts";
export { careLine, type CareLine } from "./care-lines.ts";

/** Live when a key is present, unless Demo Mode is forced. */
export function createSarvamClient(options: { apiKey?: string | undefined; forceDemo?: boolean }): SarvamClient {
  return options.apiKey && !options.forceDemo ? new LiveSarvamClient({ apiKey: options.apiKey }) : new DemoSarvamClient();
}
