import { randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { SarvamClient } from "@haalchaal/sarvam";
import { type RawData, type WebSocket, WebSocketServer } from "ws";
import type { CallService, Log } from "../calls.ts";
import { HttpError } from "../http-error.ts";
import type { Parent, PhoneState } from "../types.ts";
import { type Line, PhoneConversation } from "./conversation.ts";
import { indianNumber } from "./words.ts";

export interface PhoneConfig {
  authId: string; authToken: string;
  /** The rented number that shows on the parent's phone. */
  from: string;
  /** Where the phone service can reach this computer: https, and only the small server below. */
  publicUrl: string;
  port: number;
  /** Replaced in tests and in the rehearsal. */
  apiUrl?: string;
}
interface Ringing { token: string; parent: Parent; service: string | null; stage: PhoneState["stage"]; callId: string | null; note: string | null; taken: boolean; conversation: PhoneConversation | null; hangUp: (() => void) | null; timer: NodeJS.Timeout | undefined }

const RING_SECONDS = 45;
const CALL_SECONDS = 15 * 60;
const BUSY = new Set<PhoneState["stage"]>(["ringing", "talking", "writing"]);
const IDLE = { stage: "idle", callId: null, note: null } as const;

/** Rings the parent's own phone through Vobiz, and carries the sound both ways. */
export class PhoneDesk {
  private readonly current = new Map<string, Ringing>();
  private server: Server | null = null;

  constructor(private readonly config: PhoneConfig | null, private readonly calls: CallService, private readonly sarvam: SarvamClient, private readonly log: Log) {}

  state(parent: Parent): PhoneState {
    const why = !this.sarvam.listen ? "Phone calls need Live Mode, with a Sarvam key." : !this.config ? "No phone line is set up yet. The steps are in docs/PHONE.md."
      : !indianNumber(parent.phone) ? `Add ${parent.calledAs}'s own Indian phone number in Settings first.` : null;
    const { stage, callId, note } = this.current.get(parent.id) ?? IDLE;
    return { ready: why === null, why, stage, callId, note };
  }

  async ring(parent: Parent): Promise<PhoneState> {
    const { ready, why, stage } = this.state(parent);
    if (!ready) throw new HttpError(409, why!);
    if (BUSY.has(stage)) throw new HttpError(409, `A call to ${parent.calledAs} is already going on.`);
    const call: Ringing = { token: randomBytes(24).toString("hex"), parent, service: null, stage: "ringing", callId: null, note: null, taken: false, conversation: null, hangUp: null, timer: undefined };
    this.current.set(parent.id, call);
    // In case the phone service never says how it ended.
    call.timer = setTimeout(() => this.unanswered(call), (RING_SECONDS + 20) * 1000);
    try {
      const { request_uuid: id } = await this.vobiz<{ request_uuid?: string }>("POST", "", {
        from: this.config!.from.replace(/\D/g, ""), to: indianNumber(parent.phone)!,
        answer_url: this.url("answer", call), answer_method: "POST", hangup_url: this.url("ended", call), hangup_method: "POST",
        ring_timeout: RING_SECONDS, time_limit: CALL_SECONDS,
      });
      call.service = typeof id === "string" ? id : null;
    } catch (error) {
      clearTimeout(call.timer);
      call.stage = "failed";
      call.note = error instanceof HttpError ? error.message : "The phone service could not be reached. Try again.";
      this.log.error(`phone: ${error instanceof Error ? error.message : String(error)}`);
    }
    return this.state(parent);
  }

  async hangUp(parent: Parent): Promise<PhoneState> {
    const call = this.current.get(parent.id);
    if (call?.hangUp) call.hangUp();
    else if (call?.stage === "ringing") {
      if (call.service) await this.vobiz("DELETE", `${call.service}/`).catch(() => {});
      this.unanswered(call);
    }
    return this.state(parent);
  }

  /** The only part of HaalChaal the phone service can reach. It knows the calls in progress by a secret each, and nothing else. */
  listen(): Promise<void> {
    if (!this.config) return Promise.resolve();
    const sockets = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
    this.server = createServer((request, response) => {
      request.resume();
      const [kind, call] = this.find(request);
      if (!call || (request.method !== "POST" && request.method !== "GET")) return void response.writeHead(404).end();
      if (kind === "answer" && !call.taken) {
        const live = this.url("live", call).replace(/^http/, "ws");
        return void response.writeHead(200, { "content-type": "application/xml" }).end(
          `<?xml version="1.0" encoding="UTF-8"?>\n<Response><Stream bidirectional="true" keepCallAlive="true" contentType="audio/x-l16;rate=16000">${live}</Stream></Response>`);
      }
      if (kind === "ended") { if (!call.taken) this.unanswered(call); return void response.writeHead(200).end(); }
      response.writeHead(404).end();
    });
    this.server.on("upgrade", (request, socket, head) => {
      const [kind, call] = this.find(request);
      if (kind !== "live" || !call || call.taken || call.stage !== "ringing") return void socket.destroy();
      call.taken = true; // one connection for each secret
      sockets.handleUpgrade(request, socket, head, (ws) => this.connect(call, ws));
    });
    return new Promise((done, failed) => { this.server!.once("error", failed).listen(this.config!.port, "127.0.0.1", done); });
  }
  async close(): Promise<void> {
    for (const call of this.current.values()) { clearTimeout(call.timer); call.hangUp?.(); }
    this.server?.closeAllConnections();
    this.server?.close();
  }

  private url = (kind: "answer" | "ended" | "live", call: Ringing) => `${this.config!.publicUrl.replace(/\/+$/, "")}/phone/${kind}/${call.token}`;
  private find(request: IncomingMessage): [string, Ringing | undefined] {
    const [, kind = "", token] = /^\/phone\/(answer|ended|live)\/([0-9a-f]{48})(?:\?|$)/.exec(request.url ?? "") ?? [];
    return [kind, token ? [...this.current.values()].find((c) => c.token === token) : undefined];
  }
  private unanswered(call: Ringing): void {
    clearTimeout(call.timer);
    if (call.taken || call.stage !== "ringing") return;
    call.stage = "unanswered";
  }

  private connect(call: Ringing, ws: WebSocket): void {
    clearTimeout(call.timer);
    let stream = "";
    const send = (message: object) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify({ ...message, streamId: stream })); };
    // Without a next step, stopping the stream ends the phone call too.
    const hangUp = call.hangUp = () => { send({ event: "stop" }); setTimeout(() => ws.terminate(), 1500).unref(); };
    const limit = setTimeout(hangUp, CALL_SECONDS * 1000);
    const early = setTimeout(hangUp, 15_000); // connected, but no call followed
    ws.on("message", (raw: RawData) => {
      let message: { event?: string; name?: string; start?: { streamId?: string; mediaFormat?: { encoding?: string; sampleRate?: number } }; media?: { payload?: string } };
      try { message = JSON.parse(String(raw)) as typeof message; } catch { return; }
      if (message.event === "media") return void (message.media?.payload && call.conversation?.hear(Buffer.from(message.media.payload, "base64")));
      if (message.event === "playedStream") return void (message.name && call.conversation?.played(message.name));
      if (message.event !== "start" || call.conversation) return;
      clearTimeout(early);
      stream = message.start?.streamId ?? "";
      const { encoding, sampleRate } = message.start?.mediaFormat ?? {};
      if (!encoding?.includes("l16") || (sampleRate !== 8000 && sampleRate !== 16000)) {
        this.log.error(`phone: unexpected sound format ${encoding} ${sampleRate}`);
        call.note = "The phone service sent sound HaalChaal cannot read.";
        return hangUp();
      }
      const line: Line = {
        sampleRate, hangUp, clear: () => send({ event: "clearAudio" }),
        play(pcm, rate, name) {
          const step = rate / 5 * 2; // a fifth of a second
          for (let at = 0; at < pcm.length; at += step) send({ event: "playAudio", media: { contentType: "audio/x-l16", sampleRate: rate, payload: Buffer.from(pcm.subarray(at, at + step)).toString("base64") } });
          if (name) send({ event: "checkpoint", name });
        },
      };
      call.stage = "talking";
      call.conversation = new PhoneConversation(call.parent, line, this.calls, this.sarvam, this.log);
      call.conversation.begin().catch((error: unknown) => {
        this.log.error(`phone: ${error instanceof Error ? error.message : String(error)}`);
        call.note = "The companion could not start talking.";
        hangUp();
      });
    });
    ws.on("error", (error) => this.log.error(`phone: ${error.message}`));
    ws.on("close", () => {
      clearTimeout(limit); clearTimeout(early);
      call.hangUp = null;
      call.stage = "writing";
      void (call.conversation?.close() ?? Promise.resolve(null)).then(
        (id) => { call.callId = id; call.stage = call.note ? "failed" : "done"; },
        (error: unknown) => { this.log.error(`phone: ${String(error)}`); call.stage = "failed"; call.note = "The call could not be written up."; });
    });
  }

  private async vobiz<T>(method: "POST" | "DELETE", path: string, body?: object): Promise<T> {
    const { authId, authToken, apiUrl = "https://api.vobiz.ai" } = this.config!;
    const response = await fetch(`${apiUrl}/api/v1/Account/${encodeURIComponent(authId)}/Call/${path}`, {
      method, signal: AbortSignal.timeout(15_000), headers: { "X-Auth-ID": authId, "X-Auth-Token": authToken, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const text = await response.text();
    if (!response.ok) {
      this.log.error(`phone: Vobiz answered ${response.status}: ${text.slice(0, 300)}`);
      throw new HttpError(502, response.status === 401 || response.status === 403 ? "The phone service did not accept the account details in .env."
        : response.status === 402 ? "The phone account has no credit left." : response.status === 429 ? "The phone service is busy. Try again in a minute." : "The phone service refused the call. The reason is in the server's log.");
    }
    try { return JSON.parse(text) as T; } catch { return {} as T; }
  }
}
