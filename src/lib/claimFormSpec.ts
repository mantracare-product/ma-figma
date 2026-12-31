import type { VisibleWhen } from "./fieldVisibility";

/**
 * The claim form, as data. One place says which sections and fields the claim drawer has.
 * `claimRegistrySeeds()` turns it into registry sections and fields (module "claim"); nothing here is drawn by hand.
 * Field keys that existed before keep their name, so saved values keep working.
 */

/** When a field must be filled. See claimMoments.ts for how stages map to these words. */
export type Moment = "ALWAYS" | "SUBMIT" | "PREAUTH" | "PREAUTH_OK" | "FINAL" | "FINAL_OK" | "CLOSED" | "FIRST" | "ROW" | "SHOWN";

export type NodeType =
  | "text" | "textarea" | "tel" | "email" | "date" | "date_time" | "time" | "money" | "number"
  | "select" | "multiselect" | "yes_no" | "file" | "icd_code" | "cpt_code"
  | "group" | "group_repeatable" | "table";

export interface SpecNode {
  k: string;
  l: string;
  t: NodeType;
  req?: Moment;
  /** Extra condition on top of `req`, only for Moment "SHOWN" or ROW checks. */
  rule?: VisibleWhen;
  bind?: string | string[];
  /** Calculated or automatic: never typed. */
  ro?: boolean;
  /** Name of an option list in CLAIM_LISTS. */
  list?: string;
  help?: string;
  def?: any;
  /** Where the value lives on the claim. "pd" = claim.preauthDetails[key]; default = claim.extra. */
  saved?: "pd" | "x";
  /** Children of group, group_repeatable and table. */
  kids?: SpecNode[];
  cols?: number;
  max?: number;
  /** Optional composite display override (e.g. "table" for a group rendered as table view). */
  display?: "group" | "table";
  /** A field key whose value locks this node (a table with its own lock). */
  lock?: string;
  /** Required only when the claim is for the institutional form, etc. is expressed with `rule`. */
  empty?: string;
}

export interface SpecSection {
  id: string;
  title: string;
  desc: string;
  rule?: VisibleWhen;
  cols: number;
  collapsed?: boolean | "afterSend";
  /** "FIRST_SENT" or a field key. Empty: never locks. */
  lock?: string;
  nodes: SpecNode[];
}

// ─── rules ───────────────────────────────────────
const IN: VisibleWhen = [{ key: "@region", op: "eq", value: "IN" }];
const US: VisibleWhen = [{ key: "@region", op: "neq", value: "IN" }];
const INST: VisibleWhen = [{ key: "@claimForm", op: "eq", value: "institutional" }];
const DENT: VisibleWhen = [{ key: "@claimForm", op: "eq", value: "dental" }];
const SENT: VisibleWhen = [{ key: "@sent", op: "truthy" }];
const has = (key: string): VisibleWhen => [{ key, op: "truthy" }];
const is = (key: string, value: any): VisibleWhen => [{ key, op: "eq", value }];
const isNot = (key: string, value: any): VisibleWhen => [{ key, op: "neq", value }];
const and = (...r: VisibleWhen[]): VisibleWhen => r.flat();

