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
  const num = (id: string) => Number(id.replace("CL-", ""));

  it("never reuses the ID of an existing patient", () => {
    const existing = [{ id: "CL-031" }, { id: "CL-101" }, { id: "CL-102" }];
    const next = nextPatientId(existing, []);
    expect(existing.map((c) => c.id)).not.toContain(next);
    expect(num(next)).toBeGreaterThan(102);
    // Canonical patients (CL-001 to CL-040) are never handed out again.
    expect(num(nextPatientId([{ id: "CL-031" }], []))).toBeGreaterThan(40);
  });

  it("never reuses an ID that still holds an ABHA link", () => {
    // CL-150 was deleted after being linked, so only the link still holds it.
    const next = nextPatientId([{ id: "CL-101" }], ["CL-150"]);
    expect(next).not.toBe("CL-150");
    expect(num(next)).toBeGreaterThan(150);
  });

  it("gives every new patient a different ID", () => {
    const people: Array<{ id: string }> = [];
    for (let i = 0; i < 5; i++) people.push({ id: nextPatientId(people, []) });
    expect(new Set(people.map((p) => p.id)).size).toBe(5);
  });
});
