import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../config";
import { withPreset } from "../presetSwitch";

const config = { ...DEFAULT_CONFIG, preset: "classic", primary: "#ff0000" };

describe("switching preset", () => {
  it("drops custom colours", () => {
    expect(withPreset(config, "mint")).toMatchObject({ preset: "mint", primary: undefined });
  });
  it("gives glass themes their ambient light and takes it away again", () => {
    const glass = withPreset(config, "crystal");
    expect(glass.background).toMatchObject({ type: "ambient", glass: true });
    expect(withPreset(glass, "slate").background).toMatchObject({ type: "none", glass: false });
  });
  it("falls back to Classic for unknown ids", () => {
    expect(withPreset(config, "gone").preset).toBe("classic");
  });
});
