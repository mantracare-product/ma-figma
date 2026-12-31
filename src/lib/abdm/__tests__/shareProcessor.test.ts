import { describe, expect, it } from "vitest";
import {
  classifyAbhaMatch,
  processPatientShare,
  resolveShareMatch,
  type ShareCounterConfig,
  type ShareInputState,
  type ShareProcessorIds,
} from "../shareProcessor";
import { createMockAbdmService } from "../mockService";
import { SAMPLE_PROFILES } from "../sampleData";
import type { AbhaProfile } from "../types";

const BASE_IDS: ShareProcessorIds = {
  nowIso: "2026-12-29T10:30:00Z",
  tokenId: "tok-100",
  patientId: "CL-200",
  visitId: "vis-100",
  auditId: "aud-100",
};

const COUNTER: ShareCounterConfig = {
  location: "Delhi Clinic",
  counterCode: "REG1",
  counterName: "Front Desk",
  workflowRules: [
    { processId: "proc-postop", stageId: "stg-postop-1" },
    { processId: "proc-enc", stageId: "stg-enc-1" },
  ],
  processNamesById: {
    "proc-postop": "Post-op Follow-up",
    "proc-enc": "Patient Encounter",
  },
};

const ASHA: AbhaProfile = {
  ...SAMPLE_PROFILES[0],
  abhaNumber: "91-4400-1122-3344",
  abhaAddress: "asha.verma@abdm",
  name: "Asha Verma",
  gender: "F",
  dateOfBirth: "1992-04-18",
  mobile: "9876501122",
};

describe("classifyAbhaMatch", () => {
  it("matches case-insensitively with extra spaces only within the same organization", () => {
    const res = classifyAbhaMatch(
      "org-a",
      { ...ASHA, name: "  asha   VERMA " },
      [
        {
          id: "CL-OTHER",
          orgId: "org-b",
          name: "Asha Verma",
          gender: "Female",
          dateOfBirth: "1992-04-18",
        },
        {
          id: "CL-1",
          orgId: "org-a",
          name: "Asha Verma",
          gender: "Female",
          dateOfBirth: "1992-04-18",
        },
      ],
      [
        {
          orgId: "org-b",
          patientId: "CL-OTHER",
          abhaNumber: ASHA.abhaNumber,
          addresses: [ASHA.abhaAddress],
          preferredAddress: ASHA.abhaAddress,
          method: "scan",
          verifiedAt: "2026-12-01T00:00:00Z",
          verifiedBy: "Desk",
          profile: ASHA,
        },
        {
          orgId: "org-a",
          patientId: "CL-1",
          abhaNumber: ASHA.abhaNumber,
          addresses: [ASHA.abhaAddress],
          preferredAddress: ASHA.abhaAddress,
          method: "scan",
          verifiedAt: "2026-12-01T00:00:00Z",
          verifiedBy: "Desk",
          profile: ASHA,
        },
      ]
    );
    expect(res.match).toBe("certain");
    expect(res.matchedPatientId).toBe("CL-1");
  });

  it("treats DOB mismatch, multiple matches, mobile-only match, and unlinked name+mobile+gender as unsure", () => {
    // 1. DOB differs on linked patient -> unsure
    const dobMismatch = classifyAbhaMatch(
      "org-a",
      ASHA,
      [{ id: "CL-1", orgId: "org-a", name: "Asha Verma", gender: "Female", dateOfBirth: "1990-01-01" }],
      [{
        orgId: "org-a",
        patientId: "CL-1",
        abhaNumber: ASHA.abhaNumber,
        addresses: [ASHA.abhaAddress],
        preferredAddress: ASHA.abhaAddress,
        method: "scan",
        verifiedAt: "2026-12-01T00:00:00Z",
        verifiedBy: "Desk",
        profile: ASHA,
      }]
    );
    expect(dobMismatch.match).toBe("unsure");

    // 2. Mobile alone never merges two patients -> unsure
    const mobileOnly = classifyAbhaMatch(
      "org-a",
      ASHA,
      [{ id: "CL-2", orgId: "org-a", name: "Someone Else", phone: "+91 9876501122", gender: "M" }],
      []
    );
    expect(mobileOnly.match).toBe("unsure");
    expect(mobileOnly.possiblePatientIds).toEqual(["CL-2"]);

    // 3. Name + mobile + gender matching an unlinked patient -> unsure
    const unlinkedExact = classifyAbhaMatch(
      "org-a",
      ASHA,
      [{ id: "CL-3", orgId: "org-a", name: "Asha Verma", phone: "9876501122", gender: "Female" }],
      []
    );
    expect(unlinkedExact.match).toBe("unsure");

    // 4. More than one patient matches -> unsure
    const multi = classifyAbhaMatch(
      "org-a",
      ASHA,
      [
        { id: "CL-4", orgId: "org-a", name: "Asha Verma", phone: "9876501122" },
        { id: "CL-5", orgId: "org-a", name: "Asha Verma", phone: "9000000000" },
      ],
      []
    );
    expect(multi.match).toBe("unsure");
    expect(multi.possiblePatientIds).toEqual(["CL-4", "CL-5"]);
  });
});

