import { fmtDate } from "../../../lib/dateFmt";
import { useEffect, useMemo, useState } from "react";
import type { ClientInvoice, Payment } from "../../types/invoiceTypes";
import { migratePayments, isUnlinkedPayment } from "../../../lib/claimInvoiceMigration";
import { fmtMoney } from "../../../lib/regionMoney";
import { openLinkPayment } from "../payments/LinkPaymentDrawer";

const read = (): Payment[] => {
  try { return migratePayments(JSON.parse(localStorage.getItem("mantra_payments_v1") || "[]")); } catch { return []; }
};

/** Count for the "Unlinked (n)" switch label. */
export function useUnlinkedPayments() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const h = () => setTick((t) => t + 1);
    window.addEventListener("mantra_payments_changed", h);
    window.addEventListener("storage", h);
    return () => { window.removeEventListener("mantra_payments_changed", h); window.removeEventListener("storage", h); };
  }, []);
  return useMemo(() => read().filter(isUnlinkedPayment), [tick]);
}


const age = (d: string) => {
  const days = Math.max(0, Math.floor((Date.now() - new Date(`${(d || "").slice(0, 10)}T00:00:00`).getTime()) / 86400000));
  return Number.isFinite(days) ? `${days}d` : "-";
};

/** Payments received that are not tied to an invoice or claim yet. Link opens the one link picker. */
export default function UnlinkedPayments({ clientName }: { invoices?: ClientInvoice[]; clientName: (id: string) => string }) {
  const rows = useUnlinkedPayments();
  return (
    <div data-testid="unlinked-payments">
      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-emphasis-soft text-left text-[11px] font-semibold uppercase tracking-wide text-fg-on-emphasis">
              <th className="px-3 py-2">Date</th><th className="px-3 py-2">Client</th><th className="px-3 py-2 text-right">Amount</th>
              <th className="px-3 py-2">Method</th><th className="px-3 py-2">Reference</th><th className="px-3 py-2 text-right">Age</th><th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="px-3 py-8 text-center text-fg-subtle">No unlinked payments</td></tr>}
            {rows.map((p) => (
              <tr key={p.id} className="h-9 border-t border-line-subtle" data-testid="unlinked-row">
                <td className="px-3 font-mono text-fg-tertiary">{fmtDate(p.paymentDate)}</td>
                <td className="px-3 font-medium text-fg-soft">{p.clientId ? clientName(p.clientId) : p.insurerName || "-"}</td>
                <td className="px-3 text-right font-mono font-semibold tabular-nums text-fg">{fmtMoney(p.amount)}</td>
                <td className="px-3 capitalize text-fg-tertiary">{p.method.replace("_", " ")}</td>
                <td className="px-3 font-mono text-fg-muted">{p.utr || p.receiptNumber || "-"}</td>
                <td className="px-3 text-right tabular-nums text-fg-muted">{age(p.paymentDate)}</td>
                <td className="whitespace-nowrap px-3 text-right">
                  <button type="button" onClick={() => openLinkPayment(p.id)} data-testid="unlinked-link" className="h-7 rounded-lg bg-primary-600 px-3 text-xs font-semibold text-fg-on-emphasis hover:bg-primary-700 cursor-pointer">Link</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
