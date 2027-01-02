import type { ClientInvoice, Payment } from "../app/types/invoiceTypes";
import { isFreshWorkspace } from "./onboardingWorkspace";
import { migratePayments, isUnlinkedPayment } from "./claimInvoiceMigration";
import { getStoredProcesses } from "./useProcessStore";
import { invoiceService, allocatePaymentToLineItems } from "./invoiceService";
import { checkPaymentStageGate } from "./paymentGate";
import { getPaymentWorkflows, resolveAutoPaymentStage, setRecordedPaymentStage } from "./paymentWorkflow";

/**
 * Link, unlink and split payments. This is the only place that moves payment money between the pool of
 * unlinked payments and an invoice, so money is never counted twice:
 *   - linking part of a payment shrinks the unlinked record and adds a child record on the invoice;
 *   - linking all of it re-points the record;
 *   - unlinking puts the amount back (into the parent when there is one).
 * Invoice `amountPaid`, status and the client credit balance are updated in the same step.
 */
const PAYMENTS_KEY = "mantra_payments_v1";
const CREDITS_KEY = "mantra_client_credits_v1";
const INVOICES_KEY = "mantra_invoices_v1";
const round = (n: number) => parseFloat(n.toFixed(2));

const invKey = () => (isFreshWorkspace() ? `invoices_${localStorage.getItem("signup_org_id") || "signup"}` : INVOICES_KEY);
const read = <T,>(k: string, d: T): T => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v ?? d; } catch { return d; } };
const payments = (): Payment[] => migratePayments(read<unknown>(PAYMENTS_KEY, []));
const invoices = (): ClientInvoice[] => read<ClientInvoice[]>(invKey(), []);
const credits = (): Record<string, number> => read<Record<string, number>>(CREDITS_KEY, {});

function commit(p: Payment[], inv: ClientInvoice[], cr: Record<string, number>) {
  localStorage.setItem(PAYMENTS_KEY, JSON.stringify(p));
  localStorage.setItem(invKey(), JSON.stringify(inv));
  localStorage.setItem(CREDITS_KEY, JSON.stringify(cr));
  // Let the invoice screens reload: they keep their own copy of invoices and credits
  window.dispatchEvent(new CustomEvent("mantra_invoices_changed", { detail: inv }));
  window.dispatchEvent(new Event("mantra_payments_changed"));
  window.dispatchEvent(new Event("storage"));
}

const setPaid = (inv: ClientInvoice, delta: number): ClientInvoice => {
  const paid = Math.max(0, round((inv.amountPaid || 0) + delta));
  const full = paid + 0.009 >= inv.total && inv.total > 0;
  const procs = getStoredProcesses();
  const invWf = procs.find((p) => p.id === inv.processId) || procs.find((p) => p.entityType === "invoice");
  const targetStage = full
    ? invWf?.stages.find((s) => /full\s*paid|^paid$|won/i.test(s.name.trim()))
    : paid > 0
    ? invWf?.stages.find((s) => /partial|payment\s*recorded/i.test(s.name.trim()))
    : invWf?.stages.find((s) => /sent|awaiting|draft/i.test(s.name.trim()));
  const nextStatus = full ? "paid" : paid > 0 ? "partial" : (inv.status === "paid" || inv.status === "partial" ? "sent" : inv.status);
  let nextLineItems = inv.lineItems || [];
  if (delta > 0) {
    nextLineItems = allocatePaymentToLineItems(nextLineItems, delta);
  } else if (delta < 0) {
    nextLineItems = allocatePaymentToLineItems(
      nextLineItems.map((li) => ({ ...li, paidAmount: 0 })),
      paid
    );
  }
  const updatedDraft: ClientInvoice = {
    ...inv,
    lineItems: nextLineItems,
    amountPaid: paid,
    status: nextStatus,
    ...(targetStage ? { currentStageId: targetStage.id, statusLabel: targetStage.name } : { statusLabel: full ? "Paid" : paid > 0 ? "Partial payment" : inv.statusLabel }),
    paidAt: full ? inv.paidAt || new Date().toISOString() : undefined,
  } as ClientInvoice;

  // Path 13 gate: linking/unlinking may move an invoice out of a Payment stage only if the required amount is covered.
  if (inv.currentStageId && targetStage && targetStage.id !== inv.currentStageId) {
    const gate = checkPaymentStageGate({
      recordType: "invoice",
      recordId: inv.id,
      processId: inv.processId,
      fromStageId: inv.currentStageId,
      toStageId: targetStage.id,
      targetStageCategory: targetStage.stageCategory,
      targetStageName: targetStage.name,
    });
    if (!gate.allowed && paid + 0.009 < (gate.requiredAmount || inv.total)) {
      return {
        ...updatedDraft,
        currentStageId: inv.currentStageId,
        statusLabel: inv.statusLabel,
      };
    }
  }
  return updatedDraft;
};

