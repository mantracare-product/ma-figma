/** What the current page tells the mobile app bar (title and help action). */
import { useSyncExternalStore } from "react";

export interface MobilePage {
  title: string;
  onHelp?: () => void;
  helpLabel?: string;
}

let current: MobilePage | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Publishes the page; returns a cleanup that only clears its own entry. */
export function publishMobilePage(page: MobilePage): () => void {
  current = page;
  emit();
  return () => {
    if (current !== page) return;
    current = null;
    emit();
  };
}

export function useMobilePage(): MobilePage | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
}
