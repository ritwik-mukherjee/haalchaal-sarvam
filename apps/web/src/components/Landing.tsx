import { LANGUAGES, type LanguageId } from "@haalchaal/sarvam/languages";
import { parentUi } from "@haalchaal/sarvam/parent-ui";
import type { Parent } from "@haalchaal/server/types";
import { ArrowRight, BellRing, Check, Ear, type LucideIcon, MessageCircle, Phone, PhoneIncoming, Play, Scale } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { cx, time } from "../lib/format.ts";
import { TEASERS } from "../lib/teasers.ts";
import { useNow } from "../lib/useNow.ts";
import { TwoHomes } from "./HomeWindow.tsx";
import { Careful, OneCall, Questions, Sheet } from "./LandingDetail.tsx";
import { Kolam } from "./Kolam.tsx";
import { TwoWays } from "./TwoWays.tsx";
import { Button, buttonClass, Native, Notice } from "./ui.tsx";

const FINE = "सब ठीक है, बेटा।";
const WIDE = "mx-auto w-full max-w-[1240px] px-5 sm:px-8";

/** What a visitor sees first: two homes, what the parent says, what HaalChaal hears, and why it is worth ringing. */
export function Landing({ parent, busy, ready, error, onStart }: { parent: Parent; busy: boolean; ready: boolean; error: string | null; onStart: () => void }) {
  const now = useNow();
  const start = (kind: "saffron" | "onDark") => <Button kind={kind} large busy={busy} disabled={!ready} onClick={onStart}><Play className="size-5 fill-current" aria-hidden />Watch the tour</Button>;
  const phone = <a href="#try" className={buttonClass("saffron", true)}><PhoneIncoming className="size-5" aria-hidden />Get a call</a>;
  const scene = {
    now, says: FINE,
    mother: { timeZone: "Asia/Kolkata", label: `${parent.city}, ${time(now)}` },
    child: { timeZone: parent.childTimezone, label: `${parent.childCity}, ${time(now, parent.childTimezone)}` },
  };
  return (
    <>
      <header className="on-dark dusk relative overflow-hidden text-white">
        <nav aria-label="Main" className={cx(WIDE, "relative z-10 flex items-center gap-7 pt-5")}>
          <p className="mr-auto flex items-center gap-2.5 font-display text-2xl"><Kolam columns={2} rows={3} className="h-9 w-auto text-saffron" weight={0.32} />HaalChaal</p>
          <a href="#try" className="hover:underline max-md:hidden">Try it</a>
          <a href="#listen" className="hover:underline max-md:hidden">What it hears</a>
          <a href="#talk" className="hover:underline max-md:hidden">What you get</a>
          <a href="#languages" className="hover:underline max-md:hidden">Languages</a>
          <Link to="/" className={cx(buttonClass("onDark"), "shrink-0 max-sm:!px-4")}>Dashboard</Link>
        </nav>
        <div className="relative mx-auto grid max-w-[1500px] items-end lg:px-6 lg:pt-4 min-[1560px]:px-0 lg:[&>*]:col-start-1 lg:[&>*]:row-start-1">
          <div className="relative z-10 mx-auto max-w-[24rem] px-5 pt-7 text-center sm:max-w-[34rem] lg:max-w-[44%] lg:self-start lg:px-0 lg:pt-3 lg:pb-[min(7.5vw,7rem)]">
            <p lang="hi" className="painted inline-block text-[5rem] sm:text-[6.5rem] lg:text-[7.5vw] min-[1500px]:text-[6.6rem]">हालचाल</p>
            <p className="text-white/85"><em className="font-display">haal-chaal</em>, how you ask after someone's day</p>
            <h1 className="mt-5 text-[2.35rem] !leading-[1.12] sm:text-5xl lg:text-[4.2vw] min-[1500px]:text-[3.75rem]">Every Sunday I ask my mother how she is.</h1>
            <p className="mx-auto mt-4 max-w-[34ch] text-lg leading-relaxed text-white/90">“Everything is fine, dear.” So HaalChaal checks in with her every day, in her language, and tells me when to call.</p>
            {error && <div className="mt-5 text-left"><Notice>{error}</Notice></div>}
            <div className="mt-6 flex flex-wrap justify-center gap-2 max-sm:[&>*]:!px-5 sm:gap-3">{phone}{start("onDark")}</div>
            <p className="mx-auto mt-3 max-w-[44ch] text-sm text-balance text-white/85">The tour takes two minutes, with sound. It resets the sample family and deletes anything you added.</p>
          </div>
          <TwoHomes width={1400} {...scene} className="block w-full max-lg:hidden" />
          <TwoHomes width={780} big {...scene} className="mt-8 block w-full px-1 lg:hidden" />
        </div>
      </header>

      <main>
        <section id="try" className={cx(WIDE, "scroll-mt-0 pt-20 sm:pt-28")}>
          <div className="arrive mb-10 max-w-[46rem]">
            <h2 className="text-4xl sm:text-6xl">Pick up, and hear it yourself.</h2>
            <p className="mt-4 text-lg text-soft">Meena is HaalChaal's voice. You play {parent.calledAs}. Speak Hindi, or Hindi mixed with English.</p>
          </div>
          <TwoWays parent={parent} />
        </section>
        <Listen name={parent.calledAs} />
        <OneCall parent={parent} />
        <Talk parent={parent} />
        <Languages />
        <Careful parent={parent} />
        <Sheet />
        <Questions parent={parent} />
        <section className="on-dark dusk overflow-hidden pt-20 text-center text-white">
          <div className={cx(WIDE, "arrive")}>
            <h2 className="mx-auto max-w-[20ch] text-4xl sm:text-6xl">It doesn't replace your call. It gives you a reason to make it.</h2>
            <div className="mt-9 flex flex-wrap justify-center gap-3">{phone}{start("onDark")}<Link to="/" className={cx(buttonClass("onDark"), "!border-transparent text-lg underline underline-offset-4")}>Open the dashboard</Link></div>
            <p className="mx-auto mt-6 max-w-[56ch] text-balance text-white/85">HaalChaal is not a medical device and doesn't diagnose. The family on this page is made up.</p>
          </div>
          <p lang="hi" aria-hidden="true" className="painted mt-10 -mb-[0.28em] text-[25vw] whitespace-nowrap">हालचाल</p>
        </section>
      </main>
    </>
  );
}

