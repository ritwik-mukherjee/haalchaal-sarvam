import { useEffect, useRef, useState } from "react";
import { level } from "../lib/audio.ts";
import { cx } from "../lib/format.ts";
import { Kolam } from "./Kolam.tsx";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The kolam swells with whoever is speaking, inside a ring that follows the voice. */
export function VoiceOrb({ active, color, className }: { active: boolean; color: string; className?: string }) {
  const [now, setNow] = useState(0);
  const smooth = useRef(0);
  useEffect(() => {
    if (calm()) return;
    let frame = 0, last = 0;
    const draw = (at: number) => {
      if (at - last > 45) {
        last = at;
        const next = smooth.current * 0.6 + level.value * 0.4;
        // Nothing is drawn again while nobody speaks.
        if (Math.abs(next - smooth.current) > 0.002) { smooth.current = next; setNow(next); }
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div className={cx("relative grid aspect-square place-items-center", className)} aria-hidden="true">
      {[1, 0.86].map((size, i) => (
        <span key={size} className="absolute rounded-full border transition-opacity duration-500" style={{ inset: `${(1 - size) * 50}%`, borderColor: color, opacity: active ? 0.18 + i * 0.16 + now * 0.5 : 0.12, transform: `scale(${1 + now * (0.16 - i * 0.08)})` }} />
      ))}
      <Kolam columns={3} rows={4} level={now} moving={active && !calm()} className="h-[66%] w-auto" line={color} dot="#fffaf0" weight={0.2} />
    </div>
  );
}
