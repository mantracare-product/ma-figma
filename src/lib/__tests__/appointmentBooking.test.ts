import { describe, it, expect } from "vitest";
import {
  computePaymentSummary,
  getDefaultAdvancePercent,
  getModeAvailability,
  getPaymentStatus,
  resolveModeForService,
  validateBookingDraft,
  buildPaymentRecord,
  type BookingDraft,
} from "../appointmentBooking";
import type { Service } from "../servicesStore";

const svc = (o: Partial<Service>): Service => ({ id: 1, name: "S", description: "", duration: 30, price: 100, currency: "USD", isActive: true, ...o } as Service);

describe("session mode availability", () => {
  it("disables everything until a service is chosen", () => {
    const s = getModeAvailability(null);
    expect(s.every((m) => !m.enabled && m.reason === "Select a service first")).toBe(true);
  });
  it("blocks a mode the service does not offer, with a reason", () => {
    const s = getModeAvailability(svc({ deliveryModes: ["video"] }));
    expect(s.find((m) => m.mode === "in-person")).toMatchObject({ enabled: false, reason: "Not available for this service" });
    expect(s.find((m) => m.mode === "online")?.enabled).toBe(true);
  });
  it("preselects the only offered mode", () => {
    expect(resolveModeForService(svc({ deliveryModes: ["inPerson"] }), "")).toBe("in-person");
    expect(resolveModeForService(svc({ deliveryModes: ["inPerson", "video"] }), "")).toBe("");
    expect(resolveModeForService(svc({ deliveryModes: ["inPerson", "video"] }), "online")).toBe("online");
  });
});

describe("advance payment", () => {
  it("computes advance and balance", () => {
    const r = computePaymentSummary(svc({ price: 200 }), true, 25);
    expect(r).toMatchObject({ total: 200, advanceAmount: 50, balanceDue: 150 });
  });
  it("treats price 0 as free", () => {
    expect(computePaymentSummary(svc({ price: 0 }), true, 50).isFree).toBe(true);
  });
  it("defaults percent from the service deposit", () => {
    expect(getDefaultAdvancePercent(svc({ isPrepaid: true, prepaidDepositType: "full" }))).toBe(100);
    expect(getDefaultAdvancePercent(svc({ price: 200, isPrepaid: true, prepaidDepositType: "deposit", prepaidDepositAmount: 50 }))).toBe(25);
  });
  it("builds a record and derives status", () => {
    const rec = buildPaymentRecord(svc({ price: 100 }), { advanceEnabled: true, percent: 30, gateJoinLink: true });
    expect(rec).toMatchObject({ status: "advance_due", advanceAmount: 30, balanceDue: 70, gateJoinLink: true });
    expect(getPaymentStatus({ payment: rec } as any)).toBe("advance_due");
    expect(getPaymentStatus({ payment: { ...rec, advancePaidAt: "x" } } as any)).toBe("advance_paid");
    expect(getPaymentStatus({ payment: { ...rec, advancePaidAt: "x" }, status: "completed" } as any)).toBe("balance_due");
  });
  it("only gates the join link when advance is on", () => {
    expect(buildPaymentRecord(svc({}), { advanceEnabled: false, percent: 30, gateJoinLink: true }).gateJoinLink).toBe(false);
  });
});

describe("validation", () => {
  const base: BookingDraft = { workflowId: "w", title: "t", clientName: "c", employeeId: "", serviceId: 1, mode: "online", channelProviderId: "zoom", channelAccountId: "a", date: "2026-12-20", time: "10:00", advanceEnabled: false, advancePercent: 25, gateJoinLink: true };
  it("accepts a complete online booking", () => {
    expect(validateBookingDraft(base, svc({ deliveryModes: ["video"] }))).toEqual({});
  });
  it("requires channel/account for online and location for in-person", () => {
    expect(validateBookingDraft({ ...base, channelProviderId: "" }, svc({}))).toHaveProperty("channel");
    expect(validateBookingDraft({ ...base, mode: "in-person" }, svc({}))).toHaveProperty("location");
  });
  it("rejects a mode the service does not offer and bad percentages", () => {
    expect(validateBookingDraft({ ...base, mode: "in-person", locationId: "l" }, svc({ deliveryModes: ["video"] }))).toHaveProperty("mode");
    expect(validateBookingDraft({ ...base, advanceEnabled: true, advancePercent: 150 }, svc({}))).toHaveProperty("advancePercent");
  });
});