const RISKS = [["Medical emergency", 0.5], ["Missed important medicine", 0.5], ["Upset or lonely", 0.65], ["Memory slip", 0.65], ["Family should hear soon", 0.6]] as const;
/** Three things said on one Live Mode call, recorded on 26 December 2026, with the numbers Prism gave to each. */
const HEARD: { text: string; english: string; p: number[]; tone: "calm" | "warn" | "now"; title: string; next: string }[] = [
  { text: "ठीक ही हूँ बेटा, आज सिर थोड़ा भारी लग रहा है।", english: "I'm fine, son, my head is feeling a bit heavy today.", p: [0.16, 0.03, 0.19, 0.04, 0.36], tone: "calm", title: "Worth a mention", next: "It goes in the daily summary." },
  { text: "अरे, BP की गोली तो भूल ही गई, सुबह से सफाई में लगी थी।", english: "Oh, I completely forgot the BP pill, I was busy cleaning since this morning.", p: [0.36, 0.97, 0.3, 0.24, 0.97], tone: "warn", title: "Important medicine missed", next: "Rohan's dashboard has the alert before the companion replies." },
  { text: "खड़ी होती हूँ तो चक्कर आ रहा है, आँखों के सामने अंधेरा सा हो जाता है।", english: "When I stand up, I feel dizzy, and it gets dark in front of my eyes.", p: [0.94, 0.97, 0.72, 0.27, 0.98], tone: "now", title: "Call Amma now", next: "She is told to stay seated. Rohan sees her words and whom to ring." },
];
const TONE = { calm: "bg-forest", warn: "bg-terracotta", now: "bg-critical" } as const;

const STEPS: { icon: LucideIcon; title: string; model: string }[] = [
  { icon: Ear, title: "Hears her language", model: "Saaras v4" },
  { icon: Scale, title: "Judges every line", model: "Sarvam Prism" },
  { icon: BellRing, title: "Saves the alert first", model: "Your dashboard" },
  { icon: MessageCircle, title: "Writes, then checks the reply", model: "Sarvam 105B and Prism" },
  { icon: Phone, title: "Says it warmly", model: "Bulbul v4" },
];

