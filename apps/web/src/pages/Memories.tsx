import { LANGUAGES, TRANSLATE_TARGETS } from "@haalchaal/sarvam/languages";
import type { Memory } from "@haalchaal/server/types";
import { Square, Volume2 } from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { api, ApiError, useMemories, useStatus } from "../api.ts";
import { Kolam } from "../components/Kolam.tsx";
import { useParent } from "../components/Shell.tsx";
import { Button, buttonClass, Loaded, Native, PageTitle } from "../components/ui.tsx";
import { play, SoundError, unlockAudio } from "../lib/audio.ts";
import { cx, dayOf } from "../lib/format.ts";
import { silentNote } from "../lib/voice.ts";

const THEME = {
  childhood: { label: "Childhood", band: "bg-memory" }, recipe: { label: "Family recipe", band: "bg-terracotta" },
  family: { label: "Family", band: "bg-forest" }, festival: { label: "Festival", band: "bg-[#8a5a12]" },
  youth: { label: "Younger days", band: "bg-memory" }, work: { label: "Working life", band: "bg-[#5b4a78]" },
  place: { label: "A place", band: "bg-[#8a5a12]" }, other: { label: "A story", band: "bg-forest" },
} as const;

export function Memories() {
  const { parent } = useParent();
  /** Shared by every story, so starting one stops another, even while its audio is still being fetched. */
  const sound = useRef<AbortController | null>(null);
  useEffect(() => () => sound.current?.abort(), []);
  return (
    <>
      <PageTitle title={`${parent.calledAs}'s stories`}>When {parent.calledAs} shares a memory on a call, it is kept here in the original words, with a translation beside it.</PageTitle>
      <Loaded query={useMemories(parent.id)}>
        {(list) => (list.length ? <div className="space-y-7">{list.map((m) => <Story key={m.id} memory={m} sound={sound} />)}</div> : (
          <div className="rounded-3xl bg-paper p-8">
            <h2 className="text-2xl">No stories yet</h2>
            <p className="mt-1 mb-5 text-soft">Ask about a festival, a first job or a favourite dish on the next call.</p>
            <Link to="/call" className={buttonClass()}>Start a call</Link>
          </div>
        ))}
      </Loaded>
    </>
  );
}

function Story({ memory: m, sound }: { memory: Memory; sound: RefObject<AbortController | null> }) {
  const demo = useStatus().data?.mode === "demo";
  const theme = THEME[m.theme];
  const language = LANGUAGES[m.language];
  const [target, setTarget] = useState("en-IN");
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [soundNote, setSoundNote] = useState<string | null>(null);
  const translation = extra[target] ?? m.translations[target];

  const translate = async (code: string) => {
    setTarget(code); setError(null);
    if (extra[code] ?? m.translations[code]) return;
    setBusy(true);
    try {
      const { text } = await api.translateMemory(m.id, code);
      setExtra((all) => ({ ...all, [code]: text }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const listen = async () => {
    if (playing) { sound.current?.abort(); return; }
    unlockAudio();
    sound.current?.abort();
    const controller = new AbortController();
    sound.current = controller;
    setPlaying(true); setSoundNote(null);
    try {
      const { audio } = await api.memorySpeech(m.id);
      setSoundNote(silentNote(await play(audio, m.original, language.code, controller.signal), m.language, "story", demo));
    } catch (e) {
      if (!controller.signal.aborted) setSoundNote(e instanceof ApiError || e instanceof SoundError ? e.message : "This story could not be played.");
    } finally {
      setPlaying(false);
    }
  };

  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-paper md:grid md:grid-cols-[9.5rem_1fr]">
      <div className={cx("relative flex items-end justify-between gap-3 overflow-hidden p-5 text-white md:flex-col md:items-start", theme.band)}>
        <Kolam columns={3} rows={4} className="h-16 w-auto text-white/60 md:h-28" weight={0.16} />
        <div className="text-right md:text-left"><p className="font-display text-3xl">{m.era || dayOf(m.createdAt)}</p><p>{theme.label}</p></div>
      </div>
      <div className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 className="text-3xl">{m.title}</h2><p className="text-soft">Told in {language.label}, {dayOf(m.createdAt)}</p></div>
          <Button kind="secondary" onClick={listen} aria-pressed={playing}>{playing ? <><Square className="size-4 fill-current" aria-hidden />Stop</> : <><Volume2 className="size-5" aria-hidden />Listen</>}</Button>
        </div>
        {soundNote && <p role="status" className="mt-3 text-soft">{soundNote}</p>}
        <div className="mt-6 grid gap-8 lg:grid-cols-2">
          <Native lang={language.code} className="block font-display text-xl leading-[1.75]">{m.original}</Native>
          <div className="border-line max-lg:border-t max-lg:pt-6 lg:border-l lg:pl-8">
            <label className="flex items-center gap-2 text-soft">Translation
              <select className="field !w-auto" value={target} disabled={busy} onChange={(e) => void translate(e.target.value)}>
                {TRANSLATE_TARGETS.filter((t) => t.code !== language.code).map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}
              </select>
            </label>
            <div aria-live="polite" className="mt-3 text-lg leading-relaxed">
              {busy ? <p className="text-soft">Translating</p> : translation ? <p><Native lang={target}>{translation}</Native></p>
                : <p className="text-soft">{error ?? "Not translated yet."} {!error && <button type="button" className="font-semibold text-terracotta underline underline-offset-4" onClick={() => void translate(target)}>Translate now</button>}</p>}
            </div>
          </div>
        </div>
        {error && translation && <p role="alert" className="mt-4 text-critical">{error}</p>}
      </div>
    </article>
  );
}
