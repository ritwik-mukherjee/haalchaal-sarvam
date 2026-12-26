import type { Memory } from "@haalchaal/server/types";
import type { ReactNode } from "react";
import { cx } from "../lib/format.ts";

/** Small scenes in the same flat colours as the windows. Each is drawn on 240 by 300, with what matters inside the middle square. */
const SCENES = {
  scooter: (
    <>
      <rect width={240} height={300} fill="#f2b06c" /><circle cx={170} cy={92} r={36} fill="#ffe0a0" />
      <path d="M0 186Q60 128 120 164T240 146V300H0Z" fill="#d9793f" /><path d="M0 206Q90 170 240 198V300H0Z" fill="#a8432a" /><path d="M0 238H240V300H0Z" fill="#5f2517" /><path d="M8 268H56M92 268H140M176 268H224" stroke="#f2b06c" strokeWidth={5} strokeLinecap="round" />
      <path d="M44 232Q38 176 84 172H122Q132 172 134 184L138 214H150L170 138" fill="none" stroke="#1d3d33" strokeWidth={9} strokeLinejoin="round" strokeLinecap="round" />
      <path d="M42 230Q36 174 86 172H120Q132 172 134 184L139 218H156L166 160Q190 186 184 222L160 232H112Q110 204 82 204T52 232Z" fill="#2f6b57" />
      <path d="M62 170Q64 156 80 156H122Q132 158 130 170Z" fill="#3a1d13" /><path d="M150 134Q166 126 180 134" stroke="#3a1d13" strokeWidth={7} strokeLinecap="round" fill="none" /><circle cx={177} cy={150} r={9} fill="#ffe0a0" stroke="#1d3d33" strokeWidth={3} />
      {[82, 180].map((x) => <g key={x}><circle cx={x} cy={234} r={21} fill="#241410" /><circle cx={x} cy={234} r={9} fill="#f4ead9" /></g>)}
    </>
  ),
  kitchen: (
    <>
      <rect width={240} height={300} fill="#c4532f" />
      {Array.from({ length: 48 }, (_, i) => <circle key={i} cx={(i % 6) * 44 + 10 + (Math.floor(i / 6) % 2) * 22} cy={Math.floor(i / 6) * 42 + 4} r={3} fill="#e3a13a" opacity={0.6} />)}
      <circle cx={120} cy={152} r={96} fill="#8a3420" /><circle cx={118} cy={148} r={94} fill="#e3a13a" /><circle cx={118} cy={148} r={82} fill="#c98524" /><circle cx={118} cy={148} r={78} fill="#eeb14c" />
      <circle cx={104} cy={158} r={54} fill="#b9772c" /><circle cx={102} cy={154} r={54} fill="#f3d18c" /><circle cx={106} cy={146} r={52} fill="#d99a4a" /><circle cx={104} cy={143} r={52} fill="#f8dfa6" />
      {[[84, 124, 7], [118, 116, 5], [128, 146, 8], [94, 156, 6], [74, 146, 4], [112, 172, 5], [106, 138, 4]].map(([x, y, r]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} fill="#c98a43" opacity={0.75} />)}
      <circle cx={170} cy={192} r={27} fill="#8a3420" /><circle cx={168} cy={189} r={27} fill="#f4ead9" /><circle cx={168} cy={189} r={20} fill="#ffd98a" /><path d="M156 184q10-8 20 0" stroke="#fffaf0" strokeWidth={4} fill="none" strokeLinecap="round" />
    </>
  ),
  train: (
    <>
      <rect width={240} height={300} fill="#9fc6c4" /><circle cx={52} cy={76} r={24} fill="#ffe0a0" /><path d="M0 170Q60 108 130 150T240 122V300H0Z" fill="#6ea08d" /><path d="M0 206Q120 176 240 200V300H0Z" fill="#3f7360" />
      <path d="M206 214Q202 150 208 112" stroke="#22473a" strokeWidth={6} fill="none" />{[-70, -30, 10, 50, 92].map((a) => <path key={a} d="M0 0Q18-16 42 4Q18-4 0 0Z" fill="#22473a" transform={`translate(208 112) rotate(${a - 90})`} />)}
      <rect x={-10} y={146} width={196} height={84} rx={10} fill="#8d2f22" /><rect x={-10} y={146} width={196} height={14} fill="#6d2117" /><rect x={-10} y={206} width={196} height={7} fill="#e3a13a" />
      {[10, 66, 122].map((x) => <g key={x}><rect x={x} y={168} width={42} height={30} rx={4} fill="#fff1cf" /><path d={`M${x} 178h42M${x} 188h42`} stroke="#8d2f22" strokeWidth={2.5} /></g>)}
      <circle cx={31} cy={184} r={8} fill="#3a1d13" /><path d="M18 198q13-14 26 0Z" fill="#2f6b57" />
      <path d="M0 246H240" stroke="#2a1a14" strokeWidth={6} />{[20, 60, 122, 162].map((x) => <circle key={x} cx={x} cy={234} r={12} fill="#2a1a14" stroke="#c9c4ba" strokeWidth={3} />)}{[10, 50, 90, 130, 170, 210].map((x) => <path key={x} d={`M${x} 250l-8 16`} stroke="#2a1a14" strokeWidth={6} />)}
    </>
  ),
  rain: (
    <>
      <rect width={240} height={300} fill="#48667f" /><path d="M0 212Q80 186 240 208V300H0Z" fill="#2f4a60" /><path d="M20 72Q24 44 54 50Q70 22 104 40Q136 26 148 56Q176 56 172 80H28Q18 80 20 72Z" fill="#7f9bb0" />
      {Array.from({ length: 30 }, (_, i) => <path key={i} d={`M${(i * 53) % 236 + 6} ${90 + ((i * 37) % 150)}l-7 22`} stroke="#c6dbe6" strokeWidth={3} strokeLinecap="round" opacity={0.75} />)}
      <ellipse cx={122} cy={252} rx={86} ry={13} fill="#7f9bb0" /><ellipse cx={122} cy={252} rx={56} ry={7} fill="#a9c1d1" />
      <g transform="rotate(-24 120 180)"><path d="M120 150V244q0 14-13 14t-12-13" stroke="#3a1d13" strokeWidth={6} fill="none" strokeLinecap="round" /><path d="M42 176A78 78 0 0 1 198 176Q185 164 172 176Q159 164 146 176Q133 164 120 176Q107 164 94 176Q81 164 68 176Q55 164 42 176Z" fill="#c4532f" /><path d="M94 176Q96 118 120 98Q144 118 146 176Q133 164 120 176Q107 164 94 176Z" fill="#e3a13a" /><path d="M120 88V100" stroke="#3a1d13" strokeWidth={6} strokeLinecap="round" /></g>
    </>
  ),
  temple: (
    <>
      <rect width={240} height={300} fill="#1c2a4a" /><path d="M0 170H240V300H0Z" fill="#2d3f66" />{[[30, 52], [66, 90], [196, 44], [214, 104], [48, 130], [178, 82]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={2} fill="#fffaf0" />)}<circle cx={196} cy={66} r={16} fill="#f5ecd6" />
      <path d="M72 220L88 78H152L168 220Z" fill="#c4532f" />{[104, 132, 160, 190].map((y, i) => <g key={y}><path d={`M${86 - i * 4} ${y}H${154 + i * 4}`} stroke="#e3a13a" strokeWidth={6} />{[0, 1, 2].map((j) => <path key={j} d={`M${98 + j * 18 - (j - 1) * -i * 2} ${y + 20}v-7a5 5 0 0 1 10 0v7Z`} fill="#6d2117" />)}</g>)}
      <path d="M84 78Q120 52 156 78Z" fill="#e3a13a" />{[100, 120, 140].map((x) => <path key={x} d={`M${x} 64v-14`} stroke="#ffd98a" strokeWidth={4} strokeLinecap="round" />)}<path d="M106 220v-22a14 14 0 0 1 28 0v22Z" fill="#ffd98a" />
      <path d="M0 220H240V300H0Z" fill="#14203a" />{[26, 64, 102, 140, 178, 216].map((x) => <g key={x}><circle cx={x} cy={240} r={13} fill="#ffb84d" opacity={0.25} /><path d={`M${x} 228q8 10 0 17q-8-7 0-17Z`} fill="#ffd98a" /><path d={`M${x - 13} 247h26q-3 12-13 12t-13-12Z`} fill="#c96a3f" /></g>)}
    </>
  ),
  tea: (
    <>
      <rect width={240} height={300} fill="#f7dfae" /><circle cx={120} cy={190} r={86} fill="#f3b75a" />{Array.from({ length: 9 }, (_, i) => <path key={i} d="M120 90V64" stroke="#e3a13a" strokeWidth={8} strokeLinecap="round" transform={`rotate(${i * 22.5 - 90} 120 190)`} />)}
      <path d="M0 206H240V300H0Z" fill="#a8432a" /><path d="M0 206H240V216H0Z" fill="#c4532f" />
      <ellipse cx={120} cy={246} rx={72} ry={12} fill="#6f2a1a" /><ellipse cx={120} cy={242} rx={70} ry={11} fill="#fffaf0" /><path d="M78 168H162Q164 236 134 240H106Q76 236 78 168Z" fill="#22473a" /><path d="M162 182q30 0 24 24q-6 18-30 14" stroke="#22473a" strokeWidth={9} fill="none" /><ellipse cx={120} cy={168} rx={42} ry={9} fill="#b0713a" />
      <g stroke="#fffaf0" strokeWidth={6} strokeLinecap="round" fill="none"><path d="M106 152q-10-14 0-26t0-24" /><path d="M132 152q-10-14 0-26t0-24" /></g>
    </>
  ),
  calendar: (
    <>
      <rect width={240} height={300} fill="#5a7c86" /><path d="M120 62L92 88M120 62L148 88" stroke="#fffaf0" strokeWidth={4} /><circle cx={120} cy={60} r={6} fill="#e3a13a" />
      <rect x={52} y={92} width={140} height={150} rx={8} fill="#2f4d56" /><rect x={48} y={86} width={140} height={150} rx={8} fill="#fffaf0" /><path d="M48 94a8 8 0 0 1 8-8H180a8 8 0 0 1 8 8V118H48Z" fill="#a8432a" />
      {Array.from({ length: 20 }, (_, i) => <circle key={i} cx={68 + (i % 5) * 25} cy={138 + Math.floor(i / 5) * 25} r={6.5} fill={i === 12 ? "#a8432a" : "#dfcfb4"} />)}
      <circle cx={118} cy={188} r={13} fill="none" stroke="#a8432a" strokeWidth={4} /><circle cx={118} cy={188} r={20} fill="none" stroke="#e3a13a" strokeWidth={4} strokeDasharray="104 22" />
    </>
  ),
  goal: (
    <>
      <rect width={240} height={300} fill="#a9d0c4" /><path d="M30 214V88H210V214" stroke="#fffaf0" strokeWidth={9} fill="none" strokeLinejoin="round" />
      <path d={`${[54, 78, 102, 126, 150, 174, 198].map((x) => `M${x - 6} 92V206`).join("")}${[112, 134, 156, 178, 200].map((y) => `M34 ${y}H206`).join("")}`} stroke="#fffaf0" strokeWidth={2} opacity={0.8} />
      <path d="M0 208H240V300H0Z" fill="#3f7f58" /><path d="M0 236H240V262H0Z" fill="#4a8f64" />
      <ellipse cx={120} cy={250} rx={40} ry={7} fill="#2c5f41" /><circle cx={120} cy={208} r={39} fill="#fffaf0" /><path d="M120 190l17 12-6 20h-22l-6-20Z" fill="#1f2f29" /><path d="M120 190V170M137 202l19-7M131 222l12 16M109 222l-12 16M103 202l-19-7" stroke="#1f2f29" strokeWidth={4} />
    </>
  ),
} satisfies Record<string, ReactNode>;
export type Scene = keyof typeof SCENES;

