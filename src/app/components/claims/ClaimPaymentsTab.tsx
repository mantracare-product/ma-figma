import { fmtDate } from "../../../lib/dateFmt";
import { linkPaymentToClaim } from "../../../lib/paymentLinking";
import { isUnlinkedPayment, migratePayments } from "../../../lib/claimInvoiceMigration";
const readAllPayments = (): Payment[] => { try { return migratePayments(JSON.parse(localStorage.getItem("mantra_payments_v1") || "[]")); } catch { return []; } };
import { useState } from "react";
import { toast } from "sonner";
import { Zap } from "lucide-react";
import { claimMoney, type Claim } from "../../../lib/claimsStore";
import { claimAmounts, coversApproved } from "../../../lib/claimAmounts";
import { addClaimPayment, paymentsReceived } from "../../../lib/claimPayments";
import { saveClaim } from "../../../lib/claimsStore";
import { runClaimAction } from "../../../lib/claimActions";
import type { Payment } from "../../types/invoiceTypes";
import UnlinkedBanner from "../payments/UnlinkedBanner";
import PaymentRowMenu from "../payments/PaymentRowMenu";
import RecordPaymentModal from "../invoices/RecordPaymentModal";
import { Grid, SelectField, TextField } from "./ClaimUi";

const METHODS: Array<{ value: Payment["method"]; label: string }> = [
  { value: "bank_transfer", label: "Bank transfer" }, { value: "check", label: "Cheque" }, { value: "cash", label: "Cash" },
];

type Form = { date: string; amount: string; tds: string; deductions: string; method: Payment["method"]; utr: string; bank: string };
const blank = (): Form => ({ date: new Date().toISOString().slice(0, 10), amount: "", tds: "", deductions: "", method: "bank_transfer", utr: "", bank: "" });

/**
 * This claim's payments: summary, table, and the Add payment form.
 * Fetching payment advice only fills the form. A person saves it after checking the bank, so the claim is never
 * marked Paid by the fetch.
 */
