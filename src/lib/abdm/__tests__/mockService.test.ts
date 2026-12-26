import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMockAbdmService, ABDM_STORAGE_KEY } from "../mockService";
import { isAbdmOn } from "../index";
import { SAMPLE_PROFILES, TEST_AADHAAR, TEST_OTP, TEST_AADHAAR_MOBILE } from "../sampleData";
import type { DirectoryPatient, PatientDirectory } from "../types";

let saved: Map<string, string>;
let writes: string[];
let people: DirectoryPatient[];

const patients: PatientDirectory = {
  list: () => people,
  createFromAbha: (_org, p) => {
    const id = `CL-${100 + people.length}`;
    people.push({ id, name: p.name, phone: p.mobile, gender: p.gender });
    return id;
  },
};

const make = () =>
  createMockAbdmService({
    patients,
    storage: {
      getItem: (k) => saved.get(k) ?? null,
      setItem: (k, v) => {
        writes.push(k, v);
        saved.set(k, v);
      },
    },
  });

async function switchedOn() {
  const abdm = make();
  await abdm.setPlatformAllowed("org", true);
  await abdm.setEnabled("org", true, "Admin");
  return abdm;
}

const share = (requestId: string, counterCode = "OPD1") => ({
  requestId,
  location: "Main",
  counterCode,
  profile: SAMPLE_PROFILES[0],
});

beforeEach(() => {
  saved = new Map();
  writes = [];
  people = [];
});

describe("ABDM switch", () => {
  it("is off by default and reading it writes nothing", async () => {
    const abdm = make();
    const settings = await abdm.getSettings("org");
    expect(settings).toMatchObject({ allowedByPlatform: false, enabled: false });
    expect(isAbdmOn("India", settings)).toBe(false);
    expect(writes).toEqual([]);
  });

  it("needs India, platform permission and the organization switch", async () => {
    const abdm = await switchedOn();
    const settings = await abdm.getSettings("org");
    expect(isAbdmOn("India", settings)).toBe(true);
    expect(isAbdmOn("United States", settings)).toBe(false);
    await abdm.setPlatformAllowed("org", false);
    expect(isAbdmOn("India", await abdm.getSettings("org"))).toBe(false);
  });

  it("refuses ABDM actions while off", async () => {
    const abdm = make();
    await expect(abdm.receiveScan("org", share("r1"))).rejects.toMatchObject({ kind: "not_enabled" });
    await expect(abdm.setEnabled("org", true, "Admin")).rejects.toMatchObject({ kind: "not_enabled" });
    expect(people).toEqual([]);
  });
});

describe("one ABHA per patient", () => {
  it("refuses the same ABHA on a second record and a second ABHA on one record", async () => {
    const abdm = await switchedOn();
    await abdm.linkAbha("org", "CL-1", SAMPLE_PROFILES[0], "number", "Desk");
    await expect(abdm.linkAbha("org", "CL-2", SAMPLE_PROFILES[0], "number", "Desk")).rejects.toMatchObject({
      kind: "already_linked",
      linkedPatientId: "CL-1",
    });
    await expect(abdm.linkAbha("org", "CL-1", SAMPLE_PROFILES[1], "number", "Desk")).rejects.toMatchObject({
      kind: "already_linked",
    });
    expect(await abdm.listLinks("org")).toHaveLength(1);
  });
});

