import type { LanguageId } from "@haalchaal/sarvam/languages";
import type { Speech } from "@haalchaal/sarvam/types";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, useStatus } from "../api.ts";
import { hush, play, SoundError, unlockAudio } from "./audio.ts";
import { silentNote } from "./voice.ts";

const reason = (e: unknown) => (e instanceof ApiError || e instanceof SoundError ? e.message : "This could not be played.");

/** One sound at a time on a page. Each button has a key, and pressing the one that is playing stops it. */
export function useSound() {
  const demo = useStatus().data?.mode === "demo";
  const running = useRef<AbortController | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [note, setNote] = useState<{ key: string; text: string } | null>(null);
  useEffect(() => () => running.current?.abort(), []);

  const start = useCallback(async (key: string, work: (signal: AbortSignal) => Promise<string | null>) => {
    const again = running.current && !running.current.signal.aborted && playing === key;
    running.current?.abort();
    if (again) { setPlaying(null); return; }
    unlockAudio();
    const own = running.current = new AbortController();
    setPlaying(key); setNote(null);
    let text: string | null = null;
    try { text = await work(own.signal); } catch (e) { text = reason(e); }
    if (running.current !== own || own.signal.aborted) return;
    running.current = null;
    setPlaying(null);
    if (text) setNote({ key, text });
  }, [playing]);

  /** Bulbul's voice, or the browser's own in Demo Mode. */
  const speak = (key: string, fetchSpeech: () => Promise<{ audio: Speech }>, line: { text: string; code: string; language: LanguageId; what: "line" | "story" }) =>
    start(key, async (signal) => silentNote(await play((await fetchSpeech()).audio, line.text, line.code, signal), line.language, line.what, demo));

  /** What the parent said into the microphone, one recording after another. */
  const recordings = (key: string, turnIds: number[]) => start(key, async (signal) => {
    hush();
    for (const id of turnIds) {
      if (signal.aborted) return null;
      if (!await playRecording(`/api/turns/${id}/audio`, signal)) return "This recording could not be played.";
    }
    return null;
  });

  return { playing, noteFor: (key: string) => (note?.key === key ? note.text : null), speak, recordings };
}
export type Sound = ReturnType<typeof useSound>;

function playRecording(url: string, signal: AbortSignal): Promise<boolean> {
  return new Promise((done) => {
    const audio = new Audio(url);
    const finish = (heard: boolean) => { signal.removeEventListener("abort", stop); audio.pause(); done(heard); };
    const stop = () => finish(true);
    signal.addEventListener("abort", stop, { once: true });
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);
    audio.play().catch(() => finish(signal.aborted));
  });
}
