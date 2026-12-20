import React, { useEffect, useMemo, useState } from "react";
import { CreditCard, Copy, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { motion } from "motion/react";
import DrawerShell from "../ui/DrawerShell";
import DocumentsTab from "../profile/DocumentsTab";
import DraggableOverviewSections, { type OverviewSection } from "../profile/DraggableOverviewSections";
import ChevronStageRibbon from "../common/ChevronStageRibbon";
import ActivityTab, { type ActivityLogEntry } from "../activity/ActivityTab";
import ActivitySidebarShell from "../activity/ActivitySidebarShell";
import BookingSelect, { type BookingSelectOption } from "../appointments/booking/BookingSelect";
import { Row, inputCls } from "../appointments/AppointmentDrawer";
import { fmtMoney } from "../../../lib/regionMoney";
import { useFieldRegistry } from "../../context/FieldRegistryContext";
import { useOrganization } from "../../context/OrganizationContext";
import { useInvoices } from "../../context/InvoiceContext";
import { useClients } from "../../../lib/clientsStore";
import { getActivePaymentMethods, getActivePaymentTypes, getActiveInsuranceProviders } from "../../../lib/paymentSettingsStore";
import { consumeClientDeposit } from "../../../lib/depositsStore";
import { invoiceService } from "../../../lib/invoiceService";
import { linkPaymentToInvoices, getPaymentUnallocatedBalance } from "../../../lib/paymentLinking";
import { getInvoiceCategoryBreakdown } from "../../../lib/invoiceBalance";
import { autoGeneratePaymentReceiptDocument } from "../../../lib/receiptTemplatesStore";
import { getStoredProcesses } from "../../../lib/useProcessStore";
import {
  PAYMENT_ENTITIES_EVENT,
  getPaymentWorkflows,
  setPaymentStage,
  setPaymentWorkflow,
  setRecordedPaymentStage,
  setRecordedPaymentWorkflow,
  resolvePaymentStage,
  defaultPaymentWorkflow,
  getPaymentEntity,
  getPaymentFieldValues,
  setPaymentFieldValue,
} from "../../../lib/paymentWorkflow";

const SECTION_ORDER_KEY = "mantra_payment_drawer_section_order_v1";
const BASE_SECTIONS = [
  { id: "workflow", title: "Workflow" },
  { id: "details", title: "Transaction Details" },
];

export interface PaymentDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  /** An existing payment. Leave empty to record a new one. */
  payment?: any | null;
  onViewInvoice?: (invoiceId: string) => void;
  // Used when recording a new payment
  clientId?: string;
  clientName?: string;
  preSelectedInvoiceId?: string | null;
  preSelectedClaimId?: string | null;
  defaultFrom?: "patient" | "insurer";
}

const today = () => new Date().toISOString().split("T")[0];

