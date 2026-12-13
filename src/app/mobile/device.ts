/** Width-class, keyboard and connectivity hooks for the phone/tablet shell. */
import { useEffect, useState, useSyncExternalStore } from "react";
import { BREAKPOINTS, useMediaQuery } from "../../hooks/useMediaQuery";

/** True below md (768px). */
export function useIsPhone(): boolean {
  return useMediaQuery(`(max-width: ${BREAKPOINTS.md - 1}px)`, false);
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("online", onChange);
      window.addEventListener("offline", onChange);
      return () => {
        window.removeEventListener("online", onChange);
        window.removeEventListener("offline", onChange);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}

const TEXT_ENTRY = 'textarea, [contenteditable="true"], input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=range]):not([type=file]):not([type=color])';

/** True while a text field has focus on a touch device, i.e. the on-screen keyboard is up. */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!window.matchMedia?.("(pointer: coarse)").matches) return;
    const update = () => setOpen(Boolean(document.activeElement?.matches(TEXT_ENTRY)));
    const onBlur = () => requestAnimationFrame(update);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", onBlur);
    return () => {
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", onBlur);
    };
  }, []);
  return open;
}
