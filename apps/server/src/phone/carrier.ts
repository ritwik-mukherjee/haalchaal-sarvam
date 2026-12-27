import type { Log } from "../calls.ts";
import { HttpError } from "../http-error.ts";

/** One outgoing call, as every phone service needs to hear it. */
export interface Dial { to: string; answerUrl: string; endedUrl: string; liveUrl: string; ringSeconds: number; callSeconds: number }
/** What a phone service can tell us during a call. */
export type Heard = { kind: "start"; stream: string; sampleRate: number } | { kind: "sound"; pcm: Uint8Array } | { kind: "played"; name: string } | null;

/** A company that rings the phone. Each has its own way to dial and its own names for the same few messages. */
export interface Carrier {
  dial(call: Dial, log: Log): Promise<string | null>;
  /** Stops a phone that is still ringing. Missing where the service has no way to. */
  cancel?(id: string, log: Log): Promise<void>;
  heard(raw: string): Heard;
  /** Sound has to be sent at the rate of the call when this is true. Otherwise any rate can be named. */
  oneRate: boolean;
  sound(stream: string, pcm: Uint8Array, sampleRate: number): object;
  mark(stream: string, name: string): object;
  clear(stream: string): object;
  stop(stream: string): object;
}

const parse = (raw: string): any => { try { return JSON.parse(raw); } catch { return null; } };
const base64 = (pcm: Uint8Array) => Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength).toString("base64");

async function ask(log: Log, url: string, init: RequestInit): Promise<any> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
  const text = await response.text();
  if (response.ok) return parse(text) ?? {};
  log.error(`phone: the phone service answered ${response.status}: ${text.slice(0, 300)}`);
  throw new HttpError(502, {
    401: "The phone service did not accept the account details in .env.",
    402: "The phone account has no credit left.",
    403: "The phone service has not allowed this call. A trial account can ring only numbers verified with it, and its live voice feature may have to be switched on by its support team.",
    429: "The phone service is busy. Try again in a minute.",
  }[response.status] ?? "The phone service refused the call. The reason is in the server's log.");
}

/** https://www.vobiz.ai/docs/xml/stream */
export function vobiz({ authId, authToken, from, apiUrl = "https://api.vobiz.ai" }: { authId: string; authToken: string; from: string; apiUrl?: string | undefined }): Carrier {
  const calls = `${apiUrl}/api/v1/Account/${encodeURIComponent(authId)}/Call/`;
  const headers = { "X-Auth-ID": authId, "X-Auth-Token": authToken, "content-type": "application/json" };
  return {
    async dial({ to, answerUrl, endedUrl, ringSeconds, callSeconds }, log) {
      const { request_uuid: id } = await ask(log, calls, { method: "POST", headers, body: JSON.stringify({
        from: from.replace(/\D/g, ""), to, answer_url: answerUrl, answer_method: "POST", hangup_url: endedUrl, hangup_method: "POST", ring_timeout: ringSeconds, time_limit: callSeconds,
      }) });
      return typeof id === "string" ? id : null;
    },
    cancel: (id, log) => ask(log, `${calls}${encodeURIComponent(id)}/`, { method: "DELETE", headers }),
    heard(raw) {
      const m = parse(raw);
      if (m?.event === "media" && m.media?.payload) return { kind: "sound", pcm: Buffer.from(String(m.media.payload), "base64") };
      if (m?.event === "playedStream") return { kind: "played", name: String(m.name) };
      if (m?.event !== "start") return null;
      const { encoding, sampleRate } = m.start?.mediaFormat ?? {};
      return { kind: "start", stream: String(m.start?.streamId ?? ""), sampleRate: String(encoding).includes("l16") ? Number(sampleRate) : 0 };
    },
    oneRate: false,
    sound: (streamId, pcm, sampleRate) => ({ event: "playAudio", streamId, media: { contentType: "audio/x-l16", sampleRate, payload: base64(pcm) } }),
    mark: (streamId, name) => ({ event: "checkpoint", streamId, name }),
    clear: (streamId) => ({ event: "clearAudio", streamId }),
    stop: (streamId) => ({ event: "stop", streamId }),
  };
}

/** https://developer.exotel.com/docs/agentstream/websocket-protocol. It has a free trial. */
export function exotel({ sid, key, token, from, apiUrl = "https://api.exotel.com" }: { sid: string; key: string; token: string; from: string; apiUrl?: string | undefined }): Carrier {
  return {
    async dial({ to, liveUrl, endedUrl, callSeconds }, log) {
      const body = new URLSearchParams({
        From: `+${to}`, CallerId: from.replace(/[^\d+]/g, ""), StreamUrl: `${liveUrl}?sample-rate=16000`, StreamType: "bidirectional", TimeLimit: String(callSeconds), StatusCallback: endedUrl, "StatusCallbackEvents[]": "terminal",
      });
      const { Call: call } = await ask(log, `${apiUrl}/v1/Accounts/${encodeURIComponent(sid)}/Calls/connect.json`, { method: "POST", headers: { authorization: `Basic ${Buffer.from(`${key}:${token}`).toString("base64")}` }, body });
      return typeof call?.Sid === "string" ? call.Sid : null;
    },
    heard(raw) {
      const m = parse(raw);
      if (m?.event === "media" && m.media?.payload) return { kind: "sound", pcm: Buffer.from(String(m.media.payload), "base64") };
      if (m?.event === "mark") return { kind: "played", name: String(m.mark?.name) };
      return m?.event === "start" ? { kind: "start", stream: String(m.start?.stream_sid ?? m.stream_sid ?? ""), sampleRate: Number(m.start?.media_format?.sample_rate) } : null;
    },
    oneRate: true,
    sound: (stream_sid, pcm) => ({ event: "media", stream_sid, media: { payload: base64(pcm) } }),
    mark: (stream_sid, name) => ({ event: "mark", stream_sid, mark: { name } }),
    clear: (stream_sid) => ({ event: "clear", stream_sid }),
    stop: (stream_sid) => ({ event: "stop", stream_sid }),
  };
}
