import { describe, it, expect } from "vitest";
import {
  deriveQRStatus,
  validateQRForm,
  ClientPortalQRCode,
} from "../clientPortalSettingsStore";
import {
  parsePortalSectionFromSearch,
  buildPortalSectionUrl,
} from "../../app/components/settings/ClientPortalSettingsTab";
import {
  getVisiblePortalPreviewCards,
  shouldAutoAdvancePreview,
  getBuildStackCardStyle,
  nextStackLoopState,
} from "../../app/components/settings/portalPreviewMeta";
import { PRESETS, presetModes } from "../../theme/presets";
import { buildTokens } from "../../theme/tokens";
import { mix, contrastHex } from "../../theme/color";

const makeQR = (overrides: Partial<ClientPortalQRCode> = {}): ClientPortalQRCode => ({
  id: "qr_test_1",
  name: "Front Desk Check-In",
  createdAt: "2026-01-01T10:00:00.000Z",
  pipelineId: "wf_1",
  pipelineName: "Patient Intake",
  stageId: "s1",
  stageName: "New",
  workflows: [{ pipelineId: "wf_1", pipelineName: "Patient Intake", stageId: "s1", stageName: "New", taskTemplateIds: ["tpl_1"] }],
  taskTemplateIds: ["tpl_1"],
  ...overrides,
});

describe("deriveQRStatus", () => {
  const now = new Date("2026-06-15T12:00:00.000Z");

  it("returns Active by default for legacy QR codes missing optional fields", () => {
    expect(deriveQRStatus(makeQR(), now)).toBe("Active");
  });

  it("returns Paused when isActive is false", () => {
    expect(deriveQRStatus(makeQR({ isActive: false }), now)).toBe("Paused");
  });

  it("returns Expired when expiresAt is in the past", () => {
    expect(deriveQRStatus(makeQR({ expiresAt: "2026-06-14T23:59:59.000Z" }), now)).toBe("Expired");
  });

  it("returns Active when expiresAt is in the future", () => {
    expect(deriveQRStatus(makeQR({ expiresAt: "2026-06-16T00:00:00.000Z" }), now)).toBe("Active");
  });

  it("returns Expired when scanCount reaches or exceeds maxScans", () => {
    expect(deriveQRStatus(makeQR({ maxScans: 10, scanCount: 10 }), now)).toBe("Expired");
    expect(deriveQRStatus(makeQR({ maxScans: 10, scanCount: 12 }), now)).toBe("Expired");
  });

  it("returns Active when scanCount is below maxScans", () => {
    expect(deriveQRStatus(makeQR({ maxScans: 10, scanCount: 9 }), now)).toBe("Active");
  });
});

describe("Contact Portal tab/URL sync helpers", () => {
  it("defaults to features when section param is missing or invalid", () => {
    expect(parsePortalSectionFromSearch("")).toBe("features");
    expect(parsePortalSectionFromSearch("?tab=contact-portal")).toBe("features");
    expect(parsePortalSectionFromSearch("?section=unknown")).toBe("features");
  });

  it("parses valid section query parameters", () => {
    expect(parsePortalSectionFromSearch("?section=features")).toBe("features");
    expect(parsePortalSectionFromSearch("?tab=contact-portal&section=teleconsulting")).toBe("teleconsulting");
    expect(parsePortalSectionFromSearch("?section=qr-codes")).toBe("qr-codes");
  });

  it("preserves existing query params when building section URL", () => {
    const next = buildPortalSectionUrl("http://localhost:5173/settings/org?tab=contact-portal", "qr-codes");
    expect(next).toBe("/settings/org?tab=contact-portal&section=qr-codes");
  });
});

describe("validateQRForm", () => {
  it("requires a non-empty name and at least one workflow", () => {
    const res = validateQRForm({ name: "   ", workflowCount: 0 });
    expect(res.name).toBeTruthy();
    expect(res.workflows).toBeTruthy();
  });

  it("passes when name and workflowCount >= 1 are provided", () => {
    const res = validateQRForm({ name: "Lobby Kiosk", workflowCount: 2 });
    expect(res.name).toBeUndefined();
    expect(res.workflows).toBeUndefined();
  });
});

