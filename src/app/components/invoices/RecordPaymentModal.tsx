import React, { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { toast } from "sonner";
import { CustomSideDrawer } from "../ui/drawer";
import { useInvoices } from "../../context/InvoiceContext";
import { useClients } from "../../../lib/clientsStore";
import { getStoredClaims } from "../../../lib/claimsStore";
import { getInsurerDirectory } from "../../../lib/insurerDirectory";
import { getAllClaimPayments } from "../../../lib/claimPayments";
import { claimAmounts } from "../../../lib/claimAmounts";
import { createPayment, linkPayment, linkPaymentToClaim } from "../../../lib/paymentLinking";
import { fmtMoney, regionOf } from "../../../lib/regionMoney";
import { openLinkPayment } from "../payments/LinkPaymentDrawer";
import type { Payment } from "../../types/invoiceTypes";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  clientId?: string;
  clientName?: string;
  preSelectedInvoiceId?: string | null;
  /** Opened from a claim: pre-fills Insurer, the client and the claim row. */
  preSelectedClaimId?: string | null;
  defaultFrom?: "patient" | "insurer";
}

type Row = { key: string; kind: "invoice" | "claim"; id: string; label: string; sub: string; due: number; invoiceId?: string };

const inputCls = "h-9 w-full rounded-xl border border-line bg-surface px-3 text-sm text-fg-soft outline-none focus:border-primary-400 disabled:bg-surface-subtle";
const Field = ({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) => (
  <label className={`flex flex-col gap-1 ${className}`}>
    <span className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">{label}</span>
    {children}
  </label>
);
const num = (v: string) => v.replace(/[^0-9.]/g, "");

export default function RecordPaymentModal({ isOpen, onClose, clientId, clientName, preSelectedInvoiceId, preSelectedClaimId, defaultFrom }: Props) {
  const { invoices, getClientCredit } = useInvoices();
  const { clients } = useClients();

  const [from, setFrom] = useState<"patient" | "insurer">("patient");
  const [cid, setCid] = useState("");
  const [clientQuery, setClientQuery] = useState("");
  const [clientMenuOpen, setClientMenuOpen] = useState(false);
  const clientPickerRef = useRef<HTMLDivElement>(null);
  const [insurer, setInsurer] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState<Payment["method"]>("cash");
  const [ref, setRef] = useState("");
  const [tds, setTds] = useState("");
  const [deduction, setDeduction] = useState("");
  const [handling, setHandling] = useState<"bill_patient" | "write_off">("bill_patient");
  const [bank, setBank] = useState("");
  const [eob, setEob] = useState("");
  const [destPick, setDest] = useState<"apply" | "unlinked">("apply");
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [showAll, setShowAll] = useState(false);

  const india = regionOf() === "IN";

  // Open pre-filled from a record
  useEffect(() => {
    if (!isOpen) return;
    const claim = preSelectedClaimId ? getStoredClaims().find((c) => c.id === preSelectedClaimId) : undefined;
    const inv = preSelectedInvoiceId ? invoices.find((i) => i.id === preSelectedInvoiceId) : undefined;
    const f = defaultFrom || (claim ? "insurer" : "patient");
    const nextCid = clientId || claim?.patientId || inv?.clientId || "";
    const matchedClient = clients.find((c) => c.id === nextCid);
    setFrom(f);
    setCid(nextCid);
    setClientQuery(matchedClient?.name || clientName || claim?.patientName || inv?.clientName || "");
    setClientMenuOpen(false);
    setInsurer(claim?.payer?.name || "");
    setDate(new Date().toISOString().slice(0, 10));
    setMethod(f === "insurer" ? "bank_transfer" : "cash");
    setRef(""); setTds(""); setDeduction(""); setHandling("bill_patient"); setBank(""); setEob(""); setShowAll(false);
    const pk: Record<string, string> = {};
    let amt = "";
    if (claim) {
      const a = claimAmounts(claim, getAllClaimPayments().filter((p) => p.claimId === claim.id));
      const due = a.approved > 0 ? a.balance : Math.max(0, a.claimed - a.received);
      if (due > 0) { pk[`claim:${claim.id}`] = String(due); amt = String(due); }
    } else if (inv) {
      const due = Math.max(0, inv.total - (inv.amountPaid || 0));
      if (due > 0) { pk[`invoice:${inv.id}`] = String(due); amt = String(due); }
    }
    setPicked(pk); setAmount(amt);
    setDest("apply");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, clientId, preSelectedInvoiceId, preSelectedClaimId]);

  // Only this client's open bills. With no client (an insurer payment), the chosen insurer's claims.
  const rows: Row[] = useMemo(() => {
    const out: Row[] = [];
    if (!cid && !(from === "insurer" && insurer)) return out;
    if (cid) {
      invoices
        .filter((i) => i.clientId === cid && i.status !== "paid" && i.status !== "void" && i.total - (i.amountPaid || 0) > 0)
        .forEach((i) => out.push({ key: `invoice:${i.id}`, kind: "invoice", id: i.id, label: i.invoiceNumber || i.id, sub: "Invoice", due: Math.max(0, i.total - (i.amountPaid || 0)) }));
    }
    const pays = getAllClaimPayments();
    getStoredClaims()
      .filter((c) => c.status !== "Paid" && c.status !== "Draft" && c.status !== "Rejected")
      .filter((c) => (cid ? c.patientId === cid : c.payer?.name === insurer))
      .forEach((c) => {
        const a = claimAmounts(c, pays.filter((p) => p.claimId === c.id));
        const due = a.approved > 0 ? a.balance : Math.max(0, a.claimed - a.received);
        if (due > 0) out.push({ key: `claim:${c.id}`, kind: "claim", id: c.id, label: c.claimNumber || c.id, sub: "Claim", due, invoiceId: c.invoiceId });
      });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoices, cid, from, insurer, isOpen]);

  const insurers = useMemo(() => {
    const names = new Set(getInsurerDirectory().map((i) => i.name));
    if (insurer) names.add(insurer);
    return [...names];
  }, [isOpen, insurer]);

  useEffect(() => {
    if (!clientMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (clientPickerRef.current && !clientPickerRef.current.contains(e.target as Node)) {
        setClientMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [clientMenuOpen]);

  const filteredClients = useMemo(() => {
    const q = clientQuery.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone || "").toLowerCase().includes(q)
    );
  }, [clients, clientQuery]);

  const clientOpenBalance = useMemo(() => {
    if (!cid) return 0;
    return invoices
      .filter((i) => i.clientId === cid && i.status !== "paid" && i.status !== "void")
      .reduce((sum, i) => sum + Math.max(0, i.total - (i.amountPaid || 0)), 0);
  }, [invoices, cid]);

  const clientUnlinkedAmount = useMemo(() => {
    if (!cid) return 0;
    return getClientCredit(cid) || 0;
  }, [cid, getClientCredit]);

  if (!isOpen) return null;
  // No open bills: the only choice is to keep it unlinked
  const dest: "apply" | "unlinked" = rows.length === 0 ? "unlinked" : destPick;

  const clientLabel = clients.find((c) => c.id === cid)?.name || clientName || "";
  const ready = from === "patient" ? !!cid : !!cid || !!insurer;
  const total = parseFloat(amount) || 0;
  const applied = dest === "apply" ? Object.values(picked).reduce((n, v) => n + (parseFloat(v) || 0), 0) : 0;
  const unlinkedLeft = Math.max(0, +(total - applied).toFixed(2));
  const shown = showAll ? rows : rows.slice(0, 5);
  const otherApplied = (key: string) => Object.entries(picked).filter(([k]) => k !== key).reduce((n, [, v]) => n + (parseFloat(v) || 0), 0);

  const setRow = (r: Row, v: string) =>
    setPicked((p) => {
      const n = { ...p };
      if (v === "" || !(parseFloat(v) > 0)) delete n[r.key]; else n[r.key] = v;
      const sum = Object.values(n).reduce((s, x) => s + (parseFloat(x) || 0), 0);
      if (sum > total) setAmount(String(sum));
      return n;
    });
  const payFull = (r: Row) => {
    const room = total > 0 ? Math.max(0, total - otherApplied(r.key)) : r.due;
    setRow(r, String(Math.min(r.due, room > 0 ? room : r.due)));
  };

  const save = () => {
    if (from === "patient" && !cid) return toast.error("Choose the client first");
    if (!(total > 0)) return toast.error("Enter an amount");
    if (applied > total + 0.001) return toast.error("Applied amounts are more than the payment");
    for (const r of rows) {
      const v = parseFloat(picked[r.key] ?? "");
      if (dest === "apply" && picked[r.key] !== undefined && v > r.due + 0.001) return toast.error(`${r.label}: more than ${fmtMoney(r.due)} due`);
    }
    const base = {
      clientId: cid,
      method,
      paymentType: from === "insurer" ? ("insurance" as const) : ("self_pay" as const),
      payerType: from === "insurer" ? ("insurer" as const) : ("patient" as const),
      paymentDate: date,
      ...(from === "insurer"
        ? {
            insurerName: insurer || undefined, insurancePayer: insurer || undefined, utr: ref.trim() || undefined,
            tdsAmount: india ? parseFloat(tds) || undefined : undefined,
            deductionAmount: india ? parseFloat(deduction) || undefined : undefined,
            deductionHandling: india && parseFloat(deduction) > 0 ? handling : undefined,
            bankName: india ? bank.trim() || undefined : undefined,
            receiptFileName: !india ? eob || undefined : undefined,
          }
        : { receiptNumber: ref.trim() || undefined }),
    } as Omit<Payment, "id" | "createdAt" | "invoiceId" | "isUnlinked">;

    // TDS and deductions belong to the payment once: only the first part carries them
    let first = true;
    const part = () => {
      if (first) { first = false; return base; }
      return { ...base, tdsAmount: undefined, deductionAmount: undefined, deductionHandling: undefined } as typeof base;
    };
    const chosen = dest === "apply" ? rows.filter((r) => picked[r.key] !== undefined && parseFloat(picked[r.key]) > 0) : [];
    const appliedTo: Row[] = [];
    for (const r of chosen) {
      const amt = parseFloat(picked[r.key]);
      const claimClient = r.kind === "claim" ? getStoredClaims().find((x) => x.id === r.id)?.patientId : "";
      const pay = createPayment({ ...part(), amount: amt, clientId: base.clientId || claimClient || "" });
      const res = r.kind === "invoice" ? linkPayment(pay.id, r.id, amt) : linkPaymentToClaim(pay.id, r.id, r.invoiceId);
      if (res.ok === false) toast.error(res.error); else appliedTo.push(r);
    }
    const rest = dest === "apply" ? unlinkedLeft : total;
    let restPay: Payment | null = null;
    if (rest > 0) restPay = createPayment({ ...part(), amount: rest });

    const whose = clientLabel ? `${clientLabel}'s account` : insurer ? `${insurer}'s account` : "the account";
    if (appliedTo.length) {
      const first1 = appliedTo[0];
      const names = appliedTo.map((r) => r.label).join(", ");
      toast.success(`${fmtMoney(applied)} applied to ${names}${restPay ? `. ${fmtMoney(rest)} saved to ${whose} (unlinked)` : ""}`, {
        action: { label: "View", onClick: () => window.location.assign(first1.kind === "invoice" ? `/invoices?invoice=${encodeURIComponent(first1.id)}` : `/claims?claim=${encodeURIComponent(first1.id)}`) },
        duration: 9000,
      });
    } else if (restPay) {
      const id = restPay.id;
      toast.success(`${fmtMoney(rest)} saved to ${whose} (unlinked)`, { action: { label: "Link now", onClick: () => openLinkPayment(id) }, duration: 9000 });
    }
    onClose();
  };

  const seg = (v: "patient" | "insurer", label: string) => (
    <button type="button" onClick={() => { setFrom(v); setPicked({}); setMethod(v === "insurer" ? "bank_transfer" : "cash"); }}
      data-testid={`from-${v}`} aria-pressed={from === v}
      className={`h-9 flex-1 rounded-lg text-sm font-semibold cursor-pointer ${from === v ? "bg-surface text-fg shadow-sm" : "text-fg-muted"}`}>{label}</button>
  );
  const big = (id: "apply" | "unlinked", title: string, body: string, disabled = false) => {
    const active = !disabled && dest === id;
    return (
      <button type="button" disabled={disabled} onClick={() => setDest(id)} data-testid={`dest-${id}`} aria-pressed={active}
        className={`flex-1 rounded-2xl border-2 p-3.5 text-left transition-colors ${disabled ? "cursor-not-allowed border-line bg-surface-subtle opacity-60" : active ? "cursor-pointer border-primary-600 bg-primary-50" : "cursor-pointer border-line bg-surface hover:border-line-strong"}`}>
        <span className="flex items-center gap-2 text-sm font-bold text-fg">
          <span className={`flex h-4 w-4 items-center justify-center rounded-full border-2 ${active ? "border-primary-600" : "border-line-strong"}`}>{active && <span className="h-2 w-2 rounded-full bg-primary-600" />}</span>
          {title}
        </span>
        <span className="mt-1 block text-xs text-fg-muted">{body}</span>
      </button>
    );
  };

  return (
    <CustomSideDrawer
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="sm:max-w-xl w-full"
      title={<h3 className="text-[17px] font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>Add payment</h3>}
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <div className="text-sm tabular-nums text-fg-tertiary" data-testid="payment-summary">
            Applied <b className="text-fg">{fmtMoney(applied)}</b> · Unlinked <b className="text-fg">{fmtMoney(unlinkedLeft)}</b>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="h-10 rounded-xl border border-line px-4 text-sm font-semibold text-fg-secondary hover:bg-surface-subtle cursor-pointer">Cancel</button>
            <button type="button" onClick={save} disabled={!ready} data-testid="save-payment" className="h-10 rounded-xl bg-primary-600 px-5 text-sm font-semibold text-fg-on-emphasis hover:bg-primary-700 disabled:opacity-40 cursor-pointer">Add payment</button>
          </div>
        </div>
      }
    >
      <div className="mx-auto flex w-full max-w-lg flex-col gap-4 py-2" data-testid="add-payment-form">
        <div className="grid grid-cols-2 gap-3">
          <Field label="From">
            <div className="flex gap-1 rounded-xl bg-surface-muted p-1">{seg("patient", "Patient")}{seg("insurer", "Insurer")}</div>
          </Field>
          <div className="flex flex-col gap-1" ref={clientPickerRef}>
            <span className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">
              {from === "insurer" ? "Client (optional)" : "Client"}
            </span>
            <div className="relative">
              <div className="relative flex items-center">
                <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-fg-subtle" />
                <input
                  type="text"
                  aria-label="Client"
                  data-testid="client-search-input"
                  value={clientQuery}
                  placeholder="Search by name or phone..."
                  onFocus={() => setClientMenuOpen(true)}
                  onChange={(e) => {
                    setClientQuery(e.target.value);
                    setClientMenuOpen(true);
                    if (cid) {
                      setCid("");
                      setPicked({});
                    }
                  }}
                  className={`${inputCls} pl-8 pr-7`}
                />
                {(cid || clientQuery) && (
                  <button
                    type="button"
                    aria-label="Clear client"
                    onClick={() => {
                      setCid("");
                      setClientQuery("");
                      setPicked({});
                      setShowAll(false);
                      setClientMenuOpen(true);
                    }}
                    className="absolute right-2 rounded p-0.5 text-fg-subtle hover:text-fg-secondary cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {clientMenuOpen && (
                <div
                  className="absolute left-0 right-0 top-10 z-50 max-h-52 overflow-y-auto rounded-xl border border-line bg-surface py-1 shadow-lg"
                  data-testid="client-search-menu"
                >
                  {filteredClients.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-fg-subtle">No matching clients</div>
                  ) : (
                    filteredClients.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setCid(c.id);
                          setClientQuery(c.name);
                          setPicked({});
                          setShowAll(false);
                          setClientMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-surface-subtle cursor-pointer ${
                          cid === c.id ? "bg-primary-50 font-semibold text-primary-fg-700" : "text-fg-secondary"
                        }`}
                      >
                        <span className="truncate">{c.name}</span>
                        {c.phone && <span className="ml-2 shrink-0 text-[11px] text-fg-subtle">{c.phone}</span>}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
            {cid && (
              <p className="text-[11px] font-medium text-fg-muted" data-testid="client-balance-hint">
                Open balance: <span className="font-semibold text-fg-secondary">{fmtMoney(clientOpenBalance)}</span>
                {clientUnlinkedAmount > 0 && (
                  <> · Unlinked: <span className="font-semibold text-success-fg-700">{fmtMoney(clientUnlinkedAmount)}</span></>
                )}
              </p>
            )}
          </div>
          {from === "insurer" && (
            <Field label="Insurer" className="col-span-2">
              <select className={inputCls} value={insurer} onChange={(e) => { setInsurer(e.target.value); setPicked({}); }} aria-label="Insurer">
                <option value="">Choose insurer</option>
                {insurers.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </Field>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Amount"><input className={`${inputCls} tabular-nums`} inputMode="decimal" value={amount} aria-label="Amount" placeholder="0"
            onChange={(e) => {
              const v = num(e.target.value);
              setAmount(v);
              // With one bill chosen, its amount follows the payment (never above what it owes)
              const keys = Object.keys(picked);
              if (keys.length === 1) { const r = rows.find((x) => x.key === keys[0]); if (r) setPicked({ [keys[0]]: v === "" ? "" : String(Math.min(r.due, parseFloat(v) || 0)) }); }
            }} /></Field>
          <Field label="Date"><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" /></Field>
          <Field label="Method">
            <select className={inputCls} value={method} onChange={(e) => setMethod(e.target.value as Payment["method"])} aria-label="Method">
              {from === "insurer" && !india ? (
                <><option value="check">Check</option><option value="bank_transfer">Wire</option></>
              ) : (
                <><option value="cash">Cash</option><option value="external_terminal">Card</option><option value="bank_transfer">Bank transfer</option><option value="check">{india ? "Cheque" : "Check"}</option></>
              )}
            </select>
          </Field>
          <Field label={from === "insurer" ? (india ? "UTR" : "Check / wire no.") : "Reference"}>
            <input className={inputCls} value={ref} onChange={(e) => setRef(e.target.value)} aria-label="Reference" />
          </Field>
          {from === "insurer" && india && (
            <>
              <Field label="TDS"><input className={`${inputCls} tabular-nums`} inputMode="decimal" value={tds} onChange={(e) => setTds(num(e.target.value))} aria-label="TDS" /></Field>
              <Field label="Deductions"><input className={`${inputCls} tabular-nums`} inputMode="decimal" value={deduction} onChange={(e) => setDeduction(num(e.target.value))} aria-label="Deductions" /></Field>
              <Field label="Bank"><input className={inputCls} value={bank} onChange={(e) => setBank(e.target.value)} aria-label="Bank" /></Field>
              {(parseFloat(deduction) || 0) > 0 && (
                <Field label="Deduction handling">
                  <select className={inputCls} value={handling} onChange={(e) => setHandling(e.target.value as any)} aria-label="Deduction handling">
                    <option value="bill_patient">Bill patient</option>
                    <option value="write_off">Write off</option>
                  </select>
                </Field>
              )}
            </>
          )}
          {from === "insurer" && !india && (
            <Field label="EOB file" className="col-span-2">
              <input type="file" className="text-xs" onChange={(e) => setEob(e.target.files?.[0]?.name || "")} aria-label="EOB file" />
            </Field>
          )}
        </div>

        <div data-testid="where-to">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-fg" style={{ fontFamily: "Outfit, sans-serif" }}>Where should this go?</p>
            {!ready && (
              <span className="text-xs font-medium text-fg-subtle" data-testid="choose-client-hint">Choose a client first</span>
            )}
          </div>
          <div className="flex gap-3">
            {(!ready || rows.length > 0) &&
              big(
                "apply",
                "Apply to a bill",
                !ready ? "Choose a client first" : `${clientLabel ? `${clientLabel}'s` : "Open"} invoices and claims`,
                !ready
              )}
            {big(
              "unlinked",
              "Keep as unlinked",
              !ready
                ? "Choose a client first"
                : `Saved to ${clientLabel || insurer || "the"}${clientLabel || insurer ? "'s" : ""} account. You can link it to an invoice or claim later.`,
              !ready
            )}
          </div>
        </div>

        {ready && dest === "apply" && rows.length > 0 && (
          <div className="rounded-2xl border border-line bg-surface p-4">
            <ul className="divide-y divide-line-subtle">
              {shown.map((r) => (
                <li key={r.key} className="flex items-center gap-3 py-2" data-testid={`row-${r.key}`}>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-fg">{r.label}</div>
                    <div className="truncate text-xs text-fg-muted">{r.sub}</div>
                  </div>
                  <span className="w-28 text-right text-xs tabular-nums text-fg-muted">Due {fmtMoney(r.due)}</span>
                  <button type="button" onClick={() => payFull(r)} data-testid={`payfull-${r.key}`} className="h-8 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-fg-soft hover:bg-surface-subtle cursor-pointer">Pay full</button>
                  <input value={picked[r.key] ?? ""} placeholder="0" aria-label={`Amount for ${r.label}`} inputMode="decimal"
                    onChange={(e) => setRow(r, num(e.target.value))}
                    className="h-8 w-28 rounded-lg border border-line px-2 text-right text-sm tabular-nums outline-none" />
                </li>
              ))}
            </ul>
            {rows.length > 5 && !showAll && <button type="button" onClick={() => setShowAll(true)} className="mt-2 text-xs font-semibold text-primary-fg-600 hover:underline cursor-pointer">Show more ({rows.length - 5})</button>}
            {total > 0 && unlinkedLeft > 0 && <p className="mt-2 text-xs font-semibold text-warning-fg-700" data-testid="stays-unlinked">{fmtMoney(unlinkedLeft)} will stay unlinked</p>}
          </div>
        )}
      </div>
    </CustomSideDrawer>
  );
}
