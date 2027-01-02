import { getStoredProcesses, DEFAULT_ENTITY_PROCESSES, type Stage, type Process } from "./useProcessStore";
import { getClaimWorkflows } from "./claimWorkflows";
import { getStoredServices, type Service } from "./servicesStore";
import { getLinkedServicesForProcess, getLinkedServicesForClientOrEncounters } from "./processServicesStore";
import { invoiceService, lineItemGrossTotal } from "./invoiceService";
import { getStoredClaims, type Claim } from "./claimsStore";
import { claimAmounts } from "./claimAmounts";
import { getEncounters } from "./encountersStore";
import { getStoredTasks } from "./tasksStore";
import { getStoredClients } from "./clientsStore";
import { eventBus } from "./eventBus";
import type { ClientInvoice, InvoiceLineItem, Payment } from "../app/types/invoiceTypes";

export type PaymentGateEntityType = "appointment" | "encounter" | "client" | "invoice" | "claim" | "task";

export interface PaymentGateItemLine {
  id: string;
  description: string;
  quantity: number;
  price: number;
  tax: number;
  total: number;
  alreadyPaid: number;
  dueNow: number;
  serviceId?: string;
}

export interface PaymentStageSnapshot {
  key: string;
  recordType: PaymentGateEntityType;
  recordId: string;
  stageId: string;
  items: PaymentGateItemLine[];
  capturedAt: string;
}

export interface PaymentGateWaiver {
  key: string;
  recordType: PaymentGateEntityType;
  recordId: string;
  stageId: string;
  reason: string;
  waivedAt: string;
  waivedBy?: string;
}

export interface PaymentGateCheckResult {
  allowed: boolean;
  reason?: "payment_required" | "no_items_linked";
  message?: string;
  fromStage?: Stage;
  toStage?: Stage;
  blockingStages?: Stage[];
  items: PaymentGateItemLine[];
  totalAmount: number;
  alreadyPaidAmount: number;
  requiredAmount: number;
  dueNow: number;
  invoiceId?: string;
  clientId?: string;
  clientName?: string;
  appointmentId?: string;
  processId?: string;
  processName?: string;
  stageId?: string;
  currency: string;
}

export interface AppointmentSlotHold {
  appointmentId: string;
  staffId?: string;
  date: string;
  time: string;
  duration: number;
  expiresAt: string;
  createdAt: string;
}

const SNAPSHOTS_KEY = "mantra_payment_stage_snapshots_v1";
const WAIVERS_KEY = "mantra_payment_stage_waivers_v1";
const HOLDS_KEY = "mantra_appointment_holds_v1";
const APPOINTMENTS_KEY = "appointments_v1";

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function snapshotKey(recordType: PaymentGateEntityType, recordId: string, stageId: string) {
  return `${recordType}:${recordId}:${stageId}`;
}

export function findWorkflowAndStage(
  recordType: PaymentGateEntityType,
  processId?: string,
  stageIdOrName?: string
): { process?: Process; stage?: Stage } {
  if (!stageIdOrName) return {};
  const processes = recordType === "claim" ? (getClaimWorkflows() as unknown as Process[]) : getStoredProcesses();
  const proc =
    (processId && processes.find((p) => p.id === processId || p.name === processId)) ||
    processes.find((p) => p.entityType === (recordType === "client" ? "client" : recordType)) ||
    (DEFAULT_ENTITY_PROCESSES as any)[recordType];

  const searchIn = proc ? [proc, ...processes] : processes;
  for (const p of searchIn) {
    const st = p?.stages?.find(
      (s: Stage) =>
        s.id === stageIdOrName ||
        s.name.toLowerCase() === String(stageIdOrName).toLowerCase()
    );
    if (st) return { process: p, stage: st };
  }
  return { process: proc };
}

