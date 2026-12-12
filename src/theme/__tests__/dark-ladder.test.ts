import { describe, expect, it } from "vitest";
import { PRESETS, presetModes } from "../presets";
import { buildTokens } from "../tokens";
import { checkLadder } from "../../../scripts/theme/contrast-lib.mjs";

describe("dark surface ladder", () => {
  const dark = PRESETS.filter((p) => presetModes(p).includes("dark"));
  it("steps every surface level and keeps text and controls readable", () => {
    for (const p of dark) expect([p.id, checkLadder(buildTokens(p, "dark")).failures]).toEqual([p.id, []]);
  });
  it("uses faint translucent hairlines", () => {
    for (const p of dark) expect(buildTokens(p, "dark").line).toMatch(/^rgb\(255 255 255 \/ 0\.0[5-7]/);
  });
  it("leaves light themes' hairlines solid", () => {
    for (const p of PRESETS.filter((q) => presetModes(q).includes("light"))) expect(buildTokens(p, "light").line).not.toContain("255 255 255 / 0.0");
  });
});
