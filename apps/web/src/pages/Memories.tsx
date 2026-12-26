import { LANGUAGES, TRANSLATE_TARGETS } from "@haalchaal/sarvam/languages";
import type { Memory } from "@haalchaal/server/types";
import { useState } from "react";
import { Link } from "react-router";
import { api, useMemories, useStatus } from "../api.ts";
import { HearButton, SoundNote } from "../components/HearButton.tsx";
import { Kolam } from "../components/Kolam.tsx";
import { useParent } from "../components/Shell.tsx";
import { pictureOf, sceneOf, StoryArt } from "../components/StoryArt.tsx";
import { buttonClass, Loaded, Native, PageTitle } from "../components/ui.tsx";
import { cx, dayOf } from "../lib/format.ts";
import { type Sound, useSound } from "../lib/useSound.ts";

const THEME = {
  childhood: { label: "Childhood", band: "bg-[#6d4a1f]" }, recipe: { label: "Family recipe", band: "bg-terracotta" },
  family: { label: "Family", band: "bg-forest" }, festival: { label: "Festival", band: "bg-[#8a5a12]" },
  youth: { label: "Younger days", band: "bg-[#5b4a78]" }, work: { label: "Working life", band: "bg-[#5b4a78]" },
  place: { label: "A place", band: "bg-[#8a5a12]" }, other: { label: "A story", band: "bg-forest" },
} as const;

export function Memories() {
  const { parent } = useParent();
  const sound = useSound();
  return (
    <>
      <PageTitle title={`${parent.calledAs}'s stories`}>When {parent.calledAs} shares a memory on a call, it is kept here in the original words, with a translation.</PageTitle>
      <Loaded query={useMemories(parent.id)}>
        {(list) => (list.length ? <div className="space-y-7">{list.map((m) => <Story key={m.id} memory={m} calledAs={parent.calledAs} sound={sound} />)}</div> : (
          <div className="grid items-center gap-7 rounded-3xl border border-line bg-paper p-6 sm:grid-cols-[11rem_1fr] sm:p-8">
            <StoryArt scene="tea" className="aspect-square w-44 rounded-2xl" />
            <div><h2 className="text-2xl">No stories yet</h2>
            <p className="mt-1 mb-5 text-soft">Ask about a festival, a first job or a favourite dish on the next call.</p>
            <Link to="/call" className={buttonClass()}>Start a call</Link></div>
          </div>
        ))}
      </Loaded>
    </>
  );
}

function Story({ memory: m, calledAs, sound }: { memory: Memory; calledAs: string; sound: Sound }) {
  const demo = useStatus().data?.mode === "demo";
  const theme = THEME[m.theme];
  const scene = sceneOf(m);
  const language = LANGUAGES[m.language];
  const [target, setTarget] = useState("en-IN");
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const own = `own:${m.id}`, read = `read:${m.id}`, recorded = m.voiceTurnIds.length > 0;
  const translation = extra[target] ?? m.translations[target];

  const translate = async (code: string) => {
    if (busy) return;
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
  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-paper md:grid md:grid-cols-[15rem_1fr] xl:grid-cols-[19rem_1fr]">
      <div className={cx("flex flex-col text-white", theme.band)}>
        <StoryArt scene={scene} className="block aspect-[8/7] w-full md:aspect-[4/5]" />
        <div className="flex items-baseline justify-between gap-3 px-6 py-4 md:block"><p className={cx("font-display leading-none", m.era ? "text-5xl md:text-6xl" : "text-3xl")}>{m.era || dayOf(m.createdAt)}</p><p className="md:mt-1.5">{theme.label}</p></div>
        <div className="relative min-h-0 flex-1 overflow-hidden max-md:hidden"><Kolam columns={5} rows={7} className="absolute top-4 -right-10 h-80 w-auto text-white/25" weight={0.12} /></div>
      </div>
      <div className="p-6 sm:p-8">
        <div className="space-y-4">
          <div><h2 className="text-3xl sm:text-4xl">{m.title}</h2><p className="text-soft">Told in {language.label}, {dayOf(m.createdAt)}</p></div>
          <div>
            <div className="flex flex-wrap gap-2">
              {recorded && <HearButton sound={sound} id={own} label={m.title} kind="primary" onPress={() => void sound.recordings(own, m.voiceTurnIds)}>{`Hear ${calledAs} tell it`}</HearButton>}
              <HearButton sound={sound} id={read} label={m.title} onPress={() => void sound.speak(read, () => api.memorySpeech(m.id), { text: m.original, code: language.code, language: m.language, what: "story" })}>{recorded ? "Read aloud" : "Listen"}</HearButton>
            </div>
            <p className="mt-1.5 text-sm text-soft">{recorded && `${calledAs}'s own recording. `}{recorded ? "Read aloud by" : "Read by"} {demo ? "your browser's voice" : "Bulbul, Sarvam's voice"}{!recorded && `, not ${calledAs}'s own`}.</p>
          </div>
        </div>
        <SoundNote sound={sound} id={own} />
        <SoundNote sound={sound} id={read} />
        <div className="mt-6">
          <Native lang={language.code} className="block font-display text-2xl leading-[1.7]">{m.original}</Native>
          <div className="mt-6 min-w-0 border-t border-line pt-5">
            <label className="flex items-center gap-2 text-soft">Translation
              <select className="field max-w-60 min-w-0" value={target} aria-disabled={busy} onChange={(e) => void translate(e.target.value)}>
                {TRANSLATE_TARGETS.filter((t) => t.code !== language.code).map((t) => <option key={t.code} value={t.code}>{t.label}{demo && !(extra[t.code] ?? m.translations[t.code]) && " (needs a key)"}</option>)}
              </select>
            </label>
            <div aria-live="polite" className="mt-3 text-lg leading-relaxed">
              {busy ? <p className="text-soft">Translating</p> : translation ? <p><Native lang={target}>{translation}</Native></p>
                : <p className="text-soft">{error ?? "Not translated yet."} {!error && <button type="button" className="font-semibold text-terracotta underline underline-offset-4" onClick={() => void translate(target)}>Translate now</button>}</p>}
            </div>
          </div>
        </div>
        {pictureOf(scene) && <p className="mt-4 text-sm text-soft">The picture was made with AI. It is not a family photograph.</p>}
        {error && translation && <p role="alert" className="mt-4 text-critical">{error}</p>}
      </div>
    </article>
  );
}
