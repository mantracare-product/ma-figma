import { appointmentService } from "./appointmentService";
import { addClaimPayment } from "./claimPayments";
import { getClaimWorkflows } from "./claimWorkflows";
import { statusForStage } from "./claimStatus";
import {
  CLAIMS_STORAGE_KEY, POPULAR_PAYERS, INDIA_PAYERS, generateClaimNumber, getStoredClaims, saveClaim,
  type Claim, type ClaimPayer,
} from "./claimsStore";
import { getClientInsurance, type ClientInsurance } from "./clientInsuranceStore";
import { getStoredClients } from "./clientsStore";
import { attachBilling, encountersStorageKey, getEncounters, type Encounter } from "./encountersStore";
import {
  buildBilling, copayLineId, invoiceStageCategory, nextInvoiceId, paymentTotals, totalsOf, validatePaymentLines,
  withCopayLine, type BillingPlan, type PaymentLine,
} from "./rcmBilling";
import { regionOf } from "./regionMoney";
import { getOrgPayers } from "./orgPayersStore";
import { isFreshWorkspace } from "./onboardingWorkspace";
import { invoiceService } from "./invoiceService";
import { checkPaymentStageGate } from "./paymentGate";
import { DEFAULT_ENTITY_PROCESSES, getStoredProcesses } from "./useProcessStore";
import type { ClientInvoice, InvoiceLineItem } from "../app/types/invoiceTypes";

const cents = (n: number) => Math.round((Number(n) || 0) * 100) / 100;
const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

export type ActionResult<T> = { ok: true; value: T } | { ok: false; error: string };

// ─── helpers ─────────────────────────────────────────────────────────────────

const payerFor = (p: ClientInsurance): ClaimPayer =>
  [...POPULAR_PAYERS, ...INDIA_PAYERS].find((x) => x.id === p.insurerId) ?? {
    id: p.insurerId, name: p.insurerName, payerId: p.payerId ?? "", type: "Commercial",
  };

/** The clinic's US claim workflow (the default insurance process). */
function usWorkflow() {
  const all = getClaimWorkflows();
  return all.find((p) => p.id === DEFAULT_ENTITY_PROCESSES.insurance.id) ?? all.find((p) => p.mode === "self" && p.source !== "system") ?? all[0];
}

const stageOfCategory = (wf: ReturnType<typeof usWorkflow>, cat: string) => wf.stages.find((s) => s.systemCategory === cat);

const invoiceProcess = () => getStoredProcesses().find((p) => p.entityType === "invoice") ?? DEFAULT_ENTITY_PROCESSES.invoice;

/** The patient invoice a claim reports its share to: the appointment's invoice, or the one holding its encounters' lines. */
export function findInvoiceForClaim(claim: Pick<Claim, "invoiceId" | "appointmentId" | "encounterIds">, invoices: ClientInvoice[] = invoiceService.getInvoices()): ClientInvoice | undefined {
  const live = invoices.filter((i) => i.status !== "void");
  if (claim.invoiceId) {
    const byId = live.find((i) => i.id === claim.invoiceId);
    if (byId) return byId;
  }
  if (claim.appointmentId) {
    const byAppt = live.find((i) => i.appointmentId && String(i.appointmentId) === String(claim.appointmentId));
    if (byAppt) return byAppt;
  }
  const ids = new Set(claim.encounterIds ?? []);
  return ids.size ? live.find((i) => i.lineItems.some((l) => l.encounterId && ids.has(l.encounterId))) : undefined;
}

