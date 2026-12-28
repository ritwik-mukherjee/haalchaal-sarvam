import type { SarvamAIClient } from "sarvamai";
import { LANGUAGES, type LanguageId } from "./languages.ts";
import { MODELS } from "./types.ts";
import { toMulaw } from "./wav.ts";

/** What Saaras reports while somebody is still talking. */
export interface ListenEvents {
  /** The words so far in this sentence. They can still change. */
  hearing(text: string): void;
  /** A finished sentence. `waitedMs` is the time from the end of the speech to these words. */
  said(text: string, waitedMs: number): void;
  /** Speech has started, before any word is known. */
  started(): void;
  /** Nothing more will be heard. */
  lost(reason: string): void;
}
export interface ListenInput { language: LanguageId; keyterms?: string[]; sampleRate: 8000 | 16000 }
export interface Listener { hear(pcm: Uint8Array): void; close(): void }

/** Older people pause in the middle of a sentence. If they go on, the reply being prepared is dropped, so this can be short. */
const SILENCE_MS = 600;

/** One open connection to Saaras for a whole call, so it keeps hearing while the companion speaks. PCM, 16-bit, mono. */
export async function openListener(sdk: SarvamAIClient, apiKey: string, input: ListenInput, on: ListenEvents): Promise<Listener> {
  const code = LANGUAGES[input.language].code;
  const socket = await sdk.speechToTextRealtimeStreaming.connect({
    model: MODELS.speechToText,
    language_code: (code === "od-IN" ? "or-IN" : code) as never, // this endpoint alone names Odia "or-IN"
    mode: "codemix",
    stream_type: "fast",
    encoding: "mulaw", // half the upload of plain samples, which a weak connection needs
    sample_rate: String(input.sampleRate),
    endpointing: "vad",
    silence_duration_ms: String(SILENCE_MS),
    ...(input.keyterms?.length ? { keyterms: JSON.stringify(input.keyterms.slice(0, 50)) } : {}),
    "Api-Subscription-Key": apiKey,
    reconnectAttempts: 3,
  });
  let closed = false, stoppedAt = 0;
  const lose = (reason: string) => { if (!closed) { closed = true; on.lost(reason); socket.close(); } };
  socket.on("message", (message) => {
    if (closed) return;
    switch (message.event) {
      case "vad.speech_start": return on.started();
      case "vad.speech_end": stoppedAt = Date.now(); return;
      case "transcript.partial": return on.hearing(message.text.trim());
      case "transcript.final": return on.said(message.text.trim(), stoppedAt ? Date.now() - stoppedAt : 0);
      case "error": if (message.is_fatal) lose(message.message); return;
    }
  });
  socket.on("close", (event) => { if (event.code === 1000) lose("Saaras closed the connection."); });
  await socket.waitForOpen();
  return {
    hear(pcm) {
      if (closed || socket.readyState !== 1) return;
      socket.sendRealtimeAudioInput({ event: "audio_input", audio: Buffer.from(toMulaw(pcm)).toString("base64") });
    },
    close() { if (!closed) { closed = true; socket.close(); } },
  };
}