function serviceToGateLine(svc: Service): PaymentGateItemLine {
  const price = round2(svc.price || 0);
  const taxPct = Number(svc.tax || 0);
  const tax = round2((price * taxPct) / 100);
  const total = round2(price + tax);
  return {
    id: `svc-${svc.id}`,
    description: svc.name,
    quantity: 1,
    price,
    tax,
    total,
    alreadyPaid: 0,
    dueNow: total,
    serviceId: svc.id,
  };
}

function invoiceToGateLines(inv: ClientInvoice): PaymentGateItemLine[] {
  const items = inv.lineItems || [];
  if (items.length === 0 && inv.total > 0) {
    const paid = round2(inv.amountPaid || 0);
    return [{
      id: `inv-${inv.id}`,
      description: inv.appointmentTitle || `Invoice ${inv.id}`,
      quantity: 1,
      price: round2(inv.subtotal || inv.total),
      tax: round2(inv.taxAmount || 0),
      total: round2(inv.total),
      alreadyPaid: paid,
      dueNow: Math.max(0, round2(inv.total - paid)),
    }];
  }
  // Account for invoice-level discount proportionally
  const grossSum = items.reduce((s, li) => s + lineItemGrossTotal(li), 0);
  const ratio = grossSum > 0 && inv.total < grossSum ? inv.total / grossSum : 1;
  return items.map((li) => {
    const sub = round2((Number(li.unitPrice) || 0) * (Number(li.quantity) || 1) - (Number(li.discountAmount) || 0));
    const taxAmt = round2((sub * (Number(li.taxPercent) || 0)) / 100);
    const total = round2((sub + taxAmt) * ratio);
    const paid = Math.min(total, round2(li.paidAmount || 0));
    return {
      id: li.id,
      description: li.description,
      quantity: li.quantity || 1,
      price: round2(li.unitPrice || 0),
      tax: round2(taxAmt * ratio),
      total,
      alreadyPaid: paid,
      dueNow: Math.max(0, round2(total - paid)),
      serviceId: li.serviceId,
    };
  });
}

function findLinkedInvoice(recordType: PaymentGateEntityType, recordId: string): ClientInvoice | undefined {
  const invoices = invoiceService.getInvoices().filter((i) => i.status !== "void");
  if (recordType === "invoice") {
    return invoices.find((i) => i.id === recordId || i.invoiceNumber === recordId);
  }
  if (recordType === "appointment") {
    return invoices.find((i) => i.appointmentId && String(i.appointmentId) === String(recordId));
  }
  if (recordType === "claim") {
    const claim = getStoredClaims().find((c) => c.id === recordId);
    if (claim?.invoiceId) {
      const byId = invoices.find((i) => i.id === claim.invoiceId);
      if (byId) return byId;
    }
    if (claim?.appointmentId) {
      const byAppt = invoices.find((i) => i.appointmentId && String(i.appointmentId) === String(claim.appointmentId));
      if (byAppt) return byAppt;
    }
    return invoices.find((i) => Array.isArray(i.claimIds) && i.claimIds.includes(recordId));
  }
  if (recordType === "encounter") {
    const enc = getEncounters().find((e) => e.id === recordId);
    if (enc?.appointmentId) {
      const byAppt = invoices.find((i) => i.appointmentId && String(i.appointmentId) === String(enc.appointmentId));
      if (byAppt) return byAppt;
    }
    return invoices.find((i) => i.lineItems.some((l) => l.encounterId === recordId));
  }
  return invoices.find(
    (i) =>
      (i as any).recordId === recordId ||
      (recordType === "client" && String(i.clientId) === String(recordId))
  );
}