// ─── option lists (value: label) ─────────────────
export const CLAIM_LISTS: Record<string, Array<[string, string]>> = {
  claimForm: [["professional", "Professional (CMS-1500 / 837P)"], ["institutional", "Institutional (UB-04 / 837I)"], ["dental", "Dental (ADA / 837D)"]],
  sex: [["male", "Male"], ["female", "Female"], ["other", "Other"]],
  relationship: [["self", "Self"], ["spouse", "Spouse"], ["child", "Child"], ["other", "Other"]],
  pos: [["11", "11 - Office"], ["02", "02 - Telehealth, not at home"], ["10", "10 - Telehealth, at home"], ["12", "12 - Home"], ["21", "21 - Inpatient hospital"], ["22", "22 - On campus outpatient hospital"], ["23", "23 - Emergency room"], ["24", "24 - Ambulatory surgical center"]],
  providerRole: [["DN", "Referring"], ["DK", "Ordering"], ["DQ", "Supervising"], ["attending", "Attending"], ["operating", "Operating"]],
  taxIdType: [["EIN", "EIN"], ["SSN", "SSN"]],
  dxType: [["primary", "Primary"], ["additional", "Additional"], ["comorbidity", "Co-morbidity"]],
  side: [["right", "Right"], ["left", "Left"], ["both", "Both"], ["na", "Not applicable"]],
  billHead: [["room", "Room and nursing"], ["icu", "ICU"], ["ot", "OT"], ["medicines", "Medicines and consumables"], ["fees", "Doctor fees"], ["tests", "Tests"], ["implants", "Implants"], ["package", "Package"], ["other", "Other"]],
  codeSystem: [["CPT", "CPT"], ["HCPCS", "HCPCS"], ["CDT", "CDT"]],
  modifier: [["25", "25"], ["26", "26"], ["50", "50"], ["59", "59"], ["76", "76"], ["77", "77"], ["79", "79"], ["RT", "RT"], ["LT", "LT"], ["TC", "TC"], ["GT", "GT"], ["95", "95"], ["LC", "LC"], ["LD", "LD"], ["RC", "RC"], ["LM", "LM"], ["RI", "RI"], ["E1", "E1"], ["E2", "E2"], ["E3", "E3"], ["E4", "E4"]],
  dateType: [["431", "Start of illness or injury"], ["484", "Last menstrual period"]],
  otherDateType: [["444", "First visit"], ["304", "Latest visit"], ["454", "Initial treatment"], ["453", "Acute episode of a chronic illness"], ["439", "Accident"], ["455", "Last X-ray"], ["471", "Prescription"], ["090", "Care taken over"], ["091", "Care handed over"]],
  frequency: [["1", "1 - Original"], ["7", "7 - Replacement"], ["8", "8 - Void"]],
  preauthRequestType: [["new", "New"], ["extension", "Extension"]],
  preauthDecision: [["approved", "Approved"], ["partially_approved", "Partially approved"], ["rejected", "Rejected"]],
  visitRelatedTo: [["none", "None"], ["work", "Work / Employment"], ["auto", "Car accident"], ["other_accident", "Other accident"]],
  visitType: [["1", "Emergency"], ["2", "Urgent"], ["3", "Elective"], ["4", "Newborn"], ["5", "Trauma"]],
  ubKind: [["condition", "Condition"], ["occurrence", "Occurrence"], ["span", "Occurrence span"], ["value", "Value"]],
  admissionType: [["planned", "Planned"], ["emergency", "Emergency"], ["daycare", "Day care"], ["maternity", "Maternity"], ["icu", "ICU"]],
  lineOfTreatment: [["medical", "Medical"], ["surgical", "Surgical"], ["intensive", "Intensive care"], ["investigation", "Investigation"], ["nonallopathic", "Non-allopathic"]],
  chronic: [["diabetes", "Diabetes"], ["heart", "Heart disease"], ["hypertension", "Hypertension"], ["hyperlipidaemia", "Hyperlipidaemia"], ["osteoarthritis", "Osteoarthritis"], ["respiratory", "Asthma / COPD / bronchitis"], ["cancer", "Cancer"], ["substance", "Alcohol or drug use"], ["hiv", "HIV / STD related"], ["other", "Other"]],
  dischargeStatus: [["home", "Home"], ["transfer", "Another hospital"], ["deceased", "Deceased"]],
  document: [["claim_form", "Signed claim form"], ["preauth_request", "Pre-auth request"], ["approval_letter", "Approval letter"], ["photo_id", "Photo ID"], ["final_bill", "Final bill"], ["bill_breakup", "Bill break-up"], ["discharge_summary", "Discharge summary"], ["ot_notes", "OT notes"], ["test_reports", "Test reports"], ["test_slip", "Doctor's test slip"], ["ecg", "ECG"], ["pharmacy_bills", "Pharmacy bills"], ["implant", "Implant sticker or invoice"], ["mlc_fir", "MLC report or FIR"], ["death_summary", "Death summary"], ["other", "Other"]],
  about: [["preauth", "Pre-auth"], ["final", "Final claim"], ["claim", "Claim"]],
};

/** Rows a new India claim starts with in "Documents for the insurer". */
export const DEFAULT_DOCUMENT_ROWS = ["claim_form", "preauth_request", "approval_letter", "photo_id", "final_bill", "bill_breakup", "discharge_summary", "ot_notes", "test_reports", "pharmacy_bills"];
export const UNDELETABLE_DOCUMENTS = ["claim_form", "final_bill", "discharge_summary"];

const n = (k: string, l: string, t: NodeType, o: Partial<SpecNode> = {}): SpecNode => ({ k, l, t, ...o });