describe("PortalPreviewCardStack helpers", () => {
  it("returns all 5 cards in the specified order when all features are enabled", () => {
    const res = getVisiblePortalPreviewCards({
      appointments: true,
      forms: true,
      billing: true,
      messages: true,
      careBot: true,
    });
    expect(res.isStaticFallback).toBe(false);
    expect(res.cards.map((c) => c.id)).toEqual([
      "appointments",
      "forms",
      "billing",
      "messages",
      "careBot",
    ]);
  });

  it("skips disabled features while preserving order", () => {
    const res = getVisiblePortalPreviewCards({
      appointments: true,
      forms: false,
      billing: true,
      messages: false,
      careBot: true,
    });
    expect(res.isStaticFallback).toBe(false);
    expect(res.cards.map((c) => c.id)).toEqual(["appointments", "billing", "careBot"]);
  });

  it("falls back to a static single card when fewer than 3 features are enabled", () => {
    const res = getVisiblePortalPreviewCards({
      appointments: false,
      forms: true,
      billing: true,
      messages: false,
      careBot: false,
    });
    expect(res.isStaticFallback).toBe(true);
    expect(res.cards.map((c) => c.id)).toEqual(["forms"]);
  });

  it("disables auto-advance under reduced motion, pause, hidden tab, or off-screen", () => {
    const base = {
      cardCount: 5,
      isStaticFallback: false,
      reducedMotion: false,
      isPaused: false,
      isTabHidden: false,
      isInView: true,
    };
    expect(shouldAutoAdvancePreview(base)).toBe(true);
    expect(shouldAutoAdvancePreview({ ...base, reducedMotion: true })).toBe(false);
    expect(shouldAutoAdvancePreview({ ...base, isPaused: true })).toBe(false);
    expect(shouldAutoAdvancePreview({ ...base, isTabHidden: true })).toBe(false);
    expect(shouldAutoAdvancePreview({ ...base, isInView: false })).toBe(false);
    expect(shouldAutoAdvancePreview({ ...base, isStaticFallback: true })).toBe(false);
  });

  it("computes depth transforms per stackIndex as cards build up from the bottom", () => {
    // stackIndex = 0: all cards waiting below
    expect(getBuildStackCardStyle(0, 0, 5, false)).toMatchObject({
      translateY: 120,
      scale: 0.96,
      opacity: 0,
      isLanded: false,
    });

    // stackIndex = 2: card 1 in front, card 0 pushed back 1 step, card 2 waiting
    expect(getBuildStackCardStyle(1, 2, 5, false)).toMatchObject({
      translateY: 0,
      scale: 1,
      opacity: 1,
      zIndex: 2,
      isLanded: true,
    });
    expect(getBuildStackCardStyle(0, 2, 5, false)).toMatchObject({
      translateY: -14,
      scale: 0.96,
      opacity: 0.85,
      zIndex: 1,
      isLanded: true,
    });
    expect(getBuildStackCardStyle(2, 2, 5, false)).toMatchObject({
      translateY: 120,
      opacity: 0,
      isLanded: false,
    });

    // stackIndex = 5: full 5-card deck
    const full = [0, 1, 2, 3, 4].map((i) => getBuildStackCardStyle(i, 5, 5, false));
    expect(full.map((s) => s.translateY)).toEqual([-56, -42, -28, -14, 0]);
    expect(full.map((s) => s.scale)).toEqual([0.84, 0.88, 0.92, 0.96, 1]);
    expect(full.map((s) => s.opacity)).toEqual([0.3, 0.45, 0.65, 0.85, 1]);
  });

  it("renders the complete static 5-card stack under reduced motion", () => {
    const reduced = [0, 1, 2, 3, 4].map((i) => getBuildStackCardStyle(i, 0, 5, true));
    expect(reduced.map((s) => s.translateY)).toEqual([-56, -42, -28, -14, 0]);
    expect(reduced.map((s) => s.scale)).toEqual([0.84, 0.88, 0.92, 0.96, 1]);
    expect(reduced.map((s) => s.opacity)).toEqual([0.3, 0.45, 0.65, 0.85, 1]);
  });

  it("transitions cleanly through stacking -> holding -> unstacking -> resting -> stacking", () => {
    let state = { stackCount: 0, phase: "resting" as const };
    // resting -> stacking(1)
    let step = nextStackLoopState(state, 5);
    expect(step.next).toEqual({ stackCount: 1, phase: "stacking" });
    expect(step.delayMs).toBe(500);

    // stacking 1 -> 5
    state = step.next as any;
    for (let expected = 2; expected <= 5; expected++) {
      step = nextStackLoopState(state, 5);
      expect(step.next).toEqual({ stackCount: expected, phase: "stacking" });
      expect(step.delayMs).toBe(900);
      state = step.next as any;
    }

    // stacking(5) -> holding
    step = nextStackLoopState(state, 5);
    expect(step.next).toEqual({ stackCount: 5, phase: "holding" });

    // holding -> unstacking(4) after 2.4s
    step = nextStackLoopState(step.next, 5);
    expect(step.next).toEqual({ stackCount: 4, phase: "unstacking" });
    expect(step.delayMs).toBe(2400);

    // unstacking 4 -> 0
    state = step.next as any;
    for (let expected = 3; expected >= 0; expected--) {
      step = nextStackLoopState(state, 5);
      expect(step.next).toEqual({ stackCount: expected, phase: "unstacking" });
      expect(step.delayMs).toBe(700);
      state = step.next as any;
    }

    // unstacking(0) -> resting
    step = nextStackLoopState(state, 5);
    expect(step.next).toEqual({ stackCount: 0, phase: "resting" });
    expect(step.delayMs).toBe(700);
  });
});

describe("Contact Portal banner contrast across all 12 themes x light/dark modes", () => {
  it("passes WCAG contrast for title, body/caption, and primary button on every theme and mode", () => {
    for (const preset of PRESETS) {
      for (const mode of presetModes(preset)) {
        const t = buildTokens(preset, mode);
        const primary = t["primary"];
        const card = t["card"];
        const bg = t["background"];
        const fg = t["foreground"];
        const mutedFg = t["muted-foreground"];
        const primaryFg = t["primary-foreground"];

        const bannerMuted = mix(mutedFg, fg, 0.3);

        const startBg =
          mode === "light" ? mix(card, primary, 0.08) : mix(bg, primary, 0.26);
        const endBg =
          mode === "light" ? mix(bg, primary, 0.03) : mix(bg, primary, 0.1);

        // Large title >= 3.0 (actually >= 4.5)
        expect(
          contrastHex(fg, startBg),
          `${preset.id} ${mode} title on startBg`
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastHex(fg, endBg),
          `${preset.id} ${mode} title on endBg`
        ).toBeGreaterThanOrEqual(4.5);

        // Body & feature caption >= 4.5
        expect(
          contrastHex(bannerMuted, startBg),
          `${preset.id} ${mode} --cpb-muted on startBg`
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastHex(bannerMuted, endBg),
          `${preset.id} ${mode} --cpb-muted on endBg`
        ).toBeGreaterThanOrEqual(4.5);

        // Primary CTA button >= 4.5
        expect(
          contrastHex(primaryFg, primary),
          `${preset.id} ${mode} primary-foreground on primary`
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
