# Insurance & Claims: claim detail drawer, field inventory

Drawer: `src/app/components/claims/ClaimDetailDrawer.tsx` (opened from Insurance & Claims, from a contact's Insurance > Claims tab, and in create mode from "New claim").
The **Insurance** section of this drawer is covered in section 4. The two **Payer** drawers (contact Insurance tab, and Claims > All payers) are in the appendix.

## How to read this

| Source | Meaning |
|---|---|
| **Registry** | The field is defined in `FieldRegistryContext` (module `claim`), listed in Settings > Fields and Sections, and drawn by `FieldInputRenderer`. Admins can rename it, make it required or hide it. |
| **Registry + live choices** | A registry field, but the drawer fills in its dropdown options from data (patients, appointments, encounters, invoices). The label, type, required flag and position come from the registry. |
| **Hard-coded** | Written directly in a component (`ClaimOverviewCards.tsx`, `ClaimCodingCard.tsx`, the header). Not in the registry; it can't be renamed, hidden or made required from Settings. |

"Bound to" means which property of the saved claim the field reads and writes (`src/lib/claimFieldBinding.ts`). A registry field with no binding is a custom field: its value is kept in `mantra_claim_fieldvalues_<claimId>`.

Registry input types, and what draws them:

| `inputType` | Looks like | Value |
|---|---|---|
| `text` | single-line text box | string |
| `tel` | phone box with a country-flag picker | string |
| `email` | text box with an envelope icon | string |
| `date` | date picker (dd-mm-yyyy) | `YYYY-MM-DD` |
| `money` | box with the currency symbol (region currency) | number |
| `number` | numeric box | number |
| `select` / `list_select` | dropdown, one choice | option value |
| `multiselect` | dropdown, several choices | array of option values |
| `new_list` | dropdown fed by a list, can allow custom options | option value |
| `yes_no` | Yes / No pill buttons | boolean |
| `file` | upload button | document |

## 1. Header and tabs

| Control | Type | Source | Notes |
|---|---|---|---|
| Workflow | `PremiumSelect` dropdown | Hard-coded; choices come from the claim workflow store | Changing it moves the claim to that workflow's first stage. Disabled once the claim is raised to Mantra. |
| Stage ribbon | `ChevronStageRibbon` | Stages of the claim's workflow (process store) | Click to move stage; moving may open the required-fields modal. |
| Tabs: Overview, Payments, Documents | tab buttons | Hard-coded | Payments is the shared invoice Payments tab. |

Removed from the header: Configure Sections menu, the "n/11 details" chip, "+ Link invoice", "+ Link appointment", "Handled by".

## 2. Section: Patient & links (`sec-clm-links`)

Registry section. All five fields are registry fields, stacked in one column.

| Field (label) | Key | Type | Source | Bound to / choices | Required |
|---|---|---|---|---|---|
| Patient | `claim_client` | select | Registry + live choices | All patients; sets `patientId`, name, phone, email and the patient's first policy. Changing it clears appointment, invoice and encounters. Read-only on a saved claim. | No (checked on save) |
| Link appointment | `claim_appointment` | select | Registry + live choices | The selected patient's appointments; sets `appointmentId`, `appointmentTitle` | No |
| Link encounters | `claim_encounters` | multiselect | Registry + live choices | Encounters of the linked appointment (Encounter Flow); sets `encounterIds`. Disabled until an appointment is linked. | No |
| Invoice | `claim_invoice` | select | Registry + live choices | The patient's invoices; sets `invoiceId`, `invoiceNumber` | No |
| Region | `claim_region` | select | Registry (create mode only) | `region` (US or IN); also resets the payer | No |

## 3. Section: Patient (`sec-clm-patient`)

| Field | Key | Type | Source | Bound to |
|---|---|---|---|---|
| Patient / Insured Name | `client_name` | text | Registry | `patientName` (required) |
| Patient DOB | `patient_dob` | date | Registry | `patientDob` |
| Contact Phone | `client_phone` | tel | Registry | `patientPhone` |
| Contact Email | `client_email` | email | Registry | `patientEmail` |
| Address | `patient_address` | text | Registry | `patientAddress` |

## 4. Section: Insurance (`sec-clm-insurance`)

The section is registry-defined but its body is the hard-coded **Insurance card**, so none of these inputs are registry fields. The registry also holds three insurance fields (`payer_name` Insurance Payer, `policy_number` Member / Policy ID, `group_number` Group Number, all `text`) in this section, but they are not placed in it by default, so they don't show unless an admin adds them with "Add Field".

| Control | Type | Source | Bound to | Shown for |
|---|---|---|---|---|
| Policy | dropdown (`SelectField`) | Hard-coded; choices are the patient's saved policies | `insuranceId`, payer, `insuredId`, `tpaName`, `groupNumber` | All |
| Insurer | dropdown (`SelectField`) | Hard-coded; choices are the US or India payer list | `payer` | All |
| TPA | text (`TextField`) | Hard-coded | `tpaName` | India |
| Member ID (US) / Policy / card no. (India) | text | Hard-coded | `insuredId` | All |
| Group no. | text | Hard-coded | `groupNumber` | US |
| Claim type (Cashless / Reimbursement) | dropdown | Hard-coded | `claimType` | India |
| Secondary insurance | read-out + "+ Add" / "Change" link | Hard-coded | `secondaryInsuranceId` | All |
| Secondary policy | dropdown | Hard-coded; the patient's other policies | `secondaryInsuranceId` | When the link is open |
| Send by / Courier note | read-only text | Insurer directory | none | India |
| Verified badge, Check eligibility · 5 | badge, button | Hard-coded | `eligibility` (spends 5 mock credits) | All |
| Add policy: Insurer, Policy no., TPA | dropdown, text, text | Hard-coded mini form | Saves a new policy on the patient | All (TPA India) |

## 5. Section: Visit & claim details (`sec-clm-details`)

| Field | Key | Type | Source | Bound to | Shown for |
|---|---|---|---|---|---|
| Claim ID | `claim_number` | text | Registry (required) | `claimNumber` | All |
| Date of Service | `service_date` | date | Registry (required) | `serviceDate` | All |
| Billed Charge Amount | `billed_amount` | money | Registry (required; also required at "Preauth raised") | `totalCharge`; read-only when the claim has encounters | All |
| Claim Format Type | `claim_type` | new_list (Professional 837P, Institutional 837I, Dental 837D) | Registry | `formType` | US |
| Place of Service | `place_of_service` | text | Registry | `placeOfService` | US |
| Facility | `facility` | text | Registry | `facility` | All |
| Rendering provider / treating doctor | `rendering_provider` | text | Registry | `renderingProviderName` | All |
| Supervising provider | `supervising_provider` | text | Registry | `supervisingProviderName` | US |
| Referring provider | `referring_provider` | text | Registry | `referringProviderName` | US |
| Provider NPI | `rendering_npi` | text | Registry | `renderingProviderNpi` | US |
| Admission date | `admission_date` | date | Registry | `admissionDate` | India |
| Discharge date | `discharge_date` | date | Registry (also a stage field, required at Final raised, Final claim and Submitted) | `dischargeDate` | India |

Region hiding is the table `REGION_HIDDEN_FIELDS` in `claimFieldBinding.ts`.

## 6. Section: Diagnosis and charges (`sec-clm-coding`)

Hard-coded body (`ClaimCodingCard.tsx`). Edited with an Edit button, then saved to the claim.

| Control | Type | Source | Bound to |
|---|---|---|---|
| Diagnosis code (A to D, up to 4) | `ICDCodeInput` (code search) | Hard-coded; US uses ICD-10-CM, India ICD-10 | `diagnosisCodes[].code`, description from the picked code |
| Line description / package | text (India has a suggestion list) | Hard-coded | `lines[].description` |
| Line code (CPT, India: insurer code) | text, monospace | Hard-coded | `lines[].cptCode` |
| Qty | number | Hard-coded | `lines[].units` |
| Charge / Rate | number | Hard-coded | `lines[].chargeAmount` |
| Add line, remove line, remove diagnosis | buttons | Hard-coded | |

The section is read-only only when Mantra manages the claim. Modifier and diagnosis-pointer columns and the source-encounter chip for claims built from encounters are not built yet.

## 7. Section: Preauth details (`sec-clm-preauth`)

Hard-coded (`PreauthCard`). Two layouts.

**US** (prior auth): Procedure (text), Procedure code (CPT) (text), Expected days (number), Type (dropdown: Planned, Emergency), Signed prior auth (file upload, `signedPreauth`).

**India**:

| Group | Controls and types |
|---|---|
| Complaint | Complaint and findings (textarea), Duration in days (number), First consultation (date), Past history (textarea) |
| Chronic illness | Ten checkboxes (diabetes, heart disease, hypertension, hyperlipidaemia, osteoarthritis, asthma / COPD, cancer, alcohol / drug use, HIV / STD, other), each with a "Since" text box that appears when checked |
| Line of treatment | Five checkboxes: Medical, Surgical, Intensive care, Investigation, Non-allopathic |
| Surgery and doctor | Surgery name (text), Procedure code (text), Doctor phone (tel), Qualification (text), Registration no. (text) |
| Admission | Type (dropdown), Admission time (time), Room type (text), Expected days (number), ICU days (number) |
| Estimate | Eight number boxes: Room per day, Investigations, ICU, OT, Professional fees, Medicines / consumables / implants, Other, Package |
| Other | Attendant phone (tel), Occupation (text), Employee ID / corporate (text), Family physician (text), Other health insurance (dropdown Yes / No) |
| Accident (checkbox opens it) | Date of injury (date), FIR no. (text), Reported to police (checkbox), Alcohol or substance involved (checkbox) |
| Maternity (checkbox opens it) | G, P, L, A (numbers), Expected delivery (date) |
| Signed form | Signed preauth (file upload) |

All stored in `preauthDetails` on the claim. None are registry fields.

## 8. Sections: Approvals, Queries, Courier, Closure

All hard-coded. Courier and Closure appear only when they apply (courier: India and the insurer needs hard copy; closure: the claim is Denied or Cancelled).

| Section | Control | Type | Bound to |
|---|---|---|---|
| Approvals | Insurer claim no. | text | `insurerClaimNo` |
| | Final bill amount | money | `finalBillAmount` |
| | Initial approved amount | money | `initialApprovedAmount` |
| | Initial approval letter | file | `initialApprovalLetter` |
| | Final approved amount | money | `finalApprovedAmount` |
| | Final approval letter | file | `finalApprovalLetter` |
| Queries | Round (preauth / final; not for reimbursement) | dropdown | new query |
| | What was asked | textarea | new query |
| | Reply (per query) | textarea | `queries[].reply` |
| | Attach (per query) | file | `queries[].attachments` |
| Courier | Courier date | date | `courier.date` |
| | Tracking / POD no. | text | `courier.trackingNo` |
| Closure | Reason | dropdown (`CLOSURE_REASONS`) | `closure.reason` |
| | Note | text | `closure.note` |

## 9. Registry fields that exist but are not in any section

These are `claim` registry fields. They are not in the drawer body. They matter in two places: the **required-fields prompt** when a claim moves stage, and "Add Field" for admins.

| Group | Fields (key, type) |
|---|---|
| Stage fields (`sec-clm-stage`, section hidden from the body) | `signed_preauth` file; `initial_approved_amount` money; `insurer_claim_no` text; `initial_approval_letter` file; `final_bill_amount` money; `final_approved_amount` money; `final_approval_letter` file; `courier_date` date; `payment_utr` text; `payment_amount` money; `payment_date` date; `closure_reason` list_select |
| Billing (`sec-clm-billing`, no longer shown) | `diagnosis_codes` text; `procedure_codes` text; `provider_npi` text (Billing Provider NPI); `prior_auth_number` text; `allowed_amount` money; `paid_amount` money |
| Insurance (`sec-clm-insurance`, not placed) | `payer_name`, `policy_number`, `group_number` (text) |

Several stage fields duplicate hard-coded inputs above (Approvals, Courier, Closure, Signed preauth, Discharge date). The same value can be asked for in the stage prompt (registry field) and typed in the card (hard-coded input), and the two are stored in different places.

## 10. Totals

| | Count |
|---|---|
| Registry fields drawn in the drawer body | 22 (5 links, 5 patient, 12 visit and claim details; 4 of the links are dynamic selects) |
| Hard-coded input controls in table / upload sections | about 60 (Insurance 11, Diagnosis and charges 4 per row, US Preauth 5, India Preauth about 45, Approvals 6, Queries 4, Courier 2, Closure 2) |
| Registry fields defined but not placed | 21 |

## Appendix: the two Payer drawers

**A. Contact > Insurance > Payers > Add Payer** (patient's policy). Registry module `payer`, `DraggableOverviewSections`, two columns.

| Field | Key | Type | Required |
|---|---|---|---|
| Payer | `payer` | new_list | Yes |
| Payer ID | `payer_id` | text (read-only, filled from the payer) | No |
| Covers | `covers` | select (medical, vision, dental) | Yes |
| Plan Type | `plan_type` | select | No |
| Member ID | `member_id` | text | Yes |
| Group Number | `group_number` | text | No |
| Effective Date, Expiry Date | `effective_date`, `expiry_date` | date | No |
| Priority | `priority` | select (a dropdown, the design shows a pill toggle) | No |
| Relationship to patient | `relationship` | select | Yes |
| Date of birth, Subscriber name | `subscriber_dob` date, `subscriber_name` text | | No |
| Front, Back (insurance card) | `card_front`, `card_back` | file | No |
| Copay, Coinsurance (%), Deductible left | `copay` money, `coinsurance` number, `deductible_left` money | read-only, filled by Check eligibility | No |

The Eligibility block (Verified badge, Check eligibility · 5 button) is hard-coded; its three fields use the registry renderer.

**B. Claims > All payers > Add Payer** (the clinic's own payer list). Registry module `orgPayer`, one column.

| Field | Key | Type | Required |
|---|---|---|---|
| Payer name | `payer_name` | text | Yes |
| Payer ID (EDI) | `payer_edi_id` | text | No |
| Type | `payer_kind` | select (Commercial, Medicare, Medicaid, Private) | No |
| Region | `payer_region` | select (United States, India) | No |
| Address | `payer_address` | text | No |
| Contact phone | `payer_phone` | tel | No |
| Contact email | `payer_email` | email | No |
| Preauth email | `payer_preauth_email` | email | No |
| Hard copy required | `payer_hard_copy` | yes_no | No |

Both drawers are fully registry-driven except the eligibility block in A. The usage counters (Patients, Claims) at the top of drawer B are read-only tiles.
