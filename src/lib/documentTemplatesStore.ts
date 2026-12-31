import type { ScopingRule } from "../app/context/FieldRegistryContext";
import { ABDM_RECORD_TYPES, getActiveAbdmOrgId } from "./abdm/recordTypesMapping";

export type { ScopingRule };
export type TemplateEntity = "client" | "process" | "appointment" | "invoice" | "claim";

export interface DocumentTemplateFieldMapping {
  templateField: string;    // e.g. "client_name" or "email" (extracted from {client_name})
  mappedFieldKey: string;   // e.g. "name", "email", "phone", "companyName", "location", "responsible", "status"
  label: string;            // display label e.g. "Client Name"
}

export interface DocumentTemplate {
  id: string;
  name: string;
  category?: string;
  fileName?: string;
  templateText: string;
  extractedFields: string[];
  fieldMappings: DocumentTemplateFieldMapping[];
  createdAt: string;
  createdBy: string;
  rawDocxBase64?: string;
  htmlPreviewTemplate?: string;
  // Scoping & Entity Support
  entities?: TemplateEntity[]; // e.g. ["client", "process", "appointment", "invoice"]
  scopingRules?: ScopingRule[];
}

export const DOCUMENT_TEMPLATES_EVENT = "documentTemplates_updated";
export const DOCUMENT_CATEGORIES_EVENT = "documentCategories_updated";

export const DEFAULT_TEMPLATE_CATEGORIES: string[] = [
  "Invoices",
  "Session Notes",
  "Consent forms",
  "Patient Intake form",
  "General",
];

