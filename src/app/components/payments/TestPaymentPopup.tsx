import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import {
  PAYMENT_ENTITIES_EVENT,
  getPaymentEntity,
  markPaymentFailed,
  markPaymentSent,
  recordPaymentReceived,
  stageOfPayment,
} from "../../../lib/paymentWorkflow";

/** Dev-only popup: pretends the client opened the link and paid, so the stage moves can be watched. */
export default function TestPaymentPopup({ paymentId, sym, onClose }: { paymentId: string; sym: string; onClose: () => void }) {
  const [tick, setTick] = useState(0);
  const [amt, setAmt] = useState("");
  useEffect(() => {
    const h = () => setTick((t) => t + 1);
    window.addEventListener(PAYMENT_ENTITIES_EVENT, h);
    return () => window.removeEventListener(PAYMENT_ENTITIES_EVENT, h);
  }, []);
  const pay = useMemo(() => getPaymentEntity(paymentId), [paymentId, tick]);
  if (!pay) return null;
  const cur = stageOfPayment(pay);
  const due = Math.max(0, +(pay.amount - pay.amountReceived).toFixed(2));
  const pushSent = () => { if (cur?.systemCategory === "created") markPaymentSent(pay.id, "test"); };
  const doPay = () => {
    const n = parseFloat(amt || String(due)) || 0;
    pushSent(); // a client can only pay a link that was sent
    const r = recordPaymentReceived(pay.id, n);
    if (r.ok === false) return toast.error(r.error);
    setAmt("");
    toast.success(`Test payment of ${sym}${n.toFixed(2)} received`);
  };
  return createPortal(
    <div className="fixed inset-0 z-[10000000] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl bg-surface border border-line shadow-2xl p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-warning-fg-600">Test (Dev)</p>
            <p className="text-sm font-bold text-fg">Pay using this link</p>
          </div>
          <button type="button" onClick={onClose} className="text-xs text-fg-muted hover:text-fg cursor-pointer">Close</button>
        </div>
        <div className="rounded-xl bg-surface-subtle p-3 text-xs space-y-1">
          <div className="flex justify-between"><span className="text-fg-muted">{pay.clientName}</span><span className="font-mono">{pay.id}</span></div>
          <div className="flex justify-between"><span className="text-fg-muted">Link amount (fixed)</span><b>{sym}{pay.amount.toFixed(2)}</b></div>
          <div className="flex justify-between"><span className="text-fg-muted">Received</span><b>{sym}{pay.amountReceived.toFixed(2)}</b></div>
          <div className="flex justify-between"><span className="text-fg-muted">Due</span><b>{sym}{due.toFixed(2)}</b></div>
        </div>
        {(pay.receipts || []).length > 0 && (
          <ul className="max-h-24 overflow-y-auto rounded-xl border border-line-subtle divide-y divide-line-subtle text-xs">
            {(pay.receipts || []).map((r, i) => (
              <li key={i} className="flex justify-between px-3 py-1.5"><span className="text-fg-muted">Payment {i + 1}</span><b className="tabular-nums">{sym}{r.amount.toFixed(2)}</b></li>
            ))}
          </ul>
        )}
        <p className="text-[11px] text-fg-muted">The link amount is fixed at {sym}{pay.amount.toFixed(2)}. It can be paid in several parts until nothing is due.</p>
        <div className="flex items-center gap-2">
          <input value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^0-9.]/g, ""))} placeholder={String(due)} aria-label="Test payment amount"
            className="h-9 w-28 rounded-lg border border-line px-2 text-right text-sm tabular-nums outline-none" />
          <button type="button" onClick={doPay} disabled={due <= 0} className="h-9 flex-1 rounded-lg bg-primary-600 text-xs font-semibold text-fg-on-emphasis hover:bg-primary-700 disabled:opacity-40 cursor-pointer">Pay (amount, or full)</button>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => { pushSent(); toast.success("Link marked as sent"); }} disabled={cur?.systemCategory !== "created"} className="h-9 flex-1 rounded-lg border border-line text-xs font-semibold text-fg-secondary hover:bg-surface-subtle disabled:opacity-40 cursor-pointer">Simulate send</button>
          <button type="button" onClick={() => { markPaymentFailed(pay.id, "Test payment failed"); toast.error("Test payment failed"); }} className="h-9 flex-1 rounded-lg border border-danger-200 text-xs font-semibold text-danger-fg-600 hover:bg-danger-50 cursor-pointer">Fail payment</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
