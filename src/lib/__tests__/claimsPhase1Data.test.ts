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

import {
  getPoliciesForClient,
  saveClientInsurance,
  deleteClientInsurance,
  migrateApptInsurance,
  type ClientInsurance,
} from "../clientInsuranceStore";
import { migrateInvoice, migratePayment, isUnlinkedPayment } from "../claimInvoiceMigration";
import type { ClientInvoice, Payment } from "../../app/types/invoiceTypes";

const policy = (over: Partial<ClientInsurance> = {}): ClientInsurance => ({
  id: "p1", clientId: "CL-9", insurerId: "in-star", insurerName: "Star Health", policyNo: "SH-1", priority: "primary", ...over,
});

beforeEach(() => mem.clear());

describe("client insurance store", () => {
  it("keeps one primary per client and survives a reload", () => {
    saveClientInsurance(policy());
    saveClientInsurance(policy({ id: "p2", policyNo: "SH-2" }));
    const list = getPoliciesForClient("CL-9");
    expect(list.map((p) => [p.id, p.priority])).toEqual([["p2", "primary"], ["p1", "secondary"]]);
    deleteClientInsurance("p2");
    expect(getPoliciesForClient("CL-9").map((p) => p.id)).toEqual(["p1"]);
  });

  it("moves per-appointment entries to the client, keeps unresolved ones, and is not repeated", () => {
    mem.set("mantra_appt_insurance_v1", JSON.stringify({
      "a1": { payerId: "in-star", policyNo: "SH-77", region: "IN", status: "Verified" },
      "a2": { payerId: "in-hdfc", policyNo: "HD-5", region: "IN", status: "Verifying" },
    }));
    const moved = migrateApptInsurance((id) => (id === "a1" ? "CL-1" : undefined));
    expect(moved).toBe(1);
    expect(getPoliciesForClient("CL-1")[0]).toMatchObject({ insurerName: "Star Health", policyNo: "SH-77", priority: "primary" });
    expect(Object.keys(JSON.parse(mem.get("mantra_appt_insurance_v1")!))).toEqual(["a2"]);
    expect(migrateApptInsurance((id) => (id === "a1" ? "CL-1" : undefined))).toBe(0);
  });
});

const inv = (over: Partial<ClientInvoice> = {}): ClientInvoice => ({
  id: "INV-1", clientId: "CL-1", clientName: "Test", currency: "₹", lineItems: [], subtotal: 100, discountAmount: 0,
  taxAmount: 0, total: 100, amountPaid: 0, createdAt: "2026-01-01", createdBy: "system", dueDate: "2026-01-10", ...over,
});

describe("invoice migration", () => {
  it("defaults old invoices to cash", () => {
    expect(migrateInvoice(inv(), [])).toMatchObject({ billingType: "cash" });
  });
  it("marks an invoice insurance when a claim links to it, and records the claim", () => {
    const m = migrateInvoice(inv(), [{ id: "clm-1", invoiceId: "INV-1" }, { id: "clm-2", invoiceId: "INV-2" }]);
    expect(m).toMatchObject({ billingType: "insurance", claimIds: ["clm-1"] });
  });
  it("is idempotent and keeps a chosen billing type", () => {
    const once = migrateInvoice(inv(), [{ id: "clm-1", invoiceId: "INV-1" }]);
    expect(migrateInvoice(once, [{ id: "clm-1", invoiceId: "INV-1" }])).toBe(once);
    expect(migrateInvoice(inv({ billingType: "insurance" }), [])).toMatchObject({ billingType: "insurance" });
  });
});

const pay = (over: Partial<Payment> = {}): Payment => ({
  id: "pm1", invoiceId: "INV-1", clientId: "CL-1", amount: 10, method: "cash", paymentType: "self_pay",
  paymentDate: "2026-01-01", createdAt: "2026-01-01", ...over,
});

describe("payment migration", () => {
  it("maps old payment types to payer types", () => {
    expect(migratePayment(pay()).payerType).toBe("patient");
    expect(migratePayment(pay({ paymentType: "insurance", insurancePayer: "Star Health" }))).toMatchObject({ payerType: "insurer", insurerName: "Star Health" });
  });
  it("leaves new fields alone", () => {
    const p = pay({ payerType: "insurer", utr: "U1", tdsAmount: 5 });
    expect(migratePayment(p)).toBe(p);
  });
  it("knows what is unlinked", () => {
    expect(isUnlinkedPayment(pay({ invoiceId: "UNLINKED" }))).toBe(true);
    expect(isUnlinkedPayment(pay({ invoiceId: "UNLINKED", claimId: "clm-1" }))).toBe(false);
    expect(isUnlinkedPayment(pay())).toBe(false);
  });
});
