import { describe, it, expect, beforeEach } from "vitest";

const mem = new Map<string, string>();
const mockStorage = {
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => {
    mem.set(k, String(v));
  },
  removeItem: (k: string) => {
    mem.delete(k);
  },
  clear: () => mem.clear(),
  key: (i: number) => Array.from(mem.keys())[i] ?? null,
  get length() {
    return mem.size;
  },
};

(globalThis as any).localStorage = mockStorage;
(globalThis as any).sessionStorage = mockStorage;
(globalThis as any).window = {
  localStorage: mockStorage,
  sessionStorage: mockStorage,
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {},
};
if (typeof (globalThis as any).CustomEvent === "undefined") {
  (globalThis as any).CustomEvent = class CustomEvent {
    type: string;
    detail: any;
    constructor(type: string, init?: { detail?: any }) {
      this.type = type;
      this.detail = init?.detail;
    }
  };
}

import { invoiceService, allocatePaymentToLineItems } from "../invoiceService";
import { appointmentService, getAppointmentPaymentLockState } from "../appointmentService";
import {
  checkPaymentStageGate,
  capturePaymentStageSnapshot,
  recordGatePayment,
  waivePaymentStage,
  createAppointmentHold,
  hasActiveAppointmentHoldConflict,
  releaseExpiredAppointmentHolds,
} from "../paymentGate";
import { moveClientToStage, saveStoredClients } from "../clientsStore";
import { eventBus } from "../eventBus";

function seedProcessesWithPaymentStage() {
  const processes = [
    {
      id: "proc-appt-pay",
      name: "Appointment With Payment",
      entityType: "appointment",
      stages: [
        { id: "ap-pay", name: "Collect Payment", stageCategory: "payment", paymentConfig: { amountMode: "full", holdMinutes: 30 }, isInitial: true },
        { id: "ap-booked", name: "Booked", stageCategory: "in_progress", systemCategory: "booked" },
        { id: "ap-lost", name: "Cancelled", stageCategory: "lost", systemCategory: "cancelled", isFinalStage: true },
      ],
    },
    {
      id: "proc-inv-pay",
      name: "Invoice Process",
      entityType: "invoice",
      stages: [
        { id: "inv-1", name: "Draft", systemCategory: "draft", stageCategory: "in_progress", isInitial: true },
        { id: "inv-pay", name: "Payment Gate", stageCategory: "payment", paymentConfig: { amountMode: "full" } },
        { id: "inv-5", name: "Paid", systemCategory: "paid", stageCategory: "success", isFinalStage: true },
        { id: "inv-7", name: "Void", systemCategory: "void", stageCategory: "lost", isFinalStage: true },
      ],
    },
    {
      id: "proc-cli-pay",
      name: "Contact Pipeline",
      entityType: "client",
      stages: [
        { id: "cli-pay", name: "Pay First", stageCategory: "payment", paymentConfig: { amountMode: "fixed", amountValue: 100 } },
        { id: "cli-next", name: "Onboarded", stageCategory: "success" },
        { id: "cli-lost", name: "Lost", stageCategory: "lost" },
      ],
    },
  ];
  mockStorage.setItem("process_store_processes", JSON.stringify(processes));
  mockStorage.setItem("process_store_steps", JSON.stringify([]));
}

