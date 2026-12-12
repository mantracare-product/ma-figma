import type { ClientInvoice, Payment } from "../app/types/invoiceTypes";
import type { Claim } from "./claimsStore";

/**
 * Fills the fields added for claims, invoices and payments on data saved before they existed.
 * Pure and idempotent: running it twice gives the same result, and it never removes anything.
 */

export function migrateInvoice(inv: ClientInvoice, claims: Pick<Claim, "id" | "invoiceId">[]): ClientInvoice {
  const linked = claims.filter((c) => c.invoiceId && String(c.invoiceId) === String(inv.id)).map((c) => c.id);
  const claimIds = Array.from(new Set([...(inv.claimIds || []), ...linked]));
  const billingType = inv.billingType ?? (claimIds.length > 0 ? "insurance" : "cash");
  if (inv.billingType === billingType && claimIds.length === (inv.claimIds || []).length) return inv;
  return { ...inv, billingType, claimIds: claimIds.length ? claimIds : inv.claimIds };
}

export function migrateInvoices(list: ClientInvoice[], claims: Pick<Claim, "id" | "invoiceId">[]): ClientInvoice[] {
  return list.map((i) => migrateInvoice(i, claims));
}

/** Old insurer payments carried `paymentType: "insurance"` and `insurancePayer`. */
export function migratePayment(p: Payment): Payment {
  if (p.payerType) return p;
  const insurer = p.paymentType === "insurance";
  return {
    ...p,
    payerType: insurer ? "insurer" : "patient",
    insurerName: p.insurerName ?? (insurer ? p.insurancePayer : undefined),
  };
}

export function migratePayments(list: unknown): Payment[] {
  return Array.isArray(list) ? list.filter((p) => p && p.id).map(migratePayment) : [];
}

/** True when a payment is not tied to any invoice or claim yet. */
export function isUnlinkedPayment(p: Payment): boolean {
  const noInvoice = !p.invoiceId || p.invoiceId === "UNLINKED";
  return noInvoice && !p.claimId;
}