const INITIAL_DOCUMENT_TEMPLATES: DocumentTemplate[] = [
  {
    id: "tpl-oph-eye-rx",
    name: "Eye Prescription",
    category: "Prescription",
    fileName: "Eye_Prescription.html",
    entities: ["process"],
    scopingRules: [{ industryCategory: "Healthcare", industries: ["Ophthalmology"] }],
    templateText: `EYE PRESCRIPTION

Clinic: {{clinic_name}} ({{clinic_address}} · {{clinic_phone}})
Provider: {{enc_provider}} (Reg. No: {{provider_reg_no}})
Date & Visit: {{enc_datetime}} · {{enc_visit_type}}

Patient: {{patient_name}} | Age / Sex: {{patient_age}} / {{patient_gender}} | MRN: {{patient_mrn}}
Complaint: {{cc_text}}`,
    htmlPreviewTemplate: `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Eye Prescription</title>
<style>
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0 auto; max-width: 186mm; font: 11pt/1.4 Arial, Helvetica, sans-serif; color: #1a2330; }
  header { display: flex; justify-content: space-between; gap: 16px; border-bottom: 2px solid #0b6b6f; padding-bottom: 8px; }
  h1 { margin: 0; font-size: 17pt; color: #0b6b6f; }
  h2 { margin: 8px 0 3px; font-size: 11pt; color: #0b6b6f; text-transform: uppercase; }
  p { margin: 2px 0; }
  .right { text-align: right; }
  .patient { display: flex; flex-wrap: wrap; gap: 4px 20px; padding: 6px 0; border-bottom: 1px solid #ccd3da; }
  table { width: 100%; border-collapse: collapse; font-size: 10.5pt; }
  th, td { border: 1px solid #ccd3da; padding: 4px 6px; text-align: left; vertical-align: top; }
  th { background: #f1f5f7; }
  .two { display: flex; gap: 12px; }
  .two > div { flex: 1; }
  .charts { display: flex; flex-wrap: wrap; gap: 8px; }
  figure { margin: 0; width: calc(50% - 4px); border: 1px solid #ccd3da; padding: 4px; break-inside: avoid; }
  figure img { display: block; width: 100%; max-height: 48mm; object-fit: contain; }
  figcaption { font-size: 9.5pt; text-align: center; }
  .sign { display: flex; justify-content: flex-end; margin-top: 10px; break-inside: avoid; }
  .sign div { min-width: 60mm; text-align: center; }
  .sign img { max-height: 18mm; max-width: 55mm; }
  tr, h2 { break-inside: avoid; break-after: auto; }
  h2 { break-after: avoid; }
</style>
</head>
<body>

<header>
  <div>
    <h1>{{clinic_name}}</h1>
    <p>{{clinic_address}} · {{clinic_phone}}</p>
  </div>
  <div class="right">
    <p><b>{{enc_provider}}</b></p>
    <p>Reg. No: {{provider_reg_no}}</p>
    <p>{{enc_datetime}} · {{enc_visit_type}}</p>
  </div>
</header>

<div class="patient">
  <span><b>Patient:</b> {{patient_name}}</span>
  <span><b>Age / Sex:</b> {{patient_age}} / {{patient_gender}}</span>
  <span><b>MRN:</b> {{patient_mrn}}</span>
</div>

<p style="margin-top:6px"><b>Allergies:</b>
  {{#hx_allergies}}{{substance}} ({{reaction}}); {{/hx_allergies}}
  {{#hx_nkda}}No known drug allergies{{/hx_nkda}}
</p>
{{#cc_text}}<p><b>Complaint:</b> {{cc_text}}</p>{{/cc_text}}

{{#has_ap_diagnoses}}
<h2>Diagnosis</h2>
<table>
  <tr><th>Diagnosis (ICD-10)</th><th>Eye</th></tr>
  {{#ap_diagnoses}}<tr><td>{{icd10}}</td><td>{{eye}}</td></tr>{{/ap_diagnoses}}
</table>
{{/has_ap_diagnoses}}

<div class="two">
  {{#has_va_table}}
  <div>
    <h2>Vision</h2>
    <table>
      <tr><th>Eye</th><th>Unaided</th><th>With glasses</th><th>Near</th></tr>
      {{#va_table}}<tr><td>{{eye}}</td><td>{{dist_sc}}</td><td>{{dist_cc}}</td><td>{{near_cc}}</td></tr>{{/va_table}}
    </table>
  </div>
  {{/has_va_table}}
  {{#has_iop_table}}
  <div style="flex:0 0 45mm">
    <h2>Eye pressure</h2>
    <table>
      <tr><th>Eye</th><th>mmHg</th></tr>
      {{#iop_table}}<tr><td>{{eye}}</td><td>{{iop_mmhg}}</td></tr>{{/iop_table}}
    </table>
  </div>
  {{/has_iop_table}}
</div>

{{#has_ord_medications}}
<h2>&#8478; Medicines</h2>
<table>
  <tr><th>Medicine</th><th>Eye</th><th>Dose</th><th>Frequency</th><th>Duration</th><th>Qty / Refills</th></tr>
  {{#ord_medications}}<tr><td><b>{{drug}}</b> {{strength}}</td><td>{{eye}}</td><td>{{dose}}</td><td>{{frequency}}</td><td>{{duration}}</td><td>{{quantity}} / {{refills}}</td></tr>{{/ord_medications}}
</table>
{{/has_ord_medications}}

{{#ord_issue_glasses_rx}}
<h2>Glasses prescription</h2>
<table>
  <tr><th>Eye</th><th>Sphere</th><th>Cylinder</th><th>Axis</th><th>Add</th><th>Prism / Base</th><th>Vision</th></tr>
  {{#final_rx}}<tr><td><b>{{eye}}</b></td><td>{{sphere}}</td><td>{{cylinder}}</td><td>{{axis}}</td><td>{{add}}</td><td>{{prism}} {{prism_base}}</td><td>{{bcva}}</td></tr>{{/final_rx}}
</table>
<p><b>PD:</b> {{rx_pd.pd_distance_mm}} mm (near {{rx_pd.pd_near_mm}} mm) · <b>Lens:</b> {{rx_lens_reco}} · <b>Valid until:</b> {{rx_expiry}}</p>
{{/ord_issue_glasses_rx}}

{{#has_ord_cl_rx}}
<h2>Contact lens prescription</h2>
<table>
  <tr><th>Eye</th><th>Brand</th><th>BC</th><th>Dia</th><th>Power</th><th>Cyl</th><th>Axis</th><th>Add</th><th>Replace</th></tr>
  {{#ord_cl_rx}}<tr><td><b>{{eye}}</b></td><td>{{brand}}</td><td>{{base_curve}}</td><td>{{diameter}}</td><td>{{power}}</td><td>{{cylinder}}</td><td>{{axis}}</td><td>{{add}}</td><td>{{replacement}}</td></tr>{{/ord_cl_rx}}
</table>
<p><b>Valid until:</b> {{ord_cl_expiry}}</p>
{{/has_ord_cl_rx}}

{{#has_charts}}
<h2>Eye diagrams</h2>
<div class="charts">
  {{#draw_fundus_od}}<figure><img src="{{{draw_fundus_od}}}" alt="Right eye retina drawing"><figcaption>Retina, right eye</figcaption></figure>{{/draw_fundus_od}}
  {{#draw_fundus_os}}<figure><img src="{{{draw_fundus_os}}}" alt="Left eye retina drawing"><figcaption>Retina, left eye</figcaption></figure>{{/draw_fundus_os}}
  {{#draw_anterior}}<figure><img src="{{{draw_anterior}}}" alt="Front of eye drawing"><figcaption>Front of eye</figcaption></figure>{{/draw_anterior}}
  {{#draw_external}}<figure><img src="{{{draw_external}}}" alt="Eyelid drawing"><figcaption>Eyelids</figcaption></figure>{{/draw_external}}
  {{#eom_chart}}<figure><img src="{{{eom_chart}}}" alt="Eye movement chart"><figcaption>Eye movements</figcaption></figure>{{/eom_chart}}
  {{#amsler_chart}}<figure><img src="{{{amsler_chart}}}" alt="Amsler grid"><figcaption>Amsler grid</figcaption></figure>{{/amsler_chart}}
  {{#gonio_chart}}<figure><img src="{{{gonio_chart}}}" alt="Drainage angle chart"><figcaption>Drainage angle</figcaption></figure>{{/gonio_chart}}
</div>
{{/has_charts}}

{{#has_next_steps}}
<h2>Advice and next steps</h2>
{{#ord_education}}<p><b>Advice:</b> {{ord_education}}</p>{{/ord_education}}
{{#ord_tests}}<p><b>Tests:</b> {{ord_tests}}</p>{{/ord_tests}}
{{#ord_procedures}}<p><b>Procedure:</b> {{procedure}} ({{eye}}), {{urgency}} {{target_date}}</p>{{/ord_procedures}}
{{#ord_referrals}}<p><b>Referral:</b> {{specialty}}, {{provider_name}}: {{reason}}</p>{{/ord_referrals}}
{{#ord_follow_up}}<p><b>Follow-up:</b> after {{interval}} {{unit}} ({{visit_type}})</p>{{/ord_follow_up}}
{{/has_next_steps}}

<div class="sign">
  <div>
    {{#sign_provider_signature}}<img src="{{{sign_provider_signature}}}" alt="Signature">{{/sign_provider_signature}}
    <p style="border-top:1px solid #1a2330"><b>{{enc_provider}}</b></p>
    <p>Signed: {{sign_signed_at}}</p>
  </div>
</div>

</body>
</html>`,
    extractedFields: [
      "clinic_name", "clinic_address", "clinic_phone", "enc_provider", "provider_reg_no",
      "enc_datetime", "enc_visit_type", "patient_name", "patient_age", "patient_gender",
      "patient_mrn", "cc_text", "rx_lens_reco", "rx_expiry", "ord_cl_expiry",
      "ord_education", "ord_tests", "sign_signed_at",
    ],
    fieldMappings: [
      { templateField: "enc_provider", mappedFieldKey: "enc_provider", label: "Provider" },
      { templateField: "enc_datetime", mappedFieldKey: "enc_datetime", label: "Encounter date & time" },
      { templateField: "enc_visit_type", mappedFieldKey: "enc_visit_type", label: "Visit type" },
      { templateField: "patient_name", mappedFieldKey: "client_name", label: "Patient Name" },
      { templateField: "patient_age", mappedFieldKey: "age", label: "Age" },
      { templateField: "patient_gender", mappedFieldKey: "gender", label: "Gender" },
      { templateField: "cc_text", mappedFieldKey: "cc_text", label: "Chief complaint" },
      { templateField: "rx_lens_reco", mappedFieldKey: "rx_lens_reco", label: "Lens recommendation" },
      { templateField: "rx_expiry", mappedFieldKey: "rx_expiry", label: "Rx expiry" },
      { templateField: "ord_cl_expiry", mappedFieldKey: "ord_cl_expiry", label: "Contact lens Rx expiry" },
      { templateField: "ord_education", mappedFieldKey: "ord_education", label: "Patient education given" },
      { templateField: "ord_tests", mappedFieldKey: "ord_tests", label: "Test orders" },
      { templateField: "sign_signed_at", mappedFieldKey: "sign_signed_at", label: "Signed at" },
    ],
    createdAt: "2026-12-22 12:20",
    createdBy: "System Admin",
  },
  {
    id: "tpl-rx-1",
    name: "Prescription & Medication Order",
    category: "Prescription",
    fileName: "rx_medication_order.docx",
    templateText: `PRESCRIPTION & CLINICAL MEDICATION ORDER

Patient Name: {client_name}
Date of Birth / Age: {age}
Date Issued: {current_date}
Attending Physician: {responsible}

Diagnosis: {diagnosis}
Chief Complaint: {chief_complaint}

Rx Prescribed Medications:
{medications}

Instructions & Advice:
{advice}

Follow-up Consultation: {follow_up_date}
Doctor Signature: {responsible} (License #MC-88219)`,
    extractedFields: ["client_name", "age", "current_date", "responsible", "diagnosis", "chief_complaint", "medications", "advice", "follow_up_date"],
    fieldMappings: [
      { templateField: "client_name", mappedFieldKey: "name", label: "Client Full Name" },
      { templateField: "current_date", mappedFieldKey: "date", label: "Current Date" },
      { templateField: "responsible", mappedFieldKey: "responsible", label: "Attending Doctor" },
    ],
    entities: ["appointment", "client"],
    createdAt: "2024-05-18 11:20",
    createdBy: "Clinical Desk",
  },
  {
    id: "tpl-sn-1",
    name: "Clinical Consultation & Session Notes",
    category: "Session Notes",
    fileName: "session_notes.docx",
    templateText: `CLINICAL CONSULTATION & SESSION NOTES

Patient: {client_name}
Consultation Date: {current_date}
Specialist / Provider: {responsible}

Vitals:
{vitals}

Subjective / Chief Complaint:
{chief_complaint}

Objective & Clinical Findings:
{medical_notes}

Assessment & Diagnosis:
{diagnosis} (ICD-10: {icd10_code})

Plan of Care:
1. Prescribed: {medications}
2. Follow-up: {follow_up_date}
3. Recommended Investigations: {investigations}

Provider Signature: {responsible}`,
    extractedFields: ["client_name", "current_date", "responsible", "vitals", "chief_complaint", "medical_notes", "diagnosis", "icd10_code", "medications", "follow_up_date", "investigations"],
    fieldMappings: [
      { templateField: "client_name", mappedFieldKey: "name", label: "Client Full Name" },
      { templateField: "current_date", mappedFieldKey: "date", label: "Current Date" },
      { templateField: "responsible", mappedFieldKey: "responsible", label: "Specialist" },
    ],
    entities: ["appointment", "process"],
    createdAt: "2024-05-17 14:00",
    createdBy: "Clinical Desk",
  },
  {
    id: "tpl-cf-1",
    name: "General Medical & Treatment Consent Form",
    category: "Consent forms",
    fileName: "treatment_consent_form.docx",
    templateText: `GENERAL MEDICAL & TREATMENT CONSENT FORM

I, {client_name}, residing at {location}, contact number {phone}, hereby give informed consent for diagnostic evaluation, therapy, and treatment procedures as recommended by {responsible}.

Declaration:
1. I have been informed of the nature of the consultation and potential treatments.
2. I understand that I may ask questions at any stage of the care process.
3. I consent to electronic record keeping in compliance with healthcare privacy protocols.

Emergency Contact: {emergency_contact}
Date of Consent: {current_date}

Patient Signature: {consent_signature}
Witness / Staff: {responsible}`,
    extractedFields: ["client_name", "location", "phone", "responsible", "emergency_contact", "current_date", "consent_signature"],
    fieldMappings: [
      { templateField: "client_name", mappedFieldKey: "name", label: "Client Full Name" },
      { templateField: "location", mappedFieldKey: "location", label: "Location" },
      { templateField: "phone", mappedFieldKey: "phone", label: "Phone Number" },
      { templateField: "responsible", mappedFieldKey: "responsible", label: "Staff Member" },
      { templateField: "consent_signature", mappedFieldKey: "consent_signature", label: "Consent Signature" },
      { templateField: "current_date", mappedFieldKey: "date", label: "Current Date" },
    ],
    entities: ["client", "process"],
    createdAt: "2024-05-16 09:30",
    createdBy: "Legal Dept",
  },
  {
    id: "tpl-3",
    name: "Patient Intake Medical Authorization Form",
    category: "Patient Intake form",
    fileName: "medical_intake_template.docx",
    templateText: `PATIENT INTAKE MEDICAL AUTHORIZATION FORM

Patient Details:
- Full Name: {client_name}
- Contact Phone: {phone}
- Email Address: {email}
- Location: {location}
- Case Manager: {responsible}

Clinical History & Disclosures:
- Reported Allergies: {allergies}
- Medical History: {medical_notes}
- Emergency Contact: {emergency_contact}

Authorization Statement:
I, {client_name}, hereby authorize MantraCare healthcare personnel to process medical intake records for health assessment and CRM workflow management.

Date Authorized: {current_date}
Patient Signature: ______________________`,
    extractedFields: ["client_name", "phone", "email", "location", "responsible", "allergies", "medical_notes", "emergency_contact", "current_date"],
    fieldMappings: [
      { templateField: "client_name", mappedFieldKey: "name", label: "Client Name" },
      { templateField: "phone", mappedFieldKey: "phone", label: "Phone" },
      { templateField: "email", mappedFieldKey: "email", label: "Email" },
      { templateField: "location", mappedFieldKey: "location", label: "Location" },
      { templateField: "responsible", mappedFieldKey: "responsible", label: "Responsible Officer" },
      { templateField: "current_date", mappedFieldKey: "date", label: "Date" },
    ],
    entities: ["client", "process"],
    createdAt: "2024-05-15 09:00",
    createdBy: "Medical Desk",
  },
  {
    id: "tpl-1",
    name: "Client KYC & Identification Verification Form",
    category: "General",
    fileName: "kyc_verification_template.docx",
    templateText: `CLIENT IDENTIFICATION & KYC VERIFICATION FORM

Client Details:
Full Name: {client_name}
Email Address: {email}
Phone Number: {phone}
Company / Organization: {company_name}
Job Title / Position: {job_position}
Location / Address: {location}
Assigned Staff Member: {responsible}
Verification Date: {current_date}

Agreement & Declaration:
I hereby verify that all identification details supplied by {client_name} have been checked and verified in accordance with organizational compliance requirements.

Client Signature: ______________________
Verification Officer Signature: {responsible}`,
    extractedFields: ["client_name", "email", "phone", "company_name", "job_position", "location", "responsible", "current_date"],
    fieldMappings: [
      { templateField: "client_name", mappedFieldKey: "name", label: "Client Full Name" },
      { templateField: "email", mappedFieldKey: "email", label: "Email Address" },
      { templateField: "phone", mappedFieldKey: "phone", label: "Phone Number" },
      { templateField: "company_name", mappedFieldKey: "companyName", label: "Company Name" },
      { templateField: "job_position", mappedFieldKey: "jobPosition", label: "Job Position" },
      { templateField: "location", mappedFieldKey: "location", label: "Location" },
      { templateField: "responsible", mappedFieldKey: "responsible", label: "Responsible Staff" },
      { templateField: "current_date", mappedFieldKey: "date", label: "Current Date" },
    ],
    entities: ["client"],
    createdAt: "2024-05-01 10:00",
    createdBy: "System Admin",
  },
  {
    id: "tpl-2",
    name: "Standard Client Service Contract",
    category: "Consent forms",
    fileName: "service_contract_template.docx",
    templateText: `STANDARD CLIENT SERVICE CONTRACT AGREEMENT

This Service Agreement is executed on {current_date} between MantraCare Inc. and {client_name} representing {company_name}.

1. Client Profile & Primary Contact:
- Client Name: {client_name}
- Email: {email}
- Phone: {phone}
- Designation: {job_position}
- Region: {location}

2. Operations & Service Scope:
Services will be executed under the assigned process management track by representative {responsible}.

Status: {status}

Signatures:
Client: {client_name} ____________________
Account Manager: {responsible}`,
    extractedFields: ["current_date", "client_name", "company_name", "email", "phone", "job_position", "location", "responsible", "status"],
    fieldMappings: [
      { templateField: "current_date", mappedFieldKey: "date", label: "Current Date" },
      { templateField: "client_name", mappedFieldKey: "name", label: "Client Name" },
      { templateField: "company_name", mappedFieldKey: "companyName", label: "Company Name" },
      { templateField: "email", mappedFieldKey: "email", label: "Email" },
      { templateField: "phone", mappedFieldKey: "phone", label: "Phone" },
      { templateField: "job_position", mappedFieldKey: "jobPosition", label: "Job Position" },
      { templateField: "location", mappedFieldKey: "location", label: "Location" },
      { templateField: "responsible", mappedFieldKey: "responsible", label: "Responsible Staff" },
      { templateField: "status", mappedFieldKey: "status", label: "Status" },
    ],
    entities: ["client", "process"],
    createdAt: "2024-05-10 14:30",
    createdBy: "Legal Dept",
  },
  {
    id: "tpl-inv-1",
    name: "Tax Invoice & Billing Statement",
    category: "Invoices",
    fileName: "tax_invoice_statement.docx",
    templateText: `OFFICIAL TAX INVOICE & BILLING STATEMENT

Invoice Number: {invoice_number}
Invoice Date: {current_date}
Due Date: {due_date}
Payment Status: {payment_status}

Billed To:
Client Name: {client_name}
Email: {email}
Phone: {phone}
Address: {location}

Service Breakdown & Itemized Charges:
{line_items_summary}

Tax & Totals:
Subtotal: {subtotal}
Tax: {tax_amount}
Total Due: {total_amount}

Payment Instructions & Bank Details:
Bank: Global Health Care Trust Bank
Account Name: MantraCare Healthcare Services
Account / IBAN: MC-US-992014882
Payment Terms: Net 15 days upon receipt

Issued By: {responsible}
Organization: MantraCare Healthcare Services`,
    extractedFields: ["invoice_number", "current_date", "due_date", "payment_status", "client_name", "email", "phone", "location", "line_items_summary", "subtotal", "tax_amount", "total_amount", "responsible"],
    fieldMappings: [
      { templateField: "invoice_number", mappedFieldKey: "invoice_number", label: "Invoice Number" },
      { templateField: "current_date", mappedFieldKey: "date", label: "Invoice Date" },
      { templateField: "due_date", mappedFieldKey: "due_date", label: "Due Date" },
      { templateField: "payment_status", mappedFieldKey: "payment_status", label: "Payment Status" },
      { templateField: "client_name", mappedFieldKey: "name", label: "Client Full Name" },
      { templateField: "email", mappedFieldKey: "email", label: "Email Address" },
      { templateField: "phone", mappedFieldKey: "phone", label: "Phone Number" },
      { templateField: "location", mappedFieldKey: "location", label: "Location" },
      { templateField: "line_items_summary", mappedFieldKey: "line_items_summary", label: "Line Items Summary" },
      { templateField: "subtotal", mappedFieldKey: "subtotal", label: "Subtotal" },
      { templateField: "tax_amount", mappedFieldKey: "tax_amount", label: "Tax Amount" },
      { templateField: "total_amount", mappedFieldKey: "total_amount", label: "Total Amount" },
      { templateField: "responsible", mappedFieldKey: "responsible", label: "Billing Officer" },
    ],
    entities: ["invoice"],
    createdAt: "2024-05-20 16:00",
    createdBy: "Finance Dept",
  },
  {
    id: "tpl-claim-cover",
    name: "Final claim cover letter",
    category: "Claims",
    fileName: "final_claim_cover_letter.docx",
    templateText: `{hospital_name}
{hospital_address}

Date: {current_date}

To,
{insurer_name} {tpa_name}

Subject: Final claim submission. Claim no. {insurer_claim_number}

Patient: {patient_name}
Policy number: {policy_number}
Diagnosis: {diagnosis}
Procedure: {procedure}
Admission: {admission_date}    Discharge: {discharge_date}
Final bill amount: {final_bill_amount}

Please find the enclosed documents for settlement of the above claim.

For {hospital_name}
{stamp}`,
    extractedFields: [],
    fieldMappings: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    createdBy: "System",
    entities: ["claim"],
  },
  {
    id: "tpl-claim-summary",
    name: "Claim summary",
    category: "Claims",
    fileName: "claim_summary.docx",
    templateText: `CLAIM SUMMARY

Claim no.: {claim_number}
Patient: {patient_name}
Insurer: {insurer_name} {tpa_name}
Policy number: {policy_number}
Diagnosis: {diagnosis}
Procedure: {procedure}
Treating doctor: {treating_doctor}
Claimed: {claimed_amount}
Approved: {approved_amount}`,
    extractedFields: [],
    fieldMappings: [],
    createdAt: "2026-01-01T00:00:00.000Z",
    createdBy: "System",
    entities: ["claim"],
  },
  {
    id: "tpl-inv-receipt",
    name: "Payment Receipt & Proof of Payment",
    category: "Invoices",
    fileName: "payment_receipt.docx",
    templateText: `PAYMENT RECEIPT & ACKNOWLEDGMENT

Receipt Number: {receipt_number}
Date of Payment: {current_date}
Payment Method: {payment_method}
Amount Paid: {amount_paid}

Received From:
Client Name: {client_name}
Email: {email}
Phone: {phone}

Transaction Summary:
Transaction Reference: {transaction_ref}
Associated Invoice: {invoice_number}
Balance Remaining: {balance_remaining}

Status: CONFIRMED & SETTLED
Cashier / Officer: {responsible}`,
    extractedFields: ["receipt_number", "current_date", "payment_method", "amount_paid", "client_name", "email", "phone", "transaction_ref", "invoice_number", "balance_remaining", "responsible"],
    fieldMappings: [
      { templateField: "receipt_number", mappedFieldKey: "receipt_number", label: "Receipt Number" },
      { templateField: "current_date", mappedFieldKey: "date", label: "Receipt Date" },
      { templateField: "client_name", mappedFieldKey: "name", label: "Client Full Name" },
      { templateField: "amount_paid", mappedFieldKey: "total_amount", label: "Amount Paid" },
      { templateField: "responsible", mappedFieldKey: "responsible", label: "Billing Officer" },
    ],
    entities: ["invoice"],
    createdAt: "2024-05-21 10:30",
    createdBy: "Finance Dept",
  },
  {
    id: "tpl-proc-sop",
    name: "Process SOP & Stage Execution Checklist",
    category: "General",
    fileName: "stage_sop_checklist.docx",
    templateText: `PROCESS SOP & STAGE EXECUTION PROTOCOL

Process Name: {process_name}
Current Stage: {stage_name}
Responsible Specialist: {responsible}
Execution Date: {current_date}

Client Information:
Client Name: {client_name}
Location: {location}
Phone: {phone}

Stage Checklist:
1. [ ] Verification of client profile and contact validity
2. [ ] Mandatory intake documentation completed and archived
3. [ ] Stakeholder communication sent via preferred channel
4. [ ] Stage milestone review signed off

Stage Handover Status: {status}
Sign-off: {responsible}`,
    extractedFields: ["process_name", "stage_name", "responsible", "current_date", "client_name", "location", "phone", "status"],
    fieldMappings: [
      { templateField: "process_name", mappedFieldKey: "process_name", label: "Process Name" },
      { templateField: "stage_name", mappedFieldKey: "stage_name", label: "Stage Name" },
      { templateField: "responsible", mappedFieldKey: "responsible", label: "Responsible Specialist" },
      { templateField: "current_date", mappedFieldKey: "date", label: "Current Date" },
      { templateField: "client_name", mappedFieldKey: "name", label: "Client Name" },
      { templateField: "location", mappedFieldKey: "location", label: "Location" },
    ],
    entities: ["process"],
    createdAt: "2024-05-22 14:15",
    createdBy: "Operations Dept",
  },
  {
    id: "tpl-appt-confirm",
    name: "Appointment Confirmation & Preparation Guide",
    category: "General",
    fileName: "appointment_confirmation.docx",
    templateText: `APPOINTMENT CONFIRMATION & PREPARATION GUIDE

Dear {client_name},

Your appointment has been confirmed. Below are your consultation details:

Appointment Date & Time: {appointment_date} at {appointment_time}
Provider / Specialist: {responsible}
Clinic / Location: {location}
Service Type: {service_name}

Important Preparation Guidelines:
- Please arrive 10 minutes prior to your scheduled time.
- Bring any relevant identification and medical records.
- If you need to reschedule, notify us at least 24 hours in advance.

Contact: {phone} | {email}
Issued By: MantraCare Scheduling Center`,
    extractedFields: ["client_name", "appointment_date", "appointment_time", "responsible", "location", "service_name", "phone", "email"],
    fieldMappings: [
      { templateField: "client_name", mappedFieldKey: "name", label: "Client Full Name" },
      { templateField: "appointment_date", mappedFieldKey: "date", label: "Appointment Date" },
      { templateField: "appointment_time", mappedFieldKey: "time", label: "Appointment Time" },
      { templateField: "responsible", mappedFieldKey: "responsible", label: "Provider Name" },
      { templateField: "location", mappedFieldKey: "location", label: "Clinic Location" },
    ],
    entities: ["appointment"],
    createdAt: "2024-05-23 09:45",
    createdBy: "Front Desk",
  },
  {
    id: "tpl-cms-1500",
    name: "CMS-1500 Health Insurance Claim Form",
    category: "General",
    fileName: "CMS_1500_Claim_Form.html",
    templateText: `CMS-1500 HEALTH INSURANCE CLAIM FORM

Claim Number: {claim_number}
Payer: {payer_name} | Member ID: {member_id}
Patient Name: {patient_name} | DOB: {patient_dob}
Service Date: {service_date} | Place of Service: {place_of_service}
Diagnosis (ICD-10): {icd_codes}
Procedures (CPT): {cpt_codes}
Rendering Provider: {provider_name} (NPI: {provider_npi})
Total Charge: {total_charge}`,
    htmlPreviewTemplate: `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><style>
body{font-family:Arial,sans-serif;font-size:12px;color:#111;margin:24px;}
.hdr{border-bottom:2px solid #b91c1c;padding-bottom:8px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;}
.hdr h1{font-size:16px;color:#b91c1c;margin:0;letter-spacing:.5px;}
.box{border:1px solid #d1d5db;border-radius:6px;padding:10px 12px;margin-bottom:10px;}
.lbl{font-size:10px;text-transform:uppercase;color:#6b7280;font-weight:700;margin-bottom:2px;}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
</style></head>
<body>
  <div class="hdr">
    <h1>CMS-1500 HEALTH INSURANCE CLAIM FORM</h1>
    <span>Claim #{claim_number}</span>
  </div>
  <div class="box grid">
    <div><div class="lbl">1a. Insured's ID Number</div><div>{member_id}</div></div>
    <div><div class="lbl">Payer Name</div><div>{payer_name}</div></div>
    <div><div class="lbl">2. Patient's Name</div><div>{patient_name}</div></div>
    <div><div class="lbl">3. Patient's Birth Date</div><div>{patient_dob}</div></div>
  </div>
  <div class="box grid">
    <div><div class="lbl">21. Diagnosis (ICD-10)</div><div>{icd_codes}</div></div>
    <div><div class="lbl">24A/D. Date &amp; CPT Procedures</div><div>{service_date} · {cpt_codes}</div></div>
    <div><div class="lbl">24J. Rendering Provider</div><div>{provider_name} (NPI: {provider_npi})</div></div>
    <div><div class="lbl">28. Total Charge</div><div><strong>{total_charge}</strong></div></div>
  </div>
</body>
</html>`,
    extractedFields: [
      "claim_number",
      "payer_name",
      "member_id",
      "patient_name",
      "patient_dob",
      "service_date",
      "place_of_service",
      "icd_codes",
      "cpt_codes",
      "provider_name",
      "provider_npi",
      "total_charge",
    ],
    fieldMappings: [
      { templateField: "claim_number", mappedFieldKey: "claimNumber", label: "Claim Number" },
      { templateField: "payer_name", mappedFieldKey: "payerName", label: "Payer Name" },
      { templateField: "member_id", mappedFieldKey: "memberId", label: "Member ID" },
      { templateField: "patient_name", mappedFieldKey: "patientName", label: "Patient Name" },
      { templateField: "service_date", mappedFieldKey: "serviceDate", label: "Service Date" },
      { templateField: "total_charge", mappedFieldKey: "totalCharge", label: "Total Charge" },
    ],
    entities: ["claim"],
    createdAt: "2026-01-01 09:00",
    createdBy: "Billing System",
  },
];

