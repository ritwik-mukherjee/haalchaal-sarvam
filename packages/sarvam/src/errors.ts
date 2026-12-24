import type { ModelId, Telemetry } from "./types.ts";

/** A failed Sarvam call, with a message that is safe to show to the user. */
export class SarvamCallError extends Error {
  readonly model: ModelId;
  readonly status: number | null;
  readonly retryable: boolean;
  readonly telemetry: Telemetry;

  constructor(message: string, telemetry: Telemetry, options: { status?: number | null; retryable?: boolean; cause?: unknown } = {}) {
    super(message, { cause: options.cause });
    this.name = "SarvamCallError";
    this.model = telemetry.model;
    this.status = options.status ?? null;
    this.retryable = options.retryable ?? false;
    this.telemetry = telemetry;
  }
}

/** Upstream text is never passed through: it can echo request details. */
export function describeFailure(status: number | undefined, product: string): { message: string; retryable: boolean } {
  switch (status) {
    case 401:
    case 403: return { message: "Sarvam rejected the API key. Check SARVAM_API_KEY in .env.", retryable: false };
    case 402: return { message: "The Sarvam account is out of credits.", retryable: false };
    case 429: return { message: `${product} is over its rate limit. Try again in a moment.`, retryable: true };
    case 400:
    case 404:
    case 413:
    case 422: return { message: `${product} could not accept this request (HTTP ${status}).`, retryable: false };
    case undefined: return { message: `${product} did not respond. Check the connection and try again.`, retryable: true };
    default: return { message: `${product} is unavailable right now (HTTP ${status}).`, retryable: true };
  }
}
