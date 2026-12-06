import React, { useEffect, useState } from "react";
import { motion } from "motion/react";

const SHAPE_1 =
  "M50 8 C72 7, 88 22, 89 46 C90 70, 74 88, 50 89 C26 90, 8 74, 7 48 C6 24, 28 9, 50 8 Z";
const SHAPE_2 =
  "M53 10 C76 13, 89 29, 86 52 C83 75, 67 89, 45 87 C23 85, 8 67, 10 44 C12 21, 30 7, 53 10 Z";
const SHAPE_3 =
  "M47 9 C69 6, 87 24, 88 48 C89 72, 71 89, 48 88 C25 87, 7 70, 9 46 C11 22, 25 12, 47 9 Z";

export const MiraBlob: React.FC = () => {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  return (
    <div className="ma-mira-wrap" aria-hidden="true">
      <svg
        className="ma-mira-svg"
        viewBox="0 0 96 96"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="miraOrbGrad" x1="10" y1="8" x2="86" y2="88" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#043570" />
            <stop offset="52%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#00C0FF" />
          </linearGradient>
        </defs>

        {reducedMotion ? (
          <circle cx="48" cy="48" r="40" fill="url(#miraOrbGrad)" />
        ) : (
          <motion.g
            style={{ transformOrigin: "48px 48px" }}
            animate={{
              rotate: [-4, 5, -3, 4, -4],
              scale: [1, 1.04, 0.97, 1.03, 1],
            }}
            transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
          >
            <motion.path
              d={SHAPE_1}
              fill="url(#miraOrbGrad)"
              animate={{ d: [SHAPE_1, SHAPE_2, SHAPE_3, SHAPE_1] }}
              transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }}
            />
          </motion.g>
        )}

        {/* Faint inner highlight */}
        <ellipse
          cx="35"
          cy="30"
          rx="16"
          ry="9"
          transform="rotate(-24 35 30)"
          fill="#FFFFFF"
          fillOpacity="0.14"
        />
      </svg>
    </div>
  );
};

export default MiraBlob;
