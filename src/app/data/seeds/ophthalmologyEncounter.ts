/**
 * ophthalmologyEncounter.ts
 * Path: src/app/data/seeds/ophthalmologyEncounter.ts
 *
 * Idempotent seed definitions for the Ophthalmology Patient Encounter pipeline:
 * - Process templates ("Ophthalmology Encounter" + 7 visit-type templates)
 * - 15 Ophthalmology sections & all fields (module: "process", History fields on "client" shared into "process")
 * - Advance List 2 master lists (Drugs with ocular risk, ICD-10, CPT)
 */

import type {
  FieldDefinition,
  SectionDefinition,
  FieldOption,
  SubFieldConfig,
  ScopingRule,
  FieldPermissions,
  SectionPermissions,
} from "../../context/FieldRegistryContext";
import type { Process, Stage } from "../../../lib/useProcessStore";
import type { AdvanceListDefinition } from "../../../lib/advanceListStore";
import amslerGridImg from "../../../imports/ophtalmoogy charts/amsler_grid.png";
import anteriorSegmentImg from "../../../imports/ophtalmoogy charts/anterior_segment_ou.png";
import eom9GazeImg from "../../../imports/ophtalmoogy charts/eom_9gaze.png";
import externalLidsImg from "../../../imports/ophtalmoogy charts/external_lids_ou.png";
import fundusOdImg from "../../../imports/ophtalmoogy charts/fundus_template_od.png";
import fundusOsImg from "../../../imports/ophtalmoogy charts/fundus_template_os.png";
import gonioCrossImg from "../../../imports/ophtalmoogy charts/gonio_cross.png";

export const OPHTHO_SCOPING_RULES: ScopingRule[] = [
  { industryCategory: "Healthcare", industries: ["Ophthalmology"] },
];

export const OPHTHO_SECTION_PERMISSIONS: SectionPermissions = {
  canHide: true,
  canEdit: true,
  canAdd: false,
  canAddFields: true,
  canDelete: false,
};

export const OPHTHO_FIELD_PERMISSIONS: FieldPermissions = {
  canHide: true,
  canEdit: true,
  canAdd: false,
  canAddOptions: true,
  canDelete: false,
};

export const OPHTHO_VISIT_TEMPLATE_IDS = [
  "enc_comprehensive",
  "enc_glaucoma_fu",
  "enc_retina_fu",
  "enc_postop",
  "enc_acute",
  "enc_cl_fitting",
  "enc_pediatric",
] as const;

export const OPHTHO_MASTER_IDS = [
  "demo-patient-care-journey",
  "ophtho-encounter-master",
  "Patient Encounter",
  "Ophthalmology Encounter",
] as const;

export const ALL_OPHTHO_TEMPLATES: string[] = [
  ...OPHTHO_VISIT_TEMPLATE_IDS,
  ...OPHTHO_MASTER_IDS,
];

// ─────────────────────────────────────────────────────────────
// 1. Pipeline Stages & Visit-Type Templates
// ─────────────────────────────────────────────────────────────

const ACTIVE_STAGE_SPECS: Array<{ id: string; name: string; color: string }> = [
  { id: "scheduled", name: "Scheduled", color: "#64748B" },
  { id: "checked_in", name: "Checked in", color: "#06B6D4" },
  { id: "intake", name: "Intake & History", color: "#3B82F6" },
  { id: "pretesting", name: "Pre-testing", color: "#6366F1" },
  { id: "refraction", name: "Refraction", color: "#8B5CF6" },
  { id: "dilation", name: "Dilation", color: "#EC4899" },
  { id: "doctor_exam", name: "Doctor Exam", color: "#F59E0B" },
  { id: "assessment_orders", name: "Assessment & Orders", color: "#EA580C" },
  { id: "signoff", name: "Sign-off", color: "#14B8A6" },
  { id: "checkout", name: "Checkout", color: "#10B981" },
  { id: "completed", name: "Completed", color: "#16A34A" },
];

/**
 * Expands a starting stage ID (e.g. "pretesting") into itself plus all
 * subsequent active stages (both IDs and names) so validation blocks at that
 * stage and every later stage.
 */
function stagesFrom(startId: string): string[] {
  const idx = ACTIVE_STAGE_SPECS.findIndex((s) => s.id === startId);
  if (idx === -1) return [startId];
  const slice = ACTIVE_STAGE_SPECS.slice(idx);
  return Array.from(new Set(slice.flatMap((s) => [s.id, s.name])));
}

export function buildOphthoStages(): Stage[] {
  const active: Stage[] = ACTIVE_STAGE_SPECS.map((s, idx) => ({
    id: s.id,
    name: s.name,
    description: `${s.name} stage`,
    status: "active",
    color: s.color,
    isInitial: idx === 0,
    isFinal: idx === ACTIVE_STAGE_SPECS.length - 1,
    isFinalStage: idx === ACTIVE_STAGE_SPECS.length - 1,
    stagePosition:
      idx === 0 ? "initial" : idx === ACTIVE_STAGE_SPECS.length - 1 ? "final" : "intermediate",
    stageCategory: idx === ACTIVE_STAGE_SPECS.length - 1 ? "success" : "in_progress",
  }));

  const terminalLost: Stage[] = [
    {
      id: "no_show",
      name: "No-show",
      description: "Patient did not arrive for scheduled encounter",
      status: "active",
      color: "#EF4444",
      isFinal: true,
      isFinalStage: true,
      stagePosition: "final",
      stageCategory: "lost",
    },
    {
      id: "cancelled",
      name: "Cancelled",
      description: "Encounter was cancelled",
      status: "active",
      color: "#94A3B8",
      isFinal: true,
      isFinalStage: true,
      stagePosition: "final",
      stageCategory: "lost",
    },
  ];

  return [...active, ...terminalLost];
}

const VISIT_TEMPLATE_META: Array<{ id: string; name: string; description: string }> = [
  {
    id: "ophtho-encounter-master",
    name: "Ophthalmology Encounter",
    description: "Master ophthalmology clinical encounter pipeline",
  },
  {
    id: "enc_comprehensive",
    name: "Comprehensive eye exam (new / established)",
    description: "Full comprehensive ophthalmology exam workflow",
  },
  {
    id: "enc_glaucoma_fu",
    name: "Glaucoma follow-up",
    description: "Focused glaucoma IOP, fields, gonioscopy, and optic disc follow-up",
  },
  {
    id: "enc_retina_fu",
    name: "Retina / diabetic eye follow-up",
    description: "Retina and diabetic retinopathy follow-up workflow",
  },
  {
    id: "enc_postop",
    name: "Post-op visit",
    description: "Post-operative ophthalmology follow-up visit",
  },
  {
    id: "enc_acute",
    name: "Acute / red eye / problem visit",
    description: "Urgent / acute ocular problem visit",
  },
  {
    id: "enc_cl_fitting",
    name: "Contact lens fitting",
    description: "Contact lens evaluation, keratometry, and Rx fitting",
  },
  {
    id: "enc_pediatric",
    name: "Pediatric eye exam",
    description: "Pediatric ophthalmology and motility evaluation",
  },
];

export const OPHTHO_PROCESS_TEMPLATES: Process[] = VISIT_TEMPLATE_META.map((meta) => ({
  id: meta.id,
  name: meta.name,
  description: meta.description,
  assignedToUserId: 1,
  entityType: "client",
  source: "system",
  aiSettings: {
    platform: "OpenAI - GPT-4o",
    voiceSpeed: 1.0,
    voice: "Ava",
    tone: "Professional",
    style: "Balanced",
  },
  scopingRules: OPHTHO_SCOPING_RULES,
  stages: buildOphthoStages(),
  createdAt: "2026-01-01",
}));

// ─────────────────────────────────────────────────────────────
// 2. Shared Value Lists & Helpers
// ─────────────────────────────────────────────────────────────

const opts = (values: string[], defaultFirst = false): FieldOption[] =>
  values.map((v, idx) => ({
    id: idx + 1,
    label: v,
    value: v,
    valueType: "text",
    ...(defaultFirst && idx === 0 ? { isDefault: true } : {}),
  }));

const OPTS_EYE = opts(["OD", "OS"]);
const OPTS_EYE_OU = opts(["OD", "OS", "OU"]);
const OPTS_VA_VALUES = opts([
  "20/10", "20/15", "20/20", "20/25", "20/30", "20/40", "20/50", "20/60",
  "20/70", "20/80", "20/100", "20/200", "20/400", "CF", "HM", "LP", "NLP",
  "NI (no improvement)", "Not tested",
]);
const OPTS_NEAR_VA = opts([
  "J1+", "J1", "J2", "J3", "J5", "J7", "J10", "J16",
  "N5", "N6", "N8", "N10", "N12", "N18", "N24",
]);
const OPTS_GRADE = opts(["None", "Trace", "1+", "2+", "3+", "4+"]);
const OPTS_FREQUENCY = opts(["QD", "BID", "TID", "QID", "QHS", "q1h", "q2h", "PRN", "As directed"]);

const OPTS_VISIT_TYPES = opts([
  "New comprehensive",
  "Established comprehensive",
  "Intermediate",
  "Problem-focused",
  "Glaucoma follow-up",
  "Retina follow-up",
  "Diabetic eye screen",
  "Post-op",
  "Acute / red eye",
  "Contact lens fitting",
  "Pediatric",
]);