describe("processPatientShare cases", () => {
  it("Case 1: New patient creates patient, visit, token, and Patient Encounter stage", () => {
    const state: ShareInputState = { orgId: "org-a", patients: [], links: [], queue: [], visits: [] };
    const res = processPatientShare(
      state,
      { requestId: "r1", location: "Delhi Clinic", counterCode: "REG1", profile: ASHA },
      COUNTER,
      BASE_IDS
    );
    expect(res.outcome).toBe("token_created");
    expect(res.patientAction).toBe("create");
    expect(res.token?.number).toBe(1);
    expect(res.token?.match).toBe("new");
    expect(res.visit?.patientId).toBe("CL-200");
    expect(res.workflowRule?.processId).toBe("proc-enc");
  });

  it("Case 2: Returning certain patient reuses patient, opens visit, and prefers matching open process", () => {
    const state: ShareInputState = {
      orgId: "org-a",
      patients: [
        {
          id: "CL-101",
          orgId: "org-a",
          name: "Asha Verma",
          gender: "Female",
          dateOfBirth: "1992-04-18",
          openProcesses: ["Post-op Follow-up"],
        },
      ],
      links: [
        {
          orgId: "org-a",
          patientId: "CL-101",
          abhaNumber: ASHA.abhaNumber,
          addresses: [ASHA.abhaAddress],
          preferredAddress: ASHA.abhaAddress,
          method: "scan",
          verifiedAt: "2026-12-01T00:00:00Z",
          verifiedBy: "Desk",
          profile: ASHA,
        },
      ],
      queue: [],
      visits: [],
    };
    const res = processPatientShare(
      state,
      { requestId: "r2", location: "Delhi Clinic", counterCode: "REG1", profile: ASHA },
      COUNTER,
      BASE_IDS
    );
    expect(res.outcome).toBe("token_created");
    expect(res.patientAction).toBe("reuse");
    expect(res.patientId).toBe("CL-101");
    expect(res.visit?.processId).toBe("proc-postop");
  });

  it("Case 3: Unsure match issues Review token without visit/stage until reception resolves", () => {
    const state: ShareInputState = {
      orgId: "org-a",
      patients: [{ id: "CL-102", orgId: "org-a", name: "Asha Verma", phone: "9876501122", gender: "F" }],
      links: [],
      queue: [],
      visits: [],
    };
    const res = processPatientShare(
      state,
      { requestId: "r3", location: "Delhi Clinic", counterCode: "REG1", profile: ASHA },
      COUNTER,
      BASE_IDS
    );
    expect(res.outcome).toBe("review_required");
    expect(res.token?.match).toBe("check");
    expect(res.visit).toBeNull();
    expect(res.workflowRule).toBeNull();

    const resolved = resolveShareMatch(res.token!, state.patients[0], COUNTER, {
      orgId: "org-a",
      nowIso: "2026-12-29T10:31:00Z",
      patientId: "CL-201",
      visitId: "vis-101",
    });
    expect(resolved.resolvedToken.match).toBe("existing");
    expect(resolved.resolvedToken.patientId).toBe("CL-102");
    expect(resolved.visit.patientId).toBe("CL-102");
    expect(resolved.workflowRule?.processId).toBe("proc-enc");
  });

  it("Case 4: New ABHA address for same person updates address on same patient with no duplicate", () => {
    const state: ShareInputState = {
      orgId: "org-a",
      patients: [{ id: "CL-101", orgId: "org-a", name: "Asha Verma", gender: "F", dateOfBirth: "1992-04-18" }],
      links: [
        {
          orgId: "org-a",
          patientId: "CL-101",
          abhaNumber: ASHA.abhaNumber,
          addresses: [ASHA.abhaAddress],
          preferredAddress: ASHA.abhaAddress,
          method: "scan",
          verifiedAt: "2026-12-01T00:00:00Z",
          verifiedBy: "Desk",
          profile: ASHA,
        },
      ],
      queue: [],
      visits: [],
    };
    const res = processPatientShare(
      state,
      {
        requestId: "r4",
        location: "Delhi Clinic",
        counterCode: "REG1",
        profile: { ...ASHA, abhaAddress: "asha.clinic@abdm" },
      },
      COUNTER,
      BASE_IDS
    );
    expect(res.outcome).toBe("token_created");
    expect(res.patientAction).toBe("update_abha_address");
    expect(res.updatedAbhaAddress).toBe("asha.clinic@abdm");
    expect(res.patientId).toBe("CL-101");
  });

  it("Case 5: Same QR while waiting or called matches on ABHA identity and returns existing token number", () => {
    const state: ShareInputState = {
      orgId: "org-a",
      patients: [{ id: "CL-101", orgId: "org-a", name: "Asha Verma", gender: "F" }],
      links: [],
      queue: [
        {
          id: "tok-3",
          location: "Delhi Clinic",
          counterCode: "REG1",
          date: "2026-12-29",
          number: 3,
          status: "called",
          match: "existing",
          patientId: "CL-101",
          possiblePatientIds: [],
          profile: ASHA,
          requestIds: ["req-old"],
          sentToPatientApp: true,
        },
      ],
      visits: [],
    };
    const res = processPatientShare(
      state,
      { requestId: "req-brand-new", location: "Delhi Clinic", counterCode: "REG1", profile: ASHA },
      COUNTER,
      BASE_IDS
    );
    expect(res.outcome).toBe("existing_token");
    expect(res.existingTokenNumber).toBe(3);
    expect(res.token?.number).toBe(3);
    expect(res.visit).toBeNull();
  });

  it("Case 6 & 7: Another counter while waiting or another day after closed visit issues a new visit & token", () => {
    const state: ShareInputState = {
      orgId: "org-a",
      patients: [{ id: "CL-101", orgId: "org-a", name: "Asha Verma", gender: "F", dateOfBirth: "1992-04-18" }],
      links: [
        {
          orgId: "org-a",
          patientId: "CL-101",
          abhaNumber: ASHA.abhaNumber,
          addresses: [ASHA.abhaAddress],
          preferredAddress: ASHA.abhaAddress,
          method: "scan",
          verifiedAt: "2026-12-01T00:00:00Z",
          verifiedBy: "Desk",
          profile: ASHA,
        },
      ],
      queue: [
        {
          id: "tok-yday",
          location: "Delhi Clinic",
          counterCode: "REG1",
          date: "2026-12-28",
          number: 7,
          status: "done",
          match: "existing",
          patientId: "CL-101",
          possiblePatientIds: [],
          profile: ASHA,
          requestIds: ["req-yday"],
          sentToPatientApp: true,
        },
        {
          id: "tok-other",
          location: "Delhi Clinic",
          counterCode: "OPT1",
          date: "2026-12-29",
          number: 2,
          status: "waiting",
          match: "existing",
          patientId: "CL-101",
          possiblePatientIds: [],
          profile: ASHA,
          requestIds: ["req-other"],
          sentToPatientApp: true,
        },
      ],
      visits: [],
    };
    const res = processPatientShare(
      state,
      { requestId: "r7", location: "Delhi Clinic", counterCode: "REG1", profile: ASHA },
      COUNTER,
      BASE_IDS
    );
    expect(res.outcome).toBe("token_created");
    expect(res.token?.number).toBe(1);
    expect(res.visit?.date).toBe("2026-12-29");
    expect(res.patientId).toBe("CL-101");
  });

  it("Case 8 & 9: Declined consent or 30s timeout creates no records and logs without PII", () => {
    const empty: ShareInputState = { orgId: "org-a", patients: [], links: [], queue: [], visits: [] };
    const declined = processPatientShare(
      empty,
      { requestId: "r8", location: "Delhi Clinic", counterCode: "REG1", consentDeclined: true },
      COUNTER,
      BASE_IDS
    );
    expect(declined.outcome).toBe("consent_declined");
    expect(declined.token).toBeNull();
    expect(declined.visit).toBeNull();

    const failed = processPatientShare(
      empty,
      {
        requestId: "r9",
        location: "Delhi Clinic",
        counterCode: "REG1",
        shareError: { code: "ABDM_SHARE_TIMEOUT", message: "Timed out after 30s", timedOutAfterSec: 30 },
      },
      COUNTER,
      BASE_IDS
    );
    expect(failed.outcome).toBe("share_failed");
    expect(failed.token).toBeNull();
    expect(failed.visit).toBeNull();
    expect(failed.auditEvent?.result).toBe("failed");
    expect(JSON.stringify(failed.auditEvent)).not.toContain("Asha");
  });

  it("saves patient, visit, and token atomically in mockService (if any step fails, saves none)", async () => {
    const store = new Map<string, string>();
    const abdm = createMockAbdmService({
      storage: {
        getItem: (k) => store.get(k) ?? null,
        setItem: (k, v) => store.set(k, v),
      },
      patients: {
        list: () => [],
        createFromAbha: () => {
          throw new Error("Simulated DB failure");
        },
      },
    });
    await abdm.setPlatformAllowed("org-a", true);
    await abdm.setEnabled("org-a", true, "Admin");

    await expect(
      abdm.receiveScan("org-a", {
        requestId: "req-fail",
        location: "Delhi Clinic",
        counterCode: "REG1",
        profile: ASHA,
      })
    ).rejects.toThrow("Simulated DB failure");

    expect(await abdm.listQueue("org-a")).toEqual([]);
    expect(await abdm.listLinks("org-a")).toEqual([]);
  });
});
