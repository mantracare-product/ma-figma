import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCredits, STARTING_CREDITS } from "../claimCredits";
import { getPolicy, saveClientInsurance, type ClientInsurance } from "../clientInsuranceStore";
import { getStoredClients, saveStoredClients } from "../clientsStore";
import { getEligibilityLogs, getLogsFor, migrateLegacyEligibilityLogs } from "../eligibilityLogStore";
import { requestEligibility, runEligibilityCheck } from "../eligibilityRunner";

function makeMemoryStorage() {
  const store: Record<string, string> = {};
  return {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => {
      store[k] = String(v);
    },
    removeItem: (k: string) => {
      delete store[k];
    },
    clear: () => {
      Object.keys(store).forEach((k) => delete store[k]);
    },
    key: (i: number) => Object.keys(store)[i] ?? null,
    get length() {
      return Object.keys(store).length;
    },
  };
}

describe("eligibilityLogStore & runEligibilityCheck", () => {
  beforeEach(() => {
    const ls = makeMemoryStorage();
    const ss = makeMemoryStorage();
    vi.stubGlobal("localStorage", ls);
    vi.stubGlobal("sessionStorage", ss);
    vi.stubGlobal("window", {
      localStorage: ls,
      sessionStorage: ss,
      dispatchEvent: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
  });

  it("returns deterministic demo responses by rule", () => {
    expect(requestEligibility({ region: "US", memberId: "ABC0000", serviceDate: "2026-12-24" }).status).toBe("not_found");
    expect(requestEligibility({ region: "US", memberId: "ABC1111", serviceDate: "2026-12-24" }).errorCode).toBe("71");
    expect(requestEligibility({ region: "US", memberId: "ABC4242", serviceDate: "2026-12-24" }).status).toBe("could_not_check");
    expect(requestEligibility({ region: "US", memberId: "ABC9999", serviceDate: "2026-12-24" }).status).toBe("inactive");
    expect(
      requestEligibility({
        region: "US",
        memberId: "ABC1234",
        serviceDate: "2026-12-24",
        effectiveDate: "2025-01-01",
        expiryDate: "2025-12-31",
      }).status
    ).toBe("inactive");

    const usMed = requestEligibility({ region: "US", covers: "medical", memberId: "ABC1234", serviceDate: "2026-12-24" });
    expect(usMed.status).toBe("active");
    expect(usMed.result.copay_amount).toBe(30);
    expect(usMed.result.deductible_remaining).toBe(400);

    const usVis = requestEligibility({ region: "US", covers: "vision", memberId: "ABC1234", serviceDate: "2026-12-24" });
    expect(usVis.status).toBe("active");
    expect(usVis.result.copay_amount).toBe(25);
    expect(usVis.result.frames_allowance).toBe(150);

    const india = requestEligibility({ region: "IN", policyNo: "POL1234", serviceDate: "2026-12-24" });
    expect(india.status).toBe("active");
    expect(india.result.cashless_available).toBe("Yes");
    expect(india.result.cover_remaining).toBe(320000);
  });

  it("runs checks, logs them, deducts credits only when applicable, and updates payer + source contact", () => {
    saveStoredClients([{ id: "CL-101", name: "Jane Doe", phone: "", email: "jane@example.com" } as any]);
    const pol: ClientInsurance = {
      id: "pol-1",
      clientId: "CL-101",
      insurerId: "bcbs",
      insurerName: "Blue Cross Blue Shield",
      payerId: "00621",
      policyNo: "MEM12345",
      memberId: "MEM12345",
      covers: "medical",
      priority: "primary",
      status: "active",
    };
    saveClientInsurance(pol);

    const res1 = runEligibilityCheck({
      clientId: "CL-101",
      clientInsuranceId: "pol-1",
      region: "US",
      method: "mantra",
      serviceDate: "2026-12-24",
      checkedBy: "Dr. Mehta",
      request: {
        elg_patient_name: "Jane Doe",
        elg_patient_dob: "1990-05-10",
        elg_member_id: "MEM12345",
      },
    });
    expect(res1.ok).toBe(true);
    if (res1.ok) {
      expect(res1.log.id).toMatch(/^ELG-\d{4}-0001$/);
      expect(res1.creditsUsed).toBe(5);
    }
    expect(getCredits()).toBe(STARTING_CREDITS - 5);
    expect(getPolicy("pol-1")?.eligibility?.status).toBe("verified");
    expect(getPolicy("pol-1")?.eligibility?.copay).toBe(30);
    // Missing DOB written back to contact
    expect(getStoredClients().find((c) => c.id === "CL-101")?.dob).toBe("1990-05-10");

    // Could not check (4242): 0 credits, does not wipe Verified on payer, still logged
    saveClientInsurance({ ...getPolicy("pol-1")!, memberId: "MEM4242", policyNo: "MEM4242" });
    const res2 = runEligibilityCheck({
      clientId: "CL-101",
      clientInsuranceId: "pol-1",
      region: "US",
      method: "mantra",
      serviceDate: "2026-12-24",
      checkedBy: "Dr. Mehta",
      request: { elg_member_id: "MEM4242" },
    });
    expect(res2.ok).toBe(true);
    if (res2.ok) {
      expect(res2.log.status).toBe("could_not_check");
      expect(res2.creditsUsed).toBe(0);
    }
    expect(getCredits()).toBe(STARTING_CREDITS - 5);
    expect(getPolicy("pol-1")?.eligibility?.status).toBe("verified");

    // Logs scoped by company
    expect(getLogsFor("CL-101", { insurerId: "bcbs", insurerName: "Blue Cross Blue Shield" })).toHaveLength(2);
    expect(getLogsFor("CL-101", { insurerId: "vsp", insurerName: "VSP" })).toHaveLength(0);
  });

  it("imports legacy eligibility results once without duplicating", () => {
    saveClientInsurance({
      id: "pol-old",
      clientId: "CL-202",
      insurerId: "aetna",
      insurerName: "Aetna",
      policyNo: "OLD987",
      memberId: "OLD987",
      priority: "primary",
      eligibility: {
        status: "verified",
        checkedAt: "2026-10-01T10:00:00.000Z",
        copay: 20,
      },
    });
    migrateLegacyEligibilityLogs();
    migrateLegacyEligibilityLogs();
    const logs = getEligibilityLogs();
    expect(logs).toHaveLength(1);
    expect(logs[0].source).toBe("imported");
    expect(logs[0].creditsUsed).toBe(0);
  });
});
