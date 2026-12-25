import type { ModelId, Telemetry } from "./types.ts";

/** A failed Sarvam call, with a message that is safe to show to the user. */
export class SarvamCallError extends Error {
  readonly model: ModelId;
  readonly status: number | null;
  readonly retryable: boolean;
  readonly telemetry: Telemetry;
  /** Sarvam's own error code and request ID, for logs and support. Not for the browser. */
  readonly code: string | null;
  readonly requestId: string | null;

  constructor(message: string, telemetry: Telemetry, options: { status?: number | null; retryable?: boolean; code?: string | null; requestId?: string | null; cause?: unknown } = {}) {
    super(message, { cause: options.cause });
    this.name = "SarvamCallError";
    this.model = telemetry.model;
    this.status = options.status ?? null;
    this.retryable = options.retryable ?? false;
    this.telemetry = telemetry;
    this.code = options.code ?? null;
    this.requestId = options.requestId ?? null;
  }
}

/** Upstream text is never passed through: it can echo request details. */
export function describeFailure(status: number | undefined, product: string, code?: string | null): { message: string; retryable: boolean } {
  // Arrives as a 429, but waiting does not bring the budget back.
  if (code === "seat_budget_exhausted_error") status = 402;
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