/** Helper to filter document templates against entity and admin scope rules */
export function isDocumentTemplateMatchingScope(
  template: DocumentTemplate,
  scope: { category?: string; industry?: string; location?: string; entity?: string }
): boolean {
  // Check entity match
  if (scope.entity && scope.entity !== "all" && scope.entity !== "All") {
    const templateEntities = template.entities || ["client", "process", "appointment", "invoice"];
    if (templateEntities.length > 0 && !templateEntities.includes(scope.entity as TemplateEntity)) {
      return false;
    }
  }

  // Check scoping rules
  if (!template.scopingRules || template.scopingRules.length === 0) {
    return true; // No scoping restrictions = global
  }

  const { category = "All", industry = "All", location = "All" } = scope;
  if (category === "All" && industry === "All" && location === "All") {
    return true;
  }

  return template.scopingRules.some((rule) => {
    // 1. Industry Category
    if (category !== "All" && category !== "All Categories" && rule.industryCategory && rule.industryCategory !== "All" && rule.industryCategory !== "All Categories") {
      if (rule.industryCategory.trim().toLowerCase() !== category.trim().toLowerCase()) {
        return false;
      }
    }

    // 2. Industries
    if (industry !== "All" && industry !== "All Industries" && rule.industries && rule.industries.length > 0) {
      const hasInd = rule.industries.some(
        (i) => i.trim().toLowerCase() === industry.trim().toLowerCase()
      );
      if (!hasInd) return false;
    }

    // 3. Locations
    if (location !== "All" && location !== "All Locations" && rule.locations && rule.locations.length > 0) {
      const hasLoc = rule.locations.some(
        (l) => l.trim().toLowerCase() === location.trim().toLowerCase()
      );
      if (!hasLoc) return false;
    }

    return true;
  });
}

