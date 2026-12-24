import { describe, it, expect, beforeEach } from "vitest";

const mem = new Map<string, string>();
(globalThis as any).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k), clear: () => mem.clear() };
(globalThis as any).sessionStorage = (globalThis as any).localStorage;
(globalThis as any).window = (globalThis as any).window || {};
Object.assign((globalThis as any).window, { dispatchEvent: () => true, addEventListener: () => {}, removeEventListener: () => {} });
if (typeof (globalThis as any).CustomEvent === "undefined") (globalThis as any).CustomEvent = class { constructor(public type: string, public init?: any) {} };
if (typeof (globalThis as any).Event === "undefined") (globalThis as any).Event = class { constructor(public type: string) {} };

import { CLAIM_SPEC, claimRegistrySeeds } from "../claimFormSpec";
import { SYSTEM_SEEDS, SYSTEM_SECTIONS } from "../../app/context/FieldRegistryContext";
import { buildFormModel } from "../claimFormModel";
import { claimPatchFromField, savedFormValues } from "../claimFieldBinding";
import { resolveClaimBind } from "../claimBindSources";
import { migrateClaim } from "../claimFormMigration";
import type { Claim } from "../claimsStore";

const claim = (o: Partial<Claim> = {}): Claim => ({
  id: "c1", claimNumber: "CLM-1", patientId: "P1", clientId: "P1", patientName: "Test Patient", patientDob: "", patientGender: "Other", patientAddress: "", patientPhone: "",
  insuredId: "", payer: { id: "x", name: "Payer X", payerId: "", type: "Private" }, renderingProviderName: "", renderingProviderNpi: "", billingProviderName: "", billingProviderNpi: "",
  placeOfService: "", serviceDate: "2026-12-01", diagnosisCodes: [], lines: [], totalCharge: 0, amountPaid: 0, status: "Draft", region: "US",
  createdAt: "2026-12-01", updatedAt: "2026-12-01", ...o,
});
beforeEach(() => mem.clear());

describe("claim form seeds", () => {
  it("the registry has exactly the 15 sections and every field of the spec, in order", () => {
    const secs = SYSTEM_SECTIONS.claim;
    expect(secs.map((s) => s.id)).toEqual(CLAIM_SPEC.map((s) => s.id));
    expect(secs).toHaveLength(15);
    const seeds = SYSTEM_SEEDS.claim;
    for (const spec of CLAIM_SPEC) {
      expect(secs.find((s) => s.id === spec.id)!.fieldKeys).toEqual(spec.nodes.map((n) => n.k));
      for (const n of spec.nodes) {
        const f = seeds.find((x) => x.key === n.k)!;
        expect(f, n.k).toBeDefined();
        expect(f.inputType).toBe(n.t);
        expect(f.sectionId).toBe(spec.id);
        if (n.kids) expect((f.subFields || []).map((k: any) => k.id)).toEqual(n.kids.map((k) => k.k));
      }
    }
  });
  it("old fields are gone", () => {
    const keys = new Set(claimRegistrySeeds().fields.flatMap((f) => [f.key, ...(f.subFields || []).map((s: any) => s.id)]));
    for (const k of ["claim_region", "client_email", "supervising_provider", "referring_provider", "diagnosis_codes", "procedure_codes"]) expect(keys.has(k)).toBe(false);
  });
});

describe("bound fields", () => {
  it("a bound field with no source value is typed on the claim, and the claim keeps it", () => {
    const c = claim();
    let m = buildFormModel(c);
    expect(m.bind.patient_dob).toMatchObject({ readOnly: false });
    const patch = claimPatchFromField(c, "patient_group", { ...m.values.patient_group, patient_dob: "1990-02-03" })!;
    const next = { ...c, ...patch };
    expect(next.patientDob).toBe("1990-02-03");
    m = buildFormModel(next);
    expect(m.bind.patient_dob?.label).toBe("Entered on this claim");
  });
  it("an unknown source returns nothing", () => {
    expect(resolveClaimBind("organization.npi", claim())).toBeUndefined();
    expect(resolveClaimBind("contact.dob", claim({ clientId: "none", patientId: "none", patientName: "Nobody" }))).toBeUndefined();
  });
  it("a field hidden by its rule keeps its value and region rules follow the claim", () => {
    const us = buildFormModel(claim());
    expect(us.vis["@region"]).toBe("US");
    expect(us.vis["@claimForm"]).toBe("professional");
    const india = buildFormModel(claim({ region: "IN", claimType: "Cashless" }));
    expect(india.vis["@claimForm"]).toBe("cashless");
  });
});

describe("tables", () => {
  it("charge rows compute the amount from units x rate and keep up to 4 pointers", () => {
    const c = claim();
    const next = { ...c, ...claimPatchFromField(c, "service_lines", [{ id: "r1", date: "2026-12-01", service: "Visit", code: "99213", units: 2, rate: 50, dx_pointers: ["A", "B", "C", "D", "E"] }])! };
    expect(next.lines[0]).toMatchObject({ chargeAmount: 100, units: 2, diagnosisPointers: ["A", "B", "C", "D"] });
    expect(next.totalCharge).toBe(100);
    expect(savedFormValues(next).service_lines[0].rate).toBe(50);
  });
  it("diagnoses allow 12 letters", () => {
    const c = claim();
    const rows = Array.from({ length: 14 }, (_, i) => ({ code: `A0${i}`, description: "x" }));
    const next = { ...c, ...claimPatchFromField(c, "diagnoses", rows)! };
    expect(next.diagnosisCodes).toHaveLength(12);
    expect(next.diagnosisCodes[11].pointer).toBe("L");
  });
});

describe("old claims move to the new keys", () => {
  const old = claim({ region: "IN", supervisingProviderName: "Dr A", preauthDetails: { complaintAndFindings: "Pain", lineOfTreatment: ["surgical"], chronicIllness: { diabetes: { present: true, since: "01/2020" } }, estimate: { roomPerDay: 100 }, expectedDays: 2, maternity: {} } as any });
  it("moves values once and keeps the old ones", () => {
    const a = migrateClaim(old);
    expect((a.preauthDetails as any).complaint).toBe("Pain");
    expect((a.preauthDetails as any).treatment_line).toEqual(["surgical"]);
    expect((a.preauthDetails as any).chronic_illness[0]).toMatchObject({ condition: "diabetes", since: "01/2020" });
    expect((a.preauthDetails as any).admission_type).toBe("maternity");
    expect(a.extra!.other_providers[0]).toMatchObject({ role: "DQ", name: "Dr A" });
    expect(a.preauthDetails).toMatchObject({ complaintAndFindings: "Pain" });
    expect(migrateClaim(a)).toBe(a);
  });
});
