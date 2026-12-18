import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, ChevronDown, CreditCard, FileText, Plus, Settings, X } from "lucide-react";
import { toast } from "sonner";
import { CustomSideDrawer } from "../ui/drawer";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { useInvoices } from "../../context/InvoiceContext";
import { useClients } from "../../../lib/clientsStore";
import { fmtMoney, regionOf } from "../../../lib/regionMoney";
import {
  PAYMENT_SETTINGS_EVENT,
  PaymentOptionItem,
  getActivePaymentMethods,
  getActivePaymentTypes,
  getActiveInsuranceProviders,
} from "../../../lib/paymentSettingsStore";
import {
  addDeposit,
  consumeClientDeposit,
  consumeSelectedDeposits,
  refundDeposit,
  getStoredDeposits,
} from "../../../lib/depositsStore";
import { getStoredProcesses } from "../../../lib/useProcessStore";
import { invoiceService } from "../../../lib/invoiceService";
import { linkPayment } from "../../../lib/paymentLinking";
import { autoGeneratePaymentReceiptDocument } from "../../../lib/receiptTemplatesStore";
import PaymentSettingsDrawer from "./PaymentSettingsDrawer";
import type { InvoiceStatus } from "../../types/invoiceTypes";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  clientId?: string;
  clientName?: string;
  preSelectedInvoiceId?: string | null;
  preSelectedClaimId?: string | null;
  defaultFrom?: "patient" | "insurer";
  existingPayment?: any | null;
}

