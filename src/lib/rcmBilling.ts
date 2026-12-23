import type { Appointment } from "./appointmentService";
import { coversOf, statusOf, type ClientInsurance, type InsuranceCovers } from "./clientInsuranceStore";
import {
  attachBilling, getEncounters, lineCharge, phaseOf,
  type Encounter, type EncounterBillTo, type EncounterDiagnosis, type EncounterLine,
} from "./encountersStore";
import { billToOf, codeSystemOf, unitsOf, type Service } from "./servicesStore";

/**
 * RCM billing logic. The pure functions at the top have unit tests (see __tests__/rcmBilling.test.ts).
 * The stores do the reading and writing; this file decides who pays, groups lines into claims and an invoice,
 * and posts insurance payments.
 */

const cents = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
const PATIENT: EncounterBillTo = { kind: "patient" };

// ─── resolveBillTo ───────────────────────────────────────────────────────────

const validOn = (p: ClientInsurance, date: string) =>
  (!p.effectiveDate || p.effectiveDate <= date) && (!p.validTill || p.validTill >= date);

const apptPolicyId = (a: Partial<Appointment> | undefined, covers: InsuranceCovers) =>
  covers === "vision" ? a?.visionInsuranceId : covers === "dental" ? a?.dentalInsuranceId : a?.medicalInsuranceId;

/**
 * Who pays for a service. Patient items go to the patient. Otherwise: the payer chosen on the appointment for that
 * coverage, then the patient's active primary payer for that coverage that is valid on the service date, then the patient.
 */
export function resolveBillTo(
  service: Pick<Service, "billTo">,
  appointment: Partial<Appointment> | undefined,
  insurances: ClientInsurance[],
  serviceDate: string,
): EncounterBillTo {
  const target = billToOf(service);
  if (target === "patient") return PATIENT;
  const active = insurances.filter((p) => statusOf(p) === "active" && coversOf(p) === target);
  const chosenId = apptPolicyId(appointment, target);
  const chosen = chosenId ? active.find((p) => p.id === chosenId) : undefined;
  if (chosen) return { kind: "insurance", insuranceId: chosen.id };
  const primary = active.find((p) => p.priority === "primary" && validOn(p, serviceDate));
  return primary ? { kind: "insurance", insuranceId: primary.id } : PATIENT;
}

// ─── linesFromService ────────────────────────────────────────────────────────

export type LineDraft = Omit<EncounterLine, "id">;

/** One line from a service. If the default modifiers hold both RT and LT, one line per eye. */
export function linesFromService(service: Service, billTo: EncounterBillTo = PATIENT): LineDraft[] {
  const mods = service.defaultModifiers ?? [];
  const base = {
    serviceId: String(service.id),
    codeSystem: codeSystemOf(service),
    code: service.cptCode || undefined,
    units: unitsOf(service),
    unitPrice: Number(service.price) || 0,
    diagnosisIds: [] as string[],
    billTo,
  };
  if (mods.includes("RT") && mods.includes("LT")) {
    const rest = mods.filter((m) => m !== "RT" && m !== "LT");
    return (["RT", "LT"] as const).map((eye) => ({
      ...base,
      description: `${service.name} (${eye})`,
      modifiers: [eye, ...rest],
    }));
  }
  return [{ ...base, description: service.name, modifiers: [...mods] }];
}

// ─── buildBilling ────────────────────────────────────────────────────────────

export type FormType = "Professional" | "Institutional" | "Dental";

export interface ClaimLineDraft {
  encounterId: string;
  encounterLineId: string;
  serviceDate: string;
  code: string;
  description: string;
  modifiers: string[];
  units: number;
  charge: number;
  /** Letters A-L into the claim's own diagnosis list. */
  pointers: string[];
  renderingProvider: string;
}

export interface ClaimDraft {
  key: string;
  insuranceId: string;
  formType: FormType;
  encounterIds: string[];
  diagnoses: Array<{ pointer: string; code: string; description: string }>;
  lines: ClaimLineDraft[];
  renderingProvider: string;
  serviceDate: string;
  total: number;
}

export interface InvoiceLineDraft {
  encounterId: string;
  encounterLineId: string;
  description: string;
  code?: string;
  serviceId?: string;
  quantity: number;
  unitPrice: number;
  charge: number;
}

export interface BillingPlan {
  claims: ClaimDraft[];
  invoiceLines: InvoiceLineDraft[];
  totals: { claims: number; patient: number; all: number };
  problems: string[];
}

