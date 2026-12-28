import type { Parent } from "@haalchaal/server/types";
import { Ambulance, AudioLines, BellRing, FileText, HardDrive, type LucideIcon, MessagesSquare, PhoneCall, PhoneIncoming, Pill, ShieldAlert, UserRound } from "lucide-react";
import { Link } from "react-router";
import { useStatus } from "../api.ts";
import { cx, percent } from "../lib/format.ts";
import { ParentWindow } from "./HomeWindow.tsx";
import { buttonClass, Native } from "./ui.tsx";

const WIDE = "mx-auto w-full max-w-[1240px] px-5 sm:px-8";

/** One afternoon, from the ring to the child's own call. What happens in her house is on the left, and in his on the right. */
export function OneCall({ parent }: { parent: Parent }) {
  const { calledAs: her, childName: child } = parent;
  const steps: { at: string; side: "her" | "him"; icon: LucideIcon; title: string; text: string; quote?: [string, string] }[] = [
    { at: "2:00 pm", side: "her", icon: PhoneIncoming, title: `${her}'s phone rings`, text: "An ordinary call to an ordinary phone. She doesn't install, tap or charge anything." },
    { at: "2:01 pm", side: "her", icon: AudioLines, title: "They talk, both at once if they like", text: "Meena listens the whole time, even while she speaks. If she is talked over, she stops.", quote: ["रुको, पहले मेरी बात सुनो।", "Wait, listen to me first."] },
    { at: "2:03 pm", side: "him", icon: BellRing, title: "She mentions a missed tablet", text: `${child} has the alert before Meena has answered her. The call goes on.`, quote: ["अरे, BP की गोली तो भूल ही गई।", "Oh, I completely forgot the BP pill."] },
    { at: "2:03 pm", side: "her", icon: Pill, title: "Meena answers with care", text: "Don't take two together to catch up, she says. Ask the doctor about the one you missed." },
    { at: "2:08 pm", side: "him", icon: FileText, title: "The call is written up", text: "Medicines, meals, mood, anything she asked for, and three things worth asking about." },
    { at: "2:10 pm", side: "him", icon: PhoneCall, title: `${child} rings her`, text: "He already knows how she is, so they can talk about the methi from Mandai." },
  ];
  return (
    <section id="call" className="border-y border-line bg-paper py-20 sm:py-28">
      <div className={WIDE}>
        <div className="arrive grid items-end gap-6 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="max-w-[46rem]">
            <h2 className="text-4xl sm:text-6xl">Ten minutes on a weekday afternoon</h2>
            <p className="mt-4 text-lg text-soft">An example of one check-in, from the first ring to the call that matters.</p>
          </div>
          <ul className="flex gap-6 text-soft"><li className="flex items-center gap-2"><span className="size-3 rounded-full bg-terracotta" aria-hidden />At her end</li><li className="flex items-center gap-2"><span className="size-3 rounded-full bg-forest" aria-hidden />At his end</li></ul>
        </div>
        <ol className="relative mt-12 grid gap-4 lg:gap-0">
          <span className="absolute top-6 bottom-6 left-[1.45rem] w-0.5 bg-saffron lg:left-1/2 lg:-ml-px" aria-hidden />
          {steps.map(({ at, side, icon: Icon, title, text, quote }, i) => (
            <li key={title} className={cx("arrive relative pl-16 lg:grid lg:grid-cols-2 lg:pl-0", i > 0 && (steps[i - 1]!.side === side ? "lg:mt-4" : "lg:-mt-10"))}>
              <span className={cx("absolute top-4 left-0 z-10 grid size-12 place-items-center rounded-full text-white ring-6 ring-paper lg:left-1/2 lg:-ml-6", side === "her" ? "bg-terracotta" : "bg-forest")}><Icon className="size-5" aria-hidden /></span>
              <div className={cx("rounded-2xl border border-line bg-sand p-5 sm:p-6", side === "her" ? "lg:mr-14" : "lg:col-start-2 lg:ml-14")}>
                <p className="text-soft tabular-nums">{at}</p>
                <h3 className="mt-0.5 text-2xl">{title}</h3>
                <p className="mt-1.5 max-w-[52ch]">{text}</p>
                {quote && <p className="mt-3 border-l-3 border-saffron pl-3.5"><Native lang="hi-IN" className="font-display text-xl">“{quote[0]}”</Native><br /><span className="text-soft">{quote[1]}</span></p>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** The rules, each as the app really behaves. The numbers are read from the server that uses them. */
export function Careful({ parent }: { parent: Parent }) {
  const lines = useStatus().data?.thresholds;
  const her = parent.calledAs;
  const rules: { icon: LucideIcon; title: string; text: string }[] = [
    { icon: BellRing, title: "The alert comes first", text: "It is saved before the reply is written. If the reply then fails, the family still knows." },
    { icon: MessagesSquare, title: "Replies are checked too", text: "Prism reads what Meena is about to say. A reply that isn't safe is replaced before anyone hears it." },
    { icon: ShieldAlert, title: "Money and OTPs", text: `If someone is pressing ${her} for money or a code, she is told not to share it, and the family is warned.` },
    { icon: Ambulance, title: "108 and 112 are one tap away", text: `On her own screen, an emergency shows whom to ring. HaalChaal never calls an ambulance by itself.` },
    { icon: UserRound, title: "Meena never claims to be human", text: "She says what she is on the first call, and tells the truth to anyone who asks." },
    { icon: HardDrive, title: "Kept at home", text: "Calls are saved on your own computer. What she says goes to Sarvam to be understood. Recordings can be deleted in Settings." },
  ];
  const drawn = lines && [["Medical emergency", lines.emergency], ["Missed important medicine", lines.missedMedicine], ["Pressed for money or an OTP", lines.scam], ["Took too much medicine", lines.extraDose], ["Hurt or threatened", lines.mistreatment]] as const;
  return (
    <section id="careful" className="on-dark dusk scroll-mt-0 py-20 text-white sm:py-28">
      <div className={cx(WIDE, "grid gap-12 lg:grid-cols-[22rem_minmax(0,1fr)]")}>
        <div className="arrive">
          <h2 className="text-4xl sm:text-5xl">Someone's mother is on the line. So it is careful.</h2>
          {drawn && (
            <div className="mt-8 rounded-2xl bg-white/8 p-5">
              <h3 className="text-xl">Where Prism raises the alarm</h3>
              <ul className="mt-4 space-y-3.5">
                {drawn.map(([label, at]) => (
                  <li key={label}><span className="flex justify-between gap-4"><span>{label}</span><span className="tabular-nums">{percent(at)}</span></span>
                    <span className="relative mt-1.5 block h-2 rounded-full bg-gradient-to-r from-white/15 to-saffron" aria-hidden="true"><span className="absolute -inset-y-1 w-0.5 bg-white" style={{ left: `${at * 100}%` }} /></span></li>
                ))}
              </ul>
              <p className="mt-4 text-sm text-white/85">At this chance or higher, the family is told.</p>
            </div>
          )}
        </div>
        <ul className="grid gap-x-10 gap-y-9 sm:grid-cols-2">
          {rules.map(({ icon: Icon, title, text }) => (
            <li key={title} className="arrive border-t border-white/25 pt-5"><Icon className="size-7 text-saffron" aria-hidden /><h3 className="mt-3 text-2xl">{title}</h3><p className="mt-1.5 max-w-[44ch] text-white/90">{text}</p></li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const MODELS: [string, string, string][] = [
  ["Saaras v4", "Hears", "Understands 11 languages and Hindi mixed with English, and listens without a break during a call."],
  ["Sarvam Prism", "Judges", "Gives each risk a number after every line the parent says, and checks the reply."],
  ["Sarvam 105B", "Writes", "Finds the next thing to say, and writes up the call for the family."],
  ["Bulbul v4", "Speaks", "Meena's voice, one sentence at a time so there is less waiting."],
  ["Sarvam Vision", "Reads", "Turns a photo of a prescription into a medicine schedule, for you to confirm."],
  ["Mayura", "Translates", "Puts her words and yours side by side in both languages."],
];
export function Sheet() {
  return (
    <section id="models" className={cx(WIDE, "py-20 sm:py-28")}>
      <div className="arrive max-w-[44rem]"><h2 className="text-4xl sm:text-6xl">One phone call, and a Sarvam model for each job</h2></div>
      <dl className="mt-10 grid gap-x-10 md:grid-cols-2">
        {MODELS.map(([name, verb, does]) => (
          <div key={name} className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-4 border-t border-line py-5"><dt className="contents"><span className="font-display text-2xl text-terracotta">{verb}</span><span className="sr-only">: {name}</span></dt><dd><strong className="font-semibold">{name}</strong><br /><span className="text-soft">{does}</span></dd></div>
        ))}
      </dl>
    </section>
  );
}

export function Questions({ parent }: { parent: Parent }) {
  const her = parent.calledAs;
  const asked: [string, string][] = [
    [`Does ${her} need a smartphone?`, "No. Any phone that rings will do. If she has a smartphone or a tablet, there is also a screen with one big button."],
    ["Will she know it isn't a person?", "Yes. Meena says so once, on the very first call, and answers honestly whenever she is asked. After that she simply says her name and asks about the day."],
    ["Does it diagnose, or change her medicines?", "No. It repeats what she said, and tells you when to call. Questions about a dose go to her doctor."],
    ["Can it ring anyone today?", "It has rung a real phone through Exotel's free trial. The trial only rings numbers that were confirmed with a code first. The browser call has no such limit."],
    ["What if the internet drops?", "The call ends, and what was said until then is still written up. If the opening line can't be prepared, nobody is rung, so she never picks up to silence."],
  ];
  return (
    <section id="questions" className="bg-saffron-wash py-20 sm:py-28">
      <div className={cx(WIDE, "grid gap-10 lg:grid-cols-[20rem_minmax(0,1fr)]")}>
        <div className="arrive"><h2 className="text-4xl sm:text-5xl">What families ask first</h2>
          <ParentWindow parent={parent} plain className="mt-8 h-80 w-auto max-lg:hidden" /></div>
        <div className="arrive">
          {asked.map(([q, a], i) => (
            <details key={q} open={i === 0} className="group border-t border-edge/50 last:border-b">
              <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 font-display text-xl sm:text-2xl [&::-webkit-details-marker]:hidden">{q}<span className="text-3xl leading-none text-terracotta transition-transform group-open:rotate-45" aria-hidden>+</span></summary>
              <p className="max-w-[62ch] pb-6 text-lg">{a}</p>
            </details>
          ))}
          <p className="mt-6"><Link to={`/p/${parent.id}`} className={buttonClass("quiet")}>Ask Meena yourself</Link></p>
        </div>
      </div>
    </section>
  );
}