const OPTS_IMAGING_TESTS = opts([
  "OCT macula",
  "OCT RNFL / optic nerve",
  "OCT angiography",
  "Fundus photo",
  "Fluorescein angiography",
  "ICG angiography",
  "Visual field 24-2",
  "Visual field 10-2",
  "Visual field 30-2",
  "Corneal topography",
  "A-scan / IOL biometry",
  "B-scan ultrasound",
  "Specular microscopy",
  "Schirmer",
  "Meibography",
]);

const OPTS_HPI_ASSOCIATED = opts([
  "Redness", "Discharge", "Tearing", "Photophobia", "Flashes",
  "Floaters", "Curtain / shadow", "Halos", "Diplopia", "Headache",
]);

type OphthoFieldSeed = Omit<FieldDefinition, "id" | "source" | "createdAt">;

const makeProcField = (
  key: string,
  label: string,
  inputType: FieldDefinition["inputType"],
  extra: Partial<OphthoFieldSeed> = {}
): OphthoFieldSeed => ({
  key,
  label,
  module: "process",
  createdIn: "admin",
  inputType,
  contactCategories: ["Patient"],
  scopingRules: OPHTHO_SCOPING_RULES,
  permissions: OPHTHO_FIELD_PERMISSIONS,
  processIds: ALL_OPHTHO_TEMPLATES,
  tooltip: extra.tooltip || `${label} for the patient encounter`,
  ...extra,
});

const makeEyeTableField = (
  key: string,
  label: string,
  columns: SubFieldConfig[],
  extra: Partial<OphthoFieldSeed> & { allowOU?: boolean } = {}
): OphthoFieldSeed => {
  const { allowOU, ...rest } = extra;
  const eyeCol: SubFieldConfig = {
    id: "eye",
    name: "Eye",
    inputType: "list_select",
    selectionMode: "single",
    options: allowOU ? OPTS_EYE_OU : OPTS_EYE,
  };
  return makeProcField(key, label, "table", {
    primaryColumnId: "eye",
    minEntries: 2,
    maxEntries: allowOU ? 3 : 2,
    // TODO(ophtho): TableInputRenderer does not pre-fill OD/OS rows on new records from defaultValue
    defaultValue: [{ id: "row_od", eye: "OD" }, { id: "row_os", eye: "OS" }],
    subFields: [eyeCol, ...columns],
    ...rest,
  });
};

const makeStructureGroup = (
  key: string,
  label: string,
  findings: string[],
  extraSubFields: SubFieldConfig[] = [],
  extra: Partial<OphthoFieldSeed> = {}
): OphthoFieldSeed => {
  const findingOpts = opts(findings, true);
  return makeProcField(key, label, "group", {
    compositeDisplayMode: "group",
    subFields: [
      { id: "od_findings", name: "OD Findings", inputType: "multiselect", selectionMode: "multiple", allowCustomOptions: true, options: findingOpts },
      { id: "od_grade", name: "OD Grade", inputType: "list_select", selectionMode: "single", options: OPTS_GRADE },
      { id: "os_findings", name: "OS Findings", inputType: "multiselect", selectionMode: "multiple", allowCustomOptions: true, options: findingOpts },
      { id: "os_grade", name: "OS Grade", inputType: "list_select", selectionMode: "single", options: OPTS_GRADE },
      ...extraSubFields,
      { id: "notes", name: "Notes", inputType: "textarea" },
    ],
    ...extra,
  });
};

// ─────────────────────────────────────────────────────────────
// 3. Advance List 2 Master Lists (Drug, ICD-10, CPT)
// ─────────────────────────────────────────────────────────────

export const OPHTHO_ADVANCE_LISTS: AdvanceListDefinition[] = [
  {
    id: "adv_list_ophtho_drugs",
    name: "Ophthalmology Drug Master",
    description: "Ophthalmic and systemic medications with ocular risk flags",
    columns: [
      { id: "drug_name", name: "Drug Name", type: "string", isPrimary: true, isEditable: false, isDisable: false },
      { id: "drug_class", name: "Drug Class", type: "string", isPrimary: false, isEditable: false, isDisable: false },
      { id: "ocular_risk", name: "Ocular Risk", type: "string", isPrimary: false, isEditable: false, isDisable: true },
    ],
    rows: [
      { id: "drug_1", label: "Hydroxychloroquine", values: { drug_name: "Hydroxychloroquine", drug_class: "Antimalarial / DMARD", ocular_risk: "High (Retinal toxicity)" } },
      { id: "drug_2", label: "Systemic steroids", values: { drug_name: "Systemic steroids", drug_class: "Corticosteroid", ocular_risk: "High (IOP / Cataract)" } },
      { id: "drug_3", label: "Tamsulosin", values: { drug_name: "Tamsulosin", drug_class: "Alpha-1 blocker", ocular_risk: "High (IFIS)" } },
      { id: "drug_4", label: "Amiodarone", values: { drug_name: "Amiodarone", drug_class: "Antiarrhythmic", ocular_risk: "High (Verticillata / Optic neuropathy)" } },
      { id: "drug_5", label: "Ethambutol", values: { drug_name: "Ethambutol", drug_class: "Antimycobacterial", ocular_risk: "High (Optic neuritis)" } },
      { id: "drug_6", label: "Topiramate", values: { drug_name: "Topiramate", drug_class: "Anticonvulsant", ocular_risk: "High (Angle-closure)" } },
      { id: "drug_7", label: "Latanoprost 0.005%", values: { drug_name: "Latanoprost 0.005%", drug_class: "Prostaglandin analog", ocular_risk: "None" } },
      { id: "drug_8", label: "Timolol 0.5%", values: { drug_name: "Timolol 0.5%", drug_class: "Beta-blocker", ocular_risk: "None" } },
      { id: "drug_9", label: "Brimonidine 0.2%", values: { drug_name: "Brimonidine 0.2%", drug_class: "Alpha-2 agonist", ocular_risk: "None" } },
      { id: "drug_10", label: "Prednisolone acetate 1%", values: { drug_name: "Prednisolone acetate 1%", drug_class: "Topical steroid", ocular_risk: "Monitor IOP" } },
      { id: "drug_11", label: "Moxifloxacin 0.5%", values: { drug_name: "Moxifloxacin 0.5%", drug_class: "Fluoroquinolone", ocular_risk: "None" } },
      { id: "drug_12", label: "Artificial tears (PF)", values: { drug_name: "Artificial tears (PF)", drug_class: "Lubricant", ocular_risk: "None" } },
    ],
  },
  {
    id: "adv_list_ophtho_icd10",
    name: "Ophthalmology ICD-10 Diagnoses",
    description: "Common ophthalmology ICD-10 diagnosis codes",
    columns: [
      { id: "code", name: "ICD-10 Code", type: "string", isPrimary: true, isEditable: false, isDisable: false },
      { id: "description", name: "Description", type: "string", isPrimary: false, isEditable: false, isDisable: false },
      { id: "laterality_required", name: "Laterality Required", type: "string", isPrimary: false, isEditable: false, isDisable: true },
    ],
    rows: [
      { id: "icd_1", label: "H52.13", values: { code: "H52.13", description: "Myopia, bilateral", laterality_required: "Yes" } },
      { id: "icd_2", label: "H52.4", values: { code: "H52.4", description: "Presbyopia", laterality_required: "No" } },
      { id: "icd_3", label: "H25.13", values: { code: "H25.13", description: "Age-related nuclear cataract, bilateral", laterality_required: "Yes" } },
      { id: "icd_4", label: "H40.1130", values: { code: "H40.1130", description: "Primary open-angle glaucoma, bilateral, stage unspecified", laterality_required: "Yes" } },
      { id: "icd_5", label: "H40.003", values: { code: "H40.003", description: "Preglaucoma, unspecified, bilateral", laterality_required: "Yes" } },
      { id: "icd_6", label: "E11.319", values: { code: "E11.319", description: "Type 2 diabetes with unspecified diabetic retinopathy without macular edema", laterality_required: "No" } },
      { id: "icd_7", label: "H35.30", values: { code: "H35.30", description: "Unspecified macular degeneration", laterality_required: "Yes" } },
      { id: "icd_8", label: "H04.123", values: { code: "H04.123", description: "Dry eye syndrome of bilateral lacrimal glands", laterality_required: "Yes" } },
      { id: "icd_9", label: "H10.9", values: { code: "H10.9", description: "Unspecified conjunctivitis", laterality_required: "Yes" } },
    ],
  },
  {
    id: "adv_list_ophtho_cpt",
    name: "Ophthalmology CPT Codes",
    description: "Ophthalmology visit, E/M, and diagnostic procedure CPT codes",
    columns: [
      { id: "code", name: "CPT Code", type: "string", isPrimary: true, isEditable: false, isDisable: false },
      { id: "description", name: "Description", type: "string", isPrimary: false, isEditable: false, isDisable: false },
    ],
    // TODO(ophtho): billing team to verify code list
    rows: [
      { id: "cpt_92002", label: "92002", values: { code: "92002", description: "Ophthalmological services: medical exam & evaluation, intermediate, new patient" } },
      { id: "cpt_92004", label: "92004", values: { code: "92004", description: "Ophthalmological services: medical exam & evaluation, comprehensive, new patient" } },
      { id: "cpt_92012", label: "92012", values: { code: "92012", description: "Ophthalmological services: medical exam & evaluation, intermediate, established patient" } },
      { id: "cpt_92014", label: "92014", values: { code: "92014", description: "Ophthalmological services: medical exam & evaluation, comprehensive, established patient" } },
      { id: "cpt_99202", label: "99202", values: { code: "99202", description: "Office or other outpatient visit, new patient, straightforward" } },
      { id: "cpt_99203", label: "99203", values: { code: "99203", description: "Office or other outpatient visit, new patient, low MDM" } },
      { id: "cpt_99204", label: "99204", values: { code: "99204", description: "Office or other outpatient visit, new patient, moderate MDM" } },
      { id: "cpt_99205", label: "99205", values: { code: "99205", description: "Office or other outpatient visit, new patient, high MDM" } },
      { id: "cpt_99212", label: "99212", values: { code: "99212", description: "Office or other outpatient visit, established patient, straightforward" } },
      { id: "cpt_99213", label: "99213", values: { code: "99213", description: "Office or other outpatient visit, established patient, low MDM" } },
      { id: "cpt_99214", label: "99214", values: { code: "99214", description: "Office or other outpatient visit, established patient, moderate MDM" } },
      { id: "cpt_99215", label: "99215", values: { code: "99215", description: "Office or other outpatient visit, established patient, high MDM" } },
      { id: "cpt_92015", label: "92015", values: { code: "92015", description: "Determination of refractive state" } },
      { id: "cpt_92133", label: "92133", values: { code: "92133", description: "Scanning computerized ophthalmic diagnostic imaging, optic nerve" } },
      { id: "cpt_92134", label: "92134", values: { code: "92134", description: "Scanning computerized ophthalmic diagnostic imaging, retina" } },
      { id: "cpt_92250", label: "92250", values: { code: "92250", description: "Fundus photography with interpretation and report" } },
      { id: "cpt_92083", label: "92083", values: { code: "92083", description: "Visual field examination, extended" } },
      { id: "cpt_92020", label: "92020", values: { code: "92020", description: "Gonioscopy (separate procedure)" } },
      { id: "cpt_76514", label: "76514", values: { code: "76514", description: "Ophthalmic ultrasound, diagnostic; corneal pachymetry" } },
      { id: "cpt_92310", label: "92310", values: { code: "92310", description: "Prescription of optical and physical characteristics of contact lens" } },
    ],
  },
];

