/**
 * paymentWorkflow.ts
 * Payment as a workflow entity. Every payment (created when a payment link is generated)
 * follows one workflow: Created -> Sent -> Partial Received -> Completed, or Payment Failed.
 *
 * Stage lookups go through `systemCategory` so a clinic can rename stages or build its own
 * payment workflow and the automatic moves still land on the right stage.
 */
import {
  DEFAULT_ENTITY_PROCESSES,
  getStoredProcesses,
  type Process,
  type Stage,
} from "./useProcessStore";
import { invoiceService } from "./invoiceService";

const KEY = "mantra_payment_entities_v1";
export const PAYMENT_ENTITIES_EVENT = "mantra_payment_entities_changed";
export const DEFAULT_PAYMENT_WORKFLOW_ID = DEFAULT_ENTITY_PROCESSES.payment.id;

export type PaymentStageCategory = "created" | "sent" | "completed" | "failed";

export interface PaymentStageEvent {
  stageId: string;
  stageName: string;
  at: string;
}

export interface PaymentEntity {
  id: string;
  invoiceId?: string;
  invoiceLabel?: string;
  clientId: string;
  clientName: string;
  /** Amount the link asks for */
  amount: number;
  /** Amount received so far */
  amountReceived: number;
  /** Each payment made through the link. The link amount is fixed; several payments can add up to it. */
  receipts?: { amount: number; at: string }[];
  linkUrl: string;
  channel?: string;
  workflowId: string;
  currentStageId: string;
  stageHistory: PaymentStageEvent[];
  failureReason?: string;
  createdAt: string;
  sentAt?: string;
}

/* ------------------------------------------------------------------ store */