export const getPaymentUnallocatedBalance = (p: Payment): number => {
  const amt = Number(p.amount) || 0;
  if (!(amt > 0)) return 0;
  const allocs = Array.isArray((p as any).allocations) ? (p as any).allocations : [];
  const refAllocs = Array.isArray((p as any).refundAllocations) ? (p as any).refundAllocations : [];
  const combined = [...allocs, ...refAllocs];
  if (combined.length > 0) {
    const allocated = combined.reduce((s: number, a: any) => s + Math.abs(Number(a.amount) || 0), 0);
    return Math.max(0, round(amt - allocated));
  }
  if (isUnlinkedPayment(p)) return round(amt);
  return 0;
};

export const unlinkedPayments = (list: Payment[] = payments()) => list.filter((p) => isUnlinkedPayment(p) && getPaymentUnallocatedBalance(p) > 0);
export const unlinkedTotal = (clientId?: string) =>
  round(unlinkedPayments().filter((p) => !clientId || p.clientId === clientId).reduce((s, p) => s + getPaymentUnallocatedBalance(p), 0));

export type LinkResult = { ok: true } | { ok: false; error: string };

export function linkPaymentToInvoices(
  paymentId: string,
  allocations: Array<{ invoiceId: string; amount: number }>
): LinkResult {
  const cleanAllocs = allocations
    .map((a) => ({ invoiceId: a.invoiceId, amount: round(a.amount) }))
    .filter((a) => a.invoiceId && a.amount > 0);
  if (cleanAllocs.length === 0) return { ok: false, error: "Enter an amount" };

  const all = payments();
  const p = all.find((x) => x.id === paymentId);
  if (!p) return { ok: false, error: "Payment not found" };

  const avail = getPaymentUnallocatedBalance(p);
  if (!(avail > 0)) return { ok: false, error: "Already linked" };

  const totalTake = round(cleanAllocs.reduce((s, a) => s + a.amount, 0));
  if (totalTake > avail + 0.001) return { ok: false, error: "More than the remaining balance" };

  const invs = invoices();
  for (const a of cleanAllocs) {
    if (!invs.find((i) => i.id === a.invoiceId)) {
      return { ok: false, error: "Invoice not found" };
    }
  }

  const now = new Date().toISOString();
  const nextAllocs: Array<{ invoiceId: string; invoiceNumber?: string; amount: number }> = Array.isArray((p as any).allocations)
    ? [...(p as any).allocations]
    : [];

  const deltaByInvoice = new Map<string, number>();
  for (const a of cleanAllocs) {
    const inv = invs.find((i) => i.id === a.invoiceId)!;
    const idx = nextAllocs.findIndex((x) => x.invoiceId === a.invoiceId);
    if (idx >= 0) {
      nextAllocs[idx] = {
        ...nextAllocs[idx],
        amount: round((Number(nextAllocs[idx].amount) || 0) + a.amount),
      };
    } else {
      nextAllocs.push({
        invoiceId: a.invoiceId,
        invoiceNumber: inv.invoiceNumber || inv.id,
        amount: a.amount,
      });
    }
    deltaByInvoice.set(a.invoiceId, round((deltaByInvoice.get(a.invoiceId) || 0) + a.amount));
  }

  const totalAllocatedAfter = nextAllocs.reduce((s, a) => s + (Number(a.amount) || 0), 0);
  const remAfter = Math.max(0, round((Number(p.amount) || 0) - totalAllocatedAfter));
  const payWfs = getPaymentWorkflows();
  const payWf = payWfs.find((w) => w.id === (p as any).processId) || payWfs[0];
  const nextPayStage = payWf
    ? resolveAutoPaymentStage(payWf.stages, {
        remainingBalance: remAfter,
        hasDepositAllocation: nextAllocs.length > 0,
        hasRefund: false,
      })
    : undefined;

  const nextPayments: Payment[] = all.map((x) =>
    x.id === p.id
      ? ({
          ...x,
          allocations: nextAllocs,
          invoiceNumber: nextAllocs.map((a) => a.invoiceNumber || a.invoiceId).join(", "),
          linkedAt: now,
          ...(nextPayStage ? { stageId: nextPayStage.id, statusLabel: nextPayStage.name } : {}),
        } as any)
      : x
  );
  if (nextPayStage) {
    setRecordedPaymentStage(String(p.id), nextPayStage.id);
  }

  const cr = credits();
  if (!p.claimId && p.clientId) {
    cr[p.clientId] = Math.max(0, round((cr[p.clientId] || 0) - totalTake));
  }

  const updatedInvs = invs.map((i) => {
    const delta = deltaByInvoice.get(i.id);
    return delta ? setPaid(i, delta) : i;
  });

  commit(nextPayments, updatedInvs, cr);

  for (const [invId] of deltaByInvoice) {
    const updatedInv = updatedInvs.find((i) => i.id === invId);
    if (updatedInv?.currentStageId) {
      try {
        invoiceService.moveToStage(invId, updatedInv.currentStageId, {
          type: "manual",
          ruleName: `Moved to ${updatedInv.statusLabel || "Updated"}`,
        });
      } catch {}
    }
  }

  return { ok: true };
}