export default function PaymentDetailDrawer({
  isOpen,
  onClose,
  payment,
  onViewInvoice,
  clientId,
  preSelectedInvoiceId,
  preSelectedClaimId,
  defaultFrom,
}: PaymentDetailDrawerProps) {
  const isCreate = !payment;
  const { getSectionsForOrg } = useFieldRegistry();
  const { activeOrganization } = useOrganization();
  const { invoices, payments: allContextPayments, recordPayment, updateInvoice } = useInvoices();
  const { clients } = useClients();
  const [tab, setTab] = useState<"overview" | "documents">("overview");
  const [tick, setTick] = useState(0);
  const [isActivityCollapsed, setIsActivityCollapsed] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const h = () => setTick((t) => t + 1);
    window.addEventListener(PAYMENT_ENTITIES_EVENT, h);
    window.addEventListener("ma_recorded_payment_stages_updated", h);
    return () => {
      window.removeEventListener(PAYMENT_ENTITIES_EVENT, h);
      window.removeEventListener("ma_recorded_payment_stages_updated", h);
    };
  }, []);

  // ── form (new payment) ──
  const methods = useMemo(() => getActivePaymentMethods(), [isOpen]);
  const types = useMemo(() => getActivePaymentTypes(), [isOpen]);
  const providers = useMemo(() => getActiveInsuranceProviders(), [isOpen]);
  const [form, setForm] = useState({
    clientId: "", invoiceId: "", amount: "", date: today(),
    type: "Self-Pay", method: "Card", reference: "", notes: "", insurer: "",
  });
  const [workflowId, setWorkflowId] = useState("");
  const [stageId, setStageId] = useState("");
  const patch = (p: Partial<typeof form>) => setForm((f) => ({ ...f, ...p }));

  useEffect(() => {
    if (!isOpen) return;
    setTab("overview");
    setTouched(false);
    const wf = defaultPaymentWorkflow();
    if (isCreate) {
      setForm({
        clientId: clientId || "",
        invoiceId: preSelectedInvoiceId || "",
        amount: "", date: today(),
        type: defaultFrom === "insurer" ? "Insurance" : "Self-Pay",
        method: "Card", reference: "", notes: "", insurer: "",
      });
      setWorkflowId(wf.id);
      setStageId(wf.stages[0]?.id || ""); // a new payment starts at the first stage (Created)
    }
  }, [isOpen, payment?.id]);

  // ── workflow + stage ──
  const workflows = useMemo(() => getPaymentWorkflows(), [isOpen, tick]);
  const resolved = useMemo(() => (payment ? resolvePaymentStage(payment, workflows) : null), [payment, workflows, tick]);
  const workflow = isCreate ? workflows.find((w) => w.id === workflowId) || workflows[0] : resolved!.workflow;
  const payStages = workflow?.stages || [];
  const currentStage = isCreate ? payStages.find((s) => s.id === stageId) || payStages[0] : resolved!.stage;
  const entityId: string | undefined = payment?.entityId || payment?.paymentEntityId;
  const entity = entityId ? getPaymentEntity(entityId) : undefined;
  const recordId = String(entity?.id || payment?.id || "");

  const changeWorkflow = (id: string) => {
    if (isCreate) {
      const wf = workflows.find((w) => w.id === id);
      setWorkflowId(id);
      setStageId(wf?.stages[0]?.id || "");
    } else if (entity) setPaymentWorkflow(entity.id, id);
    else setRecordedPaymentWorkflow(String(payment.id), id, workflows);
  };
  const changeStage = (id: string) => {
    if (isCreate) setStageId(id);
    else if (entity) setPaymentStage(entity.id, id);
    else setRecordedPaymentStage(String(payment.id), id);
  };

  // ── options ──
  const clientOptions: BookingSelectOption[] = clients.map((c: any) => ({ value: String(c.id), label: c.name, meta: [c.email, c.phone ?? c.phoneNumber].filter(Boolean).join(" · ") || undefined }));
  const clientInvoices = invoices.filter((i) => (!form.clientId || i.clientId === form.clientId) && i.status !== "paid" && i.status !== "void");
  const invoiceOptions: BookingSelectOption[] = clientInvoices.map((i) => ({ value: i.id, label: i.invoiceNumber || i.id, meta: `Due ${fmtMoney(Math.max(0, i.total - (i.amountPaid || 0)))}` }));
  const workflowOptions: BookingSelectOption[] = workflows.map((w) => ({ value: w.id, label: w.name, meta: `${w.stages.length} stages` }));
  const typeOptions: BookingSelectOption[] = useMemo(() => {
    const base = types.map((t) => ({ value: t.name, label: t.name }));
    if (!base.some((o) => o.value.toLowerCase().includes("write"))) {
      base.push({ value: "Write-off", label: "Write-off" });
    }
    if (!base.some((o) => o.value.toLowerCase() === "refund")) {
      base.push({ value: "Refund", label: "Refund" });
    }
    return base;
  }, [types]);
  const methodOptions: BookingSelectOption[] = methods.map((m) => ({ value: m.name, label: m.name }));
  const providerOptions: BookingSelectOption[] = providers.map((p) => ({ value: p.name, label: p.name }));

  const selectedInvoice = invoices.find((i) => i.id === form.invoiceId);
  const parsedAmount = parseFloat(form.amount);
  const errors: Record<string, string> = {};
  if (!form.clientId) errors.client = "Select a client";
  if (!(parsedAmount > 0)) errors.amount = "Enter an amount greater than 0";
  if (!form.date) errors.date = "Pick the payment date";
  const valid = Object.keys(errors).length === 0;
  const err = (k: string) => (touched ? errors[k] : undefined);

  // ── save a new payment ──
  const save = () => {
    if (!valid) { setTouched(true); return; }
    const amount = Math.round(parsedAmount * 100) / 100;
    const clientName = clients.find((c: any) => String(c.id) === form.clientId)?.name || "Client";
    // Manually recorded payments are already received, so start at the workflow's Won/Completed stage.
    const wonStage =
      payStages.find((s) => s.systemCategory === "won" || s.systemCategory === "completed" || s.stageCategory === "won" || /completed|won/i.test(s.name.trim())) ||
      payStages[payStages.length - 1] ||
      payStages[0];
    const stamp = { processId: workflow?.id, stageId: wonStage?.id, statusLabel: wonStage?.name } as any;
    const common = {
      clientId: form.clientId, method: form.method as any, date: form.date, paidAt: `${form.date}T12:00:00.000Z`,
      paymentType: form.type, reference: form.reference.trim() || undefined, ...stamp,
      ...(form.type === "Insurance" && form.insurer ? { insurancePayer: form.insurer, insurerName: form.insurer } : {}),
      ...(preSelectedClaimId ? { claimId: preSelectedClaimId } : {}),
    };
    const isRefundType = form.type.toLowerCase() === "refund";
    const entries = !isRefundType
      ? selectedApplyIds
          .map((id) => ({ id, amt: Math.round((parseFloat(applyAmounts[id] || "0") || 0) * 100) / 100 }))
          .filter((e) => e.amt > 0)
      : [];
    const refundEntries = isRefundType
      ? selectedRefundIds
          .map((id) => ({ id, amt: Math.round((parseFloat(refundAmounts[id] || "0") || 0) * 100) / 100 }))
          .filter((e) => e.amt > 0)
      : [];
    const refundPaymentEntries = isRefundType
      ? refundPaymentRows
          .filter((r) => r.paymentId)
          .map((r) => ({ id: r.paymentId, amt: Math.round((parseFloat(r.amount || "0") || 0) * 100) / 100 }))
          .filter((e) => e.amt > 0)
      : [];

    for (const e of entries) {
      const inv = invoices.find((i) => i.id === e.id);
      const due = inv ? getCategoryDueForInvoice(inv) : 0;
      if (e.amt > due + 0.009) {
        toast.error(`Amount for ${inv?.invoiceNumber || e.id} (${fmtMoney(e.amt)}) cannot exceed its balance (${fmtMoney(due)})`);
        return;
      }
    }
    if (!isRefundType && totalAllocatedInput > amount + 0.009) {
      toast.error(`Total allocated (${fmtMoney(totalAllocatedInput)}) exceeds payment amount (${fmtMoney(amount)})`);
      return;
    }
    const totalRefundCombined = Math.round((totalRefundAllocatedInput + totalRefundPaymentInput) * 100) / 100;
    if (isRefundType && totalRefundCombined > amount + 0.009) {
      toast.error(`Total refund allocated (${fmtMoney(totalRefundCombined)}) exceeds refund amount (${fmtMoney(amount)})`);
      return;
    }

    if (isRefundType) {
      const allocObjs = refundEntries.map((e) => {
        const inv = invoices.find((i) => i.id === e.id);
        return { invoiceId: e.id, invoiceNumber: inv?.invoiceNumber || e.id, amount: e.amt };
      });
      const payAllocObjs = refundPaymentEntries.map((e) => {
        const p = openClientPayments.find((x) => x.id === e.id);
        return { paymentId: e.id, shortId: p?.shortId || e.id, amount: e.amt };
      });
      const hasRemainder = amount - totalRefundCombined > 0.009;
      const defaultRef =
        payAllocObjs.length > 0
          ? `REF-${payAllocObjs[0].paymentId}`
          : `REF-${Date.now().toString().slice(-6)}`;
      recordPayment([
        {
          ...common,
          invoiceId: allocObjs.length === 1 && !hasRemainder && payAllocObjs.length === 0 ? allocObjs[0].invoiceId : "UNLINKED",
          isUnlinked: (allocObjs.length === 0 && payAllocObjs.length === 0) || hasRemainder,
          invoiceNumber: allocObjs.length > 0 ? allocObjs.map((a) => a.invoiceNumber).join(", ") : undefined,
          ...(allocObjs.length > 0 ? { allocations: allocObjs } : {}),
          ...(payAllocObjs.length > 0 ? { refundedPaymentAllocations: payAllocObjs } : {}),
          amount: -Math.abs(amount),
          note: form.notes.trim() || "Refund payment",
          paymentType: "Refund",
          reference: form.reference.trim() || defaultRef,
          status: "settled",
        } as any,
      ]);
      const procs = getStoredProcesses();
      for (const e of refundEntries) {
        const inv = invoices.find((i) => i.id === e.id);
        if (!inv) continue;
        const absTot = Math.abs(Number(inv.total) || 0);
        const newPaid = Math.round((Math.abs(Number(inv.amountPaid) || 0) + e.amt) * 100) / 100;
        const full = absTot > 0 && newPaid + 0.009 >= absTot;
        const invWf = procs.find((p) => p.id === inv.processId) || procs.find((p) => p.entityType === "invoice");
        const target = full
          ? invWf?.stages.find((s) => /full\s*paid|^paid$|won/i.test(s.name.trim()))
          : invWf?.stages.find((s) => /partial|payment\s*recorded/i.test(s.name.trim()));
        updateInvoice(inv.id, { amountPaid: newPaid, status: full ? "paid" : "partial", statusLabel: target?.name || (full ? "Paid" : "Partial payment"), ...(target ? { currentStageId: target.id } : {}) } as any);
        if (target) invoiceService.moveToStage(inv.id, target.id, { type: "manual", ruleName: `Moved to ${target.name}` });
      }
      toast.success(`Refund of -${fmtMoney(amount)} recorded`);
      onClose();
      return;
    }
    if (form.method === "Deposit") {
      const r = consumeClientDeposit(form.clientId, amount);
      if (r.used + 0.009 < amount) { toast.error("The client's deposit balance does not cover this amount"); return; }
    }

    if (entries.length === 0) {
      recordPayment([{ ...common, invoiceId: "UNLINKED", isUnlinked: true, amount, note: form.notes.trim() || "Unlinked advance payment / Deposit", reference: form.reference.trim() || `UNL-${Date.now().toString().slice(-6)}`, status: "unlinked" } as any]);
      toast.success(`Payment of ${fmtMoney(amount)} saved (unlinked)`);
      onClose();
      return;
    }

    const allocObjs = entries.map((e) => {
      const inv = invoices.find((i) => i.id === e.id);
      return { invoiceId: e.id, invoiceNumber: inv?.invoiceNumber || e.id, amount: e.amt };
    });
    const hasRemainder = amount - totalAllocatedInput > 0.009;
    recordPayment([
      {
        ...common,
        invoiceId: hasRemainder || allocObjs.length > 1 ? "UNLINKED" : allocObjs[0].invoiceId,
        isUnlinked: hasRemainder,
        invoiceNumber: allocObjs.map((a) => a.invoiceNumber).join(", "),
        allocations: allocObjs,
        amount,
        note: form.notes.trim() || undefined,
        status: hasRemainder ? "unlinked" : "settled",
      } as any,
    ]);

    const procs = getStoredProcesses();
    for (const e of [...entries, ...refundEntries]) {
      const inv = invoices.find((i) => i.id === e.id);
      if (!inv) continue;
      const isRefInv = (inv as any).invoiceCategory === "refund" || (Number(inv.total) || 0) < 0;
      if (!isRefInv) {
        autoGeneratePaymentReceiptDocument({ id: `pay-${inv.id}-${Date.now()}`, clientId: form.clientId, clientName, invoiceId: inv.id, date: form.date, method: form.method, paymentType: form.type, reference: form.reference.trim() || undefined, amount: e.amt });
      }
      const absTot = Math.abs(Number(inv.total) || 0);
      const newPaid = Math.round((Math.abs(Number(inv.amountPaid) || 0) + e.amt) * 100) / 100;
      const full = absTot > 0 && newPaid + 0.009 >= absTot;
      const invWf = procs.find((p) => p.id === inv.processId) || procs.find((p) => p.entityType === "invoice");
      const target = full
        ? invWf?.stages.find((s) => /full\s*paid|^paid$|won/i.test(s.name.trim()))
        : invWf?.stages.find((s) => /partial|payment\s*recorded/i.test(s.name.trim()));
      updateInvoice(inv.id, { ...(isRefInv ? { amountPaid: newPaid } : {}), status: full ? "paid" : "partial", statusLabel: target?.name || (full ? "Paid" : "Partial payment"), ...(target ? { currentStageId: target.id } : {}) } as any);
      if (target) invoiceService.moveToStage(inv.id, target.id, { type: "manual", ruleName: `Moved to ${target.name}` });
    }

    toast.success(`Payment of ${fmtMoney(amount)} recorded`);
    onClose();
  };

  // ── apply an unlinked payment / deposit to one or multiple invoices ──
  const isUnlinked = !isCreate && !entity && (payment.invoiceId === "UNLINKED" || payment.isUnlinked);
  const activePaymentType = isCreate ? form.type : String(payment?.paymentType || "Self-Pay");
  const isRefundPaymentType = activePaymentType.toLowerCase() === "refund" || (!isCreate && Number(payment?.amount) < 0);
  const showRefundSection = isRefundPaymentType;

  const getCategoryDueForInvoice = (inv: any) => {
    const bd = getInvoiceCategoryBreakdown(inv, allContextPayments);
    const pt = activePaymentType.toLowerCase().replace(/[\s_-]+/g, "");
    if (pt === "insurance") return bd.insuranceBalance;
    if (pt === "writeoff") return bd.totalBalance;
    return bd.patientBalance;
  };
  const depositAvailable = useMemo(() => {
    if (isCreate) return Math.max(0, Math.round((parseFloat(form.amount) || 0) * 100) / 100);
    if (!payment) return 0;
    const raw = payment.remainingBalance ?? getPaymentUnallocatedBalance(payment);
    return Math.max(0, Math.round((Number(raw) || 0) * 100) / 100);
  }, [payment, isCreate, form.amount, tick]);
  const existingAllocations: Array<{ invoiceId: string; invoiceNumber?: string; amount: number }> = useMemo(
    () => (payment && Array.isArray(payment.allocations) ? payment.allocations : []),
    [payment]
  );
  const canApplyToInvoice = isCreate
    ? !isRefundPaymentType
    : isUnlinked && !isRefundPaymentType && (depositAvailable > 0 || existingAllocations.length > 0);
  const activeClientId = isCreate ? form.clientId : payment?.clientId;
  const openClientInvoices = useMemo(
    () =>
      activeClientId
        ? invoices.filter(
            (i) =>
              i.clientId === activeClientId &&
              i.status !== "void" &&
              i.status !== "paid" &&
              (i as any).invoiceCategory !== "refund" &&
              getCategoryDueForInvoice(i) > 0
          )
        : [],
    [invoices, activeClientId, activePaymentType, allContextPayments]
  );
  const openRefundInvoices = useMemo(
    () =>
      activeClientId
        ? invoices.filter(
            (i) =>
              i.clientId === activeClientId &&
              i.status !== "void" &&
              (i as any).invoiceCategory === "refund"
          )
        : [],
    [invoices, activeClientId]
  );
  const openClientPayments = useMemo(() => {
    if (!activeClientId) return [];
    return allContextPayments
      .filter((p: any) => p.clientId === activeClientId && (Number(p.amount) || 0) > 0)
      .map((p: any, idx: number) => ({
        ...p,
        shortId: /^pay_\d+$/.test(String(p.id)) ? String(p.id) : `pay_${idx + 1}`,
        unallocated: getPaymentUnallocatedBalance(p),
      }))
      .filter((p: any) => p.unallocated > 0);
  }, [allContextPayments, activeClientId, tick]);
  const [applyRows, setApplyRows] = useState<Array<{ key: string; invoiceId: string; amount: string }>>([
    { key: "dep-row-1", invoiceId: "", amount: "" },
  ]);
  const [refundRows, setRefundRows] = useState<Array<{ key: string; invoiceId: string; amount: string }>>([
    { key: "ref-row-1", invoiceId: "", amount: "" },
  ]);
  const [refundPaymentRows, setRefundPaymentRows] = useState<Array<{ key: string; paymentId: string; amount: string }>>([
    { key: "ref-pay-1", paymentId: "", amount: "" },
  ]);

  const selectedApplyIds = useMemo(
    () => applyRows.map((r) => r.invoiceId).filter(Boolean),
    [applyRows]
  );
  const applyAmounts = useMemo(() => {
    const map: Record<string, string> = {};
    applyRows.forEach((r) => {
      if (r.invoiceId) map[r.invoiceId] = r.amount;
    });
    return map;
  }, [applyRows]);
  const selectedRefundIds = useMemo(
    () => refundRows.map((r) => r.invoiceId).filter(Boolean),
    [refundRows]
  );
  const refundAmounts = useMemo(() => {
    const map: Record<string, string> = {};
    refundRows.forEach((r) => {
      if (r.invoiceId) map[r.invoiceId] = r.amount;
    });
    return map;
  }, [refundRows]);

  const setSelectedApplyIds = (updater: any) => {
    if (Array.isArray(updater) && updater.length === 0) {
      setApplyRows([{ key: `dep-row-${Date.now()}`, invoiceId: "", amount: "" }]);
    }
  };
  const setApplyAmounts = (updater: any) => {
    if (typeof updater === "object" && Object.keys(updater).length === 0) {
      setApplyRows((prev) => prev.map((r) => ({ ...r, amount: "" })));
    }
  };
  const setSelectedRefundIds = (updater: any) => {
    if (Array.isArray(updater) && updater.length === 0) {
      setRefundRows([{ key: `ref-row-${Date.now()}`, invoiceId: "", amount: "" }]);
    }
  };
  const setRefundAmounts = (updater: any) => {
    if (typeof updater === "object" && Object.keys(updater).length === 0) {
      setRefundRows((prev) => prev.map((r) => ({ ...r, amount: "" })));
    }
  };

  const totalRefundAllocatedInput = useMemo(
    () =>
      Math.round(
        refundRows.reduce((sum, r) => sum + (r.invoiceId ? Math.max(0, parseFloat(r.amount || "0") || 0) : 0), 0) * 100
      ) / 100,
    [refundRows]
  );
  const totalRefundPaymentInput = useMemo(
    () =>
      Math.round(
        refundPaymentRows.reduce((sum, r) => sum + (r.paymentId ? Math.max(0, parseFloat(r.amount || "0") || 0) : 0), 0) * 100
      ) / 100,
    [refundPaymentRows]
  );

  useEffect(() => {
    if (isOpen) {
      setApplyRows([
        {
          key: `dep-row-${Date.now()}`,
          invoiceId: isCreate && preSelectedInvoiceId ? preSelectedInvoiceId : "",
          amount: "",
        },
      ]);
      setRefundRows([{ key: `ref-row-${Date.now()}`, invoiceId: "", amount: "" }]);
      setRefundPaymentRows([{ key: `ref-pay-${Date.now()}`, paymentId: "", amount: "" }]);
    }
  }, [isOpen, payment?.id, preSelectedInvoiceId]);

  const totalAllocatedInput = useMemo(
    () =>
      Math.round(
        applyRows.reduce((sum, r) => sum + (r.invoiceId ? Math.max(0, parseFloat(r.amount || "0") || 0) : 0), 0) * 100
      ) / 100,
    [applyRows]
  );
  const remainingDepositAfterInput = Math.max(0, Math.round((depositAvailable - totalAllocatedInput) * 100) / 100);

  const applyToInvoices = () => {
    const entries = applyRows
      .filter((r) => r.invoiceId)
      .map((r) => ({ id: r.invoiceId, amt: Math.round((parseFloat(r.amount || "0") || 0) * 100) / 100 }))
      .filter((e) => e.amt > 0);
    const refundEntries = refundRows
      .filter((r) => r.invoiceId)
      .map((r) => ({ id: r.invoiceId, amt: Math.round((parseFloat(r.amount || "0") || 0) * 100) / 100 }))
      .filter((e) => e.amt > 0);

    if (entries.length === 0 && refundEntries.length === 0) {
      toast.error("Select at least one invoice and enter an amount");
      return;
    }
    for (const e of entries) {
      const inv = invoices.find((i) => i.id === e.id);
      const due = inv ? getCategoryDueForInvoice(inv) : 0;
      if (e.amt > due + 0.009) {
        toast.error(`Amount for ${inv?.invoiceNumber || e.id} (${fmtMoney(e.amt)}) cannot exceed its balance (${fmtMoney(due)})`);
        return;
      }
    }
    if (totalAllocatedInput > depositAvailable + 0.009) {
      toast.error(`Total applied (${fmtMoney(totalAllocatedInput)}) exceeds available deposit balance (${fmtMoney(depositAvailable)})`);
      return;
    }

    const baseAmt = Math.abs(depositAvailable);
    const availForRefund = isRefundPaymentType
      ? baseAmt
      : Math.max(0, Math.round((baseAmt - totalAllocatedInput) * 100) / 100);
    for (const e of refundEntries) {
      const inv = invoices.find((i) => i.id === e.id);
      const due = inv ? Math.abs(getInvoiceCategoryBreakdown(inv, allContextPayments).totalBalance) : 0;
      if (e.amt > due + 0.009) {
        toast.error(`Refund amount for ${inv?.invoiceNumber || e.id} (${fmtMoney(e.amt)}) cannot exceed its balance (${fmtMoney(due)})`);
        return;
      }
    }
    if (totalRefundAllocatedInput > availForRefund + 0.009) {
      toast.error(`Refund allocated (${fmtMoney(totalRefundAllocatedInput)}) exceeds available refund balance (${fmtMoney(availForRefund)})`);
      return;
    }

    if (entries.length > 0) {
      const res = linkPaymentToInvoices(
        payment.id,
        entries.map((e) => ({ invoiceId: e.id, amount: e.amt }))
      );
      if (res.ok === false) {
        toast.error(res.error);
        return;
      }
    }

    if (refundEntries.length > 0) {
      try {
        const raw = localStorage.getItem("mantra_payments_v1");
        const list = raw ? JSON.parse(raw) : [];
        if (Array.isArray(list)) {
          const updatedList = list.map((p: any) => {
            if (p.id !== payment.id) return p;
            const prevRefs = Array.isArray(p.refundAllocations) ? [...p.refundAllocations] : [];
            for (const e of refundEntries) {
              const inv = invoices.find((i) => i.id === e.id);
              const idx = prevRefs.findIndex((x: any) => x.invoiceId === e.id);
              if (idx >= 0) {
                prevRefs[idx] = { ...prevRefs[idx], amount: Math.round(((Number(prevRefs[idx].amount) || 0) + e.amt) * 100) / 100 };
              } else {
                prevRefs.push({ invoiceId: e.id, invoiceNumber: inv?.invoiceNumber || e.id, amount: e.amt });
              }
            }
            return { ...p, refundAllocations: prevRefs };
          });
          localStorage.setItem("mantra_payments_v1", JSON.stringify(updatedList));
          window.dispatchEvent(new Event("mantra_payments_changed"));
        }
      } catch {}

      const procs = getStoredProcesses();
      for (const e of refundEntries) {
        const inv = invoices.find((i) => i.id === e.id);
        if (!inv) continue;
        const absTot = Math.abs(Number(inv.total) || 0);
        const newPaid = Math.round((Math.abs(Number(inv.amountPaid) || 0) + e.amt) * 100) / 100;
        const full = absTot > 0 && newPaid + 0.009 >= absTot;
        const invWf = procs.find((p) => p.id === inv.processId) || procs.find((p) => p.entityType === "invoice");
        const target = full
          ? invWf?.stages.find((s) => /full\s*paid|^paid$|won/i.test(s.name.trim()))
          : invWf?.stages.find((s) => /partial|payment\s*recorded/i.test(s.name.trim()));
        updateInvoice(inv.id, { amountPaid: newPaid, status: full ? "paid" : "partial", statusLabel: target?.name || (full ? "Paid" : "Partial payment"), ...(target ? { currentStageId: target.id } : {}) } as any);
        if (target) invoiceService.moveToStage(inv.id, target.id, { type: "manual", ruleName: `Moved to ${target.name}` });
      }
    }

    toast.success("Payment allocations saved");
    onClose();
  };

  // ── sections (draggable cards, same model as the appointment drawer) ──
  const [sectionOrder, setSectionOrder] = useState<string[]>(() => {
    try { const r = JSON.parse(localStorage.getItem(SECTION_ORDER_KEY) || "[]"); return Array.isArray(r) ? r : []; } catch { return []; }
  });
  const customSecs = getSectionsForOrg("payment", activeOrganization).filter((s) => !BASE_SECTIONS.some((b) => b.id === s.id) && s.id !== "apply" && s.id !== "refund_apply" && !String(s.id).startsWith("sec-pay-"));
  const sections = useMemo<OverviewSection[]>(() => {
    const activeBase = [
      ...BASE_SECTIONS,
      ...(canApplyToInvoice ? [{ id: "apply", title: "Apply to Invoice" }] : []),
      ...(showRefundSection ? [{ id: "refund_apply", title: "Refund Invoice" }] : []),
    ];
    const base: OverviewSection[] = activeBase.map((b) => ({ id: b.id, title: b.title, iconName: "credit-card" as any, isCustom: true, fieldKeys: [], module: "payment" as const, source: "system" as const, permissions: { canEdit: false, canHide: false, canAddFields: false } as any }));
    const custom: OverviewSection[] = customSecs.map((s) => ({ id: s.id, title: s.title, description: s.description, iconName: (s.iconName as any) || "layers", isCustom: false, fieldKeys: s.fieldKeys || [], module: "payment" as const, source: s.source || "custom", permissions: s.permissions || { canEdit: true, canHide: true, canAddFields: true } }));
    const all = [...base, ...custom];
    const ids = all.map((x) => x.id);
    const ordered = [...sectionOrder.filter((id) => ids.includes(id)), ...ids.filter((id) => !sectionOrder.includes(id))];
    return ordered.map((id, i) => { const s = all.find((x) => x.id === id)!; return { ...s, title: `${i + 1}. ${s.title.replace(/^\d+\.\s*/, "")}` }; });
  }, [sectionOrder, customSecs.length, canApplyToInvoice, showRefundSection]);

  const [customValues, setCustomValues] = useState<Record<string, any>>({});
  useEffect(() => { setCustomValues(recordId ? getPaymentFieldValues(recordId) : {}); }, [recordId]);

  const gridCls = isActivityCollapsed ? "grid grid-cols-1 md:grid-cols-2 gap-x-3 gap-y-1.5 items-start" : "grid grid-cols-1 gap-y-1.5 items-start";
  const ro = !isCreate; // existing payments are shown as recorded
  const view = {
    client: payment?.clientName || clients.find((c: any) => String(c.id) === String(payment?.clientId))?.name || "",
    category: entity ? "Payment link" : isUnlinked ? (Number(payment?.amount) < 0 ? "Refund" : "Deposit") : "Invoice Payment",
    amount: entity ? entity.amount : Number(payment?.amount) || 0,
  };

  const renderSection = (section: OverviewSection) => {
    if (section.id === "workflow") {
      return (
        <div className={gridCls}>
          <Row label="Workflow" required htmlFor="pay-workflow" fullWidth>
            <BookingSelect id="pay-workflow" label="Workflow" value={workflow?.id || ""} options={workflowOptions} onChange={changeWorkflow} />
          </Row>
        </div>
      );
    }
    if (section.id === "apply") return renderApplySection();
    if (section.id === "refund_apply") return renderRefundSection();
    if (section.id !== "details") return null;
    return (
      <div className={gridCls}>
        <Row label="Client" required htmlFor="pay-client" error={err("client")}>
          {ro ? <input className={`${inputCls} bg-surface-muted`} readOnly value={view.client} /> : (
            <BookingSelect id="pay-client" label="Client" value={form.clientId} options={clientOptions} onChange={(v) => patch({ clientId: v, invoiceId: "" })} invalid={Boolean(err("client"))} searchable />
          )}
        </Row>
        <Row label="Payment type" htmlFor="pay-type">
          {ro ? <input className={`${inputCls} bg-surface-muted`} readOnly value={payment?.paymentType || "Self-Pay"} /> : (
            <BookingSelect
              id="pay-type"
              label="Payment type"
              value={form.type}
              options={typeOptions}
              onChange={(v) => {
                patch({ type: v });
                setSelectedApplyIds([]);
                setApplyAmounts({});
                setSelectedRefundIds([]);
                setRefundAmounts({});
                setRefundPaymentRows([{ key: `ref-pay-${Date.now()}`, paymentId: "", amount: "" }]);
              }}
            />
          )}
        </Row>
        <Row label="Payment amount" required htmlFor="pay-amount" error={err("amount")}>
          <input id="pay-amount" type="number" min="0" step="0.01" className={`${inputCls} ${ro ? "bg-surface-muted" : ""}`} readOnly={ro} value={ro ? String(view.amount) : form.amount} onChange={(e) => patch({ amount: e.target.value })} placeholder="0.00" />
        </Row>
        <Row label="Payment date" required htmlFor="pay-date" error={err("date")}>
          <input id="pay-date" type="date" className={`${inputCls} ${ro ? "bg-surface-muted" : ""}`} readOnly={ro} value={ro ? String(payment?.date || "").slice(0, 10) : form.date} onChange={(e) => patch({ date: e.target.value })} />
        </Row>
        {!ro && form.type === "Insurance" && (
          <Row label="Insurance provider" htmlFor="pay-insurer">
            <BookingSelect id="pay-insurer" label="Insurance provider" value={form.insurer} options={providerOptions} onChange={(v) => patch({ insurer: v })} />
          </Row>
        )}
        <Row label="Payment method" htmlFor="pay-method">
          {ro ? <input className={`${inputCls} bg-surface-muted`} readOnly value={entity ? "Payment link" : payment?.method || ""} /> : (
            <BookingSelect id="pay-method" label="Payment method" value={form.method} options={methodOptions} onChange={(v) => patch({ method: v })} />
          )}
        </Row>
        <Row label="Receipt # / Transaction ref" htmlFor="pay-ref">
          <input id="pay-ref" className={`${inputCls} ${ro ? "bg-surface-muted" : ""}`} readOnly={ro} value={ro ? payment?.referenceLabel || payment?.reference || "" : form.reference} onChange={(e) => patch({ reference: e.target.value })} placeholder="Optional" />
        </Row>
        <Row label="Notes" htmlFor="pay-notes" fullWidth>
          <textarea id="pay-notes" rows={2} className={`${inputCls} h-auto py-2 resize-none ${ro ? "bg-surface-muted" : ""}`} readOnly={ro} value={ro ? payment?.note || "" : form.notes} onChange={(e) => patch({ notes: e.target.value })} placeholder="Optional" />
        </Row>
      </div>
    );
  };

  // Render the dedicated Apply to Invoice section (Group field table: Deposit Invoices, then Payment balance)
  const renderApplySection = () => {
    const editableRows = applyRows.filter((r) => r.invoiceId && (parseFloat(r.amount || "0") || 0) > 0);
    return (
      <div className="space-y-3">
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted px-0.5">
            Deposit Invoices
          </div>
          <div className="rounded-2xl border border-line bg-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[580px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line bg-surface-subtle/50 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
                    <th className="py-2.5 pl-4 pr-2 w-10">#</th>
                    <th className="py-2.5 px-2 min-w-[190px]">Invoice</th>
                    <th className="py-2.5 px-2 min-w-[120px]">
                      <span className="inline-flex items-center gap-1">
                        <span>Balance</span>
                        <span className="px-1 py-0.2 rounded text-[9px] font-bold bg-primary-soft text-primary-fg-600">fx</span>
                      </span>
                    </th>
                    <th className="py-2.5 px-2 min-w-[110px]">Amount</th>
                    <th className="py-2.5 px-2 min-w-[100px]">
                      <span className="inline-flex items-center gap-1">
                        <span>Percentage %</span>
                        <span className="px-1 py-0.2 rounded text-[9px] font-bold bg-primary-soft text-primary-fg-600">fx</span>
                      </span>
                    </th>
                    <th className="py-2.5 pl-2 pr-3 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {existingAllocations.map((alloc, idx) => {
                    const inv = invoices.find((i) => i.id === alloc.invoiceId);
                    const due = inv ? getCategoryDueForInvoice(inv) : 0;
                    const appliedAmt = Number(alloc.amount) || 0;
                    const fixedBal = Math.round((due + appliedAmt) * 100) / 100;
                    const pct = fixedBal > 0 ? Math.round((appliedAmt / fixedBal) * 10000) / 100 : 100;
                    return (
                      <tr key={`existing-${alloc.invoiceId}`} className="bg-surface-subtle/30">
                        <td className="py-2.5 pl-4 pr-2 text-xs text-fg-muted tabular-nums">{idx + 1}</td>
                        <td className="py-2.5 px-2">
                          <input
                            readOnly
                            className={`${inputCls} h-9 bg-surface-muted font-semibold text-fg`}
                            value={inv?.invoiceNumber || alloc.invoiceNumber || alloc.invoiceId}
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <input
                            readOnly
                            className={`${inputCls} h-9 bg-surface-muted text-fg-secondary tabular-nums`}
                            value={fmtMoney(due)}
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <input
                            readOnly
                            className={`${inputCls} h-9 bg-surface-muted font-semibold text-fg tabular-nums`}
                            value={fmtMoney(appliedAmt)}
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <input
                            readOnly
                            className={`${inputCls} h-9 bg-surface-muted text-fg-secondary tabular-nums`}
                            value={`${pct}%`}
                          />
                        </td>
                        <td className="py-2.5 pl-2 pr-3" />
                      </tr>
                    );
                  })}

                  {depositAvailable > 0 &&
                    applyRows.map((row, rIdx) => {
                      const inv = openClientInvoices.find((i) => i.id === row.invoiceId);
                      const due = inv ? getCategoryDueForInvoice(inv) : 0;
                      const otherAllocated = applyRows.reduce(
                        (s, r) => (r.key === row.key || !r.invoiceId ? s : s + Math.max(0, parseFloat(r.amount || "0") || 0)),
                        0
                      );
                      const maxAllowed = Math.max(0, Math.min(due, Math.round((depositAvailable - otherAllocated) * 100) / 100));
                      const numAmt = Math.max(0, parseFloat(row.amount || "0") || 0);
                      const pct = due > 0 ? Math.round((numAmt / due) * 10000) / 100 : 0;
                      const rowOptions: BookingSelectOption[] = openClientInvoices
                        .filter((i) => i.id === row.invoiceId || !applyRows.some((r) => r.key !== row.key && r.invoiceId === i.id))
                        .map((i) => ({
                          value: i.id,
                          label: i.invoiceNumber || i.id,
                          meta: `Bal ${fmtMoney(getCategoryDueForInvoice(i))}`,
                        }));

                      return (
                        <tr key={row.key} className="bg-surface">
                          <td className="py-2.5 pl-4 pr-2 text-xs text-fg-muted tabular-nums">
                            {existingAllocations.length + rIdx + 1}
                          </td>
                          <td className="py-2.5 px-2">
                            <BookingSelect
                              label="Invoice"
                              value={row.invoiceId}
                              options={rowOptions}
                              placeholder="Search and select invoice..."
                              emptyText="No open invoices"
                              onChange={(nextId) => {
                                const nextInv = openClientInvoices.find((i) => i.id === nextId);
                                const nextDue = nextInv ? getCategoryDueForInvoice(nextInv) : 0;
                                const avail = Math.max(0, Math.round((depositAvailable - otherAllocated) * 100) / 100);
                                const suggested = Math.round(Math.min(nextDue, avail) * 100) / 100;
                                setApplyRows((prev) =>
                                  prev.map((r) =>
                                    r.key === row.key
                                      ? { ...r, invoiceId: nextId, amount: suggested > 0 ? String(suggested) : "" }
                                      : r
                                  )
                                );
                              }}
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              readOnly
                              className={`${inputCls} h-9 bg-surface-muted text-fg-secondary tabular-nums`}
                              value={inv ? fmtMoney(due) : "-"}
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              max={maxAllowed}
                              disabled={!inv}
                              className={`${inputCls} h-9 tabular-nums disabled:bg-surface-muted`}
                              placeholder="0.00"
                              value={row.amount}
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === "") {
                                  setApplyRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, amount: "" } : r)));
                                  return;
                                }
                                const parsed = Math.max(0, parseFloat(raw) || 0);
                                const clamped = parsed > maxAllowed + 0.001 ? String(maxAllowed) : raw;
                                setApplyRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, amount: clamped } : r)));
                              }}
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              disabled={!inv}
                              className={`${inputCls} h-9 tabular-nums disabled:bg-surface-muted`}
                              placeholder="0"
                              value={!inv || row.amount === "" ? "" : String(pct)}
                              onChange={(e) => {
                                const pVal = Math.max(0, Math.min(100, parseFloat(e.target.value) || 0));
                                const computedAmt = Math.round(((pVal / 100) * due) * 100) / 100;
                                const capped = Math.min(maxAllowed, computedAmt);
                                setApplyRows((prev) =>
                                  prev.map((r) => (r.key === row.key ? { ...r, amount: e.target.value === "" ? "" : String(capped) } : r))
                                );
                              }}
                            />
                          </td>
                          <td className="py-2.5 pl-2 pr-3 text-center">
                            <button
                              type="button"
                              onClick={() => {
                                setApplyRows((prev) =>
                                  prev.length > 1
                                    ? prev.filter((r) => r.key !== row.key)
                                    : [{ key: `dep-row-${Date.now()}`, invoiceId: "", amount: "" }]
                                );
                              }}
                              className="text-fg-muted hover:text-rose-600 cursor-pointer p-1"
                              title="Remove row"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>

            {depositAvailable > 0 && (
              <div className="border-t border-line px-4 py-2.5 flex items-center justify-end bg-surface">
                <button
                  type="button"
                  onClick={() =>
                    setApplyRows((prev) => [...prev, { key: `dep-row-${Date.now()}`, invoiceId: "", amount: "" }])
                  }
                  className="text-xs font-semibold text-primary-fg-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Row
                </button>
              </div>
            )}
          </div>
        </div>

        <div className={gridCls}>
          <Row
            label={
              <span className="inline-flex items-center gap-1.5">
                <span>{isCreate ? "Payment balance" : "Deposit balance"}</span>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-primary-soft text-primary-fg-600 border border-primary-subtle">fx</span>
              </span>
            }
            htmlFor="pay-dep-bal"
          >
            <input
              id="pay-dep-bal"
              readOnly
              className={`${inputCls} bg-surface-muted font-semibold tabular-nums`}
              value={fmtMoney(remainingDepositAfterInput)}
            />
          </Row>
        </div>
      </div>
    );
  };

  // Render the dedicated Refund Invoice section (Group field table: Refund Invoices, then Refund balance)
  const renderRefundSection = () => {
    const existingRefundAllocs: Array<{ invoiceId: string; invoiceNumber?: string; amount: number }> =
      Array.isArray(payment?.refundAllocations) ? payment.refundAllocations : [];
    const baseAmt = Math.abs(depositAvailable);
    const availForRefund = Math.max(0, Math.round((baseAmt - totalRefundPaymentInput) * 100) / 100);
    const availForRefundPay = Math.max(0, Math.round((baseAmt - totalRefundAllocatedInput) * 100) / 100);
    const netAfterRefund = Math.max(0, Math.round((baseAmt - totalRefundAllocatedInput - totalRefundPaymentInput) * 100) / 100);
    return (
      <div className="space-y-3">
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted px-0.5">
            Refund Invoices
          </div>
          <div className="rounded-2xl border border-line bg-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[580px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line bg-surface-subtle/50 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
                    <th className="py-2.5 pl-4 pr-2 w-10">#</th>
                    <th className="py-2.5 px-2 min-w-[190px]">Refund Invoice</th>
                    <th className="py-2.5 px-2 min-w-[120px]">
                      <span className="inline-flex items-center gap-1">
                        <span>Balance</span>
                        <span className="px-1 py-0.2 rounded text-[9px] font-bold bg-primary-soft text-primary-fg-600">fx</span>
                      </span>
                    </th>
                    <th className="py-2.5 px-2 min-w-[110px]">Amount</th>
                    <th className="py-2.5 px-2 min-w-[100px]">
                      <span className="inline-flex items-center gap-1">
                        <span>Percentage %</span>
                        <span className="px-1 py-0.2 rounded text-[9px] font-bold bg-primary-soft text-primary-fg-600">fx</span>
                      </span>
                    </th>
                    <th className="py-2.5 pl-2 pr-3 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {existingRefundAllocs.map((alloc, idx) => {
                    const inv = invoices.find((i) => i.id === alloc.invoiceId);
                    const due = inv ? Math.max(0, Math.round(((inv.total || 0) - (inv.amountPaid || 0)) * 100) / 100) : 0;
                    const appliedAmt = Number(alloc.amount) || 0;
                    const fixedBal = Math.round((due + appliedAmt) * 100) / 100;
                    const pct = fixedBal > 0 ? Math.round((appliedAmt / fixedBal) * 10000) / 100 : 100;
                    return (
                      <tr key={`existing-ref-${alloc.invoiceId}`} className="bg-surface-subtle/30">
                        <td className="py-2.5 pl-4 pr-2 text-xs text-fg-muted tabular-nums">{idx + 1}</td>
                        <td className="py-2.5 px-2">
                          <input
                            readOnly
                            className={`${inputCls} h-9 bg-surface-muted font-semibold text-fg`}
                            value={inv?.invoiceNumber || alloc.invoiceNumber || alloc.invoiceId}
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <input
                            readOnly
                            className={`${inputCls} h-9 bg-surface-muted text-fg-secondary tabular-nums`}
                            value={fmtMoney(due)}
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <input
                            readOnly
                            className={`${inputCls} h-9 bg-surface-muted font-semibold text-fg tabular-nums`}
                            value={`-${fmtMoney(appliedAmt)}`}
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <input
                            readOnly
                            className={`${inputCls} h-9 bg-surface-muted text-fg-secondary tabular-nums`}
                            value={`${pct}%`}
                          />
                        </td>
                        <td className="py-2.5 pl-2 pr-3" />
                      </tr>
                    );
                  })}

                  {(isCreate || baseAmt > 0) &&
                    refundRows.map((row, rIdx) => {
                      const inv = openRefundInvoices.find((i) => i.id === row.invoiceId);
                      const due = inv ? Math.abs(getInvoiceCategoryBreakdown(inv, allContextPayments).totalBalance) : 0;
                      const otherRefundAllocated = refundRows.reduce(
                        (s, r) => (r.key === row.key || !r.invoiceId ? s : s + Math.max(0, parseFloat(r.amount || "0") || 0)),
                        0
                      );
                      const maxRefundAllowed = Math.max(0, Math.min(due, Math.round((availForRefund - otherRefundAllocated) * 100) / 100));
                      const numAmt = Math.max(0, parseFloat(row.amount || "0") || 0);
                      const pct = due > 0 ? Math.round((numAmt / due) * 10000) / 100 : 0;
                      const rowOptions: BookingSelectOption[] = openRefundInvoices
                        .filter((i) => i.id === row.invoiceId || !refundRows.some((r) => r.key !== row.key && r.invoiceId === i.id))
                        .map((i) => ({
                          value: i.id,
                          label: i.invoiceNumber || i.id,
                          meta: `Bal -${fmtMoney(Math.abs(getInvoiceCategoryBreakdown(i, allContextPayments).totalBalance))}`,
                        }));

                      return (
                        <tr key={row.key} className="bg-surface">
                          <td className="py-2.5 pl-4 pr-2 text-xs text-fg-muted tabular-nums">
                            {existingRefundAllocs.length + rIdx + 1}
                          </td>
                          <td className="py-2.5 px-2">
                            <BookingSelect
                              label="Refund Invoice"
                              value={row.invoiceId}
                              options={rowOptions}
                              placeholder="Search and select refund invoice..."
                              emptyText="No refund invoices"
                              onChange={(nextId) => {
                                const nextInv = openRefundInvoices.find((i) => i.id === nextId);
                                const nextDue = nextInv ? Math.abs(getInvoiceCategoryBreakdown(nextInv, allContextPayments).totalBalance) : 0;
                                const avail = Math.max(0, Math.round((availForRefund - otherRefundAllocated) * 100) / 100);
                                const suggested = Math.round(Math.min(nextDue, avail) * 100) / 100;
                                setRefundRows((prev) =>
                                  prev.map((r) =>
                                    r.key === row.key
                                      ? { ...r, invoiceId: nextId, amount: suggested > 0 ? String(suggested) : "" }
                                      : r
                                  )
                                );
                              }}
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              readOnly
                              className={`${inputCls} h-9 bg-surface-muted text-fg-secondary tabular-nums`}
                              value={inv ? fmtMoney(due) : "-"}
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              min="0"
                              max={maxRefundAllowed}
                              step="0.01"
                              disabled={!inv}
                              className={`${inputCls} h-9 tabular-nums disabled:bg-surface-muted`}
                              placeholder="0.00"
                              value={row.amount}
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === "") {
                                  setRefundRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, amount: "" } : r)));
                                  return;
                                }
                                const parsed = Math.max(0, parseFloat(raw) || 0);
                                const clamped = parsed > maxRefundAllowed + 0.001 ? String(maxRefundAllowed) : raw;
                                setRefundRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, amount: clamped } : r)));
                              }}
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              disabled={!inv}
                              className={`${inputCls} h-9 tabular-nums disabled:bg-surface-muted`}
                              placeholder="0"
                              value={!inv || row.amount === "" ? "" : String(pct)}
                              onChange={(e) => {
                                const pVal = Math.max(0, Math.min(100, parseFloat(e.target.value) || 0));
                                const computedAmt = Math.round(((pVal / 100) * due) * 100) / 100;
                                const capped = Math.min(maxRefundAllowed, computedAmt);
                                setRefundRows((prev) =>
                                  prev.map((r) => (r.key === row.key ? { ...r, amount: e.target.value === "" ? "" : String(capped) } : r))
                                );
                              }}
                            />
                          </td>
                          <td className="py-2.5 pl-2 pr-3 text-center">
                            <button
                              type="button"
                              onClick={() => {
                                setRefundRows((prev) =>
                                  prev.length > 1
                                    ? prev.filter((r) => r.key !== row.key)
                                    : [{ key: `ref-row-${Date.now()}`, invoiceId: "", amount: "" }]
                                );
                              }}
                              className="text-fg-muted hover:text-rose-600 cursor-pointer p-1"
                              title="Remove row"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>

            {(isCreate || baseAmt > 0) && (
              <div className="border-t border-line px-4 py-2.5 flex items-center justify-end bg-surface">
                <button
                  type="button"
                  onClick={() =>
                    setRefundRows((prev) => [...prev, { key: `ref-row-${Date.now()}`, invoiceId: "", amount: "" }])
                  }
                  className="text-xs font-semibold text-primary-fg-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Row
                </button>
              </div>
            )}
          </div>
        </div>

        {(isCreate || baseAmt > 0) && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted px-0.5">
              Existing Payments
            </div>
            <div className="rounded-2xl border border-line bg-surface overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[580px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line bg-surface-subtle/50 text-[10px] font-bold uppercase tracking-wider text-fg-muted">
                      <th className="py-2.5 pl-4 pr-2 w-10">#</th>
                      <th className="py-2.5 px-2 min-w-[190px]">Existing Payment</th>
                      <th className="py-2.5 px-2 min-w-[120px]">
                        <span className="inline-flex items-center gap-1">
                          <span>Balance</span>
                          <span className="px-1 py-0.2 rounded text-[9px] font-bold bg-primary-soft text-primary-fg-600">fx</span>
                        </span>
                      </th>
                      <th className="py-2.5 px-2 min-w-[110px]">Amount</th>
                      <th className="py-2.5 px-2 min-w-[100px]">
                        <span className="inline-flex items-center gap-1">
                          <span>Percentage %</span>
                          <span className="px-1 py-0.2 rounded text-[9px] font-bold bg-primary-soft text-primary-fg-600">fx</span>
                        </span>
                      </th>
                      <th className="py-2.5 pl-2 pr-3 w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {refundPaymentRows.map((row, rIdx) => {
                      const pm = openClientPayments.find((p: any) => p.id === row.paymentId);
                      const due = pm ? Number(pm.unallocated) || 0 : 0;
                      const otherPayAllocated = refundPaymentRows.reduce(
                        (s, r) => (r.key === row.key || !r.paymentId ? s : s + Math.max(0, parseFloat(r.amount || "0") || 0)),
                        0
                      );
                      const maxPayAllowed = Math.max(0, Math.min(due, Math.round((availForRefundPay - otherPayAllocated) * 100) / 100));
                      const numAmt = Math.max(0, parseFloat(row.amount || "0") || 0);
                      const pct = due > 0 ? Math.round((numAmt / due) * 10000) / 100 : 0;
                      const rowOptions: BookingSelectOption[] = openClientPayments
                        .filter((p: any) => p.id === row.paymentId || !refundPaymentRows.some((r) => r.key !== row.key && r.paymentId === p.id))
                        .map((p: any) => ({
                          value: p.id,
                          label: `${p.shortId} · ${p.paymentType || "Self-Pay"}`,
                          meta: `Bal ${fmtMoney(p.unallocated)}`,
                        }));

                      return (
                        <tr key={row.key} className="bg-surface">
                          <td className="py-2.5 pl-4 pr-2 text-xs text-fg-muted tabular-nums">{rIdx + 1}</td>
                          <td className="py-2.5 px-2">
                            <BookingSelect
                              label="Existing Payment"
                              value={row.paymentId}
                              options={rowOptions}
                              placeholder="Select existing payment..."
                              emptyText="No payments with balance"
                              onChange={(nextId) => {
                                const nextPm = openClientPayments.find((p: any) => p.id === nextId);
                                const nextDue = nextPm ? Number(nextPm.unallocated) || 0 : 0;
                                const avail = Math.max(0, Math.round((availForRefundPay - otherPayAllocated) * 100) / 100);
                                const suggested = Math.round(Math.min(nextDue, avail) * 100) / 100;
                                setRefundPaymentRows((prev) =>
                                  prev.map((r) =>
                                    r.key === row.key
                                      ? { ...r, paymentId: nextId, amount: suggested > 0 ? String(suggested) : "" }
                                      : r
                                  )
                                );
                              }}
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              readOnly
                              className={`${inputCls} h-9 bg-surface-muted text-fg-secondary tabular-nums`}
                              value={pm ? fmtMoney(due) : "-"}
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              min="0"
                              max={maxPayAllowed}
                              step="0.01"
                              disabled={!pm}
                              className={`${inputCls} h-9 tabular-nums disabled:bg-surface-muted`}
                              placeholder="0.00"
                              value={row.amount}
                              onChange={(e) => {
                                const raw = e.target.value;
                                if (raw === "") {
                                  setRefundPaymentRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, amount: "" } : r)));
                                  return;
                                }
                                const parsed = Math.max(0, parseFloat(raw) || 0);
                                const clamped = parsed > maxPayAllowed + 0.001 ? String(maxPayAllowed) : raw;
                                setRefundPaymentRows((prev) => prev.map((r) => (r.key === row.key ? { ...r, amount: clamped } : r)));
                              }}
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              disabled={!pm}
                              className={`${inputCls} h-9 tabular-nums disabled:bg-surface-muted`}
                              placeholder="0"
                              value={!pm || row.amount === "" ? "" : String(pct)}
                              onChange={(e) => {
                                const pVal = Math.max(0, Math.min(100, parseFloat(e.target.value) || 0));
                                const computedAmt = Math.round(((pVal / 100) * due) * 100) / 100;
                                const capped = Math.min(maxPayAllowed, computedAmt);
                                setRefundPaymentRows((prev) =>
                                  prev.map((r) => (r.key === row.key ? { ...r, amount: e.target.value === "" ? "" : String(capped) } : r))
                                );
                              }}
                            />
                          </td>
                          <td className="py-2.5 pl-2 pr-3 text-center">
                            <button
                              type="button"
                              onClick={() => {
                                setRefundPaymentRows((prev) =>
                                  prev.length > 1
                                    ? prev.filter((r) => r.key !== row.key)
                                    : [{ key: `ref-pay-${Date.now()}`, paymentId: "", amount: "" }]
                                );
                              }}
                              className="text-fg-muted hover:text-rose-600 cursor-pointer p-1"
                              title="Remove row"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="border-t border-line px-4 py-2.5 flex items-center justify-end bg-surface">
                <button
                  type="button"
                  onClick={() =>
                    setRefundPaymentRows((prev) => [...prev, { key: `ref-pay-${Date.now()}`, paymentId: "", amount: "" }])
                  }
                  className="text-xs font-semibold text-primary-fg-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Row
                </button>
              </div>
            </div>
          </div>
        )}

        <div className={gridCls}>
          <Row
            label={
              <span className="inline-flex items-center gap-1.5">
                <span>Refund balance</span>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-primary-soft text-primary-fg-600 border border-primary-subtle">fx</span>
              </span>
            }
            htmlFor="pay-refund-bal"
          >
            <input
              id="pay-refund-bal"
              readOnly
              className={`${inputCls} bg-surface-muted font-semibold tabular-nums`}
              value={fmtMoney(netAfterRefund)}
            />
          </Row>
        </div>
      </div>
    );
  };

  // ── activity ──
  const selectedClient = clients.find((c: any) => String(c.id) === String(isCreate ? form.clientId : payment?.clientId)) as any;
  const activities: ActivityLogEntry[] = useMemo(() => {
    if (!payment?.date) return [];
    return [{ id: `pay-act-created-${recordId}`, type: "payment" as const, title: entity ? "Payment Link Generated" : "Payment Recorded", description: `${fmtMoney(Number(payment?.amount) || 0)} · ${payment?.method || (entity ? "Payment link" : "Self-Pay")}`, status: currentStage?.name || "Created", timestamp: payment.date, date: payment.date, user: payment?.clientName || "System", details: { primary: entity ? "Payment Link Generated" : "Payment Recorded", secondary: `${fmtMoney(Number(payment?.amount) || 0)} · ${payment?.method || (entity ? "Payment link" : "Self-Pay")}` } } as ActivityLogEntry];
  }, [payment, entity, recordId, currentStage?.name]);

  const isLinkedInvoice = !isCreate && payment.invoiceId && payment.invoiceId !== "UNLINKED" && !String(payment.invoiceId).startsWith("DEP-");
  const title = isCreate ? "Record payment" : `${view.client || "Client"} · ${payment.shortId || payment.id}`;
  const subtitle = isCreate ? "A new payment starts at the first stage of its workflow" : `${fmtMoney(Number(payment.amount) || 0)} · ${payment.date || "-"}`;

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      width="max-w-[min(1150px,68vw)] min-w-[780px]"
      zIndex={700}
      title={title}
      subtitle={`${subtitle}${workflow ? ` · ${workflow.name}` : ""}`}
      icon={<CreditCard className="w-4 h-4" />}
      stageRibbon={
        payStages.length > 0 ? (
          <ChevronStageRibbon
            stages={payStages.map((st) => ({ id: st.id, name: st.name, fullName: st.description || st.name, color: st.color, isFinal: st.isFinal, isFinalStage: st.isFinalStage, systemCategory: st.systemCategory, stageCategory: st.stageCategory, stagePosition: st.stagePosition || undefined }))}
            activeStageId={currentStage?.id}
            activeStageName={currentStage?.name}
            onStageClick={(st) => changeStage(String(st.id))}
            showAddButton={false}
            scrollable
          />
        ) : undefined
      }
      tabs={
        isCreate ? undefined : (
          <div className="flex items-center gap-6 -mb-2.5">
            {([{ id: "overview", label: "Overview" }, { id: "documents", label: "Documents" }] as const).map((t) => (
              <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`py-2.5 text-[13px] transition-colors relative cursor-pointer focus:outline-none ${tab === t.id ? "text-brand-fg font-semibold" : "text-fg-subtle hover:text-fg-secondary font-medium"}`} style={{ fontFamily: "Outfit, sans-serif" }}>
                {t.label}
                {tab === t.id && <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand rounded-full" />}
              </button>
            ))}
          </div>
        )
      }
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          {entity?.linkUrl && (
            <button type="button" onClick={() => { navigator.clipboard?.writeText(entity.linkUrl); toast.success("Payment link copied"); }} className="h-9 px-4 rounded-xl border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary inline-flex items-center gap-1.5 cursor-pointer mr-auto">
              <Copy className="w-3.5 h-3.5" /> <span>Copy Link</span>
            </button>
          )}
          {isLinkedInvoice && onViewInvoice && (
            <button type="button" onClick={() => onViewInvoice(payment.invoiceId)} className="h-9 px-4 rounded-xl border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-secondary cursor-pointer">Open Invoice</button>
          )}
          <button type="button" onClick={onClose} className="h-9 px-4 rounded-xl border border-line-strong bg-surface text-fg-soft-alt text-xs font-semibold cursor-pointer hover:bg-surface-subtle">{isCreate ? "Cancel" : "Close"}</button>
          {!isCreate &&
            (applyRows.some((r) => r.invoiceId && (parseFloat(r.amount || "0") || 0) > 0) ||
              refundRows.some((r) => r.invoiceId && (parseFloat(r.amount || "0") || 0) > 0)) && (
            <button type="button" onClick={applyToInvoices} className="h-9 px-5 rounded-xl bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis text-xs font-semibold cursor-pointer whitespace-nowrap">Save</button>
          )}
          {isCreate && (
            <span title={valid ? undefined : Object.values(errors)[0]}>
              <button type="button" onClick={save} disabled={!valid && touched} className="h-9 px-5 rounded-xl bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap">Record payment</button>
            </span>
          )}
        </div>
      }
    >
      {tab === "overview" && (
        <div className="flex flex-col lg:flex-row gap-6 items-start relative">
          <motion.div layout transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} className="flex-1 min-w-0 space-y-5 w-full">
            <DraggableOverviewSections
              mode="payment"
              customFieldsModule="payment"
              pipelineStages={payStages.map((s) => s.name)}
              sections={sections}
              onSectionsChange={(next) => {
                const order = next.map((x) => x.id);
                try { localStorage.setItem(SECTION_ORDER_KEY, JSON.stringify(order)); } catch { /* ignore */ }
                setSectionOrder(order);
              }}
              fieldValues={customValues}
              onFieldValueChange={(k, v) => { setCustomValues((p) => ({ ...p, [k]: v })); if (recordId) setPaymentFieldValue(recordId, k, v); }}
              renderCustomSection={renderSection}
              columns={isActivityCollapsed ? 2 : 1}
            />
          </motion.div>

          <ActivitySidebarShell
            isCollapsed={isActivityCollapsed}
            onCollapsedChange={setIsActivityCollapsed}
            activities={activities}
            clientId={(isCreate ? form.clientId : payment.clientId) || undefined}
            clientName={selectedClient?.name || view.client}
            clientEmail={selectedClient?.email}
            clientPhone={selectedClient?.phone ?? selectedClient?.phoneNumber}
            processId={workflow?.id}
            processName={workflow?.name || "Payments"}
            exportFilenamePrefix={selectedClient?.name || "payment"}
            motionKeyPrefix="payment"
          >
            <div className="w-full min-w-[360px] bg-surface rounded-xl border border-line p-5 shadow-xs">
              <ActivityTab
                activity={activities}
                clientId={(isCreate ? form.clientId : payment.clientId) || undefined}
                clientName={selectedClient?.name || view.client}
                clientEmail={selectedClient?.email}
                clientPhone={selectedClient?.phone ?? selectedClient?.phoneNumber}
                processId={workflow?.id}
                processName={workflow?.name || "Payments"}
                hideActivityCards={isCreate}
              />
            </div>
          </ActivitySidebarShell>
        </div>
      )}

      {tab === "documents" && !isCreate && (
        <div className="min-w-0 overflow-x-auto">
          <DocumentsTab
            client={{ id: payment.clientId || payment.id, name: view.client || "Client", email: payment.clientEmail || "", phone: payment.clientPhone || "" }}
            processName="Payments"
            title="Payment Documents"
            entityType="invoice"
            entityId={payment.shortId || payment.id}
            hideClientDefaultDocs={true}
          />
        </div>
      )}
    </DrawerShell>
  );
}
