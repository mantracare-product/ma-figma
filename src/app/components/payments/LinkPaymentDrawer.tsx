import { fmtDate } from "../../../lib/dateFmt";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CustomSideDrawer } from "../ui/drawer";
import { useInvoices } from "../../context/InvoiceContext";
import { getStoredClaims } from "../../../lib/claimsStore";
import { getAllClaimPayments } from "../../../lib/claimPayments";
import { claimAmounts } from "../../../lib/claimAmounts";
import { linkPayment, linkPaymentPartToClaim } from "../../../lib/paymentLinking";
import { migratePayments, isUnlinkedPayment } from "../../../lib/claimInvoiceMigration";
import { fmtMoney } from "../../../lib/regionMoney";
import type { Payment } from "../../types/invoiceTypes";

export const OPEN_LINK_EVENT = "mantra_open_link_payment";
/** Open the link picker for a payment from anywhere (a toast, a banner, a table row). */
export const openLinkPayment = (paymentId: string) => window.dispatchEvent(new CustomEvent(OPEN_LINK_EVENT, { detail: { paymentId } }));

const readPayment = (id: string): Payment | undefined => {
  try { return migratePayments(JSON.parse(localStorage.getItem("mantra_payments_v1") || "[]")).find((p: Payment) => p.id === id); } catch { return undefined; }
};
const clientName = (id: string, fallback: (id: string) => string) => fallback(id);

/** Mounted once for the whole app: any "Link" button opens this one picker. */
export default function LinkPaymentHost() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    const h = (e: Event) => setId((e as CustomEvent).detail?.paymentId || null);
    window.addEventListener(OPEN_LINK_EVENT, h);
    return () => window.removeEventListener(OPEN_LINK_EVENT, h);
  }, []);
  return id ? <LinkPaymentDrawer paymentId={id} onClose={() => setId(null)} /> : null;
}

type Row = { key: string; kind: "invoice" | "claim"; id: string; label: string; sub: string; due: number; invoiceId?: string };

export function LinkPaymentDrawer({ paymentId, onClose }: { paymentId: string; onClose: () => void }) {
  const { invoices } = useInvoices();
  const [tick, setTick] = useState(0);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [showAll, setShowAll] = useState(false);
  useEffect(() => {
    const h = () => setTick((t) => t + 1);
    window.addEventListener("mantra_payments_changed", h);
    return () => window.removeEventListener("mantra_payments_changed", h);
  }, []);
  const pay = useMemo(() => readPayment(paymentId), [paymentId, tick]);
  const unlinked = !!pay && isUnlinkedPayment(pay);

  const rows: Row[] = useMemo(() => {
    if (!pay) return [];
    const out: Row[] = [];
    if (pay.clientId) {
      invoices
        .filter((i) => i.clientId === pay.clientId && i.status !== "paid" && i.status !== "void" && i.total - (i.amountPaid || 0) > 0)
        .forEach((i) => out.push({ key: `invoice:${i.id}`, kind: "invoice", id: i.id, label: i.invoiceNumber || i.id, sub: "Invoice", due: Math.max(0, i.total - (i.amountPaid || 0)) }));
    }
    const cp = getAllClaimPayments();
    getStoredClaims()
      .filter((c) => c.status !== "Paid" && c.status !== "Draft" && c.status !== "Rejected")
      .filter((c) => (pay.clientId ? c.patientId === pay.clientId : !!pay.insurerName && c.payer?.name === pay.insurerName))
      .forEach((c) => {
        const a = claimAmounts(c, cp.filter((x) => x.claimId === c.id));
        const due = a.approved > 0 ? a.balance : Math.max(0, a.claimed - a.received);
        if (due > 0) out.push({ key: `claim:${c.id}`, kind: "claim", id: c.id, label: c.claimNumber || c.id, sub: "Claim", due, invoiceId: c.invoiceId });
      });
    return out;
  }, [pay, invoices, tick]);

  if (!pay) return null;
  const remaining = pay.amount;
  const shown = showAll ? rows : rows.slice(0, 5);
  const amountFor = (r: Row) => amounts[r.key] ?? String(Math.min(remaining, r.due));

  const link = (r: Row) => {
    const amt = parseFloat(amountFor(r)) || 0;
    if (!(amt > 0)) return toast.error("Enter an amount");
    if (amt > r.due + 0.001) return toast.error(`More than ${fmtMoney(r.due)} due`);
    const res = r.kind === "invoice" ? linkPayment(pay.id, r.id, amt) : linkPaymentPartToClaim(pay.id, r.id, amt, r.invoiceId);
    if (res.ok === false) return toast.error(res.error);
    const left = Math.max(0, +(remaining - amt).toFixed(2));
    setAmounts({});
    toast.success(left > 0 ? `${fmtMoney(amt)} linked to ${r.label}. ${fmtMoney(left)} still unlinked` : `${fmtMoney(amt)} linked to ${r.label}`);
    if (left <= 0) onClose();
  };

  return (
    <CustomSideDrawer
      isOpen
      onClose={onClose}
      maxWidth="sm:max-w-[68vw] w-full max-w-[68vw]"
      title={<h3 className="text-[17px] font-bold text-slate-900" style={{ fontFamily: "Outfit, sans-serif" }}>Link payment</h3>}
      footer={<div className="flex w-full justify-end"><button type="button" onClick={onClose} className="h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">Done</button></div>}
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-4 py-2" data-testid="link-drawer">
        <div className="grid grid-cols-2 gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:grid-cols-4">
          {([
            ["Unlinked", fmtMoney(remaining)],
            ["Date", fmtDate(pay.paymentDate)],
            ["Method", pay.method.replace("_", " ")],
            ["Reference", pay.utr || pay.receiptNumber || "None"],
          ] as const).map(([l, v]) => (
            <div key={l}><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{l}</p><p className="mt-1 text-sm font-semibold capitalize text-slate-900 tabular-nums" data-testid={`link-${l.toLowerCase()}`}>{v}</p></div>
          ))}
        </div>
        {!unlinked ? (
          <p className="text-sm text-slate-500">This payment is already linked.</p>
        ) : rows.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">No open invoices or claims for this {pay.clientId ? "client" : "insurer"}.</p>
        ) : (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Open bills</p>
            <ul className="divide-y divide-slate-100">
              {shown.map((r) => (
                <li key={r.key} className="flex items-center gap-3 py-2" data-testid={`link-row-${r.key}`}>
                  <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold text-slate-900">{r.label}</div><div className="text-xs text-slate-500">{r.sub}</div></div>
                  <span className="w-28 text-right text-xs tabular-nums text-slate-500">Due {fmtMoney(r.due)}</span>
                  <input value={amountFor(r)} aria-label={`Amount for ${r.label}`} onChange={(e) => setAmounts((a) => ({ ...a, [r.key]: e.target.value.replace(/[^0-9.]/g, "") }))}
                    className="h-8 w-24 rounded-lg border border-[#E2E8F0] px-2 text-right text-sm tabular-nums outline-none" />
                  <button type="button" onClick={() => link(r)} data-testid={`link-btn-${r.key}`} className="h-8 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer">Link {fmtMoney(parseFloat(amountFor(r)) || 0)}</button>
                </li>
              ))}
            </ul>
            {rows.length > 5 && !showAll && <button type="button" onClick={() => setShowAll(true)} className="mt-2 text-xs font-semibold text-blue-600 hover:underline cursor-pointer">Show more ({rows.length - 5})</button>}
          </div>
        )}
      </div>
    </CustomSideDrawer>
  );
}