export default function RecordPaymentModal({
  isOpen,
  onClose,
  clientId,
  clientName,
  preSelectedInvoiceId,
  defaultFrom,
  existingPayment,
}: Props) {
  const { invoices, payments, recordPayment, updateInvoice } = useInvoices();
  const { clients } = useClients();

  const [mode, setMode] = useState<"apply" | "deposit" | "refund">("apply");
  const [selectedClientId, setSelectedClientId] = useState<string>(clientId || "");
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<string[]>(
    preSelectedInvoiceId ? [preSelectedInvoiceId] : []
  );
  const [invoiceAllocations, setInvoiceAllocations] = useState<Record<string, string>>({});
  const [invoiceDropdownOpen, setInvoiceDropdownOpen] = useState<boolean>(false);
  const invoiceDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!invoiceDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (invoiceDropdownRef.current && !invoiceDropdownRef.current.contains(e.target as Node)) {
        setInvoiceDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [invoiceDropdownOpen]);
  const [selectedDepositIds, setSelectedDepositIds] = useState<string[]>([]);
  const [refundTargetPaymentId, setRefundTargetPaymentId] = useState<string>("");
  const [paymentType, setPaymentType] = useState<string>(defaultFrom === "insurer" ? "Insurance" : "Self-Pay");
  const [amount, setAmount] = useState<string>("0");
  const [paymentDate, setPaymentDate] = useState<string>(() => new Date().toISOString().split("T")[0]);
  const [paymentMethod, setPaymentMethod] = useState<string>("Card");
  const [refundFromAccount, setRefundFromAccount] = useState<string>(
    "Clinic Bank Account (HDFC •••• 4821)"
  );
  const [reference, setReference] = useState<string>("");
  const [notes, setNotes] = useState<string>("");

  const [methods, setMethods] = useState<PaymentOptionItem[]>(getActivePaymentMethods);
  const [types, setTypes] = useState<PaymentOptionItem[]>(getActivePaymentTypes);
  const [providers, setProviders] = useState<PaymentOptionItem[]>(getActiveInsuranceProviders);
  const [insuranceProvider, setInsuranceProvider] = useState<string>("");
  const [settingsDrawer, setSettingsDrawer] = useState<{ open: boolean; tab: "methods" | "types" | "providers" }>({
    open: false,
    tab: "methods",
  });

  useEffect(() => {
    const sync = () => {
      setMethods(getActivePaymentMethods());
      setTypes(getActivePaymentTypes());
      setProviders(getActiveInsuranceProviders());
    };
    window.addEventListener(PAYMENT_SETTINGS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PAYMENT_SETTINGS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    if (existingPayment) {
      setSelectedClientId(existingPayment.clientId || clientId || "");
      setSelectedInvoiceIds([]);
      setInvoiceAllocations({});
      setSelectedDepositIds([]);
      setMode("apply");

      const rawType = String(existingPayment.paymentType || existingPayment.source || "Self-Pay")
        .replace(/_/g, " ")
        .trim()
        .toLowerCase();
      const matchedType =
        types.find((t) => t.name.toLowerCase() === rawType)?.name ||
        (rawType === "patient" || rawType === "self pay" || rawType === "self-pay" ? "Self-Pay" : undefined) ||
        (rawType === "insurer" || rawType === "insurance" ? "Insurance" : undefined) ||
        existingPayment.paymentType ||
        "Self-Pay";
      setPaymentType(matchedType);
      setInsuranceProvider(existingPayment.insurancePayer || existingPayment.insurerName || "");

      const rawMethod = String(existingPayment.method || "Card")
        .replace(/_/g, " ")
        .trim()
        .toLowerCase();
      const matchedMethod =
        methods.find((m) => m.name.toLowerCase() === rawMethod)?.name ||
        existingPayment.method ||
        "Card";
      setPaymentMethod(matchedMethod);

      setPaymentDate(
        existingPayment.date ||
          (existingPayment.paidAt ? String(existingPayment.paidAt).slice(0, 10) : new Date().toISOString().split("T")[0])
      );
      setReference(existingPayment.reference || "");
      setNotes(existingPayment.note || "");
      const bal = Number(existingPayment.remainingBalance ?? existingPayment.amount ?? 0);
      setAmount(bal > 0 ? String(Math.round(bal * 100) / 100) : "0");
      return;
    }
    const preInv = preSelectedInvoiceId ? invoices.find((i) => i.id === preSelectedInvoiceId) : undefined;
    const nextCid = clientId || preInv?.clientId || "";
    setSelectedClientId(nextCid);
    setSelectedInvoiceIds(preSelectedInvoiceId ? [preSelectedInvoiceId] : []);
    setSelectedDepositIds([]);
    setMode("apply");
    setPaymentType(defaultFrom === "insurer" ? "Insurance" : "Self-Pay");
    setPaymentDate(new Date().toISOString().split("T")[0]);
    setReference("");
    setNotes("");
    if (preInv) {
      const due = Math.max(0, (preInv.total || 0) - (preInv.amountPaid || 0));
      const dueStr = due > 0 ? String(Math.round(due * 100) / 100) : "0";
      setInvoiceAllocations({ [preInv.id]: dueStr });
      setAmount(dueStr);
    } else {
      setInvoiceAllocations({});
      setAmount("0");
    }
  }, [isOpen, clientId, preSelectedInvoiceId, defaultFrom, invoices, existingPayment]);

  const clientInvoices = useMemo(() => {
    if (!selectedClientId) return [];
    return invoices.filter((i) => i.clientId === selectedClientId);
  }, [invoices, selectedClientId]);

  const selectedInvoices = useMemo(
    () => clientInvoices.filter((i) => selectedInvoiceIds.includes(i.id)),
    [clientInvoices, selectedInvoiceIds]
  );

  const totalAllocated = useMemo(() => {
    const sum = selectedInvoiceIds.reduce((acc, id) => {
      const val = parseFloat(invoiceAllocations[id] || "0");
      return acc + (isNaN(val) || val < 0 ? 0 : val);
    }, 0);
    return Math.round(sum * 100) / 100;
  }, [selectedInvoiceIds, invoiceAllocations]);

  const selectedClientName = useMemo(() => {
    if (selectedClientId) {
      return clients.find((c) => c.id === selectedClientId)?.name || clientName || "Client";
    }
    return clientName || "Client";
  }, [clients, selectedClientId, clientName]);

  const clientDeposits = useMemo(() => {
    if (!selectedClientId) return [];
    const nameLower = selectedClientName.trim().toLowerCase();
    return getStoredDeposits().filter(
      (d) => d.clientId === selectedClientId || (nameLower && d.clientName.trim().toLowerCase() === nameLower)
    );
  }, [selectedClientId, selectedClientName, isOpen]);

  const availableDeposit = useMemo(() => {
    if (!selectedClientId) return 0;
    return Math.round(
      clientDeposits.reduce((sum, d) => sum + (Number(d.remainingBalance) || 0), 0) * 100
    ) / 100;
  }, [selectedClientId, clientDeposits]);

  const currencyLabel = useMemo(() => (regionOf() === "IN" ? "INR" : "USD"), []);

  const clientUnlinkedPayments = useMemo(() => {
    if (!selectedClientId) return [];
    const refundedAmounts = new Map<string, number>();
    payments.forEach((p: any) => {
      const amt = Number(p.amount) || 0;
      const isRef = amt < 0 || String(p.paymentType || "").toLowerCase() === "refund";
      if (!isRef) return;
      const mRef = /^REF-(.+)$/i.exec(String(p.reference || ""));
      const targetId = mRef?.[1]?.trim() || /(pay_\d+)/i.exec(String(p.note || ""))?.[1]?.trim();
      if (targetId) {
        refundedAmounts.set(
          targetId,
          Math.round(((refundedAmounts.get(targetId) || 0) + Math.abs(amt)) * 100) / 100
        );
      }
    });
    return payments
      .map((p: any) => {
        const amt = Number(p.amount) || 0;
        const refunded = refundedAmounts.get(String(p.id)) || 0;
        const remaining = Math.max(0, Math.round((amt - refunded) * 100) / 100);
        return { ...p, remainingRefundable: remaining };
      })
      .filter(
        (p: any) =>
          p.clientId === selectedClientId &&
          (!p.invoiceId || p.invoiceId === "UNLINKED" || p.isUnlinked) &&
          Number(p.amount) > 0 &&
          p.remainingRefundable > 0
      );
  }, [payments, selectedClientId]);

  const parsedAmount = parseFloat(amount);
  const remainingToAllocate = Math.round(((isNaN(parsedAmount) ? 0 : parsedAmount) - totalAllocated) * 100) / 100;
  const hasValidAllocations =
    selectedInvoiceIds.length > 0 &&
    selectedInvoiceIds.every((id) => {
      const v = parseFloat(invoiceAllocations[id] || "0");
      return !isNaN(v) && v > 0;
    }) &&
    !isNaN(parsedAmount) &&
    parsedAmount > 0 &&
    totalAllocated <= parsedAmount + 0.009;
  const canSubmit =
    Boolean(selectedClientId) &&
    !isNaN(parsedAmount) &&
    parsedAmount > 0 &&
    (mode === "deposit" || mode === "refund" || hasValidAllocations);

  const handleSave = () => {
    if (!selectedClientId) {
      toast.error("Please select a client");
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      toast.error("Please enter a valid payment amount");
      return;
    }

    const roundedAmount = Math.round(parsedAmount * 100) / 100;

    if (mode === "refund" || (mode === "deposit" && paymentType.toLowerCase() === "refund")) {
      const targetPmt = clientUnlinkedPayments.find((p: any) => p.id === refundTargetPaymentId);
      const maxRefundable = targetPmt ? Number(targetPmt.remainingRefundable ?? targetPmt.amount) || 0 : 0;
      if (targetPmt && roundedAmount > maxRefundable + 0.001) {
        toast.error(`Refund cannot exceed available balance (${fmtMoney(maxRefundable)})`);
        return;
      }
      recordPayment([
        {
          invoiceId: "UNLINKED",
          isUnlinked: true,
          clientId: selectedClientId,
          amount: -Math.abs(roundedAmount),
          method: paymentMethod as any,
          date: paymentDate,
          paidAt: `${paymentDate}T12:00:00.000Z`,
          reference:
            reference.trim() ||
            (targetPmt ? `REF-${targetPmt.id}` : `REF-${Date.now().toString().slice(-6)}`),
          note:
            notes.trim() ||
            (targetPmt
              ? `Refund for ${targetPmt.id} · From ${refundFromAccount}`
              : `Refund payment · From ${refundFromAccount}`),
          refundFromAccount,
          paymentType: "Refund",
          status: "settled",
        } as any,
      ]);
      toast.success(`Refund of -${fmtMoney(roundedAmount)} recorded`);
      onClose();
      return;
    }

    if (mode === "deposit") {

      // Save deposit directly as an unlinked payment
      recordPayment([
        {
          invoiceId: "UNLINKED",
          isUnlinked: true,
          clientId: selectedClientId,
          amount: roundedAmount,
          method: paymentMethod as any,
          date: paymentDate,
          paidAt: `${paymentDate}T12:00:00.000Z`,
          reference: reference.trim() || `UNL-${Date.now().toString().slice(-6)}`,
          note: notes.trim() || "Unlinked advance payment / Deposit",
          paymentType,
          status: "unlinked",
        } as any,
      ]);
      toast.success(`Unlinked payment of ${fmtMoney(roundedAmount)} saved`);
      onClose();
      return;
    }

    if (selectedInvoices.length === 0) {
      toast.error("Please select at least one target invoice");
      return;
    }

    const allocations = selectedInvoices
      .map((inv) => ({
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber || inv.id,
        amount: Math.round((parseFloat(invoiceAllocations[inv.id] || "0") || 0) * 100) / 100,
      }))
      .filter((a) => a.amount > 0);

    if (allocations.length !== selectedInvoices.length) {
      toast.error("Enter a valid amount (> 0) for each selected invoice");
      return;
    }

    const totalAllocatedAmt = Math.round(allocations.reduce((s, a) => s + a.amount, 0) * 100) / 100;
    if (totalAllocatedAmt <= 0) {
      toast.error("Total allocated payment must be greater than 0");
      return;
    }
    if (totalAllocatedAmt > roundedAmount + 0.009) {
      toast.error(`Allocated total (${fmtMoney(totalAllocatedAmt)}) cannot exceed Payment Amount (${fmtMoney(roundedAmount)})`);
      return;
    }

    if (existingPayment) {
      const availBal = Number(existingPayment.remainingBalance ?? existingPayment.amount ?? 0);
      if (totalAllocatedAmt > availBal + 0.009) {
        toast.error(`Cannot apply more than available payment balance (${fmtMoney(availBal)})`);
        return;
      }
      for (const alloc of allocations) {
        const res = linkPayment(existingPayment.id, alloc.invoiceId, alloc.amount);
        if (res.ok === false) {
          toast.error(res.error);
          return;
        }
      }
    } else {
      if (paymentMethod === "Deposit") {
        const usableDeposits = clientDeposits.filter((d) => d.remainingBalance > 0);
        const chosenIds = selectedDepositIds.length > 0 ? selectedDepositIds : usableDeposits.map((d) => d.id);
        const selectedTotal = Math.round(
          usableDeposits
            .filter((d) => chosenIds.includes(d.id))
            .reduce((sum, d) => sum + (Number(d.remainingBalance) || 0), 0) * 100
        ) / 100;
        if (chosenIds.length === 0 || selectedTotal <= 0) {
          toast.error("Please select at least one deposit with available balance");
          return;
        }
        if (roundedAmount > selectedTotal) {
          toast.error(`Selected deposits cover ${fmtMoney(selectedTotal)} (need ${fmtMoney(roundedAmount)})`);
          return;
        }
        consumeSelectedDeposits(chosenIds, roundedAmount);
      }

      recordPayment([
        {
          invoiceId: allocations[0].invoiceId,
          invoiceNumber: allocations.map((a) => a.invoiceNumber).join(", "),
          allocations,
          clientId: selectedClientId,
          amount: roundedAmount,
          method: paymentMethod as any,
          date: paymentDate,
          paidAt: `${paymentDate}T12:00:00.000Z`,
          reference: reference.trim() || undefined,
          note: notes.trim() || undefined,
          paymentType,
          ...(paymentType === "Insurance" && insuranceProvider
            ? { insurancePayer: insuranceProvider, insurerName: insuranceProvider }
            : {}),
          status: "settled",
        } as any,
      ]);
      autoGeneratePaymentReceiptDocument({
        id: `pay-${allocations[0].invoiceId}-${Date.now()}`,
        clientId: selectedClientId,
        clientName: selectedClientName,
        invoiceId: allocations[0].invoiceId,
        date: paymentDate,
        method: paymentMethod,
        paymentType,
        reference: reference.trim() || undefined,
        amount: roundedAmount,
      });
    }

    const procs = getStoredProcesses();
    allocations.forEach((alloc) => {
      const inv = selectedInvoices.find((i) => i.id === alloc.invoiceId);
      if (!inv) return;
      const newPaid = Math.round(((inv.amountPaid || 0) + alloc.amount) * 100) / 100;
      const isFullPaid = newPaid + 0.009 >= (inv.total || 0) && (inv.total || 0) > 0;
      const nextStatus: InvoiceStatus = isFullPaid ? "paid" : "partial";
      const invWf =
        procs.find((p) => p.id === inv.processId) ||
        procs.find((p) => p.entityType === "invoice");
      const invStages = invWf?.stages || [];
      const targetStage = isFullPaid
        ? invStages.find((s) => /full\s*paid|^paid$|won/i.test(s.name.trim()))
        : invStages.find((s) => /partial|payment\s*recorded/i.test(s.name.trim()));
      const nextLabel = targetStage?.name || (isFullPaid ? "Paid" : "Partial payment");
      const nextStageId = targetStage?.id;
      const shouldAdvanceStage = newPaid > 0;

      updateInvoice(inv.id, {
        amountPaid: newPaid,
        ...(shouldAdvanceStage
          ? {
              status: nextStatus,
              statusLabel: nextLabel,
              ...(nextStageId ? { currentStageId: nextStageId } : {}),
            }
          : {}),
      } as any);
      if (shouldAdvanceStage && nextStageId) {
        invoiceService.moveToStage(inv.id, nextStageId, {
          type: "manual",
          ruleName: `Moved to ${nextLabel}`,
        });
      }
    });

    toast.success(
      allocations.length > 1
        ? `Payment of ${fmtMoney(roundedAmount)} recorded across ${allocations.length} invoices`
        : `Payment of ${fmtMoney(roundedAmount)} recorded`
    );
    onClose();
  };

  return (
    <>
      <CustomSideDrawer
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="sm:max-w-xl w-full"
        title={
          <div>
            <h3 className="text-[17px] font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
              {existingPayment ? "Apply Payment to Invoice" : mode === "refund" ? "Process Refund" : "Record Payment"}
            </h3>
            <p className="text-xs text-fg-muted mt-0.5">
              {existingPayment
                ? `${selectedClientName || "Client"} · ${existingPayment.shortId || existingPayment.id}`
                : selectedClientName || "Client"}
            </p>
          </div>
        }
        footer={
          <div className="flex w-full items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xl border border-line px-4 text-sm font-semibold text-fg-secondary hover:bg-surface-subtle cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!canSubmit}
              data-testid="save-payment"
              className="h-10 rounded-xl bg-emphasis-soft hover:bg-emphasis px-5 text-sm font-semibold text-white flex items-center gap-2 disabled:opacity-45 cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              {existingPayment ? "Apply Payment" : mode === "refund" ? "Process Refund" : "Record Payment"}
            </button>
          </div>
        }
      >
        <div className="space-y-4 py-1" data-testid="add-payment-form">
          <div className="rounded-2xl border border-line bg-surface p-4 space-y-4 shadow-2xs">
            {/* 1. Client (always at top) */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                Client <span className="text-danger-fg-500">*</span>
              </label>
              <Select
                value={selectedClientId || undefined}
                disabled={Boolean(existingPayment)}
                onValueChange={(v) => {
                  setSelectedClientId(v);
                  setSelectedInvoiceIds([]);
                  setInvoiceAllocations({});
                  setSelectedDepositIds([]);
                }}
              >
                <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs text-fg shadow-none">
                  <SelectValue placeholder="Select client" />
                </SelectTrigger>
                <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg max-h-60">
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id} className="text-xs rounded-lg cursor-pointer">
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* 2. What is this payment for? (Dropdown) */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                What is this payment for? <span className="text-danger-fg-500">*</span>
              </label>
              <Select
                value={mode}
                disabled={Boolean(existingPayment)}
                onValueChange={(v) => {
                  const nextMode = v as "apply" | "deposit" | "refund";
                  setMode(nextMode);
                  setRefundTargetPaymentId("");
                  if (nextMode === "refund") {
                    setPaymentType("Refund");
                  } else if (nextMode === "apply" && paymentType.toLowerCase() === "refund") {
                    setPaymentType("Self-Pay");
                  }
                }}
              >
                <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs font-medium text-fg shadow-none">
                  <SelectValue placeholder="Select purpose" />
                </SelectTrigger>
                <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg">
                  <SelectItem value="apply" className="text-xs rounded-lg cursor-pointer">Invoice</SelectItem>
                  <SelectItem value="deposit" className="text-xs rounded-lg cursor-pointer">Deposit</SelectItem>
                  <SelectItem value="refund" className="text-xs rounded-lg cursor-pointer">Refund</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* 3. Target Invoices (multi-select dropdown, when mode is apply) */}
            {mode === "apply" && (
              <div ref={invoiceDropdownRef} className="relative">
                <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                  Invoices <span className="text-danger-fg-500">*</span>
                </label>
                {clientInvoices.length === 0 ? (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-800">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      No invoices found for this client. Switch to &ldquo;Deposit&rdquo; or create an invoice first.
                    </span>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setInvoiceDropdownOpen((o) => !o)}
                      className="w-full h-10 px-3.5 rounded-xl border border-line bg-surface text-xs text-fg flex items-center justify-between gap-2 hover:border-line-strong focus:outline-none focus:border-primary-500"
                    >
                      <span className={`truncate ${selectedInvoices.length === 0 ? "text-fg-muted" : "font-medium text-fg"}`}>
                        {selectedInvoices.length === 0
                          ? "Select invoices"
                          : selectedInvoices.map((inv) => inv.invoiceNumber || inv.id).join(", ")}
                      </span>
                      <ChevronDown className={`w-4 h-4 text-fg-muted shrink-0 transition-transform ${invoiceDropdownOpen ? "rotate-180" : ""}`} />
                    </button>

                    {invoiceDropdownOpen && (
                      <div className="absolute left-0 right-0 mt-1.5 z-[999999] rounded-xl border border-line bg-surface shadow-lg max-h-56 overflow-y-auto p-1.5 space-y-0.5">
                        {clientInvoices.map((inv) => {
                          const due = Math.max(0, Math.round(((inv.total || 0) - (inv.amountPaid || 0)) * 100) / 100);
                          const isChecked = selectedInvoiceIds.includes(inv.id);
                          return (
                            <button
                              key={inv.id}
                              type="button"
                              onClick={() => {
                                const nextIds = isChecked
                                  ? selectedInvoiceIds.filter((id) => id !== inv.id)
                                  : [...selectedInvoiceIds, inv.id];
                                const nextAllocs = { ...invoiceAllocations };
                                if (!isChecked && nextAllocs[inv.id] === undefined) {
                                  const avail = Math.max(0, remainingToAllocate);
                                  const suggested = avail > 0 ? Math.min(due > 0 ? due : avail, avail) : 0;
                                  nextAllocs[inv.id] = suggested > 0 ? String(Math.round(suggested * 100) / 100) : "0";
                                }
                                setSelectedInvoiceIds(nextIds);
                                setInvoiceAllocations(nextAllocs);
                              }}
                              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-colors ${
                                isChecked ? "bg-primary-50/60 text-fg" : "hover:bg-surface-subtle text-fg"
                              }`}
                            >
                              <span
                                className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                  isChecked ? "bg-brand border-brand text-white" : "border-line bg-surface"
                                }`}
                              >
                                {isChecked && <Check className="w-3 h-3 stroke-[2.5]" />}
                              </span>
                              <span className="flex-1 min-w-0">
                                <span className="block text-xs font-semibold truncate">
                                  {inv.invoiceNumber || inv.id}
                                </span>
                                <span className="block text-[11px] text-fg-muted">
                                  Balance {fmtMoney(due)} · Total {fmtMoney(inv.total)}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* 4. Amount + Date (total payment amount) */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                  {mode === "refund" ? "Refund Amount" : "Payment Amount"} ({currencyLabel}) <span className="text-danger-fg-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-line bg-surface text-xs text-fg focus:outline-none focus:border-primary-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                  {mode === "refund" ? "Refund Date" : "Payment Date"} <span className="text-danger-fg-500">*</span>
                </label>
                <input
                  type="date"
                  value={paymentDate}
                  disabled={Boolean(existingPayment)}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-line bg-surface text-xs text-fg focus:outline-none focus:border-primary-500 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-surface-subtle"
                />
              </div>
            </div>

            {/* 5a. Target Payment to Refund (when mode is refund) */}
            {mode === "refund" && (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                  Payment to Refund
                </label>
                {clientUnlinkedPayments.length === 0 ? (
                  <p className="text-xs text-fg-muted rounded-xl border border-line bg-surface-subtle/60 px-3.5 py-2.5">
                    No unlinked payments found for this client — a standalone negative refund payment will be recorded.
                  </p>
                ) : (
                  <Select
                    value={refundTargetPaymentId || undefined}
                    onValueChange={(pmtId) => {
                      setRefundTargetPaymentId(pmtId);
                      const pmt = clientUnlinkedPayments.find((p: any) => p.id === pmtId);
                      if (pmt) {
                        setAmount(String(Number(pmt.remainingRefundable ?? pmt.amount) || 0));
                        setReference(`REF-${pmt.id}`);
                      }
                    }}
                  >
                    <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs text-fg shadow-none">
                      <SelectValue placeholder="Select unlinked payment (optional)" />
                    </SelectTrigger>
                    <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg max-h-60">
                      {clientUnlinkedPayments.map((pmt: any) => (
                        <SelectItem key={pmt.id} value={pmt.id} className="text-xs rounded-lg cursor-pointer">
                          {pmt.id} · Bal {fmtMoney(Number(pmt.remainingRefundable ?? pmt.amount) || 0)} ({pmt.method})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}

            {/* 5b. Per-invoice amount allocation (shown once invoices are selected) */}
            {mode === "apply" && selectedInvoices.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary">
                    Amount per Invoice <span className="text-danger-fg-500">*</span>
                  </label>
                  {!isNaN(parsedAmount) && parsedAmount > 0 && (
                    <span
                      className={`text-[11px] font-semibold ${
                        remainingToAllocate < -0.009
                          ? "text-danger-fg-600"
                          : remainingToAllocate === 0
                          ? "text-emerald-600"
                          : "text-amber-600"
                      }`}
                    >
                      {remainingToAllocate < -0.009
                        ? `Over-allocated by ${fmtMoney(Math.abs(remainingToAllocate))}`
                        : remainingToAllocate === 0
                        ? `Fully allocated (${fmtMoney(parsedAmount)})`
                        : `Balance: ${fmtMoney(remainingToAllocate)} of ${fmtMoney(parsedAmount)}`}
                    </span>
                  )}
                </div>
                <div className="space-y-1.5 rounded-xl border border-line bg-surface p-2">
                  {selectedInvoices.map((inv) => {
                    const due = Math.max(0, Math.round(((inv.total || 0) - (inv.amountPaid || 0)) * 100) / 100);
                    const allocVal = invoiceAllocations[inv.id] ?? "";
                    return (
                      <div
                        key={inv.id}
                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 border border-primary-200/70 bg-primary-50/30"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-fg truncate">
                            {inv.invoiceNumber || inv.id}
                          </div>
                          <div className="text-[11px] text-fg-muted">
                            Balance {fmtMoney(due)} · Total {fmtMoney(inv.total)}
                          </div>
                        </div>
                        <div className="w-28 shrink-0">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={allocVal}
                            onChange={(e) => {
                              setInvoiceAllocations({
                                ...invoiceAllocations,
                                [inv.id]: e.target.value,
                              });
                            }}
                            placeholder="0.00"
                            className="w-full h-8 px-2.5 rounded-lg border border-line bg-surface text-xs font-medium text-fg text-right focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedInvoiceIds(selectedInvoiceIds.filter((id) => id !== inv.id));
                          }}
                          className="p-1 rounded-md text-fg-muted hover:text-fg hover:bg-surface-subtle transition-colors"
                          title="Remove invoice"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-surface p-4 space-y-4 shadow-2xs">
            {/* Refund From Account (when paying out a refund from our end) */}
            {mode === "refund" && (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                  Refund From Account <span className="text-danger-fg-500">*</span>
                </label>
                <Select value={refundFromAccount} onValueChange={setRefundFromAccount}>
                  <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs text-fg shadow-none">
                    <SelectValue placeholder="Select source account" />
                  </SelectTrigger>
                  <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg max-h-60">
                    <SelectItem value="Clinic Bank Account (HDFC •••• 4821)" className="text-xs rounded-lg cursor-pointer">
                      Clinic Bank Account (HDFC •••• 4821)
                    </SelectItem>
                    <SelectItem value="Petty Cash Register" className="text-xs rounded-lg cursor-pointer">
                      Petty Cash Register
                    </SelectItem>
                    <SelectItem value="Stripe / Card Settlement Account" className="text-xs rounded-lg cursor-pointer">
                      Stripe / Card Settlement Account
                    </SelectItem>
                    <SelectItem value="Razorpay Merchant Account" className="text-xs rounded-lg cursor-pointer">
                      Razorpay Merchant Account
                    </SelectItem>
                    <SelectItem value="Other" className="text-xs rounded-lg cursor-pointer">
                      Other
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Payment Type (only for incoming Invoice / Deposit payments) */}
            {mode !== "refund" && (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                  Payment Type
                </label>
                <Select
                  value={paymentType}
                  disabled={Boolean(existingPayment)}
                  onValueChange={(val) => {
                    if (val === "__add_new__") {
                      setSettingsDrawer({ open: true, tab: "types" });
                      return;
                    }
                    setPaymentType(val);
                  }}
                >
                  <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs text-fg shadow-none">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg max-h-60">
                    {types
                      .filter((t) => t.name.toLowerCase() !== "refund")
                      .map((t) => (
                        <SelectItem key={t.id} value={t.name} className="text-xs rounded-lg cursor-pointer">
                          {t.name}
                        </SelectItem>
                      ))}
                    <SelectItem value="__add_new__" className="text-xs font-semibold text-primary-fg-600 rounded-lg cursor-pointer">
                      + Add new
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Insurance Provider (shown when Payment Type is Insurance) */}
            {mode !== "refund" && paymentType === "Insurance" && (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                  Insurance Provider <span className="text-danger-fg-500">*</span>
                </label>
                <Select
                  value={insuranceProvider || undefined}
                  disabled={Boolean(existingPayment)}
                  onValueChange={(val) => {
                    if (val === "__add_new__") {
                      setSettingsDrawer({ open: true, tab: "providers" });
                      return;
                    }
                    setInsuranceProvider(val);
                  }}
                >
                  <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs text-fg shadow-none">
                    <SelectValue placeholder="Select insurance provider" />
                  </SelectTrigger>
                  <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg max-h-60">
                    {providers.map((p) => (
                      <SelectItem key={p.id} value={p.name} className="text-xs rounded-lg cursor-pointer">
                        {p.name}
                      </SelectItem>
                    ))}
                    <SelectItem value="__add_new__" className="text-xs font-semibold text-primary-fg-600 rounded-lg cursor-pointer">
                      + Add new
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Payment / Refund Method (Add New inside dropdown) */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                {mode === "refund" ? "Refund Method" : "Payment Method"} <span className="text-danger-fg-500">*</span>
              </label>
              <Select
                value={paymentMethod}
                disabled={Boolean(existingPayment)}
                onValueChange={(val) => {
                  if (val === "__add_new__") {
                    setSettingsDrawer({ open: true, tab: "methods" });
                    return;
                  }
                  setPaymentMethod(val);
                  if (val === "Deposit") {
                    const usable = clientDeposits.filter((d) => d.remainingBalance > 0);
                    setSelectedDepositIds(usable.map((d) => d.id));
                  }
                }}
              >
                <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs text-fg shadow-none">
                  <SelectValue placeholder="Select method" />
                </SelectTrigger>
                <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg max-h-60">
                  {methods
                    .filter((m) => (mode !== "deposit" && mode !== "refund") || m.name !== "Deposit")
                    .map((m) => (
                      <SelectItem key={m.id} value={m.name} className="text-xs rounded-lg cursor-pointer">
                        {m.name}
                      </SelectItem>
                    ))}
                  <SelectItem value="__add_new__" className="text-xs font-semibold text-primary-fg-600 rounded-lg cursor-pointer">
                    + Add new
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Multi-deposit selector when paying an invoice with Deposit */}
            {mode === "apply" && paymentMethod === "Deposit" && (
              <div className="rounded-xl border border-line bg-surface-subtle/60 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-fg-secondary">
                    Select Deposits to Apply
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-700 tabular-nums">
                    Selected: {fmtMoney(
                      clientDeposits
                        .filter((d) => selectedDepositIds.includes(d.id))
                        .reduce((sum, d) => sum + (Number(d.remainingBalance) || 0), 0)
                    )}
                  </span>
                </div>
                {clientDeposits.filter((d) => d.remainingBalance > 0).length === 0 ? (
                  <p className="text-xs text-fg-muted">No available deposits for this client.</p>
                ) : (
                  <div className="space-y-1.5">
                    {clientDeposits
                      .filter((d) => d.remainingBalance > 0)
                      .map((dep) => {
                        const checked = selectedDepositIds.includes(dep.id);
                        return (
                          <label
                            key={dep.id}
                            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                              checked
                                ? "bg-surface border-primary-400"
                                : "bg-surface/60 border-line hover:bg-surface"
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedDepositIds((prev) => [...prev, dep.id]);
                                  } else {
                                    setSelectedDepositIds((prev) => prev.filter((id) => id !== dep.id));
                                  }
                                }}
                                className="rounded border-line-strong"
                              />
                              <span className="font-semibold text-fg font-mono">{dep.id}</span>
                              <span className="text-fg-muted">{dep.date}</span>
                            </span>
                            <span className="font-semibold text-fg tabular-nums">
                              {fmtMoney(dep.remainingBalance)} available
                            </span>
                          </label>
                        );
                      })}
                  </div>
                )}
                {installmentConfig && (
                  <div className="mt-2 rounded-xl border border-primary-200 bg-primary-50/60 px-3 py-2 text-[11px] text-primary-fg-800 space-y-0.5">
                    <p className="font-semibold">
                      Installment plan: {installmentConfig.count} installments · First payment {installmentConfig.basePercent}% mandatory
                    </p>
                    <p className="text-primary-fg-700">
                      {installmentConfig.isFirstPayment
                        ? `Minimum first payment: ${fmtMoney(installmentConfig.minFirstAmount)} · Remaining ${Math.max(1, installmentConfig.count - 1)} installments: ~${fmtMoney(installmentConfig.eachRemaining)} each`
                        : `Paid so far: ${fmtMoney(installmentConfig.paid)} of ${fmtMoney(installmentConfig.total)}`}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Receipt # / Ref */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                Receipt # / Transaction Ref
              </label>
              <input
                type="text"
                placeholder="e.g. REC-28558"
                value={reference}
                disabled={Boolean(existingPayment)}
                onChange={(e) => setReference(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-line bg-surface text-xs text-fg placeholder:text-fg-muted focus:outline-none focus:border-primary-500 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-surface-subtle"
              />
            </div>

            {/* Notes */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                Notes
              </label>
              <input
                type="text"
                placeholder="e.g. Paid at reception / advance deposit"
                value={notes}
                disabled={Boolean(existingPayment)}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-line bg-surface text-xs text-fg placeholder:text-fg-muted focus:outline-none focus:border-primary-500 disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-surface-subtle"
              />
            </div>
          </div>
        </div>
      </CustomSideDrawer>

      <PaymentSettingsDrawer
        isOpen={settingsDrawer.open}
        onClose={() => setSettingsDrawer((s) => ({ ...s, open: false }))}
        initialTab={settingsDrawer.tab}
      />
    </>
  );
}