export function linkPayment(paymentId: string, invoiceId: string, amount?: number): LinkResult {
  const all = payments();
  const p = all.find((x) => x.id === paymentId);
  if (!p) return { ok: false, error: "Payment not found" };
  const avail = getPaymentUnallocatedBalance(p);
  if (!(avail > 0)) return { ok: false, error: "Already linked" };
  const take = round(amount ?? avail);
  return linkPaymentToInvoices(paymentId, [{ invoiceId, amount: take }]);
}

export function unlinkPayment(paymentId: string): LinkResult {
  const all = payments();
  const p = all.find((x) => x.id === paymentId);
  if (!p || !p.invoiceId || p.invoiceId === "UNLINKED") return { ok: false, error: "Not linked" };
  const invs = invoices();
  const parent = p.parentPaymentId ? all.find((x) => x.id === p.parentPaymentId && (!x.invoiceId || x.invoiceId === "UNLINKED")) : undefined;
  let next: Payment[];
  if (parent) {
    next = all.filter((x) => x.id !== p.id).map((x) => (x.id === parent.id ? { ...x, amount: round(x.amount + p.amount) } : x));
  } else {
    next = all.map((x) => (x.id === p.id ? { ...x, invoiceId: "UNLINKED", linkedAt: undefined, parentPaymentId: undefined, isUnlinked: !x.claimId } : x));
  }
  const cr = credits();
  if (!p.claimId && p.clientId) cr[p.clientId] = round((cr[p.clientId] || 0) + p.amount);
  commit(next, invs.map((i) => (i.id === p.invoiceId ? setPaid(i, -p.amount) : i)), cr);
  return { ok: true };
}

/** Split an unlinked payment in two, e.g. before linking each part to a different invoice. */
export function splitPayment(paymentId: string, firstAmount: number): LinkResult {
  const all = payments();
  const p = all.find((x) => x.id === paymentId);
  if (!p) return { ok: false, error: "Payment not found" };
  if (!isUnlinkedPayment(p) && p.invoiceId !== "UNLINKED") return { ok: false, error: "Already linked" };
  const a = round(firstAmount);
  if (!(a > 0) || a >= p.amount) return { ok: false, error: "Amount must be less than the payment" };
  const now = new Date().toISOString();
  const rest: Payment = { ...p, id: `${p.id}-s${Date.now().toString(36)}`, amount: round(p.amount - a), parentPaymentId: p.id, createdAt: now };
  commit([rest, ...all.map((x) => (x.id === p.id ? { ...x, amount: a } : x))], invoices(), credits());
  return { ok: true };
}