export function resolveRecordContext(recordType: PaymentGateEntityType, recordId: string): {
  clientId?: string;
  clientName?: string;
  appointmentId?: string;
  currency: string;
  items: PaymentGateItemLine[];
  invoice?: ClientInvoice;
  isZeroAfterDiscount?: boolean;
} {
  const allServices = getStoredServices();
  const inv = findLinkedInvoice(recordType, recordId);

  if (recordType === "invoice" && inv) {
    return {
      clientId: inv.clientId,
      clientName: inv.clientName,
      appointmentId: inv.appointmentId,
      currency: inv.currency || "$",
      items: invoiceToGateLines(inv),
      invoice: inv,
      isZeroAfterDiscount: round2(inv.total) <= 0,
    };
  }

  if (recordType === "claim") {
    const claim = getStoredClaims().find((c) => c.id === recordId);
    const patientShare = claim
      ? round2(claim.patientResponsibility ?? claimAmounts(claim, []).patientPays)
      : 0;
    const paidOnInv = inv ? round2(inv.amountPaid || 0) : 0;
    const dueNow = Math.max(0, round2(patientShare - paidOnInv));
    const items: PaymentGateItemLine[] =
      patientShare > 0
        ? [{
            id: `clm-share-${recordId}`,
            description: `Patient share (${claim?.claimNumber || recordId})`,
            quantity: 1,
            price: patientShare,
            tax: 0,
            total: patientShare,
            alreadyPaid: Math.min(patientShare, paidOnInv),
            dueNow,
          }]
        : [];
    return {
      clientId: claim?.clientId || claim?.patientId,
      clientName: claim?.patientName,
      appointmentId: claim?.appointmentId ? String(claim.appointmentId) : undefined,
      currency: inv?.currency || "$",
      items,
      invoice: inv,
      isZeroAfterDiscount: patientShare <= 0,
    };
  }

  if (recordType === "appointment") {
    const appts = readJson<any[]>(APPOINTMENTS_KEY, []);
    const apt = appts.find((a) => String(a.id) === String(recordId));
    if (inv) {
      return {
        clientId: inv.clientId || apt?.clientId,
        clientName: inv.clientName || apt?.clientName,
        appointmentId: String(recordId),
        currency: inv.currency || "$",
        items: invoiceToGateLines(inv),
        invoice: inv,
        isZeroAfterDiscount: round2(inv.total) <= 0,
      };
    }
    const items: PaymentGateItemLine[] = [];
    if (apt?.serviceId) {
      const svc = allServices.find((s) => String(s.id) === String(apt.serviceId));
      if (svc) items.push(serviceToGateLine(svc));
    }
    return {
      clientId: apt?.clientId,
      clientName: apt?.clientName,
      appointmentId: String(recordId),
      currency: "$",
      items,
    };
  }

  if (recordType === "encounter") {
    const enc = getEncounters().find((e) => e.id === recordId);
    if (inv) {
      return {
        clientId: inv.clientId || enc?.clientId,
        clientName: inv.clientName || enc?.clientName,
        appointmentId: enc?.appointmentId ? String(enc.appointmentId) : inv.appointmentId,
        currency: inv.currency || "$",
        items: invoiceToGateLines(inv),
        invoice: inv,
        isZeroAfterDiscount: round2(inv.total) <= 0,
      };
    }
    const items: PaymentGateItemLine[] = (enc?.lines || []).map((l) => {
      const sub = round2((Number(l.unitPrice) || 0) * (Number(l.units) || 1));
      return {
        id: l.id,
        description: l.description,
        quantity: l.units || 1,
        price: round2(l.unitPrice || 0),
        tax: 0,
        total: sub,
        alreadyPaid: 0,
        dueNow: sub,
        serviceId: l.serviceId,
      };
    });
    return {
      clientId: enc?.clientId,
      clientName: enc?.clientName,
      appointmentId: enc?.appointmentId ? String(enc.appointmentId) : undefined,
      currency: "$",
      items,
    };
  }

  if (recordType === "task") {
    const task = getStoredTasks().find((t) => t.id === recordId) as any;
    if (inv) {
      return {
        clientId: inv.clientId || task?.clientId,
        clientName: inv.clientName || task?.clientName,
        currency: inv.currency || "$",
        items: invoiceToGateLines(inv),
        invoice: inv,
        isZeroAfterDiscount: round2(inv.total) <= 0,
      };
    }
    const linkedIds: string[] = Array.isArray(task?.linkedServiceIds)
      ? task.linkedServiceIds
      : task?.serviceId
      ? [String(task.serviceId)]
      : [];
    const items = linkedIds
      .map((sid) => allServices.find((s) => String(s.id) === String(sid)))
      .filter((s): s is Service => Boolean(s))
      .map(serviceToGateLine);
    if (items.length === 0) {
      const procLinked = getLinkedServicesForProcess(recordId);
      procLinked.forEach((s) => items.push(serviceToGateLine(s)));
    }
    return {
      clientId: task?.clientId,
      clientName: task?.clientName,
      currency: "$",
      items,
    };
  }

  // Contact / Deal ("client")
  const clients = getStoredClients();
  const client = clients.find((c) => String(c.id) === String(recordId));
  const linkedSvcs = getLinkedServicesForProcess(recordId);
  const items =
    linkedSvcs.length > 0
      ? linkedSvcs.map(serviceToGateLine)
      : getLinkedServicesForClientOrEncounters(recordId).map(serviceToGateLine);
  if (inv && items.length === 0) {
    return {
      clientId: String(recordId),
      clientName: client?.name || inv.clientName,
      currency: inv.currency || "$",
      items: invoiceToGateLines(inv),
      invoice: inv,
      isZeroAfterDiscount: round2(inv.total) <= 0,
    };
  }
  if (inv && items.length > 0) {
    // Reconcile paid amounts from existing invoice
    const invLines = invoiceToGateLines(inv);
    const merged = items.map((it) => {
      const match = invLines.find((il) => il.serviceId && il.serviceId === it.serviceId);
      if (!match) return it;
      return { ...it, alreadyPaid: match.alreadyPaid, dueNow: Math.max(0, round2(it.total - match.alreadyPaid)) };
    });
    return {
      clientId: String(recordId),
      clientName: client?.name,
      currency: inv.currency || "$",
      items: merged,
      invoice: inv,
    };
  }
  return {
    clientId: String(recordId),
    clientName: client?.name,
    currency: "$",
    items,
    invoice: inv,
  };
}