// ─────────────────────────────────────────────────────────────
// 4. Ophthalmology Field Seeds
// ─────────────────────────────────────────────────────────────

export const OPHTHO_PROCESS_FIELDS: OphthoFieldSeed[] = [
  // Section 1: Encounter Details
  makeProcField("enc_appointment", "Appointment", "crm_bind", {
    crmBindConfig: { sourceModule: "appointment", displayField: "title", secondaryDisplayField: "date", selectionMode: "single" },
    tooltip: "Select the patient's scheduled appointment linked to this encounter",
  }),
  makeProcField("enc_visit_type", "Visit type", "new_list", {
    newListConfig: { sourceMode: "manual", selectionMode: "single", allowSearch: true },
    options: OPTS_VISIT_TYPES,
    required: true,
    requiredStages: stagesFrom("checked_in"),
  }),
  makeProcField("enc_datetime", "Encounter date & time", "date_time", {
    dateConfig: { capture: "both" },
    defaultValue: { mode: "today" },
    required: true,
    requiredStages: stagesFrom("checked_in"),
  }),
  makeProcField("enc_provider", "Provider", "crm_bind", {
    crmBindConfig: { sourceModule: "teamMember", displayField: "name", selectionMode: "single" },
    required: true,
    requiredStages: stagesFrom("checked_in"),
  }),
  makeProcField("enc_technician", "Technician", "crm_bind", {
    crmBindConfig: { sourceModule: "teamMember", displayField: "name", selectionMode: "single" },
    required: true,
    requiredStages: stagesFrom("pretesting"),
  }),
  makeProcField("enc_scribe", "Scribe", "crm_bind", {
    crmBindConfig: { sourceModule: "teamMember", displayField: "name", selectionMode: "single" },
  }),
  makeProcField("enc_location", "Location / room", "list_select", {
    selectionMode: "single",
    allowCustomOptions: true,
    options: opts(["Exam room 1", "Exam room 2", "Imaging room", "Procedure room"]),
  }),
  makeProcField("enc_referring_provider", "Referring provider", "group", {
    compositeDisplayMode: "group",
    subFields: [
      { id: "name", name: "Name", inputType: "text" },
      { id: "npi", name: "NPI", inputType: "text" },
      { id: "phone", name: "Phone", inputType: "tel" },
      { id: "email", name: "Email", inputType: "email" },
    ],
  }),
  makeProcField("enc_status", "Encounter status", "list_select", {
    selectionMode: "single",
    options: opts(["Draft", "Ready for review", "Signed", "Amended", "Locked"], true),
    defaultValue: "Draft",
    required: true,
    requiredStages: stagesFrom("checked_in"),
  }),

  // Section 2: Chief Complaint & HPI
  makeProcField("cc_text", "Chief complaint", "text", {
    textConfig: { textMode: "paragraph", maxChars: 1000 },
    placeholder: "In the patient's words",
    required: true,
    requiredStages: stagesFrom("intake"),
  }),
  makeProcField("cc_quick_picks", "Complaint quick picks", "list_select", {
    selectionMode: "multiple",
    options: opts([
      "Blurry vision", "Red eye", "Eye pain", "Itching", "Dryness",
      "Flashes / floaters", "Double vision", "Headache", "Glasses check", "Routine exam",
    ]),
  }),
  makeProcField("hpi_eye", "Eye affected", "list_select", {
    selectionMode: "single",
    options: OPTS_EYE_OU,
    required: true,
    requiredStages: stagesFrom("intake"),
  }),
  makeProcField("hpi_onset", "Onset", "list_select", {
    selectionMode: "single",
    options: opts(["Sudden", "Gradual", "Intermittent"]),
  }),
  makeProcField("hpi_duration", "Duration", "group", {
    compositeDisplayMode: "group",
    subFields: [
      { id: "value", name: "Value", inputType: "number", numberConfig: { numberMode: "integer", min: 0 } },
      { id: "unit", name: "Unit", inputType: "list_select", selectionMode: "single", options: opts(["Hours", "Days", "Weeks", "Months", "Years"]) },
    ],
  }),
  makeProcField("hpi_severity", "Severity 0–10", "number", {
    numberConfig: { numberMode: "integer", min: 0, max: 10 },
  }),
  makeProcField("hpi_quality", "Quality", "list_select", {
    selectionMode: "multiple",
    options: opts(["Blur", "Haze", "Glare", "Distortion", "Burning", "Gritty", "Sharp", "Aching"]),
  }),
  makeProcField("hpi_timing", "Timing", "textarea", { textConfig: { maxChars: 500 } }),
  makeProcField("hpi_context", "Context", "textarea", { textConfig: { maxChars: 500 } }),
  makeProcField("hpi_modifying", "Modifying factors", "textarea", { textConfig: { maxChars: 500 } }),
  makeProcField("hpi_associated", "Associated symptoms", "list_select", {
    selectionMode: "multiple",
    options: OPTS_HPI_ASSOCIATED,
  }),
  makeProcField("hpi_denies", "Pertinent negatives", "list_select", {
    selectionMode: "multiple",
    options: OPTS_HPI_ASSOCIATED,
  }),

  // Section 3: History Review (hx_reviewed stays module: "process")
  makeProcField("hx_reviewed", "History reviewed today", "yes_no", {
    defaultValue: false,
    required: true,
    requiredStages: stagesFrom("intake"),
  }),

  // Section 4: Visual Acuity
  makeProcField("va_chart", "Chart", "list_select", {
    selectionMode: "single",
    options: opts(["Snellen", "ETDRS", "LogMAR", "Tumbling E", "Lea symbols", "Allen pictures"], true),
    defaultValue: "Snellen",
    required: true,
    requiredStages: stagesFrom("pretesting"),
  }),
  makeProcField("va_distance", "Test distance", "list_select", {
    selectionMode: "single",
    options: opts(["20 ft", "6 m", "4 m", "3 m"], true),
    defaultValue: "20 ft",
  }),
  makeEyeTableField(
    "va_table",
    "Visual acuity",
    [
      { id: "dist_sc", name: "Dist sc", inputType: "list_select", selectionMode: "single", options: OPTS_VA_VALUES },
      { id: "dist_cc", name: "Dist cc", inputType: "list_select", selectionMode: "single", options: OPTS_VA_VALUES },
      { id: "pinhole", name: "Pinhole", inputType: "list_select", selectionMode: "single", options: OPTS_VA_VALUES },
      { id: "near_cc", name: "Near cc", inputType: "list_select", selectionMode: "single", options: OPTS_NEAR_VA },
      { id: "partial_letters", name: "Partial letters", inputType: "number", numberConfig: { numberMode: "integer", min: -5, max: 5 } },
      { id: "cf_distance_ft", name: "CF distance (ft)", inputType: "number" },
    ],
    { allowOU: true, required: true, requiredStages: stagesFrom("pretesting") }
  ),
  makeEyeTableField("va_glare", "Glare / contrast", [
    { id: "glare_va", name: "Glare VA", inputType: "list_select", selectionMode: "single", options: OPTS_VA_VALUES },
    { id: "contrast_log_cs", name: "Contrast (log CS)", inputType: "number", numberConfig: { numberMode: "single", min: 0, max: 2.5 } },
  ]),

  // Section 5: Pre-tests
  makeEyeTableField(
    "iop_table",
    "IOP",
    [
      { id: "iop_mmhg", name: "IOP (mmHg)", inputType: "number", numberConfig: { numberMode: "integer", min: 0, max: 80 } },
      { id: "method", name: "Method", inputType: "list_select", selectionMode: "single", options: opts(["Goldmann applanation", "Tono-Pen", "iCare rebound", "Non-contact", "Perkins", "Palpation"]) },
      { id: "time", name: "Time", inputType: "time", dateConfig: { timeFormat: "24h" } },
    ],
    { required: true, requiredStages: stagesFrom("pretesting") }
  ),
  makeEyeTableField(
    "pupils_table",
    "Pupils",
    [
      { id: "size_light_mm", name: "Light (mm)", inputType: "number", numberConfig: { numberMode: "single", min: 1, max: 9 } },
      { id: "size_dark_mm", name: "Dark (mm)", inputType: "number", numberConfig: { numberMode: "single", min: 1, max: 9 } },
      { id: "reaction", name: "Reaction", inputType: "list_select", selectionMode: "single", options: opts(["Brisk", "Sluggish", "Non-reactive"]) },
      { id: "shape", name: "Shape", inputType: "list_select", selectionMode: "single", options: opts(["Round", "Irregular", "Peaked"]) },
      { id: "apd", name: "APD", inputType: "list_select", selectionMode: "single", options: opts(["None", "Trace", "1+", "2+", "3+", "4+", "Reverse"]) },
    ],
    { required: true, requiredStages: stagesFrom("pretesting") }
  ),
  makeProcField("eom", "EOM / motility", "group", {
    compositeDisplayMode: "group",
    processIds: ["enc_comprehensive", "enc_pediatric", "enc_acute"],
    subFields: [
      { id: "status", name: "Status", inputType: "list_select", selectionMode: "single", options: opts(["Full", "Restricted", "Overaction"]) },
      { id: "nystagmus", name: "Nystagmus", inputType: "yes_no" },
      { id: "notes", name: "Notes", inputType: "text" },
    ],
  }),
  makeProcField("eom_chart", "EOM 9-gaze chart", "chart", {
    chartConfig: { chartType: "image", imageUrl: eom9GazeImg },
    processIds: ["enc_comprehensive", "enc_pediatric", "enc_acute"],
    tooltip: "Annotate extraocular motility findings on the 9-gaze grid",
  }),
  makeProcField("cover_test", "Cover test", "table", {
    processIds: ["enc_comprehensive", "enc_pediatric"],
    subFields: [
      { id: "distance", name: "Distance", inputType: "list_select", selectionMode: "single", options: opts(["Distance", "Near"]) },
      { id: "deviation", name: "Deviation", inputType: "list_select", selectionMode: "single", options: opts(["Ortho", "Esophoria", "Exophoria", "Hyperphoria", "Esotropia", "Exotropia", "Hypertropia"]) },
      { id: "prism_diopters", name: "Prism (PD)", inputType: "number", numberConfig: { numberMode: "single", min: 0, max: 60 } },
    ],
  }),
  makeEyeTableField(
    "cvf_table",
    "Confrontation visual field",
    [
      { id: "result", name: "Result", inputType: "list_select", selectionMode: "single", options: opts(["Full to count fingers", "Defect"]) },
      { id: "defect_quadrants", name: "Defect quadrants", inputType: "multiselect", selectionMode: "multiple", options: opts(["Superotemporal", "Superonasal", "Inferotemporal", "Inferonasal"]) },
    ],
    { processIds: ["enc_comprehensive", "enc_glaucoma_fu", "enc_acute"] }
  ),
  makeEyeTableField(
    "color_vision",
    "Color vision",
    [
      { id: "test", name: "Test", inputType: "list_select", selectionMode: "single", options: opts(["Ishihara", "HRR", "Farnsworth D-15"]) },
      { id: "correct", name: "Correct", inputType: "number", numberConfig: { numberMode: "integer" } },
      { id: "total", name: "Total", inputType: "number", numberConfig: { numberMode: "integer" } },
    ],
    { processIds: ["enc_comprehensive", "enc_pediatric"] }
  ),
  makeProcField("stereopsis", "Stereopsis", "list_select", {
    selectionMode: "single",
    options: opts(["20", "40", "60", "100", "200", "400", "800", "Nil"]),
    processIds: ["enc_comprehensive", "enc_pediatric"],
  }),
  makeEyeTableField(
    "amsler_table",
    "Amsler grid",
    [{ id: "result", name: "Result", inputType: "list_select", selectionMode: "single", options: opts(["Normal", "Distortion", "Scotoma"]) }],
    { processIds: ["enc_comprehensive", "enc_retina_fu"] }
  ),
  makeProcField("amsler_chart", "Amsler grid drawing", "chart", {
    chartConfig: { chartType: "image", imageUrl: amslerGridImg },
    processIds: ["enc_comprehensive", "enc_retina_fu"],
    tooltip: "Mark central scotomas or metamorphopsia on the Amsler grid",
  }),
  makeEyeTableField(
    "pachymetry",
    "Pachymetry",
    [{ id: "cct_um", name: "CCT (µm)", inputType: "number", numberConfig: { numberMode: "integer", min: 350, max: 750 } }],
    { processIds: ["enc_glaucoma_fu", "enc_comprehensive"] }
  ),

  // Section 6: Refraction & Keratometry
  makeProcField("rx_cyl_notation", "Cylinder notation", "list_select", {
    selectionMode: "single",
    options: opts(["Minus cyl", "Plus cyl"], true),
    defaultValue: "Minus cyl",
    processIds: ["enc_comprehensive", "enc_cl_fitting", "enc_pediatric", "enc_postop"],
  }),
  // TODO(ophtho): add 0.25 D step validation to numberConfig for sphere, cylinder, and add
  makeProcField("rx_table", "Refraction", "table", {
    minEntries: 0,
    maxEntries: 12,
    primaryColumnId: "type",
    required: true,
    requiredStages: stagesFrom("refraction"),
    processIds: ["enc_comprehensive", "enc_cl_fitting", "enc_pediatric", "enc_postop"],
    subFields: [
      { id: "type", name: "Type", inputType: "list_select", selectionMode: "single", options: opts(["Lensometry", "Autorefraction", "Retinoscopy", "Manifest", "Cycloplegic", "Final Rx"]) },
      { id: "eye", name: "Eye", inputType: "list_select", selectionMode: "single", options: OPTS_EYE },
      { id: "sphere", name: "Sphere", inputType: "number", numberConfig: { numberMode: "single", min: -25, max: 25 } },
      { id: "cylinder", name: "Cylinder", inputType: "number", numberConfig: { numberMode: "single", min: -10, max: 10 } },
      { id: "axis", name: "Axis", inputType: "number", numberConfig: { numberMode: "integer", min: 1, max: 180 } },
      { id: "add", name: "Add", inputType: "number", numberConfig: { numberMode: "single", min: 0.75, max: 3.5 } },
      { id: "prism", name: "Prism", inputType: "number", numberConfig: { numberMode: "single", min: 0, max: 20 } },
      { id: "prism_base", name: "Prism base", inputType: "list_select", selectionMode: "single", options: opts(["BU", "BD", "BI", "BO"]) },
      { id: "bcva", name: "BCVA", inputType: "list_select", selectionMode: "single", options: OPTS_VA_VALUES },
    ],
  }),
  makeProcField("rx_pd", "PD & vertex", "group", {
    compositeDisplayMode: "group",
    processIds: ["enc_comprehensive", "enc_cl_fitting", "enc_pediatric", "enc_postop"],
    subFields: [
      { id: "pd_distance_mm", name: "PD distance (mm)", inputType: "number", numberConfig: { numberMode: "single", min: 45, max: 80 } },
      { id: "pd_near_mm", name: "PD near (mm)", inputType: "number", numberConfig: { numberMode: "single", min: 40, max: 78 } },
      { id: "vertex_mm", name: "Vertex (mm)", inputType: "number", numberConfig: { numberMode: "single", min: 8, max: 16 } },
    ],
  }),
  makeProcField("rx_cycloplegic", "Cycloplegic agent", "group", {
    compositeDisplayMode: "group",
    processIds: ["enc_comprehensive", "enc_cl_fitting", "enc_pediatric", "enc_postop"],
    subFields: [
      { id: "agent", name: "Agent", inputType: "list_select", selectionMode: "single", options: opts(["Cyclopentolate 1%", "Atropine 1%", "Tropicamide 1%"]) },
      { id: "time", name: "Time", inputType: "time" },
    ],
  }),
  makeEyeTableField(
    "keratometry",
    "Keratometry",
    [
      { id: "k1", name: "K1", inputType: "number", numberConfig: { numberMode: "single", min: 36, max: 52 } },
      { id: "k2", name: "K2", inputType: "number", numberConfig: { numberMode: "single", min: 36, max: 52 } },
      { id: "k_axis", name: "Axis", inputType: "number", numberConfig: { numberMode: "integer", min: 1, max: 180 } },
      { id: "mires", name: "Mires", inputType: "list_select", selectionMode: "single", options: opts(["Clear", "Irregular"]) },
    ],
    { processIds: ["enc_comprehensive", "enc_cl_fitting", "enc_pediatric", "enc_postop"] }
  ),
  makeProcField("rx_lens_reco", "Lens recommendation", "list_select", {
    selectionMode: "multiple",
    options: opts(["Single vision", "Bifocal", "Progressive", "Reading", "Computer", "Anti-reflective", "Blue filter", "Photochromic", "Polycarbonate", "High index"]),
    processIds: ["enc_comprehensive", "enc_cl_fitting", "enc_pediatric", "enc_postop"],
  }),
  makeProcField("rx_expiry", "Rx expiry", "date", {
    defaultValue: { mode: "today", offsetDays: 365 },
    required: true,
    requiredStages: stagesFrom("assessment_orders"),
    processIds: ["enc_comprehensive", "enc_cl_fitting", "enc_pediatric", "enc_postop"],
  }),

  // Section 7: Dilation
  makeProcField("dil_status", "Dilated", "list_select", {
    selectionMode: "single",
    options: opts(["Yes", "No", "Declined"]),
    required: true,
    requiredStages: stagesFrom("dilation"),
    processIds: ["enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_pediatric", "enc_acute"],
  }),
  makeProcField("dil_reason", "Reason not dilated", "text", {
    textConfig: { textMode: "short" },
    processIds: ["enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_pediatric", "enc_acute"],
  }),
  makeProcField("dil_drops", "Dilating drops", "table", {
    processIds: ["enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_pediatric", "enc_acute"],
    subFields: [
      { id: "drug", name: "Drug", inputType: "list_select", selectionMode: "single", options: opts(["Tropicamide 0.5%", "Tropicamide 1%", "Phenylephrine 2.5%", "Phenylephrine 10%", "Cyclopentolate 1%"]) },
      { id: "eye", name: "Eye", inputType: "list_select", selectionMode: "single", options: OPTS_EYE_OU },
      { id: "time", name: "Time", inputType: "time" },
      { id: "given_by", name: "Given by", inputType: "crm_bind", crmBindConfig: { sourceModule: "teamMember", displayField: "name", selectionMode: "single" } },
    ],
  }),

  // Section 8: Slit Lamp Exam
  makeProcField("sle_normal_ou", "Normal OU", "yes_no", {
    defaultValue: false,
    tooltip: "Marks every structure normal; record only what's abnormal",
  }),
  makeStructureGroup("sle_lids", "Lids & lashes", ["Normal", "Blepharitis", "MGD", "Chalazion", "Hordeolum", "Ptosis", "Dermatochalasis", "Ectropion", "Entropion", "Trichiasis", "Lesion"], [], {
    required: true,
    requiredStages: stagesFrom("doctor_exam"),
  }),
  makeStructureGroup("sle_conjunctiva", "Conjunctiva / sclera", ["White & quiet", "Injection", "Chemosis", "Papillae", "Follicles", "Pinguecula", "Pterygium", "Subconjunctival hemorrhage", "Episcleritis", "Scleritis"], [], {
    required: true,
    requiredStages: stagesFrom("doctor_exam"),
  }),
  makeStructureGroup(
    "sle_cornea",
    "Cornea",
    ["Clear", "SPK", "Abrasion", "Ulcer / infiltrate", "Edema", "Scar", "Guttata", "KP", "Arcus", "Dendrite", "Foreign body"],
    [
      { id: "od_tbut_sec", name: "OD TBUT (sec)", inputType: "number" },
      { id: "os_tbut_sec", name: "OS TBUT (sec)", inputType: "number" },
    ],
    { required: true, requiredStages: stagesFrom("doctor_exam") }
  ),
  makeStructureGroup(
    "sle_ac",
    "Anterior chamber",
    ["Deep & quiet", "Shallow", "Hyphema", "Hypopyon"],
    [
      { id: "od_cells", name: "OD Cells", inputType: "list_select", selectionMode: "single", options: opts(["0", "0.5+", "1+", "2+", "3+", "4+"]) },
      { id: "od_flare", name: "OD Flare", inputType: "list_select", selectionMode: "single", options: opts(["0", "0.5+", "1+", "2+", "3+", "4+"]) },
      { id: "os_cells", name: "OS Cells", inputType: "list_select", selectionMode: "single", options: opts(["0", "0.5+", "1+", "2+", "3+", "4+"]) },
      { id: "os_flare", name: "OS Flare", inputType: "list_select", selectionMode: "single", options: opts(["0", "0.5+", "1+", "2+", "3+", "4+"]) },
      { id: "od_van_herick", name: "OD Van Herick", inputType: "list_select", selectionMode: "single", options: opts(["Grade 1", "Grade 2", "Grade 3", "Grade 4"]) },
      { id: "os_van_herick", name: "OS Van Herick", inputType: "list_select", selectionMode: "single", options: opts(["Grade 1", "Grade 2", "Grade 3", "Grade 4"]) },
    ],
    { required: true, requiredStages: stagesFrom("doctor_exam") }
  ),
  makeStructureGroup("sle_iris", "Iris", ["Flat, normal", "Rubeosis (NVI)", "Transillumination defects", "Synechiae", "Nevus", "Patent PI"], [], {
    required: true,
    requiredStages: stagesFrom("doctor_exam"),
  }),
  makeStructureGroup("sle_lens", "Lens", ["Clear", "Nuclear sclerosis", "Cortical cataract", "PSC", "PCIOL centered", "PCIOL decentered", "PCO", "Aphakic", "Pseudoexfoliation"], [], {
    required: true,
    requiredStages: stagesFrom("doctor_exam"),
  }),
  makeProcField("gonioscopy", "Gonioscopy", "table", {
    maxEntries: 8,
    processIds: ["enc_glaucoma_fu", "enc_comprehensive"],
    subFields: [
      { id: "eye", name: "Eye", inputType: "list_select", selectionMode: "single", options: OPTS_EYE },
      { id: "quadrant", name: "Quadrant", inputType: "list_select", selectionMode: "single", options: opts(["Superior", "Inferior", "Nasal", "Temporal"]) },
      { id: "shaffer_grade", name: "Shaffer grade", inputType: "list_select", selectionMode: "single", options: opts(["0", "1", "2", "3", "4"]) },
      { id: "deepest_structure", name: "Deepest structure", inputType: "list_select", selectionMode: "single", options: opts(["Schwalbe line", "Trabecular meshwork", "Scleral spur", "Ciliary body band"]) },
      { id: "pigment", name: "Pigment", inputType: "list_select", selectionMode: "single", options: OPTS_GRADE },
      { id: "pas", name: "PAS", inputType: "yes_no" },
    ],
  }),
  makeProcField("gonio_chart", "Gonioscopy chart", "chart", {
    chartConfig: { chartType: "image", imageUrl: gonioCrossImg },
    processIds: ["enc_glaucoma_fu", "enc_comprehensive"],
    tooltip: "Document angle grading and synechiae on the gonioscopy cross",
  }),

  // Section 9: Fundus Exam
  makeProcField("dfe_normal_ou", "Normal OU", "yes_no", {
    defaultValue: false,
    processIds: ["enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_pediatric", "enc_postop", "enc_acute"],
  }),
  makeProcField("dfe_method", "Exam method", "list_select", {
    selectionMode: "multiple",
    options: opts(["90D lens", "78D lens", "BIO with 20D", "Direct ophthalmoscope", "Scleral depression", "Wide-field photo"]),
    processIds: ["enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_pediatric", "enc_postop", "enc_acute"],
  }),
  makeStructureGroup("dfe_vitreous", "Vitreous", ["Clear", "Syneresis", "PVD (Weiss ring)", "Hemorrhage", "Cells", "Asteroid hyalosis"], [], {
    required: true,
    requiredStages: stagesFrom("doctor_exam"),
    processIds: ["enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_pediatric", "enc_postop", "enc_acute"],
  }),
  makeStructureGroup(
    "dfe_disc",
    "Optic disc",
    ["Pink, sharp margins", "Pale", "Swollen", "Blurred margins", "Rim notch", "Rim thinning", "Peripapillary atrophy"],
    [
      { id: "od_cd_ratio", name: "OD C/D ratio", inputType: "number", numberConfig: { numberMode: "single", min: 0, max: 1 } },
      { id: "os_cd_ratio", name: "OS C/D ratio", inputType: "number", numberConfig: { numberMode: "single", min: 0, max: 1 } },
      { id: "od_disc_hemorrhage", name: "OD Disc hemorrhage", inputType: "yes_no" },
      { id: "os_disc_hemorrhage", name: "OS Disc hemorrhage", inputType: "yes_no" },
    ],
    {
      required: true,
      requiredStages: stagesFrom("doctor_exam"),
      processIds: ["enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_pediatric", "enc_postop", "enc_acute"],
    }
  ),
  makeStructureGroup("dfe_macula", "Macula", ["Flat, good reflex", "Hard drusen", "Soft drusen", "RPE changes", "Edema", "Exudates", "ERM", "Macular hole", "CNV", "Hemorrhage"], [], {
    required: true,
    requiredStages: stagesFrom("doctor_exam"),
    processIds: ["enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_pediatric", "enc_postop", "enc_acute"],
  }),
  makeStructureGroup("dfe_vessels", "Vessels", ["Normal", "AV nicking", "Attenuation", "Tortuosity", "Neovascularization", "BRVO", "CRVO", "BRAO", "CRAO"], [{ id: "av_ratio", name: "A/V ratio", inputType: "text" }], {
    required: true,
    requiredStages: stagesFrom("doctor_exam"),
    processIds: ["enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_pediatric", "enc_postop", "enc_acute"],
  }),
  makeStructureGroup(
    "dfe_periphery",
    "Periphery",
    ["Flat 360°", "Lattice", "Hole", "Tear", "Detachment", "Retinoschisis", "Laser scars", "Nevus"],
    [
      { id: "od_clock_hours", name: "OD Clock hours", inputType: "multiselect", selectionMode: "multiple", options: opts(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"]) },
      { id: "os_clock_hours", name: "OS Clock hours", inputType: "multiselect", selectionMode: "multiple", options: opts(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"]) },
    ],
    {
      required: true,
      requiredStages: stagesFrom("doctor_exam"),
      processIds: ["enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_pediatric", "enc_postop", "enc_acute"],
    }
  ),
  makeEyeTableField(
    "dfe_dr_grade",
    "Diabetic retinopathy grade",
    [
      { id: "dr_grade", name: "DR grade", inputType: "list_select", selectionMode: "single", options: opts(["None", "Mild NPDR", "Moderate NPDR", "Severe NPDR", "PDR"]) },
      { id: "dme", name: "DME", inputType: "list_select", selectionMode: "single", options: opts(["None", "Non-center-involved", "Center-involved"]) },
    ],
    { processIds: ["enc_retina_fu", "enc_comprehensive"] }
  ),

  // Section 10: Drawings
  makeProcField("draw_fundus_od", "Fundus drawing, OD", "chart", {
    chartConfig: { chartType: "image", imageUrl: fundusOdImg },
    processIds: [...OPHTHO_MASTER_IDS, "enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_postop", "enc_acute"],
    tooltip: "Fundus drawing for the right eye (OD)",
  }),
  makeProcField("draw_fundus_os", "Fundus drawing, OS", "chart", {
    chartConfig: { chartType: "image", imageUrl: fundusOsImg },
    processIds: [...OPHTHO_MASTER_IDS, "enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_postop", "enc_acute"],
    tooltip: "Fundus drawing for the left eye (OS)",
  }),
  makeProcField("draw_anterior", "Anterior segment drawing", "chart", {
    chartConfig: { chartType: "image", imageUrl: anteriorSegmentImg },
    processIds: [...OPHTHO_MASTER_IDS, "enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_postop", "enc_acute"],
    tooltip: "Anterior segment drawing for both eyes",
  }),
  makeProcField("draw_external", "External / lids drawing", "chart", {
    chartConfig: { chartType: "image", imageUrl: externalLidsImg },
    processIds: [...OPHTHO_MASTER_IDS, "enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_postop", "enc_acute"],
    tooltip: "External adnexa and eyelids drawing for both eyes",
  }),
  makeProcField("draw_freehand", "Freehand sketch", "drawing", { processIds: ["enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_postop", "enc_acute"] }),
  // TODO(ophtho): enforce permissions.canEdit: false on read-only text field in FieldInputRenderer if not enforced
  makeProcField("draw_legend", "Drawing color legend", "text", {
    defaultValue: "Red = attached retina / hemorrhage · Blue = detached retina / veins / lattice · Black = pigment · Green = vitreous opacity · Yellow = exudate",
    permissions: { ...OPHTHO_FIELD_PERMISSIONS, canEdit: false },
    processIds: ["enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_postop", "enc_acute"],
  }),

  // Section 11: Imaging & Special Tests
  makeProcField("img_tests", "Tests", "table", {
    processIds: ["enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_postop", "enc_acute"],
    subFields: [
      { id: "test", name: "Test", inputType: "list_select", selectionMode: "single", options: OPTS_IMAGING_TESTS },
      { id: "eye", name: "Eye", inputType: "list_select", selectionMode: "single", options: OPTS_EYE_OU },
      { id: "status", name: "Status", inputType: "list_select", selectionMode: "single", options: opts(["Ordered", "Done", "Reviewed", "Declined"]) },
      { id: "result_od", name: "Result OD", inputType: "text" },
      { id: "result_os", name: "Result OS", inputType: "text" },
      { id: "reliability", name: "Reliability", inputType: "list_select", selectionMode: "single", options: opts(["Good", "Fair", "Poor"]) },
      { id: "interpretation", name: "Interpretation", inputType: "textarea" },
      { id: "performed_by", name: "Performed by", inputType: "crm_bind", crmBindConfig: { sourceModule: "teamMember", displayField: "name", selectionMode: "single" } },
    ],
  }),
  makeProcField("img_files", "Test files", "file", {
    mediaConfig: { mediaType: "any", acceptedFormats: [".jpg", ".png", ".pdf", ".dcm"], maxFileSizeMB: 50, allowMultiple: true, maxFiles: 20 },
    processIds: ["enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_postop", "enc_acute"],
  }),

  // Section 12: Assessment & Plan
  makeProcField("ap_diagnoses", "Diagnoses", "table", {
    minEntries: 1,
    primaryColumnId: "icd10",
    required: true,
    requiredStages: stagesFrom("assessment_orders"),
    subFields: [
      {
        id: "icd10",
        name: "ICD-10",
        inputType: "list_select",
        newListConfig: {
          sourceMode: "advance_2",
          advanceListId: "adv_list_ophtho_icd10",
          allowSearch: true,
          selectionMode: "single",
          optionList: {
            sourceCompositeFieldKey: "adv_list_ophtho_icd10",
            columns: [
              { columnId: "code", columnName: "ICD-10 Code", isPrimary: true },
              { columnId: "description", columnName: "Description" },
              { columnId: "laterality_required", columnName: "Laterality Required", isDisable: true },
            ],
          },
        },
        allowSearch: true,
      },
      { id: "eye", name: "Eye", inputType: "list_select", selectionMode: "single", options: OPTS_EYE_OU },
      { id: "status", name: "Status", inputType: "list_select", selectionMode: "single", options: opts(["New", "Stable", "Improving", "Worsening", "Resolved"]) },
      { id: "plan", name: "Plan", inputType: "textarea" },
    ],
  }),
  makeEyeTableField(
    "ap_target_iop",
    "Target IOP",
    [{ id: "target_mmhg", name: "Target (mmHg)", inputType: "number", numberConfig: { numberMode: "integer", min: 5, max: 30 } }],
    { processIds: ["enc_glaucoma_fu"] }
  ),
  makeProcField("ap_counseling", "Counseling given", "list_select", {
    selectionMode: "multiple",
    options: opts(["Retinal detachment warning signs", "Driving", "Medication use", "Surgery risks & benefits", "Lifestyle / screen use", "Diabetes control"]),
  }),

  // Section 13: Orders & Rx
  makeProcField("ord_issue_glasses_rx", "Issue spectacle Rx", "yes_no", { defaultValue: false }),
  makeEyeTableField(
    "ord_cl_rx",
    "Contact lens Rx",
    [
      { id: "brand", name: "Brand", inputType: "text" },
      { id: "base_curve", name: "Base curve", inputType: "number", numberConfig: { numberMode: "single", min: 7, max: 10 } },
      { id: "diameter", name: "Diameter", inputType: "number", numberConfig: { numberMode: "single", min: 8, max: 24 } },
      { id: "power", name: "Power", inputType: "number", numberConfig: { numberMode: "single", min: -25, max: 25 } },
      { id: "cylinder", name: "Cylinder", inputType: "number" },
      { id: "axis", name: "Axis", inputType: "number", numberConfig: { numberMode: "integer", min: 1, max: 180 } },
      { id: "add", name: "Add", inputType: "text" },
      { id: "replacement", name: "Replacement", inputType: "list_select", selectionMode: "single", options: opts(["Daily", "2-weekly", "Monthly"]) },
    ],
    { processIds: ["enc_cl_fitting", "enc_comprehensive"] }
  ),
  makeProcField("ord_cl_expiry", "Contact lens Rx expiry", "date", {
    defaultValue: { mode: "today", offsetDays: 365 },
    processIds: ["enc_cl_fitting", "enc_comprehensive"],
  }),
  makeProcField("ord_medications", "Medications prescribed", "table", {
    subFields: [
      {
        id: "drug",
        name: "Drug",
        inputType: "list_select",
        allowSearch: true,
        newListConfig: {
          sourceMode: "advance_2",
          advanceListId: "adv_list_ophtho_drugs",
          allowSearch: true,
          selectionMode: "single",
        },
      },
      { id: "strength", name: "Strength", inputType: "text" },
      { id: "eye", name: "Eye", inputType: "list_select", selectionMode: "single", options: OPTS_EYE_OU },
      { id: "dose", name: "Dose", inputType: "text" },
      { id: "frequency", name: "Frequency", inputType: "list_select", selectionMode: "single", options: OPTS_FREQUENCY },
      { id: "duration", name: "Duration", inputType: "text" },
      { id: "quantity", name: "Quantity", inputType: "number" },
      { id: "refills", name: "Refills", inputType: "number", numberConfig: { numberMode: "integer", min: 0, max: 11 } },
    ],
  }),
  makeProcField("ord_procedures", "Procedure orders", "table", {
    subFields: [
      { id: "procedure", name: "Procedure", inputType: "list_select", selectionMode: "single", options: opts(["Cataract surgery", "YAG capsulotomy", "SLT", "Laser PI", "Intravitreal injection", "PRP laser", "Focal laser", "Punctal plugs", "Chalazion I&D"]) },
      { id: "eye", name: "Eye", inputType: "list_select", selectionMode: "single", options: OPTS_EYE_OU },
      { id: "urgency", name: "Urgency", inputType: "list_select", selectionMode: "single", options: opts(["Routine", "Soon", "Urgent"]) },
      { id: "target_date", name: "Target date", inputType: "date" },
    ],
  }),
  makeProcField("ord_tests", "Test orders", "list_select", {
    selectionMode: "multiple",
    options: OPTS_IMAGING_TESTS,
  }),
  makeProcField("ord_referrals", "Referrals", "table", {
    subFields: [
      { id: "specialty", name: "Specialty", inputType: "list_select", selectionMode: "single", options: opts(["Retina", "Glaucoma", "Cornea", "Neuro-ophthalmology", "Oculoplastics", "Pediatric ophthalmology", "Primary care", "Endocrinology"]) },
      { id: "provider_name", name: "Provider name", inputType: "text" },
      { id: "reason", name: "Reason", inputType: "textarea" },
      { id: "urgency", name: "Urgency", inputType: "list_select", selectionMode: "single", options: opts(["Routine", "Soon", "Urgent"]) },
    ],
  }),
  makeProcField("ord_follow_up", "Follow-up", "group", {
    compositeDisplayMode: "group",
    required: true,
    requiredStages: stagesFrom("assessment_orders"),
    subFields: [
      { id: "interval", name: "Interval", inputType: "number", numberConfig: { numberMode: "integer", min: 1 } },
      { id: "unit", name: "Unit", inputType: "list_select", selectionMode: "single", options: opts(["Days", "Weeks", "Months"]) },
      { id: "visit_type", name: "Visit type", inputType: "list_select", selectionMode: "single", options: OPTS_VISIT_TYPES },
      { id: "tests_before_visit", name: "Tests before visit", inputType: "multiselect", selectionMode: "multiple", options: OPTS_IMAGING_TESTS },
    ],
  }),
  makeProcField("ord_education", "Patient education given", "list_select", {
    selectionMode: "multiple",
    allowCustomOptions: true,
    options: opts(["Dry eye care", "Retinal detachment warning signs", "Glaucoma drops technique", "Post-op instructions", "Contact lens hygiene", "Diabetic eye care", "Screen hygiene"]),
  }),
  makeProcField("ord_education_files", "Education handouts", "file", {
    mediaConfig: { mediaType: "document", allowMultiple: true },
  }),

  // Section 14: Coding & Billing
  makeProcField("bill_cpt", "Procedure codes", "table", {
    minEntries: 1,
    required: true,
    requiredStages: stagesFrom("signoff"),
    visibilityType: "department",
    visibleToDepartmentIds: ["Ophthalmologist", "Optometrist", "Billing"],
    subFields: [
      {
        id: "cpt",
        name: "CPT",
        inputType: "list_select",
        allowSearch: true,
        newListConfig: {
          sourceMode: "advance_2",
          advanceListId: "adv_list_ophtho_cpt",
          allowSearch: true,
          selectionMode: "single",
        },
      },
      { id: "modifiers", name: "Modifiers", inputType: "multiselect", selectionMode: "multiple", options: opts(["RT", "LT", "50", "25", "59", "24", "79", "GA"]) },
      {
        id: "dx_pointer",
        name: "Dx pointer",
        inputType: "list_select",
        selectionMode: "multiple",
        listBindConfig: { sourceType: "table", targetFieldKey: "ap_diagnoses", targetColumnOrSubFieldId: "icd10" },
      },
      { id: "units", name: "Units", inputType: "number", numberConfig: { numberMode: "integer", min: 1 } },
      { id: "charge", name: "Charge", inputType: "money" },
    ],
  }),
  makeProcField("bill_claim", "Claim", "crm_bind", {
    crmBindConfig: { sourceModule: "claim", displayField: "claimNumber", selectionMode: "single" },
    visibilityType: "department",
    visibleToDepartmentIds: ["Ophthalmologist", "Optometrist", "Billing"],
  }),
  makeProcField("bill_invoice", "Invoice", "crm_bind", {
    crmBindConfig: { sourceModule: "invoice", displayField: "invoiceNumber", selectionMode: "single" },
    required: true,
    requiredStages: stagesFrom("checkout"),
    visibilityType: "department",
    visibleToDepartmentIds: ["Ophthalmologist", "Optometrist", "Billing"],
  }),

  // Section 15: Sign-off
  makeProcField("sign_scribe_attest", "Scribe attestation", "yes_no", {
    tooltip: "Documented by scribe in the presence of the provider",
  }),
  makeProcField("sign_provider_signature", "Provider signature", "signature", {
    required: true,
    requiredStages: stagesFrom("signoff"),
    visibilityType: "department",
    visibleToDepartmentIds: ["Ophthalmologist", "Optometrist"],
  }),
  makeProcField("sign_signed_at", "Signed at", "date_time", {
    dateConfig: { capture: "both" },
    defaultValue: { mode: "today" },
    required: true,
    requiredStages: stagesFrom("signoff"),
  }),
  makeProcField("sign_cosigner", "Co-signer", "crm_bind", {
    crmBindConfig: { sourceModule: "teamMember", displayField: "name", selectionMode: "single" },
  }),
  makeProcField("sign_addendum", "Addendum", "richtext"),
];

// ─────────────────────────────────────────────────────────────
// 5. History Review Client-Owned Reusable Fields (module: "client")
// ─────────────────────────────────────────────────────────────

const makeClientHistoryField = (
  key: string,
  label: string,
  inputType: FieldDefinition["inputType"],
  extra: Partial<OphthoFieldSeed> = {}
): OphthoFieldSeed => ({
  key,
  label,
  module: "client",
  createdIn: "admin",
  inputType,
  isReusable: true,
  reusableModules: ["process"],
  contactCategories: ["Patient"],
  scopingRules: OPHTHO_SCOPING_RULES,
  permissions: OPHTHO_FIELD_PERMISSIONS,
  tooltip: extra.tooltip || `${label} saved on the patient's profile`,
  ...extra,
});

// TODO(ophtho): FieldRegistryContext.getCustomFields("process") only collects isReusable fields from stored customFields, not SYSTEM_SEEDS.client; verify cross-module History Review rendering in ProcessDetailDrawer
export const OPHTHO_CLIENT_HISTORY_FIELDS: OphthoFieldSeed[] = [
  makeClientHistoryField("hx_ocular", "Ocular history", "list_select", {
    selectionMode: "multiple",
    allowCustomOptions: true,
    options: opts(["Myopia", "Hyperopia", "Astigmatism", "Presbyopia", "Amblyopia", "Strabismus", "Glaucoma", "Glaucoma suspect", "Cataract", "Diabetic retinopathy", "AMD", "Retinal detachment", "Uveitis", "Keratoconus", "Dry eye", "Eye trauma"]),
  }),
  makeClientHistoryField("hx_ocular_notes", "Ocular history notes", "textarea"),
  makeClientHistoryField("hx_eye_surgeries", "Eye surgeries & procedures", "table", {
    minEntries: 0,
    subFields: [
      { id: "procedure", name: "Procedure", inputType: "list_select", selectionMode: "single", options: opts(["Cataract / IOL", "LASIK", "PRK", "SMILE", "SLT", "Trabeculectomy", "Glaucoma tube / MIGS", "Vitrectomy", "Intravitreal injection", "PRP laser", "YAG capsulotomy", "Other"]) },
      { id: "eye", name: "Eye", inputType: "list_select", selectionMode: "single", options: OPTS_EYE_OU },
      { id: "date", name: "Date", inputType: "date" },
      { id: "surgeon", name: "Surgeon", inputType: "text" },
      { id: "notes", name: "Notes", inputType: "text" },
    ],
  }),
  makeClientHistoryField("hx_contact_lens", "Contact lens use", "group", {
    compositeDisplayMode: "group",
    subFields: [
      { id: "wears", name: "Wears lenses", inputType: "yes_no" },
      { id: "lens_type", name: "Lens type", inputType: "list_select", selectionMode: "single", options: opts(["Soft", "Toric", "RGP", "Scleral", "Ortho-K", "Multifocal"]) },
      { id: "replacement", name: "Replacement", inputType: "list_select", selectionMode: "single", options: opts(["Daily", "2-weekly", "Monthly", "Yearly"]) },
      { id: "hours_per_day", name: "Hours/day", inputType: "number" },
      { id: "sleeps_in_lenses", name: "Sleeps in lenses", inputType: "yes_no" },
    ],
  }),
  makeClientHistoryField("hx_medical", "Medical history", "list_select", {
    selectionMode: "multiple",
    allowCustomOptions: true,
    options: opts(["Diabetes", "Hypertension", "Thyroid disease", "Autoimmune disease", "Migraine", "Stroke", "Sleep apnea", "Pregnancy"]),
  }),
  makeClientHistoryField("hx_diabetes", "Diabetes details", "group", {
    compositeDisplayMode: "group",
    subFields: [
      { id: "type", name: "Type", inputType: "list_select", selectionMode: "single", options: opts(["Type 1", "Type 2", "Gestational"]) },
      { id: "hba1c", name: "HbA1c", inputType: "number" },
      { id: "hba1c_date", name: "HbA1c date", inputType: "date" },
      { id: "years_since_diagnosis", name: "Years since diagnosis", inputType: "number" },
    ],
  }),
  makeClientHistoryField("hx_medications", "Medications", "table", {
    subFields: [
      {
        id: "drug",
        name: "Drug",
        inputType: "list_select",
        allowSearch: true,
        newListConfig: {
          sourceMode: "advance_2",
          advanceListId: "adv_list_ophtho_drugs",
          allowSearch: true,
          selectionMode: "single",
        },
      },
      { id: "strength", name: "Strength", inputType: "text" },
      { id: "route", name: "Route", inputType: "list_select", selectionMode: "single", options: opts(["Oral", "Eye drop OD", "Eye drop OS", "Eye drop OU", "Injection", "Topical skin", "Inhaled"]) },
      { id: "frequency", name: "Frequency", inputType: "list_select", selectionMode: "single", options: OPTS_FREQUENCY },
      { id: "start_date", name: "Start date", inputType: "date" },
      { id: "active", name: "Active", inputType: "yes_no", defaultValue: true },
    ],
  }),
  makeClientHistoryField("hx_nkda", "No known drug allergies", "yes_no", { defaultValue: false }),
  makeClientHistoryField("hx_allergies", "Allergies", "table", {
    subFields: [
      { id: "substance", name: "Substance", inputType: "text" },
      { id: "reaction", name: "Reaction", inputType: "text" },
      { id: "severity", name: "Severity", inputType: "list_select", selectionMode: "single", options: opts(["Mild", "Moderate", "Severe", "Anaphylaxis"]) },
    ],
  }),
  makeClientHistoryField("hx_family_ocular", "Family ocular history", "table", {
    subFields: [
      { id: "condition", name: "Condition", inputType: "list_select", selectionMode: "single", options: opts(["Glaucoma", "AMD", "Retinal detachment", "Keratoconus", "Strabismus", "Blindness", "Diabetes"]) },
      { id: "relative", name: "Relative", inputType: "list_select", selectionMode: "single", options: opts(["Mother", "Father", "Sibling", "Grandparent", "Child"]) },
    ],
  }),
  makeClientHistoryField("hx_social", "Social history", "group", {
    compositeDisplayMode: "group",
    subFields: [
      { id: "smoking", name: "Smoking", inputType: "list_select", selectionMode: "single", options: opts(["Never", "Former", "Current"]) },
      { id: "alcohol", name: "Alcohol", inputType: "list_select", selectionMode: "single", options: opts(["None", "Occasional", "Regular"]) },
      { id: "occupation", name: "Occupation", inputType: "text" },
      { id: "drives", name: "Drives", inputType: "yes_no" },
      { id: "screen_hours_per_day", name: "Screen hours/day", inputType: "number" },
    ],
  }),
  makeClientHistoryField("hx_ros", "Review of systems", "table", {
    subFields: [
      { id: "system", name: "System", inputType: "list_select", selectionMode: "single", options: opts(["Constitutional", "Neuro", "Cardiovascular", "Respiratory", "Endocrine", "Skin", "Musculoskeletal", "Psychiatric", "Allergic / immune"]) },
      { id: "status", name: "Status", inputType: "list_select", selectionMode: "single", options: opts(["Negative", "Positive"]) },
      { id: "note", name: "Note", inputType: "text" },
    ],
  }),
];

// ─────────────────────────────────────────────────────────────
// 6. Ordered Ophthalmology Sections (1 – 15)
// ─────────────────────────────────────────────────────────────

const makeSection = (
  id: string,
  title: string,
  iconName: SectionDefinition["iconName"],
  fieldKeys: string[],
  processIds: string[],
  extra: Partial<SectionDefinition> = {}
): SectionDefinition => ({
  id,
  title,
  module: "process",
  source: "system",
  createdIn: "admin",
  iconName,
  fieldKeys,
  processIds,
  contactCategories: ["Patient"],
  scopingRules: OPHTHO_SCOPING_RULES,
  permissions: OPHTHO_SECTION_PERMISSIONS,
  createdAt: 0,
  ...extra,
});

export const OPHTHO_SECTIONS: SectionDefinition[] = [
  makeSection("oph_encounter_details", "Encounter Details", "calendar", [
    "enc_appointment", "enc_visit_type", "enc_datetime", "enc_provider",
    "enc_technician", "enc_scribe", "enc_location", "enc_referring_provider", "enc_status",
  ], ALL_OPHTHO_TEMPLATES, { showAlways: true, required: true }),

  makeSection("oph_cc_hpi", "Chief Complaint & HPI", "file-text", [
    "cc_text", "cc_quick_picks", "hpi_eye", "hpi_onset", "hpi_duration", "hpi_severity",
    "hpi_quality", "hpi_timing", "hpi_context", "hpi_modifying", "hpi_associated", "hpi_denies",
  ], ALL_OPHTHO_TEMPLATES, { showAlways: true }),

  makeSection("oph_history", "History Review", "layers", [
    "hx_ocular", "hx_ocular_notes", "hx_eye_surgeries", "hx_contact_lens", "hx_medical",
    "hx_diabetes", "hx_medications", "hx_nkda", "hx_allergies", "hx_family_ocular",
    "hx_social", "hx_ros", "hx_reviewed",
  ], ALL_OPHTHO_TEMPLATES),

  makeSection("oph_visual_acuity", "Visual Acuity", "table", [
    "va_chart", "va_distance", "va_table", "va_glare",
  ], ALL_OPHTHO_TEMPLATES, { required: true, requiredStages: stagesFrom("pretesting") }),

  makeSection("oph_pretests", "Pre-tests", "table", [
    "iop_table", "pupils_table", "eom", "eom_chart", "cover_test", "cvf_table",
    "color_vision", "stereopsis", "amsler_table", "amsler_chart", "pachymetry",
  ], ALL_OPHTHO_TEMPLATES),

  makeSection("oph_refraction", "Refraction & Keratometry", "table", [
    "rx_cyl_notation", "rx_table", "rx_pd", "rx_cycloplegic", "keratometry", "rx_lens_reco", "rx_expiry",
  ], [...OPHTHO_MASTER_IDS, "enc_comprehensive", "enc_cl_fitting", "enc_pediatric", "enc_postop"], {
    requiredStages: stagesFrom("refraction"),
  }),

  makeSection("oph_dilation", "Dilation", "settings", [
    "dil_status", "dil_reason", "dil_drops",
  ], [...OPHTHO_MASTER_IDS, "enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_pediatric", "enc_acute"]),

  makeSection("oph_slit_lamp", "Slit Lamp Exam", "sparkles", [
    "sle_normal_ou", "sle_lids", "sle_conjunctiva", "sle_cornea", "sle_ac",
    "sle_iris", "sle_lens", "gonioscopy", "gonio_chart",
  ], ALL_OPHTHO_TEMPLATES, {
    required: true,
    requiredStages: stagesFrom("doctor_exam"),
    // TODO(ophtho): SectionDefinition does not have visibilityType/visibleToDepartmentIds; department visibility is set on fields
  }),

  makeSection("oph_fundus", "Fundus Exam", "sparkles", [
    "dfe_normal_ou", "dfe_method", "dfe_vitreous", "dfe_disc", "dfe_macula",
    "dfe_vessels", "dfe_periphery", "dfe_dr_grade",
  ], [...OPHTHO_MASTER_IDS, "enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_pediatric", "enc_postop", "enc_acute"], {
    requiredStages: stagesFrom("doctor_exam"),
  }),

  makeSection("oph_drawings", "Drawings", "layers", [
    "draw_fundus_od", "draw_fundus_os", "draw_anterior", "draw_external", "draw_freehand", "draw_legend",
  ], [...OPHTHO_MASTER_IDS, "enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_postop", "enc_acute"]),

  makeSection("oph_imaging", "Imaging & Special Tests", "file-text", [
    "img_tests", "img_files",
  ], [...OPHTHO_MASTER_IDS, "enc_comprehensive", "enc_glaucoma_fu", "enc_retina_fu", "enc_postop", "enc_acute"]),

  makeSection("oph_assessment_plan", "Assessment & Plan", "workflow", [
    "ap_diagnoses", "ap_target_iop", "ap_counseling",
  ], ALL_OPHTHO_TEMPLATES, {
    showAlways: true,
    required: true,
    requiredStages: stagesFrom("assessment_orders"),
  }),

  makeSection("oph_orders", "Orders & Rx", "list", [
    "ord_issue_glasses_rx", "ord_cl_rx", "ord_cl_expiry", "ord_medications", "ord_procedures",
    "ord_tests", "ord_referrals", "ord_follow_up", "ord_education", "ord_education_files",
  ], ALL_OPHTHO_TEMPLATES),

  makeSection("oph_coding", "Coding & Billing", "tag", [
    "bill_cpt", "bill_claim", "bill_invoice",
  ], ALL_OPHTHO_TEMPLATES),

  makeSection("oph_signoff", "Sign-off", "shield", [
    "sign_scribe_attest", "sign_provider_signature", "sign_signed_at", "sign_cosigner", "sign_addendum",
  ], ALL_OPHTHO_TEMPLATES, {
    showAlways: true,
    required: true,
    requiredStages: stagesFrom("signoff"),
  }),
];

/**
 * Idempotent merge helpers (key-based / id-based deduplication).
 */
export function mergeUniqueByKey<T extends { key: string }>(base: T[], extra: T[]): T[] {
  const seen = new Set(base.map((item) => item.key));
  const merged = [...base];
  for (const item of extra) {
    if (!seen.has(item.key)) {
      merged.push(item);
      seen.add(item.key);
    }
  }
  return merged;
}

export function mergeUniqueById<T extends { id: string }>(base: T[], extra: T[]): T[] {
  const seen = new Set(base.map((item) => item.id));
  const merged = [...base];
  for (const item of extra) {
    if (!seen.has(item.id)) {
      merged.push(item);
      seen.add(item.id);
    }
  }
  return merged;
}
