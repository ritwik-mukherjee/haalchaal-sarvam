import type { Parent } from "@haalchaal/server/types";
import { useId } from "react";
import { pronouns } from "../lib/family.ts";
import { INDIA, time } from "../lib/format.ts";
import { useNow } from "../lib/useNow.ts";

/** Who is at the window, seen from behind, looking out. */
export type Who = "mother" | "father" | "child";
export type Place = "india" | "abroad";
/** The size one window is drawn at. */
export const WINDOW = { width: 340, height: 560 };
/** Where the phone is held, so a line can start from it. */
export const PHONE = { x: 232, y: 380 };

const hourIn = (at: Date, timeZone: string) => {
  const [h, m] = at.toLocaleTimeString("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" }).split(":").map(Number) as [number, number];
  return h + m / 60;
};
export const SKIES = {
  night: { top: "#12203a", low: "#33466b", land: "#0f1c2e", far: "#1c2d49", dark: true },
  dawn: { top: "#6d86a8", low: "#f3bd8b", land: "#48566a", far: "#8c8a9c", dark: false },
  day: { top: "#7fb4c9", low: "#dcecdf", land: "#4c7a63", far: "#93b8a8", dark: false },
  dusk: { top: "#3f3f6e", low: "#f0935a", land: "#2b2b47", far: "#7a4f68", dark: true },
};
const skyAt = (h: number) => SKIES[h < 5.5 || h >= 19.5 ? "night" : h < 8 ? "dawn" : h < 16.5 ? "day" : "dusk"];

/** Where the garland hangs: straight between the points at which it is tied to the arch. */
const arch = (x: number) => 182 - Math.sqrt(Math.max(0, 136 ** 2 - (x - 170) ** 2));
const hang = (x: number, tied: number) => arch(tied) + (arch(tied + 59) - arch(tied)) * ((x - tied) / 59);

const Steam = ({ x, y }: { x: number; y: number }) => (
  <g className="steam" stroke="#fffaf0" strokeWidth={2.5} strokeLinecap="round" fill="none" opacity={0.7}>
    <path d={`M${x} ${y}q-6-9 0-18t0-18`} /><path d={`M${x + 12} ${y}q6-9 0-18t0-18`} />
  </g>
);

function Person({ who }: { who: Who }) {
  const skin = "#a9714c", child = who === "child", mother = who === "mother";
  const cloth = mother ? "#b4472c" : child ? "#d99a3a" : "#f3eee2", hair = child ? "#231c1a" : "#c9c4ba";
  return (
    <g transform={`translate(170 296)${child ? " scale(-1 1)" : ""}`}>
      <path d="M-26 88h52v44h-52z" fill={skin} />
      <path d="M-112 230C-112 152-70 124-24 114Q0 128 24 114C70 124 112 152 112 230Z" fill={cloth} />
      {mother && <><path d="M-52 122C-10 150 44 178 92 230H52C14 190-32 160-78 138Z" fill="#8d3420" /><path d="M-52 122C-10 150 44 178 92 230H82C36 182-14 156-60 127Z" fill="#e3a13a" /></>}
      {child && <path d="M-34 106Q0 126 34 106L38 126Q0 146-38 126Z" fill="#22473a" />}
      {who === "father" && <path d="M-32 112Q0 130 32 112L36 121Q0 141-36 121Z" fill="#dcd3bf" />}
      <circle cx={-43} cy={56} r={10} fill={skin} /><circle cx={43} cy={56} r={10} fill={skin} />
      {who === "father" ? (
        <><ellipse cx={0} cy={48} rx={43} ry={51} fill={skin} /><path d="M-43 50Q-42 98 0 100Q42 98 43 50Q30 76 0 76T-43 50Z" fill={hair} /></>
      ) : (
        <ellipse cx={0} cy={48} rx={44} ry={52} fill={hair} />
      )}
      {child && <path d="M-44 44Q-40 98 0 101Q40 98 44 44Q30 90 0 90T-44 44Z" fill="#17110f" />}
      {mother && (
        <>
          <path d="M0-3V56M-22 4Q-30 34-16 62M22 4Q30 34 16 62" stroke="#a8a297" strokeWidth={2} fill="none" />
          <circle cx={0} cy={78} r={24} fill="#b5afa4" /><path d="M-12 74a13 13 0 1 1 6 16" stroke="#97917f" strokeWidth={2.5} fill="none" strokeLinecap="round" />
          {Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (0.98 + (i / 12) * 1.04); return <circle key={i} cx={Math.cos(a) * 27} cy={78 + Math.sin(a) * 27} r={4.6} fill="#fffaf0" />; })}
        </>
      )}
      {/* The hand that holds the phone. */}
      <path d="M104 206Q112 142 66 88" stroke={cloth} strokeWidth={34} strokeLinecap="round" fill="none" />
      <circle cx={62} cy={82} r={15} fill={skin} /><rect x={46} y={40} width={16} height={54} rx={5} fill="#17231f" transform="rotate(9 54 67)" />
    </g>
  );
}

