import { describe, it, expect, beforeEach } from "vitest";

const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
};
(globalThis as any).sessionStorage = (globalThis as any).localStorage;
(globalThis as any).window = (globalThis as any).window || {};
Object.assign((globalThis as any).window, { dispatchEvent: () => true, addEventListener: () => {}, removeEventListener: () => {} });
if (typeof (globalThis as any).Event === "undefined") (globalThis as any).Event = class { constructor(public type: string) {} };
if (typeof (globalThis as any).CustomEvent === "undefined") (globalThis as any).CustomEvent = class { detail: any; constructor(public type: string, i?: any) { this.detail = i?.detail; } };

import { SYSTEM_CLAIM_WORKFLOWS, WF_CASHLESS_SELF, WF_REIMB_SELF, WF_CASHLESS_MANTRA, migrateVerifiedStage, withUsStages } from "../claimWorkflows";
import { STATUS_BY_CATEGORY, statusForStage } from "../claimStatus";
import { getStoredClaims, saveClaim, type Claim } from "../claimsStore";
import { claimMoment, momentsFor, missingForMoments, applyFilledValues, markSent } from "../claimMoments";
import { buildFormModel } from "../claimFormModel";
import { getClaimPayments } from "../claimPayments";
import { runClaimAction } from "../claimActions";
import { addCredits } from "../claimCredits";
import { DEFAULT_ENTITY_PROCESSES } from "../useProcessStore";

const wf = (id: string) => SYSTEM_CLAIM_WORKFLOWS.find((w) => w.id === id)!;
const base = (over: Partial<Claim> = {}): Claim => ({
  id: "c1", claimNumber: "CLM-1", patientId: "CL-1", patientName: "Priya Test", patientDob: "1990-01-01", patientGender: "Female",
  patientAddress: "", patientPhone: "9000000000", insuredId: "POL-1", payer: { id: "in-star", name: "Star Health", payerId: "STAR", type: "Private" },
  renderingProviderName: "", renderingProviderNpi: "", billingProviderName: "", billingProviderNpi: "", placeOfService: "",
  serviceDate: "2026-12-01", diagnosisCodes: [], lines: [], totalCharge: 40000, amountPaid: 0, status: "Draft",
  region: "IN", claimType: "Cashless", workflowId: WF_CASHLESS_SELF, currentStageId: "draft",
  createdAt: "2026-12-01", updatedAt: "2026-12-01", ...over,
});

beforeEach(() => { mem.clear(); mem.set("mantra_claims_v1", "[]"); });

describe("stages", () => {
  it("India cashless self has the 10 stages in order", () => {
    expect(wf(WF_CASHLESS_SELF).stages.map((s) => s.id)).toEqual([
      "draft", "docs_pending", "preauth", "query", "initial_approval", "ready", "final_approval", "paid", "rejected", "cancelled",
    ]);
  });
  it("reimbursement drops preauth, query, initial approval and raise final, and renames three", () => {
    const st = wf(WF_REIMB_SELF).stages;
    expect(st.map((s) => s.id)).toEqual(["draft", "docs_pending", "submitted", "final_query", "final_approval", "dispatch", "paid", "rejected", "cancelled"]);
    expect(st.filter((s) => ["submitted", "final_query", "final_approval"].includes(s.id)).map((s) => s.name)).toEqual(["Submitted", "Query", "Approved"]);
  });
  it("end stages are Payment received (success), Denied and Cancelled (lost)", () => {
    const end = wf(WF_CASHLESS_SELF).stages.slice(-3);
    expect(end.map((s) => s.stageCategory)).toEqual(["success", "lost", "lost"]);
  });
  it("Mantra-managed stage ids are unchanged", () => {
    expect(wf(WF_CASHLESS_MANTRA).stages.map((s) => s.id)).toEqual(
      ["draft", "new", "to_verify", "preauth", "waiting_clinic", "ready_to_submit", "with_payer", "payer_query", "rejected", "settlement", "patient_balance", "closed"],
    );
  });
  it("US default gains Prior auth and Cancelled, also in a saved copy", () => {
    const d = DEFAULT_ENTITY_PROCESSES.insurance;
    expect(d.stages.map((s) => s.name)).toContain("Prior auth");
    expect(d.stages[d.stages.length - 1].name).toBe("Cancelled");
    const old = { ...d, stages: d.stages.filter((s) => !["ins-prior-auth", "ins-cancelled"].includes(s.id)) };
    const merged = withUsStages(old);
    expect(merged.stages.map((s) => s.name)).toEqual(d.stages.map((s) => s.name));
    expect(withUsStages(merged)).toBe(merged);
  });
});

describe("status mapping", () => {
  it("maps every category in the spec", () => {
    const expected: Record<string, string> = {
      draft: "Draft", docs_pending: "Ready to Submit", ready: "Ready to Submit", preauth: "Submitted", submitted: "Submitted", dispatch: "Submitted",
      in_review: "Under Review", final_query: "Under Review", initial_approval: "Accepted", final_approval: "Accepted", paid: "Paid", denied: "Rejected", cancelled: "Cancelled",
    };
    for (const [k, v] of Object.entries(expected)) expect(STATUS_BY_CATEGORY[k]).toBe(v);
  });
  it("every stage of every self workflow gets a status", () => {
    for (const id of [WF_CASHLESS_SELF, WF_REIMB_SELF]) for (const s of wf(id).stages) expect(STATUS_BY_CATEGORY[s.systemCategory!]).toBeTruthy();
  });
  it("falls back to the current status for an unknown stage", () => {
    expect(statusForStage({ name: "Zzz" }, "Submitted")).toBe("Submitted");
  });
});

