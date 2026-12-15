/**
 * The kiosk is laid out on a fixed logical stage and scaled to the screen.
 *
 * Landscape is 1280x720 and grows in the spare direction. Portrait is always 768
 * wide; its height follows the screen, within limits, and it is anchored to the
 * bottom edge. The matching styles switch on the same "taller than wide" test.
 */

import React, { useEffect, useState } from 'react';

export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 720;
export const PORTRAIT_WIDTH = 768;
/** Low enough for a 768x858 browser window to keep its full width. */
export const PORTRAIT_MIN_HEIGHT = 850;
export const PORTRAIT_MAX_HEIGHT = 1180;

/** The bottom of the home screen's cards and Start button, plus a small gap. */
export const HOME_CLEARANCE = 312;
/** Share of the avatar's square frame that the figure fills, from the bottom. */
const FIGURE = 0.9;

export function stageSize(width: number, height: number) {
  if (height <= width) {
    const scale = Math.min(width / STAGE_WIDTH, height / STAGE_HEIGHT) || 1;
    return { scale, width: width / scale, height: height / scale, left: 0, top: 0 };
  }
  let scale = width / PORTRAIT_WIDTH;
  let logical = height / scale;
  if (logical < PORTRAIT_MIN_HEIGHT) {
    logical = PORTRAIT_MIN_HEIGHT;
    scale = height / logical;
  }
  logical = Math.min(logical, PORTRAIT_MAX_HEIGHT);
  return {
    scale,
    width: PORTRAIT_WIDTH,
    height: logical,
    left: (width - PORTRAIT_WIDTH * scale) / 2,
    top: height - logical * scale,
  };
}

/**
 * Where the avatar stands on a portrait stage of the given height. It is drawn
 * at its home size and moved to the task corner with a transform only.
 */
export function portraitAvatar(stageHeight: number) {
  const homeBox = Math.min(stageHeight * 0.74, stageHeight - HOME_CLEARANCE) / FIGURE;
  const figure = Math.min(420, stageHeight * 0.41);
  const splitBox = figure / FIGURE;
  // Pushed past the left edge so the head is whole and the body ends by x=325.
  const splitLeft = -130 * (figure / 420);
  const homeLeft = (PORTRAIT_WIDTH - homeBox) / 2;
  return { homeBox, figure, splitBox, splitLeft, shift: splitLeft - homeLeft, shrink: splitBox / homeBox };
}

const measure = () =>
  typeof window === 'undefined'
    ? stageSize(STAGE_WIDTH, STAGE_HEIGHT)
    : stageSize(window.innerWidth, window.innerHeight);

export const KioskStage: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [size, setSize] = useState(measure);
  useEffect(() => {
    const onResize = () => setSize(measure());
    window.addEventListener('resize', onResize);
    onResize();
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const avatar = portraitAvatar(size.height);

  return (
    <div
      className="kiosk-stage"
      style={
        {
          width: size.width,
          height: size.height,
          left: size.left,
          top: size.top,
          transform: `scale(${size.scale})`,
          '--stage-scale': size.scale,
          '--home-box': `${avatar.homeBox}px`,
          '--av': `${avatar.figure}px`,
          '--av-shift': `${avatar.shift}px`,
          '--av-shrink': avatar.shrink,
        } as React.CSSProperties
      }
    >
      {children}
    </div>
  );
};
