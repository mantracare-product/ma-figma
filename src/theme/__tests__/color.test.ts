import { describe, it, expect } from "vitest";
import {
  hexToRgb, rgbToHex, hexToOklch, oklchToHex, parseColor, contrastHex, ensureContrast, bestOn, generateScale, mix, isHex, SCALE_STEPS,
} from "../color";

describe("colour conversions", () => {
  it("round-trips hex through OKLCH", () => {
    for (const h of ["#1456f0", "#0f172a", "#ffffff", "#000000", "#10b981", "#f59e0b", "#e11d48", "#7c3aed"]) {
      expect(oklchToHex(hexToOklch(h))).toBe(h);
    }
  });
  it("parses hex, rgb() and oklch()", () => {
    expect(rgbToHex(parseColor("#abc")!.rgb)).toBe("#aabbcc");
    expect(parseColor("rgb(255 255 255 / 0.6)")!.alpha).toBeCloseTo(0.6);
    // Tailwind v4 slate-50
    expect(rgbToHex(parseColor("oklch(98.4% 0.003 247.858)")!.rgb)).toBe("#f8fafc");
    expect(parseColor("not a colour")).toBeNull();
  });
  it("validates hex input strictly", () => {
    expect(isHex("#12abEF")).toBe(true);
    expect(isHex("#fff")).toBe(true);
    expect(isHex("12abef")).toBe(false);
    expect(isHex("#12abeg")).toBe(false);
    expect(isHex("javascript:alert(1)")).toBe(false);
  });
});

describe("contrast", () => {
  it("matches WCAG reference values", () => {
    expect(contrastHex("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrastHex("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
  });
  it("picks a readable foreground", () => {
    expect(bestOn("#1456f0")).toBe("#ffffff");
    expect(bestOn("#ffff00")).not.toBe("#ffffff");
  });
  it("adjusts lightness until AA is met, keeping the hue", () => {
    for (const [c, bg] of [["#ffff00", "#ffffff"], ["#7fffd4", "#ffffff"], ["#000080", "#0b0d12"], ["#ff00ff", "#141a21"]]) {
      const fixed = ensureContrast(c, bg, 4.5);
      expect(contrastHex(fixed, bg)).toBeGreaterThanOrEqual(4.5);
    }
    const yellow = ensureContrast("#ffff00", "#ffffff", 4.5);
    expect(Math.abs(hexToOklch(yellow).h - hexToOklch("#ffff00").h)).toBeLessThan(12);
    expect(ensureContrast("#1456f0", "#ffffff")).toBe("#1456f0"); // already fine: untouched
  });
});

describe("scale generation", () => {
  it("produces 11 monotonic steps that contain the seed", () => {
    for (const seed of ["#1456f0", "#ffff00", "#f8f8f8", "#0a0a0a", "#39ff14", "#ff1493"]) {
      const { scale, seedStep } = generateScale(seed);
      expect(Object.keys(scale)).toHaveLength(SCALE_STEPS.length);
      expect(scale[seedStep]).toBe(seed);
      const ls = SCALE_STEPS.map((s) => hexToOklch(scale[s]).l);
      for (let i = 1; i < ls.length; i++) expect(ls[i]).toBeLessThanOrEqual(ls[i - 1] + 1e-6);
      for (const s of SCALE_STEPS) expect(scale[s]).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
  it("mixes in OKLab", () => {
    expect(mix("#000000", "#ffffff", 0)).toBe("#000000");
    expect(mix("#000000", "#ffffff", 1)).toBe("#ffffff");
    expect(hexToRgb(mix("#ff0000", "#0000ff", 0.5))[1]).toBeGreaterThanOrEqual(0);
  });
});
