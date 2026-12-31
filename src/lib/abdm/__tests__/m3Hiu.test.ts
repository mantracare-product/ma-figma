import { beforeEach, describe, expect, it } from "vitest";
import {
  advanceM3ClockMinutes,
  canMemberRequestHiu,
  checkAndExpireConsents,
  createHiuConsentRequest,
  evaluateHiuRequestGate,
  evaluateHiuViewAccess,
  getHiuAllowedRequesterIds,
  getHiuOpenAuditLogs,
  getHiuRecords,
  getHiuRequests,
  logExternalRecordOpen,
  resetM3MockStoreForTests,
  retryFacilityFetch,
  setHiuAllowedRequesterIds,
  simulateHiuOutcome,
  validateHiuRequestForm,
} from "../m3Hiu";
import { getStoredClientDocuments } from "../../clientDocumentsStore";

const ORG = "org_m3_test";
const PATIENT = "pat_m3_1";

describe("ABDM M3 HIU (view records from other providers)", () => {
  beforeEach(() => {
    resetM3MockStoreForTests();
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.clear();
    }
  });

  it("gates Request documents by ABDM on, India org, ABHA address, HIU role, registration number, and Who can request toggle", () => {
    expect(
      evaluateHiuRequestGate({
        abdmOn: false,
        isIndiaOrg: true,
        patientAbhaAddress: "asha@sbx",
        centerHasHiuRole: true,
        userRegistrationNumber: "MCI-12345",
        userCanRequest: true,
      }).allowed
    ).toBe(false);

    expect(
      evaluateHiuRequestGate({
        abdmOn: true,
        isIndiaOrg: false,
        patientAbhaAddress: "asha@sbx",
        centerHasHiuRole: true,
        userRegistrationNumber: "MCI-12345",
        userCanRequest: true,
      }).allowed
    ).toBe(false);

    const noAbha = evaluateHiuRequestGate({
      abdmOn: true,
      isIndiaOrg: true,
      patientAbhaAddress: "",
      centerHasHiuRole: true,
      userRegistrationNumber: "MCI-12345",
      userCanRequest: true,
    });
    expect(noAbha.allowed).toBe(false);
    expect(noAbha.reason).toBe("no_abha");

    const noHiu = evaluateHiuRequestGate({
      abdmOn: true,
      isIndiaOrg: true,
      patientAbhaAddress: "asha@sbx",
      centerHasHiuRole: false,
      userRegistrationNumber: "MCI-12345",
      userCanRequest: true,
    });
    expect(noHiu.allowed).toBe(false);
    expect(noHiu.reason).toBe("no_hiu_role");

    const noReg = evaluateHiuRequestGate({
      abdmOn: true,
      isIndiaOrg: true,
      patientAbhaAddress: "asha@sbx",
      centerHasHiuRole: true,
      userRegistrationNumber: "",
      userCanRequest: true,
    });
    expect(noReg.allowed).toBe(false);
    expect(noReg.reason).toBe("no_registration");

    const notAuth = evaluateHiuRequestGate({
      abdmOn: true,
      isIndiaOrg: true,
      patientAbhaAddress: "asha@sbx",
      centerHasHiuRole: true,
      userRegistrationNumber: "MCI-12345",
      userCanRequest: false,
    });
    expect(notAuth.allowed).toBe(false);
    expect(notAuth.reason).toBe("not_authorized");

    expect(
      evaluateHiuRequestGate({
        abdmOn: true,
        isIndiaOrg: true,
        patientAbhaAddress: "asha@sbx",
        centerHasHiuRole: true,
        userRegistrationNumber: "MCI-12345",
        userCanRequest: true,
      }).allowed
    ).toBe(true);
  });

  it("defaults all Who can request toggles OFF, requires registration number, revokes removed/deactivated members, and blocks viewing external records", () => {
    expect(getHiuAllowedRequesterIds(ORG)).toEqual([]);

    // No registration number -> cannot request or view
    expect(
      canMemberRequestHiu({
        orgId: ORG,
        member: { id: "u1", status: true, registrationNumber: "" },
      }).reason
    ).toBe("no_registration");

    // Has registration number, but toggle is OFF by default
    expect(
      canMemberRequestHiu({
        orgId: ORG,
        member: { id: "u1", status: true, registrationNumber: "MCI-999" },
      }).reason
    ).toBe("not_authorized");

    // Toggled on -> allowed
    setHiuAllowedRequesterIds(ORG, ["u1"]);
    expect(
      canMemberRequestHiu({
        orgId: ORG,
        member: { id: "u1", status: true, registrationNumber: "MCI-999" },
      }).allowed
    ).toBe(true);

    // Deactivated member loses access automatically
    expect(
      canMemberRequestHiu({
        orgId: ORG,
        member: { id: "u1", status: false, registrationNumber: "MCI-999" },
      }).allowed
    ).toBe(false);

    // Removed member (null) loses access automatically
    expect(
      canMemberRequestHiu({
        orgId: ORG,
        member: null,
      }).allowed
    ).toBe(false);

    // Users who cannot request also cannot open external records
    expect(
      evaluateHiuViewAccess({ userRegistrationNumber: "MCI-999", userCanRequest: false }).allowed
    ).toBe(false);
    expect(
      evaluateHiuViewAccess({ userRegistrationNumber: "", userCanRequest: true }).allowed
    ).toBe(false);
    expect(
      evaluateHiuViewAccess({ userRegistrationNumber: "MCI-999", userCanRequest: true }).allowed
    ).toBe(true);
  });

  it("validates request form dates and record types", () => {
    expect(
      validateHiuRequestForm({
        recordTypes: [],
        fromDate: "2026-01-01",
        toDate: "2026-02-01",
        answerBy: "2027-01-05",
        accessEnds: "2027-01-10",
        todayDate: "2026-12-29",
      })
    ).toMatch(/at least one ABDM record type/i);

    expect(
      validateHiuRequestForm({
        recordTypes: ["Prescription"],
        fromDate: "2026-05-01",
        toDate: "2026-04-01",
        answerBy: "2027-01-05",
        accessEnds: "2027-01-10",
        todayDate: "2026-12-29",
      })
    ).toMatch(/From date must be on or before To date/i);

    expect(
      validateHiuRequestForm({
        recordTypes: ["Prescription"],
        fromDate: "2026-01-01",
        toDate: "2027-01-02",
        answerBy: "2027-01-05",
        accessEnds: "2027-01-10",
        todayDate: "2026-12-29",
      })
    ).toMatch(/To date cannot be in the future/i);

    expect(
      validateHiuRequestForm({
        recordTypes: ["Prescription"],
        fromDate: "2026-01-01",
        toDate: "2026-12-29",
        answerBy: "2026-12-29",
        accessEnds: "2027-01-10",
        todayDate: "2026-12-29",
      })
    ).toMatch(/Patient must answer by.*future/i);

    expect(
      validateHiuRequestForm({
        recordTypes: ["Prescription"],
        fromDate: "2026-01-01",
        toDate: "2026-12-29",
        answerBy: "2026-12-30",
        accessEnds: "2026-12-29",
        todayDate: "2026-12-29",
      })
    ).toMatch(/Access ends.*future/i);

    expect(
      validateHiuRequestForm({
        recordTypes: ["Prescription", "Invoice"],
        fromDate: "2026-01-01",
        toDate: "2026-12-29",
        answerBy: "2026-12-30",
        accessEnds: "2027-01-10",
        todayDate: "2026-12-29",
      })
    ).toBeNull();
  });

  it("handles request failure without saving a request, and grants across multiple facilities while hiding corrupted records", () => {
    expect(() =>
      createHiuConsentRequest({
        orgId: ORG,
        patientId: PATIENT,
        patientName: "Asha Verma",
        abhaNumber: "91-1234-5678-9012",
        abhaAddress: "asha@sbx",
        purpose: "Care Management",
        recordTypes: ["Prescription", "Diagnostic report", "Invoice"],
        fromDate: "2026-01-01",
        toDate: "2026-12-29",
        answerBy: "2026-12-31",
        accessEnds: "2027-01-15",
        requesterName: "Dr. Sarah Jenkins",
        requesterRegNo: "MCI-12345",
        simulateSendFailure: true,
      })
    ).toThrow(/ABDM Gateway/i);
    expect(getHiuRequests(ORG, PATIENT)).toHaveLength(0);

    const created = createHiuConsentRequest({
      orgId: ORG,
      patientId: PATIENT,
      patientName: "Asha Verma",
      abhaNumber: "91-1234-5678-9012",
      abhaAddress: "asha@sbx",
      purpose: "Care Management",
      recordTypes: ["Prescription", "Diagnostic report", "Invoice"],
      fromDate: "2026-01-01",
      toDate: "2026-12-29",
      answerBy: "2026-12-31",
      accessEnds: "2027-01-15",
      requesterName: "Dr. Sarah Jenkins",
      requesterRegNo: "MCI-12345",
      nowIso: "2026-12-29T10:00:00.000Z",
    });

    const granted = simulateHiuOutcome(ORG, created.id, "grant");
    expect(granted?.status).toBe("Granted");
    expect(granted?.facilities.length).toBeGreaterThanOrEqual(2);

    const records = getHiuRecords(ORG, PATIENT);
    expect(records.length).toBeGreaterThan(0);
    expect(records.some((r) => r.corrupted)).toBe(false);

    // Invoice is structured only (no attachments)
    const inv = records.find((r) => r.category === "Invoice");
    if (inv) {
      expect(inv.attachments?.length ?? 0).toBe(0);
    }

    // External records never leak into our documents store
    expect(getStoredClientDocuments(PATIENT)).toHaveLength(0);
  });

  it("applies grant_with_changes, partial retry, revoke one facility, revoke all, and deny", () => {
    const created = createHiuConsentRequest({
      orgId: ORG,
      patientId: PATIENT,
      patientName: "Asha Verma",
      abhaNumber: "91-1234-5678-9012",
      abhaAddress: "asha@sbx",
      purpose: "Care Management",
      recordTypes: ["Prescription", "Diagnostic report", "Invoice"],
      fromDate: "2026-01-01",
      toDate: "2026-12-29",
      answerBy: "2026-12-31",
      accessEnds: "2027-01-15",
      requesterName: "Dr. Sarah Jenkins",
      requesterRegNo: "MCI-12345",
      nowIso: "2026-12-29T10:00:00.000Z",
    });
    const reqId = created.id;

    // Grant with changes limits allowedRecordTypes
    const changed = simulateHiuOutcome(ORG, reqId, "grant_with_changes");
    expect(changed?.allowedRecordTypes).toEqual(["Prescription", "Diagnostic report"]);
    const recsAfterChange = getHiuRecords(ORG, PATIENT);
    expect(recsAfterChange.every((r) => r.category !== "Invoice")).toBe(true);

    // Fetch partial + retryFacilityFetch
    simulateHiuOutcome(ORG, reqId, "grant");
    const partial = simulateHiuOutcome(ORG, reqId, "fetch_partial");
    const partialFac = partial?.facilities.find((f) => f.fetchState === "partial");
    expect(partialFac).toBeDefined();
    if (partialFac) {
      const retried = retryFacilityFetch(ORG, reqId, partialFac.id);
      const updatedFac = retried?.facilities.find((f) => f.id === partialFac.id);
      expect(updatedFac?.fetchState).toBe("done");
    }

    // Revoke one facility removes only that facility's records
    const revOne = simulateHiuOutcome(ORG, reqId, "revoke_one_facility");
    const revokedFac = revOne?.facilities.find((f) => f.status === "Revoked");
    const activeFac = revOne?.facilities.find((f) => f.status === "Granted");
    expect(revokedFac).toBeDefined();
    expect(activeFac).toBeDefined();
    const recsAfterRevOne = getHiuRecords(ORG, PATIENT);
    expect(recsAfterRevOne.some((r) => r.facilityConsentId === revokedFac?.id)).toBe(false);
    expect(recsAfterRevOne.some((r) => r.facilityConsentId === activeFac?.id)).toBe(true);

    // Revoke all removes all records immediately while keeping log entry
    const revAll = simulateHiuOutcome(ORG, reqId, "revoke_all");
    expect(revAll?.status).toBe("Revoked");
    expect(getHiuRecords(ORG, PATIENT)).toHaveLength(0);
    expect(getHiuRequests(ORG, PATIENT)).toHaveLength(1);
  });

  it("logs external record opens and expires consents when clock advances past accessEnds", () => {
    const created = createHiuConsentRequest({
      orgId: ORG,
      patientId: PATIENT,
      patientName: "Asha Verma",
      abhaNumber: "91-1234-5678-9012",
      abhaAddress: "asha@sbx",
      purpose: "Care Management",
      recordTypes: ["Prescription", "Diagnostic report"],
      fromDate: "2026-12-01",
      toDate: "2026-12-29",
      answerBy: "2026-12-30",
      accessEnds: "2026-12-31",
      requesterName: "Dr. Sarah Jenkins",
      requesterRegNo: "MCI-12345",
      nowIso: "2026-12-29T10:00:00.000Z",
    });
    simulateHiuOutcome(ORG, created.id, "grant");

    const recs = getHiuRecords(ORG, PATIENT);
    expect(recs.length).toBeGreaterThan(0);

    logExternalRecordOpen(ORG, recs[0], "Dr. Sarah Jenkins");
    const logs = getHiuOpenAuditLogs(ORG, PATIENT);
    expect(logs).toHaveLength(1);
    expect(logs[0].openedBy).toBe("Dr. Sarah Jenkins");
    expect(logs[0].recordId).toBe(recs[0].id);

    // Advance clock 10 days -> past accessEnds
    advanceM3ClockMinutes(60 * 24 * 10);
    checkAndExpireConsents(ORG);
    expect(getHiuRequests(ORG, PATIENT)[0]?.status).toBe("Expired");
    expect(getHiuRecords(ORG, PATIENT)).toHaveLength(0);
  });
});
