import { useEffect, useRef, useState } from "react";
import { level } from "../lib/audio.ts";
import { Kolam } from "./Kolam.tsx";

const BARS = 48;

/** The kolam swells with whoever is speaking, above a rolling waveform of the last few seconds. */
export function VoiceOrb({ active, color }: { active: boolean; color: string }) {
  const [now, setNow] = useState(0);
  const history = useRef<number[]>(Array(BARS).fill(0));
  const wave = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0, last = 0;
    const draw = (at: number) => {
      if (at - last > 55) {
        last = at;
        history.current = [...history.current.slice(1), level.value];
        wave.current?.querySelectorAll("rect").forEach((bar, i) => {
          const height = 2 + history.current[i]! * 34;
          bar.setAttribute("height", String(height));
          bar.setAttribute("y", String(20 - height / 2));
        });
        setNow(level.value);
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <div className="flex flex-col items-center" aria-hidden="true">
      <div className="transition-transform duration-100" style={{ transform: `scale(${1 + now * 0.07})` }}>
        <Kolam columns={4} rows={5} level={now} moving={active} className="h-52 w-auto transition-colors sm:h-60" line={color} dot="#fffaf0" weight={0.17} />
      </div>
      <svg ref={wave} viewBox={`0 0 ${BARS * 6} 40`} className="mt-3 h-10 w-64" fill={color}>
        {Array.from({ length: BARS }, (_, i) => <rect key={i} x={i * 6 + 1} y={19} width={3} height={2} rx={1.5} />)}
      </svg>
    </div>
  );
}
