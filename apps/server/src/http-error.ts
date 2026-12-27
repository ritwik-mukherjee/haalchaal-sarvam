/** An expected failure with a message meant for the person using the app. */
export class HttpError extends Error {
  readonly status: 400 | 403 | 404 | 409 | 413 | 415 | 422 | 502;
  /** For the client to act on, so it never has to match message text. */
  readonly code: "busy" | undefined;
  constructor(status: HttpError["status"], message: string, code?: "busy") {
    super(message);
    this.status = status;
    this.code = code;
  }
}
