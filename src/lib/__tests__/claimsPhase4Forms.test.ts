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

import { buildPartCPdf, partCMissing } from "../preauthPartCPdf";
import { buildCms1500Pdf, cms1500Missing } from "../cms1500Pdf";
import { formsForClaim, generateClaimForm, getClaimForms, attachSigned } from "../claimForms";
import { saveClinicSettings } from "../clinicSettings";
import { saveClientInsurance } from "../clientInsuranceStore";
import type { Claim } from "../claimsStore";

const text = (doc: any) => doc.output() as string;
beforeEach(() => mem.clear());

const india = (): Claim => ({
  id: "c-in", claimNumber: "CLM-T-1", patientId: "CL-1", patientName: "Test Patient", patientDob: "1980-02-03", patientGender: "Female",
  patientAddress: "1 Demo Street", patientPhone: "9000000001", insuredId: "POL-777", region: "IN", claimType: "Cashless",
  payer: { id: "star-health", name: "Star Health", payerId: "x", type: "Private" } as any, tpaName: "Demo TPA", totalCharge: 40000,
  diagnosisCodes: [{ pointer: "A", code: "H25.1", description: "Cataract" }], renderingProviderName: "Dr Demo", packageName: "Cataract surgery",
  serviceDate: "2026-12-20", admissionDate: "2026-12-20", lines: [], status: "Draft", createdAt: "2026-12-01", updatedAt: "2026-12-01",
  preauthDetails: { complaintAndFindings: "Blurred vision", doctorRegistrationNo: "REG123", roomType: "Day care", expectedDays: 1, estimate: { package: 40000 } },
} as any);
const us = (): Claim => ({
  ...india(), id: "c-us", region: "US", claimType: undefined, claimNumber: "CLM-T-2", insuredId: "MEM-555", groupNumber: "GRP-9",
  payer: { id: "bcbs", name: "Blue Cross Demo", payerId: "BC1", type: "Commercial" } as any, placeOfService: "11 - Office",
  renderingProviderNpi: "1111111111", billingProviderNpi: "2222222222", billingProviderTaxId: "12-3456789", billingProviderName: "Demo Clinic",
  facility: "Demo Facility", referringProviderName: "Dr Ref", secondaryInsuranceId: "sec1",
  lines: [{ id: "l1", serviceDate: "2026-12-20", cptCode: "99213", description: "Visit", diagnosisPointer: "A", units: 1, chargeAmount: 150 }],
} as any);

describe("claim forms", () => {
  it("India gets Part C, cover letter and summary; CMS-1500 only on US", () => {
    expect(formsForClaim(india())).toEqual(["partc", "cover", "summary"]);
    expect(formsForClaim(us())).toEqual(["cms1500"]);
  });
  it("Part C carries the claim values, SAMPLE and a stamp", () => {
    saveClinicSettings({ hospitalName: "Demo Hospital", rohiniId: "R-1" });
    const t = text(buildPartCPdf(india()));
    for (const v of ["Test Patient", "POL-777", "Star Health", "Demo TPA", "H25.1", "Dr Demo", "REG123", "Blurred vision", "Cataract surgery", "Demo Hospital", "SAMPLE", "SAMPLE STAMP"]) expect(t).toContain(v);
    expect(t).toContain("40,000");
  });
  it("Part C lists blanks, not invented values", () => {
    const miss = partCMissing({ ...india(), preauthDetails: {} } as Claim);
    expect(miss).toContain("Presenting complaints");
    expect(miss).toContain("Doctor registration no.");
  });
  it("CMS-1500 carries patient, insured, providers, lines and total", () => {
    saveClientInsurance({ id: "sec1", clientId: "CL-1", insurerId: "x", insurerName: "Second Demo Plan", policyNo: "SEC-42", priority: "secondary" });
    const t = text(buildCms1500Pdf(us()));
    for (const v of ["Test Patient", "MEM-555", "GRP-9", "Blue Cross Demo", "H25.1", "99213", "1111111111", "2222222222", "12-3456789", "Demo Facility", "Dr Ref", "Second Demo Plan", "SEC-42", "$150.00"]) expect(t).toContain(v);
  });
  it("CMS-1500 warns about blanks", () => {
    expect(cms1500Missing({ ...us(), billingProviderTaxId: "" } as Claim)).toContain("Federal tax ID");
    expect(cms1500Missing(us())).toEqual([]);
  });
  it("generate stores the form and a signed copy can be attached", () => {
    const rec = generateClaimForm("partc", india());
    expect(rec.pdf.startsWith("data:application/pdf")).toBe(true);
    attachSigned(rec.id, { name: "signed.pdf", dataUrl: "data:application/pdf;base64,AA==" });
    expect(getClaimForms("c-in")[0].signed?.name).toBe("signed.pdf");
  });
});
