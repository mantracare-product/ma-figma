import type { Claim } from "./claimsStore";
import { getClinicSettings } from "./clinicSettings";
import { getPolicy, getPoliciesForClient } from "./clientInsuranceStore";
import { claimMoney } from "./claimsStore";

/** Placeholder values for claim documents, keyed by lowercase letters-and-digits only. */
export function claimPlaceholderValues(claim: Claim): Record<string, string> {
  const clinic = getClinicSettings();
  const policy = getPolicy(claim.insuranceId) || getPoliciesForClient(claim.clientId || claim.patientId)[0];
  const m = (n?: number) => (n ? claimMoney(claim, n) : "");
  const dx = (claim.diagnosisCodes || []).map((d) => `${d.code} ${d.description}`.trim()).join("; ");
  const procs = (claim.lines || []).map((l) => l.description).filter(Boolean).join("; ");
  const v: Record<string, string> = {
    claimnumber: claim.claimNumber,
    patientname: claim.patientName,
    patientdob: claim.patientDob || "",
    patientgender: claim.patientGender || "",
    patientphone: claim.patientPhone || "",
    patientemail: claim.patientEmail || "",
    patientaddress: claim.patientAddress || "",
    insurername: claim.payer?.name || "",
    tpaname: claim.tpaName || policy?.tpaName || "",
    policynumber: claim.insuredId || policy?.policyNo || "",
    memberid: policy?.memberId || claim.insuredId || "",
    policyholder: policy?.holderName || claim.patientName,
    diagnosis: dx,
    procedure: claim.packageName || procs,
    treatingdoctor: claim.renderingProviderName || "",
    servicedate: claim.serviceDate || "",
    admissiondate: claim.admissionDate || "",
    dischargedate: claim.dischargeDate || "",
    estimatedcost: m(claim.totalCharge),
    claimedamount: m(claim.totalCharge),
    approvedamount: m(claim.finalApprovedAmount || claim.initialApprovedAmount),
    finalbillamount: m(claim.finalBillAmount),
    insurerclaimnumber: claim.insurerClaimNo || "",
    preauthreference: claim.preauthRef || "",
    hospitalname: clinic.hospitalName,
    hospitaladdress: clinic.address,
    hospitalemail: clinic.email,
    rohiniid: clinic.rohiniId,
    stamp: clinic.stampImage ? "[Hospital stamp]" : "",
    currentdate: new Date().toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" }),
  };
  return v;
}

export const claimPlaceholder = (claim: Claim, rawKey: string): string | undefined => {
  const k = rawKey.toLowerCase().replace(/[^a-z0-9]/g, "");
  return claimPlaceholderValues(claim)[k] || undefined;
};
