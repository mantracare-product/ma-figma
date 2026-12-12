import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../config";
import { isCustomized, lockedMode, previewTheme, startDraft, withPreset } from "../draft";

const config = { ...DEFAULT_CONFIG, mode: "light" as const, preset: "classic" };

describe("theme drafts", () => {
  it("starts from the saved theme for the active preset, and clean defaults for another", () => {
    const custom = { ...config, primary: "#ff0000" };
    expect(startDraft(custom, "classic")).toBe(custom);
    const other = startDraft(custom, "mint");
    expect(other.preset).toBe("mint");
    expect(other.primary).toBeUndefined();
    expect(custom.primary).toBe("#ff0000");
  });
  it("gives glass themes their ambient light and takes it away again", () => {
    const glass = withPreset(config, "crystal");
    expect(glass.background).toMatchObject({ type: "ambient", glass: true });
    expect(withPreset(glass, "slate").background).toMatchObject({ type: "none", glass: false });
  });
  it("locks single-mode presets", () => {
    expect(lockedMode("noir")).toBe("dark");
    expect(lockedMode("indigo")).toBeNull();
    expect(previewTheme(withPreset(config, "noir"), false).mode).toBe("dark");
  });
  it("follows the system for system mode", () => {
    expect(previewTheme({ ...config, mode: "system" }, true).mode).toBe("dark");
  });
  it("scopes a preview to its own variables", () => {
    const indigo = previewTheme(withPreset(config, "indigo"), false);
    expect(indigo.vars["--primary"]).toBeTruthy();
    expect(indigo.chrome?.["--sidebar-bg"]).toBeTruthy();
    expect(indigo.vars["--primary"]).not.toBe(previewTheme(config, false).vars["--primary"]);
  });
  it("falls back to Classic for unknown ids", () => {
    expect(withPreset(config, "gone").preset).toBe("classic");
    expect(lockedMode("gone")).toBeNull();
  });
  it("reports customization", () => {
    expect(isCustomized(config)).toBe(false);
    expect(isCustomized(withPreset(config, "crystal"))).toBe(false);
    expect(isCustomized({ ...config, primary: "#ff0000" })).toBe(true);
  });
});
