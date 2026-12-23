import type { Payment } from "../app/types/invoiceTypes";
import type { Claim } from "./claimsStore";
import { migratePayments } from "./claimInvoiceMigration";

/**
 * Payments received on a claim, stored with every other payment (`mantra_payments_v1`).
 * Phase 5 adds the full Add payment flow; this is what stage rules and the claim's Payments tab read.
 */
const PAYMENTS_KEY = "mantra_payments_v1";

const readAll = (): Payment[] => {
  try {
    return migratePayments(JSON.parse(localStorage.getItem(PAYMENTS_KEY) || "[]"));
  } catch {
    return [];
  }
};

export const getClaimPayments = (claimId: string): Payment[] => readAll().filter((p) => p.claimId === claimId);

export const paymentsReceived = (list: Payment[]) => list.reduce((s, p) => s + (p.amount || 0), 0);

export function addClaimPayment(
  claim: Pick<Claim, "id" | "patientId" | "payer" | "invoiceId" | "claimNumber">,
  input: {
    amount: number; date: string; utr?: string; method?: Payment["method"]; tdsAmount?: number;
    deductionAmount?: number; deductionHandling?: Payment["deductionHandling"]; bankName?: string; note?: string; id?: string;
    lines?: Payment["lines"];
  },
): Payment {
  const now = new Date().toISOString();
  const payment: Payment = {
    id: input.id ?? `pmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    // Not applied to the invoice here: the invoice gets insurer money when the claim settles (ClaimsBridge, phase 5).
    invoiceId: "UNLINKED",
    clientId: claim.patientId || "",
    claimId: claim.id,
    amount: input.amount,
    method: input.method ?? "bank_transfer",
    paymentType: "insurance",
    payerType: "insurer",
    insurerName: claim.payer?.name,
    insurancePayer: claim.payer?.name,
    claimRefNumber: claim.claimNumber,
    utr: input.utr,
    tdsAmount: input.tdsAmount,
    deductionAmount: input.deductionAmount,
    deductionHandling: input.deductionHandling,
    bankName: input.bankName,
    note: input.note,
    paymentDate: input.date,
    createdAt: now,
    ...(input.lines ? { lines: input.lines } : {}),
  };
  // Same id replaces the old record, so editing a posted payment never adds a second one.
  localStorage.setItem(PAYMENTS_KEY, JSON.stringify([payment, ...readAll().filter((p) => p.id !== payment.id)]));
  window.dispatchEvent(new Event("mantra_payments_changed"));
  return payment;
}

/** Every payment that belongs to a claim, across all claims. */
export const getAllClaimPayments = (): Payment[] => readAll().filter((p) => !!p.claimId);
