import { linkPaymentToClaim } from "../../../lib/paymentLinking";
import { isUnlinkedPayment, migratePayments } from "../../../lib/claimInvoiceMigration";
const readAllPayments = (): Payment[] => { try { return migratePayments(JSON.parse(localStorage.getItem("mantra_payments_v1") || "[]")); } catch { return []; } };
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Zap } from "lucide-react";
import { claimMoney, type Claim } from "../../../lib/claimsStore";
import { findRate } from "../../../lib/payerRatesStore";
import { getOrgPayers } from "../../../lib/orgPayersStore";
import { getPolicy } from "../../../lib/clientInsuranceStore";
import { useInvoices } from "../../context/InvoiceContext";
import InvoicePaymentsTab from "../invoices/InvoicePaymentsTab";
import { claimAmounts, coversApproved } from "../../../lib/claimAmounts";
import { addClaimPayment, paymentsReceived } from "../../../lib/claimPayments";
import { saveClaim } from "../../../lib/claimsStore";
import { runClaimAction } from "../../../lib/claimActions";
import type { Payment } from "../../types/invoiceTypes";
import UnlinkedBanner from "../payments/UnlinkedBanner";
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
  claim, payments, readOnly, canFetch, onChanged, onMoveToPaid, alreadyPaid, openRecordSignal = 0,
}: {
  claim: Claim; payments: Payment[]; readOnly: boolean; canFetch: boolean; onChanged: () => void; openRecordSignal?: number;
  onMoveToPaid: () => void; alreadyPaid: boolean;
}) {
  const a = claimAmounts(claim, payments);
  const [form, setForm] = useState<Form | null>(null);
  const [lineAdjustments, setLineAdjustments] = useState<Record<string, { paid: string; patientResp: string }>>({});
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState(false);
  // Moving the claim to Paid with no insurance payment opens Record payment here
  useEffect(() => { if (openRecordSignal > 0 && !readOnly) setModal(true); }, [openRecordSignal]);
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

  // The same list the invoice shows: what the insurer paid on this claim plus everything paid against linked invoices
  const { invoices, getPaymentsByInvoice, getClientCredit } = useInvoices();
  const rows = (() => {
    const out = new Map<string, any>();
    payments.forEach((p) => out.set(String(p.id), {
      ...p, id: p.id, date: p.paymentDate, invoiceId: claim.invoiceId || claim.id, reference: p.utr || p.receiptNumber,
      paymentType: "Insurance", status: "settled",
    }));
    const linkedInvIds = new Set<string>();
    if (claim.invoiceId) linkedInvIds.add(claim.invoiceId);
    invoices.forEach((inv) => {
      if (Array.isArray(inv.claimIds) && inv.claimIds.includes(claim.id)) {
        linkedInvIds.add(inv.id);
      }
    });
    linkedInvIds.forEach((invId) => {
      getPaymentsByInvoice(invId).forEach((p: any) => {
        if (out.has(String(p.id))) return;
        const alloc = Array.isArray(p.allocations) ? p.allocations.find((x: any) => x.invoiceId === invId) : undefined;
        out.set(String(p.id), {
          ...p, amount: alloc ? Number(alloc.amount) || 0 : p.amount,
          date: p.date || (p.paidAt ? String(p.paidAt).slice(0, 10) : (p.createdAt ? String(p.createdAt).slice(0, 10) : "")), status: p.status || "settled",
        });
      });
    });
    return Array.from(out.values());
  })();
  const paid = rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

  return (
    <div data-testid="claim-payments">
      {(offer && !alreadyPaid) || canFetch || form ? (
        <div className="space-y-4 px-6 pt-6">
          {offer && !alreadyPaid && (
            <div className="flex items-center justify-between rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-xs font-semibold text-success-fg-800">
              <span>Payments cover the approved amount</span>
              <button type="button" onClick={() => { onMoveToPaid(); setOffer(false); }} data-testid="move-to-paid" className="rounded-lg bg-success-600 px-3 py-1.5 text-fg-on-emphasis hover:bg-success-700 cursor-pointer">Move to Payment received</button>
            </div>
          )}
          {!readOnly && canFetch && (
            <button type="button" onClick={fetchAdvice} disabled={busy} data-testid="fetch-advice" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-fg-soft hover:bg-surface-subtle disabled:opacity-50 cursor-pointer">
              <Zap className="h-3.5 w-3.5 text-warning-fg-500" /> {busy ? "Fetching…" : "Fetch payment advice · 5"}
            </button>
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
              {!india && Array.isArray(claim.lines) && claim.lines.length > 0 && (() => {
                const orgPayers = getOrgPayers();
                const payerId =
                  claim.payer?.id ||
                  orgPayers.find(
                    (p) => p.name.trim().toLowerCase() === (claim.payer?.name || "").trim().toLowerCase()
                  )?.id;
                const pol: any = claim.insuranceId ? getPolicy(claim.insuranceId) : undefined;
                const plan = pol?.policyName || pol?.planName || pol?.planType;
                return (
                  <div className="mt-4 pt-3 border-t border-line-subtle space-y-2" data-testid="payment-line-rate-checks">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-fg-tertiary">
                      Line rate check
                    </div>
                    {claim.lines.map((line, idx) => {
                      const lineKey = line.id || String(idx);
                      const mod = (line.modifiers && line.modifiers[0]) || (line.modifier ? line.modifier.split(",")[0]?.trim() : undefined);
                      const units = Math.max(1, Number(line.units) || 1);
                      const rateMatch = findRate(payerId, line.cptCode, mod, plan, line.serviceDate || claim.serviceDate);
                      const expected = rateMatch ? rateMatch.rate * units : undefined;
                      const entry = lineAdjustments[lineKey] || {
                        paid: claim.lines.length === 1 ? form.amount : "",
                        patientResp: "",
                      };
                      const paidNum = Number(entry.paid) || 0;
                      const respNum = Number(entry.patientResp) || 0;
                      const hasEntry = entry.paid !== "" || entry.patientResp !== "";
                      const diff = expected !== undefined && hasEntry ? expected - (paidNum + respNum) : 0;
                      const belowRate = expected !== undefined && hasEntry && diff > 0.005;
                      return (
                        <div key={lineKey} className="rounded-lg border border-line-subtle bg-surface-subtle p-2.5 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-fg">
                              {line.cptCode || "Line"} · {line.description || "Service"}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="text-fg-secondary font-mono">
                                Expected: {expected !== undefined ? `$${expected.toFixed(2)}` : "No rate"}
                              </span>
                              {belowRate && (
                                <span
                                  data-testid={`paid-below-rate-${lineKey}`}
                                  className="inline-flex items-center rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                                >
                                  Paid below rate · -${diff.toFixed(2)}
                                </span>
                              )}
                            </div>
                          </div>
                          {expected !== undefined && (
                            <div className="grid grid-cols-2 gap-2">
                              <TextField
                                label="Line paid"
                                money
                                value={entry.paid}
                                onCommit={(v) =>
                                  setLineAdjustments((prev) => ({
                                    ...prev,
                                    [lineKey]: { ...entry, paid: v },
                                  }))
                                }
                              />
                              <TextField
                                label="Patient resp."
                                money
                                value={entry.patientResp}
                                onCommit={(v) =>
                                  setLineAdjustments((prev) => ({
                                    ...prev,
                                    [lineKey]: { ...entry, patientResp: v },
                                  }))
                                }
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
              <div className="mt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setForm(null)} className="text-xs font-semibold text-fg-muted hover:text-fg-secondary cursor-pointer">Cancel</button>
                <button type="button" onClick={save} disabled={!(Number(form.amount) > 0)} data-testid="save-payment" className="h-8 rounded-lg bg-primary-600 px-3 text-xs font-semibold text-fg-on-emphasis hover:bg-primary-700 disabled:opacity-40 cursor-pointer">Save payment</button>
              </div>
            </div>
          )}
        </div>
      ) : null}
      {!readOnly && <div className="px-6 pt-6"><UnlinkedBanner clientId={claim.patientId} clientName={claim.patientName} /></div>}
      <InvoicePaymentsTab
        clientName={claim.patientName}
        entityRef={claim.claimNumber}
        totalAmount={claim.totalCharge}
        amountPaid={paid}
        credit={claim.patientId ? getClientCredit(String(claim.patientId)) : 0}
        payments={rows}
        canAdd={!readOnly}
        onAdd={() => setModal(true)}
        fmtMoney={money}
        emptyMessage="No payments recorded yet for this claim."
      />
      <RecordPaymentModal isOpen={modal} onClose={() => { setModal(false); onChanged(); }} preSelectedClaimId={claim.id} defaultFrom="insurer" />
    </div>
  );
}