/** The visitor steps through the call. It moves on by itself twice, once, when it is first seen. */
function Listen({ name }: { name: string }) {
  const [at, setAt] = useState(0);
  const touched = useRef(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!box.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const seen = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      seen.disconnect();
      for (const step of [1, 2]) timers.push(setTimeout(() => { if (!touched.current) setAt(step); }, step * 2300));
    }, { threshold: 0.6 });
    seen.observe(box.current);
    return () => { seen.disconnect(); timers.forEach(clearTimeout); };
  }, []);
  const now = HEARD[at]!;
  return (
    <section id="listen" className={cx(WIDE, "scroll-mt-6 py-20 sm:py-28")}>
      <div className="arrive max-w-[44rem]">
        <h2 className="text-4xl sm:text-6xl">“I'm fine, son.”<br />Now hear the rest.</h2>
        <p className="mt-4 text-lg text-soft">Three things {name} said on one call. Choose a line to see what Sarvam Prism made of it.</p>
      </div>
      <div ref={box} className="mt-10 grid items-stretch gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <ol className="grid gap-3">
          {HEARD.map((l, i) => (
            <li key={l.text} className="grid">
              <button type="button" aria-pressed={i === at} onClick={() => { touched.current = true; setAt(i); }}
                className={cx("rounded-3xl rounded-bl-md border px-5 py-5 text-left transition-[background-color,border-color,box-shadow] duration-300 sm:px-7", i === at ? "border-ink bg-saffron-wash shadow-[0_18px_40px_-24px_rgb(31_47_41/0.5)]" : "border-line bg-paper hover:border-edge max-lg:py-3 max-lg:[&_.native]:text-xl max-lg:[&>span:last-child]:sr-only")}>
                <Native lang="hi-IN" className="block font-display text-2xl !leading-normal sm:text-[1.75rem]">{l.text}</Native>
                <span className="mt-1 block text-soft">{l.english}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="flex flex-col rounded-3xl border border-line bg-paper p-5 sm:p-7" aria-live="polite">
          <div className={cx("on-dark rounded-2xl px-6 py-5 text-white transition-colors duration-500", TONE[now.tone])}>
            <p className="font-display text-3xl sm:text-4xl">{now.title.replace("Amma", name)}</p>
            <p className="mt-1.5 text-white/95">{now.next}</p>
          </div>
          <ul className="mt-6 flex flex-1 flex-col justify-between gap-4">
            {RISKS.map(([label, line], i) => {
              const p = now.p[i]!, over = p >= line;
              return (
                <li key={label}>
                  <div className="flex items-baseline justify-between"><span className="font-semibold">{label}</span><span className={cx("font-display text-2xl leading-none tabular-nums", over && (i === 0 ? "text-critical" : "text-terracotta"))}>{Math.round(p * 100)}%</span></div>
                  <div className="relative mt-1.5 h-2.5 rounded-full bg-shell" aria-hidden="true">
                    <div className={cx("h-full rounded-full transition-[width,background-color] duration-700 ease-out", over ? (i === 0 ? "bg-critical" : "bg-terracotta") : "bg-forest")} style={{ width: `${p * 100}%` }} />
                    <span className="absolute -inset-y-1 w-0.5 bg-ink ring-2 ring-paper" style={{ left: `${line * 100}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-5 text-sm text-soft">The dark mark is the alert line. Real numbers from a live call on 26 December 2026, with {name}'s voice played by Bulbul.</p>
        </div>
      </div>
      <h3 className="sr-only">What happens each time she speaks</h3>
      <ol className="arrive mt-14 grid gap-x-6 gap-y-7 sm:grid-cols-3 lg:grid-cols-5">
        {STEPS.map(({ icon: Icon, title, model }, i) => (
          <li key={title} className="relative flex items-start gap-3.5 sm:block">
            {i < STEPS.length - 1 && <span className="absolute top-6 left-14 h-0.5 w-[calc(100%-3rem)] bg-saffron max-lg:hidden" aria-hidden />}
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-forest text-white"><Icon className="size-5" aria-hidden /></span>
            <span className="block sm:mt-3"><strong className="block leading-snug font-semibold">{title}</strong><span className="text-sm text-terracotta">{model}</span></span>
          </li>
        ))}
      </ol>
    </section>
  );
}

const Tile = ({ title, text, className, children }: { title: string; text: string; className?: string; children: ReactNode }) => (
  <li className={cx("arrive flex flex-col overflow-hidden rounded-3xl p-6 sm:p-8", className)}>
    <h3 className="text-2xl sm:text-3xl">{title}</h3>
    <p className="mt-1.5 max-w-[42ch] opacity-90">{text}</p>
    <div className="mt-auto pt-7">{children}</div>
  </li>
);

/** Most days nothing is wrong. These are what the app is for on those days. */
function Talk({ parent }: { parent: Parent }) {
  const goal = TEASERS["aarav-message"]!;
  return (
    <section id="talk" className="scroll-mt-0 bg-saffron-wash py-20 sm:py-28">
      <div className={WIDE}>
        <div className="arrive max-w-[44rem]">
          <h2 className="text-4xl sm:text-6xl">Most days, nothing is wrong. Ring anyway.</h2>
          <p className="mt-4 text-lg text-soft">What the sample family's calls left behind.</p>
        </div>
        <ul className="mt-10 grid gap-5 lg:grid-cols-6">
          <Tile className="border border-line bg-paper lg:col-span-4" title="You know what to ask" text="Three things she talked about, each with a way to begin. English letters too, if you can't read the script.">
            <Native lang="hi-IN" className="block font-display text-3xl !leading-snug sm:text-[2.6rem]">अम्मा, मंडई वाली मेथी की सब्ज़ी कैसी बनी?</Native>
            <p className="mt-2 text-lg text-terracotta">Amma, Mandai wali methi ki sabzi kaisi bani?</p>
            <p className="text-soft">Amma, how did the methi from Mandai turn out?</p>
          </Tile>
          <Tile className="on-dark bg-terracotta text-white lg:col-span-2" title="It counts your calls" text="Not the companion's. That is the number it is here to raise.">
            <div className="grid grid-cols-7 gap-2" aria-hidden="true">
              {Array.from({ length: 14 }, (_, i) => { const on = [2, 5, 7, 9, 11, 12].includes(i); return <span key={i} className={cx("grid aspect-square place-items-center rounded-full", on ? "bg-saffron text-ink" : "bg-white/15")}>{on && <Phone className="size-3.5 fill-current" />}</span>; })}
            </div>
          </Tile>
          <Tile className="on-dark relative bg-forest text-white lg:col-span-3" title="Her stories are kept" text="In her words, with the English beside them.">
            <Kolam columns={4} rows={5} className="pointer-events-none absolute -top-10 -right-12 h-80 w-auto text-saffron opacity-20" weight={0.13} />
            <p className="relative font-display text-7xl text-saffron sm:text-8xl">1974</p>
            <p className="relative mt-2 text-xl leading-relaxed"><Native lang="hi-IN" className="font-display">वापसी में petrol खत्म हो गया, और हम दोनों ने Deccan तक धक्का लगाया।</Native></p>
            <p className="relative mt-1 text-white/85">On the way back the petrol ran out, and the two of us pushed it all the way to Deccan.</p>
          </Tile>
          <Tile className="border border-line bg-paper lg:col-span-3" title="Messages go both ways" text="Type it in English. Thatha hears it in Tamil, and his answer comes back.">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-forest px-5 py-3 text-lg text-white">Thatha, I scored a goal!</p>
            <div className="mt-3 w-fit sm:max-w-[92%] rounded-2xl rounded-bl-sm bg-saffron-wash px-5 py-3">
              <Native lang="ta-IN" className="block font-display text-lg sm:text-xl">{goal.text}</Native><p className="text-soft">{goal.english}</p>
            </div>
          </Tile>
        </ul>
        <ul className="mt-9 flex flex-wrap gap-x-8 gap-y-2">
          {["Reads a prescription from a photo", "Notices pressure for money or an OTP", "Makes one page for the doctor", `One big button on ${parent.calledAs}'s phone`].map((t) => <li key={t} className="flex items-center gap-2"><Check className="size-4 text-terracotta" strokeWidth={3} aria-hidden />{t}</li>)}
        </ul>
      </div>
    </section>
  );
}

/** What the parent's own screen says while it waits for them to speak, in each language. */
function Languages() {
  const [id, setId] = useState<LanguageId>("marathi");
  const lang = LANGUAGES[id];
  return (
    <section id="languages" className={cx(WIDE, "scroll-mt-0 py-20 text-center sm:py-28")}>
      <div className="arrive">
        <h2 className="text-4xl sm:text-6xl">In the language she thinks in</h2>
        <div className="mt-10 grid min-h-40 place-items-center sm:min-h-48" aria-live="polite">
          <p key={id} className="rise"><Native lang={lang.code} className="font-display text-4xl !leading-normal text-terracotta sm:text-6xl lg:text-7xl">{parentUi(id, { address: "Amma", child: "Rohan" }).listening}</Native>
            <span className="mt-2 block text-lg text-soft">Go ahead, we're listening. ({lang.label})</span></p>
        </div>
        <div role="group" aria-label="Languages" className="mx-auto mt-6 flex max-w-[56rem] flex-wrap justify-center gap-2.5">
          {Object.values(LANGUAGES).map((l) => (
            <button key={l.id} type="button" aria-pressed={l.id === id} aria-label={l.label} onClick={() => setId(l.id)} className={cx("min-h-12 rounded-full border px-5 text-lg transition-colors", l.id === id ? "border-forest bg-forest text-white" : "border-edge bg-paper hover:border-ink")}>
              <Native lang={l.code} className="!leading-normal">{l.native}</Native>
            </button>
          ))}
        </div>
        <Link to="/call" className={cx(buttonClass("quiet"), "mt-8 text-lg")}>Try a call in any of them<ArrowRight className="size-5" aria-hidden /></Link>
      </div>
    </section>
  );
}