/** Robust scope rule matching for automations that take ScopingRule[] */
export function isDocumentTemplateMatchingScopeRules(
  template: DocumentTemplate,
  stepRules: ScopingRule[] = [],
  entity?: TemplateEntity
): boolean {
  // 1. Check entity match
  if (entity && entity !== "all" as any) {
    const templateEntities = template.entities || ["client", "process", "appointment", "invoice"];
    if (templateEntities.length > 0 && !templateEntities.includes(entity)) {
      return false;
    }
  }

  // 2. Filter stepRules to only active/specific rules
  const activeStepRules = (stepRules || []).filter((r) => {
    const hasCategory = r.industryCategory && r.industryCategory !== "All" && r.industryCategory !== "All Categories";
    const hasInd = r.industries && r.industries.length > 0 && !r.industries.includes("All") && !r.industries.includes("All Industries");
    const hasLoc = r.locations && r.locations.length > 0 && !r.locations.includes("All") && !r.locations.includes("All Locations");
    return hasCategory || hasInd || hasLoc;
  });

  // If automation step has no specific scope rules, all templates for this entity match
  if (activeStepRules.length === 0) {
    return true;
  }

  // If the template has no scoping rules, it is global and available across all scopes!
  if (!template.scopingRules || template.scopingRules.length === 0) {
    return true;
  }

  // 3. Check if at least one active step rule overlaps with at least one template scoping rule
  return activeStepRules.some((stepRule) => {
    return template.scopingRules!.some((tplRule) => {
      // Industry Category check
      if (
        stepRule.industryCategory &&
        tplRule.industryCategory &&
        stepRule.industryCategory !== "All" &&
        stepRule.industryCategory !== "All Categories" &&
        tplRule.industryCategory !== "All" &&
        tplRule.industryCategory !== "All Categories"
      ) {
        if (stepRule.industryCategory.trim().toLowerCase() !== tplRule.industryCategory.trim().toLowerCase()) {
          return false;
        }
      }

      // Industries check
      const stepInds = (stepRule.industries || []).filter((i) => i !== "All" && i !== "All Industries");
      const tplInds = (tplRule.industries || []).filter((i) => i !== "All" && i !== "All Industries");
      if (stepInds.length > 0 && tplInds.length > 0) {
        const hasCommonInd = stepInds.some((si) =>
          tplInds.some((ti) => ti.trim().toLowerCase() === si.trim().toLowerCase())
        );
        if (!hasCommonInd) return false;
      }

      // Locations check
      const stepLocs = (stepRule.locations || []).filter((l) => l !== "All" && l !== "All Locations");
      const tplLocs = (tplRule.locations || []).filter((l) => l !== "All" && l !== "All Locations");
      if (stepLocs.length > 0 && tplLocs.length > 0) {
        const hasCommonLoc = stepLocs.some((sl) =>
          tplLocs.some((tl) => tl.trim().toLowerCase() === sl.trim().toLowerCase())
        );
        if (!hasCommonLoc) return false;
      }

      return true;
    });
  });
}

