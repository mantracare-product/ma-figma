/**
 * The kiosk is laid out on a 1280x720 stage and scaled to the screen. On other
 * shapes the stage grows in the spare direction, so it always fills the screen
 * and its bottom edge is the screen's bottom edge. A screen taller than it is
 * wide gets a 768x1024 stage; the matching styles use the same test in CSS.
 */

import React, { useEffect, useState } from 'react';

export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 720;
export const PORTRAIT_WIDTH = 768;
export const PORTRAIT_HEIGHT = 1024;

export function stageSize(width: number, height: number) {
  const portrait = height > width;
  const scale =
    Math.min(width / (portrait ? PORTRAIT_WIDTH : STAGE_WIDTH), height / (portrait ? PORTRAIT_HEIGHT : STAGE_HEIGHT)) || 1;
  return { scale, width: width / scale, height: height / scale };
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

  return (
    <div
      className="kiosk-stage"
      // --stage-h lets styles size things by stage height and still animate them.
      style={
        {
          width: size.width,
          height: size.height,
          transform: `scale(${size.scale})`,
          '--stage-h': `${size.height}px`,
        } as React.CSSProperties
      }
    >
      {children}
    </div>
  );
};
