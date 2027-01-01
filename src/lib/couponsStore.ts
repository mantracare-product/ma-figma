import type { ClientInvoice, InvoiceLineItem } from "../app/types/invoiceTypes";
import { round2 } from "./invoiceWhoPays";

export type CouponScope = "admin_plan" | "client_service";
export type CouponType = "flat" | "percent";
export type CouponDuration = "once" | "forever";
export type CouponComputedStatus = "active" | "scheduled" | "expired" | "inactive";

export interface Coupon {
  id: string;
  scope: CouponScope;
  organizationId?: string;
  code: string;
  type: CouponType;
  value: number;
  currency?: string;
  duration: CouponDuration;
  effectiveFrom: string; // YYYY-MM-DD
  effectiveTo?: string; // YYYY-MM-DD
  isActive: boolean;
  // Admin Plan Coupons
  planIds?: string[];
  countries?: string[];
  razorpayOfferId?: string;
  isPublic?: boolean;
  // Client Service Coupons
  serviceIds?: number[];
  createdAt: string;
  updatedAt: string;
}

export const COUPONS_STORAGE_KEY = "mantra_coupons_v1";
export const PLAN_COUPON_REDEMPTIONS_KEY = "mantra_plan_coupon_redemptions_v1";
export const COUPONS_CHANGED_EVENT = "mantra_coupons_changed";

const todayIso = () => new Date().toISOString().slice(0, 10);

