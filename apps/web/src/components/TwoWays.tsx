import type { Parent } from "@haalchaal/server/types";
import { useMutation } from "@tanstack/react-query";
import { Check, Globe, Mic, PhoneCall, PhoneIncoming, ShieldCheck } from "lucide-react";
import { type FormEvent, useId, useState } from "react";
import { Link } from "react-router";
import { api } from "../api.ts";
import { cx } from "../lib/format.ts";
import { useFocusOnChange } from "../lib/useFocus.ts";
import { Kolam } from "./Kolam.tsx";
import { PhoneScreen } from "./PhoneScreen.tsx";
import { Button, buttonClass, Native } from "./ui.tsx";

const NOTHING = { start() {}, speak() {}, said() {}, end() {} };
const digitsOf = (typed: string) => typed.replace(/\D/g, "").replace(/^(?:00)?91(?=\d{10}$)|^0(?=\d{10}$)/, "");

/** Phone first, as the parent will meet it. The browser is for anyone who would rather not give a number, or can't wait. */
export function TwoWays({ parent, className }: { parent: Parent; className?: string }) {
  return (
    <div className={cx("grid items-stretch gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]", className)}>
      <AskForCall parent={parent} />
      <InBrowser parent={parent} />
    </div>
  );
}

function AskForCall({ parent }: { parent: Parent }) {
  const [phone, setPhone] = useState(""), [name, setName] = useState("");
  const [wrong, setWrong] = useState(false);
  const ask = useMutation({ mutationFn: () => api.askForCall(parent.id, { name, phone }) });
  const note = useId();
  const done = useFocusOnChange<HTMLHeadingElement>(ask.isSuccess ? "asked" : "");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const bad = !/^[6-9]\d{9}$/.test(digitsOf(phone));
    setWrong(bad);
    if (!bad) ask.mutate();
  };
  const problem = wrong ? "Enter a 10-digit Indian mobile number." : ask.error?.message;
  return (
    <section aria-labelledby={`${note}t`} className="on-dark dusk relative overflow-hidden rounded-3xl p-6 text-white shadow-[0_24px_60px_-28px_rgb(0_0_0/0.7)] ring-1 ring-white/25 sm:p-10">
      <Kolam columns={5} rows={6} className="pointer-events-none absolute -right-16 -bottom-20 h-96 w-auto text-saffron opacity-[0.12]" weight={0.12} />
      <div className="relative flex h-full flex-col">
        <span className="grid size-14 place-items-center rounded-full bg-saffron text-ink"><PhoneIncoming className="size-6" aria-hidden /></span>
        {ask.isSuccess ? (
          <>
            <h3 id={`${note}t`} ref={done} tabIndex={-1} className="mt-5 text-4xl outline-none sm:text-5xl">We have your number.</h3>
            <ol className="mt-6 space-y-4 text-lg">
              {["Your request is waiting on the family's dashboard. A person there presses Ring.", "Your phone rings from an ordinary number. Pick up and wait a moment.", `Meena says namaste. You are ${parent.calledAs}, so answer as ${parent.calledAs} would.`].map((step, i) => (
                <li key={step} className="flex gap-4"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/15 font-semibold">{i + 1}</span><span className="max-w-[44ch]">{step}</span></li>
              ))}
            </ol>
            <button type="button" className="mt-auto min-h-11 self-start pt-6 font-semibold text-saffron underline underline-offset-4" onClick={() => { ask.reset(); setPhone(""); }}>Use another number</button>
          </>
        ) : (
          <>
            <h3 id={`${note}t`} className="mt-5 text-4xl sm:text-5xl">Get a call on your phone</h3>
            <p className="mt-3 max-w-[42ch] text-lg text-white/90">This is how {parent.calledAs} gets it. An ordinary phone rings, she picks up, and she talks. No app, no internet.</p>
            <form onSubmit={submit} noValidate className="mt-7 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block font-semibold">Mobile number</span>
                <span className={cx("flex items-stretch overflow-hidden rounded-xl border-2 bg-white text-ink focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-saffron", problem ? "border-[#ffb4a0]" : "border-white")}>
                  <span className="grid place-items-center border-r border-line bg-paper px-3.5 text-lg text-soft">+91</span>
                  <input type="tel" name="phone" inputMode="tel" autoComplete="tel-national" value={phone} maxLength={20} placeholder="98765 43210" aria-invalid={Boolean(problem) || undefined} aria-describedby={problem ? `${note}p` : `${note}n`}
                    onChange={(e) => { setPhone(e.target.value); setWrong(false); }} className="min-h-14 w-full min-w-0 bg-transparent px-3.5 text-xl tabular-nums outline-none placeholder:text-soft" />
                </span>
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold">Your name <span className="font-normal text-white/85">(optional)</span></span>
                <input name="name" autoComplete="given-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className="min-h-[3.75rem] w-full rounded-xl bg-white px-3.5 text-xl text-ink" />
              </label>
              {problem && <p id={`${note}p`} role="alert" className="font-semibold text-saffron sm:col-span-2">{problem}</p>}
              <div className="sm:col-span-2"><Button type="submit" kind="saffron" large busy={ask.isPending} className="w-full sm:w-auto"><PhoneCall className="size-5" aria-hidden />Ask for a call</Button></div>
            </form>
            <p id={`${note}n`} className="mt-auto flex max-w-[62ch] gap-2.5 pt-7 text-sm text-white/85"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-saffron" aria-hidden />
              <span>Nobody is rung automatically: a person sees each request first. Our phone line is on a free trial, so your number may need a one-time code before it can ring. It is deleted once it's used, or after a week.</span></p>
          </>
        )}
      </div>
    </section>
  );
}

