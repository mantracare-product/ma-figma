import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, CheckCircle2, CreditCard, Loader2, QrCode, Receipt, Wallet, X } from "lucide-react";
import QRCode from "qrcode";

export type PaymentMethodId = "card" | "upi" | "offline";

export interface PaymentSheetLine {
  label: string;
  value: string;
  strong?: boolean;
}

export interface PaymentSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** amount to collect now */
  amount: number;
  currency: string;
  /** summary lines (price, advance, balance...) */
  lines?: PaymentSheetLine[];
  /** which methods to offer; "offline" = staff records cash/terminal payment */
  methods?: PaymentMethodId[];
  /** Performs the payment. Return {ok:false,error} to show the failure state with retry. */
  onPay: (method: PaymentMethodId) => Promise<{ ok: boolean; receiptId?: string; error?: string }> | { ok: boolean; receiptId?: string; error?: string };
  onSuccess?: (receiptId?: string) => void;
}

const METHOD_META: Record<PaymentMethodId, { label: string; hint: string; icon: React.ReactNode }> = {
  card: { label: "Card", hint: "Pay securely with a debit or credit card", icon: <CreditCard className="w-4 h-4" aria-hidden="true" /> },
  upi: { label: "UPI / QR", hint: "Scan with any UPI or banking app", icon: <QrCode className="w-4 h-4" aria-hidden="true" /> },
  offline: { label: "Record offline payment", hint: "Cash or card terminal at the front desk", icon: <Wallet className="w-4 h-4" aria-hidden="true" /> },
};

export function formatMoney(n: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: currency || "USD" }).format(n || 0);
  } catch {
    return `${currency} ${(n || 0).toFixed(2)}`;
  }
}

/**
 * One payment UI for the client portal ("Pay advance") and the admin drawer ("Collect advance").
 * States: idle -> processing -> success (receipt) | failure (retry). The caller writes the result back
 * to the appointment, so both sides stay in sync.
 */
export default function PaymentSheet({ isOpen, onClose, title, subtitle, amount, currency, lines, methods = ["card", "upi"], onPay, onSuccess }: PaymentSheetProps) {
  const [method, setMethod] = useState<PaymentMethodId>(methods[0]);
  const [phase, setPhase] = useState<"idle" | "processing" | "success" | "failure">("idle");
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<string | undefined>();
  const [qr, setQr] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setMethod(methods[0]);
    setPhase("idle");
    setError("");
    setReceipt(undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || method !== "upi") return;
    const payload = `upi://pay?pa=billing@mantracare.com&pn=Mantra+Assist&am=${amount.toFixed(2)}&cu=${currency === "USD" ? "USD" : "INR"}`;
    QRCode.toDataURL(payload, { width: 180, margin: 1 }).then(setQr).catch(() => setQr(""));
  }, [isOpen, method, amount, currency]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && phase !== "processing") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, phase, onClose]);

  if (!isOpen) return null;

  const pay = async () => {
    setPhase("processing");
    setError("");
    await new Promise((r) => setTimeout(r, 900)); // gateway latency (mock)
    try {
      const res = await onPay(method);
      if (res.ok) {
        setReceipt(res.receiptId);
        setPhase("success");
        onSuccess?.(res.receiptId);
      } else {
        setError(res.error || "The payment could not be completed.");
        setPhase("failure");
      }
    } catch (e: any) {
      setError(e?.message || "The payment could not be completed.");
      setPhase("failure");
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[30000] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-scrim/50" onClick={() => phase !== "processing" && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative w-full sm:max-w-[420px] bg-surface rounded-t-3xl sm:rounded-3xl shadow-2xl border border-line p-6 space-y-4 max-h-[92dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={onClose} disabled={phase === "processing"} aria-label="Close" className="absolute top-4 right-4 w-8 h-8 rounded-full hover:bg-surface-muted flex items-center justify-center cursor-pointer disabled:opacity-40">
          <X className="w-4 h-4" />
        </button>

        {phase === "success" ? (
          <div className="text-center space-y-3 py-2" role="status">
            <CheckCircle2 className="w-12 h-12 text-success-fg-600 mx-auto" aria-hidden="true" />
            <h3 className="m-0 text-lg font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>Payment received</h3>
            <div className="rounded-2xl border border-line bg-surface-subtle p-4 text-xs space-y-1.5 text-left">
              <div className="flex items-center gap-2 font-semibold text-fg-soft-alt">
                <Receipt className="w-3.5 h-3.5" aria-hidden="true" /> Receipt {receipt}
              </div>
              <div className="flex justify-between"><span className="text-fg-muted-alt2">Paid</span><strong>{formatMoney(amount, currency)}</strong></div>
              <div className="flex justify-between"><span className="text-fg-muted-alt2">Method</span><span>{METHOD_META[method].label}</span></div>
              <div className="flex justify-between"><span className="text-fg-muted-alt2">Date</span><span>{new Date().toLocaleString()}</span></div>
            </div>
            <button type="button" onClick={onClose} className="w-full h-10 rounded-xl bg-emphasis-soft-alt3 text-fg-on-emphasis text-sm font-semibold cursor-pointer">Done</button>
          </div>
        ) : (
          <>
            <div className="pr-8">
              <h3 className="m-0 text-lg font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>{title}</h3>
              {subtitle && <p className="m-0 mt-0.5 text-xs text-fg-muted-alt2">{subtitle}</p>}
            </div>

            {lines && lines.length > 0 && (
              <dl className="m-0 rounded-2xl border border-line bg-surface-subtle divide-y divide-line text-xs">
                {lines.map((l) => (
                  <div key={l.label} className={`flex justify-between px-3.5 py-2 ${l.strong ? "font-bold text-fg" : "text-fg-tertiary-alt2"}`}>
                    <dt>{l.label}</dt>
                    <dd className="m-0 tabular-nums">{l.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {methods.length > 1 && (
              <div role="radiogroup" aria-label="Payment method" className="grid gap-2">
                {methods.map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={method === m}
                    disabled={phase === "processing"}
                    onClick={() => setMethod(m)}
                    className={`text-left rounded-xl border px-3.5 py-2.5 flex items-center gap-3 cursor-pointer transition-colors ${method === m ? "border-brand bg-primary-50" : "border-line bg-surface hover:border-line-strong"}`}
                  >
                    <span className="text-brand-fg">{METHOD_META[m].icon}</span>
                    <span>
                      <span className="block text-xs font-semibold text-fg">{METHOD_META[m].label}</span>
                      <span className="block text-[11px] text-fg-muted-alt2">{METHOD_META[m].hint}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}

            {method === "upi" && qr && <img src={qr} alt="UPI payment QR code" className="mx-auto w-40 h-40 rounded-xl border border-line" />}

            {phase === "failure" && (
              <div className="rounded-xl bg-danger-50 border border-danger-200 text-danger-fg-700 text-xs px-3 py-2.5 flex items-start gap-2" role="alert">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" /> {error}
              </div>
            )}

            <button
              type="button"
              onClick={pay}
              disabled={phase === "processing"}
              className="w-full h-11 rounded-xl bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis text-sm font-bold cursor-pointer disabled:opacity-70 inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {phase === "processing" && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              {phase === "processing" ? "Processing..." : phase === "failure" ? `Retry ${formatMoney(amount, currency)}` : method === "offline" ? `Record ${formatMoney(amount, currency)}` : `Pay ${formatMoney(amount, currency)}`}
            </button>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
