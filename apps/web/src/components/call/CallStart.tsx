import { LANGUAGES } from "@haalchaal/sarvam/languages";
import type { Parent } from "@haalchaal/server/types";
import { Clapperboard, Mic, Play, Smartphone } from "lucide-react";
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router";
import { type ScenarioInfo, useParents, useScenarios } from "../../api.ts";
import { unlockAudio } from "../../lib/audio.ts";
import { cx } from "../../lib/format.ts";
import { FEATURED, TEASERS } from "../../lib/teasers.ts";
import type { Call } from "../../lib/useCall.ts";
import { useFocusOnMount } from "../../lib/useFocus.ts";
import { ParentWindow } from "../HomeWindow.tsx";
import { Kolam } from "../Kolam.tsx";
import { RingPhone } from "./RingPhone.tsx";
import { useParent } from "../Shell.tsx";
import { type Scene, StoryArt } from "../StoryArt.tsx";
import { Button, buttonClass, Loaded, Native, Notice } from "../ui.tsx";

/** Choosing another parent rebuilds this page, so the call that was asked for waits here until it has. */
let queued: string | null = null;

const Teaser = ({ s, className }: { s: ScenarioInfo; className?: string }) => {
  const line = TEASERS[s.id];
  return line ? <span className={cx("block", className)}><Native lang={LANGUAGES[s.language].code} className="block font-display !leading-snug">“{line.text}”</Native><span className="block text-[0.72em] leading-snug opacity-90">{line.english}</span></span> : null;
};
/** A picture for each ready-made call that has one. */
const SCENE: Record<string, Scene> = { "normal-morning": "tea", "monsoon-1972": "rain", "appa-same-question": "calendar", "aarav-message": "goal" };
const minutes = (s: ScenarioInfo) => (s.lines > 3 ? "About a minute" : "Under a minute");

