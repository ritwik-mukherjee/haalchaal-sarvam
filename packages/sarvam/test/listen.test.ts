import type { SarvamAIClient } from "sarvamai";
import { describe, expect, it, vi } from "vitest";
import { type ListenEvents, openListener } from "../src/listen.ts";
import { toMulaw } from "../src/wav.ts";

function fake() {
  const on: Record<string, (value: unknown) => void> = {};
  const socket = { readyState: 1, on: (event: string, fn: (value: unknown) => void) => { on[event] = fn; }, waitForOpen: async () => {}, close: vi.fn(), sendRealtimeAudioInput: vi.fn() };
  const connect = vi.fn<(options: Record<string, unknown>) => Promise<typeof socket>>(async () => socket);
  const events = { started: vi.fn(), hearing: vi.fn(), said: vi.fn(), lost: vi.fn() } satisfies ListenEvents;
  return { sdk: { speechToTextRealtimeStreaming: { connect } } as unknown as SarvamAIClient, on, socket, connect, events };
}

describe("listening to a phone call", () => {
  it("asks for raw phone sound, with the family's names, and Odia by the name this endpoint knows", async () => {
    const { sdk, connect, events, socket } = fake();
    const ear = await openListener(sdk, "key", { language: "odia", sampleRate: 8000, keyterms: ["Rohan"] }, events);
    expect(connect.mock.calls[0]![0]).toMatchObject({ model: "saaras:v4", language_code: "or-IN", encoding: "mulaw", sample_rate: "8000", endpointing: "vad", keyterms: '["Rohan"]' });
    ear.hear(Uint8Array.of(1, 2));
    expect(socket.sendRealtimeAudioInput).toHaveBeenCalledWith({ event: "audio_input", audio: Buffer.from(toMulaw(Uint8Array.of(1, 2))).toString("base64") }); // one byte for the two
  });

  it("passes on words as they come, and says once when it can hear no more", async () => {
    const { sdk, on, events, socket } = fake();
    const ear = await openListener(sdk, "key", { language: "hindi", sampleRate: 16000 }, events);
    on.message!({ event: "vad.speech_start" });
    on.message!({ event: "transcript.partial", text: " रुको " });
    on.message!({ event: "transcript.final", text: "रुको ज़रा " });
    expect([events.started.mock.calls.length, events.hearing.mock.calls[0], events.said.mock.calls[0]]).toEqual([1, ["रुको"], ["रुको ज़रा", 0]]);
    on.message!({ event: "error", is_fatal: false, message: "slow" });
    expect(events.lost).not.toHaveBeenCalled();
    on.message!({ event: "error", is_fatal: true, message: "gone" });
    on.message!({ event: "transcript.final", text: "late" });
    expect(events.lost.mock.calls).toEqual([["gone"]]);
    expect(events.said).toHaveBeenCalledTimes(1);
    ear.hear(Uint8Array.of(1, 2));
    expect(socket.sendRealtimeAudioInput).not.toHaveBeenCalled();
  });
});
