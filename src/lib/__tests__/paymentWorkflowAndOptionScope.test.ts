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

import {
  createPaymentFromLink, getPaymentEntity, getPaymentWorkflows, defaultPaymentWorkflow, markPaymentSent,
  recordPaymentReceived, markPaymentFailed, setPaymentWorkflow, stageOfPayment, setPaymentStage,
} from "../paymentWorkflow";
import { getScopeAllowance, isOptionVisibleToOrg, filterOptionsForOrg, summarizeOptionScope } from "../optionScope";

beforeEach(() => mem.clear());

const link = (amount = 1000) =>
  createPaymentFromLink({ clientId: "C1", clientName: "Asha", amount, linkUrl: "https://pay/x", invoiceId: "I1", invoiceLabel: "INV-1" });
const stageName = (id: string) => stageOfPayment(getPaymentEntity(id)!)?.name;

describe("Payment workflow", () => {
  it("default workflow has Created, Sent, Partial Received, Completed, Payment Failed", () => {
    expect(defaultPaymentWorkflow().stages.map((s) => s.name)).toEqual(["Created", "Sent", "Completed", "Payment Failed"]);
  });

  it("a generated link starts in Created on the default workflow", () => {
    const p = link();
    expect(p.workflowId).toBe(defaultPaymentWorkflow().id);
    expect(stageName(p.id)).toBe("Created");
  });

  it("moves Created -> Sent -> Completed; part payments stay in Sent", () => {
    const p = link(1000);
    markPaymentSent(p.id, "sms");
    expect(stageName(p.id)).toBe("Sent");
    expect(recordPaymentReceived(p.id, 400).ok).toBe(true);
    expect(stageName(p.id)).toBe("Sent");
    expect(recordPaymentReceived(p.id, 600).ok).toBe(true);
    expect(stageName(p.id)).toBe("Completed");
    expect(getPaymentEntity(p.id)!.amountReceived).toBe(1000);
  });

  it("rejects over-payment and a zero amount", () => {
    const p = link(1000);
    expect(recordPaymentReceived(p.id, 1500).ok).toBe(false);
    expect(recordPaymentReceived(p.id, 0).ok).toBe(false);
    expect(getPaymentEntity(p.id)!.amountReceived).toBe(0);
  });

  it("sending again leaves a part-paid payment alone", () => {
    const p = link(1000);
    recordPaymentReceived(p.id, 100);
    markPaymentSent(p.id);
    expect(getPaymentEntity(p.id)!.amountReceived).toBe(100);
  });

  it("can fail, and records history", () => {
    const p = link();
    markPaymentFailed(p.id, "Card declined");
    expect(stageName(p.id)).toBe("Payment Failed");
    expect(getPaymentEntity(p.id)!.stageHistory.map((h) => h.stageName)).toEqual(["Created", "Payment Failed"]);
  });

  it("changing to another workflow keeps the payment's role", () => {
    const custom = { ...defaultPaymentWorkflow(), id: "wf-pay-2", name: "Deposits", stages: defaultPaymentWorkflow().stages.map((s) => ({ ...s, id: `x-${s.id}`, name: `D ${s.name}` })) };
    mem.set("process_store_processes", JSON.stringify([defaultPaymentWorkflow(), custom]));
    expect(getPaymentWorkflows().length).toBe(2);
    const p = link();
    markPaymentSent(p.id);
    setPaymentWorkflow(p.id, "wf-pay-2");
    expect(stageName(p.id)).toBe("D Sent");
  });

  it("manual stage move works", () => {
    const p = link();
    setPaymentStage(p.id, "pay-completed");
    expect(stageName(p.id)).toBe("Completed");
  });
});