// ─── the 15 sections ─────────────────────────────
export const CLAIM_SPEC: SpecSection[] = [
  {
    id: "sec-clm-links", title: "Claim links", desc: "What the claim is about. The other sections fill from these fields.", cols: 3,
    nodes: [
      n("claim_number", "Claim ID", "text", { req: "ALWAYS", ro: true }),
      n("claim_client", "Patient", "select", { req: "ALWAYS" }),
      n("claim_appointment", "Appointment", "select"),
      n("claim_encounters", "Encounters", "multiselect"),
    ],
  },
  {
    id: "sec-clm-patient", title: "Patient", desc: "Who was treated.", cols: 3, collapsed: "afterSend", lock: "FIRST_SENT",
    nodes: [
      n("client_name", "Name", "text", { req: "FIRST", bind: "contact.name" }),
      n("patient_dob", "Date of birth", "date", { req: "FIRST", bind: "contact.dob" }),
      n("patient_sex", "Sex", "select", { req: "FIRST", bind: "contact.gender", list: "sex" }),
      n("client_phone", "Phone", "tel", { bind: "contact.phone" }),
      n("patient_occupation", "Occupation", "text", { bind: "contact.occupation", rule: IN, saved: "pd" }),
      n("patient_address", "Address", "text", { req: "FIRST", bind: "contact.fullAddress" }),
      n("attendant_group", "Attendant and family doctor", "group", { cols: 3, rule: IN, kids: [
        n("attendant_phone", "Attending relative phone", "tel", { saved: "pd" }),
        n("family_physician_name", "Family physician", "text", { saved: "pd" }),
        n("family_physician_phone", "Family physician phone", "tel"),
      ] }),
    ],
  },
  {
    id: "sec-clm-insurance", title: "Insurance", desc: "Staff pick the policy. Everything else is read from it.", cols: 2, collapsed: "afterSend", lock: "FIRST_SENT",
    nodes: [
      n("claim_policy", "Policy", "select", { req: "ALWAYS", empty: "No payer saved" }),
      n("secondary_policy", "Other policy", "select"),
      n("policy_group", "Policy details", "group", { cols: 4, max: 1, kids: [
        n("payer_name", "Insurer", "text", { req: "FIRST", bind: "policy.payerName" }),
        n("payer_id", "Payer ID", "text", { req: "SUBMIT", bind: "policy.payerId", rule: US }),
        n("plan_type", "Plan type", "text", { bind: "policy.planType", rule: US }),
        n("tpa_name", "TPA", "text", { bind: "policy.tpaName", rule: IN }),
        n("policy_no", "Policy no.", "text", { req: "PREAUTH", bind: "policy.policyNo", rule: IN }),
        n("policy_number", "Member / card ID", "text", { req: "FIRST", bind: ["policy.memberId", "policy.policyNo"] }),
        n("group_number", "Group no.", "text", { bind: "policy.groupNo", rule: US }),
        n("corporate_name", "Corporate name", "text", { bind: "policy.corporateName", rule: IN, saved: "pd" }),
        n("employee_id", "Employee ID", "text", { bind: "policy.employeeId", rule: IN, saved: "pd" }),
        n("policy_valid_till", "Valid till", "date", { bind: "policy.validTill" }),
        n("eligibility_status", "Eligibility", "text", { bind: "policy.eligibility", ro: true }),
      ] }),
      n("subscriber_group", "Policyholder", "group", { cols: 4, max: 1, rule: US, kids: [
        n("subscriber_relationship", "Patient is the policyholder's", "select", { req: "SUBMIT", bind: "policy.relationship", list: "relationship" }),
        n("subscriber_name", "Name", "text", { req: "SUBMIT", bind: ["policy.holderName"] }),
        n("subscriber_dob", "Date of birth", "date", { bind: "policy.subscriberDob" }),
        n("subscriber_sex", "Sex", "select", { bind: "policy.subscriberSex", list: "sex" }),
        n("subscriber_address", "Address", "text", { bind: "policy.subscriberAddress" }),
      ] }),
      n("secondary_group", "Other policy details", "group", { cols: 3, rule: has("secondary_policy"), kids: [
        n("secondary_payer", "Insurer", "text", { bind: "secondaryPolicy.payerName" }),
        n("secondary_member_id", "Member / policy no.", "text", { bind: "secondaryPolicy.memberId" }),
        n("secondary_holder", "Policyholder", "text", { bind: "secondaryPolicy.holderName" }),
      ] }),
    ],
  },
  {
    id: "sec-clm-details", title: "Visit and providers", desc: "When, where and by whom.", cols: 1, collapsed: "afterSend", lock: "FIRST_SENT",
    nodes: [
      n("visit_group", "Visit", "group", { cols: 4, display: "table", kids: [
        n("service_date", "Service from", "date", { req: "SUBMIT", bind: ["encounters.firstDate", "appointment.date"], rule: US }),
        n("service_date_to", "Service to", "date", { req: "SUBMIT", bind: "encounters.lastDate", rule: US }),
        n("place_of_service", "Place of service", "select", { req: "SUBMIT", bind: "encounters.placeOfService", list: "pos", def: "11", rule: US }),
        n("rendering_provider", "Treating doctor", "text", { req: "FIRST", bind: ["encounters.providerName", "appointment.providerName"] }),
        n("rendering_npi", "Doctor NPI", "text", { req: "SUBMIT", bind: "teamMember.npi", rule: US }),
        n("doctor_phone", "Doctor phone", "tel", { req: "PREAUTH", bind: "teamMember.phone", rule: IN, saved: "pd" }),
        n("doctor_qualification", "Doctor qualification", "text", { req: "PREAUTH", bind: "teamMember.qualification", rule: IN, saved: "pd" }),
        n("doctor_registration_no", "Registration no. and state", "text", { req: "PREAUTH", bind: "teamMember.registrationNo", rule: IN, saved: "pd" }),
      ] }),
      n("other_providers", "Other providers", "group_repeatable", { cols: 3, rule: US, kids: [
        n("role", "Role", "select", { req: "ROW", list: "providerRole" }),
        n("name", "Name", "text", { req: "ROW" }),
        n("npi", "NPI", "text", { req: "ROW" }),
      ] }),
      n("billing_provider_group", "Billing provider", "group", { cols: 4, max: 1, rule: US, kids: [
        n("billing_name", "Name", "text", { req: "SUBMIT", bind: "organization.name" }),
        n("provider_npi", "Billing NPI", "text", { req: "SUBMIT", bind: "organization.npi" }),
        n("billing_tax_id", "Tax ID", "text", { req: "SUBMIT", bind: "organization.taxId" }),
        n("billing_tax_id_type", "Tax ID type", "select", { req: "SUBMIT", bind: "organization.taxIdType", list: "taxIdType", def: "EIN" }),
        n("billing_phone", "Phone", "tel", { req: "SUBMIT", bind: "organization.phone" }),
        n("billing_address", "Address", "text", { req: "SUBMIT", bind: "organization.billingAddress" }),
        n("facility", "Service location", "text", { bind: "organization.locationName" }),
        n("facility_npi", "Service location NPI", "text", { bind: "organization.locationNpi" }),
      ] }),
      n("hospital_group", "Hospital", "group", { cols: 3, rule: IN, kids: [
        n("hospital_name", "Hospital name", "text", { req: "PREAUTH", bind: "clinic.name" }),
        n("hospital_rohini", "ROHINI ID", "text", { req: "PREAUTH", bind: "clinic.rohiniId" }),
        n("hospital_payer_code", "Hospital ID given by the insurer", "text", { bind: "orgPayer.hospitalCode" }),
        n("hospital_address", "Address", "text", { req: "PREAUTH", bind: "clinic.address" }),
        n("hospital_email", "Email", "email", { req: "PREAUTH", bind: "clinic.email" }),
      ] }),
    ],
  },
  {
    id: "sec-clm-preauth-us", title: "Pre-auth request", desc: "Request prior authorization before submitting.", rule: US, cols: 1,
    nodes: [
      n("preauth_needed", "Pre-auth needed", "yes_no", { def: false }),
      n("us_preauth_request_type", "Request type", "select", { list: "preauthRequestType", def: "new", rule: is("preauth_needed", true) }),
      n("us_preauth_diagnoses", "Planned diagnoses (ICD-10)", "table", { rule: is("preauth_needed", true), max: 12, kids: [
        n("code", "Code", "icd_code", { req: "ROW" }),
        n("description", "Description", "text", { req: "ROW" }),
      ] }),
      n("us_preauth_services", "Planned services", "table", { rule: is("preauth_needed", true), kids: [
        n("code", "CPT / HCPCS", "cpt_code", { req: "ROW" }),
        n("modifier", "Modifier", "text"),
        n("units", "Units / visits", "number", { req: "ROW", def: 1 }),
      ] }),
      n("us_preauth_from", "Requested from", "date", { rule: is("preauth_needed", true) }),
      n("us_preauth_to", "Requested to", "date", { rule: is("preauth_needed", true) }),
      n("us_preauth_pos", "Place of service", "select", { list: "pos", def: "11", rule: is("preauth_needed", true) }),
      n("us_preauth_reason", "Clinical reason", "textarea", { rule: is("preauth_needed", true) }),
      n("us_preauth_docs", "Supporting documents", "file", { rule: is("preauth_needed", true) }),
      n("us_preauth_estimate", "Estimated amount", "money", { rule: is("preauth_needed", true) }),
    ],
  },
  {
    id: "sec-clm-preauth-decision", title: "Pre-auth decision", desc: "Payer authorization decision.", rule: and(US, is("preauth_needed", true)), cols: 2,
    nodes: [
      n("us_preauth_decision", "Decision", "select", { list: "preauthDecision" }),
      n("prior_auth_number", "Authorization number", "text"),
      n("us_preauth_approved_services", "Approved services", "table", { kids: [
        n("code", "CPT / HCPCS", "cpt_code", { req: "ROW" }),
        n("units", "Units / visits", "number", { req: "ROW", def: 1 }),
      ] }),
      n("us_preauth_valid_from", "Valid from", "date"),
      n("us_preauth_valid_to", "Valid to", "date"),
      n("us_preauth_decision_date", "Decision date", "date"),
      n("us_preauth_decision_reason", "Reason", "textarea"),
      n("us_preauth_letter", "Payer letter", "file"),
    ],
  },
  {
    id: "sec-clm-coding", title: "Diagnosis and charges", desc: "Why the patient was treated, what was done, and what it cost.", cols: 1,
    nodes: [
      n("diagnoses", "Diagnoses", "table", { req: "FIRST", bind: "encounters.diagnoses", lock: "@firstSentFinal", max: 12, kids: [
        n("letter", "Letter", "text", { ro: true }),
        n("code", "Code", "icd_code", { req: "ROW" }),
        n("description", "Description", "text", { req: "ROW" }),
        n("dx_type", "Type", "select", { req: "FINAL", list: "dxType", rule: IN }),
      ] }),
      n("procedures", "Procedures", "table", { bind: "encounters.procedures", lock: "@firstSentFinal", max: 6, rule: [{ key: "@claimForm", op: "in", value: ["cashless", "institutional"] }], kids: [
        n("code", "ICD-10-PCS code", "text", { req: "FINAL" }),
        n("name", "Surgery or procedure", "text", { req: "ROW", saved: "pd" }),
        n("side", "Side", "select", { list: "side" }),
        n("date", "Date", "date", { req: "FINAL" }),
      ] }),
      n("service_lines", "Charges", "table", { req: "SUBMIT", bind: ["encounters.lines"], lock: "@firstSentFinal", empty: "Add charges or fill from encounters", kids: [
        n("date", "Date", "date", { req: "ROW" }),
        n("service", "Service", "text", { req: "ROW" }),
        n("charge_head", "Bill head", "select", { req: "FINAL", list: "billHead", rule: IN }),
        n("code_system", "System", "select", { req: "SUBMIT", list: "codeSystem", rule: US }),
        n("code", "Code", "cpt_code", { req: "SUBMIT" }),
        n("modifiers", "Modifiers", "multiselect", { list: "modifier", rule: US }),
        n("dx_pointers", "Diagnosis", "multiselect", { req: "SUBMIT", rule: US }),
        n("revenue_code", "Revenue code", "text", { req: "SUBMIT", rule: INST }),
        n("tooth_number", "Tooth", "text", { rule: DENT }),
        n("tooth_surface", "Surface", "text", { rule: DENT }),
        n("oral_cavity_area", "Area", "text", { rule: DENT }),
        n("units", "Units", "number", { req: "ROW", def: 1 }),
        n("rate", "Unit charge", "money", { req: "ROW" }),
        n("amount", "Amount", "money", { ro: true }),
        n("expected", "Expected from payer", "text", { ro: true, rule: US }),
      ] }),
      n("billed_amount", "Total charge", "money", { req: "FIRST", bind: "calc.totalClaimed", ro: true }),
    ],
  },
  {
    id: "sec-clm-us-other", title: "More claim details", desc: "Other CMS-1500 boxes. Everything has a default, so most claims never open it.", rule: US, cols: 3, collapsed: true, lock: "submitted_at",
    nodes: [
      n("visit_related_to", "Is the visit related to", "select", { req: "SUBMIT", list: "visitRelatedTo", def: "none" }),
      n("accident_date", "Accident date", "date"),
      n("claim_frequency", "Claim type", "select", { req: "SUBMIT", list: "frequency", def: "original" }),
      n("auto_state", "Accident state", "text", { req: "SHOWN", rule: is("visit_related_to", "auto") }),
      n("original_claim_ref", "Insurer's original claim no.", "text", { req: "SHOWN", rule: isNot("claim_frequency", "original") }),
      n("line_extras", "Extra line details", "group_repeatable", { cols: 3, kids: [
        n("line_no", "Charge line", "select", { req: "ROW" }),
        n("line_npi", "Provider NPI", "text"),
        n("ndc_code", "Drug code (NDC)", "text"),
        n("ndc_qty", "Drug quantity", "number"),
        n("emergency", "Emergency", "yes_no"),
        n("epsdt", "EPSDT / family planning", "text"),
      ] }),
    ],
  },
  {
    id: "sec-clm-related-dates", title: "Related dates", desc: "Onset, inability to work, and hospitalization dates.", rule: US, cols: 3, collapsed: true, lock: "submitted_at",
    nodes: [
      n("onset_date", "Illness, injury or last period date", "date"),
      n("onset_type", "Date type", "select", { req: "SHOWN", list: "dateType", rule: has("onset_date") }),
      n("other_date", "Other date", "date"),
      n("other_date_type", "Other date type", "select", { req: "SHOWN", list: "otherDateType", rule: has("other_date") }),
      n("unable_work_from", "Unable to work from", "date"),
      n("unable_work_to", "Unable to work to", "date"),
      n("hospital_from", "In hospital from", "date"),
      n("hospital_to", "In hospital to", "date"),
    ],
  },
  {
    id: "sec-clm-billing-options", title: "Billing options", desc: "Assignment, patient signature, and insurer note.", rule: US, cols: 3, collapsed: true, lock: "submitted_at",
    nodes: [
      n("accept_assignment", "Accept assignment", "yes_no", { req: "SUBMIT", def: true }),
      n("patient_signature", "Patient signature on file", "yes_no", { req: "SUBMIT" }),
      n("benefits_assigned", "Pay the clinic directly", "yes_no", { req: "SUBMIT", def: true }),
      n("patient_paid", "Patient paid for these services", "money", { def: 0 }),
      n("outside_lab", "Outside lab", "yes_no", { def: false }),
      n("outside_lab_charge", "Outside lab charge", "money", { req: "SHOWN", rule: is("outside_lab", true) }),
      n("claim_note", "Note to insurer", "textarea", { help: "Up to 71 characters on the CMS-1500" }),
    ],
  },
  {
    id: "sec-clm-us-hospital", title: "Hospital claim details", desc: "For the UB-04 / 837I form.", rule: and(US, INST), cols: 1, lock: "submitted_at",
    nodes: [
      n("stay_group", "Stay", "group", { cols: 3, kids: [
        n("bill_type", "Type of bill", "text", { req: "SUBMIT" }),
        n("us_admission_at", "Admission date and hour", "date_time"),
        n("visit_priority", "Type of visit", "select", { req: "SUBMIT", list: "visitType" }),
        n("admission_source", "Source of admission", "text"),
        n("us_discharge_hour", "Discharge hour", "time"),
        n("patient_status_code", "Discharge status code", "text", { req: "SUBMIT" }),
        n("admitting_dx", "Admitting diagnosis", "icd_code"),
        n("reason_dx", "Reason for visit diagnosis", "icd_code"),
        n("external_cause", "External cause code", "icd_code"),
      ] }),
      n("ub_codes", "Condition, occurrence and value codes", "table", { kids: [
        n("kind", "Kind", "select", { req: "ROW", list: "ubKind" }),
        n("code", "Code", "text", { req: "ROW" }),
        n("from", "Date from", "date"),
        n("to", "Date to", "date"),
        n("amount", "Amount", "money"),
      ] }),
    ],
  },
  {
    id: "sec-clm-us-dental", title: "Dental claim details", desc: "For the ADA form / 837D.", rule: and(US, DENT), cols: 1, lock: "submitted_at",
    nodes: [
      n("dental_group", "Dental", "group", { cols: 3, kids: [
        n("dentist_license", "Dentist license no.", "text", { req: "SUBMIT", bind: "teamMember.licenseNo" }),
        n("missing_teeth", "Missing teeth", "text"),
        n("is_ortho", "Orthodontic treatment", "yes_no", { req: "SUBMIT", def: false }),
        n("appliance_date", "Appliance placed on", "date", { req: "SHOWN", rule: is("is_ortho", true) }),
        n("ortho_months", "Months of treatment", "number", { req: "SHOWN", rule: is("is_ortho", true) }),
        n("prosthesis_replacement", "Replaces an older prosthesis", "yes_no", { req: "SUBMIT", def: false }),
        n("prior_placement_date", "Older one placed on", "date", { req: "SHOWN", rule: is("prosthesis_replacement", true) }),
      ] }),
    ],
  },
  {
    id: "sec-clm-preauth", title: "Pre-auth request", desc: "What the insurer needs before treatment.", rule: IN, cols: 1, collapsed: "afterSend", lock: "preauth_sent_at",
    nodes: [
      n("admission_group", "Admission plan", "group", { cols: 4, kids: [
        n("admission_type", "Admission type", "select", { req: "PREAUTH", list: "admissionType", def: "planned", saved: "pd" }),
        n("admission_date", "Admission date and time", "date_time", { req: "PREAUTH" }),
        n("expected_days", "Expected days in hospital", "number", { req: "PREAUTH", saved: "pd" }),
        n("icu_days", "Days in ICU", "number", { def: 0, saved: "pd" }),
        n("room_type", "Room type", "text", { req: "PREAUTH", saved: "pd" }),
      ] }),
      n("illness_group", "Illness and treatment plan", "group", { cols: 3, kids: [
        n("complaint", "Illness and presenting complaint", "textarea", { req: "PREAUTH", bind: "encounters.complaint", saved: "pd" }),
        n("critical_findings", "Relevant critical findings", "textarea", { req: "PREAUTH", bind: "encounters.criticalFindings", saved: "pd" }),
        n("ailment_days", "Duration in days", "number", { req: "PREAUTH", saved: "pd" }),
        n("first_consultation", "First consultation", "date", { saved: "pd" }),
        n("past_history", "Past history of this illness", "textarea", { saved: "pd" }),
        n("treatment_line", "Line of treatment", "multiselect", { req: "PREAUTH", list: "lineOfTreatment", saved: "pd" }),
        n("treatment_details", "Investigation or medical treatment details", "textarea", { saved: "pd" }),
        n("drug_route", "Route of drug administration", "text", { saved: "pd" }),
        n("other_treatment", "Other treatment details", "text", { saved: "pd" }),
      ] }),
      n("chronic_illness", "Past chronic illness", "table", { help: "Illnesses not listed are sent as No", kids: [
        n("condition", "Illness", "select", { req: "ROW", list: "chronic" }),
        n("since", "Since (month and year)", "text", { req: "ROW", def: "" }),
      ] }),
      n("estimate_group", "Estimated cost", "group", { cols: 4, kids: [
        n("est_room", "Room, nursing and diet per day", "money", { saved: "pd" }),
        n("est_investigation", "Tests", "money", { saved: "pd" }),
        n("est_icu", "ICU", "money", { saved: "pd" }),
        n("est_ot", "OT", "money", { saved: "pd" }),
        n("est_fees", "Doctor fees", "money", { saved: "pd" }),
        n("est_medicines", "Medicines, consumables, implants", "money", { saved: "pd" }),
        n("est_other", "Other", "money", { saved: "pd" }),
        n("est_package", "Package, if any", "money", { saved: "pd" }),
        n("est_total", "Total estimate", "money", { req: "PREAUTH", bind: "calc.estimateTotal", ro: true }),
      ] }),
      n("has_injury", "Is it an injury?", "yes_no", { req: "PREAUTH", def: false, saved: "pd" }),
      n("accident_group", "Injury", "group", { cols: 3, rule: is("has_injury", true), kids: [
        n("injury_date", "Date of injury", "date", { req: "SHOWN", saved: "pd" }),
        n("injury_how", "How it happened", "text", { req: "SHOWN", saved: "pd" }),
        n("is_rta", "Road accident", "yes_no", { req: "SHOWN", saved: "pd" }),
        n("self_inflicted", "Self-inflicted", "yes_no", { req: "SHOWN", saved: "pd" }),
        n("substance_involved", "Alcohol or substance involved", "yes_no", { req: "SHOWN", saved: "pd" }),
        n("substance_test", "Test done for it", "yes_no", { req: "SHOWN", rule: is("substance_involved", true), saved: "pd" }),
        n("medico_legal", "Medico-legal case", "yes_no", { req: "SHOWN", saved: "pd" }),
        n("police_reported", "Reported to police", "yes_no", { req: "SHOWN", saved: "pd" }),
        n("fir_no", "FIR no.", "text", { req: "SHOWN", rule: is("police_reported", true), saved: "pd" }),
        n("not_reported_reason", "Reason if not reported", "text", { req: "SHOWN", rule: is("police_reported", false), saved: "pd" }),
      ] }),
      n("maternity_group", "Maternity", "group", { cols: 4, rule: is("admission_type", "maternity"), kids: [
        n("gravida", "G", "number", { saved: "pd" }),
        n("para", "P", "number", { saved: "pd" }),
        n("living", "L", "number", { saved: "pd" }),
        n("abortions", "A", "number", { saved: "pd" }),
        n("expected_delivery", "Expected delivery", "date", { req: "SHOWN", saved: "pd" }),
        n("delivery_date", "Delivery date", "date", { req: "FINAL", rule: has("preauth_sent_at"), saved: "pd" }),
      ] }),
      n("signed_preauth", "Signed pre-auth form", "file", { req: "PREAUTH" }),
    ],
  },
  {
    id: "sec-clm-approvals", title: "Insurer decisions", desc: "What the insurer approved.", rule: and(IN, has("preauth_sent_at")), cols: 1,
    nodes: [
      n("insurer_claim_no", "Insurer claim no.", "text", { req: "PREAUTH_OK" }),
      n("initial_approval_group", "Pre-auth approval", "group", { cols: 4, kids: [
        n("preauth_number", "Pre-auth no.", "text", { req: "PREAUTH_OK" }),
        n("preauth_sent_at", "Sent on", "date_time", { ro: true }),
        n("initial_approved_amount", "Approved amount", "money", { req: "PREAUTH_OK" }),
        n("initial_approval_letter", "Approval letter", "file", { req: "PREAUTH_OK" }),
      ] }),
      n("enhancements", "Enhancements", "group_repeatable", { cols: 3, rule: has("initial_approved_amount"), kids: [
        n("requested_amount", "Extra amount asked", "money", { req: "ROW" }),
        n("reason", "Reason", "text", { req: "ROW" }),
        n("sent_at", "Asked on", "date_time", { req: "ROW" }),
        n("approved_amount", "Extra amount approved", "money"),
        n("letter", "Approval letter", "file"),
      ] }),
      n("final_approval_group", "Final approval", "group", { cols: 4, rule: has("final_sent_at"), kids: [
        n("final_sent_at", "Sent on", "date_time", { ro: true }),
        n("final_approved_amount", "Approved amount", "money", { req: "FINAL_OK" }),
        n("deduction_amount", "Not approved", "money", { bind: "calc.notApproved", ro: true, rule: has("final_approved_amount") }),
        n("deduction_reason", "Reason for deduction", "text", { rule: has("final_approved_amount") }),
        n("final_approval_letter", "Approval letter", "file", { req: "FINAL_OK" }),
      ] }),
    ],
  },
  {
    id: "sec-clm-discharge", title: "Discharge and final bill", desc: "What the final claim needs.", rule: and(IN, has("initial_approved_amount")), cols: 1, lock: "final_sent_at",
    nodes: [
      n("discharge_group", "Discharge", "group", { cols: 3, kids: [
        n("ip_number", "IP registration no.", "text", { req: "FINAL", bind: "encounters.ipNumber" }),
        n("discharge_date", "Discharge date and time", "date_time", { req: "FINAL" }),
        n("discharge_status", "Status at discharge", "select", { req: "FINAL", list: "dischargeStatus", def: "home" }),
      ] }),
      n("final_bill_group", "Final bill", "group", { cols: 3, kids: [
        n("final_bill_no", "Bill no.", "text", { req: "FINAL", bind: "invoice.number", ro: true }),
        n("final_bill_amount", "Bill amount", "money", { req: "FINAL", bind: "invoice.total", ro: true }),
        n("patient_share", "Patient share", "money", { bind: "invoice.selfPayShare", ro: true }),
      ] }),
      n("claim_documents", "Documents for the insurer", "table", { kids: [
        n("document", "Document", "select", { req: "ROW", list: "document" }),
        n("file", "File", "file", { req: "FINAL" }),
      ] }),
    ],
  },
  {
    id: "sec-clm-queries", title: "Insurer queries", desc: "Questions from the insurer and our replies.", rule: SENT, cols: 1,
    nodes: [
      n("claim_queries", "Queries", "group_repeatable", { cols: 3, kids: [
        n("round", "About", "select", { req: "ROW", list: "about" }),
        n("asked_on", "Asked on", "date", { req: "ROW" }),
        n("question", "What was asked", "textarea", { req: "ROW" }),
        n("reply", "Reply", "textarea"),
        n("replied_on", "Replied on", "date", { ro: true }),
        n("files", "Files", "file"),
      ] }),
    ],
  },
  {
    id: "sec-clm-courier", title: "Courier", desc: "Only when the insurer wants paper copies.", rule: and(IN, [{ key: "@needsHardCopy", op: "truthy" }], has("final_sent_at")), cols: 2,
    nodes: [
      n("courier_date", "Courier date", "date"),
      n("courier_tracking", "Tracking / POD no.", "text"),
    ],
  },
  {
    id: "sec-clm-result", title: "Payment summary", desc: "Read from the Payments tab. Nobody types money here.", rule: SENT, cols: 1,
    nodes: [
      n("us_result_group", "Insurer reply", "group", { cols: 3, rule: US, kids: [
        n("submitted_at", "Submitted on", "date_time", { ro: true }),
        n("us_insurer_claim_no", "Insurer claim no.", "text"),
        n("allowed_amount", "Approved", "money", { bind: "payments.approved", ro: true }),
        n("paid_amount", "Paid by insurer", "money", { bind: "payments.insurerPaid", ro: true }),
        n("patient_responsibility", "Patient share", "money", { bind: "payments.patientShare", ro: true }),
      ] }),
      n("settlement_group", "Settlement", "group", { cols: 3, rule: and(IN, has("final_sent_at")), kids: [
        n("payment_amount", "Bank transfer", "money", { bind: "payments.amount", ro: true }),
        n("payment_tds", "TDS", "money", { bind: "payments.tds", ro: true }),
        n("payment_deduction", "Other deduction", "money", { bind: "payments.deduction", ro: true }),
        n("payment_utr", "UTR", "text", { bind: "payments.utr", ro: true }),
        n("payment_date", "Received on", "date", { bind: "payments.date", ro: true }),
      ] }),
    ],
  },
  {
    id: "sec-clm-closure", title: "Closure", desc: "Why the claim was closed.", rule: [{ key: "@closed", op: "truthy" }], cols: 2,
    nodes: [
      n("closure_reason", "Reason", "select", { req: "CLOSED" }),
      n("closure_note", "Note", "textarea"),
    ],
  },
];

