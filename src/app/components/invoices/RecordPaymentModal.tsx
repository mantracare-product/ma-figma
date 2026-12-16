import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle, CreditCard, FileText, Plus, Settings } from "lucide-react";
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
import { getStoredProcesses, resolveInstallmentStage } from "../../../lib/useProcessStore";
import { invoiceService } from "../../../lib/invoiceService";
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
}

export default function RecordPaymentModal({
  isOpen,
  onClose,
  clientId,
  clientName,
  preSelectedInvoiceId,
  defaultFrom,
}: Props) {
  const { invoices, recordPayment, updateInvoice, updateInvoiceStatus } = useInvoices();
  const { clients } = useClients();

  const [mode, setMode] = useState<"apply" | "deposit">("apply");
  const [selectedClientId, setSelectedClientId] = useState<string>(clientId || "");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>(preSelectedInvoiceId || "");
  const [selectedDepositIds, setSelectedDepositIds] = useState<string[]>([]);
  const [refundTargetDepositId, setRefundTargetDepositId] = useState<string>("");
  const [paymentType, setPaymentType] = useState<string>(defaultFrom === "insurer" ? "Insurance" : "Self-Pay");
  const [amount, setAmount] = useState<string>("0");
  const [paymentDate, setPaymentDate] = useState<string>(() => new Date().toISOString().split("T")[0]);
  const [paymentMethod, setPaymentMethod] = useState<string>("Card");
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
    const preInv = preSelectedInvoiceId ? invoices.find((i) => i.id === preSelectedInvoiceId) : undefined;
    const nextCid = clientId || preInv?.clientId || "";
    setSelectedClientId(nextCid);
    setSelectedInvoiceId(preSelectedInvoiceId || "");
    setSelectedDepositIds([]);
    setMode("apply");
    setPaymentType(defaultFrom === "insurer" ? "Insurance" : "Self-Pay");
    setPaymentDate(new Date().toISOString().split("T")[0]);
    setReference("");
    setNotes("");
    if (preInv) {
      const due = Math.max(0, (preInv.total || 0) - (preInv.amountPaid || 0));
      setAmount(due > 0 ? String(Math.round(due * 100) / 100) : "0");
    } else {
      setAmount("0");
    }
  }, [isOpen, clientId, preSelectedInvoiceId, defaultFrom, invoices]);

  const clientInvoices = useMemo(() => {
    if (!selectedClientId) return [];
    return invoices.filter((i) => i.clientId === selectedClientId);
  }, [invoices, selectedClientId]);

  const selectedInvoice = useMemo(
    () => clientInvoices.find((i) => i.id === selectedInvoiceId),
    [clientInvoices, selectedInvoiceId]
  );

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

  const installmentConfig = useMemo(() => {
    if (mode !== "apply" || !selectedInvoice) return null;
    const procs = getStoredProcesses();
    const wf =
      procs.find((p) => p.id === selectedInvoice.processId) ||
      procs.find((p) => p.entityType === "invoice");
    if (!wf?.allowInstallments) return null;
    const count = Math.max(2, Number(wf.installmentCount) || 3);
    const basePercent = Math.max(1, Math.min(99, Number(wf.installmentBasePercent) || 30));
    const total = Number(selectedInvoice.total) || 0;
    const paid = Number(selectedInvoice.amountPaid) || 0;
    const minFirstAmount = Math.round(total * (basePercent / 100) * 100) / 100;
    const remainingAfterFirst = Math.max(0, total - Math.max(paid, minFirstAmount));
    const eachRemaining = Math.round((remainingAfterFirst / Math.max(1, count - 1)) * 100) / 100;
    return {
      wf,
      count,
      basePercent,
      total,
      paid,
      isFirstPayment: paid <= 0,
      minFirstAmount,
      eachRemaining,
    };
  }, [mode, selectedInvoice]);

  const parsedAmount = parseFloat(amount);
  const canSubmit =
    Boolean(selectedClientId) &&
    !isNaN(parsedAmount) &&
    parsedAmount > 0 &&
    (mode === "deposit" || Boolean(selectedInvoiceId));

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

    if (mode === "deposit") {
      if (paymentType.toLowerCase() === "refund") {
        const usableDeposits = clientDeposits.filter((d) => d.remainingBalance > 0);
        const targetId = refundTargetDepositId || usableDeposits[0]?.id;
        const targetDep = usableDeposits.find((d) => d.id === targetId);
        if (!targetDep) {
          toast.error("Please select a deposit with available balance to refund");
          return;
        }
        if (roundedAmount > targetDep.remainingBalance + 0.001) {
          toast.error(`Refund cannot exceed available deposit balance (${fmtMoney(targetDep.remainingBalance)})`);
          return;
        }
        const res = refundDeposit(targetDep.id, roundedAmount);
        if (!res) {
          toast.error("Could not process refund");
          return;
        }
        recordPayment([
          {
            invoiceId: targetDep.id,
            clientId: selectedClientId,
            amount: res.refunded,
            method: paymentMethod as any,
            date: paymentDate,
            paidAt: `${paymentDate}T12:00:00.000Z`,
            reference: reference.trim() || `REF-${targetDep.id}`,
            note: notes.trim() || `Refund against deposit ${targetDep.id}`,
            paymentType: "Refund",
            status: "settled",
          } as any,
        ]);
        toast.success(`Refund of ${fmtMoney(res.refunded)} processed against ${targetDep.id}`);
        onClose();
        return;
      }

      // Every deposit creates a brand-new deposit entity and captures a payment entry
      const createdDeposit = addDeposit({
        clientId: selectedClientId,
        clientName: selectedClientName,
        amount: roundedAmount,
        method: paymentMethod,
        date: paymentDate,
        reference: reference.trim() || undefined,
        note: notes.trim() || undefined,
      });
      recordPayment([
        {
          invoiceId: createdDeposit.id,
          clientId: selectedClientId,
          amount: roundedAmount,
          method: paymentMethod as any,
          date: paymentDate,
          paidAt: `${paymentDate}T12:00:00.000Z`,
          reference: reference.trim() || createdDeposit.id,
          note: notes.trim() || `Advance deposit (${createdDeposit.id})`,
          paymentType,
          status: "settled",
        } as any,
      ]);
      toast.success(`Deposit ${createdDeposit.id} recorded & receipt saved to Documents`);
      onClose();
      return;
    }

    if (!selectedInvoiceId || !selectedInvoice) {
      toast.error("Please select a target invoice");
      return;
    }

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
        invoiceId: selectedInvoice.id,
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
      id: `pay-${selectedInvoice.id}-${Date.now()}`,
      clientId: selectedClientId,
      clientName: selectedClientName,
      invoiceId: selectedInvoice.id,
      date: paymentDate,
      method: paymentMethod,
      paymentType,
      reference: reference.trim() || undefined,
      amount: roundedAmount,
    });

    const newPaid = Math.round(((selectedInvoice.amountPaid || 0) + roundedAmount) * 100) / 100;
    const isFullPaid = newPaid + 0.009 >= (selectedInvoice.total || 0) && (selectedInvoice.total || 0) > 0;
    let nextStatus: InvoiceStatus = isFullPaid ? "paid" : "partial";
    let nextLabel = isFullPaid ? "Full Paid" : "Payment recorded";
    let nextStageId: string | undefined = undefined;
    let shouldAdvanceStage = true;

    if (installmentConfig) {
      const resolved = resolveInstallmentStage(installmentConfig.wf, selectedInvoice.total || 0, newPaid);
      if (resolved.isFullPaid) {
        nextStatus = "paid";
        nextStageId = resolved.stage?.id;
        nextLabel = resolved.label || "Paid";
      } else if (resolved.reachedCount === 0) {
        // Cumulative total has not yet reached base% — record payment without advancing stage
        shouldAdvanceStage = false;
        nextStatus = selectedInvoice.status;
        nextLabel = selectedInvoice.statusLabel || "Draft";
      } else {
        nextStatus = "partial";
        nextStageId = resolved.stage?.id;
        nextLabel = resolved.label || "Payment recorded";
      }
    }

    updateInvoice(selectedInvoice.id, {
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
      invoiceService.moveToStage(selectedInvoice.id, nextStageId, {
        type: "manual",
        ruleName: `Moved to ${nextLabel}`,
      });
    } else if (shouldAdvanceStage) {
      updateInvoiceStatus(selectedInvoice.id, nextStatus);
    }

    toast.success(`Payment of ${fmtMoney(roundedAmount)} recorded`);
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
              Record Payment
            </h3>
            <p className="text-xs text-fg-muted mt-0.5">{selectedClientName || "Client"}</p>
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
              Record Payment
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
                onValueChange={(v) => {
                  setSelectedClientId(v);
                  setSelectedInvoiceId("");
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
                onValueChange={(v) => {
                  const nextMode = v as "apply" | "deposit";
                  setMode(nextMode);
                  if (nextMode === "apply" && paymentType.toLowerCase() === "refund") {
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
                </SelectContent>
              </Select>
            </div>

            {/* 3b. Target Invoice */}
            {mode === "apply" && (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                  Target Invoice <span className="text-danger-fg-500">*</span>
                </label>
                {clientInvoices.length === 0 ? (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-800">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      No invoices found for this client. Switch to &ldquo;Deposit&rdquo; or create an invoice first.
                    </span>
                  </div>
                ) : (
                  <Select
                    value={selectedInvoiceId || undefined}
                    onValueChange={(id) => {
                      setSelectedInvoiceId(id);
                      const inv = clientInvoices.find((i) => i.id === id);
                      if (inv) {
                        const due = Math.max(0, (inv.total || 0) - (inv.amountPaid || 0));
                        const procs = getStoredProcesses();
                        const wf =
                          procs.find((p) => p.id === inv.processId) ||
                          procs.find((p) => p.entityType === "invoice");
                        if (wf?.allowInstallments && (inv.amountPaid || 0) <= 0) {
                          const basePct = Math.max(1, Math.min(99, Number(wf.installmentBasePercent) || 30));
                          setAmount(String(Math.round(inv.total * (basePct / 100) * 100) / 100));
                        } else {
                          setAmount(due > 0 ? String(Math.round(due * 100) / 100) : "0");
                        }
                      }
                    }}
                  >
                    <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs text-fg shadow-none">
                      <SelectValue placeholder="Select invoice" />
                    </SelectTrigger>
                    <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg max-h-60">
                      {clientInvoices.map((inv) => {
                        const due = Math.max(0, (inv.total || 0) - (inv.amountPaid || 0));
                        return (
                          <SelectItem key={inv.id} value={inv.id} className="text-xs rounded-lg cursor-pointer">
                            {inv.invoiceNumber || inv.id} · Due {fmtMoney(due)} (Total {fmtMoney(inv.total)})
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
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
          </div>

          <div className="rounded-2xl border border-line bg-surface p-4 space-y-4 shadow-2xs">
            {/* Payment Type (Add New inside dropdown) */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                Payment Type
              </label>
              <Select
                value={paymentType}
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
                    .filter((t) => mode === "deposit" || t.name.toLowerCase() !== "refund")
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

            {/* Target Deposit (shown when Refund is selected under Deposit mode) */}
            {mode === "deposit" && paymentType.toLowerCase() === "refund" && (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                  Deposit to Refund <span className="text-danger-fg-500">*</span>
                </label>
                {clientDeposits.filter((d) => d.remainingBalance > 0).length === 0 ? (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-800">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>No deposits with available balance found for this client.</span>
                  </div>
                ) : (
                  <Select
                    value={refundTargetDepositId || clientDeposits.filter((d) => d.remainingBalance > 0)[0]?.id}
                    onValueChange={(depId) => {
                      setRefundTargetDepositId(depId);
                      const dep = clientDeposits.find((d) => d.id === depId);
                      if (dep) setAmount(String(dep.remainingBalance));
                    }}
                  >
                    <SelectTrigger className="w-full h-10 px-3.5 rounded-xl border-line bg-surface text-xs text-fg shadow-none">
                      <SelectValue placeholder="Select deposit to refund" />
                    </SelectTrigger>
                    <SelectContent className="z-[999999] rounded-xl border-line bg-surface shadow-lg max-h-60">
                      {clientDeposits
                        .filter((d) => d.remainingBalance > 0)
                        .map((dep) => (
                          <SelectItem key={dep.id} value={dep.id} className="text-xs rounded-lg cursor-pointer">
                            {dep.id} · Available {fmtMoney(dep.remainingBalance)}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}

            {/* Insurance Provider (shown when Payment Type is Insurance) */}
            {paymentType === "Insurance" && (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                  Insurance Provider <span className="text-danger-fg-500">*</span>
                </label>
                <Select
                  value={insuranceProvider || undefined}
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

            {/* Amount + Date */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                  Payment Amount ({currencyLabel}) <span className="text-danger-fg-500">*</span>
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
                  Payment Date <span className="text-danger-fg-500">*</span>
                </label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl border border-line bg-surface text-xs text-fg focus:outline-none focus:border-primary-500"
                />
              </div>
            </div>

            {/* Payment Method (Add New inside dropdown) */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wide text-fg-secondary mb-1">
                Payment Method <span className="text-danger-fg-500">*</span>
              </label>
              <Select
                value={paymentMethod}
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
                    .filter((m) => mode !== "deposit" || m.name !== "Deposit")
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
                onChange={(e) => setReference(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-line bg-surface text-xs text-fg placeholder:text-fg-muted focus:outline-none focus:border-primary-500"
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
                onChange={(e) => setNotes(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-line bg-surface text-xs text-fg placeholder:text-fg-muted focus:outline-none focus:border-primary-500"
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
