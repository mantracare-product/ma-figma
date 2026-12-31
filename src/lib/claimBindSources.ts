import type { Claim } from "./claimsStore";
import { getStoredClients } from "./clientsStore";
import { getPolicy, getPoliciesForClient } from "./clientInsuranceStore";
import { getEncounter, getEncountersForAppointment, diagnosisLetter } from "./encountersStore";
import { getStoredTeamMembers } from "./teamStore";
import { getClinicSettings } from "./clinicSettings";
import { getClaimPayments } from "./claimPayments";
import { getOrgPayers } from "./orgPayersStore";
import { appointmentService } from "./appointmentService";

/**
 * Where the claim form reads facts that belong to another record ("bindFrom" paths such as "contact.dob").
 * Pure reads: nothing here writes to a source record. Every path returns undefined when the source has no value.
 */
const read = <T,>(key: string, fallback: T): T => {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
};
const str = (v: any) => (v === undefined || v === null || v === "" ? undefined : String(v));
const first = (...v: any[]) => v.map(str).find((x) => x !== undefined);

export const sourceOf = (path: string) => path.split(".")[0];
export const SOURCE_LABEL: Record<string, string> = {
  contact: "From contact", policy: "From policy", secondaryPolicy: "From policy", orgPayer: "From payer", appointment: "From appointment",
  encounters: "From encounter", teamMember: "From doctor", organization: "From organization", clinic: "From clinic details",
  invoice: "From invoice", payments: "From payments", calc: "Calculated",
};

export function claimContact(claim: Claim): Record<string, any> | undefined {
  const id = claim.clientId || claim.patientId;
  const all = getStoredClients() as any[];
  return all.find((c) => String(c.id) === String(id)) || all.find((c) => !!claim.patientName && c.name === claim.patientName);
}
const addressOf = (c: any) => {
  const parts = [c.address_street, c.address_city, c.address_state, c.address_postal].map(str).filter(Boolean);
  return parts.length ? parts.join(", ") : first(c.address, c.fullAddress);
};

export const claimPolicy = (claim: Claim) => getPolicy(claim.insuranceId);
export const claimSecondary = (claim: Claim) => getPolicy(claim.secondaryInsuranceId);

export function claimEncounters(claim: Claim) {
  const ids = claim.encounterIds || [];
  if (ids.length) return ids.map((i) => getEncounter(i)).filter(Boolean) as NonNullable<ReturnType<typeof getEncounter>>[];
  return [];
}

const claimAppointment = (claim: Claim) =>
  claim.appointmentId ? appointmentService.getAppointments().find((a: any) => String(a.id) === String(claim.appointmentId)) : undefined;

export function claimDoctor(claim: Claim): Record<string, any> | undefined {
  const enc = claimEncounters(claim)[0];
  const apt: any = claimAppointment(claim);
  const id = enc?.providerId ?? apt?.providerId;
  const name = first(enc?.providerName, apt?.providerName, apt?.doctorName, claim.renderingProviderName);
  const team = getStoredTeamMembers() as any[];
  return (id !== undefined && team.find((m) => String(m.id) === String(id))) || (name ? team.find((m) => m.name === name) : undefined);
}

export function claimOrganization(): Record<string, any> {
  const list = read<any[]>("mantra_organizations_v1", []);
  const id = (() => { try { return localStorage.getItem("mantra_active_org_id_v1"); } catch { return null; } })();
  return list.find((o) => o.id === id) || list[0] || {};
}

export function claimInvoice(claim: Claim): any | undefined {
  if (!claim.invoiceId) return undefined;
  return read<any[]>("mantra_invoices_v1", []).find((i) => i.id === claim.invoiceId);
}

const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + (Number(b) || 0), 0) * 100) / 100;

/** Total of the estimate: room per day x expected days, plus the other seven amounts. */
export function estimateTotalOf(pd: Record<string, any> | undefined): number {
  const p = pd || {};
  return sum([(Number(p.est_room) || 0) * (Number(p.expected_days) || 0), p.est_investigation, p.est_icu, p.est_ot, p.est_fees, p.est_medicines, p.est_other, p.est_package]);
}

/** Money a claim lists as claimed: the Charges table, else the estimate before the final bill. */
export function totalClaimedOf(claim: Claim): number {
  const lines = claim.lines || [];
  if (lines.length) return sum(lines.map((l) => Number(l.chargeAmount) || 0));
  if (claim.region === "IN") return estimateTotalOf(claim.preauthDetails as any);
  return Number(claim.totalCharge) || 0;
}

