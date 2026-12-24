import type { Speech } from "@haalchaal/sarvam/types";

/** Shared 0 to 1 loudness that the visuals read on every frame. */
export const level = { value: 0 };

let context: AudioContext | null = null;
/** Must first run inside a click, or browsers keep audio muted. */
export function unlockAudio(): AudioContext {
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
  return context;
}

function meter(source: AudioNode, ctx: AudioContext): () => void {
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  source.connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  let frame = 0;
  const tick = () => {
    analyser.getFloatTimeDomainData(samples);
    const rms = Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length);
    level.value = level.value * 0.6 + Math.min(1, rms * 6) * 0.4;
    frame = requestAnimationFrame(tick);
  };
  tick();
  return () => { cancelAnimationFrame(frame); analyser.disconnect(); level.value = 0; };
}

const pause = (ms: number, signal: AbortSignal) => new Promise<void>((done) => {
  if (signal.aborted) return done();
  const timer = setTimeout(done, ms);
  signal.addEventListener("abort", () => { clearTimeout(timer); done(); }, { once: true });
});
export { pause };

async function playBulbul(base64: string, signal: AbortSignal): Promise<void> {
  const ctx = unlockAudio();
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const buffer = await ctx.decodeAudioData(bytes.buffer);
  if (signal.aborted) return;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  const stopMeter = meter(source, ctx);
  await new Promise<void>((done) => {
    source.onended = () => done();
    signal.addEventListener("abort", () => source.stop(), { once: true });
    source.start();
  });
  stopMeter();
}

/** Demo Mode's voice. Falls back to a silent, timed pause if the browser has no voice for the language. */
async function playBrowserVoice(text: string, languageCode: string, pitch: number, signal: AbortSignal): Promise<void> {
  const reading = Math.min(9000, 700 + text.length * 55);
  const synth = window.speechSynthesis;
  const prefix = languageCode.replace("od-", "or-").slice(0, 2);
  const voices = synth?.getVoices().filter((v) => v.lang.toLowerCase().startsWith(prefix)) ?? [];
  const started = performance.now();
  let frame = requestAnimationFrame(function pulse(now) {
    const t = (now - started) / 1000;
    level.value = 0.3 + 0.2 * Math.sin(t * 9) + 0.15 * Math.sin(t * 23);
    frame = requestAnimationFrame(pulse);
  });
  const end = new AbortController();
  const finish = () => end.abort();
  signal.addEventListener("abort", finish, { once: true });
  if (voices[0]) {
    const utterance = new SpeechSynthesisUtterance(text);
    Object.assign(utterance, { voice: voices[0], lang: voices[0].lang, rate: 0.92, pitch });
    utterance.onend = finish;
    utterance.onerror = finish;
    synth.speak(utterance);
    // Some browsers never fire onend, so never wait more than twice the reading time.
    await pause(reading * 2, end.signal);
    synth.cancel();
  } else {
    await pause(reading * 0.6, end.signal);
  }
  signal.removeEventListener("abort", finish);
  cancelAnimationFrame(frame);
  level.value = 0;
}

export async function play(speech: Speech | null, text: string, languageCode: string, signal: AbortSignal, pitch = 1): Promise<void> {
  if (signal.aborted) return;
  if (speech?.audioBase64) return playBulbul(speech.audioBase64, signal);
  return playBrowserVoice(text, languageCode, pitch, signal);
}

export interface Recording { audio: Blob; hint: string }
export interface Recorder { done: Promise<Recording>; stop: () => void; cancel: () => void }

const MAX_MS = 28_000; // Saaras REST accepts up to 30 seconds
const SILENCE_MS = 2_200; // older speakers pause mid-sentence, so wait
const SPEECH_LEVEL = 0.12;

/** Browser speech recognition, used only in Demo Mode because there is no Saaras to hear the audio. */
function listenInBrowser(languageCode: string): { text: () => string; stop: () => Promise<void> } {
  const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (!Recognition) return { text: () => "", stop: async () => {} };
  const recognition = new Recognition();
  recognition.lang = languageCode;
  recognition.continuous = true;
  recognition.interimResults = true;
  let heard = "";
  let ended = false;
  let onEnd = () => {};
  recognition.onresult = (event) => { heard = Array.from(event.results, (r) => r[0]!.transcript).join(" "); };
  recognition.onend = () => { ended = true; onEnd(); };
  recognition.onerror = () => { ended = true; onEnd(); };
  try { recognition.start(); } catch { ended = true; }
  return {
    text: () => heard.trim(),
    stop: () => new Promise((done) => {
      if (ended) return done();
      onEnd = done;
      setTimeout(done, 1200);
      recognition.stop();
    }),
  };
}

/** Records one turn. Stops on request, after a pause, or at Saaras's length limit. */
export async function record(languageCode: string, useBrowserRecognition: boolean): Promise<Recorder> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser can't record audio. Type instead.");
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (error) {
    const denied = error instanceof DOMException && error.name === "NotAllowedError";
    throw new Error(denied ? "The microphone is blocked. Allow it in your browser's address bar, or type instead." : "No microphone was found. You can type instead.");
  }
  const ctx = unlockAudio();
  const source = ctx.createMediaStreamSource(stream);
  const stopMeter = meter(source, ctx);
  const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
  const recognition = useBrowserRecognition ? listenInBrowser(languageCode) : null;
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };

  const started = performance.now();
  let lastSpeech = 0;
  const watch = setInterval(() => {
    const now = performance.now();
    if (level.value > SPEECH_LEVEL) lastSpeech = now;
    if (now - started > MAX_MS || (lastSpeech && now - lastSpeech > SILENCE_MS)) stop();
  }, 120);
  const stop = () => { if (recorder.state !== "inactive") recorder.stop(); };
  let cancelled = false;
  const done = new Promise<Recording>((resolve, reject) => {
    recorder.onstop = async () => {
      clearInterval(watch);
      stopMeter();
      source.disconnect();
      for (const track of stream.getTracks()) track.stop();
      await recognition?.stop();
      if (cancelled) reject(new DOMException("Cancelled", "AbortError"));
      else resolve({ audio: new Blob(chunks, { type: recorder.mimeType || "audio/webm" }), hint: recognition?.text() ?? "" });
    };
  });
  recorder.start();
  return { done, stop, cancel: () => { cancelled = true; stop(); } };
}
