import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2, X } from "lucide-react";
import type { ClientInvoice, InvoiceLineItem } from "../../types/invoiceTypes";
import {
  claimMoney,
  getStoredClaims,
  saveClaim,
  INDIA_PAYERS,
  money,
  POPULAR_PAYERS,
} from "../../../lib/claimsStore";
import {
  CLIENT_INSURANCE_CHANGED_EVENT,
  getPoliciesForClient,
  newPolicyId,
  saveClientInsurance,
  type ClientInsurance,
} from "../../../lib/clientInsuranceStore";
import {
  computeCopaySplit,
  computeInvoiceTotals,
  getPaymentModeOptions,
  round2,
  whoPays,
} from "../../../lib/invoiceWhoPays";
import { regionOf } from "../../../lib/regionMoney";
import { useInvoices } from "../../context/InvoiceContext";
import { useClients } from "../../../lib/clientsStore";
import { getStoredServices } from "../../../lib/servicesStore";
import { MOCK_SERVICES } from "../../../lib/mockServicesData";
import { ClaimCard, Field, Grid, SelectField, TextField } from "../claims/ClaimUi";

const region = (): "IN" | "US" => regionOf();

function loadAppointments(): any[] {
  try {
    const raw =
      localStorage.getItem("appointments_v1") ||
      sessionStorage.getItem("appointments_v1");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

/**
 * Shared Overview Cards for both Create Invoice and View/Edit Invoice drawers.
 * Order matches the founder's sketch:
 * a) Client  b) Appointment & Process  c) Billing  d) Line items  e) Who pays  f) Invoice details
 */
export default function InvoiceBillingCards({
  invoice,
  onPatch,
  isCreateMode = false,
  readOnly = false,
}: {
  invoice: ClientInvoice;
  onPatch?: (patch: Partial<ClientInvoice>) => void;
  isCreateMode?: boolean;
  readOnly?: boolean;
}) {
  const { invoices, updateInvoice } = useInvoices();
  const { clients } = useClients();
  const r = region();
  const currencySymbol = r === "IN" ? "₹" : "$";
  const payers = r === "IN" ? INDIA_PAYERS : POPULAR_PAYERS;

  const patch = (p: Partial<ClientInvoice>) => {
    if (onPatch) onPatch(p);
    else updateInvoice(invoice.id, p);
  };

  // Refresh policies when client insurance changes
  const [policyVersion, setPolicyVersion] = useState(0);
  useEffect(() => {
    const h = () => setPolicyVersion((v) => v + 1);
    window.addEventListener(CLIENT_INSURANCE_CHANGED_EVENT, h);
    return () => window.removeEventListener(CLIENT_INSURANCE_CHANGED_EVENT, h);
  }, []);

  const claims = useMemo(
    () =>
      isCreateMode
        ? []
        : getStoredClaims().filter(
            (c) => c.invoiceId && String(c.invoiceId) === String(invoice.id)
          ),
    [isCreateMode, invoice.id]
  );

  const policies = useMemo(
    () => (invoice.clientId ? getPoliciesForClient(invoice.clientId) : []),
    [invoice.clientId, policyVersion]
  );
  const selectedPolicy = policies.find((p) => p.id === invoice.insuranceId);

  const pays = whoPays(invoice, claims);
  const paid = invoice.amountPaid || 0;
  const balance = Math.max(0, round2(invoice.total - paid));

  // Inline "+ Add policy" state
  const [addingPolicy, setAddingPolicy] = useState(false);
  const [newPolicyDraft, setNewPolicyDraft] = useState({
    insurerId: payers[0]?.id || "",
    policyNo: "",
    tpaName: "",
  });

  const handleSaveNewPolicy = () => {
    if (!invoice.clientId) {
      toast.error("Select a client first");
      return;
    }
    if (!newPolicyDraft.policyNo.trim()) {
      toast.error("Enter a policy number");
      return;
    }
    const payer =
      payers.find((p) => p.id === newPolicyDraft.insurerId) || payers[0];
    const pol: ClientInsurance = {
      id: newPolicyId(),
      clientId: String(invoice.clientId),
      insurerId: payer.id,
      insurerName: payer.name,
      tpaName: newPolicyDraft.tpaName.trim() || undefined,
      policyNo: newPolicyDraft.policyNo.trim(),
      priority: policies.some((p) => p.priority === "primary")
        ? "secondary"
        : "primary",
    };
    saveClientInsurance(pol);
    setPolicyVersion((v) => v + 1);
    setAddingPolicy(false);
    setNewPolicyDraft({ insurerId: payers[0]?.id || "", policyNo: "", tpaName: "" });
    patch({ insuranceId: pol.id });
    toast.success("Policy saved to client");
  };

  // Services catalogue for line-item & appointment matching
  const services = useMemo(
    () => [...getStoredServices(), ...MOCK_SERVICES],
    []
  );

  // Client appointments, sorted not-yet-billed first
  const clientAppointments = useMemo(() => {
    const allAppts = loadAppointments();
    const billedIds = new Set(
      invoices
        .filter((i) => i.appointmentId && i.status !== "void" && i.id !== invoice.id)
        .map((i) => String(i.appointmentId))
    );
    return allAppts
      .filter(
        (a) =>
          (invoice.clientId && String(a.clientId) === String(invoice.clientId)) ||
          (invoice.clientName &&
            String(a.clientName || "").toLowerCase() ===
              invoice.clientName.toLowerCase())
      )
      .map((a) => ({
        ...a,
        isBilled: billedIds.has(String(a.id)),
        doctor:
          a.doctorName || a.providerName || a.doctor || "Dr. Priya Sharma",
        serviceLabel: a.serviceName || a.title || "Consultation",
      }))
      .sort((a, b) => Number(a.isBilled) - Number(b.isBilled));
  }, [invoices, invoice.clientId, invoice.clientName, invoice.id]);

  const linkedAppt = clientAppointments.find(
    (a) => String(a.id) === String(invoice.appointmentId)
  );

  // Recompute totals helper whenever line items or discount change
  const applyLineItemsAndTotals = (
    nextItems: InvoiceLineItem[],
    nextDiscType = invoice.discountType || "amount",
    nextDiscVal = invoice.discountValue ?? invoice.discountAmount ?? 0,
    extraPatch: Partial<ClientInvoice> = {}
  ) => {
    const totals = computeInvoiceTotals(nextItems, nextDiscType, nextDiscVal);
    const nextPatch: Partial<ClientInvoice> = {
      lineItems: nextItems,
      subtotal: totals.subtotal,
      discountType: nextDiscType,
      discountValue: nextDiscVal,
      discountAmount: totals.discountAmount,
      taxAmount: totals.taxAmount,
      total: totals.total,
      ...extraPatch,
    };

    if (invoice.billingType === "insurance" && (invoice.copayValue || 0) > 0) {
      const split = computeCopaySplit(
        totals.total,
        invoice.copayType || "percent",
        invoice.copayValue || 0
      );
      nextPatch.patientExpected = split.patient;
      nextPatch.insuranceExpected = split.insurance;
    }

    patch(nextPatch);
  };

  const handleLinkAppointment = (apptId: string) => {
    if (!apptId) return;
    const apt = clientAppointments.find((a) => String(a.id) === String(apptId));
    if (!apt) return;

    const matchedSvc = services.find(
      (s) =>
        (apt.serviceId && Number(s.id) === Number(apt.serviceId)) ||
        s.name.toLowerCase() === String(apt.serviceLabel || "").toLowerCase()
    );

    const newItem: InvoiceLineItem = {
      id: `li-apt-${apt.id}-${Date.now()}`,
      source: "service",
      serviceId: matchedSvc ? String(matchedSvc.id) : undefined,
      code: (matchedSvc as any)?.cptCode || (matchedSvc as any)?.code || "",
      description: matchedSvc?.name || apt.serviceLabel || "Consultation",
      quantity: 1,
      unitPrice: Number(matchedSvc?.price ?? apt.price ?? 150) || 150,
      taxPercent: Number(matchedSvc?.tax ?? 5),
    };

    applyLineItemsAndTotals([newItem], invoice.discountType, invoice.discountValue, {
      appointmentId: String(apt.id),
      appointmentTitle: apt.serviceLabel,
      doctorName: apt.doctor,
    });
    toast.success(`Linked appointment: ${apt.serviceLabel}`);
  };

  const handleClientChange = (cid: string) => {
    const c = clients.find((x) => String(x.id) === String(cid));
    if (!c) return;
    patch({
      clientId: c.id,
      clientName: c.name,
      clientEmail: c.email || "",
      clientPhone: c.phone || "",
      insuranceId: undefined,
      appointmentId: undefined,
      appointmentTitle: undefined,
      doctorName: undefined,
    });
  };

  const handleCopayChange = (
    nextType: "percent" | "amount",
    rawVal: string
  ) => {
    const val = Math.max(0, Number(rawVal) || 0);
    const split = computeCopaySplit(invoice.total, nextType, val);
    patch({
      copayType: nextType,
      copayValue: val,
      patientExpected: split.patient,
      insuranceExpected: split.insurance,
      insuranceExpectedEdited: true,
    });
  };

  const handleWhoPaysEdit = (field: "patient" | "insurance", rawVal: string) => {
    const val = Math.max(0, round2(Number(rawVal) || 0));
    if (field === "patient") {
      patch({
        copayValue: undefined,
        patientExpected: val,
        insuranceExpected: Math.max(0, round2(invoice.total - val)),
        insuranceExpectedEdited: true,
      });
    } else {
      patch({
        copayValue: undefined,
        insuranceExpected: val,
        patientExpected: Math.max(0, round2(invoice.total - val)),
        insuranceExpectedEdited: true,
      });
    }
  };

  const handleUpdateRow = (
    idx: number,
    rowPatch: Partial<InvoiceLineItem>
  ) => {
    const next = (invoice.lineItems || []).map((li, i) =>
      i === idx ? { ...li, ...rowPatch } : li
    );
    applyLineItemsAndTotals(next);
  };

  const handleAddRow = (svcId?: string) => {
    const svc = svcId
      ? services.find((s) => String(s.id) === String(svcId))
      : undefined;
    const newRow: InvoiceLineItem = {
      id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      source: svc ? "service" : "manual",
      serviceId: svc ? String(svc.id) : undefined,
      code: (svc as any)?.cptCode || (svc as any)?.code || "",
      description: svc ? svc.name : "Consultation / Service",
      quantity: 1,
      unitPrice: svc ? Number(svc.price) || 0 : 0,
      taxPercent: svc ? Number(svc.tax ?? 5) : 0,
    };
    applyLineItemsAndTotals([...(invoice.lineItems || []), newRow]);
  };

  const handleRemoveRow = (idx: number) => {
    const next = (invoice.lineItems || []).filter((_, i) => i !== idx);
    applyLineItemsAndTotals(next);
  };

  const link = invoice.paymentLinkUrl || `https://pay.mantra-assist.mock/${invoice.id}`;
  const strip: Array<[string, number]> = [
    ["Total", invoice.total],
    ["Paid", paid],
    ["Balance", balance],
    ["Patient pays", pays.patient],
  ];

  return (
    <div className="space-y-5" data-testid="invoice-billing">
      {/* Money Strip */}
      <div
        className="rounded-2xl border border-line bg-surface px-5 py-4 shadow-xs"
        data-testid="invoice-money-strip"
      >
        <div className="grid grid-cols-4 gap-4">
          {strip.map(([l, v]) => (
            <div key={l}>
              <p className="text-[11px] font-bold uppercase tracking-wider text-fg-tertiary-alt2">
                {l}
              </p>
              <p className="mt-1 font-mono text-base font-semibold tabular-nums text-fg">
                {money(r, v)}
              </p>
            </div>
          ))}
        </div>
        {pays.insurance > 0 && (
          <p className="mt-3 border-t border-line-subtle pt-3 text-xs font-semibold text-fg-tertiary">
            Insurance pays {money(r, pays.insurance)}
          </p>
        )}
      </div>

      {/* a) Client */}
      <ClaimCard id="client" title="Client">
        <Grid>
          <SelectField
            label="Client"
            span
            value={invoice.clientId}
            disabled={readOnly}
            placeholder="Choose client"
            options={clients.map((c) => ({
              value: c.id,
              label: `${c.name}${c.phone ? ` · ${c.phone}` : ""}`,
            }))}
            onCommit={handleClientChange}
          />
          <TextField
            label="Phone"
            value={invoice.clientPhone || "—"}
            disabled
            onCommit={() => {}}
          />
          <TextField
            label="Email"
            value={invoice.clientEmail || "—"}
            disabled
            onCommit={() => {}}
          />
        </Grid>
      </ClaimCard>

      {/* b) Appointment */}
      <ClaimCard id="appointment" title="Appointment">
        <div className="space-y-3">
          {invoice.appointmentId ? (
            <div
              className="flex items-center justify-between rounded-xl border border-primary-200 bg-primary-50/60 px-3.5 py-2.5 text-xs"
              data-testid="linked-appointment-badge"
            >
              <div>
                <p className="font-semibold text-fg">
                  {invoice.appointmentTitle || linkedAppt?.serviceLabel || "Linked Appointment"}
                </p>
                <p className="text-[11px] text-fg-tertiary">
                  {[
                    linkedAppt?.date,
                    invoice.doctorName || linkedAppt?.doctor,
                  ]
                    .filter(Boolean)
                    .join(" · ") || `ID: ${invoice.appointmentId}`}
                </p>
              </div>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      appointmentId: undefined,
                      appointmentTitle: undefined,
                      doctorName: undefined,
                    })
                  }
                  data-testid="remove-linked-appointment"
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-fg-tertiary hover:bg-surface-subtle cursor-pointer"
                >
                  <X className="h-3 w-3" /> Remove
                </button>
              )}
            </div>
          ) : (
            <SelectField
              label="+ Link appointment"
              value=""
              disabled={readOnly}
              placeholder={
                clientAppointments.length
                  ? "+ Link appointment (not yet billed first)"
                  : "No appointments for this client"
              }
              options={clientAppointments.map((a) => ({
                value: String(a.id),
                label: `${a.date || "No date"} · ${a.serviceLabel} · ${a.doctor}${
                  a.isBilled ? " (Billed)" : ""
                }`,
              }))}
              onCommit={handleLinkAppointment}
            />
          )}
        </div>
      </ClaimCard>

      {/* c) Billing */}
      <ClaimCard id="billing" title="Billing">
        <div
          className="mb-4 inline-flex rounded-xl bg-surface-muted p-0.5 text-xs font-semibold"
          role="tablist"
          aria-label="Billing type"
        >
          {(["cash", "insurance"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={(invoice.billingType || "cash") === t}
              disabled={readOnly}
              onClick={() => patch({ billingType: t })}
              data-testid={`billing-${t}`}
              className={
                "rounded-[10px] px-3 py-1.5 capitalize cursor-pointer " +
                ((invoice.billingType || "cash") === t
                  ? "bg-surface text-fg shadow-sm"
                  : "text-fg-muted hover:text-fg-soft")
              }
            >
              {t}
            </button>
          ))}
        </div>

        {invoice.billingType === "insurance" && (
          <div className="mb-4 space-y-4">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <SelectField
                  label="Policy"
                  value={invoice.insuranceId}
                  disabled={readOnly}
                  placeholder={
                    policies.length
                      ? "Choose a saved policy"
                      : "No saved policies — add one"
                  }
                  options={policies.map((p) => ({
                    value: p.id,
                    label: `${p.insurerName} · ${p.policyNo}`,
                  }))}
                  onCommit={(v) => patch({ insuranceId: v || undefined })}
                />
              </div>
              {!readOnly && (
                <button
                  type="button"
                  data-testid="add-policy-btn"
                  onClick={() => setAddingPolicy((v) => !v)}
                  className="mb-0.5 inline-flex h-9 items-center gap-1 rounded-xl border border-primary-200 bg-primary-50 px-3 text-xs font-semibold text-primary-fg-700 hover:bg-primary-100 cursor-pointer shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" /> Add policy
                </button>
              )}
            </div>

            {addingPolicy && !readOnly && (
              <div
                className="rounded-xl border border-primary-200 bg-primary-50/40 p-3.5 space-y-3"
                data-testid="add-policy-form"
              >
                <Grid>
                  <SelectField
                    label="Insurer"
                    value={newPolicyDraft.insurerId}
                    options={payers.map((p) => ({ value: p.id, label: p.name }))}
                    onCommit={(v) =>
                      setNewPolicyDraft((d) => ({ ...d, insurerId: v }))
                    }
                  />
                  <TextField
                    label="Policy number"
                    value={newPolicyDraft.policyNo}
                    placeholder="e.g. POL-98412"
                    onCommit={(v) =>
                      setNewPolicyDraft((d) => ({ ...d, policyNo: v }))
                    }
                  />
                  <TextField
                    label="TPA (optional)"
                    value={newPolicyDraft.tpaName}
                    placeholder="e.g. Medi Assist"
                    span
                    onCommit={(v) =>
                      setNewPolicyDraft((d) => ({ ...d, tpaName: v }))
                    }
                  />
                </Grid>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setAddingPolicy(false)}
                    className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-fg-tertiary cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    data-testid="save-policy-btn"
                    onClick={handleSaveNewPolicy}
                    className="rounded-lg bg-primary-600 px-3 py-1.5 text-xs font-semibold text-fg-on-emphasis hover:bg-primary-700 cursor-pointer"
                  >
                    Save policy
                  </button>
                </div>
              </div>
            )}

            {selectedPolicy && (
              <Grid cols={3}>
                <TextField
                  label="Insurer"
                  value={selectedPolicy.insurerName}
                  disabled
                  onCommit={() => {}}
                />
                <TextField
                  label="TPA (optional)"
                  value={selectedPolicy.tpaName || "—"}
                  disabled
                  onCommit={() => {}}
                />
                <TextField
                  label="Policy number"
                  value={selectedPolicy.policyNo}
                  disabled
                  mono
                  onCommit={() => {}}
                />
              </Grid>
            )}

            <SelectField
              label="Linked claim"
              value={invoice.claimIds?.[0] || ""}
              disabled={readOnly}
              placeholder={
                claims.length
                  ? "Select a claim to load services"
                  : "No claims for this client"
              }
              options={claims.map((c) => ({
                value: c.id,
                label: `${c.claimNumber} · ${c.payer?.name || "Payer"} · ${claimMoney(c, c.totalCharge)}`,
              }))}
              onCommit={(v) => {
                if (!v) {
                  patch({ claimIds: undefined });
                  return;
                }
                const clm = claims.find((c) => c.id === v);
                if (!clm) return;
                const rawLines =
                  clm.lines && clm.lines.length > 0
                    ? clm.lines
                    : Array.isArray((clm.extra as any)?.service_lines)
                    ? (clm.extra as any).service_lines
                    : [];
                const loadedItems = rawLines.map((l: any, idx: number) => {
                  const qty = Number(l.units ?? l.quantity ?? 1) || 1;
                  const unitPrice = Number(l.chargeAmount ?? l.charge ?? l.unitPrice ?? 0) || 0;
                  const total = round2(qty * unitPrice);
                  return {
                    id: l.id || `clm-item-${idx}-${Date.now()}`,
                    name: l.description || l.service || l.cptCode || l.cpt || "Claim Service",
                    description: l.cptCode || l.cpt || "",
                    quantity: qty,
                    unitPrice,
                    total,
                    cptCode: l.cptCode || l.cpt,
                  };
                });
                const nextSub = loadedItems.reduce((s: number, it: any) => s + (Number(it.total) || 0), 0);
                const nextTotal = loadedItems.length > 0 ? round2(nextSub) : invoice.total;
                const nextBalance = Math.max(0, round2(nextTotal - (invoice.amountPaid || 0)));
                patch({
                  claimIds: [clm.id],
                  insuranceId: clm.insuranceId || invoice.insuranceId,
                  insuranceExpected: (clm as any).approvedAmount ?? clm.totalCharge,
                  ...(loadedItems.length > 0
                    ? { items: loadedItems, subtotal: nextSub, total: nextTotal, balance: nextBalance }
                    : {}),
                });
                saveClaim({
                  ...clm,
                  invoiceId: invoice.id,
                  invoiceNumber: invoice.invoiceNumber,
                });
              }}
            />
          </div>
        )}

        {(() => {
          const rawMode = invoice.paymentMode || invoice.paymentMethod || "";
          const modeOpts = getPaymentModeOptions(r, rawMode);
          const matchedOpt =
            modeOpts.find((o) => o.toLowerCase() === rawMode.toLowerCase()) ||
            rawMode;
          return (
            <SelectField
              label={
                invoice.billingType === "insurance"
                  ? "Patient pays by"
                  : "Expected payment mode"
              }
              value={matchedOpt}
              disabled={readOnly}
              placeholder="Choose payment mode"
              options={modeOpts}
              onCommit={(v) =>
                patch({
                  paymentMode: v || undefined,
                  paymentMethod: v || undefined,
                })
              }
            />
          );
        })()}
      </ClaimCard>

      {/* d) Line items */}
      <ClaimCard
        id="items"
        title="Line items"
        right={
          !readOnly && (
            <div className="flex items-center gap-2">
              <select
                aria-label="Add service"
                value=""
                onChange={(e) => {
                  if (e.target.value) handleAddRow(e.target.value);
                }}
                className="h-7 rounded-lg border border-line bg-surface px-2 text-[11px] font-semibold text-fg-secondary outline-none cursor-pointer"
              >
                <option value="">+ Service...</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({money(r, s.price)})
                  </option>
                ))}
              </select>
              <button
                type="button"
                data-testid="add-line-item"
                onClick={() => handleAddRow()}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-[11px] font-semibold text-fg-secondary hover:bg-surface-subtle cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Add row
              </button>
            </div>
          )
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[10px] font-semibold uppercase text-fg-subtle">
                <th className="pb-1.5 pr-2 w-24">Code</th>
                <th className="pb-1.5 pr-2">Description</th>
                <th className="pb-1.5 pr-2 w-16 text-right">Qty</th>
                <th className="pb-1.5 pr-2 w-24 text-right">Rate</th>
                <th className="pb-1.5 pr-2 w-16 text-right">Tax %</th>
                <th className="pb-1.5 text-right w-24">Amount</th>
                {!readOnly && <th className="pb-1.5 w-8" />}
              </tr>
            </thead>
            <tbody>
              {(invoice.lineItems || []).map((li, idx) => {
                const rowAmt = round2(
                  (Number(li.quantity) || 0) * (Number(li.unitPrice) || 0) -
                    (Number(li.discountAmount) || 0)
                );
                return (
                  <tr key={li.id} className="border-t border-line-subtle">
                    <td className="py-1.5 pr-2">
                      <input
                        type="text"
                        aria-label={`Code ${idx + 1}`}
                        disabled={readOnly}
                        defaultValue={li.code || ""}
                        placeholder="Code"
                        onBlur={(e) =>
                          handleUpdateRow(idx, { code: e.target.value })
                        }
                        className="w-full rounded-md border border-line bg-surface px-2 py-1 font-mono text-[11px] text-fg-secondary outline-none focus:border-primary-500 disabled:border-transparent disabled:bg-transparent"
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        type="text"
                        aria-label={`Description ${idx + 1}`}
                        disabled={readOnly}
                        defaultValue={li.description}
                        onBlur={(e) =>
                          handleUpdateRow(idx, {
                            description: e.target.value || "Item",
                          })
                        }
                        className="w-full rounded-md border border-line bg-surface px-2 py-1 text-xs font-medium text-fg-soft outline-none focus:border-primary-500 disabled:border-transparent disabled:bg-transparent"
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        type="number"
                        min={1}
                        aria-label={`Qty ${idx + 1}`}
                        disabled={readOnly}
                        defaultValue={li.quantity}
                        onBlur={(e) =>
                          handleUpdateRow(idx, {
                            quantity: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full rounded-md border border-line bg-surface px-2 py-1 text-right tabular-nums text-xs outline-none focus:border-primary-500 disabled:border-transparent disabled:bg-transparent"
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        type="number"
                        min={0}
                        aria-label={`Rate ${idx + 1}`}
                        disabled={readOnly}
                        defaultValue={li.unitPrice}
                        onBlur={(e) =>
                          handleUpdateRow(idx, {
                            unitPrice: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full rounded-md border border-line bg-surface px-2 py-1 text-right font-mono tabular-nums text-xs outline-none focus:border-primary-500 disabled:border-transparent disabled:bg-transparent"
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        type="number"
                        min={0}
                        aria-label={`Tax ${idx + 1}`}
                        disabled={readOnly}
                        defaultValue={li.taxPercent ?? 0}
                        onBlur={(e) =>
                          handleUpdateRow(idx, {
                            taxPercent: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full rounded-md border border-line bg-surface px-2 py-1 text-right tabular-nums text-xs outline-none focus:border-primary-500 disabled:border-transparent disabled:bg-transparent"
                      />
                    </td>
                    <td className="py-1.5 text-right font-mono tabular-nums font-medium text-fg">
                      {money(r, rowAmt)}
                    </td>
                    {!readOnly && (
                      <td className="py-1.5 pl-1 text-right">
                        <button
                          type="button"
                          aria-label={`Remove item ${idx + 1}`}
                          onClick={() => handleRemoveRow(idx)}
                          className="rounded p-1 text-fg-subtle hover:bg-accent-rose-50 hover:text-accent-rose-fg-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
              {(invoice.lineItems || []).length === 0 && (
                <tr>
                  <td
                    colSpan={readOnly ? 6 : 7}
                    className="py-3 text-center text-xs text-fg-subtle"
                  >
                    No line items yet — click &ldquo;+ Add row&rdquo; or link an appointment.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-3 space-y-2 border-t border-line-subtle pt-3 text-xs text-fg-tertiary">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums" data-testid="line-items-subtotal">
              {money(r, invoice.subtotal)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span>Discount</span>
              <div className="inline-flex rounded-lg bg-surface-muted p-0.5 text-[10px] font-semibold">
                {(["amount", "percent"] as const).map((dt) => (
                  <button
                    key={dt}
                    type="button"
                    disabled={readOnly}
                    data-testid={`discount-type-${dt}`}
                    onClick={() =>
                      applyLineItemsAndTotals(
                        invoice.lineItems || [],
                        dt,
                        invoice.discountValue ?? invoice.discountAmount ?? invoice.discount ?? 0
                      )
                    }
                    className={
                      "rounded-md px-1.5 py-0.5 cursor-pointer " +
                      ((invoice.discountType || "amount") === dt
                        ? "bg-surface text-fg shadow-xs"
                        : "text-fg-muted")
                    }
                  >
                    {dt === "percent" ? "%" : currencySymbol}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="number"
              min={0}
              aria-label="Discount"
              data-testid="line-items-discount"
              disabled={readOnly}
              defaultValue={invoice.discountValue ?? invoice.discountAmount ?? invoice.discount ?? 0}
              key={`disc-${invoice.id}-${invoice.discountType || "amount"}-${invoice.discountValue ?? invoice.discountAmount ?? invoice.discount ?? 0}`}
              onBlur={(e) =>
                applyLineItemsAndTotals(
                  invoice.lineItems || [],
                  invoice.discountType || "amount",
                  Math.max(0, Number(e.target.value) || 0)
                )
              }
              className="h-7 w-28 rounded-lg border border-line bg-surface px-2 text-right font-mono tabular-nums text-xs text-fg-soft outline-none focus:border-primary-500 disabled:border-transparent disabled:bg-transparent"
            />
          </div>
          <div className="flex justify-between">
            <span>Tax</span>
            <span className="font-mono tabular-nums" data-testid="line-items-tax">
              {money(r, invoice.taxAmount ?? invoice.tax ?? 0)}
            </span>
          </div>
          <div className="flex justify-between border-t border-line-subtle pt-2 font-semibold text-fg">
            <span>Total</span>
            <span className="font-mono tabular-nums" data-testid="line-items-total">
              {money(r, invoice.total)}
            </span>
          </div>
        </div>
      </ClaimCard>

      {/* e) Who pays */}
      <ClaimCard id="who-pays" title="Who pays">
        <div className="grid grid-cols-2 gap-x-4 gap-y-3.5 sm:grid-cols-4">
          <TextField
            label="Client pays"
            money
            value={pays.patient}
            disabled={readOnly || invoice.billingType !== "insurance"}
            onCommit={(v) => handleWhoPaysEdit("patient", v)}
          />
          {invoice.billingType === "insurance" && (
            <Field label="Copay">
              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-lg bg-surface-muted p-0.5 text-[11px] font-semibold shrink-0">
                  {(["percent", "amount"] as const).map((ct) => (
                    <button
                      key={ct}
                      type="button"
                      disabled={readOnly}
                      data-testid={`copay-type-${ct}`}
                      onClick={() =>
                        handleCopayChange(ct, String(invoice.copayValue ?? ""))
                      }
                      className={
                        "rounded-md px-1.5 py-1 cursor-pointer " +
                        ((invoice.copayType || "percent") === ct
                          ? "bg-surface text-fg shadow-xs"
                          : "text-fg-muted")
                      }
                    >
                      {ct === "percent" ? "%" : currencySymbol}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={0}
                  aria-label="Copay"
                  data-testid="copay-input"
                  disabled={readOnly}
                  value={invoice.copayValue ?? ""}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === "") {
                      patch({ copayValue: undefined });
                    } else {
                      handleCopayChange(invoice.copayType || "percent", raw);
                    }
                  }}
                  placeholder="0"
                  className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-surface px-2.5 text-right text-xs font-medium tabular-nums text-fg-soft-alt outline-none focus:border-primary-500"
                />
              </div>
            </Field>
          )}
          <TextField
            label="Insurance pays"
            money
            value={pays.insurance}
            disabled={readOnly || invoice.billingType !== "insurance"}
            onCommit={(v) => handleWhoPaysEdit("insurance", v)}
          />
          <Field label="Total">
            <div className="flex h-9 items-center justify-end rounded-xl border border-line bg-surface-subtle px-3.5 font-mono text-xs font-semibold tabular-nums text-fg">
              {money(r, invoice.total)}
            </div>
          </Field>
        </div>

        {pays.mismatch && (
          <p
            className="mt-2.5 text-xs font-semibold text-accent-rose-fg-600"
            data-testid="who-pays-mismatch"
          >
            Client pays + Insurance pays must equal Total (
            {money(r, invoice.total)}).
          </p>
        )}

        {pays.needsConfirm && !readOnly && (
          <div
            className="mt-3 flex items-center justify-between rounded-xl border border-warning-200 bg-warning-50 px-3.5 py-2.5 text-xs font-semibold text-warning-fg-800"
            data-testid="approval-confirm"
          >
            <span>
              Claims approved {money(r, pays.suggested || 0)}. Update insurance
              share?
            </span>
            <button
              type="button"
              className="cursor-pointer rounded-lg bg-warning-600 px-3 py-1 text-fg-on-emphasis"
              onClick={() => {
                patch({
                  insuranceExpected: pays.suggested,
                  patientExpected: Math.max(
                    0,
                    round2(invoice.total - (pays.suggested || 0))
                  ),
                  insuranceExpectedEdited: false,
                });
                toast.success("Updated");
              }}
            >
              Update
            </button>
          </div>
        )}
      </ClaimCard>

      {/* f) Invoice details */}
      <ClaimCard id="details" title="Invoice details">
        <Grid cols={3}>
          <TextField
            label="Invoice number"
            mono
            value={invoice.invoiceNumber || invoice.id}
            disabled={readOnly}
            onCommit={(v) => patch({ invoiceNumber: v || invoice.id })}
          />
          <TextField
            label="Issue date"
            type="date"
            value={
              invoice.issueDate ||
              (invoice.createdAt ? invoice.createdAt.slice(0, 10) : "")
            }
            disabled={readOnly}
            onCommit={(v) => patch({ issueDate: v })}
          />
          <TextField
            label="Due date"
            type="date"
            value={invoice.dueDate || ""}
            disabled={readOnly}
            onCommit={(v) => patch({ dueDate: v })}
          />
        </Grid>
      </ClaimCard>

      {/* Payment link (saved invoices with balance due) */}
      {!isCreateMode && balance > 0 && invoice.status !== "void" && (
        <ClaimCard id="payment-link" title="Payment link">
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={link}
              aria-label="Payment link"
              data-testid="payment-link-url"
              className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-surface-subtle px-3 font-mono text-xs text-fg-secondary outline-none"
            />
            <button
              type="button"
              data-testid="copy-payment-link"
              onClick={() => {
                navigator.clipboard?.writeText(link);
                toast.success("Link copied");
              }}
              className="h-9 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-fg-soft hover:bg-surface-subtle cursor-pointer"
            >
              Copy
            </button>
          </div>
          <p className="mt-2 text-xs text-fg-muted">Pays {money(r, balance)}</p>
        </ClaimCard>
      )}

      {claims.length > 0 && (
        <p className="sr-only">
          {claims.map((c) => claimMoney(c, c.totalCharge)).join(", ")}
        </p>
      )}
    </div>
  );
}