export function getStoredDocumentTemplates(): DocumentTemplate[] {
  try {
    const raw = sessionStorage.getItem("clientDocumentTemplates");
    if (raw) {
      const parsed: DocumentTemplate[] = JSON.parse(raw);
      const parsedIds = new Set(parsed.map((p) => p.id));
      const missingInitials = INITIAL_DOCUMENT_TEMPLATES.filter((init) => !parsedIds.has(init.id));
      const merged = [...parsed, ...missingInitials];
      return merged.map((t) => {
        if (t.id === "tpl-inv-1" || t.id === "tpl-inv-receipt") {
          return { ...t, category: "Invoices", entities: ["invoice"] };
        }
        if (t.category?.toLowerCase() === "identification") return { ...t, category: "General" };
        if (t.category?.toLowerCase() === "contract") return { ...t, category: "Consent forms" };
        if (t.category?.toLowerCase() === "financial") return { ...t, category: "General" };
        return t;
      });
    }
  } catch {}
  return INITIAL_DOCUMENT_TEMPLATES;
}

export function saveDocumentTemplate(template: DocumentTemplate): void {
  const current = getStoredDocumentTemplates();
  const existingIdx = current.findIndex((t) => t.id === template.id);
  let updated: DocumentTemplate[];
  if (existingIdx >= 0) {
    updated = [...current];
    updated[existingIdx] = template;
  } else {
    updated = [template, ...current];
  }
  sessionStorage.setItem("clientDocumentTemplates", JSON.stringify(updated));
  window.dispatchEvent(new Event(DOCUMENT_TEMPLATES_EVENT));

  if (template.category) {
    saveTemplateCategory(template.category);
  }
}