/** Every node (top level and children) with its parent key. */
export function allSpecNodes(): Array<{ node: SpecNode; parent?: SpecNode; section: SpecSection }> {
  const out: Array<{ node: SpecNode; parent?: SpecNode; section: SpecSection }> = [];
  for (const section of CLAIM_SPEC) for (const node of section.nodes) {
    out.push({ node, section });
    for (const kid of node.kids || []) out.push({ node: kid, parent: node, section });
  }
  return out;
}

// Child keys can repeat across groups (name, code, date); look them up with their parent.
export const specChild = (parentKey: string, childKey: string) => {
  for (const s of CLAIM_SPEC) for (const nd of s.nodes) if (nd.k === parentKey) return nd.kids?.find((c) => c.k === childKey);
  return undefined;
};
export const specNode = (key: string): SpecNode | undefined => {
  for (const s of CLAIM_SPEC) for (const nd of s.nodes) if (nd.k === key) return nd;
  return undefined;
};

const opts = (list?: string) => (list ? (CLAIM_LISTS[list] || []).map(([value, label], i) => ({ id: i + 1, label, value })) : undefined);

const subOf = (c: SpecNode) => ({
  id: c.k, name: c.l, inputType: c.t as any, ...(c.list ? { options: opts(c.list) } : {}),
  ...(c.rule ? { visibleWhen: c.rule } : {}), ...(c.bind ? { bindFrom: c.bind } : {}),
  ...(c.ro ? { alwaysReadOnly: true } : {}), ...(c.req ? { requiredAt: c.req } : {}),
  ...(c.def !== undefined ? { defaultValue: c.def } : {}),
  ...(c.t === "multiselect" ? { selectionMode: "multiple" as const } : {}),
});

