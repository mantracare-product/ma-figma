import { describe, it, expect } from "vitest";
import { PAIRS, checkTokens } from "../../../scripts/theme/contrast-lib.mjs";

describe("contrast validator", () => {
  it("passes a readable pair", () => {
    expect(checkTokens({ fg: "#111111", surface: "#ffffff" })).toEqual({ checked: 1, failures: [] });
  });
  it("reports a failing text pair with its ratio and minimum", () => {
    const { failures } = checkTokens({ "fg-muted": "#aaaaaa", surface: "#ffffff" });
    expect(failures).toHaveLength(1);
    expect(failures[0]).toMatchObject({ pair: "fg-muted on surface", min: 4.5 });
    expect(failures[0].ratio).toBeLessThan(4.5);
  });
  it("holds UI boundaries to 3:1", () => {
    expect(checkTokens({ ring: "#888888", surface: "#ffffff" }).failures).toEqual([]);
    expect(checkTokens({ ring: "#cccccc", surface: "#ffffff" }).failures[0].min).toBe(3);
  });
  it("composites translucent colours before measuring", () => {
    expect(checkTokens({ fg: "rgb(0 0 0 / 0.1)", surface: "#ffffff" }).failures).toHaveLength(1);
  });
  it("covers the pairs the spec requires", () => {
    const names = PAIRS.map(([f, b]) => `${f} on ${b}`);
    for (const pair of ["link on surface", "fg-on-primary on primary", "placeholder on input-bg", "ring on surface", "control-border on surface"]) {
      expect(names).toContain(pair);
    }
  });
});
