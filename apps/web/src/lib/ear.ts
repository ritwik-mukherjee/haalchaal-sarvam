/** Sends the microphone as µ-law, 16,000 samples a second, in pieces of 40 ms. It runs beside the page, so a busy page never drops a word.
 * It is text, because a worklet is loaded as a file of its own, so only its test ever checks it. */
export const EAR = `registerProcessor("ear", class extends AudioWorkletProcessor {
  at = 0; sum = 0; n = 0; i = 0; out = new Uint8Array(640);
  process(inputs) {
    const heard = inputs[0][0], step = sampleRate / 16000;
    if (heard) for (const s of heard) {
      this.sum += s; this.n++;
      if (++this.at < step) continue;
      this.at -= step;
      const v = Math.max(-1, Math.min(1, this.sum / this.n)) * 32767, size = Math.min(Math.abs(v) | 0, 32635) + 132, power = 24 - Math.clz32(size);
      this.out[this.i++] = ~((v < 0 ? 128 : 0) | (power << 4) | ((size >> (power + 3)) & 15));
      this.sum = this.n = 0;
      if (this.i === 640) { this.port.postMessage(this.out.buffer, [this.out.buffer]); this.out = new Uint8Array(640); this.i = 0; }
    }
    return true;
  }
});`;
