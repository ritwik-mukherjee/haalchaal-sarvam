import type { Speech } from "@haalchaal/sarvam/types";
import { browserCode, longestWait, MANNER, type Outcome, pickVoice, sentences, type Speaker, voiceGate } from "./voice.ts";

/** Shared 0 to 1 loudness that the visuals read on every frame. */
export const level = { value: 0 };

let context: AudioContext | null = null;
/** Must first run inside a click, or browsers keep audio muted. */
export function unlockAudio(): AudioContext {
  context ??= new AudioContext();
  // Safari adds "interrupted", after a phone call for example.
  if (context.state !== "running") void context.resume().catch(() => {});
  void loadVoices();
  return context;
}

/** Two soft notes for a new alert. Silent until something on the page has been clicked. */
export function chime(): void {
  if (context?.state !== "running") return;
  for (const [i, hz] of [659, 880].entries()) {
    const at = context.currentTime + i * 0.18;
    const note = context.createOscillator(), volume = context.createGain();
    note.frequency.value = hz;
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(0.12, at + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.6);
    note.connect(volume).connect(context.destination);
    note.start(at);
    note.stop(at + 0.65);
  }
}

export function meter(source: AudioNode, ctx: AudioContext): () => void {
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

export const pause = (ms: number, signal: AbortSignal) => new Promise<void>((done) => {
  if (signal.aborted) return done();
  const finish = () => { clearTimeout(timer); signal.removeEventListener("abort", finish); done(); };
  const timer = setTimeout(finish, ms);
  signal.addEventListener("abort", finish);
});

/** Its message is written for the person using the app. */
export class SoundError extends Error {}

async function playBulbul(base64: string, signal: AbortSignal): Promise<Outcome> {
  const ctx = unlockAudio();
  if (ctx.state !== "running") await Promise.race([ctx.resume().catch(() => {}), pause(1000, signal)]);
  if (signal.aborted) return "stopped";
  if ((ctx.state as string) !== "running") throw new SoundError("Sound is blocked in this tab. Click the page and try again.");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const buffer = await ctx.decodeAudioData(bytes.buffer);
  if (signal.aborted) return "stopped";
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  const stopMeter = meter(source, ctx);
  const over = new AbortController();
  const finish = () => over.abort();
  signal.addEventListener("abort", finish);
  source.onended = finish;
  source.start();
  // If the sound device stalls, "ended" never comes.
  await pause(buffer.duration * 1000 + 1500, over.signal);
  signal.removeEventListener("abort", finish);
  source.stop();
  source.disconnect();
  stopMeter();
  return signal.aborted ? "stopped" : "spoken";
}

let voices: Promise<void> | null = null;
/** Chrome fills its voice list only after the first ask. */
function loadVoices(): Promise<void> {
  return voices ??= new Promise((done) => {
    const synth = window.speechSynthesis;
    if (!synth || synth.getVoices().length) return done();
    synth.addEventListener("voiceschanged", () => done(), { once: true });
    setTimeout(done, 1000);
  });
}

/** Kept here because Chrome can drop onend for an utterance that nothing refers to. */
const speaking = new Set<SpeechSynthesisUtterance>();

/** Demo Mode's voice. Says so when the browser can't speak the language. */
async function playBrowserVoice(text: string, languageCode: string, who: Speaker, signal: AbortSignal): Promise<Outcome> {
  await loadVoices();
  if (signal.aborted) return "stopped";
  const synth = window.speechSynthesis;
  const picked = pickVoice(synth?.getVoices() ?? [], languageCode, who);
  if (!picked) return "no-voice";
  const { voice, borrowed } = picked;
  const started = performance.now();
  let frame = requestAnimationFrame(function pulse(now) {
    const t = (now - started) / 1000;
    level.value = 0.3 + 0.2 * Math.sin(t * 9) + 0.15 * Math.sin(t * 23);
    frame = requestAnimationFrame(pulse);
  });
  const silence = () => synth.cancel();
  signal.addEventListener("abort", silence, { once: true });
  try {
    for (const part of sentences(text)) {
      const over = new AbortController();
      let result: "ended" | "failed" | null = null;
      const utterance = new SpeechSynthesisUtterance(part);
      speaking.add(utterance);
      Object.assign(utterance, { voice, lang: voice.lang, ...MANNER[who] });
      utterance.onend = () => { result ??= "ended"; over.abort(); };
      utterance.onerror = () => { result ??= "failed"; over.abort(); };
      signal.addEventListener("abort", () => over.abort(), { once: true, signal: over.signal });
      synth.speak(utterance);
      await pause(longestWait(part), over.signal);
      if (signal.aborted) return "stopped";
      if ((result as string | null) === "failed") return "failed";
      if (!result) synth.cancel(); // it never said it had finished
    }
    return borrowed ? "borrowed" : "spoken";
  } finally {
    signal.removeEventListener("abort", silence);
    speaking.clear();
    cancelAnimationFrame(frame);
    level.value = 0;
  }
}

/** One voice at a time, everywhere in the app, and never while the microphone is open. */
let current: AbortController | null = null;
let microphone: Recorder | null = null;
/** True while a line is being spoken. */
export const isPlaying = () => current !== null;

/** Stops whatever is playing. */
export const hush = () => current?.abort();

/** Plays Bulbul's audio, or the browser's own voice when there is none. A new line stops the one before it. */
export async function play(speech: Speech | null, text: string, languageCode: string, signal: AbortSignal, who: Speaker = "companion"): Promise<Outcome> {
  if (signal.aborted) return "stopped";
  microphone?.cancel();
  current?.abort();
  const own = current = new AbortController();
  const follow = () => own.abort();
  signal.addEventListener("abort", follow, { once: true });
  try {
    return await (speech?.audioBase64 ? playBulbul(speech.audioBase64, own.signal) : playBrowserVoice(text, languageCode, who, own.signal));
  } finally {
    signal.removeEventListener("abort", follow);
    if (current === own) current = null;
  }
}

export interface Recording { audio: Blob; hint: string }
export interface Recorder { done: Promise<Recording>; stop: () => void; cancel: () => void }

const MAX_MS = 28_000; // Saaras REST accepts up to 30 seconds
const SILENCE_MS = 1_400; // older speakers pause mid-sentence, so wait, but a longer wait felt like nobody was there
const NOTHING_MS = 10_000;

/** In Demo Mode the browser does the listening, and Firefox can't. */
export const browserCanListen = () => Boolean(window.SpeechRecognition ?? window.webkitSpeechRecognition);

/** Browser speech recognition, used only in Demo Mode because there is no Saaras to hear the audio. */
function listenInBrowser(languageCode: string): { text: () => string; stop: () => Promise<void> } {
  const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (!Recognition) return { text: () => "", stop: async () => {} };
  const recognition = new Recognition();
  recognition.lang = browserCode(languageCode);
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

const MIC_PROBLEM: Record<string, string> = {
  NotAllowedError: "The microphone is blocked. Allow it in your browser's address bar, or type instead.",
  NotFoundError: "No microphone was found. You can type instead.",
  NotReadableError: "The microphone is in use by another app or failed to start. You can type instead.",
};

/** The microphone opened and nobody spoke, or it could not open at all. Only the first is worth trying again by itself. */
export class ListenError extends Error {
  constructor(message: string, readonly why: "silence" | "blocked") { super(message); }
}

const micProblem = (error: unknown) => new ListenError(MIC_PROBLEM[error instanceof DOMException ? error.name : ""] ?? "The microphone could not be opened. You can type instead.", "blocked");
/** The microphone for a whole call. */
export const openMicrophone = (): Promise<MediaStream> =>
  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).catch((error: unknown) => { throw micProblem(error); });

/** Records one turn. Stops on request, after a pause, or at Saaras's length limit. `onStop` runs as soon as it stops listening. */
export async function record(languageCode: string, useBrowserRecognition: boolean, onStop: () => void): Promise<Recorder> {
  if (!navigator.mediaDevices?.getUserMedia) throw new ListenError("This browser can't record audio. Type instead.", "blocked");
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (error) {
    throw micProblem(error);
  }
  const release = () => { for (const track of stream.getTracks()) track.stop(); };
  // A line may have started while the browser was asking for permission. It would be recorded as the parent's words.
  while (isPlaying()) await new Promise((done) => setTimeout(done, 100));
  try {
    return microphone = listen(stream, release, useBrowserRecognition ? listenInBrowser(languageCode) : null, onStop);
  } catch {
    release();
    throw new ListenError("This browser can't record audio. Type instead.", "blocked");
  }
}

function listen(stream: MediaStream, release: () => void, recognition: ReturnType<typeof listenInBrowser> | null, onStop: () => void): Recorder {
  const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  recorder.start();
  const ctx = unlockAudio();
  const source = ctx.createMediaStreamSource(stream);
  const stopMeter = meter(source, ctx);

  const started = performance.now();
  const isVoice = voiceGate();
  let lastSpeech = 0;
  let ending: "cancelled" | "nothing" | null = null;
  const stop = () => { if (recorder.state !== "inactive") recorder.stop(); };
  const watch = setInterval(() => {
    const now = performance.now();
    if (isVoice(level.value, now - started) || (!lastSpeech && recognition?.text())) lastSpeech = now;
    if (!lastSpeech && now - started > NOTHING_MS) { ending ??= "nothing"; stop(); }
    if (now - started > MAX_MS || (lastSpeech && now - lastSpeech > SILENCE_MS)) stop();
  }, 60);
  const done = new Promise<Recording>((resolve, reject) => {
    recorder.onstop = async () => {
      clearInterval(watch);
      stopMeter();
      source.disconnect();
      release();
      microphone = null;
      if (ending !== "cancelled") onStop();
      await recognition?.stop();
      if (ending === "cancelled") reject(new DOMException("Cancelled", "AbortError"));
      else if (ending === "nothing") reject(new ListenError("We didn't hear anything. Try again a little closer to the microphone, or type instead.", "silence"));
      else resolve({ audio: new Blob(chunks, { type: recorder.mimeType || "audio/webm" }), hint: recognition?.text() ?? "" });
    };
  });
  return { done, stop, cancel: () => { ending = "cancelled"; stop(); } };
}
