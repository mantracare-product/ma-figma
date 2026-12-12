import { useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { unlinkAny } from "../../../lib/paymentLinking";
import { fmtMoney } from "../../../lib/regionMoney";

/** The "⋯" menu on a linked payment's row. Unlink puts the money back with the client's unlinked payments. */
export default function PaymentRowMenu({ paymentId, amount, disabled }: { paymentId: string; amount: number; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  if (disabled) return null;
  return (
    <span className="relative inline-block">
      <button type="button" aria-label="Payment actions" data-testid="payment-menu" onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }} className="rounded p-1 text-fg-subtle hover:bg-surface-muted hover:text-fg-secondary cursor-pointer"><MoreHorizontal className="h-4 w-4" /></button>
      {open && (
        <>
          <span className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <span className="absolute right-0 top-7 z-50 w-32 rounded-lg border border-line bg-surface py-1 shadow-lg">
            <button type="button" data-testid="unlink-payment" className="block w-full px-3 py-1.5 text-left text-xs font-semibold text-fg-secondary hover:bg-surface-subtle cursor-pointer"
              onClick={() => { setOpen(false); const r = unlinkAny(paymentId); if (r.ok === false) toast.error(r.error); else toast.success(`${fmtMoney(amount)} unlinked`); }}>Unlink</button>
          </span>
        </>
      )}
    </span>
  );
}
