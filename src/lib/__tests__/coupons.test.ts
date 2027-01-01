import { beforeEach, describe, expect, it } from "vitest";
import {
  COUPONS_STORAGE_KEY,
  PLAN_COUPON_REDEMPTIONS_KEY,
  computeLineTotalsWithCoupon,
  getCouponStatus,
  isCouponCodeDuplicate,
  recordPlanCouponRedemption,
  upsertCoupon,
  validateInvoiceCoupon,
  validatePlanCoupon,
  type Coupon,
} from "../couponsStore";
import type { ClientInvoice } from "../../app/types/invoiceTypes";

function makeLocalStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
  };
}

describe("couponsStore", () => {
  beforeEach(() => {
    (globalThis as any).localStorage = makeLocalStorage();
    (globalThis as any).window = { dispatchEvent: () => true };
    localStorage.removeItem(COUPONS_STORAGE_KEY);
    localStorage.removeItem(PLAN_COUPON_REDEMPTIONS_KEY);
  });

  it("computes status (active, scheduled, expired, inactive) with inclusive dates", () => {
    const base: Coupon = {
      id: "C1",
      scope: "admin_plan",
      code: "TEST10",
      type: "percent",
      value: 10,
      duration: "once",
      effectiveFrom: "2027-01-10",
      effectiveTo: "2027-01-20",
      isActive: true,
      createdAt: "",
      updatedAt: "",
    };
    expect(getCouponStatus(base, "2027-01-09")).toBe("scheduled");
    expect(getCouponStatus(base, "2027-01-10")).toBe("active");
    expect(getCouponStatus(base, "2027-01-20")).toBe("active");
    expect(getCouponStatus(base, "2027-01-21")).toBe("expired");
    expect(getCouponStatus({ ...base, isActive: false }, "2027-01-15")).toBe("inactive");
  });

  it("enforces unique codes per scope and organization", () => {
    upsertCoupon({
      id: "C-ORG1",
      scope: "client_service",
      organizationId: "ORG-1",
      code: "CLINIC15",
      type: "percent",
      value: 15,
      duration: "once",
      effectiveFrom: "2027-01-01",
      isActive: true,
      serviceIds: [],
      createdAt: "",
      updatedAt: "",
    });
    expect(isCouponCodeDuplicate("clinic15", "client_service", "ORG-1")).toBe(true);
    expect(isCouponCodeDuplicate("clinic15", "client_service", "ORG-2")).toBe(false);
    expect(isCouponCodeDuplicate("clinic15", "client_service", "ORG-1", "C-ORG1")).toBe(false);
  });

  it("validates plan coupons for country, currency, plan, and single account redemption", () => {
    upsertCoupon({
      id: "C-PLAN",
      scope: "admin_plan",
      code: "INFLAT500",
      type: "flat",
      value: 500,
      currency: "INR",
      duration: "once",
      effectiveFrom: "2027-01-01",
      isActive: true,
      planIds: ["plan-growth"],
      countries: ["India"],
      createdAt: "",
      updatedAt: "",
    });

    expect(
      validatePlanCoupon({
        code: "INFLAT500",
        planId: "plan-starter",
        price: 3999,
        country: "India",
        currency: "INR",
        organizationId: "ORG-1",
        today: "2027-01-05",
      }).valid
    ).toBe(false);

    expect(
      validatePlanCoupon({
        code: "INFLAT500",
        planId: "plan-growth",
        price: 3999,
        country: "United States",
        currency: "USD",
        organizationId: "ORG-1",
        today: "2027-01-05",
      }).valid
    ).toBe(false);

    const ok = validatePlanCoupon({
      code: "INFLAT500",
      planId: "plan-growth",
      price: 3999,
      country: "India",
      currency: "INR",
      organizationId: "ORG-1",
      today: "2027-01-05",
    });
    expect(ok.valid).toBe(true);
    expect(ok.discountAmount).toBe(500);
    expect(ok.finalPrice).toBe(3499);

    recordPlanCouponRedemption("ORG-1", "INFLAT500");
    expect(
      validatePlanCoupon({
        code: "INFLAT500",
        planId: "plan-growth",
        price: 3999,
        country: "India",
        currency: "INR",
        organizationId: "ORG-1",
        today: "2027-01-05",
      }).valid
    ).toBe(false);
  });

  it("splits flat invoice discounts proportionally across eligible lines before tax and frees Once on void", () => {
    upsertCoupon({
      id: "C-INV",
      scope: "client_service",
      organizationId: "ORG-1",
      code: "FLAT30",
      type: "flat",
      value: 30,
      currency: "USD",
      duration: "once",
      effectiveFrom: "2027-01-01",
      isActive: true,
      serviceIds: [101, 102],
      createdAt: "",
      updatedAt: "",
    });

    const lines = [
      { id: "1", source: "service" as const, serviceId: "101", description: "A", quantity: 1, unitPrice: 100, taxPercent: 10 },
      { id: "2", source: "service" as const, serviceId: "102", description: "B", quantity: 1, unitPrice: 200, taxPercent: 20 },
      { id: "3", source: "service" as const, serviceId: "999", description: "Other", quantity: 1, unitPrice: 100, taxPercent: 0 },
    ];

    // Eligible sum = 300. Flat 30 splits as 10 on line A (100 -> 90, 10% tax = 9) and 20 on line B (200 -> 180, 20% tax = 36).
    // Line C (100, 0% tax) is ineligible. Total net = 90 + 180 + 100 = 370. Tax = 9 + 36 = 45. Total = 415.
    const totals = computeLineTotalsWithCoupon(lines, { type: "flat", value: 30, serviceIds: [101, 102] });
    expect(totals.subtotal).toBe(400);
    expect(totals.discountAmount).toBe(30);
    expect(totals.taxAmount).toBe(45);
    expect(totals.total).toBe(415);

    const existingInvoices: ClientInvoice[] = [
      {
        id: "INV-1",
        clientId: "CL-1",
        clientName: "Alice",
        currency: "$",
        lineItems: lines,
        subtotal: 400,
        discountAmount: 0,
        couponCode: "FLAT30",
        couponDiscountAmount: 30,
        taxAmount: 45,
        total: 415,
        amountPaid: 0,
        createdAt: "2027-01-01",
        createdBy: "Staff",
        dueDate: "2027-01-10",
        status: "sent",
      },
    ];

    // Already used by CL-1 on non-void invoice
    expect(
      validateInvoiceCoupon({
        code: "FLAT30",
        organizationId: "ORG-1",
        clientId: "CL-1",
        currency: "$",
        lineItems: lines,
        invoices: existingInvoices,
        today: "2027-01-05",
      }).valid
    ).toBe(false);

    // Voided invoice frees up Once redemption
    existingInvoices[0].status = "void";
    expect(
      validateInvoiceCoupon({
        code: "FLAT30",
        organizationId: "ORG-1",
        clientId: "CL-1",
        currency: "$",
        lineItems: lines,
        invoices: existingInvoices,
        today: "2027-01-05",
      }).valid
    ).toBe(true);
  });
});
