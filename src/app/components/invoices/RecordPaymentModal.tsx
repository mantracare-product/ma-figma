import React, { useState, useEffect, useMemo } from "react";
import { CustomSideDrawer } from "../ui/drawer";
import { ClientInvoice, Payment } from "../../types/invoiceTypes";
import { useInvoices } from "../../context/InvoiceContext";
import { getClientList } from "../../../lib/getClientList";
import { useClients } from "../../../lib/clientsStore";
import { toast } from "sonner";
import {
  DollarSign,
  CreditCard,
  Send,
  Calendar,
  CheckCircle2,
  AlertCircle,
  History,
  ChevronDown,
  ChevronUp,
  FileText,
  User,
  Shield,
  FileSpreadsheet,
  Upload,
  CheckCircle,
  Ban,
  Wallet,
  Sparkles,
  ArrowRight,
  Receipt,
  X,
  FileCheck,
} from "lucide-react";

interface RecordPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientId?: string;
  clientName?: string;
  preSelectedInvoiceId?: string | null;
}

const WRITE_OFF_REASONS = [
  { value: "bad_debt", label: "Bad Debt / Uncollectible" },
  { value: "admin_adj", label: "Administrative Adjustment" },
  { value: "hardship", label: "Financial Hardship" },
  { value: "timely_filing", label: "Timely Filing Limit Exceeded" },
  { value: "charity", label: "Charity Care" },
];