/** Put the invoice in Paid / Partial payment for what is paid. Other stages (Draft, Sent, Overdue) stay when nothing is paid. */
export function applyInvoiceStage(inv: ClientInvoice): ClientInvoice {
  const cat = invoiceStageCategory(inv);
  if (!cat) return inv;
  const stage = invoiceProcess().stages.find((s) => s.systemCategory === cat);
  if (!stage) return inv;
  if (inv.currentStageId && stage.id !== inv.currentStageId) {
    const gate = checkPaymentStageGate({
      recordType: "invoice",
      recordId: inv.id,
      processId: inv.processId,
      fromStageId: inv.currentStageId,
      toStageId: stage.id,
      targetStageCategory: stage.stageCategory,
      targetStageName: stage.name,
    });
    if (!gate.allowed && (inv.amountPaid || 0) + 0.009 < (gate.requiredAmount || inv.total)) {
      return { ...inv, status: cat === "paid" ? "paid" : "partial" };
    }
  }
  const paid = cat === "paid";
  return {
    ...inv,
    currentStageId: stage.id,
    statusLabel: stage.name,
    status: paid ? "paid" : "partial",
    paidAt: paid ? inv.paidAt ?? new Date().toISOString() : undefined,
  };
}

function withTotals(inv: ClientInvoice, lineItems: InvoiceLineItem[]): ClientInvoice {
  const t = totalsOf(lineItems, inv.discountAmount || 0);
  return { ...inv, lineItems, subtotal: t.subtotal, taxAmount: t.taxAmount, total: t.total, patientExpected: t.total };
}

// ─── atomic write ────────────────────────────────────────────────────────────

const org = () => localStorage.getItem("signup_org_id") || "signup";
const snapshotKeys = () => [
  isFreshWorkspace() ? `claims_${org()}` : CLAIMS_STORAGE_KEY,
  isFreshWorkspace() ? `invoices_${org()}` : "mantra_invoices_v1",
  encountersStorageKey(),
];

/** Run `fn`. If it throws, put every store it may have touched back as it was. */
function atomic<T>(fn: () => T): T {
  const keys = snapshotKeys();
  const before = keys.map((k) => localStorage.getItem(k));
  try {
    return fn();
  } catch (e) {
    keys.forEach((k, i) => (before[i] === null ? localStorage.removeItem(k) : localStorage.setItem(k, before[i]!)));
    throw e;
  }
}

// ─── createBilling ───────────────────────────────────────────────────────────

export interface CreateBillingResult {
  claimIds: string[];
  invoiceId?: string;
  plan: BillingPlan;
  /** True when nothing new was billed (everything already had a claim or invoice). */
  nothingToBill: boolean;
}

/**
 * Create the claims and the patient invoice for the given encounters, and mark each line with its claim or invoice.
 * If any part fails, nothing is saved. Lines already billed are skipped, so running it twice creates no duplicates.
 */
