import type { Parent } from "@haalchaal/server/types";
import { BookHeart, House, Lock, type LucideIcon, MapPin, Pill } from "lucide-react";
import { useEffect } from "react";
import { useParents } from "../api.ts";
import { Kolam } from "../components/Kolam.tsx";
import { ParentWindow } from "../components/HomeWindow.tsx";
import { TwoWays, WhatToSay } from "../components/TwoWays.tsx";
import { Loaded } from "../components/ui.tsx";
import { cx } from "../lib/format.ts";

const WIDE = "mx-auto w-full max-w-[1240px] px-5 sm:px-8";

/** The page to send to somebody who has never seen HaalChaal: get a call, or talk here. */
export function Try() {
  const parents = useParents();
  useEffect(() => { document.title = "Talk to Meena · HaalChaal"; }, []);
  return (
    <Loaded query={parents} fallback={(state) => <div className="grid min-h-dvh place-items-center p-4">{state}</div>}>
      {(list) => <TryPage parent={list.find((p) => p.id === "sunita") ?? list[0]!} />}
    </Loaded>
  );
}

function TryPage({ parent }: { parent: Parent }) {
  const about: { icon: LucideIcon; label: string; value: string }[] = [
    { icon: MapPin, label: "Lives in", value: `${parent.city}, India` },
    { icon: House, label: "Her child", value: `${parent.childName}, in ${parent.childCity}` },
    { icon: Pill, label: "Takes every day", value: "A BP tablet, after breakfast" },
    { icon: BookHeart, label: "Likes to talk about", value: "Cooking, and old stories" },
  ];
  return (
    <>
      <header className="on-dark dusk relative overflow-hidden text-white">
        <div className={cx(WIDE, "relative pt-6 pb-40 sm:pb-48")}>
          <p className="flex items-center gap-2.5 font-display text-2xl"><Kolam columns={2} rows={3} className="h-9 w-auto text-saffron" weight={0.32} />HaalChaal</p>
          <div className="mt-10 grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div>
              <p lang="hi" className="painted inline-block text-6xl sm:text-7xl">हालचाल</p>
              <h1 className="mt-5 max-w-[16ch] text-5xl !leading-[1.1] sm:text-7xl">Meena calls. You be {parent.calledAs}.</h1>
              <p className="mt-5 max-w-[48ch] text-lg leading-relaxed text-white/90 sm:text-xl">HaalChaal rings ageing parents every day to ask how they are, and tells their children when to call. Meena is its voice. Talk to her in Hindi, or in the Hindi and English you use at home.</p>
            </div>
            <ParentWindow parent={parent} plain className="pointer-events-none -mt-24 -mb-8 h-[29rem] w-auto justify-self-end max-lg:hidden" />
          </div>
        </div>
      </header>
      <main className="pb-20">
        <div className={cx(WIDE, "relative z-10 -mt-32 sm:-mt-40")}><TwoWays parent={parent} /></div>
        <section className={cx(WIDE, "mt-20")}>
          <h2 className="text-4xl sm:text-5xl">Who you are</h2>
          <dl className="mt-6 grid gap-px overflow-hidden rounded-3xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {about.map(({ icon: Icon, label, value }) => (
              <div key={label} className="bg-paper p-5 sm:p-6"><dt className="flex items-center gap-2 text-soft"><Icon className="size-5 text-terracotta" aria-hidden />{label}</dt><dd className="mt-1.5 font-display text-xl leading-snug">{value}</dd></div>
            ))}
          </dl>
          <p className="mt-3 text-soft">{parent.calledAs} and her family are made up, so you can say anything.</p>
        </section>
        <section className={cx(WIDE, "mt-16")}>
          <h2 className="mb-6 text-4xl sm:text-5xl">Not sure what to say?</h2>
          <WhatToSay parent={parent} />
        </section>
        <section className={cx(WIDE, "mt-16")}>
          <div className="flex gap-4 rounded-3xl bg-saffron-wash p-6 sm:p-8">
            <Lock className="mt-1 size-6 shrink-0 text-terracotta" aria-hidden />
            <div><h2 className="text-2xl">What happens to your voice</h2>
              <p className="mt-2 max-w-[70ch]">Meena is an AI, and this is a test. What you say goes to Sarvam AI to be understood, and the call is saved on the computer of the person who sent you here. Please don't share real health or bank details. HaalChaal is not a medical device.</p></div>
          </div>
        </section>
      </main>
    </>
  );
}
