import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { fromMulaw, resample, type SarvamClient, toMulaw } from "@haalchaal/sarvam";
import { WebSocketServer } from "ws";
import type { CallService, Log } from "./calls.ts";
import { HttpError } from "./http-error.ts";
import { fromThisComputer } from "./local.ts";
import { type Line, PhoneConversation } from "./phone/conversation.ts";
import type { Repo } from "./repo.ts";
import type { TalkMessage } from "./types.ts";

const CALL_SECONDS = 15 * 60;
/** More than one family will ever need, and few enough that a page gone wrong cannot use up the Sarvam credits. */
const MOST_CALLS = 3;
const RATE = 16_000;
/** Sent in pieces of a quarter of a second, so the first is heard while the rest is on its way. */
const PIECE = RATE / 4;

/**
 * The same conversation as on the parent's own phone, carried by the browser instead: an open line in both directions,
 * so nobody waits for a recording to be sent, and talking over the companion stops it.
 * Sound goes both ways as µ-law, 16,000 samples a second: 16 KB a second, a third of what it would be untouched, so a weak
 * connection keeps up. Everything else is a TalkMessage.
 */
export class TalkDesk {
  private open = 0;
  constructor(private readonly repo: Repo, private readonly calls: CallService, private readonly sarvam: SarvamClient, private readonly log: Log) {}

  get ready(): boolean { return this.sarvam.listen !== undefined; }

  attach(server: Server): void {
    if (this.ready) void this.calls.warm();
    const sockets = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
    server.on("upgrade", (request: IncomingMessage, socket: Duplex, head: Buffer) => {
      const id = /^\/api\/parents\/([\w-]+)\/talk$/.exec(request.url ?? "")?.[1];
      // A browser always names the page's own site here, and only this app's pages may open a line.
      const allowed = fromThisComputer(request.headers.host, request.headers.origin, true);
      if (!id || !allowed || !this.ready || this.open >= MOST_CALLS) return void socket.destroy();
      sockets.handleUpgrade(request, socket, head, (ws) => {
        try { this.connect(id, ws); } catch (error) {
          if (!(error instanceof HttpError)) this.log.error(`talk: ${String(error)}`);
          ws.close();
        }
      });
    });
  }

  private connect(id: string, ws: import("ws").WebSocket): void {
    const parent = this.repo.parent(id);
    this.open++;
    const tell = (message: TalkMessage) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message)); };
    let finishing = false;
    /** The write-up takes a few seconds, and nobody waits for it on the parent's side. */
    const finish = () => {
      if (finishing) return;
      finishing = true;
      clearTimeout(limit);
      this.open--;
      tell({ type: "ended" });
      ws.close();
      void talk.close().catch((error: unknown) => this.log.error(`talk: ${error instanceof Error ? error.message : String(error)}`));
    };
    const limit = setTimeout(finish, CALL_SECONDS * 1000);
    const line: Line = {
      sampleRate: RATE, wide: true, hangUp: finish,
      clear: () => tell({ type: "clear" }),
      play(pcm, sampleRate, name) {
        const sound = toMulaw(resample(pcm, sampleRate, RATE));
        for (let at = 0; at === 0 || at < sound.length; at += PIECE) {
          tell({ type: "sound", name: at + PIECE >= sound.length ? name : null });
          if (ws.readyState === ws.OPEN) ws.send(sound.subarray(at, at + PIECE));
        }
      },
      saying: (turn) => tell({ type: "line", text: turn.text }),
      thinking: () => tell({ type: "thinking" }),
      alerts: (alerts) => tell({ type: "alerts", alerts }),
    };
    const talk = new PhoneConversation(parent, line, this.calls, this.sarvam, this.log);
    ws.on("message", (data, binary) => {
      if (binary) return talk.hear(fromMulaw(new Uint8Array(data as Buffer)));
      let message: { type?: unknown; name?: unknown } | null;
      try { message = JSON.parse(String(data)) as typeof message; } catch { return; }
      if (message?.type === "played" && typeof message.name === "string") talk.played(message.name);
      if (message?.type === "end") finish();
    });
    ws.on("error", (error) => this.log.error(`talk: ${error.message}`));
    ws.on("close", finish);
    talk.begin().catch((error: unknown) => {
      this.log.error(`talk: ${error instanceof Error ? error.message : String(error)}`);
      tell({ type: "failed" });
      finish();
    });
  }
}
