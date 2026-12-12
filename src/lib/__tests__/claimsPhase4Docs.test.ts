import { describe, it, expect, beforeEach } from "vitest";

const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
};
(globalThis as any).window = (globalThis as any).window || {};
Object.assign((globalThis as any).window, {
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {},
});
if (typeof (globalThis as any).Event === "undefined") (globalThis as any).Event = class { constructor(public type: string) {} };

import { getInsurerDirectory, saveInsurerEntry, sendByLine, findInsurer } from "../insurerDirectory";
import { getClinicSettings, saveClinicSettings } from "../clinicSettings";
import { claimPlaceholder } from "../claimDocFields";
import { getStoredClaims } from "../claimsStore";

beforeEach(() => mem.clear());

describe("Phase 4: documents and directory", () => {
  it("insurer directory keeps no credentials even if passed", () => {
    saveInsurerEntry({ id: "x", name: "X", preauthEmail: "a@b.in", claimsEmail: "", hardCopyRequired: true, username: "u", password: "p" } as any);
    const e = findInsurer("x")!;
    expect(Object.keys(e)).not.toContain("password");
    expect(Object.keys(e)).not.toContain("username");
    expect(getInsurerDirectory().length).toBeGreaterThan(1);
  });
  it("send-by line reflects email and hard copy", () => {
    saveInsurerEntry({ id: "y", name: "Y", preauthEmail: "p@y.in", claimsEmail: "", hardCopyRequired: true });
    expect(sendByLine("y")).toBe("Email p@y.in · Courier hard copy");
    expect(sendByLine("nope")).toBe("");
  });
  it("clinic settings persist", () => {
    saveClinicSettings({ rohiniId: "R123" });
    expect(getClinicSettings().rohiniId).toBe("R123");
  });
  it("claim placeholders fill from claim and clinic", () => {
    saveClinicSettings({ hospitalName: "Demo Hospital" });
    const c = getStoredClaims()[0];
    expect(claimPlaceholder(c, "patient_name")).toBe(c.patientName);
    expect(claimPlaceholder(c, "{hospital_name}".replace(/[{}]/g, ""))).toBe("Demo Hospital");
    expect(claimPlaceholder(c, "unknown_key")).toBeUndefined();
  });
});