export function capturePaymentStageSnapshot(
  recordType: PaymentGateEntityType,
  recordId: string,
  stageId: string
): PaymentStageSnapshot {
  const key = snapshotKey(recordType, recordId, stageId);
  const all = readJson<Record<string, PaymentStageSnapshot>>(SNAPSHOTS_KEY, {});
  if (all[key]) return all[key];
  const ctx = resolveRecordContext(recordType, recordId);
  const snap: PaymentStageSnapshot = {
    key,
    recordType,
    recordId,
    stageId,
    items: ctx.items,
    capturedAt: new Date().toISOString(),
  };
  all[key] = snap;
  writeJson(SNAPSHOTS_KEY, all);
  return snap;
}

export function waivePaymentStage(input: {
  recordType: PaymentGateEntityType;
  recordId: string;
  stageId: string;
  reason: string;
  waivedBy?: string;
}): PaymentGateWaiver {
  const key = snapshotKey(input.recordType, input.recordId, input.stageId);
  const all = readJson<Record<string, PaymentGateWaiver>>(WAIVERS_KEY, {});
  const waiver: PaymentGateWaiver = {
    key,
    recordType: input.recordType,
    recordId: input.recordId,
    stageId: input.stageId,
    reason: input.reason.trim(),
    waivedAt: new Date().toISOString(),
    waivedBy: input.waivedBy || "Staff",
  };
  all[key] = waiver;
  writeJson(WAIVERS_KEY, all);
  return waiver;
}

export function getPaymentStageWaiver(
  recordType: PaymentGateEntityType,
  recordId: string,
  stageId: string
): PaymentGateWaiver | undefined {
  const key = snapshotKey(recordType, recordId, stageId);
  const all = readJson<Record<string, PaymentGateWaiver>>(WAIVERS_KEY, {});
  return all[key];
}

