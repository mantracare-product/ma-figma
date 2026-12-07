import React from "react";
import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { MiraMascot } from "../MiraMascot";

describe("MiraMascot", () => {
  it("renders default 56px organic M character with curved open/closed eyes, unified character group, and cyan dot", () => {
    const html = renderToString(<MiraMascot />);

    expect(html).toContain('width="56"');
    expect(html).toContain('height="56"');
    expect(html).toContain("mira-mascot is-idle");
    expect(html).toContain("mira-character-group");
    expect(html).toContain("mira-eye-open mira-eye-left");
    expect(html).toContain("mira-eye-closed mira-eye-left");
    expect(html).toContain("mira-eye-open mira-eye-right");
    expect(html).toContain("mira-eye-closed mira-eye-right");
    expect(html).toContain("mira-body");
    expect(html).toContain("mira-dot");
    expect(html).toContain("#043670");
    expect(html).toContain("#00B8FF");
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toMatch(/<(ellipse|video|img)[\s>]/);
  });

  it("supports 32px, 48px, 56px, and 64px sizes and animation='none'", () => {
    for (const size of [32, 48, 56, 64]) {
      const html = renderToString(<MiraMascot size={size} animation="none" />);
      expect(html).toContain(`width="${size}"`);
      expect(html).toContain(`height="${size}"`);
      expect(html).not.toContain("is-idle");
      expect(html).not.toContain("is-blinking");
    }
  });

  it("applies role='img' and aria-label when ariaLabel is provided", () => {
    const html = renderToString(<MiraMascot ariaLabel="Mira, MantraAssist assistant" />);

    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Mira, MantraAssist assistant"');
    expect(html).not.toContain('aria-hidden="true"');
  });
});
