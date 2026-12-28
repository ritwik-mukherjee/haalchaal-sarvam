import type { StoredAlert, TalkMessage } from "@haalchaal/server/types";
import { useCallback, useEffect, useRef, useState } from "react";
import { refreshAll } from "../api.ts";
import type { PhoneMode } from "../components/PhoneScreen.tsx";
import { hush, ListenError, meter, openMicrophone, unlockAudio } from "./audio.ts";

/** Sends the microphone as µ-law, 16,000 samples a second, in pieces of 40 ms. It runs beside the page, so a busy page never drops a word. */
const EAR = `registerProcessor("ear", class extends AudioWorkletProcessor {
  at = 0; sum = 0; n = 0; i = 0; out = new Uint8Array(640);
  process(inputs) {
    const heard = inputs[0][0], step = sampleRate / 16000;
    if (heard) for (const s of heard) {
      this.sum += s; this.n++;
      if (++this.at < step) continue;
      this.at -= step;
      const v = Math.max(-1, Math.min(1, this.sum / this.n)) * 32767, size = Math.min(Math.abs(v) | 0, 32635) + 132, step = 24 - Math.clz32(size);
      this.out[this.i++] = ~((v < 0 ? 128 : 0) | (step << 4) | ((size >> (step + 3)) & 15));
      this.sum = this.n = 0;
      if (this.i === 640) { this.port.postMessage(this.out.buffer, [this.out.buffer]); this.out = new Uint8Array(640); this.i = 0; }
    }
    return true;
  }
});`;
const RATE = 16_000;
/** The size of each µ-law sample, from -1 to 1. */
const LOUDNESS = Float32Array.from({ length: 256 }, (_, byte) => {
  const b = ~byte & 0xff, size = ((((b & 0x0f) << 3) + 0x84) << ((b & 0x70) >> 4)) - 0x84;
  return (b & 0x80 ? -size : size) / 32768;
});
const ears = new WeakMap<AudioContext, Promise<void>>();
function loadEar(ctx: AudioContext): Promise<void> {
  let loading = ears.get(ctx);
  if (!loading) {
    const url = URL.createObjectURL(new Blob([EAR], { type: "text/javascript" }));
    loading = ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
    ears.set(ctx, loading);
  }
  return loading;
}
/** Older browsers, and pages not opened over https, cannot hold an open line. */
export const canTalk = () => typeof WebSocket !== "undefined" && typeof AudioWorkletNode !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);

/** Plays the pieces of a line one after another without a gap, and says when a line has been heard to its end. */
class Mouth {
  readonly out: GainNode;
  private until = 0;
  private playing = new Set<AudioBufferSourceNode>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(private readonly ctx: AudioContext) { this.out = ctx.createGain(); this.out.connect(ctx.destination); }
  play(samples: ArrayBuffer, heard: (() => void) | null): void {
    const sound = new Uint8Array(samples);
    this.until = Math.max(this.until, this.ctx.currentTime + 0.03);
    if (sound.length) {
      const buffer = this.ctx.createBuffer(1, sound.length, RATE), to = buffer.getChannelData(0);
      for (let i = 0; i < sound.length; i++) to[i] = LOUDNESS[sound[i]!]!;
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.out);
      source.onended = () => { this.playing.delete(source); source.disconnect(); };
      source.start(this.until);
      this.playing.add(source);
      this.until += buffer.duration;
    }
    if (heard) this.timer = setTimeout(heard, (this.until - this.ctx.currentTime) * 1000);
  }
  clear(): void {
    clearTimeout(this.timer);
    for (const source of this.playing) source.stop();
    this.playing.clear();
    this.until = 0;
  }
}

interface State { mode: PhoneMode; line: string | null; alerts: StoredAlert[]; /** The open line could not be reached at all, so the page should take turns instead. */ unusable: boolean }
const EMPTY: State = { mode: "idle", line: null, alerts: [], unusable: false };

/** A call over an open line: the companion hears the whole time, and stops when talked over. The server is apps/server/src/talk.ts. */
export function useTalk(parentId: string) {
  const [state, setState] = useState<State>(EMPTY);
  const close = useRef<((mode: PhoneMode) => void) | null>(null);
  const starting = useRef(false);

  const start = useCallback(async () => {
    if (starting.current || close.current) return;
    starting.current = true;
    hush();
    const ctx = unlockAudio(); // inside the tap, or the browser keeps it silent
    setState({ ...EMPTY, mode: "wait" });
    let stream: MediaStream | null = null;
    try {
      const [microphone] = await Promise.all([openMicrophone().then((s) => (stream = s)), loadEar(ctx)]);
      const source = ctx.createMediaStreamSource(microphone), ear = new AudioWorkletNode(ctx, "ear", { numberOfOutputs: 1 });
      const mouth = new Mouth(ctx), sounds = ctx.createGain(), silent = ctx.createGain();
      silent.gain.value = 0;
      source.connect(ear).connect(silent).connect(ctx.destination); // a node leading nowhere may never run
      source.connect(sounds); mouth.out.connect(sounds);
      const stopMeter = meter(sounds, ctx);
      const ws = new WebSocket(`${location.origin.replace(/^http/, "ws")}/api/parents/${parentId}/talk`);
      ws.binaryType = "arraybuffer";
      let begun = false, next: { name: string | null } | null = null;
      const finish = close.current = (mode) => {
        close.current = null;
        mouth.clear();
        stopMeter();
        ear.port.onmessage = null;
        for (const node of [source, ear, silent, sounds, mouth.out]) node.disconnect();
        for (const track of microphone.getTracks()) track.stop();
        ws.onmessage = ws.onclose = null;
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "end" }));
        else ws.close();
        setState((s) => ({ ...s, mode, unusable: !begun && mode === "trouble" }));
        void refreshAll();
      };
      ear.port.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => { if (ws.readyState === WebSocket.OPEN) ws.send(data); };
      ws.onclose = () => finish("trouble");
      ws.onmessage = ({ data }: MessageEvent<string | ArrayBuffer>) => {
        if (typeof data !== "string") {
          const piece = next;
          next = null;
          if (!piece) return;
          const { name } = piece;
          mouth.play(data, name === null ? null : () => {
            ws.send(JSON.stringify({ type: "played", name }));
            setState((s) => (s.mode === "agent" ? { ...s, mode: "listening" } : s));
          });
          return;
        }
        const message = JSON.parse(data) as TalkMessage;
        switch (message.type) {
          case "line": begun = true; return setState((s) => ({ ...s, mode: "agent", line: message.text }));
          case "sound": next = message; return;
          case "thinking": return setState((s) => ({ ...s, mode: "wait" }));
          case "clear": mouth.clear(); return setState((s) => ({ ...s, mode: "listening" }));
          case "alerts": return setState((s) => ({ ...s, alerts: message.alerts }));
          case "ended": return finish("ended");
          case "failed": return finish("trouble");
        }
      };
    } catch (error) {
      for (const track of (stream as MediaStream | null)?.getTracks() ?? []) track.stop();
      // A blocked microphone is the person's to allow. Anything else is this browser's, and taking turns may still work.
      setState({ ...EMPTY, mode: error instanceof ListenError ? "deaf" : "trouble", unusable: !(error instanceof ListenError) });
    } finally { starting.current = false; }
  }, [parentId]);

  const end = useCallback(() => close.current?.("ended"), []);
  useEffect(() => () => close.current?.("ended"), []);
  return { ...state, start, end };
}
