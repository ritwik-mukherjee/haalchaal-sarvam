interface WavParts { header: Uint8Array; pcm: Uint8Array; byteRate: number; dataSizeAt: number }

function parseWav(bytes: Uint8Array): WavParts | null {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 44 || v.getUint32(0) !== 0x52494646 || v.getUint32(8) !== 0x57415645) return null; // "RIFF", "WAVE"
  let byteRate = 0;
  for (let at = 12; at + 8 <= bytes.length;) {
    const id = v.getUint32(at), size = v.getUint32(at + 4, true);
    if (id === 0x666d7420 && at + 20 <= bytes.length) byteRate = v.getUint32(at + 16, true); // "fmt "
    if (id === 0x64617461) { // "data"
      const start = at + 8;
      // A streamed WAV can declare 0 or 0xFFFFFFFF here, so the size is never trusted past the end of the file.
      const length = size === 0 || size > bytes.length - start ? bytes.length - start : size;
      return byteRate ? { header: bytes.subarray(0, start), pcm: bytes.subarray(start, start + length), byteRate, dataSizeAt: at + 4 } : null;
    }
    at += 8 + size + (size % 2);
  }
  return null;
}

/** Seconds of audio in a PCM WAV, or null if the bytes are not one. */
export function wavSeconds(bytes: Uint8Array): number | null {
  const wav = parseWav(bytes);
  return wav ? wav.pcm.length / wav.byteRate : null;
}

/** Joins PCM WAV clips in one format (same model, sample rate and codec) into one clip. */
export function joinWavs(clips: Uint8Array[]): Uint8Array {
  const parts = clips.map(parseWav).filter((p) => p !== null);
  const first = parts[0];
  if (!first || parts.length < clips.length || parts.some((p) => p.byteRate !== first.byteRate)) throw new Error("The clips are not PCM WAV in one format.");
  const pcmLength = parts.reduce((sum, p) => sum + p.pcm.length, 0);
  const out = new Uint8Array(first.header.length + pcmLength);
  out.set(first.header);
  let at = first.header.length;
  for (const { pcm } of parts) {
    out.set(pcm, at);
    at += pcm.length;
  }
  const v = new DataView(out.buffer);
  v.setUint32(4, out.length - 8, true);
  v.setUint32(first.dataSizeAt, pcmLength, true);
  return out;
}

/** The same for clips as Bulbul returns them. A single clip is passed through untouched. */
export function joinBase64Wavs(clips: string[]): string {
  return clips.length === 1 ? clips[0]! : Buffer.from(joinWavs(clips.map((clip) => Buffer.from(clip, "base64")))).toString("base64");
}

/** The bare samples of a PCM WAV and how many there are in a second. Mono, 16-bit. */
export function pcmOf(bytes: Uint8Array): { pcm: Uint8Array; sampleRate: number } | null {
  const wav = parseWav(bytes);
  return wav ? { pcm: wav.pcm, sampleRate: wav.byteRate / 2 } : null;
}

/** Puts a WAV header on mono 16-bit samples. */
export function wavOf(pcm: Uint8Array, sampleRate: number): Uint8Array {
  const out = new Uint8Array(44 + pcm.length), v = new DataView(out.buffer);
  const text = (at: number, s: string) => { for (let i = 0; i < s.length; i++) out[at + i] = s.charCodeAt(i); };
  text(0, "RIFF"); v.setUint32(4, 36 + pcm.length, true); text(8, "WAVEfmt "); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, "data"); v.setUint32(40, pcm.length, true);
  out.set(pcm, 44);
  return out;
}

/** The same 16-bit mono sound at another rate. Good enough for a phone line, which carries far less than either. */
export function resample(pcm: Uint8Array, from: number, to: number): Uint8Array {
  if (from === to) return pcm;
  const input = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength), last = Math.floor(pcm.length / 2) - 1;
  const out = new Uint8Array(Math.floor(((last + 1) * to) / from) * 2), output = new DataView(out.buffer);
  const sample = (i: number) => input.getInt16(Math.min(i, last) * 2, true);
  for (let i = 0; i < out.length / 2; i++) {
    const at = (i * from) / to, a = Math.floor(at);
    output.setInt16(i * 2, Math.round(sample(a) + (sample(a + 1) - sample(a)) * (at - a)), true);
  }
  return out;
}

/** 16-bit samples as phone sound (G.711 µ-law), half the size. At 16,000 samples a second a voice still sounds full. */
export function toMulaw(pcm: Uint8Array): Uint8Array {
  const input = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength), out = new Uint8Array(pcm.length >> 1);
  for (let i = 0; i < out.length; i++) {
    const s = input.getInt16(i * 2, true), size = Math.min(Math.abs(s), 32635) + 0x84, step = 31 - Math.clz32(size) - 7;
    out[i] = ~((s < 0 ? 0x80 : 0) | (step << 4) | ((size >> (step + 3)) & 0x0f)) & 0xff;
  }
  return out;
}

/** Phone sound (G.711 µ-law, one byte a sample) as 16-bit samples. A file header, if there is one, is skipped. */
export function fromMulaw(bytes: Uint8Array): Uint8Array {
  const sound = parseWav(bytes)?.pcm ?? bytes, out = new Uint8Array(sound.length * 2), v = new DataView(out.buffer);
  sound.forEach((byte, i) => {
    const b = ~byte & 0xff, size = ((((b & 0x0f) << 3) + 0x84) << ((b & 0x70) >> 4)) - 0x84;
    v.setInt16(i * 2, b & 0x80 ? -size : size, true);
  });
  return out;
}
