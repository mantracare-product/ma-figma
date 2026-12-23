import { MemoryRouter } from "react-router";
import { describe, it, expect, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k), clear: () => mem.clear(),
};
(globalThis as any).sessionStorage = (globalThis as any).localStorage;
(globalThis as any).window = (globalThis as any).window || {};
Object.assign((globalThis as any).window, { dispatchEvent: () => true, addEventListener: () => {}, removeEventListener: () => {} });
if (typeof (globalThis as any).Event === "undefined") (globalThis as any).Event = class { constructor(public type: string) {} };

import { claimAmounts, coversApproved } from "../claimAmounts";
import { applyInvoice, applyAppointment, claimTitle, claimSubtitle } from "../claimLinking";
import { footerActionFor } from "../../app/components/claims/ClaimFooter";
import { CardBody, MoneyStrip, visibleCards, CARD_TITLES, type CardsCtx } from "../../app/components/claims/ClaimOverviewCards";
import ClaimPaymentsTab from "../../app/components/claims/ClaimPaymentsTab";
import { INDIA_PAYERS, POPULAR_PAYERS, type Claim } from "../claimsStore";
import type { ClientInvoice, Payment } from "../../app/types/invoiceTypes";

const claim = (over: Partial<Claim> = {}): Claim => ({
  id: "c1", claimNumber: "CLM-2026-0041", patientId: "CL-13", patientName: "Priya Sharma", patientDob: "1990-01-01", patientGender: "Female",
  patientAddress: "", patientPhone: "9820172818", insuredId: "POL-1", payer: INDIA_PAYERS[0],
  renderingProviderName: "", renderingProviderNpi: "", billingProviderName: "", billingProviderNpi: "", placeOfService: "",
  serviceDate: "2026-12-01", diagnosisCodes: [], lines: [{ id: "l1", serviceDate: "2026-12-01", cptCode: "", description: "Cataract", diagnosisPointer: "A", units: 1, chargeAmount: 40000 }],
  totalCharge: 40000, amountPaid: 0, status: "Draft", region: "IN", claimType: "Cashless", workflowId: "wf-claims-cashless-self",
  currentStageId: "draft", createdAt: "2026-12-01", updatedAt: "2026-12-01", ...over,
});
const pay = (o: Partial<Payment> = {}): Payment => ({
  id: "p1", invoiceId: "UNLINKED", clientId: "CL-13", claimId: "c1", amount: 20000, method: "bank_transfer", paymentType: "insurance",
  paymentDate: "2026-12-10", createdAt: "x", ...o,
});
const ctx = (c: Claim, over: Partial<CardsCtx> = {}): CardsCtx => ({
  claim: c, payments: [], readOnly: false, patch: () => {}, canCheckEligibility: true, onCheckEligibility: () => {},
  moveToCategory: () => true, stageCategory: "draft", stageIsLost: false, ...over,
});
const allCards = (c: Claim, o: Partial<CardsCtx> = {}) =>
  visibleCards(c, o.stageIsLost === true).map((id) => renderToStaticMarkup(<div><h3>{CARD_TITLES[id]}</h3><CardBody id={id} ctx={ctx(c, o)} /></div>)).join("\n");

beforeEach(() => mem.clear());

describe("claim amounts", () => {
  it("claimed 40,000 and approved 25,000 means patient pays 15,000", () => {
    const a = claimAmounts(claim({ initialApprovedAmount: 25000 }), []);
    expect(a).toMatchObject({ claimed: 40000, approved: 25000, patientPays: 15000 });
  });
  it("final approval overrides the initial one, and the final bill sets what the patient owes", () => {
    const a = claimAmounts(claim({ initialApprovedAmount: 25000, finalApprovedAmount: 30000, finalBillAmount: 45000 }), []);
    expect(a).toMatchObject({ approved: 30000, patientPays: 15000 });
  });
  it("patient pays nothing until something is approved", () => {
    expect(claimAmounts(claim(), []).patientPays).toBe(0);
  });
  it("received, TDS and deductions come from payments; TDS counts as paid", () => {
    const c = claim({ finalApprovedAmount: 25000 });
    const a = claimAmounts(c, [pay({ amount: 20000, tdsAmount: 2000 }), pay({ id: "p2", amount: 2000, deductionAmount: 1000 })]);
    expect(a).toMatchObject({ received: 22000, tds: 2000, deductions: 1000, balance: 0 });
    expect(coversApproved(a)).toBe(false);
    expect(coversApproved(claimAmounts(c, [pay({ amount: 23000, tdsAmount: 2000 })]))).toBe(true);
  });
});

