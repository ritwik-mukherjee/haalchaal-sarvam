import { useId } from "react";

/**
 * A sikku kolam: one unbroken line that loops around a grid of dots.
 * It is the path of a ray bouncing at 45° inside a columns × rows box. When the
 * two counts share no factor, the line passes everywhere and closes on itself.
 */
function kolamPath(columns: number, rows: number): string {
  const bounce = (t: number, size: number) => { const m = t % (2 * size); return m <= size ? m : 2 * size - m; };
  const width = 2 * columns, height = 2 * rows, steps = 4 * columns * rows;
  const at = (i: number) => [bounce(i + 1, width), bounce(i, height)] as const;
  const middle = (i: number) => { const [a, b] = at(i), [c, d] = at(i + 1); return `${(a + c) / 2} ${(b + d) / 2}`; };
  let path = `M${middle(0)}`;
  // Curving from midpoint to midpoint rounds every bounce into a loop.
  for (let i = 1; i <= steps; i++) path += `Q${at(i).join(" ")} ${middle(i)}`;
  return `${path}Z`;
}
const PATHS = new Map<string, string>();

export function Kolam({ columns = 3, rows = 4, level = 0, moving = false, joining = false, className, line = "currentColor", dot = "currentColor", weight = 0.22 }: {
  columns?: number; rows?: number;
  /** 0 to 1. The dots swell with the voice. */
  level?: number;
  moving?: boolean;
  /** Draws the line once, from its first dot until it meets itself. */
  joining?: boolean; className?: string; line?: string; dot?: string; weight?: number;
}) {
  const id = useId();
  const key = `${columns}x${rows}`;
  if (!PATHS.has(key)) PATHS.set(key, kolamPath(columns, rows));
  const d = PATHS.get(key)!;
  return (
    <svg viewBox={`-0.5 -0.5 ${2 * columns + 1} ${2 * rows + 1}`} className={className} fill="none" aria-hidden="true">
      <path id={id} d={d} stroke={line} strokeWidth={weight} strokeLinejoin="round" opacity={moving ? 0.35 : 1} {...(joining ? { pathLength: 1, strokeLinecap: "round" as const, className: "kolam-joining" } : {})} />
      {moving && <path d={d} pathLength={1} stroke={line} strokeWidth={weight * 1.3} strokeLinecap="round" strokeDasharray="0.3 0.7" className="kolam-moving" />}
      {Array.from({ length: columns * rows }, (_, i) => {
        const x = 2 * (i % columns) + 1, y = 2 * Math.floor(i / columns) + 1;
        const reach = 1 - Math.hypot(x - columns, y - rows) / (columns + rows);
        return <circle key={i} cx={x} cy={y} r={0.2 + 0.34 * level * reach} fill={dot} />;
      })}
    </svg>
  );
}