describe("required fields on stage move (moments)", () => {
  const W = () => wf(WF_CASHLESS_SELF);
  const need = (c: Claim, to: string, from = "draft") => missingForMoments(c, momentsFor(W(), from, to, "IN")).map((m) => m.key);
  it("stages map to moments by stage id, and India and US differ", () => {
    expect(claimMoment(W(), "preauth", "IN")).toBe("PREAUTH");
    expect(claimMoment(W(), "initial_approval", "IN")).toBe("PREAUTH_OK");
    expect(claimMoment(W(), "ready", "IN")).toBe("FINAL");
    expect(claimMoment(W(), "final_approval", "IN")).toBe("FINAL_OK");
    expect(claimMoment(W(), "rejected", "IN")).toBe("CLOSED");
    expect(claimMoment(wf(WF_CASHLESS_MANTRA), "preauth", "US")).toBeNull();
    expect(claimMoment(wf(WF_CASHLESS_MANTRA), "with_payer", "US")).toBe("SUBMIT");
  });
  it("a move that skips stages checks every moment on the way; Denied checks only CLOSED", () => {
    expect(momentsFor(W(), "draft", "ready", "IN")).toEqual(["PREAUTH", "PREAUTH_OK", "FINAL"]);
    expect(momentsFor(W(), "draft", "rejected", "IN")).toEqual(["CLOSED"]);
  });
  it("Preauth needs the signed form and the clinical facts", () => {
    const m = need(base(), "preauth");
    expect(m).toContain("signed_preauth");
    expect(m).toContain("complaint");
  });
  it("Initial approval needs amount, claim no., pre-auth no. and a letter", () => {
    const m = need(base(), "initial_approval", "preauth");
    for (const k of ["initial_approved_amount", "insurer_claim_no", "initial_approval_letter", "preauth_number"]) expect(m).toContain(k);
    const ok = base({ initialApprovedAmount: 25000, insurerClaimNo: "IC1", preauthRef: "PA1", initialApprovalLetter: { id: "d", name: "a.pdf", at: 1 } });
    expect(need(ok, "initial_approval", "preauth")).toEqual([]);
  });
  it("Final claim needs discharge and the final bill; the bill fields say so", () => {
    const m = missingForMoments(base({ initialApprovedAmount: 20000 }), ["FINAL"]);
    expect(m.map((x) => x.key)).toContain("discharge_date");
    expect(m.filter((x) => x.bill).length).toBeGreaterThan(0);
  });
  it("Final approval needs approved amount and letter", () => {
    expect(need(base({ initialApprovedAmount: 20000 }), "final_approval", "ready")).toEqual(expect.arrayContaining(["final_approved_amount", "final_approval_letter"]));
  });
  it("Denied and Cancelled need a closure reason, and a hidden field is never required", () => {
    expect(need(base(), "rejected")).toEqual(["closure_reason"]);
    expect(need(base({ closure: { reason: "Other" } }), "cancelled")).toEqual([]);
    expect(missingForMoments(base({ region: "US", claimType: undefined }), ["FINAL"]).map((m) => m.key)).not.toContain("discharge_date");
  });
  it("what is typed in the prompt is saved where the drawer saves it", () => {
    const c = base();
    const items = missingForMoments(c, ["PREAUTH_OK"]);
    const next = applyFilledValues(c, { insurer_claim_no: "IC9", initial_approved_amount: "25000", preauth_number: "PA9" }, items);
    expect(next).toMatchObject({ insurerClaimNo: "IC9", initialApprovedAmount: 25000, preauthRef: "PA9" });
  });
  it("sending stamps the packet and keeps a copy that later changes do not touch", () => {
    const sent = markSent(base({ patientPhone: "111" }), "PREAUTH", "2026-12-02T10:00:00Z", true);
    expect(sent.sentCopies?.preauth_sent_at?.client_phone).toBe("111");
    const later = { ...sent, patientPhone: "222" };
    expect(buildFormModel(later).values.patient_group.client_phone).toBe("111");
    expect(markSent(sent, "PREAUTH").sentCopies).toBe(sent.sentCopies);
  });
});

describe("migration of the old verified stage", () => {
  it("moves it to New and keeps a verified badge; other claims untouched", () => {
    saveClaim(base({ id: "a", currentStageId: "verified", status: "Accepted" }));
    saveClaim(base({ id: "b", currentStageId: "submitted", status: "Submitted" }));
    migrateVerifiedStage();
    const [a, b] = ["a", "b"].map((id) => getStoredClaims().find((c) => c.id === id)!);
    expect(a).toMatchObject({ currentStageId: "draft", status: "Draft", statusLabel: "New" });
    expect(a.eligibility?.verified).toBe(true);
    expect(b.currentStageId).toBe("submitted");
  });
});

describe("paid steps", () => {
  it("eligibility sets a badge and does not move an India claim", () => {
    saveClaim(base()); addCredits(100);
    const r = runClaimAction("c1", "eligibility");
    expect(r.ok).toBe(true);
    const c = getStoredClaims().find((x) => x.id === "c1")!;
    expect(c.eligibility?.verified).toBe(true);
    expect(c.currentStageId).toBe("draft");
  });
  it("fetching payment advice does not mark the claim Paid and returns data to pre-fill", () => {
    saveClaim(base({ currentStageId: "dispatch", status: "Submitted", finalApprovedAmount: 25000 })); addCredits(100);
    const r = runClaimAction("c1", "remittance");
    expect(r.ok).toBe(true);
    if (r.ok === true) expect(r.advice).toMatchObject({ amount: 25000 });
    const c = getStoredClaims().find((x) => x.id === "c1")!;
    expect(c.status).toBe("Submitted");
    expect(c.currentStageId).toBe("dispatch");
    expect(c.amountPaid).toBe(0);
    expect(getClaimPayments("c1")).toHaveLength(0);
  });
});
