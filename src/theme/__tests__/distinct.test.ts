import { describe, expect, it, vi } from "vitest";

vi.stubEnv("DISTINCT_LIB", "1");
const { matrix, isDistinct, LIMITS } = await import("../../../scripts/theme/check-distinct.mjs");

describe("preset distinctness", () => {
  it("keeps every pair of presets apart in both modes", () => {
    for (const mode of ["light", "dark"]) expect(matrix(mode).filter((r: any) => !isDistinct(r))).toEqual([]);
  });
  it("rejects two true-black themes with the same action colour", () => {
    expect(isDistinct({ surface: 0.057, primary: 0.05, black: true, glass: false })).toBe(false);
  });
  it("rejects a glass theme whose surfaces match another theme", () => {
    expect(isDistinct({ surface: LIMITS.glassSurface / 2, primary: 0.4, black: false, glass: true })).toBe(false);
  });
});
