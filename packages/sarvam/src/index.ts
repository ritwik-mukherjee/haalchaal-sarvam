import { DemoSarvamClient } from "./demo.ts";
import { LiveSarvamClient } from "./live.ts";
import type { SarvamClient } from "./types.ts";

export * from "./types.ts";
export * from "./languages.ts";
export { SarvamCallError } from "./errors.ts";
export { SCENARIOS, type Scenario, type ScenarioLine } from "./scenarios.ts";
export { openingLine, renderReply, type Intent } from "./replies.ts";
export { DEMO_PRESCRIPTIONS } from "./samples.ts";
export { LiveSarvamClient } from "./live.ts";
export { DemoSarvamClient } from "./demo.ts";
export { estimateTriage } from "./demo-understanding.ts";

/** Live when a key is present, unless Demo Mode is forced. */
export function createSarvamClient(options: { apiKey?: string | undefined; forceDemo?: boolean }): SarvamClient {
  return options.apiKey && !options.forceDemo ? new LiveSarvamClient({ apiKey: options.apiKey }) : new DemoSarvamClient();
}