export function deleteDocumentTemplate(id: string): void {
  const current = getStoredDocumentTemplates();
  const updated = current.filter((t) => t.id !== id);
  sessionStorage.setItem("clientDocumentTemplates", JSON.stringify(updated));
  window.dispatchEvent(new Event(DOCUMENT_TEMPLATES_EVENT));
}

const DEFAULT_TEMPLATE_KEY_PREFIX = "mantra_default_doc_template_";

export function getDefaultDocumentTemplateId(entity: TemplateEntity = "invoice"): string {
  try {
    const saved = localStorage.getItem(`${DEFAULT_TEMPLATE_KEY_PREFIX}${entity}`);
    if (saved) return saved;
  } catch {}
  if (entity === "invoice") return "tpl-inv-1";
  if (entity === "claim") return "tpl-claim-cover";
  if (entity === "appointment") return "tpl-appt-confirm";
  if (entity === "process") return "tpl-proc-sop";
  return "";
}

export function setDefaultDocumentTemplate(entity: TemplateEntity, templateId: string): void {
  try {
    localStorage.setItem(`${DEFAULT_TEMPLATE_KEY_PREFIX}${entity}`, templateId);
  } catch {}
  window.dispatchEvent(new Event(DOCUMENT_TEMPLATES_EVENT));
}

