import { randomBytes } from "node:crypto";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { resample, type SarvamClient } from "@haalchaal/sarvam";
import { type WebSocket, WebSocketServer } from "ws";
import type { CallService, Log } from "../calls.ts";
import { HttpError } from "../http-error.ts";
import type { CallStart, Parent, PhoneState } from "../types.ts";
import type { Carrier } from "./carrier.ts";
import { type Line, PhoneConversation } from "./conversation.ts";
import { indianNumber } from "./words.ts";

export interface PhoneConfig {
  carrier: Carrier;
  /** Where the phone service can reach this computer: https, and only the small server below. */
  publicUrl: string;
  port: number;
}
interface Ringing { /** The first line, voiced before the phone rings, so nobody picks up to silence. */ opening: Promise<CallStart>; token: string; parent: Parent; service: string | null; stage: PhoneState["stage"]; callId: string | null; note: string | null; taken: boolean; conversation: PhoneConversation | null; hangUp: (() => void) | null; timer: NodeJS.Timeout | undefined }

const RING_SECONDS = 45;
const CALL_SECONDS = 15 * 60;
/** Sound is sent this far ahead of being heard. Further ahead, a phone service may drop it. */
const AHEAD_MS = 3000;
const PIECE_MS = 100;
const BUSY = new Set<PhoneState["stage"]>(["ringing", "talking", "writing"]);
const IDLE = { stage: "idle", callId: null, note: null } as const;

/** Rings the parent's own phone through a phone service, and carries the sound both ways. */
export class PhoneDesk {
  private readonly current = new Map<string, Ringing>();
  private server: Server | null = null;

  constructor(private readonly config: PhoneConfig | null, private readonly calls: CallService, private readonly sarvam: SarvamClient, private readonly log: Log) {}

  state(parent: Parent): PhoneState {
    const why = !this.sarvam.listen ? "Phone calls need Live Mode, with a Sarvam key." : !this.config ? "No phone line is set up yet. The steps are in docs/PHONE.md."
      : !indianNumber(parent.phone) ? `Add ${parent.calledAs}'s own Indian phone number in Settings first.` : null;
    const last = this.current.get(parent.id), { stage, callId, note } = last ?? IDLE;
    return { ready: why === null, why, to: last?.parent.phone ?? null, stage, callId, note };
  }

  async ring(parent: Parent): Promise<PhoneState> {
    const { ready, why, stage } = this.state(parent);
    if (!ready) throw new HttpError(409, why!);
    if (BUSY.has(stage)) throw new HttpError(409, `A call to ${parent.calledAs} is already going on.`);
    const opening = this.calls.start(parent.id, null, true);
    const call: Ringing = { opening, token: randomBytes(24).toString("hex"), parent, service: null, stage: "ringing", callId: null, note: null, taken: false, conversation: null, hangUp: null, timer: undefined };
    this.current.set(parent.id, call);
    // A connection too weak to voice one line cannot carry a call, and an older person must not pick up to silence.
    const voiced = await opening.then((start) => start.audio !== null, () => false);
    if (call.stage !== "ringing") return this.state(parent); // called off meanwhile
    if (!voiced) {
      call.stage = "failed";
      call.note = "Sarvam could not be reached in time, so nobody was rung. Check this computer's internet and try again.";
      this.forget(call);
      return this.state(parent);
    }
    // In case the phone service never says how it ended.
    call.timer = setTimeout(() => this.unanswered(call), (RING_SECONDS + 20) * 1000);
    try {
      call.service = await this.config!.carrier.dial({
        to: indianNumber(parent.phone)!, answerUrl: this.url("answer", call), endedUrl: this.url("ended", call), liveUrl: this.live(call), ringSeconds: RING_SECONDS, callSeconds: CALL_SECONDS,
      }, this.log);
    } catch (error) {
      clearTimeout(call.timer);
      call.stage = "failed";
      this.forget(call);
      call.note = error instanceof HttpError ? error.message : "The phone service could not be reached. Try again.";
      this.log.error(`phone: ${error instanceof Error ? error.message : String(error)}`);
    }
    return this.state(parent);
  }