describe("linking", () => {
  const inv = { id: "INV-9", invoiceNumber: "INV-1042", clientId: "CL-13", clientName: "Priya Sharma", clientPhone: "1", total: 40000, appointmentId: "a7", appointmentTitle: "Cataract surgery",
    lineItems: [{ id: "x", source: "manual", description: "Cataract", quantity: 1, unitPrice: 40000 }] } as unknown as ClientInvoice;
  it("an invoice fills blanks only", () => {
    const blank = claim({ patientId: "", patientName: "", lines: [], totalCharge: 0, appointmentId: undefined });
    const a = applyInvoice(blank, inv);
    expect(a).toMatchObject({ invoiceId: "INV-9", invoiceNumber: "INV-1042", patientId: "CL-13", patientName: "Priya Sharma", appointmentId: "a7", totalCharge: 40000 });
    expect(a.lines).toHaveLength(1);
    const typed = applyInvoice(claim({ totalCharge: 5, patientName: "Typed" }), inv);
    expect(typed).toMatchObject({ totalCharge: 5, patientName: "Typed" });
  });
  it("an appointment fills blanks and keeps typed values", () => {
    const a = applyAppointment(claim({ patientName: "", appointmentTitle: undefined }), { id: 3, clientName: "Priya Sharma", clientPhone: "1", clientEmail: "p@x.in", clientId: "CL-13", date: "2026-12-02", title: "Follow up" });
    expect(a).toMatchObject({ appointmentId: "3", appointmentTitle: "Follow up", patientName: "Priya Sharma", serviceDate: "2026-12-01" });
  });
  it("title and subtitle read as the spec says", () => {
    expect(claimTitle(claim())).toBe("Priya Sharma · Cataract");
    expect(claimSubtitle(claim())).toBe("#CLM-2026-0041 · Star Health · Cashless");
  });
});

describe("footer action", () => {
  const o = (x: Partial<Parameters<typeof footerActionFor>[2]> = {}) => ({ signedMissing: false, allowed: true, enabled: () => true, low: () => false, ...x });
  it("offers the right step per stage", () => {
    for (const id of ["draft", "docs_pending", "preauth"]) expect(footerActionFor(claim(), id, o())?.label).toBe("Send preauth via Mantra");
    for (const id of ["initial_approval", "ready", "submitted"]) expect(footerActionFor(claim(), id, o())?.label).toBe("Submit claim via Mantra");
    for (const id of ["query", "final_query", "final_approval", "dispatch", "paid"]) expect(footerActionFor(claim(), id, o())).toBeNull();
  });
  it("US says prior auth", () => {
    expect(footerActionFor(claim({ region: "US" }), "ins-1", o())?.label).toBe("Send prior auth via Mantra");
  });
  it("is disabled with a reason when the signed form is missing, credits are low, off, or role not allowed", () => {
    expect(footerActionFor(claim(), "draft", o({ signedMissing: true }))?.disabledReason).toMatch(/signed preauth/);
    expect(footerActionFor(claim(), "draft", o({ low: () => true }))?.disabledReason).toBe("Not enough credits");
    expect(footerActionFor(claim(), "draft", o({ enabled: () => false }))?.disabledReason).toBe("Turned off");
    expect(footerActionFor(claim(), "draft", o({ allowed: false }))?.disabledReason).toMatch(/role/);
    expect(footerActionFor(claim(), "ready", o({ signedMissing: true }))?.disabledReason).toBeUndefined();
  });
});

