import { LANGUAGES } from "@haalchaal/sarvam/languages";
import type { FamilyMessage, Parent } from "@haalchaal/server/types";
import { useMutation } from "@tanstack/react-query";
import { Check, Send } from "lucide-react";
import { type FormEvent, useState } from "react";
import { api, refreshAll, usePresets, useStatus } from "../api.ts";
import { messageStatus, pronouns } from "../lib/family.ts";
import { cx } from "../lib/format.ts";
import { langOf } from "../lib/script.ts";
import { useFocusOnChange } from "../lib/useFocus.ts";
import type { Sound } from "../lib/useSound.ts";
import { HearButton, SoundNote } from "./HearButton.tsx";
import { Button, Label, Native } from "./ui.tsx";

/** Words carried from the family into the next check-in, in the parent's language, and the answer carried back. */
export function Messages({ messages, parent, sound }: { messages: FamilyMessage[]; parent: Parent; sound: Sound }) {
  const demo = useStatus().data?.mode === "demo";
  const presets = usePresets(parent.id).data ?? [];
  const [sent, setSent] = useState<string | null>(null);
  const [draft, setDraft] = useState({ from: parent.childName, text: "" });
  const samples = demo && presets.length > 0 && (
    <div role="group" aria-label="Sample messages">
      <p className="text-soft">In Demo Mode, start from one of these:</p>
      <ul className="mt-1 divide-y divide-line border-y border-line">
        {presets.map((p) => {
          const on = draft.text.trim() === p.text;
          return (
            <li key={p.text}>
              <button type="button" aria-pressed={on} onClick={() => setDraft({ from: p.from, text: p.text })} className={cx("min-h-11 w-full py-2.5 text-left leading-snug hover:text-terracotta", on && "font-semibold text-terracotta")}>{p.text}</button>
            </li>
          );
        })}
      </ul>
    </div>
  );
  return (
    <section>
      <h2 className="text-3xl">Send word to {parent.calledAs}</h2>
      <p className="mt-1 max-w-[60ch] text-soft">The companion says it at the start of the next check-in, in {pronouns(parent.relation).their} language, and brings back the answer.</p>
      <div className="mt-4 grid items-start gap-x-8 gap-y-6 xl:grid-cols-2">
        <div className="space-y-6">
          <Composer parent={parent} draft={draft} setDraft={setDraft} presets={presets} demo={demo} onSent={(m) => setSent(m.id)} />
          {messages.length > 0 && samples}
        </div>
        <div className="space-y-6">
          <Thread messages={messages} parent={parent} sound={sound} sent={sent} />
          {!messages.length && samples}
        </div>
      </div>
    </section>
  );
}

const LANGUAGE_NAME = (parent: Parent) => (parent.language === "hinglish" ? "Hindi" : LANGUAGES[parent.language].label);