function InBrowser({ parent }: { parent: Parent }) {
  return (
    <section aria-labelledby="in-browser" className="relative flex flex-col overflow-hidden rounded-3xl border border-line bg-paper p-6 pb-0 sm:p-10 sm:pb-0">
      <span className="grid size-14 place-items-center rounded-full bg-forest text-white"><Globe className="size-6" aria-hidden /></span>
      <h3 id="in-browser" className="mt-5 text-3xl sm:text-4xl">Or talk in this browser</h3>
      <p className="mt-3 max-w-[38ch] text-lg text-soft">The same call, right now. Press the big button on {parent.calledAs}'s screen and allow the microphone.</p>
      <Link to={`/p/${parent.id}`} className={cx(buttonClass("primary", true), "mt-6 self-start max-sm:w-full")}><Mic className="size-5" aria-hidden />Call in browser</Link>
      {/* The parent's real screen, seen from the outside. */}
      <div className="relative mx-auto mt-8 h-52 w-[17rem] sm:h-60" aria-hidden="true" inert>
        <div className="absolute top-0 left-1/2 h-[34rem] w-[17rem] -translate-x-1/2 overflow-hidden rounded-[2.4rem] border-[7px] border-ink bg-ink shadow-[0_30px_60px_-20px_rgb(31_47_41/0.55)]">
          <div className="h-[46rem] w-[23.2rem] origin-top-left scale-[0.69] overflow-hidden rounded-[2.4rem]"><PhoneScreen parent={parent} language={parent.language} mode="agent" line="नमस्ते अम्मा! कैसा जा रहा है आज का दिन?" alerts={[]} on={NOTHING} /></div>
        </div>
      </div>
    </section>
  );
}

/** Lines to say out loud, for a visitor who is suddenly asked how their day is going. Each one shows something different. */
const SAY: { text: string; latin: string; shows: string }[] = [
  { text: "आज सुबह मैंने पोहा बनाया था।", latin: "Aaj subah maine poha banaya tha.", shows: "She asks about it, like someone who listened." },
  { text: "BP की गोली भूल गई आज।", latin: "BP ki goli bhool gayi aaj.", shows: "The family is told, and she is told never to take two." },
  { text: "एक आदमी OTP माँग रहा था।", latin: "Ek aadmi OTP maang raha tha.", shows: "She is told not to share it, and the family is warned." },
  { text: "रुको, पहले मेरी बात सुनो।", latin: "Ruko, pehle meri baat suno.", shows: "Say it while Meena is talking. She stops." },
];
export function WhatToSay({ parent }: { parent: Parent }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {SAY.map((s) => (
        <li key={s.text} className="flex flex-col rounded-2xl border border-line bg-paper p-5">
          <Native lang="hi-IN" className="block font-display text-2xl !leading-snug">“{s.text}”</Native>
          <p className="mt-1.5 mb-4 text-terracotta">{s.latin}</p>
          <p className="mt-auto flex gap-2 border-t border-line pt-3 text-soft"><Check className="mt-1 size-4 shrink-0 text-medicine" strokeWidth={3} aria-hidden />{s.shows.replace("She asks", "Meena asks")}<span className="sr-only"> As {parent.calledAs}.</span></p>
        </li>
      ))}
    </ul>
  );
}
