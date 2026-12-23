import type { Claim } from "./claimsStore";

/**
 * Which claim field each registry field of the claim drawer reads and writes.
 * The drawer shows only registry fields; this table is the one place that says where a field's value lives.
 * A key that is not here is a custom field, kept in the claim's free-form field values.
 */
interface Binding { get: (c: Claim) => any; set: (v: any) => Partial<Claim> }

const FORM_LABEL: Record<string, string> = { Professional: "Professional (837P)", Institutional: "Institutional (837I)", Dental: "Dental (837D)" };

export const CLAIM_FIELD_BINDINGS: Record<string, Binding> = {
  client_name: { get: (c) => c.patientName, set: (v) => ({ patientName: v }) },
  patient_dob: { get: (c) => c.patientDob, set: (v) => ({ patientDob: v }) },
  client_phone: { get: (c) => c.patientPhone, set: (v) => ({ patientPhone: v }) },
  client_email: { get: (c) => c.patientEmail, set: (v) => ({ patientEmail: v }) },
  patient_address: { get: (c) => c.patientAddress, set: (v) => ({ patientAddress: v }) },
  claim_number: { get: (c) => c.claimNumber, set: (v) => ({ claimNumber: v }) },
  service_date: { get: (c) => c.serviceDate, set: (v) => ({ serviceDate: v }) },
  billed_amount: { get: (c) => (c.totalCharge ? c.totalCharge : ""), set: (v) => ({ totalCharge: parseFloat(v) || 0 }) },
  claim_type: {
    get: (c) => FORM_LABEL[c.formType || "Professional"],
    set: (v) => ({ formType: (String(v).split(" ")[0] as Claim["formType"]) || "Professional" }),
  },
  place_of_service: { get: (c) => c.placeOfService, set: (v) => ({ placeOfService: v }) },
  facility: { get: (c) => c.facility, set: (v) => ({ facility: v }) },
  rendering_provider: { get: (c) => c.renderingProviderName, set: (v) => ({ renderingProviderName: v }) },
  supervising_provider: { get: (c) => c.supervisingProviderName, set: (v) => ({ supervisingProviderName: v }) },
  referring_provider: { get: (c) => c.referringProviderName, set: (v) => ({ referringProviderName: v }) },
  rendering_npi: { get: (c) => c.renderingProviderNpi, set: (v) => ({ renderingProviderNpi: v }) },
  admission_date: { get: (c) => c.admissionDate, set: (v) => ({ admissionDate: v || undefined }) },
  discharge_date: { get: (c) => c.dischargeDate, set: (v) => ({ dischargeDate: v || undefined }) },
};

/** Registry field values read from the claim. */
export function boundFieldValues(c: Claim): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, b] of Object.entries(CLAIM_FIELD_BINDINGS)) out[k] = b.get(c) ?? "";
  return out;
}

/** The claim change a field edit makes, or null when the field is not bound to the claim. */
export function claimPatchFromField(key: string, value: any): Partial<Claim> | null {
  return CLAIM_FIELD_BINDINGS[key] ? CLAIM_FIELD_BINDINGS[key].set(value) : null;
}

/** Fields that only make sense for one region (India hides the US billing fields, the US hides admission). */
export const REGION_HIDDEN_FIELDS: Record<"IN" | "US", Set<string>> = {
  IN: new Set(["claim_type", "place_of_service", "supervising_provider", "referring_provider", "rendering_npi"]),
  US: new Set(["admission_date", "discharge_date"]),
};
