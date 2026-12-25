import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";

const WIDE = 1280, EDGE = 24, MOST = 1320, LIFT = 18;
/**
 * On a wide screen the call fills exactly what is left of the window: nothing about a live call may be below the fold.
 * It is measured, because the banner above and the menu beside it change with the mode and the window.
 */
export function useStudioBox(on: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({});
  useLayoutEffect(() => {
    const box = ref.current;
    if (!on || !box) return;
    const fit = () => {
      if (innerWidth < WIDE) return setStyle({});
      const { left } = box.getBoundingClientRect();
      // Measured on the page around it, because the box itself has been moved.
      const main = box.closest("main")!, space = getComputedStyle(main);
      const top = main.getBoundingClientRect().top + Number.parseFloat(space.paddingTop) - LIFT;
      const height = Math.max(520, innerHeight - (top + scrollY) - 16);
      // The page leaves room under its content. This takes it back, so the window has nothing to scroll.
      const below = Number.parseFloat(space.paddingBottom) || 0;
      setStyle({ height, width: Math.min(MOST, document.documentElement.clientWidth - left - EDGE), marginTop: -LIFT, marginBottom: 16 - below });
    };
    fit();
    const watcher = new ResizeObserver(fit);
    watcher.observe(document.documentElement);
    addEventListener("resize", fit);
    return () => { watcher.disconnect(); removeEventListener("resize", fit); };
  }, [on]);
  return { ref, style };
}
