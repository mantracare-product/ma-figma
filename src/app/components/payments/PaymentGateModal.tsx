import React, { useState } from "react";
import { AlertCircle, CheckCircle2, CreditCard, Banknote, ShieldOff, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import {
  recordGatePayment,
  waivePaymentStage,
  type PaymentGateCheckResult,
  type PaymentGateEntityType,
} from "../../../lib/paymentGate";

interface PaymentGateModalProps {
  isOpen: boolean;
  check: PaymentGateCheckResult | null;
  recordType: PaymentGateEntityType;
  recordId: string;
  onClose: () => void;
  /** Called once payment succeeds or is waived so the caller can proceed with the stage move. */
  onResolved: () => void;
}

export function PaymentGateModal({
  isOpen,
  check,
  recordType,
  recordId,
  onClose,
  onResolved,
}: PaymentGateModalProps) {
  const [waiveOpen, setWaiveOpen] = useState(false);
  const [waiveReason, setWaiveReason] = useState("");
  const [failedBanner, setFailedBanner] = useState<string | null>(null);

  if (!isOpen || !check) return null;

  const curr = check.currency || "$";
  const fmt = (n: number) => `${curr}${Number(n || 0).toFixed(2)}`;

  const handlePay = (method: "card_on_file" | "cash", label: string) => {
    setFailedBanner(null);
    const res = recordGatePayment({
      check,
      recordType,
      recordId,
      amount: check.dueNow,
      method,
      note: `${label} via Payment stage gate`,
    });
    if (!res) {
      toast.error("Could not record payment. Please check invoice status or balance.");
      return;
    }
    toast.success(`Payment of ${fmt(check.dueNow)} recorded (${label})`);
    onResolved();
  };

  const handleSimulateFailed = () => {
    setFailedBanner("Simulated payment failed: card declined. Stage move remains blocked.");
    toast.error("Payment failed — record remains in Payment stage");
  };

  const handleWaive = () => {
    if (!waiveReason.trim()) {
      toast.error("Please enter a reason to waive this payment.");
      return;
    }
    const stagesToWaive =
      check.blockingStages && check.blockingStages.length > 0
        ? check.blockingStages
        : check.fromStage
          ? [check.fromStage]
          : [];
    if (stagesToWaive.length === 0) return;
    stagesToWaive.forEach((st) => {
      waivePaymentStage({
        recordType,
        recordId,
        stageId: st.id,
        reason: waiveReason.trim(),
      });
    });
    toast.success("Payment waived for this stage");
    setWaiveOpen(false);
    setWaiveReason("");
    onResolved();
  };

  const stageLabel =
    check.blockingStages && check.blockingStages.length > 1
      ? check.blockingStages.map((s) => s.name).join(", ")
      : check.fromStage?.name;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={check.reason === "no_items_linked" ? "Linked Product / Service Required" : "Add payment"}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <div className="space-y-1">
            <p className="font-semibold m-0">{check.message}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-amber-800/90">
              {(check.clientName || check.clientId) && (
                <span>
                  Client: <span className="font-semibold">{check.clientName || check.clientId}</span>
                </span>
              )}
              {(check.processName || check.processId) && (
                <span>
                  Process: <span className="font-semibold">{check.processName || check.processId}</span>
                </span>
              )}
              {stageLabel && (
                <span>
                  Stage: <span className="font-semibold">{stageLabel}</span>
                  {check.toStage ? ` → ${check.toStage.name}` : ""}
                </span>
              )}
              {check.appointmentId && (
                <span>
                  Appointment: <span className="font-mono font-semibold">{check.appointmentId}</span>
                </span>
              )}
              {check.invoiceId && (
                <span>
                  Invoice: <span className="font-mono font-semibold">{check.invoiceId}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {failedBanner && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
            <XCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{failedBanner}</span>
          </div>
        )}

        {check.items.length > 0 && (
          <div className="rounded-xl border border-line overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-surface-subtle border-b border-line text-fg-secondary">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold">Item</th>
                  <th className="text-right px-2 py-2 font-semibold">Qty</th>
                  <th className="text-right px-2 py-2 font-semibold">Price</th>
                  <th className="text-right px-2 py-2 font-semibold">Tax</th>
                  <th className="text-right px-2 py-2 font-semibold">Total</th>
                  <th className="text-right px-2 py-2 font-semibold">Paid</th>
                  <th className="text-right px-3 py-2 font-semibold">Due Now</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {check.items.map((it) => (
                  <tr key={it.id} className="bg-surface">
                    <td className="px-3 py-2 font-medium text-fg">{it.description}</td>
                    <td className="px-2 py-2 text-right font-mono">{it.quantity}</td>
                    <td className="px-2 py-2 text-right font-mono">{fmt(it.price)}</td>
                    <td className="px-2 py-2 text-right font-mono">{fmt(it.tax)}</td>
                    <td className="px-2 py-2 text-right font-mono font-semibold">{fmt(it.total)}</td>
                    <td className="px-2 py-2 text-right font-mono text-fg-muted">{fmt(it.alreadyPaid)}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-fg">{fmt(it.dueNow)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {check.reason === "payment_required" && (
          <>
            <div className="flex items-center justify-between rounded-xl border border-line bg-surface-subtle/60 px-4 py-3 text-xs">
              <div className="space-y-0.5">
                <div className="text-fg-muted">
                  Total: <span className="font-mono font-semibold text-fg">{fmt(check.totalAmount)}</span> · Already paid:{" "}
                  <span className="font-mono font-semibold text-fg">{fmt(check.alreadyPaidAmount)}</span>
                </div>
                <div className="text-fg font-semibold text-sm">
                  Due now: <span className="font-mono text-primary-fg-600">{fmt(check.dueNow)}</span>
                </div>
              </div>
              {check.invoiceId && (
                <span className="font-mono text-[11px] px-2.5 py-1 rounded-lg bg-surface border border-line text-fg-secondary">
                  Invoice: {check.invoiceId}
                </span>
              )}
            </div>

            {waiveOpen && (
              <div className="rounded-xl border border-line bg-surface p-3.5 space-y-2.5">
                <label className="block text-xs font-semibold text-fg">
                  Waive Reason <span className="text-danger-fg-500">*</span>
                </label>
                <input
                  type="text"
                  value={waiveReason}
                  onChange={(e) => setWaiveReason(e.target.value)}
                  placeholder="e.g. Courtesy waiver approved by manager"
                  className="w-full px-3 py-2 text-xs border border-line rounded-lg bg-surface text-fg"
                />
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setWaiveOpen(false)}>
                    Cancel
                  </Button>
                  <Button variant="primary" size="sm" onClick={handleWaive}>
                    Confirm Waive
                  </Button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-line">
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="primary" size="sm" onClick={() => handlePay("card_on_file", "Simulated Card")}>
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                  Payment succeeded
                </Button>
                <Button variant="secondary" size="sm" onClick={handleSimulateFailed}>
                  <CreditCard className="w-3.5 h-3.5 mr-1.5 text-rose-600" />
                  Payment failed
                </Button>
                <Button variant="secondary" size="sm" onClick={() => handlePay("cash", "Cash")}>
                  <Banknote className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
                  Record cash
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setWaiveOpen((v) => !v)}>
                  <ShieldOff className="w-3.5 h-3.5 mr-1.5 text-amber-600" />
                  Waive
                </Button>
              </div>
              <Button variant="secondary" size="sm" onClick={onClose}>
                Cancel
              </Button>
            </div>
          </>
        )}

        {check.reason === "no_items_linked" && (
          <div className="flex justify-end pt-2 border-t border-line">
            <Button variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default PaymentGateModal;