export function getDefaultDocumentTemplate(entity: TemplateEntity = "invoice"): DocumentTemplate | null {
  const templates = getStoredDocumentTemplates();
  const defaultId = getDefaultDocumentTemplateId(entity);
  const byId = templates.find((t) => t.id === defaultId);
  if (byId) return byId;
  const scoped = templates.filter(
    (t) =>
      t.entities?.includes(entity) ||
      (entity === "invoice" && (t.category || "").toLowerCase() === "invoices")
  );
  return scoped[0] || templates[0] || null;
}

function isAbdmEnabledForActiveOrg(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const orgId = getActiveAbdmOrgId();
    const raw = window.localStorage?.getItem("mantra_abdm_mock_v1");
    if (!raw) return false;
    const all = JSON.parse(raw) as Record<string, { settings?: { enabled?: boolean } }>;
    return Boolean(all?.[orgId]?.settings?.enabled);
  } catch {
    return false;
  }
}

export function getStoredTemplateCategories(): string[] {
  const abhaCats = isAbdmEnabledForActiveOrg() ? [...ABDM_RECORD_TYPES] : [];
  try {
    const raw = sessionStorage.getItem("clientTemplateCategories");
    if (raw) {
      const parsed: string[] = JSON.parse(raw);
      const legacyToExclude = new Set(["identification", "contract", "financial"]);
      const filtered = parsed.filter((c) => !legacyToExclude.has(c.toLowerCase()));
      return Array.from(new Set([...DEFAULT_TEMPLATE_CATEGORIES, ...abhaCats, ...filtered]));
    }
  } catch {}
  return Array.from(new Set([...DEFAULT_TEMPLATE_CATEGORIES, ...abhaCats]));
}

