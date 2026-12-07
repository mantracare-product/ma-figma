import React, { useEffect, useRef, useState } from "react";
import "./MiraMascot.css";

export type MiraMascotAnimation = "idle" | "none";

export interface MiraMascotProps {
  /** Width and height of the mascot in pixels. Defaults to 56. */
  size?: number;
  /** Animation mode: "idle" enables gentle breathing and natural blinking; "none" keeps the mascot static. */
  animation?: MiraMascotAnimation;
  /** Optional additional CSS class name(s). */
  className?: string;
  /** Accessible label. When omitted, the mascot is treated as decorative (aria-hidden). */
  ariaLabel?: string;
}

const MIN_BLINK_INTERVAL_MS = 1800;
const MAX_BLINK_INTERVAL_MS = 3000;
const DOUBLE_BLINK_GAP_MS = 140;
const BLINK_DURATION_MS = 380;

function getRandomBlinkDelay(): number {
  return (
    MIN_BLINK_INTERVAL_MS +
    Math.floor(Math.random() * (MAX_BLINK_INTERVAL_MS - MIN_BLINK_INTERVAL_MS + 1))
  );
}

/**
 * Mira — MantraAssist's organic M-shaped brand mascot with gentle idle
 * breathing and simultaneous natural eye blinking.
 */
export const MiraMascot: React.FC<MiraMascotProps> = ({
  size = 56,
  animation = "idle",
  className,
  ariaLabel,
}) => {
  const [isBlinking, setIsBlinking] = useState(false);
  const [isPageHidden, setIsPageHidden] = useState<boolean>(() => {
    if (typeof document === "undefined") return false;
    return document.hidden;
  });
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  const scheduleTimerRef = useRef<number | null>(null);
  const blinkEndTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };

    mediaQuery.addEventListener?.("change", handleChange);
    return () => {
      mediaQuery.removeEventListener?.("change", handleChange);
    };
  }, []);

  useEffect(() => {
    const clearTimers = () => {
      if (scheduleTimerRef.current !== null) {
        window.clearTimeout(scheduleTimerRef.current);
        scheduleTimerRef.current = null;
      }
      if (blinkEndTimerRef.current !== null) {
        window.clearTimeout(blinkEndTimerRef.current);
        blinkEndTimerRef.current = null;
      }
    };

    if (animation !== "idle" || prefersReducedMotion) {
      clearTimers();
      setIsBlinking(false);
      return;
    }

    const runDoubleBlink = () => {
      if (typeof document !== "undefined" && document.hidden) return;

      // First blink
      setIsBlinking(true);
      blinkEndTimerRef.current = window.setTimeout(() => {
        setIsBlinking(false);

        // Brief gap before second blink
        scheduleTimerRef.current = window.setTimeout(() => {
          if (typeof document !== "undefined" && document.hidden) return;

          // Second blink
          setIsBlinking(true);
          blinkEndTimerRef.current = window.setTimeout(() => {
            setIsBlinking(false);
            scheduleNextBlink();
          }, BLINK_DURATION_MS);
        }, DOUBLE_BLINK_GAP_MS);
      }, BLINK_DURATION_MS);
    };

    const scheduleNextBlink = () => {
      clearTimers();
      if (typeof document !== "undefined" && document.hidden) return;

      scheduleTimerRef.current = window.setTimeout(runDoubleBlink, getRandomBlinkDelay());
    };

    const handleVisibilityChange = () => {
      const hidden = document.hidden;
      setIsPageHidden(hidden);
      if (hidden) {
        clearTimers();
        setIsBlinking(false);
      } else {
        scheduleNextBlink();
      }
    };

    if (typeof document !== "undefined") {
      setIsPageHidden(document.hidden);
      document.addEventListener("visibilitychange", handleVisibilityChange);
      if (!document.hidden) {
        scheduleNextBlink();
      }
    }

    return () => {
      clearTimers();
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      }
    };
  }, [animation, prefersReducedMotion]);

  const isIdleActive = animation === "idle" && !prefersReducedMotion;

  const rootClassName = [
    "mira-mascot",
    isIdleActive ? "is-idle" : "",
    isIdleActive && isPageHidden ? "is-paused" : "",
    isBlinking ? "is-blinking" : "",
    className || "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span
      className={rootClassName}
      style={{ width: size, height: size }}
      role={ariaLabel ? "img" : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
    >
      <svg
        className="mira-mascot-svg"
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <g className="mira-character-group">
          {/* Left Eye — open arch & closed curve */}
          <path
            className="mira-eye mira-eye-open mira-eye-left"
            d="M 14 16 C 16 10, 21 10, 23 16"
            stroke="#043670"
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className="mira-eye mira-eye-closed mira-eye-left"
            d="M 14 15 Q 18.5 17, 23 15"
            stroke="#043670"
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Right Eye — open arch & closed curve */}
          <path
            className="mira-eye mira-eye-open mira-eye-right"
            d="M 40 13.5 C 42 7.5, 47 7.5, 49 13.5"
            stroke="#043670"
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className="mira-eye mira-eye-closed mira-eye-right"
            d="M 40 12.5 Q 44.5 14.5, 49 12.5"
            stroke="#043670"
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Organic Soft M Character Body */}
          <path
            className="mira-body"
            d="M 11.5 53 C 7.5 53, 6 49.5, 7 45.5 C 9 36, 12.5 22, 18.5 22 C 24.5 22, 26.5 35.5, 31.5 35.5 C 36.5 35.5, 38.5 19.5, 44.5 19.5 C 50.5 19.5, 53.5 27, 51.5 35.5 C 50.5 38.5, 48.5 39.5, 46.5 39.5 C 43.5 39.5, 42 36.5, 41.5 33.5 C 39.5 39, 36 44.5, 31.5 44.5 C 26.5 44.5, 22.5 36.5, 20.5 33.5 C 18.5 40, 16.5 53, 11.5 53 Z"
            fill="#043670"
          />

          {/* Final-leg Cyan Accent Dot — moves with character group */}
          <circle className="mira-dot" cx="46.5" cy="50" r="4.6" fill="#00B8FF" />
        </g>
      </svg>
    </span>
  );
};

export default MiraMascot;
