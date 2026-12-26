import { LANGUAGES } from "@haalchaal/sarvam/languages";
import type { Parent } from "@haalchaal/server/types";
import { BellRing, Ear, type LucideIcon, MessageCircle, Play, Scale } from "lucide-react";
import { Link } from "react-router";
import { cx } from "../lib/format.ts";
import { Kolam } from "./Kolam.tsx";
import { Button, buttonClass, Native, Notice } from "./ui.tsx";

const STEPS: { icon: LucideIcon; title: string; text: string; model: string }[] = [
  { icon: Ear, title: "It listens", text: "A daily check-in in the language she thinks in. She just talks.", model: "Saaras v4" },
  { icon: Scale, title: "It judges every line", text: "Is this an emergency? A missed tablet? A scam? Is she lonely? Asked after each thing she says.", model: "Sarvam Prism" },
  { icon: BellRing, title: "It tells you first", text: "If something is wrong, the alert is saved before the companion says another word.", model: "Your dashboard" },
  { icon: MessageCircle, title: "It answers with care", text: "Prism checks the reply before she hears it. Medical advice is swapped for a safe line.", model: "Sarvam 105B and Bulbul v4" },
];

/** What a visitor sees first. The moment on the right is quoted from a real Live Mode call, recorded on 26 December 2026. */
export function Landing({ parent, busy, ready, error, onStart }: { parent: Parent; busy: boolean; ready: boolean; error: string | null; onStart: () => void }) {
  return (
    <main className="mx-auto w-full max-w-[1400px]">
      <section className="on-dark relative overflow-hidden rounded-3xl bg-forest px-4 py-6 text-white min-[400px]:px-6 sm:px-10 sm:py-7 lg:px-14 lg:py-9">
        <Kolam columns={8} rows={9} className="pointer-events-none absolute -top-24 -right-40 h-[150%] w-auto text-saffron opacity-10" weight={0.08} />
        <div className="relative flex items-center justify-between gap-2">
          <p className="flex items-center gap-2.5 font-display text-xl sm:text-2xl"><Kolam columns={2} rows={3} className="h-9 w-auto text-saffron" weight={0.32} />HaalChaal</p>
          <Link to="/" className={cx(buttonClass("onDark"), "shrink-0 max-sm:!px-4")}><span><span className="max-sm:hidden">Open the d</span><span className="sm:hidden">D</span>ashboard</span></Link>
        </div>
        <div className="relative mt-10 grid grid-cols-1 items-center gap-x-14 gap-y-10 lg:mt-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div>
            <h1 className="text-4xl sm:text-5xl xl:text-6xl">Every Sunday I ask my mother how she is.</h1>
            <Native lang="hi-IN" className="mt-5 block font-display text-3xl text-saffron sm:text-4xl">“सब ठीक है, बेटा।”</Native>
            <p className="mt-1 text-xl">“Everything is fine, dear.”</p>
            <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-white/90">She lives alone in Pune. I live in London. HaalChaal checks in with her every day in her own language, hears what I would miss, and tells me when to call.</p>
            {error && <div className="mt-6"><Notice>{error}</Notice></div>}
            <Button kind="saffron" large className="mt-7" busy={busy} disabled={!ready} onClick={onStart}><Play className="size-5 fill-current" aria-hidden />Watch the tour</Button>
            <p className="mt-3 max-w-[46ch] text-white/85">Two minutes, with sound. Starting it restores the sample family and deletes anything you have added or changed. <Link to="/call" className="underline underline-offset-4">Keep my data and go to calls</Link></p>
          </div>
          <Moment name={parent.calledAs} />
        </div>
      </section>

      <section className="px-2 py-12 sm:px-10 lg:px-14">
        <h2 className="text-3xl sm:text-4xl">What happens when she speaks</h2>
        <ol className="mt-7 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, text, model }) => (
            <li key={title} className="border-t-2 border-terracotta pt-4">
              <Icon className="size-6 text-terracotta" aria-hidden />
              <h3 className="mt-3 text-2xl">{title}</h3>
              <p className="mt-1.5">{text}</p>
              <p className="mt-2 text-sm font-semibold text-terracotta">{model}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-3xl bg-saffron-wash px-6 py-9 sm:px-10 lg:px-14">
        <h2 className="text-3xl">In the language she thinks in</h2>
        <ul className="mt-5 flex flex-wrap items-baseline gap-x-8 gap-y-3">
          {Object.values(LANGUAGES).map((l) => <li key={l.id}><Native lang={l.code} className="font-display text-2xl">{l.native}</Native> <span className="text-sm text-soft">{l.label}</span></li>)}
        </ul>
      </section>

      <section className="px-2 py-14 text-center">
        <h2 className="text-3xl sm:text-4xl">It doesn't replace your call. It gives you a reason to make it.</h2>
        <p className="mx-auto mt-4 max-w-[60ch] text-balance text-soft">HaalChaal is not a medical device and doesn't diagnose. The family here is made up.</p>
      </section>
    </main>
  );
}

/** One turn of a call, as three beats: what she said, what Prism made of it, what the family sees. */
const Moment = ({ name }: { name: string }) => (
  <figure className="grid gap-3">
    <div className="rounded-2xl sm:mr-8 rounded-bl-sm bg-saffron-wash px-5 py-4 text-ink">
      <p className="text-sm font-semibold">{name}, on the call</p>
      <Native lang="hi-IN" className="mt-1 block font-display text-2xl">खड़ी होती हूँ तो चक्कर आ रहा है, आँखों के सामने अंधेरा सा हो जाता है।</Native>
      <p className="text-soft">When I stand up, I feel dizzy, and it gets dark in front of my eyes.</p>
    </div>
    <div className="flex items-center gap-5 sm:ml-8 rounded-2xl bg-critical px-5 py-3">
      <p className="font-display text-5xl leading-none sm:text-6xl tabular-nums">94%</p>
      <p className="leading-snug"><strong className="block text-lg font-semibold">Medical emergency</strong>Sarvam Prism, before any reply</p>
    </div>
    <div className="rounded-2xl bg-paper sm:ml-8 px-5 py-4 text-ink">
      <p className="font-display text-2xl text-critical">Call {name} now</p>
      <p>On my dashboard while she is still talking.</p>
    </div>
    <figcaption className="text-sm sm:ml-8 text-white/85">From a live call on Sarvam's models, 26 December 2026. {name}'s voice was played by Bulbul.</figcaption>
  </figure>
);
