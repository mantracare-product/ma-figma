import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import TestCallDialog from "../../app/pages/settings/integrations/components/TestCallDialog";

const num: any = { id: "1", label: "Test Line 1", phoneNumber: "+1 555 0100", countryCode: "US", country: "US", provider: "MantraAssist" };
const html = (direction: "outbound" | "inbound") =>
  renderToStaticMarkup(<TestCallDialog number={{ ...num, inboundOutbound: direction === "inbound" ? "Inbound" : "Outbound" }} onClose={() => {}} />);

describe("test call dialogs", () => {
  it("outbound shows who is called, process and Trigger call, no toggle", () => {
    const t = html("outbound");
    expect(t).toContain('role="dialog"');
    expect(t).toContain("Outbound test call");
    expect(t).toContain("Alex Morgan");
    expect(t).toContain("New lead");
    expect(t).toContain("Trigger call");
    expect(t).not.toContain("Inbound</button>");
  });
  it("inbound shows number, instruction and Done only", () => {
    const t = html("inbound");
    expect(t).toContain("Inbound test call");
    expect(t).toContain("+1 555 0100");
    expect(t).toContain("Call this number from any phone to talk to your AI agent.");
    expect(t).toContain("Done");
    expect(t).not.toContain("Trigger call");
  });
});
