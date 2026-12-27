import { LANGUAGES, type LanguageId } from "@haalchaal/sarvam/languages";
import { nativeName, parentUi } from "@haalchaal/sarvam/parent-ui";
import type { Parent, StoredAlert } from "@haalchaal/server/types";
import { Ambulance, Ear, Mic, Phone, PhoneCall, Siren } from "lucide-react";
import type { ReactNode } from "react";
import { cx, tel } from "../lib/format.ts";
import { htmlLang } from "../lib/script.ts";
import { Kolam } from "./Kolam.tsx";
import { VoiceOrb } from "./VoiceOrb.tsx";

/** What the parent's screen is doing. It shows one thing at a time. */
export type PhoneMode = "idle" | "wait" | "agent" | "listening" | "ready" | "again" | "deaf" | "trouble" | "ended" | "ringing" | "family";
export interface PhoneActions { start: () => void; speak: () => void; said: () => void; end: () => void }

/** Sizes are shares of the screen itself, so it is the same on a real phone and inside the tour. Nothing goes under 24px. */
const lineSize = (text: string) => (text.length > 150 ? "text-[max(24px,6.3cqw)]" : text.length > 80 ? "text-[max(24px,7.4cqw)]" : "text-[max(26px,8.8cqw)]");
const PLAIN = "text-[max(24px,6.4cqw)] leading-normal";

/**
 * The screen an elderly parent holds: their language only, one large button, what the companion just said, and no numbers.
 * When something is wrong it stays calm and says three things: sit down, call out to someone, whom to ring. It never says help is on its way.
 */
