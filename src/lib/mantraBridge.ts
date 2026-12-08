/**
 * Link between MA (this app) and RCM.MA (the claims team's app), for the prototype.
 * No backend: the two apps talk through window.postMessage. "Claims team view" opens RCM.MA in its own tab
 * and keeps the window handle; RCM.MA answers through window.opener. Messages are state snapshots, so
 * either side can reload and catch up on the next "hello".
 */
export const BRIDGE = "mantra-bridge";
const URL_KEY = "mantra_rcm_ma_url";
const WINDOW_NAME = "rcm-ma";

export const rcmMaUrl = (): string =>
  localStorage.getItem(URL_KEY) || (import.meta as any).env?.VITE_RCM_MA_URL || "https://rcmma.vercel.app";

export const setRcmMaUrl = (u: string) => localStorage.setItem(URL_KEY, u);

let win: Window | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((s) => s());

export function adoptWindow(w: Window | null) {
  if (w && w !== win) {
    win = w;
    emit();
  }
}

export const isLinked = () => !!win && !win.closed;

export function onLinkChange(fn: () => void) {
  subs.add(fn);
  return () => subs.delete(fn);
}

/** Open RCM.MA (or bring it forward if it is already open). */
export function openClaimsTeamApp() {
  if (win && !win.closed) {
    win.focus();
    return;
  }
  win = window.open(rcmMaUrl(), WINDOW_NAME);
  emit();
}

export function sendToRcm(msg: Record<string, unknown>): boolean {
  if (!win || win.closed) return false;
  win.postMessage({ app: BRIDGE, v: 1, ...msg }, "*");
  return true;
}
