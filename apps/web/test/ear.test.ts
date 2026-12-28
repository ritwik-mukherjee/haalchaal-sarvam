import { runInNewContext } from "node:vm";
import { fromMulaw } from "@haalchaal/sarvam";
import { describe, expect, it } from "vitest";
import { EAR } from "../src/lib/ear.ts";

/** Runs the microphone's code as a browser would, on a 440 Hz tone. */
function hear(sampleRate: number, seconds: number, loudness = 0.5): Int16Array {
  const pieces: Uint8Array[] = [];
  let Ear!: new () => { process(inputs: Float32Array[][]): boolean };
  class AudioWorkletProcessor { port = { postMessage: (piece: ArrayBuffer) => pieces.push(new Uint8Array(piece).slice()) }; }
  runInNewContext(EAR, { sampleRate, AudioWorkletProcessor, registerProcessor: (_: string, c: typeof Ear) => { Ear = c; }, Math, Uint8Array });
  const ear = new Ear();
  for (let at = 0; at < sampleRate * seconds; at += 128) {
    expect(ear.process([[Float32Array.from({ length: 128 }, (_, i) => loudness * Math.sin((2 * Math.PI * 440 * (at + i)) / sampleRate))]])).toBe(true);
  }
  expect(ear.process([[]])).toBe(true); // no microphone for a moment
  expect(pieces.every((p) => p.length === 640)).toBe(true);
  return new Int16Array(fromMulaw(Buffer.concat(pieces)).slice().buffer);
}

describe("the microphone of a browser call", () => {
  it.each([48_000, 44_100, 16_000])("from %i samples a second, sends the same tone at 16,000", (rate) => {
    const heard = hear(rate, 1);
    expect(Math.abs(heard.length - 16_000)).toBeLessThanOrEqual(640);
    const peak = heard.reduce((most, s) => Math.max(most, Math.abs(s)), 0);
    expect(peak / 32_767).toBeGreaterThan(0.45); expect(peak / 32_767).toBeLessThan(0.55);
    let rises = 0;
    for (let i = 1; i < heard.length; i++) if (heard[i - 1]! < 0 && heard[i]! >= 0) rises++;
    expect(Math.abs(rises / (heard.length / 16_000) - 440)).toBeLessThan(8);
  });
  it("copes with silence and with shouting", () => {
    expect(hear(48_000, 0.2, 0).every((s) => Math.abs(s) < 10)).toBe(true);
    expect(hear(48_000, 0.2, 3).some((s) => s > 30_000)).toBe(true);
  });
});
