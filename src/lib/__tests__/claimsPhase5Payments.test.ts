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

import { linkPayment, unlinkPayment, splitPayment, unlinkedTotal, unlinkedPayments } from "../paymentLinking";

const pay = (o: any = {}) => ({ id: "p1", invoiceId: "UNLINKED", clientId: "C1", amount: 10000, method: "cash", paymentType: "self_pay", paymentDate: "2026-12-01", createdAt: "x", ...o });
const inv = (o: any = {}) => ({ id: "I1", clientId: "C1", total: 8000, amountPaid: 0, status: "sent", ...o });
const seed = (p: any[], i: any[], cr: any = { C1: 10000 }) => {
  mem.set("mantra_payments_v1", JSON.stringify(p));
  mem.set("mantra_invoices_v1", JSON.stringify(i));
  mem.set("mantra_client_credits_v1", JSON.stringify(cr));
};
const state = () => ({
  pays: JSON.parse(mem.get("mantra_payments_v1")!),
  invs: JSON.parse(mem.get("mantra_invoices_v1")!),
  cr: JSON.parse(mem.get("mantra_client_credits_v1")!),
});
beforeEach(() => mem.clear());

describe("Phase 5: link, unlink, split", () => {
  it("₹10,000 unlinked, ₹6,000 linked leaves ₹4,000 unlinked, nothing double counted", () => {
    seed([pay()], [inv({ total: 6000 })]);
    expect(linkPayment("p1", "I1", 6000).ok).toBe(true);
    const s = state();
    expect(unlinkedTotal("C1")).toBe(4000);
    expect(s.invs[0].amountPaid).toBe(6000);
    expect(s.invs[0].status).toBe("paid");
    expect(s.pays.reduce((n: number, p: any) => n + p.amount, 0)).toBe(10000);
    expect(s.cr.C1).toBe(4000);
  });
  it("unlink restores everything", () => {
    seed([pay()], [inv({ total: 6000 })]);
    linkPayment("p1", "I1", 6000);
    const child = state().pays.find((p: any) => p.parentPaymentId === "p1");
    expect(unlinkPayment(child.id).ok).toBe(true);
    const s = state();
    expect(s.pays.length).toBe(1);
    expect(s.pays[0].amount).toBe(10000);
    expect(s.invs[0].amountPaid).toBe(0);
    expect(s.invs[0].status).toBe("sent");
    expect(s.cr.C1).toBe(10000);
  });
  it("full link re-points and unlink returns it", () => {
    seed([pay({ amount: 5000 })], [inv({ total: 8000 })], { C1: 5000 });
    linkPayment("p1", "I1");
    expect(state().invs[0].status).toBe("partial");
    expect(unlinkedPayments().length).toBe(0);
    unlinkPayment("p1");
    expect(unlinkedTotal("C1")).toBe(5000);
  });
  it("cannot over-link", () => {
    seed([pay()], [inv({ total: 3000 })]);
    expect(linkPayment("p1", "I1", 4000).ok).toBe(false);
    expect(linkPayment("p1", "I1", 20000).ok).toBe(false);
  });
  it("split keeps the total", () => {
    seed([pay()], [inv()]);
    expect(splitPayment("p1", 3000).ok).toBe(true);
    const s = state();
    expect(s.pays.map((p: any) => p.amount).sort()).toEqual([3000, 7000]);
    expect(unlinkedTotal()).toBe(10000);
  });
  it("claim insurer money does not touch client credit", () => {
    seed([pay({ claimId: "c1", paymentType: "insurance" })], [inv({ total: 8000 })], { C1: 0 });
    linkPayment("p1", "I1", 8000);
    expect(state().cr.C1).toBe(0);
    expect(state().invs[0].amountPaid).toBe(8000);
  });
});

import { linkPaymentToClaim } from "../paymentLinking";
describe("Phase 5 fixes", () => {
  it("linking an unlinked payment to a claim also links the claim's invoice", () => {
    seed([pay({ amount: 5000 })], [inv({ total: 8000 })], { C1: 5000 });
    expect(linkPaymentToClaim("p1", "c1", "I1").ok).toBe(true);
    const s = state();
    expect(s.pays[0].claimId).toBe("c1");
    expect(s.pays[0].invoiceId).toBe("I1");
    expect(s.invs[0].amountPaid).toBe(5000);
    expect(s.cr.C1).toBe(0);
  });
  it("claim with no invoice just attaches", () => {
    seed([pay({ amount: 5000 })], [], { C1: 5000 });
    linkPaymentToClaim("p1", "c1");
    expect(state().pays[0].invoiceId).toBe("UNLINKED");
    expect(state().pays[0].claimId).toBe("c1");
  });
  it("invoiceService.recordPayment keeps new fields after reload", async () => {
    const { invoiceService } = await import("../invoiceService");
    seed([], [inv({ id: "I9", total: 9000 })], {});
    invoiceService.recordPayment("I9", 4000, "bank_transfer", "n", { id: "pmt-x", claimId: "c1", payerType: "insurer", utr: "UTR1", tdsAmount: 100, deductionAmount: 50, deductionHandling: "write_off", bankName: "HDFC" } as any);
    const saved = JSON.parse(mem.get("mantra_payments_v1")!).filter((p: any) => p.id === "pmt-x");
    expect(saved.length).toBe(1);
    expect(saved[0]).toMatchObject({ claimId: "c1", payerType: "insurer", utr: "UTR1", tdsAmount: 100, deductionAmount: 50, deductionHandling: "write_off", bankName: "HDFC", invoiceId: "I9" });
  });
});