/**
 * Shared gate check called by EVERY stage-move path.
 * Blocks leaving a Payment stage unless the required amount is paid (or waived with a reason),
 * while allowing moves to Lost stages, cancel, waived/bill_after_visit, or zero total after discount.
 */
export function checkPaymentStageGate(params: {
  recordType: PaymentGateEntityType;
  recordId: string;
  processId?: string;
  fromStageId?: string;
  toStageId?: string;
  targetStageCategory?: string;
  targetStageName?: string;
  isCancel?: boolean;
  paymentRequirement?: string;
}): PaymentGateCheckResult {
  const emptyPass: PaymentGateCheckResult = {
    allowed: true,
    items: [],
    totalAmount: 0,
    alreadyPaidAmount: 0,
    requiredAmount: 0,
    dueNow: 0,
    currency: "$",
  };

  if (params.isCancel || !params.fromStageId) return emptyPass;
  if (params.fromStageId === params.toStageId) return emptyPass;

  const { process: proc, stage: fromStage } = findWorkflowAndStage(
    params.recordType,
    params.processId,
    params.fromStageId
  );
  if (!fromStage) return emptyPass;

  const toStage = params.toStageId
    ? findWorkflowAndStage(params.recordType, params.processId || proc?.id, params.toStageId).stage
    : undefined;

  // Moves to a Lost stage or Cancel are always allowed
  const targetCat = toStage?.stageCategory || params.targetStageCategory;
  const targetName = toStage?.name || params.targetStageName || "";
  if (targetCat === "lost" || /\b(cancel|cancelled|lost|no.?show)\b/i.test(targetName)) {
    return { ...emptyPass, fromStage, toStage, processId: proc?.id || params.processId, processName: proc?.name };
  }

  // Exempt payment requirements
  if (params.paymentRequirement === "waived" || params.paymentRequirement === "bill_after_visit") {
    return { ...emptyPass, fromStage, toStage, processId: proc?.id || params.processId, processName: proc?.name };
  }

  // Determine all Payment stages from current up to (not including) target on forward moves
  let stagesToCheck: Stage[] = [];
  if (proc?.stages && toStage) {
    const fromIdx = proc.stages.findIndex((s) => s.id === fromStage.id);
    const toIdx = proc.stages.findIndex((s) => s.id === toStage.id);
    if (fromIdx >= 0 && toIdx >= 0) {
      if (toIdx < fromIdx) {
        // Backward moves are always allowed
        return { ...emptyPass, fromStage, toStage, processId: proc.id, processName: proc.name };
      }
      stagesToCheck = proc.stages.slice(fromIdx, toIdx).filter((s) => s.stageCategory === "payment");
    } else if (fromStage.stageCategory === "payment") {
      stagesToCheck = [fromStage];
    }
  } else if (fromStage.stageCategory === "payment") {
    stagesToCheck = [fromStage];
  }

  if (stagesToCheck.length === 0) {
    return { ...emptyPass, fromStage, toStage, processId: proc?.id || params.processId, processName: proc?.name };
  }

  // Filter out stages that have already been waived with a reason
  const unwaivedStages = stagesToCheck.filter(
    (st) => !getPaymentStageWaiver(params.recordType, params.recordId, st.id)
  );
  if (unwaivedStages.length === 0) {
    return { ...emptyPass, fromStage, toStage, processId: proc?.id || params.processId, processName: proc?.name };
  }

  const ctx = resolveRecordContext(params.recordType, params.recordId);
  const snapshots = readJson<Record<string, PaymentStageSnapshot>>(SNAPSHOTS_KEY, {});
  const primaryStage = unwaivedStages[0];
  const snap = snapshots[snapshotKey(params.recordType, params.recordId, primaryStage.id)];

  // Use snapshot prices when available, reconciled with latest alreadyPaid from live invoice/context
  const liveItems = ctx.items;
  const items: PaymentGateItemLine[] =
    snap && snap.items.length > 0
      ? snap.items.map((si) => {
          const live = liveItems.find((li) => li.id === si.id || (si.serviceId && li.serviceId === si.serviceId));
          const alreadyPaid = live ? live.alreadyPaid : si.alreadyPaid;
          return {
            ...si,
            alreadyPaid,
            dueNow: Math.max(0, round2(si.total - alreadyPaid)),
          };
        })
      : liveItems;

  const totalAmount = round2(items.reduce((s, it) => s + it.total, 0));
  const alreadyPaidAmount = round2(
    ctx.invoice
      ? Math.max(ctx.invoice.amountPaid || 0, items.reduce((s, it) => s + it.alreadyPaid, 0))
      : items.reduce((s, it) => s + it.alreadyPaid, 0)
  );

  // Zero total after discount/coupon is exempt
  if (ctx.isZeroAfterDiscount || (items.length > 0 && totalAmount <= 0)) {
    return {
      ...emptyPass,
      fromStage: primaryStage,
      toStage,
      items,
      invoiceId: ctx.invoice?.id,
      clientId: ctx.clientId,
      clientName: ctx.clientName,
      appointmentId: ctx.appointmentId,
      processId: proc?.id || params.processId,
      processName: proc?.name,
      stageId: primaryStage.id,
      currency: ctx.currency,
    };
  }

  // Evaluate each unwaived Payment stage
  const noItemsStages: Stage[] = [];
  const unpaidStages: Stage[] = [];
  let maxItemReq = 0;
  let sumFixedReq = 0;

  for (const st of unwaivedStages) {
    const cfg = st.paymentConfig || { amountMode: "full" };
    if (items.length === 0 && cfg.amountMode !== "fixed") {
      noItemsStages.push(st);
      continue;
    }
    let req = totalAmount;
    if (cfg.amountMode === "percent") {
      req = round2((totalAmount * (Number(cfg.amountValue) || 0)) / 100);
      maxItemReq = Math.max(maxItemReq, req);
    } else if (cfg.amountMode === "fixed") {
      req = round2(Number(cfg.amountValue) || 0);
      sumFixedReq = round2(sumFixedReq + req);
    } else {
      maxItemReq = Math.max(maxItemReq, req);
    }
    if (round2(req - alreadyPaidAmount) > 0.01) {
      unpaidStages.push(st);
    }
  }

  // Block if no item is linked and amount depends on items (never treat as 0)
  if (unpaidStages.length === 0 && noItemsStages.length > 0) {
    const st = noItemsStages[0];
    return {
      allowed: false,
      reason: "no_items_linked",
      message: `No products or services are linked to this ${params.recordType}. Add an item before ${st.id === fromStage.id ? `leaving "${st.name}"` : `skipping "${st.name}"`}.`,
      fromStage: st,
      toStage,
      blockingStages: noItemsStages,
      items: [],
      totalAmount: 0,
      alreadyPaidAmount: 0,
      requiredAmount: 0,
      dueNow: 0,
      invoiceId: ctx.invoice?.id,
      clientId: ctx.clientId,
      clientName: ctx.clientName,
      appointmentId: ctx.appointmentId,
      processId: proc?.id || params.processId,
      processName: proc?.name,
      stageId: st.id,
      currency: ctx.currency,
    };
  }

  const requiredAmount = maxItemReq > 0 ? Math.max(maxItemReq, sumFixedReq) : sumFixedReq;
  const dueNow = Math.max(0, round2(requiredAmount - alreadyPaidAmount));
  if (unpaidStages.length === 0 || dueNow <= 0.01) {
    return {
      allowed: true,
      fromStage: primaryStage,
      toStage,
      items,
      totalAmount,
      alreadyPaidAmount,
      requiredAmount,
      dueNow: 0,
      invoiceId: ctx.invoice?.id,
      clientId: ctx.clientId,
      clientName: ctx.clientName,
      appointmentId: ctx.appointmentId,
      processId: proc?.id || params.processId,
      processName: proc?.name,
      stageId: primaryStage.id,
      currency: ctx.currency,
    };
  }

  const firstUnpaid = unpaidStages[0];
  const stageListText = unpaidStages.map((s) => `"${s.name}"`).join(", ");
  const message =
    unpaidStages.length === 1
      ? `Payment of ${ctx.currency}${dueNow.toFixed(2)} is required before ${firstUnpaid.id === fromStage.id ? `leaving "${firstUnpaid.name}"` : `skipping "${firstUnpaid.name}"`}.`
      : `Payment of ${ctx.currency}${dueNow.toFixed(2)} is required for ${stageListText} before moving to "${toStage?.name || params.targetStageName || "next stage"}".`;

  return {
    allowed: false,
    reason: "payment_required",
    message,
    fromStage: firstUnpaid,
    toStage,
    blockingStages: unpaidStages,
    items,
    totalAmount,
    alreadyPaidAmount,
    requiredAmount,
    dueNow,
    invoiceId: ctx.invoice?.id,
    clientId: ctx.clientId,
    clientName: ctx.clientName,
    appointmentId: ctx.appointmentId,
    processId: proc?.id || params.processId,
    processName: proc?.name,
    stageId: firstUnpaid.id,
    currency: ctx.currency,
  };
}

