/**
 * The portrait home <-> task move: taps are held off while it runs, and a copy
 * of the task panel animates out after React has removed the real one.
 */

import { useCallback, useLayoutEffect, useRef, useState } from 'react';

/** A little longer than the avatar's 500ms move and the panel's arrival. */
const MOVE_MS = 600;

const animates = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(max-aspect-ratio: 999/1000)').matches &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useKioskTransition(onTask: boolean) {
  const [moving, setMoving] = useState(false);
  const previous = useRef(onTask);

  useLayoutEffect(() => {
    if (previous.current === onTask) return;
    previous.current = onTask;
    if (!animates()) return;
    setMoving(true);
    const timer = setTimeout(() => setMoving(false), MOVE_MS);
    return () => clearTimeout(timer);
  }, [onTask]);

  const panel = useRef<HTMLElement | null>(null);
  const stills = useRef<(HTMLCanvasElement | null)[]>([]);

  /**
   * Keeps the camera's last frame. Call it on a tap, before the tap's handler
   * stops the camera: the leaving copy of the panel would otherwise be black.
   */
  const snapshot = useCallback(() => {
    stills.current = Array.from(panel.current?.querySelectorAll('video') ?? [], (video) => {
      if (!video.videoWidth) return null;
      const still = document.createElement('canvas');
      still.width = video.videoWidth;
      still.height = video.videoHeight;
      still.getContext('2d')?.drawImage(video, 0, 0);
      still.className = video.className;
      still.style.cssText = video.style.cssText;
      return still;
    });
  }, []);

  const panelRef = useCallback((node: HTMLElement | null) => {
    if (node) {
      panel.current = node;
      return;
    }
    const leaving = panel.current;
    panel.current = null;
    if (!leaving?.parentElement || !animates()) return;
    const copy = leaving.cloneNode(true) as HTMLElement;
    copy.classList.add('is-leaving');
    copy.setAttribute('aria-hidden', 'true');
    copy.setAttribute('inert', '');
    copy.querySelectorAll('video').forEach((blank, i) => {
      const still = stills.current[i];
      if (still) blank.replaceWith(still);
    });
    stills.current = [];
    leaving.parentElement.appendChild(copy);
    setTimeout(() => copy.remove(), 320);
  }, []);

  return { moving, panelRef, snapshot };
}