describe("cards", () => {
  it("India claim: shows India cards and no NPI, CPT or CMS-1500", () => {
    const html = allCards(claim());
    for (const t of ["Patient", "Insurance", "Visit", "Diagnosis and charges", "Preauth details", "Approvals", "Queries", "Courier"]) expect(html).toContain(t);
    expect(html).toContain("TPA");
    expect(html).toContain("Check eligibility · 5");
    expect(html).not.toMatch(/NPI|CPT|CMS-1500/);
  });
  it("US claim: no TPA, UTR, Part C, preauth details or courier", () => {
    const html = allCards(claim({ region: "US", payer: POPULAR_PAYERS[0], claimType: undefined }));
    expect(html).toContain("Provider NPI");
    expect(html).not.toMatch(/TPA|UTR|Part C|Courier|Complaint and findings|Chronic|Room per day/);
    expect(html).toContain("Procedure code (CPT)");
  });
  it("closure shows only on a lost stage", () => {
    expect(visibleCards(claim(), false)).not.toContain("closure");
    expect(visibleCards(claim(), true)).toContain("closure");
  });
  it("no card has a grey description line under its title", () => {
    expect(allCards(claim())).not.toMatch(/text-slate-400[^>]*>[A-Z][a-z]+ [a-z]+ [a-z]+ [a-z]+/);
  });
  it("Mantra-managed: every input is disabled and there is no Add or eligibility button", () => {
    const html = allCards(claim(), { readOnly: true });
    expect(html).not.toContain("Check eligibility");
    expect(html).not.toContain("Add query");
    expect(html).not.toContain("Add policy");
    const inputs = html.match(/<input[^>]*>/g) || [];
    expect(inputs.length).toBeGreaterThan(10);
    for (const i of inputs) expect(i).toContain("disabled");
  });
  it("preauth estimate shows an auto total", () => {
    const html = renderToStaticMarkup(<CardBody id="preauth" ctx={ctx(claim({ preauthDetails: { expectedDays: 2, estimate: { roomPerDay: 3000, ot: 10000, package: 5000 } } }))} />);
    expect(html).toContain("₹21,000");
  });
  it("accident and maternity blocks show only when ticked", () => {
    const off = renderToStaticMarkup(<CardBody id="preauth" ctx={ctx(claim())} />);
    expect(off).not.toContain("FIR no.");
    expect(off).not.toContain("Expected delivery");
    const on = renderToStaticMarkup(<CardBody id="preauth" ctx={ctx(claim({ preauthDetails: { accident: {}, maternity: {} } }))} />);
    expect(on).toContain("FIR no.");
    expect(on).toContain("Expected delivery");
  });
  it("money strip shows the four numbers and the collect line after approval", () => {
    const html = renderToStaticMarkup(<MoneyStrip claim={claim({ initialApprovedAmount: 25000 })} payments={[]} />);
    for (const t of ["Claimed", "Approved", "Received", "Patient pays", "₹40,000", "₹25,000", "Collect from patient ₹15,000"]) expect(html).toContain(t);
    expect(renderToStaticMarkup(<MoneyStrip claim={claim()} payments={[]} />)).not.toContain("Collect from patient");
  });
});

describe("payments tab", () => {
  const render = (c: Claim, payments: Payment[], over: Record<string, unknown> = {}) =>
    renderToStaticMarkup(<MemoryRouter><ClaimPaymentsTab claim={c} payments={payments} readOnly={false} canFetch onChanged={() => {}} onMoveToPaid={() => {}} alreadyPaid={false} {...over} /></MemoryRouter>);
  // The tab is the invoice's Payments tab (same counters, table and Add Payment), plus the claim's own advice fetch
  it("shows the counters, rows and buttons", () => {
    const html = render(claim({ finalApprovedAmount: 25000 }), [pay({ utr: "UTR1", tdsAmount: 500 })]);
    for (const t of ["TOTAL AMOUNT", "AMOUNT PAID", "BALANCE DUE", "CLIENT CREDIT", "Add Payment", "Fetch payment advice · 5", "UTR1"]) expect(html).toContain(t);
  });
  it("no buttons for a Mantra-managed claim", () => {
    const html = render(claim(), [], { readOnly: true });
    expect(html).not.toContain("Add Payment");
    expect(html).not.toContain("Fetch payment advice");
  });
});