export default function ClaimPaymentsTab({
  claim, payments, readOnly, canFetch, onChanged, onMoveToPaid, alreadyPaid,
}: {
  claim: Claim; payments: Payment[]; readOnly: boolean; canFetch: boolean; onChanged: () => void;
  onMoveToPaid: () => void; alreadyPaid: boolean;
}) {
  const a = claimAmounts(claim, payments);
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState(false);
  const [offer, setOffer] = useState(false);
  const india = claim.region === "IN";
  const money = (n: number) => claimMoney(claim, n);

  const fetchAdvice = () => {
    setBusy(true);
    // The real integration is a network call; the prototype pretends it takes a moment.
    setTimeout(() => {
      const r = runClaimAction(claim.id, "remittance");
      setBusy(false);
      if (r.ok === true && r.advice) {
        setForm({ ...blank(), amount: String(r.advice.amount), utr: r.advice.utr, date: r.advice.date });
        toast.success(`Payment advice fetched. ${r.cost} credits used. Check the bank, then save.`);
      } else if (r.ok === false) toast.error(r.error);
    }, 700);
  };

  const save = () => {
    const f = form!;
    const amount = Number(f.amount);
    if (!(amount > 0) || !f.date) return;
    addClaimPayment(claim, {
      amount, date: f.date, utr: f.utr.trim() || undefined, method: f.method,
      tdsAmount: Number(f.tds) || undefined, deductionAmount: Number(f.deductions) || undefined,
      deductionHandling: Number(f.deductions) ? "bill_patient" : undefined, bankName: f.bank.trim() || undefined,
    });
    const all = [...payments];
    const received = paymentsReceived(all) + amount;
    saveClaim({ ...claim, amountPaid: received });
    setForm(null);
    onChanged();
    const next = claimAmounts({ ...claim, amountPaid: received }, [...all, { amount, tdsAmount: Number(f.tds) || 0 } as Payment]);
    if (coversApproved(next) && !alreadyPaid) setOffer(true);
    toast.success("Payment added");
  };

  const set = (p: Partial<Form>) => setForm((f) => (f ? { ...f, ...p } : f));
  const summary: Array<[string, number]> = [
    ["Final approved", claim.finalApprovedAmount ?? claim.initialApprovedAmount ?? 0], ["Received", a.received], ["TDS", a.tds], ["Deductions", a.deductions], ["Balance", a.balance],
  ];

  return (
    <div className="space-y-5 p-6" data-testid="claim-payments">
      <div className="rounded-2xl border border-line bg-surface px-5 py-4 shadow-xs">
        <div className="grid grid-cols-5 gap-4">
          {summary.map(([l, v]) => (
            <div key={l}>
              <p className="text-[11px] font-bold uppercase tracking-wider text-fg-tertiary-alt2">{l}</p>
              <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-fg">{money(v)}</p>
            </div>
          ))}
        </div>
      </div>

      {offer && !alreadyPaid && (
        <div className="flex items-center justify-between rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-xs font-semibold text-success-fg-800">
          <span>Payments cover the approved amount</span>
          <button type="button" onClick={() => { onMoveToPaid(); setOffer(false); }} data-testid="move-to-paid" className="rounded-lg bg-success-600 px-3 py-1.5 text-fg-on-emphasis hover:bg-success-700 cursor-pointer">Move to Payment received</button>
        </div>
      )}

      {!readOnly && <UnlinkedBanner clientId={claim.patientId} clientName={claim.patientName} />}

      {!readOnly && (
        <div className="flex gap-2">
          <button type="button" onClick={() => setModal(true)} data-testid="add-payment" className="h-8 rounded-lg bg-primary-600 px-3 text-xs font-semibold text-fg-on-emphasis hover:bg-primary-700 cursor-pointer">Add payment</button>
          {canFetch && (
            <button type="button" onClick={fetchAdvice} disabled={busy} data-testid="fetch-advice" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-fg-soft hover:bg-surface-subtle disabled:opacity-50 cursor-pointer">
              <Zap className="h-3.5 w-3.5 text-warning-fg-500" /> {busy ? "Fetching…" : "Fetch payment advice · 5"}
            </button>
          )}
        </div>
      )}

      {form && (
        <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs" data-testid="payment-form">
          <Grid>
            <TextField label="Date" type="date" value={form.date} onCommit={(v) => set({ date: v })} />
            <TextField label="Received" money value={form.amount} onCommit={(v) => set({ amount: v })} />
            {india && <TextField label="UTR" mono value={form.utr} onCommit={(v) => set({ utr: v })} />}
            {!india && <TextField label="Check / wire no." mono value={form.utr} onCommit={(v) => set({ utr: v })} />}
            <SelectField label="Method" value={form.method} options={METHODS} onCommit={(v) => set({ method: (v || "bank_transfer") as Payment["method"] })} />
            {india && <TextField label="TDS" money value={form.tds} onCommit={(v) => set({ tds: v })} />}
            <TextField label="Deductions" money value={form.deductions} onCommit={(v) => set({ deductions: v })} />
            <TextField label="Bank" value={form.bank} onCommit={(v) => set({ bank: v })} />
          </Grid>
          <div className="mt-4 flex justify-end gap-3">
            <button type="button" onClick={() => setForm(null)} className="text-xs font-semibold text-fg-muted hover:text-fg-secondary cursor-pointer">Cancel</button>
            <button type="button" onClick={save} disabled={!(Number(form.amount) > 0)} data-testid="save-payment" className="h-8 rounded-lg bg-primary-600 px-3 text-xs font-semibold text-fg-on-emphasis hover:bg-primary-700 disabled:opacity-40 cursor-pointer">Save payment</button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-line-alt/90 bg-surface shadow-xs">
        <table className="w-full border-collapse text-xs">
          <thead className="bg-gradient-to-r from-brand-navy to-brand-navy-2 text-fg-on-emphasis">
            <tr className="text-left uppercase tracking-wider" style={{ fontFamily: "Outfit, sans-serif" }}>
              {["Date", "Reference", "Received", "TDS", "Deductions", "Method", "Bank", ""].map((h, i) => (
                <th key={h} className={`px-3.5 py-2 font-semibold whitespace-nowrap ${i >= 2 && i <= 4 ? "text-right" : ""}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <tr><td colSpan={8} className="px-3.5 py-6 text-center text-fg-subtle">No payments</td></tr>
            ) : payments.map((p) => (
              <tr key={p.id} className="h-[32px] border-b border-border/60 hover:bg-surface-muted" data-testid="payment-row">
                <td className="px-3.5 py-1 whitespace-nowrap">{fmtDate(p.paymentDate)}</td>
                <td className="px-3.5 py-1 font-mono">{p.utr || p.receiptNumber || "-"}</td>
                <td className="px-3.5 py-1 text-right font-mono tabular-nums">{money(p.amount)}</td>
                <td className="px-3.5 py-1 text-right font-mono tabular-nums">{p.tdsAmount ? money(p.tdsAmount) : "-"}</td>
                <td className="px-3.5 py-1 text-right font-mono tabular-nums">{p.deductionAmount ? money(p.deductionAmount) : "-"}</td>
                <td className="px-3.5 py-1 whitespace-nowrap">{String(p.method).replace("_", " ")}</td>
                <td className="px-3.5 py-1 whitespace-nowrap">{p.bankName || "-"}</td>
                <td className="px-2 py-1 text-right"><PaymentRowMenu paymentId={p.id} amount={p.amount} disabled={readOnly} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <RecordPaymentModal isOpen={modal} onClose={() => { setModal(false); onChanged(); }} preSelectedClaimId={claim.id} defaultFrom="insurer" />
    </div>
  );
}