export function getPaymentEntities(): PaymentEntity[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeAll(list: PaymentEntity[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    window.dispatchEvent(new Event(PAYMENT_ENTITIES_EVENT));
  } catch {
    /* storage full / unavailable */
  }
}

export function savePaymentEntity(p: PaymentEntity) {
  const list = getPaymentEntities();
  const i = list.findIndex((x) => x.id === p.id);
  if (i >= 0) list[i] = p;
  else list.unshift(p);
  writeAll(list);
}

export const getPaymentEntity = (id: string) => getPaymentEntities().find((p) => p.id === id);

/* -------------------------------------------------------------- workflows */

/** All payment workflows. The system default always exists, so there is always a fallback. */
export function getPaymentWorkflows(): Process[] {
  const own = getStoredProcesses().filter((p) => p.entityType === "payment");
  if (own.length === 0) return [DEFAULT_ENTITY_PROCESSES.payment];
  return own;
}

/** The workflow assigned unless the user picks another one. */
export function defaultPaymentWorkflow(all: Process[] = getPaymentWorkflows()): Process {
  return all.find((p) => p.id === DEFAULT_PAYMENT_WORKFLOW_ID) || all[0] || DEFAULT_ENTITY_PROCESSES.payment;
}

export function workflowOfPayment(p: Pick<PaymentEntity, "workflowId">, all: Process[] = getPaymentWorkflows()): Process {
  return all.find((w) => w.id === p.workflowId) || defaultPaymentWorkflow(all);
}

/** The stage of a workflow that plays a given role (falls back to position for custom workflows). */
export function stageForCategory(wf: Process, cat: PaymentStageCategory): Stage | undefined {
  const byCat = wf.stages.find((s) => s.systemCategory === cat);
  if (byCat) return byCat;
  if (cat === "created") return wf.stages.find((s) => s.isInitial) || wf.stages[0];
  if (cat === "completed") return wf.stages.find((s) => s.stageCategory === "success");
  if (cat === "failed") return wf.stages.find((s) => s.stageCategory === "lost");
  return undefined;
}

export function stageOfPayment(p: PaymentEntity, all: Process[] = getPaymentWorkflows()): Stage | undefined {
  const wf = workflowOfPayment(p, all);
  const found = wf.stages.find((s) => s.id === p.currentStageId);
  if (found) return found;
  // A stage that no longer exists (e.g. the retired Partial Received): part-paid links sit in Sent
  if (p.amountReceived > 0 && p.amountReceived < p.amount) return stageForCategory(wf, "sent") || wf.stages[0];
  return wf.stages[0];
}

/* ---------------------------------------------------------------- actions */

const nextId = () => {
  const n = getPaymentEntities().length + 1;
  return `PAY-${String(n).padStart(4, "0")}${Math.random().toString(36).slice(2, 4).toUpperCase()}`;
};

function withStage(p: PaymentEntity, stage: Stage | undefined): PaymentEntity {
  if (!stage || stage.id === p.currentStageId) return p;
  return {
    ...p,
    currentStageId: stage.id,
    stageHistory: [...p.stageHistory, { stageId: stage.id, stageName: stage.name, at: new Date().toISOString() }],
  };
}

/** Called when a payment link is generated: starts in the Created stage of the chosen workflow. */
export function createPaymentFromLink(input: {
  workflowId?: string;
  invoiceId?: string;
  invoiceLabel?: string;
  clientId: string;
  clientName: string;
  amount: number;
  linkUrl: string;
}): PaymentEntity {
  const all = getPaymentWorkflows();
  const wf = all.find((w) => w.id === input.workflowId) || defaultPaymentWorkflow(all);
  const first = stageForCategory(wf, "created");
  const now = new Date().toISOString();
  const entity: PaymentEntity = {
    id: nextId(),
    invoiceId: input.invoiceId,
    invoiceLabel: input.invoiceLabel,
    clientId: input.clientId,
    clientName: input.clientName,
    amount: input.amount,
    amountReceived: 0,
    linkUrl: input.linkUrl,
    workflowId: wf.id,
    currentStageId: first?.id || "",
    stageHistory: first ? [{ stageId: first.id, stageName: first.name, at: now }] : [],
    createdAt: now,
  };
  savePaymentEntity(entity);
  return entity;
}

/** Move to any stage of the payment's workflow (manual move from the drawer). */
export function setPaymentStage(id: string, stageId: string) {
  const p = getPaymentEntity(id);
  if (!p) return;
  const stage = workflowOfPayment(p).stages.find((s) => s.id === stageId);
  savePaymentEntity(withStage(p, stage));
}

/** Change the workflow; the payment keeps its role (Created/Sent/...) in the new workflow. */
export function setPaymentWorkflow(id: string, workflowId: string) {
  const p = getPaymentEntity(id);
  if (!p) return;
  const all = getPaymentWorkflows();
  const next = all.find((w) => w.id === workflowId);
  if (!next || next.id === p.workflowId) return;
  const oldStage = stageOfPayment(p, all);
  const target =
    (oldStage?.systemCategory && stageForCategory(next, oldStage.systemCategory as PaymentStageCategory)) ||
    stageForCategory(next, "created");
  savePaymentEntity(withStage({ ...p, workflowId: next.id }, target));
}

export function markPaymentSent(id: string, channel?: string) {
  const p = getPaymentEntity(id);
  if (!p) return;
  // Only moves forward from Created; a partly or fully paid link stays where it is.
  const cur = stageOfPayment(p);
  if (cur?.systemCategory && cur.systemCategory !== "created") return;
  const wf = workflowOfPayment(p);
  savePaymentEntity(withStage({ ...p, channel: channel || p.channel, sentAt: new Date().toISOString() }, stageForCategory(wf, "sent")));
}

/** Add money received against the payment. Partial until the full amount is in, then Completed. */
export function recordPaymentReceived(id: string, amount: number): { ok: true } | { ok: false; error: string } {
  const p = getPaymentEntity(id);
  if (!p) return { ok: false, error: "Payment not found" };
  if (!(amount > 0)) return { ok: false, error: "Enter an amount" };
  const left = Math.max(0, +(p.amount - p.amountReceived).toFixed(2));
  if (amount > left + 0.001) return { ok: false, error: `More than the ${left.toFixed(2)} still due` };
  const received = +(p.amountReceived + amount).toFixed(2);
  const wf = workflowOfPayment(p);
  const done = received >= p.amount - 0.001;
  // No stage of its own for part payments: the link stays where it is until the full amount is in
  const stage = done ? stageForCategory(wf, "completed") : undefined;
  savePaymentEntity(withStage({ ...p, amountReceived: received, receipts: [...(p.receipts || []), { amount, at: new Date().toISOString() }], failureReason: undefined }, stage));
  // The money is a real payment on the invoice: balance, invoice stage and the invoice payments list follow
  if (p.invoiceId) {
    try {
      invoiceService.recordPayment(p.invoiceId, amount, "payment_link", `Paid via payment link ${p.id}`, {
        reference: p.id,
        paymentEntityId: p.id,
      } as any);
    } catch (err) {
      console.warn("[paymentWorkflow] Could not post the payment to the invoice:", err);
    }
  }
  return { ok: true };
}

export function markPaymentFailed(id: string, reason?: string) {
  const p = getPaymentEntity(id);
  if (!p) return;
  const wf = workflowOfPayment(p);
  savePaymentEntity(withStage({ ...p, failureReason: reason || p.failureReason }, stageForCategory(wf, "failed")));
}

/* ------------------------------------------------- custom field values */

const VALUES_KEY = "mantra_payment_field_values_v1";

export function getPaymentFieldValues(paymentId: string): Record<string, any> {
  try {
    const all = JSON.parse(localStorage.getItem(VALUES_KEY) || "{}");
    return (all && all[paymentId]) || {};
  } catch {
    return {};
  }
}

export function setPaymentFieldValue(paymentId: string, key: string, value: any) {
  try {
    const all = JSON.parse(localStorage.getItem(VALUES_KEY) || "{}") || {};
    all[paymentId] = { ...(all[paymentId] || {}), [key]: value };
    localStorage.setItem(VALUES_KEY, JSON.stringify(all));
  } catch {
    /* storage unavailable */
  }
}

// ── Payments recorded by hand ────────────────────────────────────────────────
// They are not entities, so their workflow and stage are remembered next to the payment id.

const RECORDED_STAGE_KEY = "ma_recorded_payment_stages_v1";
const RECORDED_WORKFLOW_KEY = "ma_recorded_payment_workflows_v1";
const RECORDED_EVENT = "ma_recorded_payment_stages_updated";

function readMap(key: string): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}") || {};
  } catch {
    return {};
  }
}