/** Registry seeds for module "claim", built from CLAIM_SPEC. */
export function claimRegistrySeeds(): { sections: any[]; fields: any[] } {
  const sections: any[] = [];
  const fields: any[] = [];
  for (const s of CLAIM_SPEC) {
    sections.push({
      id: s.id, title: s.title, description: s.desc, module: "claim", source: "system", iconName: "layers",
      fieldKeys: s.nodes.map((x) => x.k), createdAt: 0,
      ...(s.rule ? { visibleWhen: s.rule } : {}), columns: s.cols,
      ...(s.collapsed ? { collapsedByDefault: s.collapsed } : {}), ...(s.lock ? { lockedBy: s.lock } : {}),
    });
    for (const nd of s.nodes) {
      const composite = nd.t === "group" || nd.t === "group_repeatable" || nd.t === "table";
      fields.push({
        key: nd.k, label: nd.l, module: "claim", sectionId: s.id, inputType: nd.t, showAlways: true,
        ...(nd.list ? { options: opts(nd.list) } : {}),
        ...(nd.t === "multiselect" ? { selectionMode: "multiple" } : {}),
        ...(nd.t === "group_repeatable" ? { compositeDisplayMode: "group" } : {}),
        ...(nd.t === "table" ? { compositeDisplayMode: "table" } : {}),
        ...(nd.display ? { compositeDisplayMode: nd.display } : {}),
        ...(composite ? { subFields: (nd.kids || []).map(subOf), ...(nd.cols ? { groupColumns: nd.cols } : {}), ...(nd.max ? { maxEntries: nd.max } : {}) } : {}),
        ...(nd.rule ? { visibleWhen: nd.rule } : {}), ...(nd.bind ? { bindFrom: nd.bind } : {}),
        ...(nd.ro ? { alwaysReadOnly: true } : {}), ...(nd.req ? { requiredAt: nd.req } : {}),
        ...(nd.help ? { tooltip: nd.help } : {}), ...(nd.def !== undefined ? { defaultValue: nd.def } : {}),
        ...(nd.empty ? { placeholder: nd.empty } : {}),
        ...(nd.lock ? { lockedBy: nd.lock } : {}),
      });
    }
  }
  return { sections, fields };
}
