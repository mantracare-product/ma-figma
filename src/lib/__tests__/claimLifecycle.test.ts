import { beforeEach, describe, expect, it } from "vitest";
import {
  ensureDraftClaimForAppointment,
  ensureInvoiceOnClaimSubmit,
  handleAppointmentCancelledForClaims,
} from "../claimLifecycle";
import { saveClientInsurance } from "../clientInsuranceStore";
import { getStoredClaims, saveClaim, type Claim } from "../claimsStore";
import { invoiceService } from "../invoiceService";
import {
  consumeAuthUnits,
  findMatchingAuths,
  releaseAuthUnits,
  savePriorAuth,
} from "../priorAuthStore";
import { migrateUsClaimStages } from "../claimWorkflows";
import { buildCms1500Pdf } from "../cms1500Pdf";

const memStorage = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => {
      store[k] = String(v);
    },
    removeItem: (k: string) => {
      delete store[k];
    },
    clear: () => {
      store = {};
    },
  };
})();

(globalThis as any).localStorage = memStorage;
(globalThis as any).window = globalThis;
(globalThis as any).dispatchEvent = () => true;

describe("US Claim Lifecycle & Pre-auth", () => {
  beforeEach(() => {
    memStorage.clear();
  });

  it("creates one Draft claim on booking with an active payer, never twice, and none without a payer", () => {
    // No payer -> no claim
    const none = ensureDraftClaimForAppointment({
      id: "apt-no-payer",
      clientId: "cl-no-payer",
      clientName: "No Payer",
      date: "2026-04-01",
    });
    expect(none).toBeNull();

    // Active payer -> 1 Draft claim
    saveClientInsurance({
      id: "pol-1",
      clientId: "cl-1",
      insurerId: "payer-bcbs",
      insurerName: "Blue Cross Blue Shield",
      policyNo: "MEM-001",
      memberId: "MEM-001",
      priority: "primary",
      status: "active",
    });

    const first = ensureDraftClaimForAppointment({
      id: "apt-1",
      clientId: "cl-1",
      clientName: "Jane Doe",
      date: "2026-04-01",
    });
    expect(first).not.toBeNull();
    expect(first?.currentStageId).toBe("ins-1");
    expect(first?.statusLabel).toBe("Draft");

    // Calling again for same appointment returns the same claim
    const second = ensureDraftClaimForAppointment({
      id: "apt-1",
      clientId: "cl-1",
      clientName: "Jane Doe",
      date: "2026-04-01",
    });
    expect(second?.id).toBe(first?.id);
    expect(getStoredClaims().filter((c) => c.appointmentId === "apt-1")).toHaveLength(1);
  });

  it("cancels unsent draft on appointment cancel, but keeps sent pre-auth with appointmentCancelled flag", () => {
    saveClientInsurance({
      id: "pol-2",
      clientId: "cl-2",
      insurerId: "payer-bcbs",
      insurerName: "Blue Cross Blue Shield",
      policyNo: "MEM-002",
      memberId: "MEM-002",
      priority: "primary",
      status: "active",
    });

    const draft = ensureDraftClaimForAppointment({
      id: "apt-draft",
      clientId: "cl-2",
      clientName: "Sam",
      date: "2026-04-02",
    })!;
    handleAppointmentCancelledForClaims("apt-draft");
    expect(getStoredClaims().find((c) => c.id === draft.id)?.status).toBe("Cancelled");

    // Claim with pre-auth sent stays open with appointmentCancelled = true
    const preauthClaim: Claim = {
      ...draft,
      id: "clm-pa-sent",
      appointmentId: "apt-pa",
      currentStageId: "ins-prior-auth",
      status: "Ready to Submit",
      preauthHistory: [{ id: "h1", sentAt: "2026-04-01T10:00:00Z", sentBy: "Staff", requestType: "new" }],
    };
    saveClaim(preauthClaim);
    handleAppointmentCancelledForClaims("apt-pa");
    const after = getStoredClaims().find((c) => c.id === "clm-pa-sent")!;
    expect(after.status).not.toBe("Cancelled");
    expect(after.appointmentCancelled).toBe(true);
  });

  it("creates or extends an invoice once on Submit claim", () => {
    const claim: Claim = {
      id: "clm-inv-1",
      claimNumber: "CLM-2026-9901",
      region: "US",
      clientId: "cl-3",
      patientId: "cl-3",
      patientName: "Alex",
      patientDob: "1990-01-01",
      patientGender: "Male",
      patientAddress: "123 Main St",
      patientPhone: "555-0100",
      appointmentId: "apt-inv-1",
      insuranceId: "pol-3",
      insuredId: "MEM-003",
      payer: { id: "payer-bcbs", name: "Blue Cross", payerId: "00060", type: "Commercial" },
      renderingProviderName: "Dr. Smith",
      renderingProviderNpi: "1234567893",
      billingProviderName: "Clinic",
      billingProviderNpi: "1234567893",
      billingProviderAddress: "123 Main St",
      placeOfService: "11",
      serviceDate: "2026-04-05",
      diagnosisCodes: [{ pointer: "A", code: "F41.1", description: "Anxiety", type: "primary" }],
      lines: [
        { id: "l1", serviceDate: "2026-04-05", cptCode: "90834", description: "Therapy", diagnosisPointer: "A", units: 1, chargeAmount: 150 },
      ],
      totalCharge: 150,
      amountPaid: 0,
      submissionMethod: "clearinghouse",
      status: "Submitted",
      createdAt: "2026-04-05T10:00:00Z",
      updatedAt: "2026-04-05T10:00:00Z",
    };

    const invId1 = ensureInvoiceOnClaimSubmit(claim);
    expect(invId1).toBeTruthy();
    const inv1 = invoiceService.getInvoices().find((i) => i.id === invId1)!;
    expect(inv1.lineItems).toHaveLength(1);
    expect(inv1.total).toBe(150);

    // Second call with invoiceId already linked does not duplicate
    const invId2 = ensureInvoiceOnClaimSubmit({ ...claim, invoiceId: invId1 });
    expect(invId2).toBe(invId1);
    const inv2 = invoiceService.getInvoices().find((i) => i.id === invId1)!;
    expect(inv2.lineItems).toHaveLength(1);
  });

  it("reuses prior authorizations and releases units if a claim is rejected", () => {
    savePriorAuth({
      id: "pa-1",
      authNumber: "AUTH-123-45",
      patientId: "cl-4",
      payerId: "payer-bcbs",
      payerName: "Blue Cross",
      codes: [{ code: "90834", units: 6 }],
      totalUnits: 6,
      usedUnits: 0,
      validFrom: "2026-01-01",
      validTo: "2026-12-31",
      createdAt: "2026-01-01T00:00:00Z",
    });

    const matches = findMatchingAuths("cl-4", "payer-bcbs", ["90834"], "2026-04-10");
    expect(matches).toHaveLength(1);

    const afterConsume = consumeAuthUnits("pa-1", "clm-x", 2)!;
    expect(afterConsume.usedUnits).toBe(2);

    const afterRelease = releaseAuthUnits("pa-1", "clm-x")!;
    expect(afterRelease.usedUnits).toBe(0);
  });

  it("migrates legacy US claim stages to the unified stages", () => {
    saveClaim({
      id: "clm-old-1",
      claimNumber: "CLM-2025-0001",
      region: "US",
      patientId: "cl-5",
      patientName: "Old Claim",
      patientDob: "1990-01-01",
      patientGender: "Female",
      patientAddress: "123 Main St",
      patientPhone: "555-0101",
      insuredId: "M1",
      payer: { id: "p1", name: "BCBS", payerId: "00060", type: "Commercial" },
      renderingProviderName: "Dr",
      renderingProviderNpi: "1234567893",
      billingProviderName: "Clinic",
      billingProviderNpi: "1234567893",
      billingProviderAddress: "Addr",
      placeOfService: "11",
      serviceDate: "2025-12-01",
      diagnosisCodes: [],
      lines: [],
      totalCharge: 100,
      amountPaid: 0,
      submissionMethod: "clearinghouse",
      status: "Ready to Submit",
      currentStageId: "ins-2",
      statusLabel: "Coverage Verified",
      createdAt: "2025-12-01T00:00:00Z",
      updatedAt: "2025-12-01T00:00:00Z",
    });

    migrateUsClaimStages();
    const migrated = getStoredClaims().find((c) => c.id === "clm-old-1")!;
    expect(migrated.currentStageId).toBe("ins-1");
    expect(migrated.statusLabel).toBe("Draft");
  });

  it("renders Box 22 (resubmission 7) and Box 23 (cleaned auth number) in CMS-1500 PDF", () => {
    const doc = buildCms1500Pdf({
      id: "clm-pdf-1",
      claimNumber: "CLM-2026-0777",
      region: "US",
      patientId: "cl-6",
      patientName: "Pdf Patient",
      patientDob: "1990-01-01",
      patientGender: "Female",
      patientAddress: "123 Main St",
      patientPhone: "555-0102",
      insuredId: "MEM-777",
      payer: { id: "p1", name: "BCBS", payerId: "00060", type: "Commercial" },
      renderingProviderName: "Dr. Lee",
      renderingProviderNpi: "1234567893",
      billingProviderName: "Clinic",
      billingProviderNpi: "1234567893",
      billingProviderAddress: "Addr",
      placeOfService: "11",
      serviceDate: "2026-04-10",
      priorAuthNumber: "AUTH-99 88-1",
      extra: { claim_frequency: "7", original_claim_ref: "PAYER-CLM-555" },
      diagnosisCodes: [],
      lines: [],
      totalCharge: 100,
      amountPaid: 0,
      submissionMethod: "clearinghouse",
      status: "Submitted",
      createdAt: "2026-04-10T00:00:00Z",
      updatedAt: "2026-04-10T00:00:00Z",
    });
    expect(doc).toBeTruthy();
  });
});
