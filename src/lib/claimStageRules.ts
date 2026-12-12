import type { Claim, ClaimDocument, ClaimClosureReason } from "./claimsStore";
import { saveClaim, getStoredClaims } from "./claimsStore";
import { addClaimPayment, getClaimPayments, paymentsReceived } from "./claimPayments";

/**
 * What a claim needs before it can move to a stage.
 * The rules themselves are field definitions with `required` + `requiredStages` (see SYSTEM_SEEDS.claim in
 * FieldRegistryContext). This file turns a claim into the values those fields are checked against, and writes
 * what a person fills in back onto the claim. Used by the list and the drawer, so both behave the same.
 */

export const CLOSURE_REASONS: ClaimClosureReason[] = [
  "Cancelled by patient", "Not covered by policy", "Denied by insurer", "Raised by mistake", "Other",
];

/** Field key to the Claim property it lives in (plain values). */
const PLAIN: Record<string, keyof Claim> = {
  initial_approved_amount: "initialApprovedAmount",
  insurer_claim_no: "insurerClaimNo",
  final_bill_amount: "finalBillAmount",
  discharge_date: "dischargeDate",
  final_approved_amount: "finalApprovedAmount",
};
const FILES: Record<string, keyof Claim> = {
  signed_preauth: "signedPreauth",
  initial_approval_letter: "initialApprovalLetter",
  final_approval_letter: "finalApprovalLetter",
};

/** Values the required-field check reads. `stored` is the free-form values saved per claim. */
export function claimFieldValues(claim: Claim, stored: Record<string, any> = {}): Record<string, any> {
  const pays = getClaimPayments(claim.id);
  const withUtr = pays.find((p) => p.utr && p.amount > 0 && p.paymentDate);
  const out: Record<string, any> = {
    ...stored,
    client_name: claim.patientName,
    patient_name: claim.patientName,
    claim_number: claim.claimNumber,
    service_date: claim.serviceDate,
    // A zero amount is not an amount
    billed_amount: claim.totalCharge > 0 ? claim.totalCharge : undefined,
    patient_phone: claim.patientPhone,
    patient_dob: claim.patientDob,
    policy_number: claim.insuredId,
    group_number: claim.groupNumber,
    payer_name: claim.payer?.name,
    courier_date: claim.courier?.date,
    closure_reason: claim.closure?.reason,
    payment_utr: withUtr?.utr,
    payment_amount: withUtr?.amount,
    payment_date: withUtr?.paymentDate,
  };
  for (const [key, prop] of Object.entries(PLAIN)) {
    const v = claim[prop];
    const blank = v === undefined || v === null || v === "" || (key.endsWith("_amount") && !(Number(v) > 0));
    if (!blank) out[key] = v;
  }
  for (const [key, prop] of Object.entries(FILES)) {
    const v = (claim as any)[prop];
    if (v) out[key] = v;
  }
  return out;
}

const num = (v: unknown) => (v === "" || v === undefined || v === null ? undefined : Number(v));

/** Write filled-in values onto the stored claim (and record a payment if one was entered). Returns the saved claim. */
export function commitFieldValues(claimId: string, values: Record<string, any>): Claim | null {
  const claim = getStoredClaims().find((c) => c.id === claimId);
  if (!claim) return null;
  const next: Record<string, any> = { ...claim };
  for (const [key, prop] of Object.entries(PLAIN)) {
    if (values[key] === undefined || values[key] === "") continue;
    next[prop as string] = key.endsWith("_amount") ? num(values[key]) : values[key];
  }
  for (const [key, prop] of Object.entries(FILES)) {
    if (values[key] && typeof values[key] === "object") next[prop as string] = values[key] as ClaimDocument;
  }
  if (values.courier_date) next.courier = { ...claim.courier, date: values.courier_date };
  if (values.closure_reason) next.closure = { ...claim.closure, reason: values.closure_reason as ClaimClosureReason };
  if (values.billed_amount !== undefined && values.billed_amount !== "" && num(values.billed_amount) !== undefined) {
    next.totalCharge = num(values.billed_amount);
  }

  const have = getClaimPayments(claimId).some((p) => p.utr === values.payment_utr);
  if (values.payment_utr && num(values.payment_amount) && values.payment_date && !have) {
    addClaimPayment(claim, { amount: num(values.payment_amount)!, date: values.payment_date, utr: String(values.payment_utr) });
    next.amountPaid = paymentsReceived(getClaimPayments(claimId));
  }
  saveClaim(next as Claim);
  return next as Claim;
}
