import { describe, expect, it } from "vitest";
import { createMockAbdmService } from "../../../../lib/abdm/mockService";
import {
  SAMPLE_PROFILES,
  TEST_AADHAAR,
  TEST_AADHAAR_MOBILE,
  TEST_ADDRESS_TAKEN,
  TEST_ADDRESS_UNAVAILABLE,
  TEST_MOBILE_NO_ABHA,
  TEST_MOBILE_UNAVAILABLE,
  TEST_NUMBER_UNAVAILABLE,
  TEST_OTP,
} from "../../../../lib/abdm/sampleData";
import {
  createInitialAbhaState,
  getCreateProgressIndex,
  getVerifyProgressIndex,
  isMidwayStep,
} from "../modal/abhaMachine";

function makeGateway() {
  const mem = new Map<string, string>();
  const gateway = createMockAbdmService({
    storage: {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => void mem.set(k, v),
    },
    patients: {
      list: () => [],
      createFromAbha: () => "CL-999",
    },
  });
  return gateway;
}

describe("AbhaModal state machine", () => {
  it("starts with document-other-than-Aadhaar unticked and tracks progress steps", () => {
    const init = createInitialAbhaState("Asha");
    expect(init.step).toBe("start");
    expect(init.patientName).toBe("Asha");
    expect(init.consentDeclOtherDoc).toBe(false);
    expect(init.termsAgreed).toBe(false);
    expect(init.consentStaffConfirmed).toBe(false);
    expect(init.consentPatientConfirmed).toBe(false);
    expect(isMidwayStep("start")).toBe(false);
    expect(isMidwayStep("create_aadhaar")).toBe(true);
    expect(isMidwayStep("create_done")).toBe(false);
    expect(isMidwayStep("already_linked")).toBe(false);

    expect(getCreateProgressIndex("create_terms")).toBe(0);
    expect(getCreateProgressIndex("create_consent")).toBe(0);
    expect(getCreateProgressIndex("create_aadhaar")).toBe(1);
    expect(getCreateProgressIndex("create_otp")).toBe(2);
    expect(getCreateProgressIndex("create_mobile")).toBe(3);
    expect(getCreateProgressIndex("create_mobile_otp")).toBe(3);
    expect(getCreateProgressIndex("create_address")).toBe(4);

    expect(getVerifyProgressIndex("verify_method")).toBe(0);
    expect(getVerifyProgressIndex("verify_number")).toBe(1);
    expect(getVerifyProgressIndex("verify_address")).toBe(1);
    expect(getVerifyProgressIndex("verify_mobile")).toBe(1);
    expect(getVerifyProgressIndex("verify_aadhaar")).toBe(1);
    expect(getVerifyProgressIndex("verify_otp")).toBe(2);
    expect(getVerifyProgressIndex("verify_confirm")).toBe(3);
  });
});