export function ensureInvoiceForGate(check: PaymentGateCheckResult, recordType: PaymentGateEntityType, recordId: string): ClientInvoice {
  if (check.invoiceId) {
    const existing = invoiceService.getInvoices().find((i) => i.id === check.invoiceId && i.status !== "void");
    if (existing) return existing;
  }
  const lineItems: InvoiceLineItem[] =
    check.items.length > 0
      ? check.items.map((it) => ({
          id: it.id,
          source: it.serviceId ? "service" : "manual",
          serviceId: it.serviceId,
          description: it.description,
          quantity: it.quantity,
          unitPrice: it.price,
          taxPercent: it.price > 0 ? round2((it.tax / (it.price * it.quantity)) * 100) : 0,
        }))
      : [{
          id: `li-gate-${Date.now()}`,
          source: "manual",
          description: check.fromStage?.name || "Payment Stage Charge",
          quantity: 1,
          unitPrice: check.requiredAmount || check.dueNow,
          taxPercent: 0,
        }];

  const created = invoiceService.createInvoiceFromAppointment(
    {
      id: check.appointmentId || recordId,
      clientId: check.clientId || "CL-001",
      clientName: check.clientName || "Client",
      title: check.fromStage?.name || "Payment Stage Charge",
    },
    lineItems,
    { createdBy: "system" }
  );
  return created.invoice;
}