describe("Payment link -> invoice", () => {
  const seedInvoice = (total: number) => {
    const inv = { id: "I1", invoiceNumber: "INV-1", clientId: "C1", clientName: "Asha", total, subtotal: total, amountPaid: 0, status: "sent", lineItems: [], createdAt: "x", dueDate: "2026-12-30" };
    mem.set("mantra_invoices_v1", JSON.stringify([inv]));
  };
  it("a payment made through the link is posted to the invoice and shares its reference", () => {
    seedInvoice(1000);
    const p = link(1000);
    recordPaymentReceived(p.id, 400);
    const invs = JSON.parse(mem.get("mantra_invoices_v1")!);
    expect(invs[0].amountPaid).toBe(400);
    const pays = JSON.parse(mem.get("mantra_payments_v1")!);
    expect(pays[0]).toMatchObject({ invoiceId: "I1", amount: 400, paymentEntityId: p.id, reference: p.id, method: "payment_link" });
    recordPaymentReceived(p.id, 600);
    expect(JSON.parse(mem.get("mantra_invoices_v1")!)[0].amountPaid).toBe(1000);
    expect(JSON.parse(mem.get("mantra_invoices_v1")!)[0].status).toBe("paid");
  });
});

describe("Option-level scope", () => {
  const health = [{ industryCategory: "Healthcare", industries: ["Cardiologist", "Ophthalmologist"], locations: ["United States", "India"] }];

  it("an option without rules inherits the field scope (visible)", () => {
    expect(isOptionVisibleToOrg({ id: 1, label: "A", value: "a" }, { category: "Healthcare", industry: "Dentist" })).toBe(true);
  });

  it("matches industry and country", () => {
    const opt = { id: 1, label: "Stent", value: "stent", scopingRules: [{ industryCategory: "Healthcare", industries: ["Cardiologist"], locations: ["India"] }] };
    expect(isOptionVisibleToOrg(opt, { category: "Healthcare", industry: "Cardiologist", locations: ["India"] })).toBe(true);
    expect(isOptionVisibleToOrg(opt, { category: "Healthcare", industry: "Cardiologist", locations: ["United States"] })).toBe(false);
    expect(isOptionVisibleToOrg(opt, { category: "Healthcare", industry: "Dentist", locations: ["India"] })).toBe(false);
    expect(isOptionVisibleToOrg(opt, { category: "Real Estate", industry: "Cardiologist", locations: ["India"] })).toBe(false);
  });

  it("one list serves many industries: each option shows only where scoped", () => {
    const opts = [
      { id: 1, label: "Angioplasty", value: "a", scopingRules: [{ industryCategory: "Healthcare", industries: ["Cardiologist"] }] },
      { id: 2, label: "Cataract", value: "c", scopingRules: [{ industryCategory: "Healthcare", industries: ["Ophthalmologist"] }] },
      { id: 3, label: "Consultation", value: "x" },
    ];
    expect(filterOptionsForOrg(opts, { category: "Healthcare", industry: "Cardiologist" }).map((o) => o.label)).toEqual(["Angioplasty", "Consultation"]);
    expect(filterOptionsForOrg(opts, { category: "Healthcare", industry: "Ophthalmologist" }).map((o) => o.label)).toEqual(["Cataract", "Consultation"]);
  });

  it("an option may only pick what the field's admin scope allows", () => {
    const a = getScopeAllowance(health as any);
    expect(a.categories).toEqual(["Healthcare"]);
    expect(a.industriesFor("Healthcare").sort()).toEqual(["Cardiologist", "Ophthalmologist"]);
    expect(a.locationsFor("Healthcare").sort()).toEqual(["India", "United States"]);
  });

  it("a global field allows everything", () => {
    const a = getScopeAllowance([]);
    expect(a.categories).toBeNull();
    expect(a.locationsFor("Healthcare").length).toBeGreaterThan(50);
  });

  it("summary shows ISO codes for countries", () => {
    expect(summarizeOptionScope([{ industryCategory: "Healthcare", industries: ["Cardiologist"], locations: ["United States", "India"] }])).toBe("Healthcare · Cardiologist · US, IN");
    expect(summarizeOptionScope([])).toBe("Inherits field scope");
  });
});
