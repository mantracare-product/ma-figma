import { ClientPortalFeaturesConfig } from "../../../lib/clientPortalSettingsStore";

export type PortalPreviewCardId =
  | "appointments"
  | "forms"
  | "billing"
  | "messages"
  | "careBot";

export type StackPhase = "stacking" | "holding" | "unstacking" | "resting";

export interface PortalPreviewCardMeta {
  id: PortalPreviewCardId;
  featureKey: keyof ClientPortalFeaturesConfig;
  title: string;
  caption: string;
}

export const PORTAL_PREVIEW_CARDS: PortalPreviewCardMeta[] = [
  {
    id: "appointments",
    featureKey: "appointments",
    title: "Appointments & booking",
    caption: "Contacts book and reschedule visits in seconds.",
  },
  {
    id: "forms",
    featureKey: "forms",
    title: "Intake forms",
    caption: "Collect signed intake forms before they arrive.",
  },
  {
    id: "billing",
    featureKey: "billing",
    title: "Billing & payments",
    caption: "Share invoices and collect online payments.",
  },
  {
    id: "messages",
    featureKey: "messages",
    title: "Messages",
    caption: "Two-way messaging with your care team.",
  },
  {
    id: "careBot",
    featureKey: "careBot",
    title: "AI assistant",
    caption: "Instant answers and guidance 24/7.",
  },
];

export function getVisiblePortalPreviewCards(
  features: Partial<ClientPortalFeaturesConfig>
): { cards: PortalPreviewCardMeta[]; isStaticFallback: boolean } {
  const enabled = PORTAL_PREVIEW_CARDS.filter((c) => Boolean(features[c.featureKey]));
  if (enabled.length < 3) {
    return {
      cards: enabled.length > 0 ? [enabled[0]] : [PORTAL_PREVIEW_CARDS[0]],
      isStaticFallback: true,
    };
  }
  return { cards: enabled, isStaticFallback: false };
}

export function shouldAutoAdvancePreview(params: {
  cardCount: number;
  isStaticFallback: boolean;
  reducedMotion: boolean;
  isPaused: boolean;
  isTabHidden: boolean;
  isInView: boolean;
}): boolean {
  if (params.isStaticFallback || params.cardCount < 3) return false;
  if (params.reducedMotion || params.isPaused || params.isTabHidden || !params.isInView) {
    return false;
  }
  return true;
}

export interface BuildStackCardStyle {
  translateY: number;
  scale: number;
  opacity: number;
  zIndex: number;
  isLanded: boolean;
  dimPercent: number;
}

const BUILD_DEPTH_OPACITIES = [1, 0.85, 0.65, 0.45, 0.3];

export function getBuildStackCardStyle(
  cardIndex: number,
  stackCount: number,
  totalCards: number,
  reducedMotion: boolean
): BuildStackCardStyle {
  const effectiveCount = reducedMotion ? totalCards : stackCount;
  const depth = effectiveCount - 1 - cardIndex;
  if (depth < 0) {
    return {
      translateY: 120,
      scale: 0.96,
      opacity: 0,
      zIndex: cardIndex + 1,
      isLanded: false,
      dimPercent: 0,
    };
  }
  const translateY = depth === 0 ? 0 : -14 * depth;
  const scale = Number((1 - 0.04 * depth).toFixed(2));
  const opacity = BUILD_DEPTH_OPACITIES[Math.min(depth, BUILD_DEPTH_OPACITIES.length - 1)];
  const dimPercent = depth === 0 ? 0 : Math.min(10, 3 * depth);
  return {
    translateY,
    scale,
    opacity,
    zIndex: cardIndex + 1,
    isLanded: true,
    dimPercent,
  };
}

export interface StackLoopState {
  stackCount: number;
  phase: StackPhase;
}

/** Pure state transition for the stacking → holding → unstacking → resting → stacking loop. */
export function nextStackLoopState(
  current: StackLoopState,
  totalCards: number
): { next: StackLoopState; delayMs: number } {
  const { stackCount, phase } = current;
  if (phase === "resting") {
    return {
      next: { stackCount: 1, phase: "stacking" },
      delayMs: 500,
    };
  }
  if (phase === "stacking") {
    if (stackCount < totalCards) {
      return {
        next: { stackCount: stackCount + 1, phase: "stacking" },
        delayMs: 900,
      };
    }
    return {
      next: { stackCount: totalCards, phase: "holding" },
      delayMs: 0,
    };
  }
  if (phase === "holding") {
    return {
      next: { stackCount: Math.max(0, totalCards - 1), phase: "unstacking" },
      delayMs: 2400,
    };
  }
  // phase === "unstacking"
  if (stackCount > 0) {
    return {
      next: { stackCount: stackCount - 1, phase: "unstacking" },
      delayMs: 700,
    };
  }
  return {
    next: { stackCount: 0, phase: "resting" },
    delayMs: 700,
  };
}