interface Draft { from: string; text: string }
function Composer({ parent, draft, setDraft, presets, demo, onSent }: { parent: Parent; draft: Draft; setDraft: (d: Draft) => void; presets: { text: string; spoken: string | null }[]; demo: boolean; onSent: (m: FamilyMessage) => void }) {
  const { from, text } = draft;
  const send = useMutation({
    mutationFn: () => api.sendMessage(parent.id, { from: from.trim(), text: text.trim() }),
    onSuccess: async (m) => { await refreshAll(); setDraft({ from, text: "" }); onSent(m); },
  });
  const known = presets.find((p) => p.text === text.trim())?.spoken ?? null;
  const language = LANGUAGE_NAME(parent);
  return (
    <form className="rounded-2xl border border-line bg-paper p-5" onSubmit={(e: FormEvent) => { e.preventDefault(); send.mutate(); }}>
      <Label label="Your message">
        <textarea className="field min-h-24" required maxLength={280} placeholder={`${parent.calledAs}, I was thinking of you.`} value={text} onChange={(e) => { send.reset(); setDraft({ from, text: e.target.value }); }} />
      </Label>
      <div aria-live="polite">
        {text.trim() && (known ? (
          <div className="mt-4 border-l-3 border-terracotta pl-4">
            <p className="text-sm text-soft">{parent.calledAs} will hear, in {language}:</p>
            <p><Native lang={langOf(known, parent.language)} className="font-display text-xl">{known}</Native></p>
          </div>
        ) : (
          <p className="mt-4 text-sm text-soft">{demo
            ? "Demo Mode can put only the samples into another language. Your own words are read out as you wrote them."
            : `Sarvam puts this into ${language} when you send it. You can read it, hear it and take it back until the next check-in.`}</p>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <Label label="From" className="min-w-32 flex-1"><input className="field" required maxLength={60} pattern=".*\S.*" title="Say who the message is from." value={from} onChange={(e) => setDraft({ from: e.target.value, text })} /></Label>
        <Button type="submit" busy={send.isPending}><Send className="size-4" aria-hidden />Send</Button>
      </div>
      {send.error && <p role="alert" className="mt-3 text-critical">{send.error.message}</p>}
    </form>
  );
}

const STEPS = ["waiting", "delivered", "answered"] as const;
const STEP_LABEL = { waiting: "Sent", delivered: "Read out", answered: "Answered" } as const;

function Thread({ messages, parent, sound, sent }: { messages: FamilyMessage[]; parent: Parent; sound: Sound; sent: string | null }) {
  const remove = useMutation({ mutationFn: (id: string) => api.removeMessage(parent.id, id), onSuccess: refreshAll });
  const list = useFocusOnChange<HTMLUListElement>(`${sent}/${remove.data ? remove.variables : ""}`);
  return (
    <ul ref={list} tabIndex={-1} aria-label={`Messages to ${parent.calledAs}`} className="space-y-5">
      {messages.length === 0 && <li className="border-l-3 border-line py-1 pl-4 text-soft">Nothing sent yet. A line about your day is plenty.</li>}
      {messages.slice(0, 3).map((m) => {
        const step = STEPS.indexOf(m.status), id = `message:${m.id}`;
        return (
          <li key={m.id} className={cx("border-l-3 pl-4", m.status === "waiting" ? "border-saffron" : "border-forest")}>
            <p><strong className="font-semibold">{m.from}:</strong> {m.text}</p>
            {m.spoken && <p className="mt-1"><Native lang={langOf(m.spoken, parent.language)}>{m.spoken}</Native></p>}
            {!m.spoken && m.status === "waiting" && <p className="mt-1 text-sm text-soft">Read out as it is written.</p>}
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              {STEPS.map((s, i) => <span key={s} className={cx("inline-flex items-center gap-1", i <= step ? "font-semibold text-forest" : "text-soft")}>{i <= step ? <Check className="size-4" strokeWidth={3} aria-hidden /> : <span className="size-2 rounded-full border border-edge" aria-hidden />}{STEP_LABEL[s]}<span className="sr-only">{i <= step ? "" : ", not yet"}</span></span>)}
            </p>
            <p className="text-sm text-soft">{messageStatus(m, parent.calledAs)}</p>
            {m.reply && (
              <blockquote className="mt-3 rounded-xl bg-paper p-4">
                <p className="text-sm text-soft">{parent.calledAs} said</p>
                <p><Native lang={langOf(m.reply.original, parent.language)} className="font-display text-xl">“{m.reply.original}”</Native></p>
                {m.reply.english && <p className="text-soft">{m.reply.english}</p>}
              </blockquote>
            )}
            {m.status === "waiting" && (
              <div className="mt-2 flex flex-wrap items-center gap-3">
                {m.spoken && <HearButton sound={sound} id={id} label={m.text} onPress={() => void sound.speak(id, () => api.speech(parent.id, m.spoken!), { text: m.spoken!, code: langOf(m.spoken!, parent.language), language: parent.language, what: "line" })}>Hear it</HearButton>}
                <Button kind="quiet" busy={remove.isPending} onClick={() => remove.mutate(m.id)}>Take it back</Button>
              </div>
            )}
            <SoundNote sound={sound} id={id} />
          </li>
        );
      })}
      {remove.error && <li role="alert" className="text-critical">{remove.error.message}</li>}
    </ul>
  );
}