describe("scan and share", () => {
  it("gives one queue entry when the same patient scans twice", async () => {
    const abdm = await switchedOn();
    const first = await abdm.receiveScan("org", share("r1"));
    const repeatDelivery = await abdm.receiveScan("org", share("r1"));
    const secondScan = await abdm.receiveScan("org", share("r2"));
    expect(repeatDelivery.id).toBe(first.id);
    expect(secondScan.number).toBe(first.number);
    expect(await abdm.listQueue("org")).toHaveLength(1);
    expect(people).toHaveLength(1);
  });

  it("gives a new token at another counter for the same patient", async () => {
    const abdm = await switchedOn();
    const a = await abdm.receiveScan("org", share("r1"));
    const b = await abdm.receiveScan("org", share("r2", "OPD2"));
    expect(b.patientId).toBe(a.patientId);
    expect(people).toHaveLength(1);
  });

  it("asks staff about an uncertain match instead of creating a patient", async () => {
    people = [{ id: "CL-9", name: "asha testkumar", phone: `+91 ${TEST_AADHAAR_MOBILE}` }];
    const abdm = await switchedOn();
    const token = await abdm.receiveScan("org", share("r1"));
    expect(token).toMatchObject({ match: "check", possiblePatientIds: ["CL-9"] });
    await abdm.resolveMatch("org", token.id, "CL-9", "Desk");
    expect(await abdm.getLink("org", "CL-9")).toMatchObject({ abhaNumber: SAMPLE_PROFILES[0].abhaNumber });
    expect(people).toHaveLength(1);
  });
});

describe("Aadhaar and OTP", () => {
  it("never reach storage or logs, on success or failure", async () => {
    const logs = ["log", "info", "warn", "error", "debug"].map((m) => vi.spyOn(console, m as "log"));
    const abdm = await switchedOn();
    const consent = await abdm.recordConsent("org", { agreed: true, patientName: "Asha", staffName: "Desk" });

    const start = await abdm.requestEnrolOtp("org", consent.id, TEST_AADHAAR.newAccount);
    await expect(abdm.verifyEnrolOtp("org", start.txnId, "999999")).rejects.toMatchObject({ kind: "wrong_otp" });
    await abdm.verifyEnrolOtp("org", start.txnId, TEST_OTP);
    const second = await abdm.setEnrolMobile("org", start.txnId, "9812345678");
    expect(second.status).toBe("mobile_otp_required");
    const enrolled = await abdm.verifyEnrolMobileOtp("org", start.txnId, TEST_OTP);
    expect(enrolled.mobile).toBe("9812345678");
    const login = await abdm.requestVerifyOtp("org", "aadhaar", TEST_AADHAAR.alreadyExists, "aadhaar");
    const [profile] = await abdm.verifyOtp("org", login.txnId, TEST_OTP);
    await abdm.linkAbha("org", "CL-1", profile, "aadhaar", "Desk");

    const everything = writes.join("\n") + JSON.stringify(logs.flatMap((s) => s.mock.calls));
    expect(saved.has(ABDM_STORAGE_KEY)).toBe(true);
    for (const secret of [TEST_AADHAAR.newAccount, TEST_AADHAAR.alreadyExists, TEST_OTP, "999999"]) {
      expect(everything).not.toContain(secret);
    }
    logs.forEach((s) => s.mockRestore());
  });
});

describe("documented failure inputs", () => {
  it("covers no mobile, unavailable, address taken and the resend limit", async () => {
    const abdm = await switchedOn();
    const consent = await abdm.recordConsent("org", { agreed: true, patientName: "Asha", staffName: "Desk" });
    await expect(abdm.requestEnrolOtp("org", consent.id, TEST_AADHAAR.noMobile)).rejects.toMatchObject({ kind: "no_mobile" });
    await expect(abdm.requestEnrolOtp("org", consent.id, TEST_AADHAAR.unavailable)).rejects.toMatchObject({ kind: "unavailable" });

    const start = await abdm.requestEnrolOtp("org", consent.id, TEST_AADHAAR.newAccount);
    await abdm.resendOtp("org", start.txnId);
    await abdm.resendOtp("org", start.txnId);
    await expect(abdm.resendOtp("org", start.txnId)).rejects.toMatchObject({
      message: "Maximum OTP resend attempts reached. Please try again after 30 mins",
    });
    await abdm.verifyEnrolOtp("org", start.txnId, TEST_OTP);
    await expect(abdm.createAddress("org", start.txnId, "taken@abdm")).rejects.toMatchObject({ kind: "address_taken" });
  });
});