export function createBilling(input: { encounterIds: string[]; handledBy?: string }): ActionResult<CreateBillingResult> {
  const all = getEncounters();
  const encs = input.encounterIds.map((id) => all.find((e) => e.id === id)).filter(Boolean) as Encounter[];
  if (encs.length === 0) return { ok: false, error: "Pick at least one encounter" };
  const clientId = encs[0].clientId;
  if (encs.some((e) => String(e.clientId) !== String(clientId))) return { ok: false, error: "Encounters belong to different patients" };

  const insurances = getClientInsurance().filter((p) => String(p.clientId) === String(clientId));
  const plan = buildBilling(encs, insurances);
  const blocking = plan.problems.filter((p) => !p.includes("left out"));
  if (blocking.length) return { ok: false, error: blocking.join("; ") };
  if (plan.claims.length === 0 && plan.invoiceLines.length === 0) {
    return { ok: true, value: { claimIds: [], plan, nothingToBill: true } };
  }

  const client: any = getStoredClients().find((c) => String(c.id) === String(clientId)) ?? {};
  const appointmentId = encs.find((e) => e.appointmentId)?.appointmentId;
  const appt = appointmentId ? appointmentService.getAppointmentById(appointmentId) : undefined;
  const wf = usWorkflow();
  const now = new Date().toISOString();
  const by = input.handledBy || "Admin User";

  try {
    const value = atomic<CreateBillingResult>(() => {
      // ── the invoice first, so claims can point at it ──
      let invoiceId: string | undefined;
      if (plan.invoiceLines.length > 0) {
        const invoices = invoiceService.getInvoices();
        const existing = appointmentId
          ? invoices.find((i) => i.appointmentId && String(i.appointmentId) === String(appointmentId) && i.status !== "void")
          : invoices.find((i) => i.status !== "void" && i.lineItems.some((l) => l.encounterId && encs.some((e) => e.id === l.encounterId)));
        const newLines: InvoiceLineItem[] = plan.invoiceLines.map((l) => ({
          id: uid("li"), source: l.serviceId ? "service" : "manual", serviceId: l.serviceId, code: l.code, description: l.description,
          quantity: l.quantity, unitPrice: l.unitPrice, taxPercent: 0, encounterId: l.encounterId, encounterLineId: l.encounterLineId,
        }));
        if (existing) {
          const have = new Set(existing.lineItems.map((l) => l.encounterLineId).filter(Boolean));
          const fresh = newLines.filter((l) => !have.has(l.encounterLineId));
          const merged = applyInvoiceStage(withTotals(existing, [...existing.lineItems, ...fresh]));
          invoiceService.saveInvoices(invoices.map((i) => (i.id === existing.id ? merged : i)));
          invoiceId = existing.id;
        } else {
          const draft = invoiceService.findStageById("draft") ?? invoiceProcess().stages[0];
          const base: ClientInvoice = {
            id: nextInvoiceId(invoices), clientId: String(clientId), clientName: client.name || encs[0].clientName || "Patient",
            clientEmail: client.email, clientPhone: client.phone,
            appointmentId: appointmentId ? String(appointmentId) : undefined, appointmentTitle: appt?.title,
            processId: invoiceProcess().id, currentStageId: draft?.id, statusLabel: draft?.name, status: "draft",
            currency: "$", lineItems: [], subtotal: 0, discountAmount: 0, taxAmount: 0, total: 0, amountPaid: 0,
            createdAt: now, createdBy: by, dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
            // Holds only what the patient owes: no insurance share, and not a "deposit".
            billingType: "cash", insuranceExpected: 0,
          };
          const created = withTotals(base, newLines);
          invoiceService.saveInvoices([created, ...invoices]);
          invoiceId = created.id;
        }
      }

      // ── claims ──
      const claimIds: string[] = [];
      for (const g of plan.claims) {
        const pol = insurances.find((p) => p.id === g.insuranceId)!;
        const verified = pol.eligibility?.status === "verified";
        const stage = stageOfCategory(wf, verified ? "verified_coverage" : "draft") ?? wf.stages[0];
        const id = uid("clm");
        const first = encs.find((e) => e.id === g.lines[0].encounterId) ?? encs[0];
        const claim: Claim = {
          id, claimNumber: generateClaimNumber(),
          patientId: String(clientId), clientId: String(clientId), patientName: client.name || encs[0].clientName || "Patient",
          patientDob: client.dob || client.dateOfBirth || client.date_of_birth || "", patientGender: client.gender === "Male" || client.gender === "Female" ? client.gender : "Other",
          patientAddress: client.location || client.address || "", patientPhone: client.phone || "", patientEmail: client.email,
          insuredId: pol.memberId || pol.policyNo, groupNumber: pol.groupNo, payer: payerFor(pol), insuranceId: pol.id,
          appointmentId: appointmentId ? String(appointmentId) : undefined, appointmentTitle: appt?.title,
          invoiceId, encounterIds: g.encounterIds, formType: g.formType,
          renderingProviderName: g.renderingProvider, renderingProviderNpi: "", billingProviderName: "", billingProviderNpi: "",
          placeOfService: first.placeOfService || "",
          serviceDate: g.serviceDate,
          diagnosisCodes: g.diagnoses.map((d) => ({ pointer: d.pointer as any, code: d.code, description: d.description })),
          lines: g.lines.map((l, i) => ({
            id: `${id}-l${i + 1}`, serviceDate: l.serviceDate, cptCode: l.code, description: l.description,
            modifier: l.modifiers.join(","), modifiers: l.modifiers, diagnosisPointer: l.pointers.join(", "), diagnosisPointers: l.pointers,
            units: l.units, chargeAmount: l.charge, encounterId: l.encounterId, encounterLineId: l.encounterLineId, renderingProvider: l.renderingProvider,
          })),
          totalCharge: g.total, amountPaid: 0,
          status: statusForStage(stage, "Draft"), currentStageId: stage.id, statusLabel: stage.name, workflowId: wf.id,
          region: regionOfPayer(pol.insurerId, pol.insurerName), eligibility: verified ? { verified: true, at: pol.eligibility?.checkedAt ?? now } : undefined,
          createdAt: now, updatedAt: now,
        };
        saveClaim(claim);
        claimIds.push(id);
        g.lines.forEach((l) => attachBilling(l.encounterId, l.encounterLineId, { claimId: id }));
      }
      if (invoiceId) plan.invoiceLines.forEach((l) => attachBilling(l.encounterId, l.encounterLineId, { invoiceId }));

      if (appointmentId && invoiceId && appt && !appt.invoiceId) appointmentService.updateAppointment(appointmentId, { invoiceId });
      return { claimIds, invoiceId, plan, nothingToBill: false };
    });
    return { ok: true, value };
  } catch (e: any) {
    return { ok: false, error: e?.message || "Could not create the claims. Nothing was saved" };
  }
}

