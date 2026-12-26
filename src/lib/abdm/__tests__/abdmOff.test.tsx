import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import AbdmPlatformSwitch from "../../../app/components/abdm/AbdmPlatformSwitch";
import { useAbdm } from "../useAbdm";
import { nextPatientId } from "../patientDirectory";

function Probe() {
  const { on, allowed } = useAbdm();
  return <span>{`on:${on} allowed:${allowed}`}</span>;
}

describe("ABDM off", () => {
  it("is what every screen sees until settings say otherwise", () => {
    expect(renderToStaticMarkup(<Probe />)).toBe("<span>on:false allowed:false</span>");
  });

  it("adds nothing to the platform drawer outside India", () => {
    expect(renderToStaticMarkup(<AbdmPlatformSwitch orgId="x" country="United States" />)).toBe("");
  });
});

describe("patient IDs in ABDM organizations", () => {
  it("never reuses an ID that still holds an ABHA link", () => {
    expect(nextPatientId([{ id: "CL-031" }])).toBe("CL-032");
    // CL-032 was deleted after being linked.
    expect(nextPatientId([{ id: "CL-031" }], ["CL-032"])).toBe("CL-033");
  });
});
