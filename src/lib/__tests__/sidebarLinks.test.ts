import { describe, it, expect } from "vitest";
import { normalizeExternalUrl, getLinkType, validateSidebarItem, normalizeSidebarItem, safeUrlForLog } from "../sidebarLinks";

describe("normalizeExternalUrl", () => {
  it("accepts http(s) and prefixes bare domains", () => {
    expect(normalizeExternalUrl("https://example.com")).toBe("https://example.com");
    expect(normalizeExternalUrl("  http://example.com/a?b=1 ")).toBe("http://example.com/a?b=1");
    expect(normalizeExternalUrl("example.com")).toBe("https://example.com");
    expect(normalizeExternalUrl("example.com:8080/x")).toBe("https://example.com:8080/x");
    expect(normalizeExternalUrl("www.example.com/path")).toBe("https://www.example.com/path");
  });
  it("rejects unsafe schemes, empty, junk and over-long", () => {
    for (const bad of ["javascript:alert(1)", "JavaScript:alert(1)", "data:text/html,x", "file:///etc/passwd", "ftp://a.com", "vbscript:x", "", "   ", "foo", "https://", "http://exa mple.com"]) {
      expect(normalizeExternalUrl(bad), bad).toBeNull();
    }
    expect(normalizeExternalUrl("https://a.com/" + "x".repeat(2048))).toBeNull();
  });
});

describe("link type default and validation", () => {
  it("legacy items without linkType are internal", () => {
    expect(getLinkType({})).toBe("internal");
    expect(getLinkType({ linkType: "external" })).toBe("external");
    expect(normalizeSidebarItem<any>({ id: "a", label: "A", path: "/x" }).linkType).toBe("internal");
    expect(validateSidebarItem({ label: "A", path: "/x" })).toBeNull();
  });
  it("server-side rules", () => {
    expect(validateSidebarItem({ label: "A", linkType: "external" })).toBeTruthy();
    expect(validateSidebarItem({ label: "A", linkType: "external", url: "javascript:alert(1)" })).toBeTruthy();
    expect(validateSidebarItem({ label: "A", linkType: "external", url: "example.com" })).toBeTruthy(); // must be pre-normalised
    expect(validateSidebarItem({ label: "A", linkType: "external", url: "https://example.com" })).toBeNull();
    expect(validateSidebarItem({ label: "A", linkType: "internal", path: "" })).toBeTruthy();
    expect(validateSidebarItem({ label: " ", path: "/x" })).toBeTruthy();
  });
  it("normalising external forces new tab and clears path", () => {
    const n = normalizeSidebarItem({ label: "A", linkType: "external", url: "example.com", path: "/old" });
    expect(n).toMatchObject({ url: "https://example.com", path: "", openInNewTab: true });
  });
  it("logs origin only", () => {
    expect(safeUrlForLog("https://a.com/p?token=1")).toBe("https://a.com");
  });
});

import { sanitizeTemplateSections } from "../sidebarTemplateStore";
describe("template store validation (server side)", () => {
  const sec = (items: any[]) => [{ id: "s", title: "S", defaultExpanded: true, items }];
  it("defaults legacy items to internal and normalises external", () => {
    const out = sanitizeTemplateSections(sec([
      { id: "a", label: "A", iconName: "Users", path: "/x", visible: true },
      { id: "b", label: "B", iconName: "Link", path: "", linkType: "external", url: "example.com", visible: true },
    ]));
    expect(out[0].items[0].linkType).toBe("internal");
    expect(out[0].items[1]).toMatchObject({ url: "https://example.com", openInNewTab: true });
  });
  it("rejects unsafe or missing destinations", () => {
    expect(() => sanitizeTemplateSections(sec([{ id: "b", label: "B", iconName: "Link", path: "", linkType: "external", url: "javascript:alert(1)", visible: true }]))).toThrow();
    expect(() => sanitizeTemplateSections(sec([{ id: "b", label: "B", iconName: "Link", path: "", linkType: "external", visible: true }]))).toThrow();
    expect(() => sanitizeTemplateSections(sec([{ id: "c", label: "C", iconName: "Link", path: "", visible: true }]))).toThrow();
  });
});