// ─── postInsurancePayment ────────────────────────────────────────────────────

/**
 * Post (or edit) the insurer's payment on a claim, line by line.
 * Blocks and names the wrong line when the numbers do not add up. Then it updates the claim, moves it to Paid & Settled,
 * and reports the patient share on the appointment's invoice as one "Copay, <payer>" line (updated, never added twice).
 */
export function postInsurancePayment(
  claimId: string,
  lines: PaymentLine[],
  opts: { date?: string; method?: "bank_transfer" | "check"; reference?: string } = {},
): ActionResult<{ paymentId: string; invoiceId?: string; patientShare: number }> {
  const claim = getStoredClaims().find((c) => c.id === claimId);
  if (!claim) return { ok: false, error: "Claim not found" };
  const names = Object.fromEntries(claim.lines.map((l) => [l.id, `${l.cptCode || ""} ${l.description}`.trim()]));
  const known = new Set(claim.lines.map((l) => l.id));
  const unknown = lines.find((l) => !known.has(l.claimLineId));
  if (unknown) return { ok: false, error: `Line ${unknown.claimLineId} is not on this claim` };
  const problems = validatePaymentLines(lines, names);
  if (problems.length) return { ok: false, error: problems.join("\n") };

  try {
    const value = atomic(() => {
      const t = paymentTotals(lines);
      const paymentId = `pmt-ins-${claim.id}`; // one record per claim: editing replaces it
      addClaimPayment(claim, {
        id: paymentId, amount: t.paid, date: opts.date || new Date().toISOString().slice(0, 10),
        method: opts.method ?? "bank_transfer", utr: opts.reference, lines,
      } as any);

      const wf = getClaimWorkflows().find((p) => p.id === claim.workflowId) ?? usWorkflow();
      const paid = wf.stages.find((s) => s.systemCategory === "paid");
      const now = new Date().toISOString();
      const log = { id: uid("act"), at: now, text: `Insurance paid ${t.paid.toFixed(2)}. Write-off ${t.writeOff.toFixed(2)}. Patient owes ${t.patientShare.toFixed(2)}` };
      saveClaim({
        ...claim,
        amountPaid: t.paid, contractualAdjustment: t.writeOff, patientResponsibility: t.patientShare,
        currentStageId: paid?.id ?? claim.currentStageId, statusLabel: paid?.name ?? claim.statusLabel, status: "Paid",
        // settledAt tells ClaimsBridge this claim is already posted (it also skips claims with encounterIds)
        settledAt: claim.settledAt ?? now,
        claimActivity: [log, ...(claim.claimActivity || [])],
      });

      // ── patient share on the invoice ──
      const invoices = invoiceService.getInvoices();
      let inv = findInvoiceForClaim(claim, invoices);
      if (!inv && t.patientShare > 0) {
        const client: any = getStoredClients().find((c) => String(c.id) === String(claim.clientId || claim.patientId)) ?? {};
        const draft = invoiceService.findStageById("draft") ?? invoiceProcess().stages[0];
        inv = {
          id: nextInvoiceId(invoices), clientId: String(claim.clientId || claim.patientId), clientName: claim.patientName,
          clientEmail: client.email, clientPhone: client.phone,
          appointmentId: claim.appointmentId, appointmentTitle: claim.appointmentTitle,
          processId: invoiceProcess().id, currentStageId: draft?.id, statusLabel: draft?.name, status: "draft", currency: "$",
          lineItems: [], subtotal: 0, discountAmount: 0, taxAmount: 0, total: 0, amountPaid: 0, createdAt: now, createdBy: "Admin User",
          dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), billingType: "cash", insuranceExpected: 0,
        };
        invoices.unshift(inv);
      }
      if (inv) {
        const next = applyInvoiceStage(withTotals(inv, withCopayLine(inv.lineItems, claim.id, claim.payer?.name || "insurance", t.patientShare)));
        // A paid invoice that gained a balance goes back to Partial payment (applyInvoiceStage covers it); one that is no longer paid loses paidAt
        const stored = invoices.some((i) => i.id === inv!.id) ? invoices.map((i) => (i.id === inv!.id ? next : i)) : [next, ...invoices];
        invoiceService.saveInvoices(stored);
        if (claim.invoiceId !== inv.id) saveClaim({ ...getStoredClaims().find((c) => c.id === claim.id)!, invoiceId: inv.id });
      }
      return { paymentId, invoiceId: inv?.id, patientShare: t.patientShare };
    });
    return { ok: true, value };
  } catch (e: any) {
    return { ok: false, error: e?.message || "Could not post the payment. Nothing was changed" };
  }
}

