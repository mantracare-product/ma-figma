import type { VisibleWhen } from "./fieldVisibility";

/**
 * Registry specification for the "eligibility" module (Verify eligibility drawer).
 * All sections, fields, visibility rules, and help text live here.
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
  helpTextIN?: string;
  options?: Array<{ id: number; label: string; value: string }>;
  defaultValue?: any;
  colSpan?: number;
}

export interface ElgSectionSpec {
  id: string;
  title: string;
  description?: string;
  cols: number;
  rule?: VisibleWhen;
  fields: ElgFieldSpec[];
}

const US: VisibleWhen = [{ key: "@region", op: "neq", value: "IN" }];
const IN: VisibleWhen = [{ key: "@region", op: "eq", value: "IN" }];
const MANTRA: VisibleWhen = [{ key: "check_method", op: "eq", value: "mantra" }];
const MANUAL: VisibleWhen = [{ key: "check_method", op: "in", value: ["portal", "phone"] }];
const VISION: VisibleWhen = [{ key: "elg_covers", op: "eq", value: "vision" }];
const NOT_SELF: VisibleWhen = [{ key: "elg_relationship", op: "neq", value: "Self" }];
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
  ["Medicare", "Medicare"],
  ["Medicaid", "Medicaid"],
  ["Other", "Other"],
]);

export const IN_PLAN_TYPE_OPTIONS = opts([
  ["Individual", "Individual"],
  ["Family floater", "Family floater"],
  ["Group (employer)", "Group (employer)"],
  ["Government scheme", "Government scheme"],
  ["Other", "Other"],
]);

export const CHECK_METHOD_OPTIONS = opts([
  ["Through Mantra", "mantra"],
  ["Insurer or TPA portal", "portal"],
  ["Phone", "phone"],
]);

export const IN_CHECK_METHOD_OPTIONS = opts([
  ["Insurer or TPA portal", "portal"],
  ["Phone", "phone"],
]);

export const US_MANUAL_METHOD_OPTIONS = opts([
  ["Portal", "portal"],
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
    title: "Patient and insurance",
    description: "Pick the patient, the policy and the visit you are checking.",
    cols: 2,
    fields: [
      { key: "elg_client", label: "Client", inputType: "select", required: true, helpText: "The patient whose cover you are checking." },
      { key: "elg_payer", label: "Payer", inputType: "select", required: true, helpText: "The patient's policy to check. Run a separate check for each policy." },
      { key: "elg_claim", label: "Claim", inputType: "text", readOnly: true, rule: FROM_CLAIM, bindFrom: "claim.claimNumber", helpText: "The claim this check was started from." },
    ],
  },
  {
    id: "sec-elg-patient",
    title: "Patient details",
    description: "Taken from the patient and payer records. Use Edit details if anything differs from the card.",
    cols: 3,
    rule: HAS_WHO,
    fields: [
      { key: "elg_patient_name", label: "Patient's name", inputType: "text", required: true, bindFrom: "contact.name", helpText: "The name exactly as printed on the card. A nickname or different spelling can cause \"not found\"." },
      { key: "elg_patient_dob", label: "Patient's date of birth", inputType: "date", required: true, bindFrom: "contact.date_of_birth", helpText: "Insurers match it with the ID to find the right person. Saved to the patient's profile." },
      { key: "elg_patient_sex", label: "Sex", inputType: "select", bindFrom: "contact.gender", options: SEX_OPTIONS, helpText: "As recorded with the insurer. Leave empty if you do not know." },
      { key: "elg_patient_phone", label: "Phone", inputType: "tel", rule: IN, bindFrom: "contact.phone", helpText: "The number registered with the insurer or TPA. They may ask for it." },
    ],
  },
  {
    id: "sec-elg-policy",
    title: "Policy details",
    description: "Taken from the patient and payer records. Use Edit details if anything differs from the card.",
    cols: 3,
    rule: HAS_WHO,
    fields: [
      { key: "elg_payer_name", label: "Insurer", inputType: "text", required: true, bindFrom: "policy.insurerName", helpText: "The insurance company being checked." },
      { key: "elg_payer_id", label: "Payer ID", inputType: "text", required: true, readOnly: true, rule: [...US, ...MANTRA], bindFrom: "policy.payerId", helpText: "Where the electronic check is sent. It comes from the payer list." },
      { key: "elg_covers", label: "Covers", inputType: "select", required: true, rule: US, bindFrom: "policy.covers", options: COVERS_OPTIONS, helpText: "Medical, Vision or Dental, taken from the payer record." },
      { key: "elg_plan_type", label: "Plan type", inputType: "select", bindFrom: "policy.planType", options: PLAN_TYPE_OPTIONS, helpText: "The kind of plan on the card." },
      { key: "elg_member_id", label: "Member ID", inputType: "text", required: true, rule: US, bindFrom: "policy.memberId", helpText: "Exactly as on the card, including letters and leading zeros." },
      { key: "elg_group_number", label: "Group number", inputType: "text", rule: US, bindFrom: "policy.groupNo", helpText: "The employer or group plan number on the card, if any." },
      { key: "elg_tpa_name", label: "TPA", inputType: "text", rule: IN, bindFrom: "policy.tpaName", helpText: "The company handling claims for the insurer." },
      { key: "elg_policy_no", label: "Policy no.", inputType: "text", required: true, rule: IN, bindFrom: "policy.policyNo", helpText: "The number on the policy document or e-card. The TPA searches by it." },
      { key: "elg_card_id", label: "Member / card ID", inputType: "text", rule: IN, bindFrom: "policy.memberId", helpText: "The ID on the e-card that identifies this patient." },
      { key: "elg_corporate_name", label: "Corporate name", inputType: "text", rule: [...IN, { key: "elg_plan_type", op: "eq", value: "Group (employer)" }], bindFrom: "policy.corporateName", helpText: "The employer that holds the group policy." },
      { key: "elg_employee_id", label: "Employee ID", inputType: "text", rule: [...IN, { key: "elg_plan_type", op: "eq", value: "Group (employer)" }], bindFrom: "policy.employeeId", helpText: "The employee number under the group policy." },
      { key: "elg_valid_till", label: "Valid till", inputType: "date", bindFrom: "policy.validTill", helpText: "The last date of cover on record. If it is before the visit, ask the patient for the renewed card." },
    ],
  },
  {
    id: "sec-elg-subscriber",
    title: "Policyholder",
    cols: 3,
    rule: HAS_WHO,
    fields: [
      { key: "elg_relationship", label: "Relationship to patient", inputType: "select", required: true, bindFrom: "policy.relation", options: RELATIONSHIP_OPTIONS, helpText: "How the patient is related to the policyholder." },
      { key: "elg_subscriber_name", label: "Policyholder's name", inputType: "text", required: true, rule: NOT_SELF, bindFrom: "policy.holderName", helpText: "As written on the card." },
      { key: "elg_subscriber_dob", label: "Policyholder's date of birth", inputType: "date", required: true, rule: [...US, ...NOT_SELF], bindFrom: "policy.subscriberDob", helpText: "The policyholder's, not the patient's." },
    ],
  },
  {
    id: "sec-elg-request",
    title: "What to check",
    description: "The visit you are checking cover for.",
    cols: 3,
    rule: HAS_WHO,
    fields: [
      { key: "check_method", label: "How to check", inputType: "select", required: true, options: CHECK_METHOD_OPTIONS, helpText: "Where you got the answer: the insurer portal, or a phone call." },
      { key: "service_date", label: "Service date", inputType: "date", required: true, rule: US, helpText: "The date of the visit. Cover can differ by date." },
      { key: "admission_date", label: "Admission date", inputType: "date", required: true, rule: IN, helpText: "The planned or actual admission date." },
      { key: "service_type", label: "Service type", inputType: "select", required: true, rule: US, options: US_SERVICE_TYPE_OPTIONS, helpText: "What the patient is coming for, for example mental health or office visit. Benefits differ by service." },
      { key: "treatment_type", label: "Treatment type", inputType: "select", required: true, rule: IN, options: IN_TREATMENT_TYPE_OPTIONS, helpText: "Planned admission, day care, emergency, maternity or OPD." },
      { key: "npi_to_send", label: "NPI to send", inputType: "select", required: true, rule: [...US, ...MANTRA], helpText: "Whose NPI goes to the insurer. Use Organization when the clinic bills under its own number, or Individual provider when the doctor bills under theirs." },
      { key: "provider", label: "Provider", inputType: "select", rule: [...US, ...MANTRA, { key: "npi_to_send", op: "eq", value: "provider" }], helpText: "The provider whose NPI will be sent." },
      { key: "provider_npi", label: "Provider NPI", inputType: "text", required: true, rule: [...US, ...MANTRA], bindFrom: ["teamMember.npi", "organization.npi"], helpText: "The 10-digit National Provider Identifier of the doctor or clinic sending the check." },
      { key: "planned_treatment", label: "Planned treatment", inputType: "text", rule: IN, bindFrom: "claim.plannedTreatment", helpText: "The treatment or surgery the doctor has advised." },
      { key: "estimated_amount", label: "Estimated amount", inputType: "money", rule: IN, bindFrom: "claim.estimatedAmount", helpText: "The expected total bill, to compare with the cover left." },
    ],
  },
  {
    id: "sec-elg-result",
    title: "Result",
    description: "What the insurer said. It is not a promise to pay.",
    cols: 3,
    rule: RESULT_SHOWN,
    fields: [
      { key: "result_status", label: "Result", inputType: "select", required: true, options: RESULT_STATUS_OPTIONS, helpText: "Choose what the insurer said: Active, Inactive, Not found or Could not check." },
      { key: "failure_reason", label: "Reason", inputType: "textarea", required: true, rule: RESULT_FAILED, colSpan: 3, helpText: "Why it failed, and what needs correcting." },
      { key: "plan_name", label: "Plan name", inputType: "text", rule: RESULT_DECIDED, helpText: "The plan name the insurer reported." },
      { key: "cover_start", label: "Cover starts", inputType: "date", rule: RESULT_DECIDED, helpText: "The start date of cover the insurer reported." },
      { key: "cover_end", label: "Cover ends", inputType: "date", rule: RESULT_DECIDED, helpText: "The end date of cover the insurer reported." },
      { key: "prior_auth_needed", label: "Prior authorization", inputType: "select", rule: [...US, ...RESULT_ACTIVE], options: PRIOR_AUTH_OPTIONS, defaultValue: "Not stated", helpText: "Whether the insurer said this service needs approval first. Choose \"Not stated\" if they did not say." },
      { key: "network_status", label: "Clinic in network", inputType: "select", rule: [...US, ...RESULT_ACTIVE], options: NETWORK_STATUS_OPTIONS, defaultValue: "Not stated", helpText: "Whether your clinic is in this plan's network." },
      { key: "copay_amount", label: "Copay", inputType: "money", rule: [...US, ...RESULT_ACTIVE], helpText: "The fixed amount the patient pays for this service." },
      { key: "coinsurance_percent", label: "Coinsurance %", inputType: "number", rule: [...US, ...RESULT_ACTIVE], helpText: "The percentage of the bill the patient pays after the deductible." },
      { key: "deductible_total", label: "Deductible", inputType: "money", rule: [...US, ...RESULT_ACTIVE], helpText: "What the patient must pay each year before the plan starts paying." },
      { key: "deductible_remaining", label: "Deductible left", inputType: "money", rule: [...US, ...RESULT_ACTIVE], helpText: "The part of the deductible not yet paid this year." },
      { key: "oop_max", label: "Out-of-pocket maximum", inputType: "money", rule: [...US, ...RESULT_ACTIVE], helpText: "The most the patient pays in a year." },
      { key: "oop_left", label: "Out-of-pocket left", inputType: "money", rule: [...US, ...RESULT_ACTIVE], helpText: "How much more the patient can pay before reaching that maximum." },
      { key: "exam_available_from", label: "Next eye exam from", inputType: "date", rule: [...US, ...VISION, ...RESULT_ACTIVE], helpText: "The first date the plan covers another eye exam." },
      { key: "frames_allowance", label: "Frames allowance", inputType: "money", rule: [...US, ...VISION, ...RESULT_ACTIVE], helpText: "The amount the plan pays towards frames." },
      { key: "frames_available_from", label: "Next frames from", inputType: "date", rule: [...US, ...VISION, ...RESULT_ACTIVE], helpText: "The first date the plan covers new frames." },
      { key: "cashless_available", label: "Cashless at this hospital", inputType: "select", required: true, rule: [...IN, ...RESULT_ACTIVE], options: CASHLESS_OPTIONS, helpText: "Whether the insurer or TPA allows cashless treatment here." },
      { key: "sum_insured", label: "Sum insured", inputType: "money", rule: [...IN, ...RESULT_ACTIVE], helpText: "The total cover for the policy year." },
      { key: "cover_remaining", label: "Cover left", inputType: "money", required: true, rule: [...IN, ...RESULT_ACTIVE], helpText: "What remains of the sum insured after earlier claims." },
      { key: "policy_copay_percent", label: "Co-pay %", inputType: "number", rule: [...IN, ...RESULT_ACTIVE], helpText: "The share of the approved bill the patient pays." },
      { key: "room_limit", label: "Room rent limit", inputType: "text", rule: [...IN, ...RESULT_ACTIVE], helpText: "The daily room limit, for example \"1% of sum insured\". A costlier room can reduce the whole payout." },
      { key: "treatment_limit", label: "Limit for this treatment", inputType: "money", rule: [...IN, ...RESULT_ACTIVE], helpText: "Any cap for this treatment, for example cataract surgery." },
      { key: "waiting_period", label: "Waiting period", inputType: "select", rule: [...IN, ...RESULT_ACTIVE], options: WAITING_PERIOD_OPTIONS, helpText: "Whether the policy's waiting period for this condition is over." },
      { key: "not_covered", label: "Not covered", inputType: "textarea", rule: RESULT_ACTIVE, colSpan: 3, helpText: "Items the insurer said it will not pay." },
      { key: "spoke_to", label: "Spoke to", inputType: "text", required: true, rule: METHOD_PHONE, helpText: "The name of the person at the insurer." },
      { key: "reference_no", label: "Reference no.", inputType: "text", helpText: "The call or portal reference. Keep it for disputes." },
      { key: "proof_file", label: "Proof", inputType: "file", rule: [...RESULT_SHOWN, ...MANUAL], helpText: "A screenshot or PDF from the portal." },
      { key: "result_note", label: "Note", inputType: "textarea", colSpan: 3, helpText: "Anything else staff should know." },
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
      helpTextIN: f.helpTextIN,
      options: f.options,
      defaultValue: f.defaultValue,
      showAlways: true,
    }))
  );
  const sections = ELIGIBILITY_SECTIONS.map((sec) => ({
    id: sec.id,
    title: sec.title,
    description: sec.description,
    module: "eligibility" as const,
    source: "system" as const,
    fieldKeys: sec.fields.map((f) => f.key),
    visibleWhen: sec.rule,
    columns: sec.cols,
    createdAt: 0,
  }));
  return { fields, sections };
}
