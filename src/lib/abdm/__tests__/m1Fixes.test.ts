import { describe, expect, it } from "vitest";
import { createMockAbdmService, isValidAbhaAddress, EXPIRED_TEST_OTP } from "../mockService";
import { SAMPLE_PROFILES, TEST_AADHAAR } from "../sampleData";
import type { DirectoryPatient, PatientDirectory } from "../types";

function build(clock: { t: number }) {
  const saved = new Map<string, string>();
  const people: DirectoryPatient[] = [];
  const patients: PatientDirectory = {
    list: () => people,
    createFromAbha: (_o, p) => {
      const id = `CL-${100 + people.length}`;
      people.push({ id, name: p.name, phone: p.mobile, gender: p.gender });
      return id;
    },
  };
  return createMockAbdmService({
    patients,
    now: () => new Date(clock.t),
    storage: { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => void saved.set(k, v) },
  });
}

const on = async (clock = { t: Date.parse("2026-12-29T10:00:00Z") }) => {
  const abdm = build(clock);
  await abdm.setPlatformAllowed("org", true);
  await abdm.setEnabled("org", true, "Admin");
  return { abdm, clock };
};

describe("ABHA address rules", () => {
  it("accepts 8 to 18 characters only", () => {
    expect(isValidAbhaAddress("abcdefg@abdm")).toBe(false);
    expect(isValidAbhaAddress("abcdefgh@abdm")).toBe(true);
    expect(isValidAbhaAddress("abcdefghijklmnopqr@abdm")).toBe(true);
    expect(isValidAbhaAddress("abcdefghijklmnopqrs@abdm")).toBe(false);
    expect(isValidAbhaAddress("_abcdefgh@abdm")).toBe(false);
    expect(isValidAbhaAddress("ab.cd.efgh@abdm")).toBe(false);
  });

  it("refuses a short address when creating", async () => {
    const { abdm } = await on();
    const consent = await abdm.recordConsent("org", { agreed: true, patientName: "A", staffName: "S" });
    const c = await abdm.requestEnrolOtp("org", consent.id, TEST_AADHAAR.newAccount);
    await abdm.verifyEnrolOtp("org", c.txnId, "123456");
    await expect(abdm.createAddress("org", c.txnId, "short@abdm")).rejects.toMatchObject({ kind: "invalid_input" });
  });
});

describe("expired OTP", () => {
  it("is produced by the documented test OTP", async () => {
    const { abdm } = await on();
    const consent = await abdm.recordConsent("org", { agreed: true, patientName: "A", staffName: "S" });
    const c = await abdm.requestEnrolOtp("org", consent.id, TEST_AADHAAR.newAccount);
    await expect(abdm.verifyEnrolOtp("org", c.txnId, EXPIRED_TEST_OTP)).rejects.toMatchObject({ kind: "otp_expired" });
  });
});

describe("Scan and Share token validity", () => {
  it("expires after 60 minutes and a new scan then gets a new token", async () => {
    const { abdm, clock } = await on();
    const share = (id: string) => ({ requestId: id, location: "Main", counterCode: "OPD1", profile: SAMPLE_PROFILES[0] });
    const first = await abdm.receiveScan("org", share("r1"));
    expect(new Date(first.expiresAt!).getTime() - clock.t).toBe(60 * 60_000);
    clock.t += 61 * 60_000;
    expect((await abdm.listQueue("org"))[0].status).toBe("expired");
    await expect(abdm.setTokenStatus("org", first.id, "called")).rejects.toMatchObject({ kind: "invalid_input" });
    const second = await abdm.receiveScan("org", share("r2"));
    expect(second.id).not.toBe(first.id);
  });
});

describe("consent", () => {
  it("is tied to the patient once the record exists", async () => {
    const { abdm } = await on();
    const consent = await abdm.recordConsent("org", { agreed: true, patientName: "A", staffName: "S" });
    await abdm.linkConsent("org", consent.id, "CL-150");
    const audit = await abdm.listAudit("org");
    expect(audit.find((a) => a.action === "abha.consent")?.patientId).toBe("CL-150");
  });
});