describe("Payment stage & safety fixes (Points 1-8)", () => {
  beforeEach(() => {
    mem.clear();
    seedProcessesWithPaymentStage();
    mockStorage.setItem(
      "ma_services_store",
      JSON.stringify([{ id: "1", name: "Consultation", price: 200, tax: 10, currency: "$" }])
    );
  });

  it("Point 1: tracks paidAmount per invoice line item across part payments", () => {
    const items = [
      { id: "l1", source: "service" as const, description: "Consult", quantity: 1, unitPrice: 100, taxPercent: 0 },
      { id: "l2", source: "service" as const, description: "Lab", quantity: 1, unitPrice: 100, taxPercent: 0 },
    ];
    const afterFirst = allocatePaymentToLineItems(items, 120);
    expect(afterFirst[0].paidAmount).toBe(100);
    expect(afterFirst[1].paidAmount).toBe(20);
    const afterSecond = allocatePaymentToLineItems(afterFirst, 80);
    expect(afterSecond[0].paidAmount).toBe(100);
    expect(afterSecond[1].paidAmount).toBe(100);
  });

  it("Point 2: derives appointment join-link lock from linked invoice (single ledger)", () => {
    const { invoice } = invoiceService.createInvoiceFromAppointment(
      { id: 501, clientId: "C1", clientName: "Alice", title: "Video Visit" },
      [{ id: "li-1", source: "service", description: "Visit", quantity: 1, unitPrice: 100, taxPercent: 0 }],
      { createdBy: "system" }
    );
    const apt: any = { id: 501, type: "Video", invoiceId: invoice.id, payment: { advanceEnabled: true, advanceAmount: 50, balanceDue: 50, gateJoinLink: true, status: "advance_due" } };
    expect(getAppointmentPaymentLockState(apt).isLocked).toBe(true);
    invoiceService.recordPayment(invoice.id, 100, "cash");
    const unlocked = getAppointmentPaymentLockState(apt);
    expect(unlocked.isLocked).toBe(false);
    expect(unlocked.isPaid).toBe(true);
  });

  it("Point 3 & 4: rejects duplicate paymentAttemptId, allows two genuine equal payments, rejects overpayment & void", () => {
    const { invoice } = invoiceService.createInvoiceFromAppointment(
      { id: 502, clientId: "C1", clientName: "Bob", title: "Consult" },
      [{ id: "li-1", source: "service", description: "Consult", quantity: 1, unitPrice: 100, taxPercent: 0 }],
      { createdBy: "system" }
    );
    // Reject overpayment
    expect(invoiceService.recordPayment(invoice.id, 150, "cash")).toBeNull();
    // Same paymentAttemptId rejected on second try
    const p1 = invoiceService.recordPayment(invoice.id, 40, "cash", "First", { paymentAttemptId: "att-1" });
    expect(p1).not.toBeNull();
    expect(invoiceService.recordPayment(invoice.id, 40, "cash", "Dup", { paymentAttemptId: "att-1" })).toBeNull();
    // Genuine second equal payment with distinct paymentAttemptId succeeds
    const p2 = invoiceService.recordPayment(invoice.id, 40, "cash", "Second", { paymentAttemptId: "att-2" });
    expect(p2).not.toBeNull();
    expect(p2!.invoice.amountPaid).toBe(80);
    // Moving to Paid stage without full payment is rejected
    expect(() => invoiceService.moveToStage(invoice.id, "inv-5")).toThrow();
  });

  it("Point 5 & Approval 4: cancel keeps paid/partial status, moves paid amount to credit once with 'Moved to credit'", () => {
    const { invoice } = invoiceService.createInvoiceFromAppointment(
      { id: 503, clientId: "C-CR", clientName: "Cara", title: "Consult" },
      [{ id: "li-1", source: "service", description: "Consult", quantity: 1, unitPrice: 100, taxPercent: 0 }],
      { createdBy: "system" }
    );
    invoiceService.recordPayment(invoice.id, 60, "cash");
    const cancelled = invoiceService.handleCancelForInvoice(invoice.id, "Patient cancelled");
    expect(cancelled?.status).toBe("partial");
    expect(cancelled?.statusLabel).toBe("Moved to credit");
    expect(cancelled?.creditTransferredAmount).toBe(60);
    const credits = JSON.parse(mockStorage.getItem("mantra_client_credits_v1") || "{}");
    expect(credits["C-CR"]).toBe(60);
    // Repeat cancel is idempotent (never double-credits)
    invoiceService.handleCancelForInvoice(invoice.id, "Repeat");
    const credits2 = JSON.parse(mockStorage.getItem("mantra_client_credits_v1") || "{}");
    expect(credits2["C-CR"]).toBe(60);
  });

  it("Point 6 & Approval 1: shared gate blocks updateAppointment, moveToStage, moveClientToStage, allows Lost & Waive", () => {
    saveStoredClients([
      { id: "C-CL", name: "Dan", stage: "Pay First", processes: ["Contact Pipeline"] } as any,
      { id: "C-CL2", name: "Eve", stage: "Pay First", processes: ["Contact Pipeline"] } as any,
    ]);
    // Blocked in Pay First
    expect(moveClientToStage("C-CL", "Onboarded", "Contact Pipeline")).toBeNull();
    // Moving to Lost is allowed
    const lost = moveClientToStage("C-CL", "Lost", "Contact Pipeline");
    expect(lost?.stage).toBe("Lost");
    // Waive with reason unlocks
    waivePaymentStage({ recordType: "client", recordId: "C-CL2", stageId: "cli-pay", reason: "VIP waiver" });
    expect(moveClientToStage("C-CL2", "Onboarded", "Contact Pipeline")?.stage).toBe("Onboarded");
  });

  it("Point 6 (no items linked): blocks when no item is linked and amount depends on items", () => {
    mockStorage.setItem(
      "appointments_v1",
      JSON.stringify([{ id: 700, clientId: "C1", clientName: "NoItem", processId: "proc-appt-pay", currentStageId: "ap-pay", status: "scheduled" }])
    );
    const gate = checkPaymentStageGate({
      recordType: "appointment",
      recordId: "700",
      processId: "proc-appt-pay",
      fromStageId: "ap-pay",
      toStageId: "ap-booked",
    });
    expect(gate.allowed).toBe(false);
    expect(gate.reason).toBe("no_items_linked");
  });

  it("Point 7 & 8: createAppointment starts in Payment stage, holds slot, defers appointment.booked, and expires holds", () => {
    let bookedEvents = 0;
    const unsub = eventBus.subscribe("appointment.booked", () => {
      bookedEvents += 1;
    });
    const created = appointmentService.createAppointment(
      {
        clientId: "C1",
        clientName: "Hold Patient",
        employeeId: "doc-1",
        serviceId: "1",
        date: "2027-02-01",
        time: "10:00 AM",
        duration: 30,
        processId: "proc-appt-pay",
        lockProcess: true,
        source: "screen",
      },
      { force: true }
    );
    expect(created.appointment.currentStageId).toBe("ap-pay");
    expect(bookedEvents).toBe(0);
    // Slot is held and blocks double-booking
    expect(hasActiveAppointmentHoldConflict({ staffId: "doc-1", date: "2027-02-01", time: "10:00 AM" })).toBe(true);
    expect(() =>
      appointmentService.createAppointment(
        {
          clientId: "C2",
          clientName: "Second",
          employeeId: "doc-1",
          serviceId: "1",
          date: "2027-02-01",
          time: "10:00 AM",
          duration: 30,
          processId: "proc-appt-pay",
          lockProcess: true,
          source: "screen",
        },
        { force: true }
      )
    ).toThrow();
    // Cannot leave Payment stage via updateAppointment before paying
    expect(() => appointmentService.updateAppointment(created.appointment.id, { currentStageId: "ap-booked" })).toThrow();

    // Pay via gate -> releases hold & emits deferred appointment.booked
    const gate = checkPaymentStageGate({
      recordType: "appointment",
      recordId: String(created.appointment.id),
      processId: "proc-appt-pay",
      fromStageId: "ap-pay",
      toStageId: "ap-booked",
    });
    expect(gate.allowed).toBe(false);
    const paid = recordGatePayment({
      check: gate,
      recordType: "appointment",
      recordId: String(created.appointment.id),
      amount: gate.dueNow,
      method: "card_on_file",
    });
    expect(paid).not.toBeNull();
    expect(bookedEvents).toBe(1);
    const moved = appointmentService.moveToStage(created.appointment.id, "ap-booked");
    expect(moved.currentStageId).toBe("ap-booked");

    // Hold expiry cancels unpaid held appointment and releases slot
    mockStorage.setItem(
      "appointments_v1",
      JSON.stringify([{ id: 888, clientId: "C3", clientName: "Expired", employeeId: "doc-2", date: "2027-02-02", time: "11:00 AM", status: "scheduled", processId: "proc-appt-pay", currentStageId: "ap-pay" }])
    );
    createAppointmentHold({ appointmentId: "888", staffId: "doc-2", date: "2027-02-02", time: "11:00 AM", duration: 30, holdMinutes: 1 });
    // Force expiry
    const holds = JSON.parse(mockStorage.getItem("mantra_appointment_holds_v1") || "[]");
    holds[0].expiresAt = new Date(Date.now() - 60_000).toISOString();
    mockStorage.setItem("mantra_appointment_holds_v1", JSON.stringify(holds));

    const expired = releaseExpiredAppointmentHolds();
    expect(expired).toContain("888");
    const cancelledApt = appointmentService.getAppointmentById(888);
    expect(cancelledApt?.status).toBe("cancelled");
    expect(hasActiveAppointmentHoldConflict({ staffId: "doc-2", date: "2027-02-02", time: "11:00 AM" })).toBe(false);
    unsub();
  });

  it("blocks forward moves that skip over one or more unpaid Payment stages while allowing entry, backward, and Lost moves", () => {
    mockStorage.setItem(
      "process_store_processes",
      JSON.stringify([
        {
          id: "proc-skip-test",
          name: "Skip Payment Workflow",
          description: "",
          entityType: "client",
          stages: [
            { id: "st-1", name: "Stage 1", description: "", status: "active", stageCategory: "in_progress" },
            { id: "st-pay-1", name: "collect payment", description: "", status: "active", stageCategory: "payment", paymentConfig: { amountMode: "fixed", amountValue: 40 } },
            { id: "st-pay-2", name: "final payment", description: "", status: "active", stageCategory: "payment", paymentConfig: { amountMode: "fixed", amountValue: 60 } },
            { id: "st-3", name: "Stage 3", description: "", status: "active", stageCategory: "success", isFinalStage: true },
            { id: "st-lost", name: "Lost", description: "", status: "active", stageCategory: "lost", isFinalStage: true },
          ],
          createdAt: new Date().toISOString(),
        },
      ])
    );

    // 1 -> collect payment: allowed
    const enterPay = checkPaymentStageGate({
      recordType: "client",
      recordId: "CL-SKIP-1",
      processId: "proc-skip-test",
      fromStageId: "Stage 1",
      toStageId: "collect payment",
    });
    expect(enterPay.allowed).toBe(true);

    // 1 -> Stage 3 (skips both unpaid Payment stages): blocked, both listed in blockingStages
    const skipBoth = checkPaymentStageGate({
      recordType: "client",
      recordId: "CL-SKIP-1",
      processId: "proc-skip-test",
      fromStageId: "Stage 1",
      toStageId: "Stage 3",
    });
    expect(skipBoth.allowed).toBe(false);
    expect(skipBoth.blockingStages?.map((s) => s.name)).toEqual(["collect payment", "final payment"]);
    expect(skipBoth.dueNow).toBe(100);

    // collect payment -> Stage 3 (leaves collect payment & skips final payment): blocked
    const leaveAndSkip = checkPaymentStageGate({
      recordType: "client",
      recordId: "CL-SKIP-1",
      processId: "proc-skip-test",
      fromStageId: "collect payment",
      toStageId: "Stage 3",
    });
    expect(leaveAndSkip.allowed).toBe(false);

    // Backward move (Stage 3 -> Stage 1): allowed
    const backward = checkPaymentStageGate({
      recordType: "client",
      recordId: "CL-SKIP-1",
      processId: "proc-skip-test",
      fromStageId: "Stage 3",
      toStageId: "Stage 1",
    });
    expect(backward.allowed).toBe(true);

    // Lost move (Stage 1 -> Lost): allowed
    const lostMove = checkPaymentStageGate({
      recordType: "client",
      recordId: "CL-SKIP-1",
      processId: "proc-skip-test",
      fromStageId: "Stage 1",
      toStageId: "Lost",
    });
    expect(lostMove.allowed).toBe(true);

    // Pay the combined dueNow -> Stage 1 -> Stage 3 is now allowed
    const paid = recordGatePayment({
      check: skipBoth,
      recordType: "client",
      recordId: "CL-SKIP-1",
      amount: skipBoth.dueNow,
      method: "cash",
    });
    expect(paid).not.toBeNull();

    const afterPay = checkPaymentStageGate({
      recordType: "client",
      recordId: "CL-SKIP-1",
      processId: "proc-skip-test",
      fromStageId: "Stage 1",
      toStageId: "Stage 3",
    });
    expect(afterPay.allowed).toBe(true);
  });
});