  async hangUp(parent: Parent): Promise<PhoneState> {
    const call = this.current.get(parent.id);
    if (call?.hangUp) call.hangUp();
    else if (call?.stage === "ringing") {
      if (call.service) await this.config!.carrier.cancel?.(call.service, this.log).catch(() => {});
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
        return void response.writeHead(200, { "content-type": "application/xml" }).end(
          `<?xml version="1.0" encoding="UTF-8"?>\n<Response><Stream bidirectional="true" keepCallAlive="true" contentType="audio/x-l16;rate=16000">${this.live(call)}</Stream></Response>`);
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
  private live = (call: Ringing) => this.url("live", call).replace(/^http/, "ws");
  private find(request: IncomingMessage): [string, Ringing | undefined] {
    const [, kind = "", token] = /^\/phone\/(answer|ended|live)\/([0-9a-f]{48})(?:\?|$)/.exec(request.url ?? "") ?? [];
    return [kind, token ? [...this.current.values()].find((c) => c.token === token) : undefined];
  }
  private unanswered(call: Ringing): void {
    clearTimeout(call.timer);
    if (call.taken || call.stage !== "ringing") return;
    call.stage = "unanswered";
    this.forget(call);
  }
  /** Nobody picked up, so the call that was made ready leaves no trace, and a family message waits for the next one. */
  private forget(call: Ringing): void {
    void call.opening.then((start) => this.calls.end(start.callId)).catch(() => {});
  }

  private connect(call: Ringing, ws: WebSocket): void {
    clearTimeout(call.timer);
    const { carrier } = this.config!;
    let stream = "";
    const send = (message: object) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message)); };
    // Sound goes out at about the speed it is heard, so an interruption drops what was not sent yet.
    let queue: { message: object; ms: number }[] = [], heardUntil = 0, pump: NodeJS.Timeout | undefined;
    const flow = () => {
      clearTimeout(pump);
      while (queue.length && heardUntil - Date.now() < AHEAD_MS) {
        const { message, ms } = queue.shift()!;
        send(message);
        heardUntil = Math.max(heardUntil, Date.now()) + ms;
      }
      if (queue.length) pump = setTimeout(flow, PIECE_MS);
    };
    // Without a next step, stopping the stream ends the phone call too.
    const hangUp = call.hangUp = () => { send(carrier.stop(stream)); setTimeout(() => ws.terminate(), 1500).unref(); };
    const limit = setTimeout(hangUp, CALL_SECONDS * 1000);
    const early = setTimeout(hangUp, 15_000); // connected, but no call followed
    ws.on("message", (raw) => {
      const heard = carrier.heard(String(raw));
      if (heard?.kind === "sound") return call.conversation?.hear(heard.pcm);
      if (heard?.kind === "played") return call.conversation?.played(heard.name);
      if (!heard || call.conversation) return;
      clearTimeout(early);
      stream = heard.stream;
      const { sampleRate } = heard;
      if (sampleRate !== 8000 && sampleRate !== 16000) {
        this.log.error(`phone: unexpected sound rate ${sampleRate}`);
        call.note = "The phone service sent sound HaalChaal cannot read.";
        return hangUp();
      }
      const line: Line = {
        sampleRate, hangUp,
        clear() { queue = []; heardUntil = 0; send(carrier.clear(stream)); },
        play(sound, soundRate, name) {
          const rate = carrier.oneRate ? sampleRate : soundRate, pcm = resample(sound, soundRate, rate), step = (rate * 2 * PIECE_MS) / 1000;
          for (let at = 0; at < pcm.length; at += step) queue.push({ message: carrier.sound(stream, pcm.subarray(at, at + step), rate), ms: PIECE_MS });
          if (name) queue.push({ message: carrier.mark(stream, name), ms: 0 });
          flow();
        },
      };
      call.stage = "talking";
      call.conversation = new PhoneConversation(call.parent, line, this.calls, this.sarvam, this.log);
      call.conversation.begin(call.opening.then((start) => { this.calls.pickedUp(start.callId); return start; })).catch((error: unknown) => {
        this.log.error(`phone: ${error instanceof Error ? error.message : String(error)}`);
        call.note = "The companion could not start talking.";
        hangUp();
      });
    });
    ws.on("error", (error) => this.log.error(`phone: ${error.message}`));
    ws.on("close", () => {
      clearTimeout(limit); clearTimeout(early); clearTimeout(pump);
      call.hangUp = null;
      call.stage = "writing";
      if (!call.conversation) this.forget(call);
      void (call.conversation?.close() ?? Promise.resolve(null)).then(
        (id) => { call.callId = id; call.stage = call.note ? "failed" : "done"; },
        (error: unknown) => { this.log.error(`phone: ${String(error)}`); call.stage = "failed"; call.note = "The call could not be written up."; });
    });
  }
}
