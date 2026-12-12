import { useEffect, useMemo, useState } from "react";
import { migratePayments, isUnlinkedPayment } from "../../../lib/claimInvoiceMigration";
import { fmtMoney } from "../../../lib/regionMoney";
import { openLinkPayment } from "./LinkPaymentDrawer";
import type { Payment } from "../../types/invoiceTypes";

const read = (): Payment[] => { try { return migratePayments(JSON.parse(localStorage.getItem("mantra_payments_v1") || "[]")); } catch { return []; } };

/** A client's unlinked payments (live). */
export function useClientUnlinked(clientId?: string) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const h = () => setTick((t) => t + 1);
    window.addEventListener("mantra_payments_changed", h);
    window.addEventListener("storage", h);
    return () => { window.removeEventListener("mantra_payments_changed", h); window.removeEventListener("storage", h); };
  }, []);
  return useMemo(() => {
    const list = clientId ? read().filter((p) => isUnlinkedPayment(p) && String(p.clientId) === String(clientId)) : [];
    return { list, total: list.reduce((n, p) => n + p.amount, 0) };
  }, [clientId, tick]);
}

/**
 * "Sarah has ₹500 unlinked" with a Link button. `card` is the heavier look for the top of a client's Invoices tab.
 * Shows nothing when the client has no unlinked money.
 */
export default function UnlinkedBanner({ clientId, clientName, card = false }: { clientId?: string; clientName?: string; card?: boolean }) {
  const { list, total } = useClientUnlinked(clientId);
  if (!list.length) return null;
  const first = (clientName || "Client").split(" ")[0];
  return (
    <div data-testid="unlinked-banner" className={`flex items-center justify-between gap-3 rounded-xl border border-warning-200 bg-warning-50 px-4 ${card ? "py-3" : "py-2"}`}>
      <span className="text-sm font-semibold text-warning-fg-900">
        {card ? <>Unlinked: <span className="tabular-nums">{fmtMoney(total)}</span></> : <>{first} has <span className="tabular-nums">{fmtMoney(total)}</span> unlinked</>}
        {list.length > 1 && <span className="ml-1.5 text-xs font-medium text-warning-fg-700">({list.length} payments)</span>}
      </span>
      <button type="button" onClick={() => openLinkPayment(list[0].id)} data-testid="unlinked-banner-link" className="h-8 rounded-lg bg-primary-600 px-3 text-xs font-semibold text-fg-on-emphasis hover:bg-primary-700 cursor-pointer">Link</button>
    </div>
  );
}