export function recordGatePayment(params: {
  check: PaymentGateCheckResult;
  recordType: PaymentGateEntityType;
  recordId: string;
  amount: number;
  method: Payment["method"];
  note?: string;
  paymentAttemptId?: string;
}): { invoice: ClientInvoice; payment: Payment } | null {
  const inv = ensureInvoiceForGate(params.check, params.recordType, params.recordId);
  const res = invoiceService.recordPayment(inv.id, params.amount, params.method, params.note, {
    paymentAttemptId: params.paymentAttemptId || `gate_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    appointmentId: params.check.appointmentId,
    processId: params.check.processId,
    stageId: params.check.stageId,
    recordId: params.recordId,
    recordType: params.recordType,
  });

  if (res && params.recordType === "appointment") {
    releaseAppointmentHold(params.recordId, true);
  }
  return res;
}

// ─── Appointment Slot Holds & Expiry ─────────────────────────────────────────

export function createAppointmentHold(input: {
  appointmentId: string;
  staffId?: string;
  date: string;
  time: string;
  duration: number;
  holdMinutes?: number;
}): AppointmentSlotHold {
  const holds = readJson<AppointmentSlotHold[]>(HOLDS_KEY, []).filter(
    (h) => String(h.appointmentId) !== String(input.appointmentId)
  );
  const mins = Math.max(1, Number(input.holdMinutes) || 30);
  const hold: AppointmentSlotHold = {
    appointmentId: String(input.appointmentId),
    staffId: input.staffId ? String(input.staffId) : undefined,
    date: input.date,
    time: input.time,
    duration: input.duration || 30,
    expiresAt: new Date(Date.now() + mins * 60_000).toISOString(),
    createdAt: new Date().toISOString(),
  };
  holds.push(hold);
  writeJson(HOLDS_KEY, holds);
  return hold;
}

export function releaseAppointmentHold(appointmentId: string | number, emitBookedIfPending = false) {
  const holds = readJson<AppointmentSlotHold[]>(HOLDS_KEY, []);
  const next = holds.filter((h) => String(h.appointmentId) !== String(appointmentId));
  if (next.length !== holds.length) {
    writeJson(HOLDS_KEY, next);
  }
  if (emitBookedIfPending) {
    try {
      const appts = readJson<any[]>(APPOINTMENTS_KEY, []);
      const idx = appts.findIndex((a) => String(a.id) === String(appointmentId));
      if (idx >= 0 && appts[idx].deferredBookedEvent) {
        const updated = { ...appts[idx], deferredBookedEvent: false, holdExpiresAt: undefined };
        appts[idx] = updated;
        writeJson(APPOINTMENTS_KEY, appts);
        eventBus.emit("appointment.booked", "appointment", String(appointmentId), updated);
      }
    } catch {}
  }
}

export function hasActiveAppointmentHoldConflict(input: {
  staffId?: string;
  date: string;
  time: string;
  duration?: number;
  excludeAppointmentId?: string | number;
}): boolean {
  releaseExpiredAppointmentHolds();
  const holds = readJson<AppointmentSlotHold[]>(HOLDS_KEY, []);
  const now = Date.now();
  return holds.some((h) => {
    if (input.excludeAppointmentId && String(h.appointmentId) === String(input.excludeAppointmentId)) return false;
    if (Date.parse(h.expiresAt) <= now) return false;
    if (h.date !== input.date) return false;
    if (input.staffId && h.staffId && String(h.staffId) !== String(input.staffId)) return false;
    return h.time === input.time;
  });
}

/**
 * Checks expired slot holds when screens load, on slot lookup, and on save.
 * Cancels any expired unpaid held appointment and releases its slot.
 */
export function releaseExpiredAppointmentHolds(): string[] {
  const holds = readJson<AppointmentSlotHold[]>(HOLDS_KEY, []);
  if (holds.length === 0) return [];
  const now = Date.now();
  const active: AppointmentSlotHold[] = [];
  const expiredIds: string[] = [];

  for (const h of holds) {
    if (Date.parse(h.expiresAt) <= now) {
      expiredIds.push(h.appointmentId);
    } else {
      active.push(h);
    }
  }

  if (expiredIds.length === 0) return [];
  writeJson(HOLDS_KEY, active);

  try {
    const appts = readJson<any[]>(APPOINTMENTS_KEY, []);
    let changed = false;
    const nextAppts = appts.map((a) => {
      if (!expiredIds.includes(String(a.id))) return a;
      if (a.status === "cancelled") return a;
      const inv = invoiceService.getInvoices().find(
        (i) => i.status !== "void" && ((a.invoiceId && i.id === a.invoiceId) || String(i.appointmentId) === String(a.id))
      );
      if (inv && inv.status === "paid") return a;
      changed = true;
      if (inv) invoiceService.handleCancelForInvoice(inv.id, "Payment hold expired");
      return {
        ...a,
        status: "cancelled",
        holdExpiresAt: undefined,
        notes: `${a.notes ? a.notes + " | " : ""}Cancelled: Payment hold expired`,
        updatedAt: new Date().toISOString(),
      };
    });
    if (changed) {
      writeJson(APPOINTMENTS_KEY, nextAppts);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("appointments_updated"));
      }
    }
  } catch {}

  return expiredIds;
}