export function saveTemplateCategory(category: string): void {
  const trimmed = category.trim();
  if (!trimmed) return;
  const current = getStoredTemplateCategories();
  if (!current.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
    const updated = [...current, trimmed];
    sessionStorage.setItem("clientTemplateCategories", JSON.stringify(updated));
    window.dispatchEvent(new Event(DOCUMENT_CATEGORIES_EVENT));
  }
}

/** Helper to extract unique variables inside {}, {{}}, «», or [] from template text */
export function extractTemplateFields(text: string): string[] {
  if (!text) return [];
  const matches = new Set<string>();

  // 1. Double curly: {{ field }}
  const doubleCurlyRegex = /\{\{\s*([a-zA-Z0-9_\- ]+?)\s*\}\}/g;
  let m;
  while ((m = doubleCurlyRegex.exec(text)) !== null) {
    if (m[1] && m[1].trim()) matches.add(m[1].trim());
  }

  // 2. Single curly: { field }
  const singleCurlyRegex = /\{\s*([a-zA-Z0-9_\- ]+?)\s*\}/g;
  while ((m = singleCurlyRegex.exec(text)) !== null) {
    if (m[1] && m[1].trim()) matches.add(m[1].trim());
  }

  // 3. Guillemets: «field»
  const guillemetsRegex = /«\s*([a-zA-Z0-9_\- ]+?)\s*»/g;
  while ((m = guillemetsRegex.exec(text)) !== null) {
    if (m[1] && m[1].trim()) matches.add(m[1].trim());
  }

  // 4. Square brackets: [DocumentNumber], [PatientName] (at least 2 chars, letters/numbers/underscore)
  const squareBracketRegex = /\[\s*([a-zA-Z0-9_]{2,})\s*\]/g;
  while ((m = squareBracketRegex.exec(text)) !== null) {
    if (m[1] && m[1].trim()) matches.add(m[1].trim());
  }

  return Array.from(matches);
}