export function setRecordedPaymentStage(paymentId: string, stageId: string) {
  const map = readMap(RECORDED_STAGE_KEY);
  map[paymentId] = stageId;
  try { localStorage.setItem(RECORDED_STAGE_KEY, JSON.stringify(map)); } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent(RECORDED_EVENT));
}

/** Switching workflow restarts the payment at that workflow's first stage. */
export function setRecordedPaymentWorkflow(paymentId: string, workflowId: string, workflows: Process[] = getPaymentWorkflows()) {
  const map = readMap(RECORDED_WORKFLOW_KEY);
  map[paymentId] = workflowId;
  try { localStorage.setItem(RECORDED_WORKFLOW_KEY, JSON.stringify(map)); } catch { /* ignore */ }
  const first = workflows.find((w) => w.id === workflowId)?.stages[0];
  if (first) setRecordedPaymentStage(paymentId, first.id);
}

/**
 * Pick the automatic payment stage from its remaining balance, deposit allocations, and refund presence:
 *   - remaining <= 0 & hasRefund -> Payment Settled Negatively
 *   - remaining <= 0 & !hasRefund -> Payment Settled Positively
 *   - remaining > 0 & hasDepositAllocation -> Partially Settled
 *   - remaining > 0 & !hasDepositAllocation -> Created
 */
export function resolveAutoPaymentStage(
  stages: Stage[],
  opts: { remainingBalance: number; hasDepositAllocation: boolean; hasRefund: boolean }
): Stage | undefined {
  const { remainingBalance, hasDepositAllocation, hasRefund } = opts;
  if (remainingBalance <= 0.009) {
    if (hasRefund) {
      return (
        stages.find((s) => s.systemCategory === "completed_negative" || /settled\s*negatively/i.test(s.name)) ||
        stages.find((s) => s.systemCategory === "completed") ||
        stages[stages.length - 1]
      );
    }
    return (
      stages.find((s) => s.systemCategory === "completed" || /settled\s*positively/i.test(s.name)) ||
      stages[stages.length - 1]
    );
  }
  if (hasDepositAllocation) {
    return (
      stages.find((s) => s.systemCategory === "partial" || /partially\s*settled/i.test(s.name)) ||
      stages[0]
    );
  }
  return (
    stages.find((s) => s.systemCategory === "created" || /^created$/i.test(s.name.trim())) ||
    stages[0]
  );
}

/**
 * Workflow and stage of any payment row: a link payment (entity), a payment recorded by hand, or an older
 * record with no stage, which counts as Completed because the money is already in.
 */
export function resolvePaymentStage(p: any, workflows: Process[] = getPaymentWorkflows()): { workflow: Process; stage: Stage | undefined } {
  const entityId = p?.entityId || p?.paymentEntityId;
  const ent = entityId ? getPaymentEntity(entityId) : undefined;
  if (ent) {
    const workflow = workflowOfPayment(ent, workflows);
    return { workflow, stage: stageOfPayment(ent, workflows) || workflow.stages[0] };
  }
  const id = String(p?.id || "");
  const wfId = readMap(RECORDED_WORKFLOW_KEY)[id] || p?.processId;
  const workflow = workflows.find((w) => w.id === wfId) || workflows[0];
  const sid = readMap(RECORDED_STAGE_KEY)[id] || p?.stageId;
  const stage =
    workflow.stages.find((s) => s.id === sid) ||
    workflow.stages.find((s) => s.name.toLowerCase() === String(p?.statusLabel || "").toLowerCase()) ||
    workflow.stages.find((s) => s.systemCategory === "completed") ||
    workflow.stages[0];
  return { workflow, stage };
}
