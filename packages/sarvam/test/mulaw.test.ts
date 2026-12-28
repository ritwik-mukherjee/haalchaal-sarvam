import { describe, expect, it } from "vitest";
import { fromMulaw, toMulaw } from "../src/index.ts";

describe("µ-law", () => {
  it("halves the sound and gives it back within a few percent, from silence to the loudest", () => {
    const samples = Int16Array.from([0, 1, -1, 50, -50, 1000, -1000, 12_345, -12_345, 32_767, -32_768]);
    const small = toMulaw(new Uint8Array(samples.buffer)), back = new Int16Array(fromMulaw(small).slice().buffer);
    expect(small).toHaveLength(samples.length);
    samples.forEach((s, i) => expect(Math.abs(back[i]! - s), String(s)).toBeLessThanOrEqual(Math.max(8, Math.abs(s) * 0.04)));
  });
});