/** One home: the sky as it is there right now, whoever is at the window, and what stands on the sill. */
export function HomeWindow({ place, who, now, timeZone, label, says, plain = false, big = false }: { place: Place; who: Who; now: Date; timeZone: string; label?: string; /** Words that hang in the sky. */ says?: string; /** No garland: nothing festive on a day when something is wrong. */ plain?: boolean; /** Larger words, for when the whole drawing is small. */ big?: boolean }) {
  const id = useId();
  const h = hourIn(now, timeZone), sky = skyAt(h), india = place === "india";
  const frame = india ? "M18 520V172A152 152 0 0 1 322 172V520Z" : "M18 520V44Q18 24 38 24H302Q322 24 322 44V520Z";
  const pane = india ? "M34 520V172A136 136 0 0 1 306 172V520Z" : "M34 520V50Q34 40 44 40H296Q306 40 306 50V520Z";
  // Sun from six to six, and the moon for the rest, each crossing from left to right.
  const up = h >= 6 && h < 18.5, t = up ? (h - 6) / 12.5 : ((h + 24 - 18.5) % 24) / 11.5;
  const orb = { x: 74 + t * 192, y: 190 - Math.sin(t * Math.PI) * 64 };
  return (
    <g>
      <defs>
        <linearGradient id={`${id}s`} x1="0" x2="0" y1="0" y2="1"><stop offset="0.1" stopColor={sky.top} /><stop offset="0.8" stopColor={sky.low} /></linearGradient>
        <clipPath id={`${id}c`}><path d={pane} /></clipPath>
      </defs>
      <path d={frame} fill={india ? "#8a3420" : "#fbf3e2"} />
      <g clipPath={`url(#${id}c)`}>
        <rect width={340} height={520} fill={`url(#${id}s)`} />
        {sky.dark && [[70, 120], [112, 78], [150, 142], [204, 96], [246, 150], [282, 118], [262, 290], [84, 300]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 1.4 : 2.2} fill="#fffaf0" opacity={0.85} />)}
        <circle cx={orb.x} cy={orb.y} r={up ? 26 : 19} fill={up ? "#ffd98a" : "#f5ecd6"} />
        {india ? (
          <>
            <path d="M0 372Q50 306 104 340T206 322T340 356V520H0Z" fill={sky.far} />
            <path d="M0 520V392H44V368H92V404H122V384Q138 344 154 384V404H214V376H262V398H340V520Z" fill={sky.land} />
            <path d="M286 520Q280 420 294 330" stroke={sky.land} strokeWidth={8} fill="none" />
            {[-64, -28, 8, 46, 84, 118].map((a) => <path key={a} d="M0 0Q26-20 58 6Q26-6 0 0Z" fill={sky.land} transform={`translate(294 330) rotate(${a - 90})`} />)}
          </>
        ) : (
          <>
            <path d="M0 380H46V356H76V380H232V350Q262 316 292 350V380H340V520H0Z" fill={sky.far} />
            <path d="M56 520V270L70 238L84 270V520Z" fill={sky.land} /><circle cx={70} cy={288} r={9} fill={sky.dark ? "#ffd98a" : "#fffaf0"} />
            <path d="M0 520V414L34 390L68 414V404H78V420L128 420L162 392L196 420V408H206V420L240 396L276 420H340V520Z" fill={sky.land} />
          </>
        )}
        {sky.dark && (india ? [[56, 384], [72, 420], [104, 424], [226, 396], [242, 420], [272, 416]] : [[28, 424], [46, 440], [156, 424], [176, 436], [236, 424], [258, 438], [300, 440]]).map(([x, y]) => <rect key={`${x}`} x={x} y={y} width={8} height={11} rx={1} fill="#ffcf77" />)}
        {!india && <path d="M170 40V520M34 236H306" stroke="#fbf3e2" strokeWidth={8} />}
      </g>
      {india && !plain && (
        <g>
          {/* A marigold toran, hung for whoever comes home. */}
          {Array.from({ length: 4 }, (_, i) => {
            const x0 = 52 + i * 59;
            return Array.from({ length: 7 }, (_, j) => { const u = j / 6; return <circle key={`${i}${j}`} cx={x0 + u * 59} cy={hang(x0 + u * 59, x0) + Math.sin(u * Math.PI) * 20} r={7.5} fill={j % 2 ? "#d9622b" : "#eeac3f"} />; });
          })}
          {Array.from({ length: 5 }, (_, i) => <path key={i} d="M0 0Q9 16 0 34Q-9 16 0 0Z" fill="#4f7d4f" transform={`translate(${52 + i * 59} ${hang(52 + i * 59, 52 + i * 59) + 4})`} />)}
        </g>
      )}
      {says && (
        <g>
          <path d={big ? "M54 198H286Q300 198 300 212V246Q300 260 286 260H190L176 276L170 260H54Q40 260 40 246V212Q40 198 54 198Z" : "M66 204H262Q276 204 276 218V246Q276 260 262 260H190L176 276L170 260H66Q52 260 52 246V218Q52 204 66 204Z"} fill="#fffaf0" />
          <text x={big ? 170 : 164} y={big ? 240 : 241} textAnchor="middle" lang="hi" fontSize={big ? 31 : 25} fill="#1f2f29" style={{ fontFamily: "var(--font-display)" }}>{says}</text>
        </g>
      )}
      <Person who={who} />
      <g>
        <rect x={0} y={514} width={340} height={46} rx={6} fill={india ? "#6f2a1a" : "#e6d6b8"} /><rect x={0} y={514} width={340} height={7} rx={3} fill={india ? "#a8432a" : "#fffaf0"} />
        {india ? (
          <>
            {/* Tulsi in its pot, and the day's tablets in their box. */}
            <path d="M22 474H74L67 514H29Z" fill="#c96a3f" /><rect x={18} y={468} width={60} height={11} rx={3} fill="#dd8353" />
            {[[48, 446, 0], [36, 452, -32], [60, 452, 32], [42, 430, -16], [55, 429, 18]].map(([x, y, a]) => <ellipse key={`${x}${y}`} cx={x} cy={y} rx={8} ry={15} fill="#5d8f58" transform={`rotate(${a} ${x} ${y})`} />)}
            <g transform="translate(214 492)">{["#e3a13a", "#e3a13a", "#e3a13a", "#fffaf0"].map((c, i) => <rect key={i} x={i * 20} width={18} height={22} rx={4} fill={c} stroke="#6f2a1a" strokeWidth={1.5} />)}</g>
          </>
        ) : (
          <>
            <path d="M30 480H70V502Q70 514 58 514H42Q30 514 30 502Z" fill="#a8432a" /><path d="M70 486q14 0 14 9t-14 9" stroke="#a8432a" strokeWidth={5} fill="none" /><Steam x={44} y={474} />
            <rect x={258} y={464} width={46} height={50} rx={3} fill="#22473a" /><rect x={264} y={470} width={34} height={38} fill="#f4ead9" /><circle cx={281} cy={484} r={6} fill="#c9c4ba" /><path d="M268 508Q270 492 281 492T294 508Z" fill="#b4472c" />
          </>
        )}
        {label && <text x={170} y={big ? 548 : 545} textAnchor="middle" fontSize={big ? 27 : 17} fontWeight={600} fill={india ? "#fffaf0" : "#1f2f29"} style={{ fontFamily: "var(--font-sans)" }}>{label}</text>}
      </g>
    </g>
  );
}

