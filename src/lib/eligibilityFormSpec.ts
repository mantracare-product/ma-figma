import type { VisibleWhen } from "./fieldVisibility";

/**
 * Registry specification for the "eligibility" module (Verify eligibility drawer).
 * All 6 sections and fields from Section 8 & Section 10 of the Eligibility spec.
 */

export interface ElgFieldSpec {
  key: string;
  label: string;
  inputType: string;
  required?: boolean;
  readOnly?: boolean;
  rule?: VisibleWhen;
  bindFrom?: string | string[];
  helpText?: string;
  options?: Array<{ id: number; label: string; value: string }>;
  defaultValue?: any;
  colSpan?: number;
}

export interface ElgSectionSpec {
  id: string;
  title: string;
  cols: number;
  rule?: VisibleWhen;
  fields: ElgFieldSpec[];
}

const US: VisibleWhen = [{ key: "@region", op: "neq", value: "IN" }];
const IN: VisibleWhen = [{ key: "@region", op: "eq", value: "IN" }];
const MANTRA: VisibleWhen = [{ key: "check_method", op: "eq", value: "mantra" }];
const MANUAL: VisibleWhen = [{ key: "check_method", op: "in", value: ["portal", "phone"] }];
const VISION: VisibleWhen = [{ key: "elg_covers", op: "eq", value: "vision" }];
const HAS_WHO: VisibleWhen = [{ key: "elg_client", op: "truthy" }, { key: "elg_payer", op: "truthy" }];
const FROM_CLAIM: VisibleWhen = [{ key: "elg_claim", op: "truthy" }];
const RESULT_SHOWN: VisibleWhen = [
  ...HAS_WHO,
  { key: "@showResult", op: "truthy" },
];
const RESULT_ACTIVE: VisibleWhen = [...RESULT_SHOWN, { key: "result_status", op: "eq", value: "active" }];
const RESULT_DECIDED: VisibleWhen = [...RESULT_SHOWN, { key: "result_status", op: "in", value: ["active", "inactive"] }];
const RESULT_FAILED: VisibleWhen = [...RESULT_SHOWN, { key: "result_status", op: "in", value: ["not_found", "could_not_check"] }];
const METHOD_PHONE: VisibleWhen = [...RESULT_SHOWN, { key: "check_method", op: "eq", value: "phone" }];

const opts = (items: Array<[string, string]>) =>
  items.map(([label, value], i) => ({ id: i + 1, label, value }));

export const US_SERVICE_TYPE_OPTIONS = opts([
  ["Office visit (98)", "98"],
  ["General plan benefits (30)", "30"],
  ["Vision (AL)", "AL"],
  ["Dental care (35)", "35"],
  ["Surgery (2)", "2"],
  ["Diagnostic X-ray (4)", "4"],
  ["Diagnostic lab (5)", "5"],
  ["Hospital (47)", "47"],
  ["Emergency services (86)", "86"],
  ["Mental health (MH)", "MH"],
]);

export const IN_TREATMENT_TYPE_OPTIONS = opts([
  ["Planned admission", "Planned admission"],
  ["Day care procedure", "Day care procedure"],
  ["Emergency admission", "Emergency admission"],
  ["Maternity", "Maternity"],
  ["OPD", "OPD"],
]);

export const SEX_OPTIONS = opts([
  ["Male", "Male"],
  ["Female", "Female"],
  ["Other", "Other"],
]);

export const RELATIONSHIP_OPTIONS = opts([
  ["Self", "Self"],
  ["Spouse", "Spouse"],
  ["Child", "Child"],
  ["Parent", "Parent"],
  ["Other", "Other"],
]);

export const COVERS_OPTIONS = opts([
  ["Medical", "medical"],
  ["Vision", "vision"],
  ["Dental", "dental"],
]);

export const PLAN_TYPE_OPTIONS = opts([
  ["PPO", "PPO"],
  ["HMO", "HMO"],
  ["EPO", "EPO"],
  ["POS", "POS"],
  ["HDHP", "HDHP"],
  ["Medicare", "Medicare"],
  ["Medicaid", "Medicaid"],
  ["Other", "Other"],
]);

export const CHECK_METHOD_OPTIONS = opts([
  ["Through Mantra", "mantra"],
  ["Insurer or TPA portal", "portal"],
  ["Phone", "phone"],
]);

export const RESULT_STATUS_OPTIONS = opts([
  ["Active", "active"],
  ["Inactive", "inactive"],
  ["Not found", "not_found"],
  ["Could not check", "could_not_check"],
]);

export const PRIOR_AUTH_OPTIONS = opts([
  ["Required", "Required"],
  ["Not required", "Not required"],
  ["Not stated", "Not stated"],
]);

export const NETWORK_STATUS_OPTIONS = opts([
  ["In network", "In network"],
  ["Out of network", "Out of network"],
  ["Not stated", "Not stated"],
]);

export const CASHLESS_OPTIONS = opts([
  ["Yes", "Yes"],
  ["No", "No"],
  ["Not stated", "Not stated"],
]);

