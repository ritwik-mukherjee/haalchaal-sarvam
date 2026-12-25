import { useEffect, useRef } from "react";

/** N, P and E while a call runs. Never while someone is typing, and never with a modifier that belongs to the browser. */
export function useCallKeys(keys: Partial<Record<"n" | "p" | "e", () => void>>) {
  const latest = useRef(keys);
  latest.current = keys;
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]"))) return;
      const run = latest.current[e.key.toLowerCase() as "n"];
      if (run) { e.preventDefault(); run(); }
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, []);
}