const letter = (i: number) => String.fromCharCode(65 + i);
export const MAX_CLAIM_DIAGNOSES = 12;
export const MAX_LINE_POINTERS = 4;

export const formTypeOf = (l: Pick<EncounterLine, "code" | "codeSystem">): FormType =>
  l.codeSystem === "CDT" || /^D\d{4}$/i.test(l.code || "") ? "Dental" : "Professional";

/**
 * Lines that are not billed yet, from encounters that are Ready to bill, become claims and a patient invoice.
 * Insurance lines group by payer + form type (CDT codes are Dental, everything else Professional); each group is one claim.
 * A claim's diagnosis list holds only what its lines use, once each, in order of first use, lettered from A.
 * `isReady` decides which encounters count (default: stage is Ready to bill).
 */
export function buildBilling(
  encounters: Encounter[],
  insurances: ClientInsurance[],
  isReady: (e: Encounter) => boolean = (e) => phaseOf(e) === "ready_to_bill",
): BillingPlan {
  const problems: string[] = [];
  const groups = new Map<string, ClaimDraft>();
  const invoiceLines: InvoiceLineDraft[] = [];
  let all = 0;

  for (const e of encounters) {
    if (!isReady(e)) {
      problems.push(`${e.id} is not Ready to bill`);
      continue;
    }
    const serviceDate = (e.startedAt || "").slice(0, 10);
    for (const l of e.lines) {
      if (l.claimId || l.invoiceId) continue;
      const charge = lineCharge(l);
      all = cents(all + charge);

      if (l.billTo.kind === "patient") {
        invoiceLines.push({
          encounterId: e.id, encounterLineId: l.id, description: l.description, code: l.code, serviceId: l.serviceId,
          quantity: l.units, unitPrice: l.unitPrice, charge,
        });
        continue;
      }
      const insuranceId = l.billTo.insuranceId;
      if (!insurances.some((p) => p.id === insuranceId)) {
        problems.push(`${e.id}: ${l.description} has a payer that no longer exists`);
        continue;
      }
      if (!l.code) problems.push(`${e.id}: ${l.description} has no code`);
      const formType = formTypeOf(l);
      const key = `${insuranceId}|${formType}`;
      let g = groups.get(key);
      if (!g) {
        g = { key, insuranceId, formType, encounterIds: [], diagnoses: [], lines: [], renderingProvider: e.providerName, serviceDate, total: 0 };
        groups.set(key, g);
      }
      if (!g.encounterIds.includes(e.id)) g.encounterIds.push(e.id);

      // Diagnoses: by code (+ eye), in order of first use on this claim
      const pointers: string[] = [];
      for (const dId of l.diagnosisIds) {
        const d: EncounterDiagnosis | undefined = e.diagnoses.find((x) => x.id === dId);
        if (!d) continue;
        const label = d.eye ? `${d.icd10} ${d.eye}` : d.icd10;
        let idx = g.diagnoses.findIndex((x) => (x as any)._k === label);
        if (idx < 0) {
          if (g.diagnoses.length >= MAX_CLAIM_DIAGNOSES) {
            problems.push(`A claim can hold ${MAX_CLAIM_DIAGNOSES} diagnoses; ${label} was left out`);
            continue;
          }
          g.diagnoses.push({ pointer: letter(g.diagnoses.length), code: d.icd10, description: d.description, _k: label } as any);
          idx = g.diagnoses.length - 1;
        }
        const p = letter(idx);
        if (!pointers.includes(p)) pointers.push(p);
      }
      if (pointers.length === 0) problems.push(`${e.id}: ${l.description} has no linked diagnosis`);

      g.lines.push({
        encounterId: e.id, encounterLineId: l.id, serviceDate, code: l.code || "", description: l.description,
        modifiers: [...l.modifiers], units: l.units, charge, pointers: pointers.slice(0, MAX_LINE_POINTERS), renderingProvider: e.providerName,
      });
      g.total = cents(g.total + charge);
    }
  }

  const claims = [...groups.values()].map((g) => ({ ...g, diagnoses: g.diagnoses.map(({ pointer, code, description }) => ({ pointer, code, description })) }));
  for (const c of claims) {
    c.renderingProvider = c.lines[0]?.renderingProvider ?? c.renderingProvider;
    c.serviceDate = c.lines[0]?.serviceDate ?? c.serviceDate;
  }
  const claimsTotal = cents(claims.reduce((s, c) => s + c.total, 0));
  const patient = cents(invoiceLines.reduce((s, l) => s + l.charge, 0));
  if (cents(claimsTotal + patient) !== cents(all) && !problems.some((p) => p.includes("no longer exists"))) {
    problems.push("Totals do not add up");
  }
  return { claims, invoiceLines, totals: { claims: claimsTotal, patient, all: cents(all) }, problems };
}

