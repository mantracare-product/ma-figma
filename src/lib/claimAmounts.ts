import type { Claim } from "./claimsStore";
import type { Payment } from "../app/types/invoiceTypes";

/** The four numbers on a claim's money strip, and the payments summary. All derived, nothing stored twice. */
export interface ClaimAmounts {
  claimed: number;
  approved: number;
  received: number;
  tds: number;
  deductions: number;
  /** What the patient still has to pay: the bill minus what the insurer approved. 0 until something is approved. */
  patientPays: number;
  /** What the insurer still owes: approved minus received, TDS and deductions. */
  balance: number;
}

const sum = (list: Payment[], f: (p: Payment) => number | undefined) => list.reduce((n, p) => n + (f(p) || 0), 0);

export function claimAmounts(c: Claim, payments: Payment[]): ClaimAmounts {
  const claimed = c.totalCharge || 0;
  const approved = c.finalApprovedAmount ?? c.initialApprovedAmount ?? 0;
  const bill = c.finalBillAmount ?? claimed;
  const received = sum(payments, (p) => p.amount);
  const tds = sum(payments, (p) => p.tdsAmount);
  const deductions = sum(payments, (p) => p.deductionAmount);
  return {
    claimed,
    approved,
    received,
    tds,
    deductions,
    patientPays: approved > 0 ? Math.max(0, bill - approved) : 0,
    // TDS counts as paid against the bill. Deductions are not money received, but they close that part of the balance.
    balance: Math.max(0, approved - received - tds - deductions),
  };
}

/** True when payments cover the approved amount, so the claim can move to Payment received. */
export const coversApproved = (a: ClaimAmounts) => a.approved > 0 && a.received + a.tds >= a.approved;
