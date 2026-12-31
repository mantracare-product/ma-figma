import { getStoredClaims, saveClaim, type Claim, type ClaimServiceLine } from "./claimsStore";
import { getPoliciesForClient } from "./clientInsuranceStore";
import { getStoredServices, billToOf } from "./servicesStore";
import { getStoredClients } from "./clientsStore";
import { getStoredTeamMembers } from "./teamStore";
import { invoiceService } from "./invoiceService";
import { totalsOf, nextInvoiceId } from "./rcmBilling";
import { DEFAULT_ENTITY_PROCESSES, getStoredProcesses } from "./useProcessStore";
import type { ClientInvoice, InvoiceLineItem } from "../app/types/invoiceTypes";

const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/**
 * Creates a single Draft claim when a US appointment is booked for a patient with an active payer.
 * One draft per appointment and payer, never twice. No payer -> no claim.
 */
export function ensureDraftClaimForAppointment(appt: {
  id: string | number;
  clientId?: string | number;
  clientName?: string;
  clientPhone?: string;
  serviceId?: string | number;
  serviceName?: string;
  title?: string;
  employeeId?: string | number;
  date?: string;
  region?: "US" | "IN";
}): Claim | null {
  if (!appt?.id || !appt?.clientId) return null;
  if (appt.region === "IN") return null;

  const clientId = String(appt.clientId);
  const policies = getPoliciesForClient(clientId, false);
  if (policies.length === 0) return null;

  const primary = policies.find((p) => p.priority === "primary") || policies[0];
  const existing = getStoredClaims().find(
    (c) =>
      String(c.appointmentId || "") === String(appt.id) &&
      c.insuranceId === primary.id &&
      c.status !== "Cancelled"
  );
  if (existing) return existing;

  const client = getStoredClients().find((c: any) => String(c.id) === clientId) as any;
  const service = appt.serviceId
    ? getStoredServices().find((s) => String(s.id) === String(appt.serviceId))
    : undefined;
  const provider = appt.employeeId
    ? getStoredTeamMembers().find((m) => String(m.id) === String(appt.employeeId))
    : undefined;

  const now = new Date().toISOString();
  const serviceDate = (appt.date || now.slice(0, 10)).slice(0, 10);
  const billableService = service && billToOf(service) !== "patient" ? service : undefined;
  const lines: ClaimServiceLine[] = billableService
    ? [
        {
          id: uid("ln"),
          serviceDate,
          cptCode: (billableService.cptCode || "").trim().toUpperCase(),
          description: billableService.name,
          units: billableService.defaultUnits || 1,
          rate: billableService.price || 0,
          chargeAmount:
            Math.round((billableService.defaultUnits || 1) * (billableService.price || 0) * 100) / 100,
          diagnosisPointer: "A",
          diagnosisPointers: ["A"],
          modifiers: billableService.defaultModifiers || [],
          modifier: (billableService.defaultModifiers || []).join(",") || undefined,
        },
      ]
    : [];

  const totalCharge = lines.reduce((s, l) => s + (l.chargeAmount || 0), 0);
  const allClaims = getStoredClaims();
  const num = `CLM-${new Date().getFullYear()}-${String(allClaims.length + 1001).padStart(4, "0")}`;

  const draft: Claim = {
    id: uid("clm"),
    claimNumber: num,
    region: "US",
    clientId,
    patientId: clientId,
    patientName: appt.clientName || client?.name || "Patient",
    patientDob: client?.dob || client?.dateOfBirth || client?.date_of_birth || "",
    patientGender: client?.gender || "",
    patientPhone: appt.clientPhone || client?.phone || "",
    patientAddress: client?.address || "",
    appointmentId: String(appt.id),
    appointmentTitle: appt.title || appt.serviceName || service?.name || "Visit",
    insuranceId: primary.id,
    insuredId: primary.memberId || primary.policyNo || "",
    groupNumber: primary.groupNo || "",
    payer: {
      id: primary.insurerId,
      name: primary.insurerName,
      payerId: primary.payerId || "",
      type: (primary.planType as any) || "Commercial",
    },
    renderingProviderId: provider ? String(provider.id) : undefined,
    renderingProviderName: provider?.name || "",
    renderingProviderNpi: (provider as any)?.npi || "",
    billingProviderName: "",
    billingProviderNpi: "",
    billingProviderAddress: "",
    placeOfService: "11",
    serviceDate,
    diagnosisCodes: [],
    lines,
    totalCharge,
    amountPaid: 0,
    submissionMethod: "clearinghouse",
    status: "Draft",
    workflowId: DEFAULT_ENTITY_PROCESSES.insurance.id,
    currentStageId: "ins-1",
    statusLabel: "Draft",
    preauthNeeded: Boolean(service?.priorAuthRequired),
    createdAt: now,
    updatedAt: now,
    claimActivity: [
      { id: uid("act"), text: `Draft claim created from appointment`, at: now },
    ],
  };

  saveClaim(draft);
  return draft;
}