describe("AbdmGateway mock flows and P16 error states", () => {
  it("gates Aadhaar OTP on recorded agreement and logs declined consent", async () => {
    const gw = makeGateway();
    await gw.setEnabled("org-1", true, "Staff");

    const declined = await gw.recordConsent("org-1", {
      agreed: false,
      patientName: "Asha",
      staffName: "Staff",
    });
    await expect(
      gw.requestEnrolOtp("org-1", declined.id, TEST_AADHAAR.newAccount)
    ).rejects.toMatchObject({ kind: "invalid_input" });

    const audit = await gw.listAudit("org-1");
    expect(audit.some((a) => a.action === "abha.consent" && a.result === "declined")).toBe(true);
  });

  it("enforces 2 OTP resends and keeps the same txnId on wrong OTP", async () => {
    const gw = makeGateway();
    await gw.setEnabled("org-1", true, "Staff");
    const consent = await gw.recordConsent("org-1", {
      agreed: true,
      patientName: "Asha",
      staffName: "Staff",
    });

    const challenge = await gw.requestEnrolOtp("org-1", consent.id, TEST_AADHAAR.newAccount);

    await expect(gw.verifyEnrolOtp("org-1", challenge.txnId, "000000")).rejects.toMatchObject({
      kind: "wrong_otp",
      message: "Invalid OTP. Please enter the correct OTP.",
    });

    const r1 = await gw.resendOtp("org-1", challenge.txnId);
    expect(r1.txnId).toBe(challenge.txnId);
    expect(r1.resendsUsed).toBe(1);

    const r2 = await gw.resendOtp("org-1", challenge.txnId);
    expect(r2.resendsUsed).toBe(2);

    await expect(gw.resendOtp("org-1", challenge.txnId)).rejects.toMatchObject({
      kind: "resend_limit",
      message: "Maximum OTP resend attempts reached. Please try again after 30 mins",
    });

    const enrolled = await gw.verifyEnrolOtp("org-1", challenge.txnId, TEST_OTP);
    expect(enrolled.isNew).toBe(true);
  });

  it("runs full Create flow including different-mobile second OTP, address creation and card", async () => {
    const gw = makeGateway();
    await gw.setEnabled("org-1", true, "Staff");
    const consent = await gw.recordConsent("org-1", {
      agreed: true,
      patientName: "Asha",
      staffName: "Staff",
    });

    const c1 = await gw.requestEnrolOtp("org-1", consent.id, TEST_AADHAAR.newAccount);
    await gw.verifyEnrolOtp("org-1", c1.txnId, TEST_OTP);

    const mobRes = await gw.setEnrolMobile("org-1", c1.txnId, "9876543210");
    expect(mobRes.status).toBe("mobile_otp_required");

    const updatedProfile = await gw.verifyEnrolMobileOtp("org-1", c1.txnId, TEST_OTP);
    expect(updatedProfile.mobile).toBe("9876543210");

    const suggestions = await gw.suggestAddresses("org-1", c1.txnId);
    expect(suggestions.length).toBeGreaterThan(0);

    const finalProfile = await gw.createAddress("org-1", c1.txnId, suggestions[0]);
    expect(finalProfile.abhaAddress).toBe(suggestions[0]);

    const card = await gw.getCard("org-1", finalProfile);
    expect(card.dataUrl).toContain("SAMPLE");
  });

  it("detects already-linked ABHA and prevents duplicate linking", async () => {
    const gw = makeGateway();
    await gw.setEnabled("org-1", true, "Staff");

    await gw.linkAbha("org-1", "CL-001", SAMPLE_PROFILES[0], "number", "Staff");
    const found = await gw.findLinkByNumber("org-1", SAMPLE_PROFILES[0].abhaNumber);
    expect(found?.patientId).toBe("CL-001");

    await expect(
      gw.linkAbha("org-1", "CL-002", SAMPLE_PROFILES[0], "number", "Staff")
    ).rejects.toMatchObject({
      kind: "already_linked",
      linkedPatientId: "CL-001",
    });
  });

  it("covers all P16 error and edge-case messages", async () => {
    const gw = makeGateway();
    await gw.setEnabled("org-1", true, "Staff");
    const consent = await gw.recordConsent("org-1", {
      agreed: true,
      patientName: "Asha",
      staffName: "Staff",
    });

    // 1. Wrong Aadhaar format
    await expect(gw.requestEnrolOtp("org-1", consent.id, "1234")).rejects.toMatchObject({
      kind: "invalid_input",
      message: "Aadhaar Number is not valid",
    });

    // 2. Wrong mobile format
    await expect(gw.searchByMobile("org-1", "98765")).rejects.toMatchObject({
      kind: "invalid_input",
      message: "Please enter a valid mobile number.",
    });

    // 3. No ABHA on mobile
    await expect(gw.searchByMobile("org-1", TEST_MOBILE_NO_ABHA)).rejects.toMatchObject({
      kind: "no_abha",
      message:
        "ABHA details not found. We did not find any ABHA number linked to this mobile number. Please use an ABHA-linked mobile number.",
    });

    // 4. No ABHA on Aadhaar
    await expect(
      gw.requestVerifyOtp("org-1", "aadhaar", TEST_AADHAAR.verifyNoAbha, "aadhaar")
    ).rejects.toMatchObject({
      kind: "no_abha",
      message: "NO ABHA user registered with this Aadhaar Number",
    });

    // 5. Address already taken & 6. Aadhaar already has an ABHA
    const c2 = await gw.requestEnrolOtp("org-1", consent.id, TEST_AADHAAR.alreadyExists);
    const res2 = await gw.verifyEnrolOtp("org-1", c2.txnId, TEST_OTP);
    expect(res2.isNew).toBe(false);
    await gw.setEnrolMobile("org-1", c2.txnId, TEST_AADHAAR_MOBILE);
    await expect(gw.createAddress("org-1", c2.txnId, TEST_ADDRESS_TAKEN)).rejects.toMatchObject({
      kind: "address_taken",
      message: "ABHA address already exists.",
    });

    // 7. ABDM not responding
    await expect(
      gw.requestVerifyOtp("org-1", "number", TEST_NUMBER_UNAVAILABLE, "aadhaar")
    ).rejects.toMatchObject({
      kind: "unavailable",
      message: "No reply from ABDM yet. You can retry, or register the patient without ABHA.",
    });
    await expect(gw.searchByAddress("org-1", TEST_ADDRESS_UNAVAILABLE)).rejects.toMatchObject({
      kind: "unavailable",
    });
    await expect(gw.searchByMobile("org-1", TEST_MOBILE_UNAVAILABLE)).rejects.toMatchObject({
      kind: "unavailable",
    });
  });
});