export function resolveClaimBind(path: string, claim: Claim): any {
  const [src, key] = path.split(".");
  switch (src) {
    case "contact": {
      const c = claimContact(claim);
      if (!c) return undefined;
      switch (key) {
        case "name": return str(c.name);
        case "dob": return first(c.dob, c.dateOfBirth, c.date_of_birth, c.birthDate);
        case "gender": return first(c.gender, c.sex)?.toLowerCase();
        case "phone": return first(c.phone);
        case "occupation": return first(c.occupation);
        case "fullAddress": return addressOf(c);
      }
      return undefined;
    }
    case "policy":
    case "secondaryPolicy": {
      const p: any = src === "policy" ? claimPolicy(claim) : claimSecondary(claim);
      if (!p) return undefined;
      const self = (p.relation || "").toLowerCase() === "self" || (p.relationship || "").toLowerCase() === "self";
      const patient = claimContact(claim);
      switch (key) {
        case "payerName": return first(p.insurerName);
        case "payerId": return first(p.payerId);
        case "planType": return first(p.planType);
        case "tpaName": return first(p.tpaName);
        case "policyNo": return first(p.policyNo);
        case "memberId": return first(p.memberId);
        case "groupNo": return first(p.groupNo);
        case "corporateName": return first(p.corporateName);
        case "employeeId": return first(p.employeeId);
        case "validTill": return first(p.validTill);
        case "eligibility": {
          const e = p.eligibility; if (!e) return "Not checked";
          const label = e.status === "verified" ? "Active" : e.status === "inactive" ? "Inactive" : "Not checked";
          const parts = [label];
          if (e.copay !== undefined) parts.push(`Copay $${e.copay}`);
          if (e.coinsurancePercent !== undefined) parts.push(`Coinsurance ${e.coinsurancePercent}%`);
          if (e.deductibleLeft !== undefined) parts.push(`Deductible left $${e.deductibleLeft}`);
          if (e.checkedAt) parts.push(String(e.checkedAt).slice(0, 10));
          return parts.join(" · ");
        }
        case "relationship": return first(p.relation, p.relationship)?.toLowerCase();
        case "holderName": return first(p.holderName, self ? patient?.name : undefined);
        case "subscriberDob": return first(p.subscriberDob, self ? first(patient?.dob, patient?.dateOfBirth) : undefined);
        case "subscriberSex": return first(p.subscriberSex, self ? patient?.gender : undefined)?.toLowerCase();
        case "subscriberAddress": return first(p.subscriberAddress, self && patient ? addressOf(patient) : undefined);
      }
      return undefined;
    }
    case "orgPayer": {
      const p = claimPolicy(claim);
      const name = (p?.insurerName || claim.payer?.name || "").toLowerCase();
      const rec: any = getOrgPayers().find((o) => o.id === p?.insurerId || o.name.toLowerCase() === name);
      return key === "hospitalCode" ? first(rec?.hospitalCode) : undefined;
    }
    case "appointment": {
      const a: any = claimAppointment(claim);
      if (!a) return undefined;
      if (key === "priorAuthNumber") return first(a.priorAuthNumber);
      if (key === "date") return first(a.date, a.startDate);
      if (key === "providerName") return first(a.providerName, a.doctorName);
      return undefined;
    }
    case "encounters": {
      const encs = claimEncounters(claim);
      if (!encs.length) return undefined;
      const sorted = [...encs].sort((x, y) => String(x.startedAt).localeCompare(String(y.startedAt)));
      switch (key) {
        case "firstDate": return String(sorted[0].startedAt).slice(0, 10);
        case "lastDate": return String(sorted[sorted.length - 1].startedAt).slice(0, 10);
        case "placeOfService": return first(...sorted.map((e) => e.placeOfService));
        case "providerName": {
          const withLine = sorted.find((e) => e.lines.length);
          return first(withLine?.providerName, sorted[0].providerName);
        }
        case "ipNumber": return first(...sorted.map((e: any) => e.ipNumber));
        case "complaint": return first(...sorted.map((e: any) => e.complaint));
        case "criticalFindings": return first(...sorted.map((e: any) => e.criticalFindings));
        case "diagnoses": {
          const used = new Set<string>();
          const seen: any[] = [];
          for (const e of sorted) for (const d of e.diagnoses) if (!used.has(d.icd10)) { used.add(d.icd10); seen.push(d); }
          return seen.slice(0, 12).map((d, i) => ({ id: `dx-${i}`, letter: diagnosisLetter(i), code: d.icd10, description: d.description, dx_type: i === 0 ? "primary" : "additional" }));
        }
        case "procedures": return sorted.flatMap((e: any) => e.procedures || []).map((p: any, i: number) => ({ id: `pr-${i}`, ...p }));
        case "lines": return undefined; // the claim's own Charges rows are built when it is created
      }
      return undefined;
    }
    case "teamMember": {
      const d: any = claimDoctor(claim);
      if (!d) return undefined;
      const map: Record<string, any> = { npi: d.npi, licenseNo: d.license_no ?? d.licenseNo, phone: d.phone, qualification: d.qualification, registrationNo: d.registration_no ?? d.registrationNo };
      return str(map[key]);
    }
    case "organization": {
      const o = claimOrganization();
      const map: Record<string, any> = {
        name: o.name, npi: o.npi, taxId: o.tax_id ?? o.taxId, taxIdType: o.tax_id_type ?? o.taxIdType,
        phone: o.billing_phone ?? o.phone, billingAddress: first(o.billingAddress, typeof o.billing_address === "string" ? o.billing_address : undefined, o.address),
        locationName: o.location_name, locationNpi: o.location_npi,
      };
      return str(map[key]);
    }
    case "clinic": {
      const c = getClinicSettings();
      const map: Record<string, any> = { name: c.hospitalName, rohiniId: c.rohiniId, address: c.address, email: c.email };
      return str(map[key]);
    }
    case "invoice": {
      const inv = claimInvoice(claim);
      if (!inv) return undefined;
      switch (key) {
        case "number": return first(inv.invoiceNumber, inv.id);
        case "total": return Number(inv.total) || 0;
        case "selfPayShare": return Math.max(0, sum([inv.total]) - sum([claim.finalApprovedAmount ?? claim.initialApprovedAmount ?? 0]));
        case "lines": return (inv.lineItems || []).map((l: any) => ({ id: l.id, date: String(inv.createdAt || "").slice(0, 10), service: l.description, code: l.code, units: l.quantity, rate: l.unitPrice, amount: sum([(l.quantity || 0) * (l.unitPrice || 0)]) }));
      }
      return undefined;
    }
    case "payments": {
      const ps = getClaimPayments(claim.id).filter((p) => p.paymentType === "insurance" || p.payerType === "insurer" || !!p.claimId);
      if (!ps.length) return undefined;
      const latest = [...ps].sort((a, b) => String(a.paymentDate).localeCompare(String(b.paymentDate))).pop()!;
      const lines = ps.flatMap((p) => p.lines || []);
      switch (key) {
        case "approved": return lines.length ? sum(lines.map((l) => l.allowed)) : undefined;
        case "insurerPaid": return sum(ps.map((p) => p.amount));
        case "patientShare": return lines.length ? sum(lines.map((l) => l.patientShare)) : undefined;
        case "amount": return sum(ps.map((p) => p.amount));
        case "tds": return sum(ps.map((p) => p.tdsAmount || 0));
        case "deduction": return sum(ps.map((p) => p.deductionAmount || 0));
        case "utr": return str(latest.utr);
        case "date": return str(latest.paymentDate)?.slice(0, 10);
      }
      return undefined;
    }
    case "calc": {
      switch (key) {
        case "totalClaimed": return totalClaimedOf(claim);
        case "estimateTotal": return estimateTotalOf(claim.preauthDetails as any);
        case "notApproved": {
          const bill = Number(claim.finalBillAmount ?? claimInvoice(claim)?.total) || 0;
          const approved = claim.finalApprovedAmount;
          return approved === undefined ? undefined : Math.max(0, sum([bill]) - sum([approved]));
        }
      }
      return undefined;
    }
  }
  return undefined;
}

export const policyChoices = (claim: Claim) =>
  getPoliciesForClient(String(claim.clientId || claim.patientId || ""), false).filter((p) => (p.status ?? "active") === "active");
export const encountersOfAppointment = (appointmentId?: string) => (appointmentId ? getEncountersForAppointment(appointmentId) : []);