/**
 * Handles appointment cancellation for linked US claims:
 * - If nothing was sent, cancels the draft.
 * - If pre-auth was sent or approved, keeps the claim and flags `appointmentCancelled: true`.
 */
export function handleAppointmentCancelledForClaims(appointmentId: string | number) {
  const targetId = String(appointmentId);
  const claims = getStoredClaims().filter(
    (c) => String(c.appointmentId || "") === targetId && c.region !== "IN" && c.status !== "Cancelled"
  );
  const now = new Date().toISOString();
  for (const c of claims) {
    const preauthSentOrApproved =
      Boolean((c.preauthHistory && c.preauthHistory.length > 0) || c.priorAuthNumber) ||
      c.currentStageId === "ins-prior-auth" ||
      c.currentStageId === "ins-preauth-approved";
    if (!preauthSentOrApproved && !c.submittedAt && c.currentStageId === "ins-1") {
      saveClaim({
        ...c,
        status: "Cancelled",
        currentStageId: "ins-cancelled",
        statusLabel: "Cancelled",
        appointmentCancelled: true,
        updatedAt: now,
        claimActivity: [
          { id: uid("act"), text: "Claim cancelled because appointment was cancelled", at: now },
          ...(c.claimActivity || []),
        ],
      });
    } else {
      saveClaim({
        ...c,
        appointmentCancelled: true,
        updatedAt: now,
        claimActivity: [
          { id: uid("act"), text: "Appointment cancelled", at: now },
          ...(c.claimActivity || []),
        ],
      });
    }
  }
}

/**
 * Creates or appends to the appointment's invoice behind the scenes on the first successful US Submit claim.
 * Never creates duplicate invoice lines for the same claim.
 */
export function ensureInvoiceOnClaimSubmit(claim: Claim): string | undefined {
  if (claim.region === "IN") return claim.invoiceId;
  const invoices = invoiceService.getInvoices();
  const existingById = claim.invoiceId
    ? invoices.find((i) => i.id === claim.invoiceId && i.status !== "void")
    : undefined;
  if (existingById) return existingById.id;

  const existingForAppt = claim.appointmentId
    ? invoices.find(
        (i) =>
          i.appointmentId &&
          String(i.appointmentId) === String(claim.appointmentId) &&
          i.status !== "void"
      )
    : undefined;

  const now = new Date().toISOString();
  const newLines: InvoiceLineItem[] = (claim.lines || []).map((l) => ({
    id: uid("li"),
    source: "manual",
    code: l.cptCode || "",
    description: l.description || "Claim service",
    quantity: Math.max(1, Number(l.units) || 1),
    unitPrice: l.units ? Math.round(((Number(l.chargeAmount) || 0) / Math.max(1, Number(l.units) || 1)) * 100) / 100 : Number(l.chargeAmount) || 0,
    taxPercent: 0,
    claimId: claim.id,
  }));

  const invProc =
    getStoredProcesses().find((p) => p.entityType === "invoice") ?? DEFAULT_ENTITY_PROCESSES.invoice;
  const draftStage = invProc.stages.find((s) => s.systemCategory === "draft") ?? invProc.stages[0];

  if (existingForAppt) {
    const alreadyHasClaim = existingForAppt.lineItems.some((l) => l.claimId === claim.id);
    const mergedLines = alreadyHasClaim
      ? existingForAppt.lineItems
      : [...existingForAppt.lineItems, ...newLines];
    const t = totalsOf(mergedLines, existingForAppt.discountAmount || 0);
    const updatedInv: ClientInvoice = {
      ...existingForAppt,
      lineItems: mergedLines,
      subtotal: t.subtotal,
      taxAmount: t.taxAmount,
      total: t.total,
      patientExpected: t.total,
      claimIds: Array.from(new Set([...(existingForAppt.claimIds || []), claim.id])),
    };
    invoiceService.saveInvoices(invoices.map((i) => (i.id === existingForAppt.id ? updatedInv : i)));
    return updatedInv.id;
  }

  const t = totalsOf(newLines, 0);
  const created: ClientInvoice = {
    id: nextInvoiceId(invoices),
    clientId: String(claim.clientId || claim.patientId),
    clientName: claim.patientName,
    clientPhone: claim.patientPhone,
    appointmentId: claim.appointmentId,
    appointmentTitle: claim.appointmentTitle,
    processId: invProc.id,
    currentStageId: draftStage?.id,
    statusLabel: draftStage?.name,
    status: "draft",
    currency: "$",
    lineItems: newLines,
    subtotal: t.subtotal,
    taxAmount: t.taxAmount,
    discountAmount: 0,
    total: t.total,
    patientExpected: t.total,
    amountPaid: 0,
    createdAt: now,
    createdBy: "system",
    dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    billingType: "insurance",
    claimIds: [claim.id],
  };
  invoiceService.saveInvoices([created, ...invoices]);
  return created.id;
}