export function PhoneScreen({ parent, language, mode, line, alerts, on }: {
  parent: Parent; language: LanguageId; mode: PhoneMode;
  /** The companion's last line. What the parent said is never shown back to them. */
  line: string | null;
  alerts: StoredAlert[];
  on: PhoneActions;
}) {
  const ui = parentUi(language, { address: parent.calledAs, child: parent.childName });
  const urgent = mode !== "idle" && mode !== "ringing" && mode !== "family" ? alerts.find((a) => a.severity === "critical") : undefined;
  const running = !["idle", "ended", "trouble", "ringing", "family"].includes(mode);
  const status = { idle: ui.from, wait: ui.thinking, agent: ui.speaking, listening: ui.listening, ready: ui.speak, again: ui.again, deaf: ui.noMic, trouble: ui.trouble, ended: ui.done, ringing: ui.calling, family: ui.talking }[mode];
  const kolam = "#e3a13a";

  const button = (label: string, icon: ReactNode, act: (() => void) | null, small = false) => (
    <div className="flex shrink-0 flex-col items-center gap-3">
      <button type="button" onClick={act ?? undefined} aria-disabled={!act} aria-label={label}
        className={cx("relative grid place-items-center rounded-full transition-[opacity,background-color] duration-300", small ? "size-[max(76px,20cqw)]" : "size-[max(132px,min(43cqw,21cqh))]",
          act ? "bg-saffron text-ink shadow-[0_10px_40px_rgb(0_0_0/0.3)]" : "bg-white/12 text-white")}>
        {mode === "listening" && <span className="absolute inset-0 animate-ping rounded-full border-4 border-saffron [animation-duration:2s] motion-reduce:hidden" aria-hidden />}
        {icon}
      </button>
      {!small && <span className={cx(PLAIN, "text-center font-semibold")} aria-hidden="true">{label}</span>}
    </div>
  );
  const size = urgent ? "size-9" : "size-[42%]";
  const control = {
    idle: () => button(ui.start, <Phone className={size} aria-hidden />, on.start),
    trouble: () => button(ui.start, <Phone className={size} aria-hidden />, on.start),
    ended: () => button(ui.start, <Phone className={size} aria-hidden />, on.start),
    ringing: () => button(ui.answer, <PhoneCall className={size} aria-hidden />, on.start),
    family: () => null,
    wait: () => button(ui.thinking, <span className="flex gap-2" aria-hidden>{[0, 1, 2].map((i) => <span key={i} className="size-3.5 animate-bounce rounded-full bg-white motion-reduce:animate-none" style={{ animationDelay: `${i * 140}ms` }} />)}</span>, null, Boolean(urgent)),
    agent: () => button(ui.speaking, <Ear className={size} aria-hidden />, null, Boolean(urgent)),
    listening: () => button(urgent ? ui.said : ui.listening, <Mic className={size} aria-hidden />, on.said, Boolean(urgent)),
    ready: () => button(ui.speak, <Mic className={size} aria-hidden />, on.speak, Boolean(urgent)),
    again: () => button(ui.speak, <Mic className={size} aria-hidden />, on.speak, Boolean(urgent)),
    deaf: () => button(ui.speak, <Mic className={size} aria-hidden />, on.speak, Boolean(urgent)),
  }[mode];

  return (
    <main lang={htmlLang(LANGUAGES[language].code)} className="on-dark native @container-[size] relative h-full w-full overflow-hidden bg-forest text-white">
      <Kolam columns={5} rows={11} className="pointer-events-none absolute inset-0 m-auto h-[118%] w-auto text-white opacity-[0.045]" weight={0.12} />
      {/* On a laptop or tablet the screen stays phone-shaped, or the sizes below would grow with the width until they collide. */}
      <div className="@container-[size] relative mx-auto h-full w-[min(100%,max(360px,60cqh))]">
      <div className="flex h-full flex-col items-center gap-[2.2cqh] px-[5.5cqw] pt-[max(3cqh,env(safe-area-inset-top))] pb-[max(3.5cqh,env(safe-area-inset-bottom))]">
        <div className="flex min-h-14 w-full shrink-0 items-center justify-between gap-3">
          <h1 className={cx("font-display leading-snug", running ? "sr-only" : "w-full pt-[2cqh] text-center text-[max(34px,11cqw)]")}>{ui.greet}</h1>
          {running && <button type="button" onClick={on.end} className="ml-auto min-h-16 px-2 text-[24px] text-white/85 underline decoration-white/40 underline-offset-8">{ui.end}</button>}
        </div>

        {urgent ? (
          <div className="flex min-h-0 w-full flex-1 flex-col justify-center gap-[2cqh]">
            <div role="alert" className="text-center">
              {urgent.kind === "emergency" && <p className="font-display text-[max(32px,10cqw)] leading-[1.35]">{ui.sit}</p>}
              <p className={cx(PLAIN, "mt-1 text-saffron")}>{ui.callOut}</p>
            </div>
            <ul className="space-y-[1.3cqh]">
              {parent.contacts.slice(0, 2).map((c, i) => <Ring key={c.id} className={i ? "[@container(max-height:680px)]:hidden" : ""} phone={c.phone} icon={<Phone className="size-7 shrink-0" aria-hidden />}>{ui.ring.replace("{name}", () => nativeName(c.name, language))}</Ring>)}
              <Ring phone="108" digits icon={<Ambulance className="size-8 shrink-0" aria-hidden />}>{ui.ambulance}</Ring>
              <Ring phone="112" digits icon={<Siren className="size-8 shrink-0" aria-hidden />}>{ui.emergency}</Ring>
            </ul>
            {line && <p className="sr-only" aria-live="polite">{line}</p>}
          </div>
        ) : (
          <div className="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-[2.5cqh]">
            <VoiceOrb active={mode === "agent" || mode === "listening" || mode === "family"} color={mode === "agent" ? "#f0c9a8" : kolam} className={cx("flex-1", running ? "min-h-20 max-h-[min(44cqw,22cqh)]" : "min-h-0 max-h-[min(72cqw,38cqh)]")} />
            {running && line && mode !== "deaf" && mode !== "again"
              ? <p aria-live="polite" key={line} className={cx("rise shrink-0 text-center font-display leading-[1.45] [text-wrap:pretty]", lineSize(line))}>{line}</p>
              : <p role="status" className={cx("shrink-0 text-center", mode === "again" || mode === "ringing" || mode === "ended" ? "font-display text-[max(28px,8.4cqw)] leading-snug" : PLAIN)}>{status}</p>}
          </div>
        )}
        {!(urgent && (mode === "agent" || mode === "wait")) && control()}
      </div>
      </div>
    </main>
  );
}

const Ring = ({ phone, icon, digits = false, className, children }: { phone: string; icon: ReactNode; digits?: boolean; className?: string; children: ReactNode }) => (
  <li className={className}>
    <a href={tel(phone)} className="flex min-h-[max(66px,8.6cqh)] w-full items-center gap-4 rounded-2xl bg-white px-5 text-[max(24px,6.2cqw)] leading-tight font-semibold text-forest">
      {icon}<span className="min-w-0 flex-1">{children}</span>{digits && <span className="font-display text-[1.25em] tabular-nums">{phone}</span>}
    </a>
  </li>
);
