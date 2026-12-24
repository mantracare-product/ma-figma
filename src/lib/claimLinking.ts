import type { Claim, ClaimServiceLine } from "./claimsStore";
import type { ClientInvoice } from "../app/types/invoiceTypes";
import type { Appointment } from "./appointmentService";

/**
 * Picking an invoice or appointment on a claim fills what it can. Only blanks are filled, so anything the
 * person already typed stays, and everything stays editable afterwards.
 */

const blank = (v: unknown) => v === undefined || v === null || v === "" || v === 0;

const invoiceLines = (inv: ClientInvoice, date: string): ClaimServiceLine[] =>
  (inv.lineItems || []).map((l, i) => ({
    id: `ln-${inv.id}-${i}`,
    serviceDate: date,
    cptCode: "",
    description: l.description,
    diagnosisPointer: "A",
    units: l.quantity || 1,
    chargeAmount: l.unitPrice || 0,
  }));

export function applyInvoice(c: Claim, inv: ClientInvoice): Claim {
  const lines = blank(c.lines?.length) ? invoiceLines(inv, c.serviceDate) : c.lines;
  return {
    ...c,
    invoiceId: inv.id,
    invoiceNumber: inv.invoiceNumber || inv.id,
    patientId: blank(c.patientId) ? inv.clientId : c.patientId,
    patientName: blank(c.patientName) ? inv.clientName : c.patientName,
    patientPhone: blank(c.patientPhone) ? inv.clientPhone || "" : c.patientPhone,
    patientEmail: blank(c.patientEmail) ? inv.clientEmail : c.patientEmail,
    appointmentId: blank(c.appointmentId) ? inv.appointmentId : c.appointmentId,
    appointmentTitle: blank(c.appointmentTitle) ? inv.appointmentTitle : c.appointmentTitle,
    lines,
    totalCharge: blank(c.totalCharge) ? inv.total : c.totalCharge,
  };
}

export function applyAppointment(c: Claim, a: Pick<Appointment, "id" | "clientName" | "clientPhone" | "clientEmail" | "clientId" | "date" | "title" | "serviceName">): Claim {
  return {
    ...c,
    appointmentId: String(a.id),
    appointmentTitle: a.title || a.serviceName || c.appointmentTitle,
    patientId: blank(c.patientId) ? a.clientId || "" : c.patientId,
    patientName: blank(c.patientName) ? a.clientName : c.patientName,
    patientPhone: blank(c.patientPhone) ? a.clientPhone : c.patientPhone,
    patientEmail: blank(c.patientEmail) ? a.clientEmail : c.patientEmail,
    serviceDate: blank(c.serviceDate) ? a.date : c.serviceDate,
  };
}

/** `Priya Sharma · Cataract`: patient and the main procedure (package, first charge line, or the visit). */
export function claimTitle(c: Pick<Claim, "patientName" | "packageName" | "lines" | "appointmentTitle">): string {
  const what = c.packageName || c.lines?.find((l) => l.description)?.description || c.appointmentTitle;
  const who = c.patientName && !/^(patient|unnamed client)$/i.test(c.patientName.trim()) ? c.patientName : "Select patient";
  return [who, what].filter(Boolean).join(" · ");
}

/** `Star Health · Cashless` */
export function claimSubtitle(c: Pick<Claim, "claimNumber" | "payer" | "claimType">): string {
  return [`#${c.claimNumber.replace(/^#/, "")}`, c.payer?.name, c.claimType].filter(Boolean).join(" · ");
}
