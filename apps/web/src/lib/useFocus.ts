import { useEffect, useRef } from "react";

/** Puts the focus on an element when `key` changes, for when the button that was pressed has gone. */
export function useFocusOnChange<T extends HTMLElement>(key: unknown) {
  const ref = useRef<T>(null);
  const before = useRef(key);
  useEffect(() => {
    if (Object.is(before.current, key)) return;
    before.current = key;
    ref.current?.focus();
  }, [key]);
  return ref;
}

/** Puts the focus on an element as it appears, for a view that replaces another. */
export function useFocusOnMount<T extends HTMLElement>(on = true) {
  const ref = useRef<T>(null);
  useEffect(() => { if (on) ref.current?.focus({ preventScroll: true }); }, [on]);
  return ref;
}
