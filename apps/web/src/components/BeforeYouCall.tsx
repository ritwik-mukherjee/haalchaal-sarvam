import type { Ask, Parent, TalkingPoint } from "@haalchaal/server/types";
import { useMutation } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useState } from "react";
import { api, refreshAll } from "../api.ts";
import { pronouns } from "../lib/family.ts";
import { capital, dayOf } from "../lib/format.ts";
import { langOf } from "../lib/script.ts";
import { useFocusOnChange } from "../lib/useFocus.ts";
import type { Sound } from "../lib/useSound.ts";
import { HearButton, SoundNote } from "./HearButton.tsx";
import { Button, Native } from "./ui.tsx";

/** What the parent spoke of, each with a way to begin, in words the child can say aloud. */
export function BeforeYouCall({ points, parent, sound }: { points: TalkingPoint[]; parent: Parent; sound: Sound }) {
  if (!points.length) return null;
  return (
    <section className="rounded-2xl border border-line bg-paper px-5 pt-5 sm:px-7 sm:pt-6">
      <h2 className="text-3xl">Before you call</h2>
      <p className="mt-1 text-soft">From what {parent.calledAs} said, with a way to begin.</p>
      <ul className="mt-4 divide-y divide-line border-t border-line">
        {points.map((p) => <Point key={p.topic} point={p} parent={parent} sound={sound} />)}
      </ul>
    </section>
  );
}

function Point({ point: { topic, why, opener }, parent, sound }: { point: TalkingPoint; parent: Parent; sound: Sound }) {
  const id = `point:${topic}`;
  const lang = opener ? langOf(opener.original, parent.language) : "";
  return (
    <li className="py-6 first:[&_.native]:text-3xl">
      <h3 className="font-sans font-semibold">{topic}</h3>
      <p className="text-soft">{why}</p>
      {opener && (
        <>
          <div className="mt-3 flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
            <div className="min-w-0 flex-1 basis-64">
              <p><Native lang={lang} className="font-display text-2xl">{opener.original}</Native></p>
              {opener.latin && <p className="mt-1 text-terracotta">{opener.latin}</p>}
              {opener.english && <p className="mt-0.5 text-soft">{opener.english}</p>}
            </div>
            <HearButton sound={sound} id={id} label={topic} onPress={() => void sound.speak(id, () => api.speech(parent.id, opener.original), { text: opener.original, code: lang, language: parent.language, what: "line" })}>Hear it</HearButton>
          </div>
          <SoundNote sound={sound} id={id} />
        </>
      )}
    </li>
  );
}

/** Small things the parent wished for. Each stays until someone has done it. */
export function Asks({ asks, parent }: { asks: Ask[]; parent: Parent }) {
  const { they, them, have } = pronouns(parent.relation);
  const [finished, setFinished] = useState<string | null>(null);
  const done = useMutation({ mutationFn: (ask: Ask) => api.askDone(ask.id), onSuccess: (_, ask) => { setFinished(ask.what); return refreshAll(); } });
  const said = useFocusOnChange<HTMLParagraphElement>(finished);
  if (!asks.length && !finished) return null;
  return (
    <section className="rounded-2xl bg-saffron-wash p-5">
      <h2 className="text-2xl">{capital(they)} asked for</h2>
      <p ref={said} tabIndex={-1} role="status" className={finished ? "mt-2" : "sr-only"}>{finished && <><Check className="mr-1.5 inline size-4" aria-hidden />Done: {finished}. Ask {them} about it when you ring.</>}</p>
      <ul className="divide-y divide-ink/15">
        {asks.map((a) => (
          <li key={a.id} className="py-4 last:pb-0">
            <h3 className="font-sans text-lg font-semibold">{a.what}</h3>
            <blockquote className="mt-1">
              <p><Native lang={langOf(a.quote.original, parent.language)}>“{a.quote.original}”</Native></p>
              {a.quote.english && <p className="text-soft">{a.quote.english}</p>}
            </blockquote>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button kind="secondary" busy={done.isPending && done.variables?.id === a.id} onClick={() => done.mutate(a)} aria-label={`Done: ${a.what}`}><Check className="size-4" aria-hidden />Done</Button>
              <span className="text-sm text-soft">Said on {dayOf(a.createdAt)}</span>
            </div>
          </li>
        ))}
      </ul>
      {!asks.length && <p className="mt-1 text-soft">{capital(they)} {have} no other wishes waiting.</p>}
      {done.error && <p role="alert" className="mt-2 text-critical">{done.error.message}</p>}
    </section>
  );
}