/** One parent's own window, with the sky as it is there now. `plain` leaves the garland off. */
export function ParentWindow({ parent, className, plain = false, says }: { parent: Pick<Parent, "relation" | "city">; className?: string; plain?: boolean; says?: string }) {
  const now = useNow();
  return (
    <svg viewBox="0 0 340 560" className={className} aria-hidden="true">
      <HomeWindow place="india" who={pronouns(parent.relation).they === "he" ? "father" : "mother"} now={now} timeZone={INDIA} label={`${parent.city}, ${time(now)}`} plain={plain} {...(says ? { says } : {})} />
    </svg>
  );
}

/** The kolam as one unbroken line between two phones, looping round a dot for every step of the way. */
function threadPath(from: { x: number; y: number }, to: { x: number; y: number }, floor: number) {
  const lead = Math.min(190, (to.x - from.x) / 2 - 40), a = from.x + lead, b = to.x - lead, pitch = 58, loops = Math.max(1, Math.round((b - a) / pitch)), p = (b - a) / (loops * 2 * Math.PI);
  let d = `M${from.x} ${from.y}C${from.x + 90} ${from.y + 10} ${from.x + 60} ${floor} ${a} ${floor}`;
  const dots: { x: number; y: number }[] = [];
  for (let i = 1; i <= loops * 28; i++) {
    const u = (i / 28) * 2 * Math.PI, r = 24 * Math.sin((i / (loops * 28)) * Math.PI) ** 0.5;
    d += `L${(a + p * u - r * Math.sin(u)).toFixed(1)} ${(floor - r * (1 - Math.cos(u))).toFixed(1)}`;
  }
  for (let i = 0; i < loops; i++) { const m = (i + 0.5) / loops, r = 24 * Math.sin(m * Math.PI) ** 0.5; dots.push({ x: a + (b - a) * m, y: floor - r * 0.95 }); }
  d += `C${to.x - 60} ${floor} ${to.x - 110} ${to.y + 10} ${to.x - 4} ${to.y}`;
  return { d, dots };
}

/** Two homes and the line between them. Drawing only: everything it says is also in words on the page. */
export function TwoHomes({ width, now, mother, child, says, big, className }: { width: number; big?: boolean; now: Date; mother: { timeZone: string; label: string }; child: { timeZone: string; label: string }; says: string; className?: string }) {
  const right = width - WINDOW.width, floor = 592;
  // Rohan holds his phone in the other hand, so the two phones face each other.
  const { d, dots } = threadPath(PHONE, { x: right + WINDOW.width - PHONE.x, y: PHONE.y }, floor);
  return (
    <svg viewBox={`0 0 ${width} 626`} className={className} aria-hidden="true">
      <HomeWindow place="india" who="mother" now={now} {...mother} says={says} big={big} />
      <g transform={`translate(${right} 0)`}><HomeWindow place="abroad" who="child" now={now} {...child} big={big} /></g>
      <path d={d} pathLength={1} fill="none" stroke="#e3a13a" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" className="thread" />
      {dots.map((o) => <circle key={o.x} cx={o.x} cy={o.y} r={3.6} fill="#fffaf0" />)}
    </svg>
  );
}