/** Attach an unlinked payment to a claim (it stops being free client credit). */
export function linkPaymentToClaim(paymentId: string, claimId: string, invoiceId?: string): LinkResult {
  const all = payments();
  const p = all.find((x) => x.id === paymentId);
  if (!p || !isUnlinkedPayment(p)) return { ok: false, error: "Payment not available" };
  const cr = credits();
  if (p.clientId) cr[p.clientId] = Math.max(0, round((cr[p.clientId] || 0) - p.amount));
  commit(all.map((x) => (x.id === paymentId ? { ...x, claimId, isUnlinked: false, linkedAt: new Date().toISOString() } : x)), invoices(), cr);
  // The claim's invoice gets the money too (as much as it still owes); the rest stays on the claim
  const inv = invoiceId ? invoices().find((i) => i.id === invoiceId) : undefined;
  if (inv) {
    const due = round(inv.total - (inv.amountPaid || 0));
    if (due > 0) return linkPayment(paymentId, inv.id, Math.min(p.amount, due));
  }
  return { ok: true };
}

/**
 * Add one payment as unlinked money (client credit goes up when there is a client).
 * Link it afterwards with linkPayment / linkPaymentToClaim. Returns the stored payment.
 */
export function createPayment(input: Omit<Payment, "id" | "createdAt" | "invoiceId" | "isUnlinked">): Payment {
  const now = new Date().toISOString();
  const pay: Payment = {
    ...input,
    id: `pmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    invoiceId: "UNLINKED",
    isUnlinked: !input.claimId,
    createdAt: now,
  } as Payment;
  const cr = credits();
  if (pay.clientId && pay.isUnlinked) cr[pay.clientId] = round((cr[pay.clientId] || 0) + pay.amount);
  commit([pay, ...payments()], invoices(), cr);
  return pay;
}

/** Link part (or all) of an unlinked payment to a claim. What is left stays unlinked. */
export function linkPaymentPartToClaim(paymentId: string, claimId: string, amount: number, invoiceId?: string): LinkResult {
  const p = payments().find((x) => x.id === paymentId);
  if (!p) return { ok: false, error: "Payment not found" };
  const take = round(amount);
  if (!(take > 0)) return { ok: false, error: "Enter an amount" };
  if (take > p.amount) return { ok: false, error: "More than the payment" };
  if (take < p.amount) {
    const s = splitPayment(paymentId, take); // the original keeps `take`, a new record holds the rest
    if (s.ok === false) return s;
  }
  return linkPaymentToClaim(paymentId, claimId, invoiceId);
}

/** Take a payment off its claim (and its invoice) and put it back with the client's unlinked money. */
export function unlinkFromClaim(paymentId: string): LinkResult {
  let p = payments().find((x) => x.id === paymentId);
  if (!p) return { ok: false, error: "Payment not found" };
  if (p.invoiceId && p.invoiceId !== "UNLINKED") {
    const r = unlinkPayment(paymentId);
    if (r.ok === false) return r;
    const after = payments();
    p = after.find((x) => x.id === paymentId) || after.find((x) => x.id === p!.parentPaymentId);
    if (!p) return { ok: true };
  }
  if (!p.claimId) return { ok: true };
  const all = payments();
  const cr = credits();
  const t = p;
  if (t.clientId) cr[t.clientId] = round((cr[t.clientId] || 0) + t.amount);
  commit(all.map((x) => (x.id === t.id ? { ...x, claimId: undefined, isUnlinked: true, linkedAt: undefined } : x)), invoices(), cr);
  return { ok: true };
}

/** One call for any "Unlink" button: invoice-linked, claim-linked or both. */
export const unlinkAny = (paymentId: string): LinkResult => unlinkFromClaim(paymentId);
