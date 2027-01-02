import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronsUpDown, CreditCard, Copy, Download, Eye, FileText, Lock, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { motion } from "motion/react";
import DrawerShell from "../ui/DrawerShell";
import PremiumSelect from "../ui/PremiumSelect";
import { InfoTooltip } from "../help/InfoTooltip";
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
import { autoGeneratePaymentReceiptDocument, openHtmlPreviewWindow } from "../../../lib/receiptTemplatesStore";
import { getStoredClientDocuments, CLIENT_DOCUMENTS_EVENT } from "../../../lib/clientDocumentsStore";
import { getStoredProcesses, PROCESS_STORE_EVENT } from "../../../lib/useProcessStore";
import { appointmentService } from "../../../lib/appointmentService";
import {
  PAYMENT_ENTITIES_EVENT,
  getPaymentWorkflows,
  setPaymentStage,
  setPaymentWorkflow,
  setRecordedPaymentStage,
  setRecordedPaymentWorkflow,
  resolvePaymentStage,
  resolveAutoPaymentStage,
  defaultPaymentWorkflow,
  getPaymentEntity,
  getPaymentFieldValues,
  setPaymentFieldValue,
} from "../../../lib/paymentWorkflow";

const SECTION_ORDER_KEY = "mantra_payment_drawer_section_order_v1";
const BASE_SECTIONS = [
  { id: "details", title: "Transaction Details" },
];