/** A picture saved as assets/stories/<scene>.webp, .jpg or .png takes the place of the drawing. */
const PICTURES = import.meta.glob<string>("../assets/stories/*.{webp,jpg,png}", { eager: true, query: "?url", import: "default" });
export const pictureOf = (scene: Scene) => Object.entries(PICTURES).find(([path]) => path.replace(/^.*\/|\.\w+$/g, "") === scene)?.[1];

/** What must stay in view when a narrow card or a phone crops a picture. */
const FOCUS: Partial<Record<Scene, string>> = { scooter: "46% 50%", kitchen: "40% 50%", rain: "50% 90%", temple: "50% 70%", train: "50% 60%" };

const WORDS: [RegExp, Scene][] = [
  [/\b(scooter|motorcycle|motorbike)\b/i, "scooter"], [/\b(train|railway|compartment)\b/i, "train"], [/\b(rain|rained|monsoon|umbrella)\b/i, "rain"],
  [/\b(temple|bhajanai|festival|diwali|pongal|navratri|puja)\b/i, "temple"], [/\b(poli|cook|cooked|recipe|kitchen|jaggery|ladoo)\b/i, "kitchen"],
];
/** The scene a story is about, from its own words, or else from its theme. */
export function sceneOf(m: Pick<Memory, "title" | "theme" | "translations">): Scene {
  const said = `${m.title} ${m.translations["en-IN"] ?? ""}`;
  return WORDS.find(([words]) => words.test(said))?.[1] ?? (m.theme === "recipe" ? "kitchen" : m.theme === "festival" ? "temple" : "tea");
}

/** Decoration only: what the picture shows is always in words beside it. `drawn` keeps the drawing, for a set where not every scene has a picture. */
export function StoryArt({ scene, className, drawn = false }: { scene: Scene; className?: string; drawn?: boolean }) {
  const picture = drawn ? undefined : pictureOf(scene);
  if (picture) return <img src={picture} alt="" loading="lazy" className={cx("object-cover", className)} style={{ objectPosition: FOCUS[scene] }} />;
  return <svg viewBox="0 0 240 300" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">{SCENES[scene]}</svg>;
}