export default function RecordPaymentModal({
  isOpen,
  onClose,
  clientId,
  clientName,
  preSelectedInvoiceId,
}: RecordPaymentModalProps) {
  const { invoices, recordPayment, sendInvoice, getPaymentsByClient, getClientCredit, addClientCredit } = useInvoices();
  const { clients: storedClients } = useClients();
  const clientsList = useMemo(() => {
    return storedClients.map((c) => ({
      id: c.id,
      name: c.name,
      phoneNumber: c.phone || "",
      email: c.email || "",
    }));
  }, [storedClients]);
  const [selectedClientId, setSelectedClientId] = useState<string>(
    clientId || ""
  );

  const availableClients = [...clientsList];
  if (selectedClientId && !availableClients.some((c) => c.id === selectedClientId)) {
    availableClients.unshift({
      id: selectedClientId,
      name: clientName || "Client",
      phoneNumber: "",
      email: "",
    });
  }

  const activeClient = selectedClientId
    ? availableClients.find((c) => c.id === selectedClientId) || {
        id: selectedClientId,
        name: clientName || "Client",
        phoneNumber: "",
        email: "",
      }
    : null;

  // Find all unpaid or partially paid invoices for this client
  const clientOutstandingInvoices = selectedClientId
    ? invoices.filter(
        (inv) =>
          inv.clientId === selectedClientId &&
          inv.status !== "paid" &&
          inv.status !== "void" &&
          inv.total - (inv.amountPaid || 0) > 0
      )
    : [];

  const availableCredit = selectedClientId ? getClientCredit(selectedClientId) : 0;

  // Unlinked / Deposit mode state
  const [isUnlinkedMode, setIsUnlinkedMode] = useState<boolean>(false);
  const [unlinkedAmount, setUnlinkedAmount] = useState<string>("100.00");

  // Selection & Amount tracking state
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState<Set<string>>(new Set());
  const [enteredAmounts, setEnteredAmounts] = useState<Record<string, number>>({});
  const [applyCredit, setApplyCredit] = useState<boolean>(true);

  // Payment Type (Step 2): self_pay | insurance | write_off
  const [paymentType, setPaymentType] = useState<"self_pay" | "insurance" | "write_off">("self_pay");

  // Mode: "add_payment" | "send_link"
  const [mode, setMode] = useState<"add_payment" | "send_link">("add_payment");

  // Method (under "add_payment"): card_on_file | cash | check | external_terminal | bank_transfer
  const [method, setMethod] = useState<"card_on_file" | "cash" | "check" | "external_terminal" | "bank_transfer">(
    "cash"
  );
  const [paymentDate, setPaymentDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [note, setNote] = useState<string>("");

  // Method-specific input fields
  const [checkNumber, setCheckNumber] = useState<string>("");
  const [terminalAuthCode, setTerminalAuthCode] = useState<string>("");
  const [receiptNumber, setReceiptNumber] = useState<string>("");
  const [receiptFileName, setReceiptFileName] = useState<string>("");

  // Insurance details state
  const [insurancePayer, setInsurancePayer] = useState<string>("Blue Cross Blue Shield");
  const [claimRefNumber, setClaimRefNumber] = useState<string>("");

  // Write-off details state
  const [writeOffReason, setWriteOffReason] = useState<string>("bad_debt");
  const [writeOffNote, setWriteOffNote] = useState<string>("");
  const [fileNames, setFileNames] = useState<string[]>([]);

  // Past payments & Activity section toggle
  const [showHistory, setShowHistory] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedClientId(clientId || "");
    }
  }, [isOpen, clientId]);

  useEffect(() => {
    if (isOpen) {
      if (!selectedClientId) {
        setSelectedInvoiceIds(new Set());
        setEnteredAmounts({});
        setIsUnlinkedMode(false);
        return;
      }

      const hasOpenBills = clientOutstandingInvoices.length > 0;
      setIsUnlinkedMode(!hasOpenBills);

      if (preSelectedInvoiceId) {
        setSelectedInvoiceIds(new Set([preSelectedInvoiceId]));
      } else {
        setSelectedInvoiceIds(new Set(clientOutstandingInvoices.map((i) => i.id)));
      }

      const amounts: Record<string, number> = {};
      clientOutstandingInvoices.forEach((inv) => {
        const remaining = Math.max(0, inv.total - (inv.amountPaid || 0));
        amounts[inv.id] = parseFloat(remaining.toFixed(2));
      });
      setEnteredAmounts(amounts);
      setApplyCredit(true);
      setPaymentType("self_pay");
      setMode("add_payment");
      setMethod("cash");
      setPaymentDate(new Date().toISOString().split("T")[0]);
      setNote("");
      setCheckNumber("");
      setTerminalAuthCode("");
      setReceiptNumber(`REC-${Date.now().toString().slice(-5)}`);
      setReceiptFileName("");
      setInsurancePayer("Blue Cross Blue Shield");
      setClaimRefNumber("");
      setWriteOffReason("bad_debt");
      setWriteOffNote("");
      setFileNames([]);
      setShowHistory(false);
      setUnlinkedAmount("100.00");
    }
  }, [isOpen, selectedClientId, preSelectedInvoiceId]);

  if (!isOpen) return null;

  const clientPastPayments = getPaymentsByClient(selectedClientId);

  const toggleInvoiceSelect = (id: string) => {
    const next = new Set(selectedInvoiceIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedInvoiceIds(next);
  };

  const handleAmountChange = (id: string, value: number) => {
    setEnteredAmounts((prev) => ({ ...prev, [id]: Math.max(0, value) }));
  };

  // Calculations for selected open invoices
  const subtotal = isUnlinkedMode
    ? (parseFloat(unlinkedAmount) || 0)
    : Array.from(selectedInvoiceIds).reduce((sum, invId) => sum + (enteredAmounts[invId] || 0), 0);

  const appliedCredit =
    !isUnlinkedMode && applyCredit && availableCredit > 0 && selectedInvoiceIds.size > 0
      ? Math.min(availableCredit, subtotal)
      : 0;

  const amountToPay = Math.max(0, subtotal - appliedCredit);

  // Check if any row payment is entered higher than remaining balance (overpayment)
  const totalRemainingDue = Array.from(selectedInvoiceIds).reduce((sum, invId) => {
    const inv = invoices.find((i) => i.id === invId);
    return sum + (inv ? Math.max(0, inv.total - (inv.amountPaid || 0)) : 0);
  }, 0);

  const excessOverpayment = !isUnlinkedMode && subtotal > totalRemainingDue
    ? parseFloat((subtotal - totalRemainingDue).toFixed(2))
    : 0;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      setReceiptFileName(files[0].name);
      setFileNames(Array.from(files).map((f) => f.name));
      toast.success(`Receipt attached: ${files[0].name}`);
    }
  };

  const handleSave = () => {
    if (!isUnlinkedMode && selectedInvoiceIds.size === 0) {
      toast.error("Please select at least one invoice or switch to Unlinked Advance Payment.");
      return;
    }

    if (mode === "send_link" && !isUnlinkedMode) {
      selectedInvoiceIds.forEach((invId) => {
        sendInvoice(invId, "whatsapp");
      });
      toast.success(`Payment link sent via WhatsApp for ${selectedInvoiceIds.size} invoice(s)`);
      onClose();
      return;
    }

    if (isUnlinkedMode) {
      const amt = parseFloat(unlinkedAmount) || 0;
      if (amt <= 0) {
        toast.error("Please enter an advance payment amount greater than $0.00");
        return;
      }

      recordPayment([
        {
          invoiceId: "UNLINKED",
          isUnlinked: true,
          clientId: selectedClientId,
          amount: amt,
          method,
          paymentType: "self_pay",
          paymentDate,
          receiptNumber: receiptNumber.trim() || undefined,
          receiptFileName: receiptFileName || undefined,
          note: note.trim() || `Unlinked deposit on client account balance`,
        },
      ]);

      toast.success(`Deposit of $${amt.toFixed(2)} recorded & credited to ${activeClient.name}'s balance!`);
      onClose();
      return;
    }

    if (amountToPay <= 0 && appliedCredit <= 0 && paymentType !== "write_off") {
      toast.error("Please enter a payment amount greater than $0.00");
      return;
    }

    const paymentRecords: Omit<Payment, "id" | "createdAt">[] = [];
    selectedInvoiceIds.forEach((invId) => {
      const amt = enteredAmounts[invId] || 0;
      if (amt > 0 || paymentType === "write_off") {
        let fullNote = note.trim();
        if (paymentType === "insurance") {
          fullNote = `Insurance (${insurancePayer}${claimRefNumber ? `, Ref: ${claimRefNumber}` : ""}) ${note}`.trim();
        } else if (paymentType === "write_off") {
          const reasonObj = WRITE_OFF_REASONS.find((r) => r.value === writeOffReason);
          fullNote = `Write-off [${reasonObj?.label || writeOffReason}]: ${writeOffNote || note}`.trim();
        } else if (method === "check" && checkNumber) {
          fullNote = `Check #${checkNumber} ${note}`.trim();
        } else if (method === "external_terminal" && terminalAuthCode) {
          fullNote = `Terminal Auth #${terminalAuthCode} ${note}`.trim();
        }

        paymentRecords.push({
          invoiceId: invId,
          clientId: selectedClientId,
          amount: parseFloat(amt.toFixed(2)),
          appliedCreditAmount: appliedCredit > 0 ? appliedCredit : undefined,
          method: paymentType === "insurance" ? "external_terminal" : paymentType === "write_off" ? "cash" : method,
          paymentType,
          paymentDate,
          receiptNumber: receiptNumber.trim() || undefined,
          receiptFileName: receiptFileName || undefined,
          insurancePayer: paymentType === "insurance" ? insurancePayer : undefined,
          claimRefNumber: paymentType === "insurance" ? claimRefNumber : undefined,
          writeOffReason: paymentType === "write_off" ? writeOffReason : undefined,
          note: fullNote || undefined,
        });
      }
    });

    if (paymentRecords.length === 0 && appliedCredit <= 0) {
      toast.error("No invoice amounts were entered to process.");
      return;
    }

    recordPayment(paymentRecords);

    if (paymentType === "write_off") {
      toast.success(`$${subtotal.toFixed(2)} write-off recorded for ${activeClient.name}`);
    } else if (paymentType === "insurance") {
      toast.success(`$${subtotal.toFixed(2)} insurance payment recorded from ${insurancePayer}!`);
    } else {
      const msg = excessOverpayment > 0
        ? `Payment of $${subtotal.toFixed(2)} recorded ($${totalRemainingDue.toFixed(2)} settled, +$${excessOverpayment.toFixed(2)} credited to account)!`
        : `Payment of $${subtotal.toFixed(2)} recorded for ${activeClient.name}!`;
      toast.success(msg);
    }
    onClose();
  };

  return (
    <CustomSideDrawer
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="sm:max-w-[70vw] w-full max-w-[70vw]"
      title={
        <div className="flex items-center justify-between w-full pr-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-success-50 border border-success-100 flex items-center justify-center text-success-fg-600">
              <DollarSign className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Record Payment
                </h3>
                {availableCredit > 0 && (
                  <span className="px-2 py-0.5 bg-success-50 text-success-fg-700 border border-success-200 rounded-full text-[11px] font-bold flex items-center gap-1">
                    <Wallet className="w-3 h-3 text-success-fg-600" />
                    Credit Available: ${availableCredit.toFixed(2)}
                  </span>
                )}
              </div>
              <p className="text-xs text-fg-muted">
                Collect bulk/single payments, manage unlinked deposits, and apply client account credits
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-surface-muted/90 hover:bg-surface-muted border border-line rounded-xl px-3 py-1.5 transition-all">
            <User className="w-4 h-4 text-success-fg-600 flex-shrink-0" />
            <span className="text-xs font-semibold text-fg-muted hidden sm:inline">Client:</span>
            <select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="bg-transparent text-xs font-bold text-fg-soft focus:outline-none cursor-pointer pr-1"
            >
              <option value="">-- Select Client --</option>
              {availableClients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      }
      footer={
        <div className="flex items-center justify-between w-full">
          <div>
            <span className="text-xs text-fg-muted font-semibold block">Total to Collect:</span>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-success-fg-600" style={{ fontFamily: "Outfit, sans-serif" }}>
                ${amountToPay.toFixed(2)}
              </span>
              {appliedCredit > 0 && (
                <span className="text-xs font-semibold text-fg-subtle">
                  (${subtotal.toFixed(2)} - ${appliedCredit.toFixed(2)} credit)
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 border border-line text-fg-secondary hover:bg-surface-subtle rounded-xl text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!selectedClientId}
              className={`px-6 py-2.5 text-fg-on-emphasis rounded-xl font-semibold text-xs transition-all shadow-sm flex items-center gap-1.5 ${
                !selectedClientId
                  ? "bg-surface-stronger text-fg-muted cursor-not-allowed"
                  : paymentType === "write_off"
                  ? "bg-accent-purple-600 hover:bg-accent-purple-700 cursor-pointer"
                  : mode === "send_link"
                  ? "bg-primary-600 hover:bg-primary-700 cursor-pointer"
                  : isUnlinkedMode
                  ? "bg-accent-indigo-600 hover:bg-accent-indigo-700 cursor-pointer"
                  : "bg-success-600 hover:bg-success-700 cursor-pointer"
              }`}
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {paymentType === "write_off" ? (
                <>
                  <Ban className="w-4 h-4" /> Save ${subtotal.toFixed(2)} Write-off
                </>
              ) : paymentType === "insurance" ? (
                <>
                  <CheckCircle className="w-4 h-4" /> Save ${subtotal.toFixed(2)} Insurance Payment
                </>
              ) : mode === "send_link" && !isUnlinkedMode ? (
                <>
                  <Send className="w-4 h-4" /> Send Payment Link
                </>
              ) : isUnlinkedMode ? (
                <>
                  <Wallet className="w-4 h-4" /> Deposit ${subtotal.toFixed(2)} to Credit
                </>
              ) : (
                <>
                  <CreditCard className="w-4 h-4" /> Save ${amountToPay.toFixed(2)} Payment
                </>
              )}
            </button>
          </div>
        </div>
      }
    >
      {!selectedClientId ? (
        <div className="p-12 text-center bg-surface border border-dashed border-line-strong rounded-2xl space-y-4 shadow-xs my-4">
          <div className="w-14 h-14 rounded-2xl bg-primary-50 text-primary-fg-600 border border-primary-100 flex items-center justify-center mx-auto">
            <User className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h4 className="text-base font-bold text-fg-soft" style={{ fontFamily: "Outfit, sans-serif" }}>
              Select a Client to Begin
            </h4>
            <p className="text-xs text-fg-muted max-w-md mx-auto">
              Please choose a client from the dropdown menu in the top right to view open invoices, check account credit balance, or record an advance payment.
            </p>
          </div>
          <div className="pt-2">
            <select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="px-4 py-2 bg-surface-subtle border border-line rounded-xl text-xs font-bold text-fg-soft focus:outline-none focus:ring-2 focus:ring-success-500 cursor-pointer shadow-xs"
            >
              <option value="">-- Choose Client --</option>
              {availableClients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : (
      <div className="space-y-6 text-xs text-fg-secondary">
        {/* STEP 1: Content based on Open Invoices vs Advance Deposit */}
        {clientOutstandingInvoices.length === 0 ? (
          <div className="bg-accent-indigo-50/50 border border-accent-indigo-200/80 rounded-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-accent-indigo-100 text-accent-indigo-fg-700 flex items-center justify-center font-bold flex-shrink-0 mt-0.5">
                <Wallet className="w-4 h-4" />
              </div>
              <div className="flex-1">
                <h4 className="text-xs font-bold text-accent-indigo-fg-950">Record Unlinked / Advance Payment</h4>
                <p className="text-[11px] text-accent-indigo-fg-800/80 mt-0.5">
                  This client has no open invoices. The payment of ${parseFloat(unlinkedAmount) || 0} will be credited to <strong className="text-accent-indigo-fg-950">{activeClient?.name}</strong>'s account balance and can be applied to future bills.
                </p>
              </div>
            </div>

            <div className="bg-surface border border-accent-indigo-100 rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="text-xs font-bold text-fg-soft">
                  Advance Deposit Amount ($) *
                </label>
                <div className="relative inline-block w-44">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle font-bold text-sm">$</span>
                  <input
                    type="number"
                    min={0.01}
                    step="0.01"
                    value={unlinkedAmount}
                    onChange={(e) => setUnlinkedAmount(e.target.value)}
                    className="w-full pl-7 pr-3 py-2 text-right bg-surface border border-line rounded-xl text-sm font-bold text-fg focus:outline-none focus:ring-2 focus:ring-accent-indigo-500"
                    placeholder="0.00"
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3 bg-surface p-4 border border-line rounded-2xl shadow-xs">
            <div className="flex items-center justify-between border-b border-line-subtle pb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-fg-subtle">
                Step 1 — Select Invoices & Enter Payment Amounts
              </span>
              <span className="text-xs font-semibold text-fg-muted">
                {selectedInvoiceIds.size} of {clientOutstandingInvoices.length} selected
              </span>
            </div>

            {clientOutstandingInvoices.length === 0 ? (
              <div className="p-8 text-center bg-surface-subtle rounded-xl border border-dashed border-line space-y-3">
                <CheckCircle2 className="w-8 h-8 text-success-fg-500 mx-auto" />
                <div>
                  <p className="text-sm font-bold text-fg-soft">No Open Invoices Found for {activeClient.name}</p>
                  <p className="text-xs text-fg-subtle mt-0.5">
                    This client has no pending balances. You can record an unlinked advance payment to credit their account balance.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsUnlinkedMode(true)}
                  className="px-4 py-2 bg-accent-indigo-600 hover:bg-accent-indigo-700 text-fg-on-emphasis rounded-xl text-xs font-bold transition-colors inline-flex items-center gap-1.5 shadow-xs"
                >
                  <Wallet className="w-3.5 h-3.5" /> + Enter Unlinked Advance Deposit
                </button>
              </div>
            ) : (
              <div className="border border-line rounded-xl overflow-hidden text-xs">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-table-header-strong text-table-header-fg text-[10px] uppercase font-bold tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3 w-8 text-center">
                        <input
                          type="checkbox"
                          checked={
                            clientOutstandingInvoices.length > 0 &&
                            selectedInvoiceIds.size === clientOutstandingInvoices.length
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedInvoiceIds(new Set(clientOutstandingInvoices.map((i) => i.id)));
                            } else {
                              setSelectedInvoiceIds(new Set());
                            }
                          }}
                          className="w-4 h-4 text-success-fg-600 rounded border-line-strong focus:ring-success-500 cursor-pointer"
                        />
                      </th>
                      <th className="py-2.5 px-3">Invoice</th>
                      <th className="py-2.5 px-3">Details / Title</th>
                      <th className="py-2.5 px-3 text-right">Total</th>
                      <th className="py-2.5 px-3 text-right">Balance</th>
                      <th className="py-2.5 px-3 text-right w-32">Payment Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle font-medium">
                    {clientOutstandingInvoices.map((inv) => {
                      const isChecked = selectedInvoiceIds.has(inv.id);
                      const remainingBalance = Math.max(0, inv.total - (inv.amountPaid || 0));

                      return (
                        <tr key={inv.id} className={isChecked ? "bg-success-50/40" : "bg-surface"}>
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleInvoiceSelect(inv.id)}
                              className="w-4 h-4 text-success-fg-600 rounded border-line-strong focus:ring-success-500 cursor-pointer"
                            />
                          </td>
                          <td className="py-2.5 px-3 font-bold text-primary-fg-600">{inv.id}</td>
                          <td className="py-2.5 px-3 text-fg-soft">
                            {inv.appointmentTitle || "Standalone Invoice"}
                          </td>
                          <td className="py-2.5 px-3 text-right text-fg-muted">
                            ${inv.total.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-fg">
                            ${remainingBalance.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="relative inline-block w-28">
                              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg-subtle font-semibold text-xs">
                                $
                              </span>
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                disabled={!isChecked}
                                value={enteredAmounts[inv.id] ?? remainingBalance}
                                onChange={(e) =>
                                  handleAmountChange(inv.id, parseFloat(e.target.value) || 0)
                                }
                                className="w-full pl-6 pr-2 py-1 text-right bg-surface border border-line rounded-lg text-xs font-bold text-fg focus:outline-none focus:ring-2 focus:ring-success-500 disabled:bg-surface-muted disabled:text-fg-subtle"
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {/* Subtotal, Credit Application & Overpayment Notice */}
                <div className="p-3.5 bg-surface-subtle border-t border-line space-y-2 text-xs">
                  <div className="flex justify-between items-center font-semibold text-fg-secondary">
                    <span>Subtotal Selected</span>
                    <span className="font-bold font-mono text-fg">${subtotal.toFixed(2)}</span>
                  </div>

                  {availableCredit > 0 && selectedInvoiceIds.size > 0 && (
                    <div className="flex justify-between items-center text-success-fg-700 bg-success-50/80 p-2 rounded-lg border border-success-200">
                      <label className="flex items-center gap-2 cursor-pointer font-bold">
                        <input
                          type="checkbox"
                          checked={applyCredit}
                          onChange={(e) => setApplyCredit(e.target.checked)}
                          className="w-4 h-4 text-success-fg-600 rounded border-success-400 focus:ring-success-500 cursor-pointer"
                        />
                        <span>Apply available client credit (${availableCredit.toFixed(2)})</span>
                      </label>
                      <span className="font-mono font-bold text-success-fg-800">
                        -${appliedCredit.toFixed(2)}
                      </span>
                    </div>
                  )}

                  {excessOverpayment > 0 && (
                    <div className="p-2 bg-primary-50 border border-primary-200 text-primary-fg-800 rounded-lg flex items-center justify-between text-[11px] font-semibold">
                      <span className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-primary-fg-600" />
                        Excess overpayment will be automatically credited to client's account balance
                      </span>
                      <span className="font-bold font-mono">+{excessOverpayment.toFixed(2)} Credit</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: Payment Type Selection (Self-Pay / Insurance / Write-off) */}
        {!isUnlinkedMode && (
          <div className="space-y-3 bg-surface p-4 border border-line rounded-2xl shadow-xs">
            <span className="text-xs font-bold uppercase tracking-wider text-fg-subtle block border-b border-line-subtle pb-2">
              Step 2 — Payment Type
            </span>

            <div className="flex items-center gap-3">
              <label className="text-xs font-bold text-fg-secondary min-w-28">
                Payment Type:
              </label>
              <select
                value={paymentType}
                onChange={(e) => setPaymentType(e.target.value as any)}
                className="flex-1 px-3.5 py-2 bg-surface-subtle border border-line rounded-xl text-xs font-bold text-fg-soft focus:outline-none focus:ring-2 focus:ring-success-500"
              >
                <option value="self_pay">Self-Pay (Direct client out-of-pocket payment)</option>
                <option value="insurance">Insurance (Carrier EOB / ERA reimbursement)</option>
                <option value="write_off">Write-off (Contractual discount or bad debt adjustment)</option>
              </select>
            </div>
          </div>
        )}

        {/* STEP 3: Payment Method & Details */}
        {paymentType === "self_pay" && (
          <div className="space-y-4 bg-surface p-4 border border-line rounded-2xl shadow-xs">
            <div className="flex items-center justify-between border-b border-line-subtle pb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-fg-subtle">
                Step 3 — Choose Payment Method & Attach Receipt
              </span>

              {!isUnlinkedMode && (
                <div className="flex items-center gap-1 bg-surface-muted p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setMode("add_payment")}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                      mode === "add_payment"
                        ? "bg-surface text-fg shadow-xs"
                        : "text-fg-muted hover:text-fg-secondary"
                    }`}
                  >
                    Add Payment
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("send_link")}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                      mode === "send_link"
                        ? "bg-surface text-primary-fg-600 shadow-xs"
                        : "text-fg-muted hover:text-fg-secondary"
                    }`}
                  >
                    Send Payment Link
                  </button>
                </div>
              )}
            </div>

            {mode === "add_payment" || isUnlinkedMode ? (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {[
                    { id: "cash", label: "Cash" },
                    { id: "card_on_file", label: "Card on File" },
                    { id: "check", label: "Check" },
                    { id: "bank_transfer", label: "Bank Transfer" },
                    { id: "external_terminal", label: "Terminal / POS" },
                  ].map((m) => (
                    <label
                      key={m.id}
                      className={`flex items-center gap-2 p-3 rounded-xl border text-xs font-bold cursor-pointer transition-all ${
                        method === m.id
                          ? "border-success-500 bg-success-50/40 text-success-fg-900"
                          : "border-line bg-surface-subtle text-fg-secondary hover:bg-surface-muted"
                      }`}
                    >
                      <input
                        type="radio"
                        name="payment_method"
                        checked={method === m.id}
                        onChange={() => setMethod(m.id as any)}
                        className="w-3.5 h-3.5 text-success-fg-600 focus:ring-success-500"
                      />
                      <span className="truncate">{m.label}</span>
                    </label>
                  ))}
                </div>

                {/* Card Brand Badges for Card on File */}
                {method === "card_on_file" && (
                  <div className="p-3 bg-surface-subtle border border-line rounded-xl flex items-center justify-between">
                    <span className="text-xs font-semibold text-fg-secondary">Supported Card Brands</span>
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 bg-surface border border-line rounded text-[10px] font-bold text-fg-secondary">
                        VISA
                      </span>
                      <span className="px-2 py-0.5 bg-surface border border-line rounded text-[10px] font-bold text-fg-secondary">
                        MC
                      </span>
                      <span className="px-2 py-0.5 bg-surface border border-line rounded text-[10px] font-bold text-fg-secondary">
                        AMEX
                      </span>
                    </div>
                  </div>
                )}

                {/* Method Specific Fields Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <div>
                    <label className="block text-[11px] font-bold text-fg-tertiary mb-1">
                      Payment Date *
                    </label>
                    <input
                      type="date"
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                      className="w-full px-3 py-2 border border-line rounded-xl text-xs font-semibold bg-surface focus:outline-none focus:ring-2 focus:ring-success-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-fg-tertiary mb-1">
                      Receipt # / Transaction Ref
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. REC-89421"
                      value={receiptNumber}
                      onChange={(e) => setReceiptNumber(e.target.value)}
                      className="w-full px-3 py-2 border border-line rounded-xl text-xs font-medium bg-surface focus:outline-none focus:ring-2 focus:ring-success-500"
                    />
                  </div>

                  {method === "check" ? (
                    <div>
                      <label className="block text-[11px] font-bold text-fg-tertiary mb-1">
                        Check Number *
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 10492"
                        value={checkNumber}
                        onChange={(e) => setCheckNumber(e.target.value)}
                        className="w-full px-3 py-2 border border-line rounded-xl text-xs font-medium bg-surface focus:outline-none focus:ring-2 focus:ring-success-500"
                      />
                    </div>
                  ) : method === "external_terminal" ? (
                    <div>
                      <label className="block text-[11px] font-bold text-fg-tertiary mb-1">
                        Terminal Auth Code *
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. AUTH-99482"
                        value={terminalAuthCode}
                        onChange={(e) => setTerminalAuthCode(e.target.value)}
                        className="w-full px-3 py-2 border border-line rounded-xl text-xs font-medium bg-surface focus:outline-none focus:ring-2 focus:ring-success-500"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-bold text-fg-tertiary mb-1">
                        Note (optional)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Frontdesk settlement"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        className="w-full px-3 py-2 border border-line rounded-xl text-xs font-medium bg-surface focus:outline-none focus:ring-2 focus:ring-success-500"
                      />
                    </div>
                  )}
                </div>

                {/* Receipt Document Upload Box */}
                <div className="pt-2">
                  <label className="block text-[11px] font-bold text-fg-tertiary mb-1">
                    Attach Receipt / Proof Document (Optional)
                  </label>
                  <label className="flex items-center justify-between px-3.5 py-2.5 bg-surface-subtle hover:bg-surface-muted border border-dashed border-line-strong hover:border-success-500 rounded-xl cursor-pointer transition-colors text-xs text-fg-tertiary">
                    <div className="flex items-center gap-2">
                      <Upload className="w-4 h-4 text-success-fg-600" />
                      <span className="font-medium truncate">
                        {receiptFileName ? receiptFileName : "Click or drag to upload receipt PDF / image..."}
                      </span>
                    </div>
                    {receiptFileName ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setReceiptFileName("");
                        }}
                        className="p-1 text-fg-subtle hover:text-accent-rose-fg-600 rounded-md"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-surface px-2 py-0.5 border border-line rounded text-fg-muted">
                        Browse
                      </span>
                    )}
                    <input
                      type="file"
                      className="hidden"
                      onChange={handleFileUpload}
                    />
                  </label>
                </div>
              </div>
            ) : (
              <div className="p-4 bg-primary-50 border border-primary-200 rounded-xl text-primary-fg-900 space-y-1.5">
                <p className="font-bold text-xs flex items-center gap-1.5">
                  <Send className="w-4 h-4 text-primary-fg-600" /> Deliver Payment Link
                </p>
                <p className="text-[11px] text-primary-fg-700">
                  Selecting "Send payment link" will deliver a secure payment link via WhatsApp and SMS to {activeClient.name} without charging immediately.
                </p>
              </div>
            )}
          </div>
        )}

        {/* STEP 3: Insurance Reimbursement Details */}
        {paymentType === "insurance" && (
          <div className="space-y-3 bg-surface p-4 border border-line rounded-2xl shadow-xs">
            <span className="text-xs font-bold uppercase tracking-wider text-fg-subtle block border-b border-line-subtle pb-2">
              Step 3 — Insurance Remittance Details
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-bold text-fg-tertiary mb-1">
                  Insurance Payer / Carrier *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Blue Cross Blue Shield"
                  value={insurancePayer}
                  onChange={(e) => setInsurancePayer(e.target.value)}
                  className="w-full px-3 py-2 border border-line rounded-xl text-xs font-semibold bg-surface focus:outline-none focus:ring-2 focus:ring-success-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-fg-tertiary mb-1">
                  Claim / EFT Reference #
                </label>
                <input
                  type="text"
                  placeholder="e.g. EFT-884920"
                  value={claimRefNumber}
                  onChange={(e) => setClaimRefNumber(e.target.value)}
                  className="w-full px-3 py-2 border border-line rounded-xl text-xs font-medium bg-surface focus:outline-none focus:ring-2 focus:ring-success-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-fg-tertiary mb-1">
                  Remittance Date *
                </label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full px-3 py-2 border border-line rounded-xl text-xs font-semibold bg-surface focus:outline-none focus:ring-2 focus:ring-success-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-fg-tertiary mb-1">
                  Remittance / EOB Notes
                </label>
                <input
                  type="text"
                  placeholder="Additional ERA notes"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3 py-2 border border-line rounded-xl text-xs font-medium bg-surface focus:outline-none focus:ring-2 focus:ring-success-500"
                />
              </div>
            </div>

            <div className="pt-2">
              <label className="block text-[11px] font-bold text-fg-tertiary mb-1">
                Attach EOB / Remittance Document (Optional)
              </label>
              <label className="flex items-center gap-2 px-3 py-2 bg-surface-subtle hover:bg-surface-muted border border-dashed border-line-strong rounded-xl cursor-pointer text-xs text-fg-tertiary">
                <Upload className="w-4 h-4 text-fg-subtle" />
                <span className="truncate">{receiptFileName ? receiptFileName : "Upload EOB document..."}</span>
                <input type="file" className="hidden" onChange={handleFileUpload} />
              </label>
            </div>
          </div>
        )}

        {/* STEP 3: Write-Off Details */}
        {paymentType === "write_off" && (
          <div className="space-y-3 bg-surface p-4 border border-line rounded-2xl shadow-xs">
            <span className="text-xs font-bold uppercase tracking-wider text-fg-subtle block border-b border-line-subtle pb-2">
              Step 3 — Write-Off Adjustment Details
            </span>

            <div className="space-y-3 pt-1">
              <div>
                <label className="block text-[11px] font-bold text-fg-tertiary mb-1">
                  Reason Code *
                </label>
                <select
                  value={writeOffReason}
                  onChange={(e) => setWriteOffReason(e.target.value)}
                  className="w-full px-3 py-2 border border-line rounded-xl text-xs font-semibold bg-surface focus:outline-none focus:ring-2 focus:ring-accent-purple-500"
                >
                  {WRITE_OFF_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-fg-tertiary mb-1">
                  Note / Justification
                </label>
                <textarea
                  rows={2}
                  value={writeOffNote}
                  onChange={(e) => setWriteOffNote(e.target.value)}
                  placeholder="Reason for write-off or balance adjustment..."
                  className="w-full px-3 py-2 border border-line rounded-xl text-xs font-medium bg-surface focus:outline-none focus:ring-2 focus:ring-accent-purple-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-fg-tertiary mb-1">
                  Attach Supporting Document (optional)
                </label>
                <label className="flex items-center gap-2 px-3 py-2 bg-surface-subtle hover:bg-surface-muted border border-dashed border-line-strong rounded-xl cursor-pointer text-xs text-fg-tertiary transition-colors">
                  <Upload className="w-4 h-4 text-fg-subtle" />
                  <span className="truncate">{receiptFileName ? receiptFileName : "Upload document..."}</span>
                  <input
                    type="file"
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: Past Payments & Account Activity (Expandable Section) */}
        <div className="border border-line rounded-2xl overflow-hidden bg-surface shadow-xs">
          <button
            type="button"
            onClick={() => setShowHistory(!showHistory)}
            className="w-full flex items-center justify-between p-4 bg-surface-subtle hover:bg-surface-muted transition-colors text-xs font-bold text-fg-soft"
          >
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-fg-muted" />
              <span>Past Payments & Activity ({clientPastPayments.length} settled records)</span>
            </div>
            {showHistory ? <ChevronUp className="w-4 h-4 text-fg-subtle" /> : <ChevronDown className="w-4 h-4 text-fg-subtle" />}
          </button>

          {showHistory && (
            <div className="p-4 border-t border-line space-y-2">
              {clientPastPayments.length === 0 ? (
                <p className="text-fg-subtle italic text-center py-4">No settled payments recorded for this client yet.</p>
              ) : (
                <div className="divide-y divide-line-subtle text-xs">
                  {clientPastPayments.map((pmt) => (
                    <div key={pmt.id} className="py-2.5 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-fg">
                            {pmt.invoiceId === "UNLINKED" ? "Account Deposit (Unlinked)" : pmt.invoiceId}
                          </span>
                          {pmt.receiptFileName && (
                            <span className="px-1.5 py-0.5 rounded bg-success-50 text-success-fg-700 text-[10px] font-bold border border-success-200 flex items-center gap-1">
                              <Receipt className="w-2.5 h-2.5" /> Receipt attached
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-fg-subtle block mt-0.5">
                          {pmt.paymentDate} · {pmt.method.replace("_", " ").toUpperCase()} · {pmt.paymentType} {pmt.note ? `· ${pmt.note}` : ""}
                        </span>
                      </div>
                      <span className="font-bold text-success-fg-600 text-sm font-mono">
                        +${pmt.amount.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      )}
    </CustomSideDrawer>
  );
}