export const WAITING_PERIOD_OPTIONS = opts([
  ["Completed", "Completed"],
  ["Still running", "Still running"],
  ["Not stated", "Not stated"],
]);

export const ELIGIBILITY_SECTIONS: ElgSectionSpec[] = [
  {
    id: "sec-elg-who",
    title: "Client and payer",
    cols: 2,
    fields: [
      { key: "elg_client", label: "Client", inputType: "select", required: true },
      { key: "elg_payer", label: "Payer", inputType: "select", required: true },
      { key: "elg_claim", label: "Claim", inputType: "text", readOnly: true, rule: FROM_CLAIM, bindFrom: "claim.claimNumber" },
    ],
  },
  {
    id: "sec-elg-patient",
    title: "Patient details",
    cols: 3,
    rule: HAS_WHO,
    fields: [
      { key: "elg_patient_name", label: "Name", inputType: "text", required: true, bindFrom: "contact.name", helpText: "As written on the insurance card" },
      { key: "elg_patient_dob", label: "Date of birth", inputType: "date", required: true, bindFrom: "contact.date_of_birth" },
      { key: "elg_patient_sex", label: "Sex", inputType: "select", bindFrom: "contact.gender", options: SEX_OPTIONS },
      { key: "elg_patient_phone", label: "Phone", inputType: "tel", rule: IN, bindFrom: "contact.phone" },
    ],
  },
  {
    id: "sec-elg-policy",
    title: "Policy details",
    cols: 3,
    rule: HAS_WHO,
    fields: [
      { key: "elg_payer_name", label: "Insurer", inputType: "text", required: true, bindFrom: "policy.insurerName" },
      { key: "elg_payer_id", label: "Payer ID", inputType: "text", required: true, readOnly: true, rule: [...US, ...MANTRA], bindFrom: "policy.payerId" },
      { key: "elg_covers", label: "Covers", inputType: "select", required: true, rule: US, bindFrom: "policy.covers", options: COVERS_OPTIONS },
      { key: "elg_plan_type", label: "Plan type", inputType: "select", rule: US, bindFrom: "policy.planType", options: PLAN_TYPE_OPTIONS },
      { key: "elg_member_id", label: "Member ID", inputType: "text", required: true, rule: US, bindFrom: "policy.memberId" },
      { key: "elg_group_number", label: "Group number", inputType: "text", rule: US, bindFrom: "policy.groupNo" },
      { key: "elg_tpa_name", label: "TPA", inputType: "text", rule: IN, bindFrom: "policy.tpaName" },
      { key: "elg_policy_no", label: "Policy no.", inputType: "text", required: true, rule: IN, bindFrom: "policy.policyNo" },
      { key: "elg_card_id", label: "Member / card ID", inputType: "text", rule: IN, bindFrom: "policy.memberId" },
      { key: "elg_corporate_name", label: "Corporate name", inputType: "text", rule: IN, bindFrom: "policy.corporateName" },
      { key: "elg_employee_id", label: "Employee ID", inputType: "text", rule: IN, bindFrom: "policy.employeeId" },
      { key: "elg_valid_till", label: "Valid till", inputType: "date", bindFrom: "policy.validTill" },
    ],
  },
  {
    id: "sec-elg-subscriber",
    title: "Policyholder",
    cols: 3,
    rule: HAS_WHO,
    fields: [
      { key: "elg_relationship", label: "Relationship to patient", inputType: "select", required: true, bindFrom: "policy.relation", options: RELATIONSHIP_OPTIONS },
      { key: "elg_subscriber_name", label: "Name", inputType: "text", required: true, bindFrom: "policy.holderName" },
      { key: "elg_subscriber_dob", label: "Date of birth", inputType: "date", required: true, rule: US, bindFrom: "policy.subscriberDob" },
    ],
  },
  {
    id: "sec-elg-request",
    title: "What to check",
    cols: 3,
    rule: HAS_WHO,
    fields: [
      { key: "check_method", label: "How to check", inputType: "select", required: true, options: CHECK_METHOD_OPTIONS },
      { key: "service_date", label: "Service date", inputType: "date", required: true, rule: US },
      { key: "admission_date", label: "Admission date", inputType: "date", required: true, rule: IN },
      { key: "service_type", label: "Service type", inputType: "select", required: true, rule: US, options: US_SERVICE_TYPE_OPTIONS },
      { key: "treatment_type", label: "Treatment type", inputType: "select", required: true, rule: IN, options: IN_TREATMENT_TYPE_OPTIONS },
      { key: "provider", label: "Doctor", inputType: "select", rule: US },
      { key: "provider_npi", label: "NPI", inputType: "text", required: true, rule: [...US, ...MANTRA], bindFrom: ["teamMember.npi", "organization.npi"] },
      { key: "planned_treatment", label: "Planned treatment", inputType: "text", rule: IN, bindFrom: "claim.plannedTreatment" },
      { key: "estimated_amount", label: "Estimated amount", inputType: "money", rule: IN, bindFrom: "claim.estimatedAmount" },
    ],
  },
  {
    id: "sec-elg-result",
    title: "Result",
    cols: 3,
    rule: RESULT_SHOWN,
    fields: [
      { key: "result_status", label: "Result", inputType: "select", required: true, options: RESULT_STATUS_OPTIONS },
      { key: "failure_reason", label: "Reason", inputType: "textarea", required: true, rule: RESULT_FAILED, colSpan: 3 },
      { key: "plan_name", label: "Plan name", inputType: "text", rule: RESULT_DECIDED },
      { key: "cover_start", label: "Cover starts", inputType: "date", rule: RESULT_DECIDED },
      { key: "cover_end", label: "Cover ends", inputType: "date", rule: RESULT_DECIDED },
      { key: "prior_auth_needed", label: "Prior authorization", inputType: "select", rule: [...US, ...RESULT_ACTIVE], options: PRIOR_AUTH_OPTIONS, defaultValue: "Not stated" },
      { key: "network_status", label: "Clinic in network", inputType: "select", rule: [...US, ...RESULT_ACTIVE], options: NETWORK_STATUS_OPTIONS, defaultValue: "Not stated" },
      { key: "copay_amount", label: "Copay", inputType: "money", rule: [...US, ...RESULT_ACTIVE] },
      { key: "coinsurance_percent", label: "Coinsurance % (patient pays)", inputType: "number", rule: [...US, ...RESULT_ACTIVE] },
      { key: "deductible_total", label: "Deductible", inputType: "money", rule: [...US, ...RESULT_ACTIVE] },
      { key: "deductible_remaining", label: "Deductible left", inputType: "money", rule: [...US, ...RESULT_ACTIVE] },
      { key: "oop_max", label: "Out-of-pocket maximum", inputType: "money", rule: [...US, ...RESULT_ACTIVE] },
      { key: "oop_left", label: "Out-of-pocket left", inputType: "money", rule: [...US, ...RESULT_ACTIVE] },
      { key: "exam_available_from", label: "Next eye exam from", inputType: "date", rule: [...US, ...VISION, ...RESULT_ACTIVE] },
      { key: "frames_allowance", label: "Frames allowance", inputType: "money", rule: [...US, ...VISION, ...RESULT_ACTIVE] },
      { key: "frames_available_from", label: "Next frames from", inputType: "date", rule: [...US, ...VISION, ...RESULT_ACTIVE] },
      { key: "cashless_available", label: "Cashless at this hospital", inputType: "select", required: true, rule: [...IN, ...RESULT_ACTIVE], options: CASHLESS_OPTIONS },
      { key: "sum_insured", label: "Sum insured", inputType: "money", rule: [...IN, ...RESULT_ACTIVE] },
      { key: "cover_remaining", label: "Cover left", inputType: "money", required: true, rule: [...IN, ...RESULT_ACTIVE] },
      { key: "policy_copay_percent", label: "Co-pay % (patient pays)", inputType: "number", rule: [...IN, ...RESULT_ACTIVE] },
      { key: "room_limit", label: "Room rent limit", inputType: "text", rule: [...IN, ...RESULT_ACTIVE] },
      { key: "treatment_limit", label: "Limit for this treatment", inputType: "money", rule: [...IN, ...RESULT_ACTIVE] },
      { key: "waiting_period", label: "Waiting period", inputType: "select", rule: [...IN, ...RESULT_ACTIVE], options: WAITING_PERIOD_OPTIONS },
      { key: "not_covered", label: "Not covered", inputType: "textarea", rule: RESULT_ACTIVE, colSpan: 3 },
      { key: "spoke_to", label: "Spoke to", inputType: "text", required: true, rule: METHOD_PHONE },
      { key: "reference_no", label: "Reference no.", inputType: "text" },
      { key: "proof_file", label: "Proof", inputType: "file", rule: [...RESULT_SHOWN, ...MANUAL] },
      { key: "result_note", label: "Note", inputType: "textarea", colSpan: 3 },
    ],
  },
];

export function eligibilityRegistrySeeds() {
  const fields = ELIGIBILITY_SECTIONS.flatMap((sec) =>
    sec.fields.map((f) => ({
      key: f.key,
      label: f.label,
      module: "eligibility" as const,
      sectionId: sec.id,
      inputType: f.inputType as any,
      required: f.required,
      readOnly: f.readOnly,
      visibleWhen: f.rule,
      bindFrom: f.bindFrom,
      helpText: f.helpText,
      options: f.options,
      defaultValue: f.defaultValue,
      showAlways: true,
    }))
  );
  const sections = ELIGIBILITY_SECTIONS.map((sec) => ({
    id: sec.id,
    title: sec.title,
    module: "eligibility" as const,
    source: "system" as const,
    fieldKeys: sec.fields.map((f) => f.key),
    visibleWhen: sec.rule,
    columns: sec.cols,
    createdAt: 0,
  }));
  return { fields, sections };
}