export function CallStart({ demo, error, onStart, returning }: { demo: boolean; error: string | null; onStart: Call["start"]; /** True when a call has just ended here. */ returning: boolean }) {
  const { parent, choose } = useParent();
  const scenarios = useScenarios();
  const parents = useParents().data ?? [];
  const [search, setSearch] = useSearchParams();
  const title = useFocusOnMount<HTMLHeadingElement>(returning);
  const asked = search.get("play");

  const list = scenarios.data;
  useEffect(() => {
    const wanted = list?.find((s) => s.id === queued && s.parentId === parent.id);
    if (!wanted) return;
    const timer = setTimeout(() => { queued = null; void onStart(wanted); });
    return () => clearTimeout(timer);
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [list, parent.id]);

  const play = (s: ScenarioInfo) => {
    unlockAudio(); // this click is the only one there will be
    if (asked) setSearch({}, { replace: true });
    if (s.parentId === parent.id) return void onStart(s);
    queued = s.id;
    choose(s.parentId);
  };

  const wanted = asked && list?.find((s) => s.id === asked);
  if (wanted) return <PlayGate scenario={wanted} onPlay={() => play(wanted)} />;
  const microphone = <Microphone key="mic" parent={parent} demo={demo} lead={false} onStart={() => onStart(null)} />;
  return (
    <>
      <header className="mb-6 flex items-end justify-between gap-x-8 gap-y-4 max-lg:flex-col max-lg:items-start">
        <div>
          <h1 ref={title} tabIndex={-1} className="text-4xl outline-none sm:text-5xl">Check in with {parent.calledAs}</h1>
          <p className="mt-2 max-w-[44ch] text-lg text-soft">{demo ? "Play a ready-made call and watch Prism judge every line, or talk to the companion yourself." : "Talk to the companion yourself, or let Bulbul play a parent who Saaras has to understand."}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2.5 lg:flex-col">
          <Link to="/tour" className={buttonClass()}><Clapperboard className="size-5" aria-hidden />Watch the two-minute tour</Link>
          <Link to={`/p/${parent.id}`} className={buttonClass("secondary")}><Smartphone className="size-5" aria-hidden />Hand this screen to {parent.calledAs}</Link>
        </div>
      </header>
      {error && <div className="mb-5"><Notice>{error}</Notice></div>}
      <div className="space-y-6">
        {!demo && <RingPhone parent={parent} />}
        {!demo && microphone}
        <Loaded query={scenarios}>
          {(all) => {
            const lead = all.find((s) => s.id === FEATURED && s.parentId === parent.id) ?? all.find((s) => s.parentId === parent.id) ?? all[0]!;
            const rest = all.filter((s) => s !== lead).sort((a, b) => Number(b.parentId === parent.id) - Number(a.parentId === parent.id));
            return (
              <section aria-label="Ready-made calls">
                <Feature scenario={lead} parent={parent} onPlay={() => play(lead)} />
                <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                  {rest.map((s) => {
                    const other = s.parentId === parent.id ? null : parents.find((p) => p.id === s.parentId);
                    return (
                      <li key={s.id}>
                        <button type="button" onClick={() => play(s)} className="group flex h-full w-full items-stretch overflow-hidden rounded-2xl border border-line bg-paper text-left transition-colors hover:border-terracotta">
                          <span className="relative w-24 shrink-0 overflow-hidden sm:w-32"><StoryArt drawn scene={SCENE[s.id] ?? "tea"} className="absolute inset-0 size-full transition-transform duration-500 group-hover:scale-105" /><span className="absolute bottom-3 left-3 grid size-11 place-items-center rounded-full bg-paper text-terracotta shadow-md transition-colors group-hover:bg-terracotta group-hover:text-white"><Play className="size-5 translate-x-px fill-current" aria-hidden /></span></span>
                          <span className="min-w-0 p-4 sm:p-5">
                            <span className="block font-display text-xl leading-tight">{s.title}</span>
                            <span className="mt-0.5 block text-sm text-soft">{s.languageLabel}. {minutes(s)}{other && `, with ${other.calledAs} in ${other.city}`}</span>
                            <Teaser s={s} className="mt-2.5 text-lg text-ink" />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-3 text-sm text-soft">{demo ? "Demo Mode: the lines are scripted and your browser reads them aloud." : "Bulbul speaks the parent's lines, and Saaras has to understand them."}</p>
              </section>
            );
          }}
        </Loaded>
        {demo && microphone}
      </div>
    </>
  );
}

function Feature({ scenario: s, parent, onPlay }: { scenario: ScenarioInfo; parent: Parent; onPlay: () => void }) {
  return (
    <div className="on-dark relative dusk overflow-hidden rounded-3xl p-6 text-white sm:px-10 sm:py-10">
      <ParentWindow parent={parent} plain className="pointer-events-none absolute right-6 bottom-0 h-[94%] max-h-[29rem] w-auto max-xl:hidden" />
      <div className="relative xl:max-w-[calc(100%-17rem)]">
        <p className="font-semibold text-saffron">Start here. {minutes(s)}, in {s.languageLabel}</p>
        <h2 className="mt-1 max-w-[16ch] text-4xl sm:text-5xl">{s.title}</h2>
        <Teaser s={s} className="mt-3 text-2xl" />
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Button kind="saffron" large onClick={onPlay} aria-label={`Play this call: ${s.title}. ${s.languageLabel}.`}><Play className="size-5 fill-current" aria-hidden />Play this call</Button>
          <p className="text-white/90">{s.description}</p>
        </div>
      </div>
    </div>
  );
}

function Microphone({ parent, demo, lead, onStart }: { parent: Parent; demo: boolean; lead: boolean; onStart: () => void }) {
  const language = LANGUAGES[parent.language];
  return (
    <section className={cx("flex flex-wrap items-center gap-x-8 gap-y-4 rounded-3xl p-6", lead ? "on-dark dusk text-white sm:p-10" : "border border-line bg-paper")}>
      <div className="min-w-0 flex-1 basis-80">
        <h2 className={lead ? "text-4xl" : "text-2xl"}>Talk to the companion</h2>
        <p className={cx("mt-1", !lead && "text-soft")}>Speak as {parent.calledAs} would, in {language.label} <Native lang={language.code}>({language.native})</Native>. It listens, answers aloud, and Prism checks every turn.</p>
        {demo && <p className="mt-1 text-sm text-soft">In Demo Mode your browser does the listening and may send audio to its own speech service. Replies come from a small set of prepared lines.</p>}
      </div>
      <Button kind={lead ? "saffron" : "secondary"} large={lead} onClick={onStart}><Mic className="size-5" aria-hidden />Start a call</Button>
    </section>
  );
}

/** A link straight to one call. Browsers allow sound only after a click, so this is that click. */
function PlayGate({ scenario: s, onPlay }: { scenario: ScenarioInfo; onPlay: () => void }) {
  const button = useFocusOnMount<HTMLButtonElement>();
  return (
    <section className="on-dark relative grid min-h-[70dvh] place-items-center dusk overflow-hidden rounded-3xl p-8 text-center text-white">
      <Kolam columns={8} rows={9} className="pointer-events-none absolute inset-0 m-auto h-[130%] w-auto text-saffron opacity-12" weight={0.08} />
      <div className="relative max-w-2xl">
        <h1 className="text-4xl sm:text-5xl">{s.title}</h1>
        <Teaser s={s} className="mt-6 text-2xl" />
        <Button ref={button} kind="saffron" large className="mt-9 !px-12 !py-5 !text-2xl" onClick={onPlay}><Play className="size-6 fill-current" aria-hidden />Start</Button>
        <p className="mt-5 text-white/85">{minutes(s)}, in {s.languageLabel}. Turn your sound on.</p>
      </div>
    </section>
  );
}