const SEED_COUPONS: Coupon[] = [
  {
    id: "CPN-ADMIN-1",
    scope: "admin_plan",
    code: "WELCOME20",
    type: "percent",
    value: 20,
    duration: "once",
    effectiveFrom: "2026-01-01",
    effectiveTo: "2028-12-31",
    isActive: true,
    planIds: [],
    countries: [],
    isPublic: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "CPN-ADMIN-2",
    scope: "admin_plan",
    code: "SAVE10US",
    type: "flat",
    value: 10,
    currency: "USD",
    duration: "forever",
    effectiveFrom: "2026-01-01",
    effectiveTo: "",
    isActive: true,
    planIds: [],
    countries: ["United States"],
    isPublic: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

export function getStoredCoupons(): Coupon[] {
  try {
    const raw = localStorage.getItem(COUPONS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(COUPONS_STORAGE_KEY, JSON.stringify(SEED_COUPONS));
      return SEED_COUPONS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : SEED_COUPONS;
  } catch {
    return SEED_COUPONS;
  }
}

export function saveStoredCoupons(coupons: Coupon[]): void {
  try {
    localStorage.setItem(COUPONS_STORAGE_KEY, JSON.stringify(coupons));
    window.dispatchEvent(new CustomEvent(COUPONS_CHANGED_EVENT, { detail: coupons }));
  } catch {
    // ignore storage errors
  }
}

export function getAdminCoupons(): Coupon[] {
  return getStoredCoupons().filter((c) => c.scope === "admin_plan");
}

export function getClientCoupons(organizationId: string): Coupon[] {
  if (!organizationId) return [];
  return getStoredCoupons().filter(
    (c) => c.scope === "client_service" && c.organizationId === organizationId
  );
}

export function isCouponCodeDuplicate(
  code: string,
  scope: CouponScope,
  organizationId?: string,
  excludeId?: string
): boolean {
  const norm = code.trim().toUpperCase();
  if (!norm) return false;
  return getStoredCoupons().some(
    (c) =>
      c.scope === scope &&
      (scope === "admin_plan" || c.organizationId === organizationId) &&
      c.code.toUpperCase() === norm &&
      c.id !== excludeId
  );
}

export function upsertCoupon(coupon: Coupon): Coupon {
  const all = getStoredCoupons();
  const idx = all.findIndex((c) => c.id === coupon.id);
  const next =
    idx >= 0 ? all.map((c) => (c.id === coupon.id ? coupon : c)) : [coupon, ...all];
  saveStoredCoupons(next);
  return coupon;
}

export function toggleCouponStatus(couponId: string): Coupon | undefined {
  const all = getStoredCoupons();
  let updated: Coupon | undefined;
  const next = all.map((c) => {
    if (c.id !== couponId) return c;
    if (getCouponStatus(c) === "expired") {
      updated = { ...c, isActive: false };
      return updated;
    }
    updated = { ...c, isActive: !c.isActive, updatedAt: new Date().toISOString() };
    return updated;
  });
  saveStoredCoupons(next);
  return updated;
}

export function getCouponStatus(coupon: Pick<Coupon, "isActive" | "effectiveFrom" | "effectiveTo">, refDate = todayIso()): CouponComputedStatus {
  if (!coupon.isActive) return "inactive";
  if (coupon.effectiveFrom && refDate < coupon.effectiveFrom) return "scheduled";
  if (coupon.effectiveTo && refDate > coupon.effectiveTo) return "expired";
  return "active";
}

// ─── Plan Coupon Redemptions (each account can redeem a code once) ──────────

export function getPlanRedemptions(): Record<string, string> {
  try {
    const raw = localStorage.getItem(PLAN_COUPON_REDEMPTIONS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function hasAccountRedeemedPlanCoupon(organizationId: string, code: string): boolean {
  if (!organizationId || !code) return false;
  const map = getPlanRedemptions();
  return Boolean(map[`${organizationId}::${code.trim().toUpperCase()}`]);
}

export function recordPlanCouponRedemption(organizationId: string, code: string): void {
  if (!organizationId || !code) return;
  try {
    const map = getPlanRedemptions();
    map[`${organizationId}::${code.trim().toUpperCase()}`] = new Date().toISOString();
    localStorage.setItem(PLAN_COUPON_REDEMPTIONS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export interface PlanCouponValidationResult {
  valid: boolean;
  error?: string;
  coupon?: Coupon;
  discountAmount: number;
  finalPrice: number;
}

export function validatePlanCoupon(params: {
  code: string;
  planId: string;
  price: number;
  country?: string;
  currency?: string;
  organizationId: string;
  today?: string;
}): PlanCouponValidationResult {
  const norm = params.code.trim().toUpperCase();
  const basePrice = Math.max(0, Number(params.price) || 0);
  if (!norm || /\s/.test(norm)) {
    return { valid: false, error: "Invalid coupon code.", discountAmount: 0, finalPrice: basePrice };
  }

  const coupon = getAdminCoupons().find((c) => c.code.toUpperCase() === norm);
  if (!coupon) {
    return { valid: false, error: "Invalid coupon code.", discountAmount: 0, finalPrice: basePrice };
  }

  const today = params.today || todayIso();
  const status = getCouponStatus(coupon, today);
  if (status === "inactive") {
    return { valid: false, error: "This coupon is inactive.", discountAmount: 0, finalPrice: basePrice };
  }
  if (status === "scheduled") {
    return { valid: false, error: `This coupon is not active until ${coupon.effectiveFrom}.`, discountAmount: 0, finalPrice: basePrice };
  }
  if (status === "expired") {
    return { valid: false, error: "This coupon has expired.", discountAmount: 0, finalPrice: basePrice };
  }

  if (coupon.planIds && coupon.planIds.length > 0 && !coupon.planIds.includes(params.planId)) {
    return { valid: false, error: "This coupon is not applicable to the selected plan.", discountAmount: 0, finalPrice: basePrice };
  }

  if (coupon.countries && coupon.countries.length > 0 && params.country && !coupon.countries.includes(params.country)) {
    return { valid: false, error: "This coupon is not valid in your country.", discountAmount: 0, finalPrice: basePrice };
  }

  if (coupon.type === "flat" && coupon.currency && params.currency && coupon.currency.toUpperCase() !== params.currency.toUpperCase()) {
    return { valid: false, error: `This coupon is only valid for ${coupon.currency}.`, discountAmount: 0, finalPrice: basePrice };
  }

  if (hasAccountRedeemedPlanCoupon(params.organizationId, coupon.code)) {
    return { valid: false, error: "This coupon has already been used by your account.", discountAmount: 0, finalPrice: basePrice };
  }

  const discountAmount =
    coupon.type === "percent"
      ? round2(Math.min(basePrice, basePrice * (coupon.value / 100)))
      : round2(Math.min(basePrice, coupon.value));
  const finalPrice = round2(Math.max(0, basePrice - discountAmount));

  return { valid: true, coupon, discountAmount, finalPrice };
}

// ─── Client Invoice Coupon Validation & Proportional Tax Calculation ────────

export interface InvoiceCouponValidationResult {
  valid: boolean;
  error?: string;
  coupon?: Coupon;
  discountAmount: number;
  subtotal: number;
  taxAmount: number;
  total: number;
}

const CURRENCY_CODE_TO_SYMBOL: Record<string, string> = {
  USD: "$",
  INR: "₹",
  GBP: "£",
  EUR: "€",
  CAD: "C$",
  AUD: "A$",
  SGD: "S$",
  AED: "AED",
};

export function currencyMatches(couponCurrency: string | undefined, invoiceCurrency: string | undefined): boolean {
  if (!couponCurrency || !invoiceCurrency) return true;
  const c = couponCurrency.trim().toUpperCase();
  const inv = invoiceCurrency.trim().toUpperCase();
  if (c === inv) return true;
  const sym = CURRENCY_CODE_TO_SYMBOL[c];
  if (sym && sym.toUpperCase() === inv) return true;
  const symInv = Object.entries(CURRENCY_CODE_TO_SYMBOL).find(([, s]) => s.toUpperCase() === inv)?.[0];
  return symInv === c;
}

export function isOnceCouponRedeemedByContact(params: {
  code: string;
  clientId?: string;
  invoices: Pick<ClientInvoice, "id" | "clientId" | "couponCode" | "status" | "statusLabel">[];
  excludeInvoiceId?: string;
}): boolean {
  if (!params.clientId || !params.code) return false;
  const norm = params.code.trim().toUpperCase();
  return (params.invoices || []).some((inv) => {
    if (inv.id === params.excludeInvoiceId) return false;
    if (inv.clientId !== params.clientId) return false;
    if ((inv.couponCode || "").toUpperCase() !== norm) return false;
    const st = (inv.status || "").toLowerCase();
    const lbl = (inv.statusLabel || "").toLowerCase();
    // Cancelled or voided invoices free up a "Once" redemption
    if (st === "void" || lbl === "void" || lbl === "cancelled" || lbl === "canceled") return false;
    return true;
  });
}

export function computeLineTotalsWithCoupon(
  lineItems: Pick<InvoiceLineItem, "serviceId" | "quantity" | "unitPrice" | "discountAmount" | "taxPercent">[],
  coupon?: Pick<Coupon, "type" | "value" | "serviceIds"> | null
): { subtotal: number; discountAmount: number; taxAmount: number; total: number } {
  const rows = (lineItems || []).map((li) => {
    const qty = Math.max(0, Number(li.quantity) || 0);
    const rate = Math.max(0, Number(li.unitPrice) || 0);
    const lineDisc = Math.max(0, Number(li.discountAmount) || 0);
    const lineGross = Math.max(0, qty * rate - lineDisc);
    const eligible =
      !coupon ||
      !coupon.serviceIds ||
      coupon.serviceIds.length === 0 ||
      (li.serviceId !== undefined && coupon.serviceIds.includes(Number(li.serviceId)));
    return {
      qty,
      rate,
      lineGross,
      taxPct: Math.max(0, Number(li.taxPercent) || 0),
      eligible,
    };
  });

  const subtotal = round2(rows.reduce((s, r) => s + r.qty * r.rate, 0));
  if (!coupon) {
    const taxAmount = round2(rows.reduce((s, r) => s + r.lineGross * (r.taxPct / 100), 0));
    const total = round2(Math.max(0, rows.reduce((s, r) => s + r.lineGross, 0) + taxAmount));
    return { subtotal, discountAmount: 0, taxAmount, total };
  }

  const eligibleSum = rows.reduce((s, r) => s + (r.eligible ? r.lineGross : 0), 0);
  let totalDiscount = 0;
  if (eligibleSum > 0) {
    if (coupon.type === "percent") {
      totalDiscount = round2(Math.min(eligibleSum, eligibleSum * (coupon.value / 100)));
    } else {
      totalDiscount = round2(Math.min(eligibleSum, coupon.value));
    }
  }

  // Split discount proportionally across eligible lines so tax is calculated on discounted amounts
  let remainingDiscount = totalDiscount;
  const eligibleIndices = rows
    .map((r, i) => (r.eligible && r.lineGross > 0 ? i : -1))
    .filter((i) => i >= 0);

  let taxAmount = 0;
  let netAfterCoupon = 0;

  rows.forEach((r, idx) => {
    let lineCouponDisc = 0;
    if (r.eligible && r.lineGross > 0 && eligibleSum > 0 && totalDiscount > 0) {
      if (idx === eligibleIndices[eligibleIndices.length - 1]) {
        lineCouponDisc = round2(Math.min(r.lineGross, remainingDiscount));
      } else {
        lineCouponDisc = round2(Math.min(r.lineGross, (r.lineGross / eligibleSum) * totalDiscount));
        remainingDiscount = round2(Math.max(0, remainingDiscount - lineCouponDisc));
      }
    }
    const discountedLine = Math.max(0, r.lineGross - lineCouponDisc);
    netAfterCoupon += discountedLine;
    taxAmount += discountedLine * (r.taxPct / 100);
  });

  taxAmount = round2(taxAmount);
  const total = round2(Math.max(0, netAfterCoupon + taxAmount));
  return { subtotal, discountAmount: totalDiscount, taxAmount, total };
}

export function validateInvoiceCoupon(params: {
  code: string;
  organizationId: string;
  clientId?: string;
  currency?: string;
  lineItems: InvoiceLineItem[];
  invoices: ClientInvoice[];
  editingInvoiceId?: string;
  today?: string;
}): InvoiceCouponValidationResult {
  const base = computeLineTotalsWithCoupon(params.lineItems, null);
  const norm = params.code.trim().toUpperCase();
  if (!norm || /\s/.test(norm)) {
    return { valid: false, error: "Invalid coupon code.", ...base };
  }

  const coupon = getClientCoupons(params.organizationId).find(
    (c) => c.code.toUpperCase() === norm
  );
  if (!coupon) {
    return { valid: false, error: "Invalid coupon code.", ...base };
  }

  const today = params.today || todayIso();
  const status = getCouponStatus(coupon, today);
  if (status === "inactive") {
    return { valid: false, error: "This coupon is inactive.", ...base };
  }
  if (status === "scheduled") {
    return { valid: false, error: `This coupon is not active until ${coupon.effectiveFrom}.`, ...base };
  }
  if (status === "expired") {
    return { valid: false, error: "This coupon has expired.", ...base };
  }

  if (coupon.type === "flat" && !currencyMatches(coupon.currency, params.currency)) {
    return { valid: false, error: `This coupon is only valid for ${coupon.currency}.`, ...base };
  }

  if (
    coupon.duration === "once" &&
    isOnceCouponRedeemedByContact({
      code: coupon.code,
      clientId: params.clientId,
      invoices: params.invoices,
      excludeInvoiceId: params.editingInvoiceId,
    })
  ) {
    return { valid: false, error: "This contact has already used this coupon.", ...base };
  }

  const hasEligibleLine = (params.lineItems || []).some((li) => {
    const gross = Math.max(0, (li.quantity || 0) * (li.unitPrice || 0) - (li.discountAmount || 0));
    if (gross <= 0) return false;
    if (!coupon.serviceIds || coupon.serviceIds.length === 0) return true;
    return li.serviceId !== undefined && coupon.serviceIds.includes(Number(li.serviceId));
  });

  if (!hasEligibleLine) {
    return { valid: false, error: "This coupon does not apply to any item on this invoice.", ...base };
  }

  const withCoupon = computeLineTotalsWithCoupon(params.lineItems, coupon);
  return { valid: true, coupon, ...withCoupon };
}