export { copayLineId };

/** The region of a payer: the organization's own payer record first, then the organization's region. */
export function regionOfPayer(payerId?: string, name?: string): "IN" | "US" {
  const rec: any = getOrgPayers().find((p) => p.id === payerId || (!!name && p.name.toLowerCase() === name.toLowerCase()));
  return rec?.region === "IN" || rec?.region === "US" ? rec.region : regionOf();
}

/**
 * India: make (or find) the visit's one invoice for this claim and link it both ways.
 * The invoice lines come from the claim's signed encounters, else from the pre-auth estimate.
 * Running it twice links the same invoice; it never makes a second one. Self-pay items stay off the claim.
 */
export function generateFinalBill(claimId: string): ActionResult<{ invoiceId: string; created: boolean }> {
  const claim = getStoredClaims().find((c) => c.id === claimId);
  if (!claim) return { ok: false, error: "Claim not found" };
  if (claim.invoiceId) return { ok: true, value: { invoiceId: claim.invoiceId, created: false } };
  const all = getEncounters();
  const encs = (claim.encounterIds || []).map((id) => all.find((e) => e.id === id)).filter(Boolean) as Encounter[];
  if (encs.some((e) => !e.signature)) return { ok: false, error: "Sign the encounters first" };

  const insuranceLines = encs.flatMap((e) => e.lines.filter((l) => l.billTo.kind === "insurance").map((l) => ({
    description: l.description, code: l.code, quantity: l.units, unitPrice: l.unitPrice, serviceId: l.serviceId, encounterId: e.id, encounterLineId: l.id,
  })));
  const pd: any = claim.preauthDetails || {};
  const heads: Array<[string, any, number]> = [
    ["Room, nursing and diet", pd.est_room, Number(pd.expected_days) || 1], ["Tests", pd.est_investigation, 1], ["ICU", pd.est_icu, 1], ["OT", pd.est_ot, 1],
    ["Doctor fees", pd.est_fees, 1], ["Medicines, consumables, implants", pd.est_medicines, 1], ["Other", pd.est_other, 1], ["Package", pd.est_package, 1],
  ];
  const fromEstimate = heads.filter(([, v]) => Number(v) > 0).map(([description, v, quantity]) => ({ description, code: undefined as string | undefined, quantity, unitPrice: Number(v), serviceId: undefined as string | undefined, encounterId: undefined as string | undefined, encounterLineId: undefined as string | undefined }));
  const src = insuranceLines.length ? insuranceLines : fromEstimate;
  if (!src.length) return { ok: false, error: "Nothing to bill: add the encounters or the cost estimate" };

  const invoices = invoiceService.getInvoices();
  const existing = claim.appointmentId ? invoices.find((i) => i.appointmentId && String(i.appointmentId) === String(claim.appointmentId) && i.status !== "void") : undefined;
  const now = new Date().toISOString();
  const lines: InvoiceLineItem[] = src.map((l) => ({
    id: uid("li"), source: l.serviceId ? "service" : "manual", serviceId: l.serviceId, code: l.code, description: l.description,
    quantity: l.quantity, unitPrice: l.unitPrice, taxPercent: 0, encounterId: l.encounterId, encounterLineId: l.encounterLineId, claimId,
  }));
  let inv: ClientInvoice;
  let created = false;
  if (existing) {
    const have = new Set(existing.lineItems.map((l) => l.encounterLineId).filter(Boolean));
    const fresh = lines.filter((l) => !l.encounterLineId || !have.has(l.encounterLineId));
    inv = applyInvoiceStage(withTotals({ ...existing, claimIds: Array.from(new Set([...(existing.claimIds || []), claimId])) }, [...existing.lineItems, ...fresh]));
    invoiceService.saveInvoices(invoices.map((i) => (i.id === existing.id ? inv : i)));
  } else {
    const draft = invoiceService.findStageById("draft") ?? invoiceProcess().stages[0];
    inv = withTotals({
      id: nextInvoiceId(invoices), clientId: String(claim.clientId || claim.patientId), clientName: claim.patientName,
      clientPhone: claim.patientPhone, appointmentId: claim.appointmentId, appointmentTitle: claim.appointmentTitle,
      processId: invoiceProcess().id, currentStageId: draft?.id, statusLabel: draft?.name, status: "draft", currency: "\u20B9",
      lineItems: [], subtotal: 0, discountAmount: 0, taxAmount: 0, total: 0, amountPaid: 0, createdAt: now, createdBy: "system",
      dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), billingType: "insurance", claimIds: [claimId],
    } as ClientInvoice, lines);
    invoiceService.saveInvoices([inv, ...invoices]);
    created = true;
  }
  const claimLines = inv.lineItems.filter((l) => !l.claimId || l.claimId === claimId).map((l, i) => ({
    id: `${claimId}-b${i + 1}`, serviceDate: now.slice(0, 10), cptCode: l.code || "", description: l.description, diagnosisPointer: "A",
    units: l.quantity, rate: l.unitPrice, chargeAmount: Math.round(l.quantity * l.unitPrice * 100) / 100,
    encounterId: l.encounterId, encounterLineId: l.encounterLineId,
  }));
  saveClaim({ ...claim, invoiceId: inv.id, invoiceNumber: inv.invoiceNumber || inv.id, finalBillAmount: inv.total, lines: claimLines as any, totalCharge: claimLines.reduce((s, l) => s + l.chargeAmount, 0), updatedAt: now });
  return { ok: true, value: { invoiceId: inv.id, created } };
}
