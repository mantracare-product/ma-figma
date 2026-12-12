import type { ClientInvoice, InvoiceLineItem, Payment } from "../app/types/invoiceTypes";
import type { Claim } from "./claimsStore";
import { getStoredIntegrationConfig } from "./integrationsRegistry";

export const round2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

/** Insurer's share of an invoice as claim approvals come in. */
export const approvedByClaims = (claims: Pick<Claim, "finalApprovedAmount" | "initialApprovedAmount">[]) =>
  round2(claims.reduce((n, c) => n + (Number(c.finalApprovedAmount ?? c.initialApprovedAmount) || 0), 0));

export interface InvoiceTotals {
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  total: number;
}

/** Single shared calculation for invoice subtotal, discount, tax, and total. */
export function computeInvoiceTotals(
  lineItems: Pick<InvoiceLineItem, "quantity" | "unitPrice" | "discountAmount" | "taxPercent">[],
  discountType: "amount" | "percent" = "amount",
  discountValue = 0,
  discountAmountOverride?: number
): InvoiceTotals {
  let subtotal = 0;
  let taxAmount = 0;

  for (const li of lineItems || []) {
    const qty = Math.max(0, Number(li.quantity) || 0);
    const rate = Math.max(0, Number(li.unitPrice) || 0);
    const lineDisc = Math.max(0, Number(li.discountAmount) || 0);
    const lineGross = Math.max(0, qty * rate - lineDisc);
    const taxPct = Math.max(0, Number(li.taxPercent) || 0);
    subtotal += qty * rate;
    taxAmount += lineGross * (taxPct / 100);
  }

  subtotal = round2(subtotal);
  taxAmount = round2(taxAmount);

  const rawDiscVal = Math.max(0, Number(discountValue) || 0);
  const discountAmount = round2(
    discountAmountOverride !== undefined
      ? Math.max(0, Number(discountAmountOverride) || 0)
      : discountType === "percent"
      ? subtotal * (Math.min(100, rawDiscVal) / 100)
      : rawDiscVal
  );

  const total = round2(Math.max(0, subtotal - discountAmount + taxAmount));
  return { subtotal, discountAmount, taxAmount, total };
}

/** Given a total and a copay (% or fixed amount), compute Client pays and Insurance pays. */
export function computeCopaySplit(
  total: number,
  copayType: "percent" | "amount",
  copayValue: number
): { patient: number; insurance: number } {
  const safeTotal = Math.max(0, round2(total));
  const val = Math.max(0, Number(copayValue) || 0);
  const patient =
    copayType === "percent"
      ? round2(Math.min(safeTotal, safeTotal * (Math.min(100, val) / 100)))
      : round2(Math.min(safeTotal, val));
  const insurance = round2(Math.max(0, safeTotal - patient));
  return { patient, insurance };
}

export interface WhoPays {
  total: number;
  insurance: number;
  patient: number;
  /** True when Client pays + Insurance pays does not add up to Total. */
  mismatch: boolean;
  /** An approval changed the insurer's share but a person typed a different figure: ask before overwriting. */
  needsConfirm: boolean;
  suggested?: number;
}

/**
 * Who pays over time: a cash invoice is all the patient's. An insurance invoice's insurer share follows the claims'
 * approvals, unless a person typed it (`insuranceExpectedEdited`) or set a copay; then we only suggest the new figure.
 */
export function whoPays(
  inv: Pick<
    ClientInvoice,
    "total" | "billingType" | "insuranceExpected" | "patientExpected" | "insuranceExpectedEdited" | "copayType" | "copayValue"
  >,
  claims: Parameters<typeof approvedByClaims>[0] = []
): WhoPays {
  const total = Math.max(0, round2(inv.total || 0));
  if (inv.billingType !== "insurance") {
    return { total, insurance: 0, patient: total, mismatch: false, needsConfirm: false };
  }

  const approved = Math.min(total, approvedByClaims(claims));
  const typed = inv.insuranceExpectedEdited === true;

  let insurance = 0;
  let patient = total;

  if (!typed && approved > 0) {
    insurance = round2(approved);
    patient = round2(Math.max(0, total - insurance));
  } else if (inv.insuranceExpected !== undefined || inv.patientExpected !== undefined) {
    insurance = round2(Math.max(0, inv.insuranceExpected ?? Math.max(0, total - (inv.patientExpected || 0))));
    patient = round2(
      inv.patientExpected !== undefined ? Math.max(0, inv.patientExpected) : Math.max(0, total - insurance)
    );
  } else if (inv.copayValue !== undefined && inv.copayValue > 0) {
    const split = computeCopaySplit(total, inv.copayType || "percent", inv.copayValue);
    insurance = split.insurance;
    patient = split.patient;
  }

  const mismatch = Math.abs(round2(insurance + patient) - total) > 0.01;
  return {
    total,
    insurance,
    patient,
    mismatch,
    needsConfirm: typed && approved > 0 && Math.abs(approved - insurance) > 0.01,
    suggested: approved,
  };
}

/** Check whether a payment gateway ("stripe" | "paypal") is connected in settings/integrations. */
export function isPaymentGatewayConnected(gateway: "stripe" | "paypal"): boolean {
  try {
    const cfg = getStoredIntegrationConfig(gateway);
    if (cfg?.connected) return true;
  } catch {}
  try {
    const raw = localStorage.getItem("mantra_payment_gateways");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.[gateway]?.connected) return true;
    }
  } catch {}
  return false;
}

/** Expected payment mode options by clinic region, including connected gateways and any legacy saved value. */
export function getPaymentModeOptions(region: "IN" | "US", currentValue?: string): string[] {
  const base =
    region === "IN"
      ? ["UPI", "Card", "Bank transfer", "Cash"]
      : ["Card", "Bank transfer", "Cash", "Check"];
  const extras: string[] = [];
  if (isPaymentGatewayConnected("stripe")) extras.push("Stripe");
  if (isPaymentGatewayConnected("paypal")) extras.push("PayPal");
  const all = [...base, ...extras];
  if (currentValue && !all.some((o) => o.toLowerCase() === currentValue.toLowerCase())) {
    all.push(currentValue);
  }
  return all;
}

/** Human-readable label for a recorded Payment.method or invoice paymentMode. */
export function formatPaymentMethodLabel(method?: string, region: "IN" | "US" = "IN"): string {
  if (!method) return "—";
  const m = method.trim().toLowerCase();
  if (m === "external_terminal" || m === "card_on_file" || m === "card") return "Card";
  if (m === "bank_transfer" || m === "bank transfer") return "Bank transfer";
  if (m === "cash") return "Cash";
  if (m === "check" || m === "cheque") return region === "IN" ? "Cheque" : "Check";
  if (m === "upi") return "UPI";
  if (m === "payment_link") return "Payment link";
  if (m === "credit_balance") return "Credit balance";
  return method;
}

/** Shows the mode from the latest recorded payment if one exists, otherwise the invoice's expected payment mode. */
export function displayInvoicePaymentMode(
  inv: Pick<ClientInvoice, "paymentMode" | "paymentMethod">,
  payments: Pick<Payment, "method" | "paymentDate" | "createdAt">[],
  region: "IN" | "US" = "IN"
): string {
  if (payments && payments.length > 0) {
    const sorted = [...payments].sort((a, b) => {
      const ta = new Date(a.createdAt || a.paymentDate || 0).getTime();
      const tb = new Date(b.createdAt || b.paymentDate || 0).getTime();
      return tb - ta;
    });
    return formatPaymentMethodLabel(sorted[0].method, region);
  }
  return formatPaymentMethodLabel(inv.paymentMode || inv.paymentMethod, region);
}