function MultiLinkSelect({
  label,
  selectedIds,
  options,
  placeholder = "Select...",
  emptyText = "No items available",
  onToggle,
  onRemove,
}: {
  label: string;
  selectedIds: string[];
  options: BookingSelectOption[];
  placeholder?: string;
  emptyText?: string;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [open]);

  return (
    <div ref={boxRef} className="relative space-y-1.5">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-tertiary">{label}</div>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen((v) => !v);
          }
        }}
        className="min-h-[40px] w-full rounded-xl border border-line bg-surface px-3 py-1.5 flex items-center justify-between gap-2 cursor-pointer hover:border-line-strong transition-colors"
      >
        <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
          {selectedIds.length === 0 ? (
            <span className="text-xs text-fg-muted-alt2">{placeholder}</span>
          ) : (
            selectedIds.map((id) => {
              const opt = options.find((o) => o.value === id);
              const text = opt ? (opt.meta ? `${opt.label} (${opt.meta})` : opt.label) : id;
              return (
                <span
                  key={id}
                  className="inline-flex items-center gap-1 max-w-[190px] px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-50 text-primary-fg-700 border border-primary-200"
                >
                  <span className="truncate">{text}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemove(id);
                    }}
                    className="hover:text-primary-fg-900 cursor-pointer shrink-0"
                    aria-label={`Remove ${opt?.label || id}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              );
            })
          )}
        </div>
        <ChevronsUpDown className="w-3.5 h-3.5 text-fg-muted shrink-0" />
      </div>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 max-h-56 overflow-y-auto rounded-xl border border-line bg-surface shadow-lg p-1">
          {options.length === 0 ? (
            <div className="px-3 py-2 text-xs text-fg-muted text-center">{emptyText}</div>
          ) : (
            options.map((opt) => {
              const isSel = selectedIds.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onToggle(opt.value)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                    isSel ? "bg-primary-50/70 text-primary-fg-700 font-semibold" : "text-fg-soft-alt hover:bg-surface-subtle"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate">{opt.label}</div>
                    {opt.meta && <div className="text-[11px] text-fg-muted truncate">{opt.meta}</div>}
                  </div>
                  {isSel && <Check className="w-3.5 h-3.5 text-primary-fg-600 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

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
  preSelectedRefundPaymentId?: string | null;
  preSelectedAppointmentId?: string | null;
  preSelectedProcessId?: string | null;
  preSelectedStageId?: string | null;
  preSelectedRecordId?: string | null;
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
  preSelectedRefundPaymentId,
  preSelectedAppointmentId,
  preSelectedProcessId,
  preSelectedStageId,
  preSelectedRecordId,
  defaultFrom,
}: PaymentDetailDrawerProps) {
  const isCreate = !payment;
  const { getSectionsForOrg } = useFieldRegistry();
  const { activeOrganization } = useOrganization();
  const { invoices, payments: allContextPayments, recordPayment, updateInvoice } = useInvoices();
  const { clients } = useClients();
  const [tab, setTab] = useState<"overview" | "documents">("overview");
  const [linkedAppointmentId, setLinkedAppointmentId] = useState<string>(
    () => (payment?.appointmentId ? String(payment.appointmentId) : preSelectedAppointmentId ? String(preSelectedAppointmentId) : "")
  );
  const [linkedProcessId, setLinkedProcessId] = useState<string>(
    () => (payment?.processId ? String(payment.processId) : preSelectedProcessId ? String(preSelectedProcessId) : "")
  );
  const [linkedStageId, setLinkedStageId] = useState<string>(
    () => (payment?.stageId ? String(payment.stageId) : preSelectedStageId ? String(preSelectedStageId) : "")
  );
  const [linkedRecordId] = useState<string>(
    () => (payment?.recordId ? String(payment.recordId) : preSelectedRecordId ? String(preSelectedRecordId) : "")
  );
  const [paymentDocs, setPaymentDocs] = useState<ReturnType<typeof getStoredClientDocuments>>([]);

  useEffect(() => {
    if (isCreate || !payment) {
      setPaymentDocs([]);
      return;
    }
    const refreshPaymentDocs = () => {
      const candidateIds = new Set<string>(
        [
          payment.id,
          payment.shortId,
          payment.invoiceId && payment.invoiceId !== "UNLINKED" ? payment.invoiceId : "",
          ...(payment.allocations || []).map((a: any) => a.invoiceId),
          ...(payment.refundAllocations || []).map((a: any) => a.invoiceId),
        ]
          .filter((v): v is string => Boolean(v))
          .map((v) => String(v).replace(/^#/, "").trim().toLowerCase())
      );
      invoices
        .filter(
          (inv) =>
            candidateIds.has(String(inv.id).replace(/^#/, "").trim().toLowerCase()) ||
            (inv.invoiceNumber && candidateIds.has(String(inv.invoiceNumber).replace(/^#/, "").trim().toLowerCase()))
        )
        .forEach((inv) => {
          if (inv.invoiceNumber) candidateIds.add(String(inv.invoiceNumber).replace(/^#/, "").trim().toLowerCase());
          candidateIds.add(String(inv.id).replace(/^#/, "").trim().toLowerCase());
        });

      const allDocs = getStoredClientDocuments();
      const matched = allDocs.filter((d) => {
        const dInvId = (d.invoiceId || "").replace(/^#/, "").trim().toLowerCase();
        const dEntId = (d.entityId || "").replace(/^#/, "").trim().toLowerCase();
        const dNotes = (d.notes || "").toLowerCase();
        const dName = (d.name || "").toLowerCase();
        if (dInvId && candidateIds.has(dInvId)) return true;
        if (dEntId && candidateIds.has(dEntId)) return true;
        if (Array.from(candidateIds).some((cid) => cid && (dName.includes(cid) || dNotes.includes(cid)))) return true;
        if (
          payment.clientId &&
          d.clientId === payment.clientId &&
          (d.category === "Payment Receipts" || d.category === "Invoices")
        ) {
          return true;
        }
        return false;
      });

      if (matched.length === 0) {
        try {
          const payKey = String(payment.shortId || payment.id || `PAY-${Date.now()}`);
          const clientObj = clients.find((c) => c.id === payment.clientId);
          const autoDoc = autoGeneratePaymentReceiptDocument({
            id: payKey,
            clientId: payment.clientId || "c-1",
            clientName: payment.clientName || clientObj?.name || "Client",
            invoiceId:
              (payment.invoiceId && payment.invoiceId !== "UNLINKED" ? payment.invoiceId : undefined) ||
              payment.allocations?.[0]?.invoiceId,
            date: payment.date,
            method: payment.method,
            paymentType: payment.paymentType,
            reference: payment.referenceLabel || payment.reference,
            amount: Number(payment.amount) || 0,
          });
          setPaymentDocs([autoDoc]);
          return;
        } catch (err) {
          console.warn("[PaymentDetailDrawer] Auto-heal receipt error:", err);
        }
      }

      setPaymentDocs(matched);
    };

    refreshPaymentDocs();
    window.addEventListener(CLIENT_DOCUMENTS_EVENT, refreshPaymentDocs);
    window.addEventListener("storage", refreshPaymentDocs);
    return () => {
      window.removeEventListener(CLIENT_DOCUMENTS_EVENT, refreshPaymentDocs);
      window.removeEventListener("storage", refreshPaymentDocs);
    };
  }, [isCreate, payment?.id, payment?.shortId, payment?.invoiceId, payment?.clientId, invoices, clients]);
  const [tick, setTick] = useState(0);
  const [isActivityCollapsed, setIsActivityCollapsed] = useState(false);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const h = () => setTick((t) => t + 1);
    window.addEventListener(PAYMENT_ENTITIES_EVENT, h);
    window.addEventListener("ma_recorded_payment_stages_updated", h);
    window.addEventListener(PROCESS_STORE_EVENT, h);
    return () => {
      window.removeEventListener(PAYMENT_ENTITIES_EVENT, h);
      window.removeEventListener("ma_recorded_payment_stages_updated", h);
      window.removeEventListener(PROCESS_STORE_EVENT, h);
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
      const targetRefundPm = preSelectedRefundPaymentId
        ? allContextPayments.find((p: any) => String(p.id) === String(preSelectedRefundPaymentId))
        : null;
      setForm({
        clientId: clientId || targetRefundPm?.clientId || "",
        invoiceId: preSelectedInvoiceId || "",
        amount: "", date: today(),
        type: preSelectedRefundPaymentId ? "Refund" : defaultFrom === "insurer" ? "Insurance" : "Self-Pay",
        method: "Card", reference: "", notes: "", insurer: "",
      });
      setWorkflowId(wf.id);
      setStageId(wf.stages[0]?.id || ""); // a new payment starts at the first stage (Created)
    }
  }, [isOpen, payment?.id, preSelectedRefundPaymentId]);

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
  const isInsuranceFormType = form.type.toLowerCase() === "insurance";
  const isRefundFormType = form.type.toLowerCase() === "refund";
  const nonDepositMethods = useMemo(
    () => methods.filter((m) => m.name.trim().toLowerCase() !== "deposit"),
    [methods]
  );
  const creditMethodName = useMemo(
    () => nonDepositMethods.find((m) => /credit/i.test(m.name))?.name || "Credit (Insurance/ EMI)",
    [nonDepositMethods]
  );
  const firstNonCreditMethodName = useMemo(
    () => nonDepositMethods.find((m) => !/credit/i.test(m.name))?.name || "Card",
    [nonDepositMethods]
  );
  const methodOptions: BookingSelectOption[] = nonDepositMethods.map((m) => {
    const isCredit = /credit/i.test(m.name);
    return {
      value: m.name,
      label: m.name,
      disabled: isRefundFormType && isCredit,
      reason: isRefundFormType && isCredit ? "Credit method is blocked for refunds" : undefined,
    };
  });
  const providerOptions: BookingSelectOption[] = providers.map((p) => ({ value: p.name, label: p.name }));

  const selectedInvoice = invoices.find((i) => i.id === form.invoiceId);
  const parsedAmount = parseFloat(form.amount);
  const errors: Record<string, string> = {};
  if (!form.clientId) errors.client = "Select a client";
  if (!isRefundFormType && !(parsedAmount > 0)) errors.amount = "Enter an amount greater than 0";
  if (!form.date) errors.date = "Pick the payment date";
  const valid = Object.keys(errors).length === 0;
  const err = (k: string) => (touched ? errors[k] : undefined);

  // ── save a new payment ──
  const save = () => {
    if (!valid) { setTouched(true); return; }
    const isRefundType = form.type.toLowerCase() === "refund";
    const totalRefundCombinedCheck = Math.round((totalRefundAllocatedInput + totalRefundPaymentInput) * 100) / 100;
    if (isRefundType && !(totalRefundCombinedCheck > 0)) {
      toast.error("Link at least one refund invoice or payment with an amount greater than 0");
      return;
    }
    const amount = Math.round((isRefundType ? totalRefundCombinedCheck : parsedAmount) * 100) / 100;
    const clientName = clients.find((c: any) => String(c.id) === form.clientId)?.name || "Client";
    const stampFor = (rem: number, hasDeposit: boolean, hasRef: boolean) => {
      const st = resolveAutoPaymentStage(payStages, {
        remainingBalance: rem,
        hasDepositAllocation: hasDeposit,
        hasRefund: hasRef,
      });
      return { processId: workflow?.id, stageId: st?.id, statusLabel: st?.name } as any;
    };
    const common = {
      clientId: form.clientId, method: form.method as any, date: form.date, paidAt: `${form.date}T12:00:00.000Z`,
      paymentType: form.type, reference: form.reference.trim() || undefined,
      ...(form.type === "Insurance" && form.insurer ? { insurancePayer: form.insurer, insurerName: form.insurer } : {}),
      ...(preSelectedClaimId ? { claimId: preSelectedClaimId } : {}),
      ...(linkedAppointmentId ? { appointmentId: linkedAppointmentId } : {}),
      ...(linkedProcessId ? { processId: linkedProcessId } : {}),
      ...(linkedStageId ? { stageId: linkedStageId } : {}),
      ...(linkedRecordId || linkedAppointmentId ? { recordId: linkedRecordId || linkedAppointmentId } : {}),
    };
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
    if (isRefundType && amount > totalRefundCombined + 0.009) {
      toast.error(`Refund payment (${fmtMoney(amount)}) cannot exceed linked invoices & payments (${fmtMoney(totalRefundCombined)})`);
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
      const refRem = Math.max(0, Math.round((amount - totalRefundCombined) * 100) / 100);
      const refStamp = stampFor(refRem, false, true);
      recordPayment([
        {
          ...common,
          ...refStamp,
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
      // Update refunded existing payments' stage to Payment Settled Negatively when their balance reaches 0
      const negStage = resolveAutoPaymentStage(payStages, {
        remainingBalance: 0,
        hasDepositAllocation: false,
        hasRefund: true,
      });
      if (negStage) {
        for (const e of refundPaymentEntries) {
          const orig = openClientPayments.find((x: any) => x.id === e.id);
          if (orig && Math.max(0, orig.unallocated - e.amt) <= 0.009) {
            setRecordedPaymentStage(String(e.id), negStage.id);
          }
        }
      }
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
      const createdStamp = stampFor(amount, false, false);
      recordPayment([{ ...common, ...createdStamp, invoiceId: "UNLINKED", isUnlinked: true, amount, note: form.notes.trim() || "Unlinked advance payment / Deposit", reference: form.reference.trim() || `UNL-${Date.now().toString().slice(-6)}`, status: "unlinked" } as any]);
      toast.success(`Payment of ${fmtMoney(amount)} saved (unlinked)`);
      onClose();
      return;
    }

    const allocObjs = entries.map((e) => {
      const inv = invoices.find((i) => i.id === e.id);
      return { invoiceId: e.id, invoiceNumber: inv?.invoiceNumber || e.id, amount: e.amt };
    });
    const remAfterAlloc = Math.max(0, Math.round((amount - totalAllocatedInput) * 100) / 100);
    const hasRemainder = remAfterAlloc > 0.009;
    const allocStamp = stampFor(remAfterAlloc, true, false);
    recordPayment([
      {
        ...common,
        ...allocStamp,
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
  const [manageApplyGroup, setManageApplyGroup] = useState(false);
  const [manageRefundInvGroup, setManageRefundInvGroup] = useState(false);
  const [manageRefundPayGroup, setManageRefundPayGroup] = useState(false);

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
      if (isCreate && preSelectedRefundPaymentId) {
        const targetPm = allContextPayments.find((p: any) => String(p.id) === String(preSelectedRefundPaymentId));
        const unalloc = targetPm ? Math.max(0, Math.round((Number((targetPm as any).remainingBalance ?? getPaymentUnallocatedBalance(targetPm)) || 0) * 100) / 100) : 0;
        setRefundPaymentRows([
          {
            key: `ref-pay-${preSelectedRefundPaymentId}-${Date.now()}`,
            paymentId: preSelectedRefundPaymentId,
            amount: unalloc > 0 ? String(unalloc) : "",
          },
        ]);
      } else {
        setRefundPaymentRows([{ key: `ref-pay-${Date.now()}`, paymentId: "", amount: "" }]);
      }
    }
  }, [isOpen, payment?.id, preSelectedInvoiceId, preSelectedRefundPaymentId]);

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
      ...(!isRefundPaymentType && (isCreate || canApplyToInvoice) ? [{ id: "apply", title: "Deposit Details" }] : []),
      ...(isRefundPaymentType && (isCreate || showRefundSection) ? [{ id: "refund_apply", title: "Refund Details" }] : []),
    ];
    const base: OverviewSection[] = activeBase.map((b: any) => ({ id: b.id, title: b.title, iconName: "credit-card" as any, isCustom: true, fieldKeys: [], module: "payment" as const, source: "system" as const, permissions: { canEdit: false, canHide: false, canAddFields: false } as any }));
    const custom: OverviewSection[] = customSecs.map((s) => ({ id: s.id, title: s.title, description: s.description, iconName: (s.iconName as any) || "layers", isCustom: false, fieldKeys: s.fieldKeys || [], module: "payment" as const, source: s.source || "custom", permissions: s.permissions || { canEdit: true, canHide: true, canAddFields: true } }));
    const all = [...base, ...custom];
    const ids = all.map((x) => x.id);
    const ordered = [...sectionOrder.filter((id) => ids.includes(id)), ...ids.filter((id) => !sectionOrder.includes(id))];
    return ordered.map((id, i) => { const s = all.find((x) => x.id === id)!; return { ...s, title: `${i + 1}. ${s.title.replace(/^\d+\.\s*/, "")}` }; });
  }, [sectionOrder, customSecs.length, isCreate, canApplyToInvoice, showRefundSection, isRefundPaymentType]);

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
                const lower = v.toLowerCase();
                const nextMethod =
                  lower === "insurance"
                    ? creditMethodName
                    : lower === "refund" && /credit/i.test(form.method)
                    ? firstNonCreditMethodName
                    : form.method;
                patch({ type: v, method: nextMethod, ...(lower === "refund" ? { amount: "" } : {}) });
                setSelectedApplyIds([]);
                setApplyAmounts({});
                setSelectedRefundIds([]);
                setRefundAmounts({});
                setRefundPaymentRows([{ key: `ref-pay-${Date.now()}`, paymentId: "", amount: "" }]);
              }}
            />
          )}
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
            <BookingSelect
              id="pay-method"
              label="Payment method"
              value={isInsuranceFormType ? creditMethodName : form.method}
              options={methodOptions}
              disabled={isInsuranceFormType}
              disabledHint="Insurance payments use Credit (Insurance/ EMI)"
              onChange={(v) => patch({ method: v })}
            />
          )}
        </Row>
        <Row label="Receipt # / Transaction ref" htmlFor="pay-ref">
          <input id="pay-ref" className={`${inputCls} ${ro ? "bg-surface-muted" : ""}`} readOnly={ro} value={ro ? payment?.referenceLabel || payment?.reference || "" : form.reference} onChange={(e) => patch({ reference: e.target.value })} placeholder="Optional" />
        </Row>
        <Row label="Notes" htmlFor="pay-notes" fullWidth>
          <textarea id="pay-notes" rows={2} className={`${inputCls} h-auto py-2 resize-none ${ro ? "bg-surface-muted" : ""}`} readOnly={ro} value={ro ? payment?.note || "" : form.notes} onChange={(e) => patch({ notes: e.target.value })} placeholder="Optional" />
        </Row>
        {!isCreate && payment && (() => {
          const doc = paymentDocs[0];
          const handleDownloadDoc = () => {
            if (!doc?.generatedContent) return;
            const isHtml = doc.generatedContent.trim().startsWith("<");
            const blob = new Blob([doc.generatedContent], {
              type: isHtml ? "text/html;charset=utf-8" : "text/plain;charset=utf-8",
            });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = isHtml
              ? `${doc.name.replace(/\.pdf$/i, "").replace(/[^a-zA-Z0-9._-]+/g, "_")}.html`
              : `${doc.name.replace(/\.pdf$/i, "").replace(/[^a-zA-Z0-9._-]+/g, "_")}.txt`;
            a.click();
            URL.revokeObjectURL(url);
          };

          return (
            <Row label="Document" fullWidth>
              {doc ? (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-[#1E293B]">
                        {doc.name}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        {doc.uploadedDate || "Generated receipt"}
                      </p>
                    </div>
                  </div>
                  {doc.generatedContent && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openHtmlPreviewWindow(doc.generatedContent!, doc.name)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadDoc}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-[12px] text-[#64748B]">
                  No receipt document generated yet.
                </div>
              )}
            </Row>
          );
        })()}
      </div>
    );
  };

  // Render the dedicated Payment Details section (Amount -> Link Invoice multi-select -> Group field -> Payment balance)
  const renderApplySection = () => {
    if (isRefundPaymentType) {
      return (
        <div className="rounded-xl border border-dashed border-line bg-surface-subtle/60 px-4 py-3 flex items-center gap-2.5 text-xs text-fg-muted">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>Blocked — Payment Details is only available for Self-Pay, Insurance, or Write-off payments.</span>
        </div>
      );
    }
    const activeApplyRows = applyRows.filter((r) => Boolean(r.invoiceId));
    const applyInvoiceOptions: BookingSelectOption[] = openClientInvoices.map((i) => ({
      value: i.id,
      label: i.invoiceNumber || i.id,
      meta: `Bal ${fmtMoney(getCategoryDueForInvoice(i))}`,
    }));

    const toggleApplyInvoice = (invId: string) => {
      const exists = applyRows.some((r) => r.invoiceId === invId);
      if (exists) {
        setApplyRows((prev) => prev.filter((r) => r.invoiceId !== invId));
        return;
      }
      const nextInv = openClientInvoices.find((i) => i.id === invId);
      const nextDue = nextInv ? getCategoryDueForInvoice(nextInv) : 0;
      const otherAllocated = applyRows.reduce(
        (s, r) => (!r.invoiceId ? s : s + Math.max(0, parseFloat(r.amount || "0") || 0)),
        0
      );
      const avail = Math.max(0, Math.round((depositAvailable - otherAllocated) * 100) / 100);
      const suggested = Math.round(Math.min(nextDue, avail) * 100) / 100;
      setApplyRows((prev) => [
        ...prev.filter((r) => Boolean(r.invoiceId)),
        { key: `dep-row-${invId}-${Date.now()}`, invoiceId: invId, amount: suggested > 0 ? String(suggested) : "" },
      ]);
    };

    return (
      <div className="space-y-3.5">
        <div className={gridCls}>
          <Row label="Amount" required htmlFor="pay-amount" error={err("amount")}>
            <input
              id="pay-amount"
              type="number"
              min="0"
              step="0.01"
              className={`${inputCls} ${ro ? "bg-surface-muted" : ""} tabular-nums`}
              readOnly={ro}
              value={ro ? String(view.amount) : form.amount}
              onChange={(e) => patch({ amount: e.target.value })}
              placeholder="0.00"
            />
          </Row>
        </div>

        <MultiLinkSelect
          label="Link Invoice"
          selectedIds={selectedApplyIds}
          options={applyInvoiceOptions}
          placeholder="Select invoices to link..."
          emptyText="No open invoices"
          onToggle={toggleApplyInvoice}
          onRemove={(id) => setApplyRows((prev) => prev.filter((r) => r.invoiceId !== id))}
        />

        {(() => {
          const clientAppts = appointmentService
            .getAppointments()
            .filter((a) => !form.clientId || String(a.clientId) === String(form.clientId));
          const apptOptions: BookingSelectOption[] = clientAppts.map((a) => ({
            value: String(a.id),
            label: `${a.title || "Appointment"} (#${a.id})`,
            meta: `${a.date}${a.time ? ` · ${a.time}` : ""}`,
          }));
          const selectedClientObj = clients.find((c: any) => String(c.id) === String(form.clientId));
          const clientProcNames = new Set((selectedClientObj?.processes || []).map((n: string) => n.toLowerCase()));
          const allProcs = getStoredProcesses().filter(
            (p) =>
              p.entityType !== "payment" &&
              (clientProcNames.size === 0 ||
                clientProcNames.has((p.name || "").toLowerCase()) ||
                p.entityType === "appointment" ||
                p.id === linkedProcessId)
          );
          const procOptions: BookingSelectOption[] = allProcs.map((p) => ({
            value: p.id,
            label: p.name,
            meta: p.entityType,
          }));
          const chosenProc = allProcs.find((p) => p.id === linkedProcessId);
          const stageOptions: BookingSelectOption[] = (chosenProc?.stages || []).map((s) => ({
            value: s.id,
            label: s.name,
          }));

          return (
            <div className="space-y-3">
              <div className={gridCls}>
                <Row label="Linked Appointment" htmlFor="pay-linked-appt">
                  <BookingSelect
                    id="pay-linked-appt"
                    value={linkedAppointmentId}
                    disabled={ro}
                    placeholder="Select appointment..."
                    options={apptOptions}
                    onChange={(apptId) => {
                      setLinkedAppointmentId(apptId);
                      const apt = clientAppts.find((a) => String(a.id) === String(apptId));
                      if (apt) {
                        if (apt.processId) setLinkedProcessId(apt.processId);
                        if (apt.currentStageId) setLinkedStageId(apt.currentStageId);
                        const linkedInv = openClientInvoices.find(
                          (i) =>
                            (apt.invoiceId && i.id === apt.invoiceId) ||
                            (i.appointmentId && String(i.appointmentId) === String(apt.id))
                        );
                        if (linkedInv && !selectedApplyIds.includes(linkedInv.id)) {
                          toggleApplyInvoice(linkedInv.id);
                        }
                      }
                    }}
                  />
                </Row>

                <Row label="Linked Process" htmlFor="pay-linked-proc">
                  <BookingSelect
                    id="pay-linked-proc"
                    value={linkedProcessId}
                    disabled={ro}
                    placeholder="Select process..."
                    options={procOptions}
                    onChange={(pid) => {
                      setLinkedProcessId(pid);
                      const p = allProcs.find((x) => x.id === pid);
                      setLinkedStageId(p?.stages?.[0]?.id || "");
                    }}
                  />
                </Row>
              </div>

              {(linkedProcessId || linkedStageId || linkedRecordId) && (
                <div className={gridCls}>
                  {linkedProcessId && (
                    <Row label="Linked Stage" htmlFor="pay-linked-stage">
                      <BookingSelect
                        id="pay-linked-stage"
                        value={linkedStageId}
                        disabled={ro}
                        placeholder="Select stage..."
                        options={stageOptions}
                        onChange={setLinkedStageId}
                      />
                    </Row>
                  )}
                  {(linkedRecordId || linkedAppointmentId) && (
                    <Row label="Record ID" htmlFor="pay-record-id">
                      <input
                        id="pay-record-id"
                        readOnly
                        className={`${inputCls} bg-surface-muted font-mono text-xs`}
                        value={linkedRecordId || linkedAppointmentId}
                      />
                    </Row>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {existingAllocations.length === 0 && activeApplyRows.length === 1 && !manageApplyGroup && (() => {
          const singleRow = activeApplyRows[0];
          const singleInv = openClientInvoices.find((i) => i.id === singleRow.invoiceId);
          return (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-subtle/50 px-3 py-2 text-xs">
              <div className="min-w-0 truncate text-fg-secondary">
                <span className="font-semibold text-fg">{singleInv?.invoiceNumber || singleRow.invoiceId}</span>
                <span className="mx-1.5 text-fg-muted">·</span>
                <span>Applied: <span className="font-semibold text-fg tabular-nums">{fmtMoney(parseFloat(singleRow.amount || "0") || 0)}</span></span>
              </div>
              <button
                type="button"
                onClick={() => setManageApplyGroup(true)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-primary-fg-600 hover:bg-primary-soft/60 cursor-pointer shrink-0"
                title="Manage payment applied"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })()}

        {(existingAllocations.length + activeApplyRows.length > 1 ||
          (existingAllocations.length === 1 && activeApplyRows.length === 0) ||
          (activeApplyRows.length === 1 && manageApplyGroup)) && (
        <div className="rounded-xl border border-line bg-surface overflow-hidden">
          <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_32px] gap-2.5 px-3 py-2 border-b border-line bg-surface-subtle/60 text-[10px] font-bold uppercase tracking-wider text-fg-muted items-center">
            <div className="inline-flex items-center gap-1">
              <span>Invoice ID</span>
              <InfoTooltip text="Identifier of the linked invoice" size="sm" />
            </div>
            <div className="inline-flex items-center gap-1">
              <span>Invoice Balance</span>
              <InfoTooltip text="Remaining unpaid balance on the invoice" size="sm" />
            </div>
            <div className="inline-flex items-center gap-1">
              <span>Applied Payment</span>
              <InfoTooltip text="Payment amount applied toward this invoice" size="sm" />
            </div>
            <span />
          </div>

          <div className="divide-y divide-line">
              {existingAllocations.map((alloc) => {
                const inv = invoices.find((i) => i.id === alloc.invoiceId);
                const due = inv ? getCategoryDueForInvoice(inv) : 0;
                const appliedAmt = Number(alloc.amount) || 0;
                return (
                  <div key={`existing-${alloc.invoiceId}`} className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_32px] gap-2.5 px-3 py-2 items-center bg-surface-subtle/30">
                    <input readOnly className={`${inputCls} h-9 bg-surface-muted font-semibold text-fg`} value={inv?.invoiceNumber || alloc.invoiceNumber || alloc.invoiceId} />
                    <input readOnly className={`${inputCls} h-9 bg-surface-muted text-fg-secondary tabular-nums`} value={fmtMoney(due)} />
                    <input readOnly className={`${inputCls} h-9 bg-surface-muted font-semibold text-fg tabular-nums`} value={fmtMoney(appliedAmt)} />
                    <span />
                  </div>
                );
              })}

              {activeApplyRows.map((row) => {
                  const inv = openClientInvoices.find((i) => i.id === row.invoiceId);
                  const due = inv ? getCategoryDueForInvoice(inv) : 0;
                  const otherAllocated = activeApplyRows.reduce(
                    (s, r) => (r.key === row.key ? s : s + Math.max(0, parseFloat(r.amount || "0") || 0)),
                    0
                  );
                  const maxAllowed = Math.max(0, Math.min(due, Math.round((depositAvailable - otherAllocated) * 100) / 100));
                  return (
                    <div key={row.key} className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_32px] gap-2.5 px-3 py-2 items-center bg-surface">
                      <input readOnly className={`${inputCls} h-9 bg-surface-muted font-semibold text-fg`} value={inv?.invoiceNumber || row.invoiceId} />
                      <input readOnly className={`${inputCls} h-9 bg-surface-muted text-fg-secondary tabular-nums`} value={inv ? fmtMoney(due) : "-"} />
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
                      <button
                        type="button"
                        onClick={() => setApplyRows((prev) => prev.filter((r) => r.key !== row.key))}
                        className="text-fg-muted hover:text-rose-600 cursor-pointer p-1 flex items-center justify-center"
                        title="Remove invoice"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
            </div>
        </div>
        )}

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

  // Render the dedicated Refund Details section (Link Invoice / Link Payment -> Group fields -> Auto-computed Refund Amount)
  const renderRefundSection = () => {
    if (!isRefundPaymentType) {
      return (
        <div className="rounded-xl border border-dashed border-line bg-surface-subtle/60 px-4 py-3 flex items-center gap-2.5 text-xs text-fg-muted">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>Blocked — Refund Details is only available when Payment type is Refund.</span>
        </div>
      );
    }
    const existingRefundAllocs: Array<{ invoiceId: string; invoiceNumber?: string; amount: number }> =
      Array.isArray(payment?.refundAllocations) ? payment.refundAllocations : [];
    const baseAmt = Math.abs(depositAvailable);
    const availForRefund = isCreate ? Infinity : Math.max(0, Math.round((baseAmt - totalRefundPaymentInput) * 100) / 100);
    const availForRefundPay = isCreate ? Infinity : Math.max(0, Math.round((baseAmt - totalRefundAllocatedInput) * 100) / 100);
    const totalRefundCombined = Math.round((totalRefundAllocatedInput + totalRefundPaymentInput) * 100) / 100;

    const activeRefundRows = refundRows.filter((r) => Boolean(r.invoiceId));
    const activeRefundPayRows = refundPaymentRows.filter((r) => Boolean(r.paymentId));

    const refundInvOptions: BookingSelectOption[] = openRefundInvoices.map((i) => ({
      value: i.id,
      label: i.invoiceNumber || i.id,
      meta: `Bal -${fmtMoney(Math.abs(getInvoiceCategoryBreakdown(i, allContextPayments).totalBalance))}`,
    }));

    const refundPayOptions: BookingSelectOption[] = openClientPayments.map((p: any) => ({
      value: p.id,
      label: `${p.shortId} · ${p.paymentType || "Self-Pay"}`,
      meta: `Bal ${fmtMoney(Number(p.unallocated) || 0)}`,
    }));

    const toggleRefundInvoice = (invId: string) => {
      const exists = refundRows.some((r) => r.invoiceId === invId);
      if (exists) {
        setRefundRows((prev) => prev.filter((r) => r.invoiceId !== invId));
        return;
      }
      const nextInv = openRefundInvoices.find((i) => i.id === invId);
      const nextDue = nextInv ? Math.abs(getInvoiceCategoryBreakdown(nextInv, allContextPayments).totalBalance) : 0;
      const otherAllocated = refundRows.reduce(
        (s, r) => (!r.invoiceId ? s : s + Math.max(0, parseFloat(r.amount || "0") || 0)),
        0
      );
      const avail = isCreate ? nextDue : Math.max(0, Math.round((availForRefund - otherAllocated) * 100) / 100);
      const suggested = Math.round(Math.min(nextDue, avail) * 100) / 100;
      setRefundRows((prev) => [
        ...prev.filter((r) => Boolean(r.invoiceId)),
        { key: `ref-row-${invId}-${Date.now()}`, invoiceId: invId, amount: suggested > 0 ? String(suggested) : "" },
      ]);
    };

    const toggleRefundPayment = (payId: string) => {
      const exists = refundPaymentRows.some((r) => r.paymentId === payId);
      if (exists) {
        setRefundPaymentRows((prev) => prev.filter((r) => r.paymentId !== payId));
        return;
      }
      const nextPm = openClientPayments.find((p: any) => p.id === payId);
      const nextDue = nextPm ? Number(nextPm.unallocated) || 0 : 0;
      const otherAllocated = refundPaymentRows.reduce(
        (s, r) => (!r.paymentId ? s : s + Math.max(0, parseFloat(r.amount || "0") || 0)),
        0
      );
      const avail = isCreate ? nextDue : Math.max(0, Math.round((availForRefundPay - otherAllocated) * 100) / 100);
      const suggested = Math.round(Math.min(nextDue, avail) * 100) / 100;
      setRefundPaymentRows((prev) => [
        ...prev.filter((r) => Boolean(r.paymentId)),
        { key: `ref-pay-${payId}-${Date.now()}`, paymentId: payId, amount: suggested > 0 ? String(suggested) : "" },
      ]);
    };

    return (
      <div className="space-y-3.5">
        {(isCreate || baseAmt > 0) && (
          <div className={gridCls}>
            <MultiLinkSelect
              label="Link Invoice"
              selectedIds={selectedRefundIds}
              options={refundInvOptions}
              placeholder="Select refund invoices..."
              emptyText="No refund invoices"
              onToggle={toggleRefundInvoice}
              onRemove={(id) => setRefundRows((prev) => prev.filter((r) => r.invoiceId !== id))}
            />
            <MultiLinkSelect
              label="Link Payment"
              selectedIds={activeRefundPayRows.map((r) => r.paymentId)}
              options={refundPayOptions}
              placeholder="Select existing payments..."
              emptyText="No payments with balance"
              onToggle={toggleRefundPayment}
              onRemove={(id) => setRefundPaymentRows((prev) => prev.filter((r) => r.paymentId !== id))}
            />
          </div>
        )}

        {existingRefundAllocs.length === 0 && activeRefundRows.length === 1 && !manageRefundInvGroup && (() => {
          const singleRow = activeRefundRows[0];
          const singleInv = openRefundInvoices.find((i) => i.id === singleRow.invoiceId);
          return (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-subtle/50 px-3 py-2 text-xs">
              <div className="min-w-0 truncate text-fg-secondary">
                <span className="font-semibold text-fg">{singleInv?.invoiceNumber || singleRow.invoiceId}</span>
                <span className="mx-1.5 text-fg-muted">·</span>
                <span>Applied Refund: <span className="font-semibold text-fg tabular-nums">{fmtMoney(parseFloat(singleRow.amount || "0") || 0)}</span></span>
              </div>
              <button
                type="button"
                onClick={() => setManageRefundInvGroup(true)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-primary-fg-600 hover:bg-primary-soft/60 cursor-pointer shrink-0"
                title="Manage refund applied"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })()}

        {(existingRefundAllocs.length + activeRefundRows.length > 1 ||
          (existingRefundAllocs.length === 1 && activeRefundRows.length === 0) ||
          (activeRefundRows.length === 1 && manageRefundInvGroup)) && (
          <div className="rounded-xl border border-line bg-surface overflow-hidden">
            <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_32px] gap-2.5 px-3 py-2 border-b border-line bg-surface-subtle/60 text-[10px] font-bold uppercase tracking-wider text-fg-muted items-center">
              <div className="inline-flex items-center gap-1">
                <span>Invoice ID</span>
                <InfoTooltip text="Identifier of the linked refund invoice" size="sm" />
              </div>
              <div className="inline-flex items-center gap-1">
                <span>Invoice Balance</span>
                <InfoTooltip text="Remaining refundable balance on this invoice" size="sm" />
              </div>
              <div className="inline-flex items-center gap-1">
                <span>Applied Refund</span>
                <InfoTooltip text="Refund amount applied toward this invoice" size="sm" />
              </div>
              <span />
            </div>

            <div className="divide-y divide-line">
              {existingRefundAllocs.map((alloc) => {
                const inv = invoices.find((i) => i.id === alloc.invoiceId);
                const due = inv ? Math.max(0, Math.round(((inv.total || 0) - (inv.amountPaid || 0)) * 100) / 100) : 0;
                const appliedAmt = Number(alloc.amount) || 0;
                return (
                  <div key={`existing-ref-${alloc.invoiceId}`} className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_32px] gap-2.5 px-3 py-2 items-center bg-surface-subtle/30">
                    <input readOnly className={`${inputCls} h-9 bg-surface-muted font-semibold text-fg`} value={inv?.invoiceNumber || alloc.invoiceNumber || alloc.invoiceId} />
                    <input readOnly className={`${inputCls} h-9 bg-surface-muted text-fg-secondary tabular-nums`} value={fmtMoney(due)} />
                    <input readOnly className={`${inputCls} h-9 bg-surface-muted font-semibold text-fg tabular-nums`} value={`-${fmtMoney(appliedAmt)}`} />
                    <span />
                  </div>
                );
              })}

              {(isCreate || baseAmt > 0) &&
                activeRefundRows.map((row) => {
                  const inv = openRefundInvoices.find((i) => i.id === row.invoiceId);
                  const due = inv ? Math.abs(getInvoiceCategoryBreakdown(inv, allContextPayments).totalBalance) : 0;
                  const otherRefundAllocated = activeRefundRows.reduce(
                    (s, r) => (r.key === row.key ? s : s + Math.max(0, parseFloat(r.amount || "0") || 0)),
                    0
                  );
                  const maxRefundAllowed = Math.max(0, Math.min(due, Math.round((availForRefund - otherRefundAllocated) * 100) / 100));
                  return (
                    <div key={row.key} className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_32px] gap-2.5 px-3 py-2 items-center bg-surface">
                      <input readOnly className={`${inputCls} h-9 bg-surface-muted font-semibold text-fg`} value={inv?.invoiceNumber || row.invoiceId} />
                      <input readOnly className={`${inputCls} h-9 bg-surface-muted text-fg-secondary tabular-nums`} value={inv ? fmtMoney(due) : "-"} />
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
                      <button
                        type="button"
                        onClick={() => setRefundRows((prev) => prev.filter((r) => r.key !== row.key))}
                        className="text-fg-muted hover:text-rose-600 cursor-pointer p-1 flex items-center justify-center"
                        title="Remove invoice"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {(isCreate || baseAmt > 0) && activeRefundPayRows.length === 1 && !manageRefundPayGroup && (() => {
          const singleRow = activeRefundPayRows[0];
          const singlePm = openClientPayments.find((p: any) => p.id === singleRow.paymentId);
          return (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-subtle/50 px-3 py-2 text-xs">
              <div className="min-w-0 truncate text-fg-secondary">
                <span className="font-semibold text-fg">{singlePm?.shortId || singleRow.paymentId}</span>
                <span className="mx-1.5 text-fg-muted">·</span>
                <span>Applied Refund: <span className="font-semibold text-fg tabular-nums">{fmtMoney(parseFloat(singleRow.amount || "0") || 0)}</span></span>
              </div>
              <button
                type="button"
                onClick={() => setManageRefundPayGroup(true)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-primary-fg-600 hover:bg-primary-soft/60 cursor-pointer shrink-0"
                title="Manage refund applied"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })()}

        {(isCreate || baseAmt > 0) && (activeRefundPayRows.length > 1 || (activeRefundPayRows.length === 1 && manageRefundPayGroup)) && (
          <div className="rounded-xl border border-line bg-surface overflow-hidden">
            <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_32px] gap-2.5 px-3 py-2 border-b border-line bg-surface-subtle/60 text-[10px] font-bold uppercase tracking-wider text-fg-muted items-center">
              <div className="inline-flex items-center gap-1">
                <span>Payment ID</span>
                <InfoTooltip text="Identifier of the linked payment being refunded" size="sm" />
              </div>
              <div className="inline-flex items-center gap-1">
                <span>Payment Balance</span>
                <InfoTooltip text="Unallocated balance available to refund on this payment" size="sm" />
              </div>
              <div className="inline-flex items-center gap-1">
                <span>Applied Refund</span>
                <InfoTooltip text="Refund amount applied toward this payment" size="sm" />
              </div>
              <span />
            </div>

            <div className="divide-y divide-line">
              {activeRefundPayRows.map((row) => {
                const pm = openClientPayments.find((p: any) => p.id === row.paymentId);
                const due = pm ? Number(pm.unallocated) || 0 : 0;
                const otherPayAllocated = activeRefundPayRows.reduce(
                  (s, r) => (r.key === row.key ? s : s + Math.max(0, parseFloat(r.amount || "0") || 0)),
                  0
                );
                const maxPayAllowed = Math.max(0, Math.min(due, Math.round((availForRefundPay - otherPayAllocated) * 100) / 100));
                return (
                  <div key={row.key} className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_32px] gap-2.5 px-3 py-2 items-center bg-surface">
                    <input readOnly className={`${inputCls} h-9 bg-surface-muted font-semibold text-fg`} value={pm?.shortId || row.paymentId} />
                    <input readOnly className={`${inputCls} h-9 bg-surface-muted text-fg-secondary tabular-nums`} value={pm ? fmtMoney(due) : "-"} />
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
                    <button
                      type="button"
                      onClick={() => setRefundPaymentRows((prev) => prev.filter((r) => r.key !== row.key))}
                      className="text-fg-muted hover:text-rose-600 cursor-pointer p-1 flex items-center justify-center"
                      title="Remove payment"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className={gridCls}>
          <Row
            label={
              <span className="inline-flex items-center gap-1.5">
                <span>Refund Amount</span>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-primary-soft text-primary-fg-600 border border-primary-subtle">fx</span>
              </span>
            }
            htmlFor="pay-refund-amt-auto"
          >
            <input
              id="pay-refund-amt-auto"
              readOnly
              className={`${inputCls} bg-surface-muted font-semibold tabular-nums`}
              value={fmtMoney(ro ? Math.abs(view.amount) : totalRefundCombined)}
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
      headerRight={
        workflowOptions.length > 0 ? (
          <div className="flex items-center gap-2 shrink-0 mr-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">Workflow</span>
            <PremiumSelect
              size="sm"
              ariaLabel="Payment workflow"
              value={workflow?.id || ""}
              options={workflowOptions.map((w) => ({ value: w.value, label: w.label }))}
              onChange={changeWorkflow}
              className="!w-auto min-w-[165px]"
            />
          </div>
        ) : undefined
      }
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