// ─── payment lines ───────────────────────────────────────────────────────────

export interface PaymentLine { claimLineId: string; billed: number; allowed: number; writeOff: number; patientShare: number; paid: number }

/** `allowed + writeOff = billed` and `paid + patientShare = allowed`, per line. Returns a message per wrong line. */
export function validatePaymentLines(lines: PaymentLine[], names: Record<string, string> = {}): string[] {
  const out: string[] = [];
  for (const l of lines) {
    const name = names[l.claimLineId] || l.claimLineId;
    if (Math.abs(cents(l.allowed + l.writeOff) - cents(l.billed)) > 0.001)
      out.push(`${name}: allowed + write-off must equal billed (${cents(l.allowed + l.writeOff)} vs ${cents(l.billed)})`);
    if (Math.abs(cents(l.paid + l.patientShare) - cents(l.allowed)) > 0.001)
      out.push(`${name}: paid + patient share must equal allowed (${cents(l.paid + l.patientShare)} vs ${cents(l.allowed)})`);
    if ([l.allowed, l.writeOff, l.patientShare, l.paid].some((v) => v < 0)) out.push(`${name}: amounts cannot be negative`);
  }
  return out;
}

export const paymentTotals = (lines: PaymentLine[]) => ({
  billed: cents(lines.reduce((s, l) => s + l.billed, 0)),
  allowed: cents(lines.reduce((s, l) => s + l.allowed, 0)),
  writeOff: cents(lines.reduce((s, l) => s + l.writeOff, 0)),
  patientShare: cents(lines.reduce((s, l) => s + l.patientShare, 0)),
  paid: cents(lines.reduce((s, l) => s + l.paid, 0)),
});

// ─── invoice maths (pure) ────────────────────────────────────────────────────

import type { ClientInvoice, InvoiceLineItem } from "../app/types/invoiceTypes";

/** Subtotal, tax and total from the lines. A line without a tax percent has no tax. */
export function totalsOf(lines: InvoiceLineItem[], discountAmount = 0) {
  const subtotal = cents(lines.reduce((s, l) => s + l.unitPrice * l.quantity - (l.discountAmount || 0), 0));
  const taxAmount = cents(lines.reduce((s, l) => s + (Math.max(0, l.unitPrice * l.quantity - (l.discountAmount || 0)) * (l.taxPercent || 0)) / 100, 0));
  return { subtotal, taxAmount, total: cents(Math.max(0, subtotal - discountAmount) + taxAmount) };
}

/** The next invoice id: the highest existing number plus one (not `1050 + count`, which can collide). */
export function nextInvoiceId(existing: Array<{ id: string }>): string {
  const max = existing.reduce((m, i) => {
    const n = /^INV-CL-(\d+)$/.exec(i.id);
    return n ? Math.max(m, Number(n[1])) : m;
  }, 1049);
  return `INV-CL-${max + 1}`;
}

/** The stage an invoice should sit in for what is paid: Paid, Partial payment, or unchanged. */
export function invoiceStageCategory(inv: Pick<ClientInvoice, "total" | "amountPaid">): "paid" | "payment_recorded" | undefined {
  const paid = inv.amountPaid || 0;
  if (inv.total > 0 && paid >= inv.total - 0.005) return "paid";
  if (paid > 0) return "payment_recorded";
  return undefined;
}

export const copayLineId = (claimId: string) => `li-copay-${claimId}`;

/** Add, update or remove the "Copay, <payer>" line of a claim. A share of 0 adds no line (and removes an old one). */
export function withCopayLine(lines: InvoiceLineItem[], claimId: string, payerName: string, share: number): InvoiceLineItem[] {
  const id = copayLineId(claimId);
  const rest = lines.filter((l) => l.id !== id);
  if (cents(share) <= 0) return rest;
  const line: InvoiceLineItem = { id, source: "manual", description: `Copay, ${payerName}`, quantity: 1, unitPrice: cents(share), taxPercent: 0, claimId };
  const at = lines.findIndex((l) => l.id === id);
  if (at >= 0) { const next = [...lines]; next[at] = line; return next; }
  return [...lines, line];
}
