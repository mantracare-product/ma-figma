# Claim Generation Drawer — Fields & Structure

Source of truth:
- [`CreateClaimDrawer.tsx`](file:///E:/mantra-assist/src/app/components/claims/CreateClaimDrawer.tsx) — delegates directly to [`ClaimDetailDrawer.tsx`](file:///E:/mantra-assist/src/app/components/claims/ClaimDetailDrawer.tsx) so Create and View/Edit share the exact same layout, ribbon, cards, tabs, and activity panel.
- [`claimFormSpec.ts`](file:///E:/mantra-assist/src/lib/claimFormSpec.ts) — defines all sections, fields, types, visibility rules, bindings, and stage requirements (`CLAIM_SPEC`, `CLAIM_LISTS`).

---

## 1. How Creation Works

When staff open **+ New claim** (`isCreateMode = true`), the drawer renders the sections from `CLAIM_SPEC` driven by:
- **Region (`@region`)**: `US` (CMS-1500 / UB-04 / ADA) or `IN` (India cashless / pre-auth & final claim).
- **Form type (`@claimForm`)**: `professional` (CMS-1500 / 837P), `institutional` (UB-04 / 837I), or `dental` (ADA / 837D).
- **Stage / Moment (`req`)**:
  - `ALWAYS` — required immediately to create/save the claim.
  - `FIRST` — required before first send (pre-auth in India, submit in US).
  - `SUBMIT` — required to submit a US claim.
  - `PREAUTH` / `PREAUTH_OK` / `FINAL` / `FINAL_OK` — India pre-auth & discharge stages.
  - `ROW` — required on each row when a table/repeatable group has rows.
  - `SHOWN` — required when the field's visibility condition is met.

Most patient, policy, provider, diagnosis, and charge fields **auto-fill (`bind`)** once **Patient**, **Appointment**, **Encounters**, and **Policy** are picked in **Claim links** and **Insurance**.

---

## 2. Sections & Fields

### 2.1 Claim links (`sec-clm-links`) — Always visible
| Label | Key | Type | Requirement | Auto-bind / Notes |
|---|---|---|---|---|
| Claim ID | `claim_number` | `text` | `ALWAYS` | Read-only, auto-generated |
| Patient | `claim_client` | `select` | `ALWAYS` | Picks contact |
| Appointment | `claim_appointment` | `select` | Optional | Picks appointment for the patient |
| Encounters | `claim_encounters` | `multiselect` | Optional | Picks clinical encounters |

---

### 2.2 Patient (`sec-clm-patient`) — Collapses after send; locks after first send
| Label | Key | Type | Requirement | Region | Auto-bind |
|---|---|---|---|---|---|
| Name | `client_name` | `text` | `FIRST` | All | `contact.name` |
| Date of birth | `patient_dob` | `date` | `FIRST` | All | `contact.dob` |
| Sex | `patient_sex` | `select` (`male`, `female`, `other`) | `FIRST` | All | `contact.gender` |
| Phone | `client_phone` | `tel` | Optional | All | `contact.phone` |
| Occupation | `patient_occupation` | `text` | Optional | IN | `contact.occupation` |
| Address | `patient_address` | `text` | `FIRST` | All | `contact.fullAddress` |
| Attendant & family doctor (`attendant_group`) | `attendant_phone`, `family_physician_name`, `family_physician_phone` | `tel`, `text`, `tel` | Optional | IN | — |

---

### 2.3 Insurance (`sec-clm-insurance`) — Collapses after send; locks after first send
| Label | Key | Type | Requirement | Region | Auto-bind |
|---|---|---|---|---|---|
| Policy | `claim_policy` | `select` | `ALWAYS` | All | Patient's saved payers |
| Other policy | `secondary_policy` | `select` | Optional | All | Secondary payer |

**Policy details (`policy_group`, read from selected policy):**
- `payer_name` (Insurer, `FIRST`), `payer_id` (Payer ID, `SUBMIT`, US), `plan_type` (US), `tpa_name` (IN), `policy_no` (`PREAUTH`, IN), `policy_number` (Member / card ID, `FIRST`), `group_number` (US), `corporate_name` (IN), `employee_id` (IN), `policy_valid_till`, `eligibility_status` (read-only).

**Policyholder (`subscriber_group`, US only):**
- `subscriber_relationship` (`self`, `spouse`, `child`, `other`, `SUBMIT`), `subscriber_name` (`SUBMIT`), `subscriber_dob`, `subscriber_sex`, `subscriber_address`.

**Other policy details (`secondary_group`, shown when `secondary_policy` is set):**
- `secondary_payer`, `secondary_member_id`, `secondary_holder`.

---

### 2.4 Visit and providers (`sec-clm-details`) — Collapses after send; locks after first send
**Visit (`visit_group`):**
| Label | Key | Type | Requirement | Region | Auto-bind |
|---|---|---|---|---|---|
| Service from | `service_date` | `date` | `SUBMIT` | US | `encounters.firstDate`, `appointment.date` |
| Service to | `service_date_to` | `date` | `SUBMIT` | US | `encounters.lastDate` |
| Place of service | `place_of_service` | `select` (`11` Office default, `02`, `10`, `12`, `21`, `22`, `23`, `24`) | `SUBMIT` | US | `encounters.placeOfService` |
| Prior authorization no. | `prior_auth_number` | `text` | Optional | US | `appointment.priorAuthNumber` |
| Treating doctor | `rendering_provider` | `text` | `FIRST` | All | `encounters.providerName`, `appointment.providerName` |
| Doctor NPI | `rendering_npi` | `text` | `SUBMIT` | US | `teamMember.npi` |
| Doctor phone | `doctor_phone` | `tel` | `PREAUTH` | IN | `teamMember.phone` |
| Doctor qualification | `doctor_qualification` | `text` | `PREAUTH` | IN | `teamMember.qualification` |
| Registration no. and state | `doctor_registration_no` | `text` | `PREAUTH` | IN | `teamMember.registrationNo` |

**Other providers (`other_providers`, US repeatable):** `role` (`DN` Referring, `DK` Ordering, `DQ` Supervising, `attending`, `operating`), `name`, `npi`.

**Billing provider (`billing_provider_group`, US only):** `billing_name`, `provider_npi` (Billing NPI), `billing_tax_id`, `billing_tax_id_type` (`EIN` / `SSN`), `billing_phone`, `billing_address` (all `SUBMIT`), plus `facility`, `facility_npi`.

**Hospital (`hospital_group`, IN only):** `hospital_name`, `hospital_rohini`, `hospital_payer_code`, `hospital_address`, `hospital_email`.

---

### 2.5 Diagnosis and charges (`sec-clm-coding`)
- **Diagnoses (`diagnoses` table, max 12, `FIRST`, auto-bound from `encounters.diagnoses`):**
  - `letter` (read-only A–L), `code` (`icd_code`, `ROW`), `description` (`text`, `ROW`), `dx_type` (`primary` / `additional` / `comorbidity`, `FINAL`, IN).
- **Procedures (`procedures` table, max 6, `cashless` / `institutional`, auto-bound from `encounters.procedures`):**
  - `code` (ICD-10-PCS, `FINAL`), `name` (`ROW`), `side` (`right` / `left` / `both` / `na`), `date` (`FINAL`).
- **Charges (`service_lines` table, `SUBMIT`, auto-bound from `encounters.lines` / `invoice.lines`):**
  - `date` (`ROW`), `service` (`ROW`), `charge_head` (IN, `FINAL`), `code_system` (US `CPT`/`HCPCS`/`CDT`, `SUBMIT`), `code` (`cpt_code`, `SUBMIT`), `modifiers` (US `multiselect`), `dx_pointers` (US `SUBMIT`), `revenue_code` (Institutional, `SUBMIT`), `tooth_number` / `tooth_surface` / `oral_cavity_area` (Dental), `units` (`ROW`, default `1`), `rate` (`ROW`), `amount` (read-only `units * rate`), `expected` (US read-only, from `payerRatesStore` or `"No rate"`).
- **Total claimed (`billed_amount`, `money`, read-only, `FIRST`):** calculated from `calc.totalClaimed`.

---

### 2.6 US-only Optional / Form-Specific Sections
- **More claim details (`sec-clm-us-other`, collapsed by default):** `visit_related_to` (`none` default), `accident_date`, `claim_frequency` (`original` default), `auto_state` (if auto accident), `original_claim_ref` (if replacement/void), `line_extras` (`line_no`, `line_npi`, `ndc_code`, `ndc_qty`, `emergency`, `epsdt`).
- **Related dates (`sec-clm-related-dates`, collapsed by default):** `onset_date`, `onset_type`, `other_date`, `other_date_type`, `unable_work_from`, `unable_work_to`, `hospital_from`, `hospital_to`.
- **Billing options (`sec-clm-billing-options`, collapsed by default):** `accept_assignment` (default `true`), `patient_signature`, `benefits_assigned` (default `true`), `patient_paid` (default `0`), `outside_lab`, `outside_lab_charge`, `claim_note` (up to 71 chars).
- **Hospital claim details (`sec-clm-us-hospital`, Institutional only):** `stay_group` (`bill_type`, `us_admission_at`, `visit_priority`, `admission_source`, `us_discharge_hour`, `patient_status_code`, `admitting_dx`, `reason_dx`, `external_cause`) and `ub_codes` table (`kind`, `code`, `from`, `to`, `amount`).
- **Dental claim details (`sec-clm-us-dental`, Dental only):** `dental_group` (`dentist_license`, `missing_teeth`, `is_ortho`, `appliance_date`, `ortho_months`, `prosthesis_replacement`, `prior_placement_date`).

---

### 2.7 India-only Pre-Auth, Approvals, Discharge & Courier Sections
- **Pre-auth request (`sec-clm-preauth`):** `admission_group` (`admission_type`, `admission_date`, `expected_days`, `icu_days`, `room_type`), `illness_group` (`complaint`, `critical_findings`, `ailment_days`, `first_consultation`, `past_history`, `treatment_line`, `treatment_details`, `drug_route`, `other_treatment`), `chronic_illness` table, `estimate_group` (`est_room`, `est_investigation`, `est_icu`, `est_ot`, `est_fees`, `est_medicines`, `est_other`, `est_package`, `est_total`), `has_injury` + `accident_group`, `maternity_group`, `signed_preauth` (file).
- **Insurer decisions (`sec-clm-approvals`, after pre-auth sent):** `insurer_claim_no`, `initial_approval_group`, `enhancements`, `final_approval_group`.
- **Discharge and final bill (`sec-clm-discharge`, after initial approval):** `discharge_group` (`ip_number`, `discharge_date`, `discharge_status`), `final_bill_group` (read-only from invoice), `claim_documents` table.
- **Courier (`sec-clm-courier`, if hard copy required after final send):** `courier_date`, `courier_tracking`.

---

### 2.8 Post-Submission Sections (All Regions, after sent)
- **Insurer queries (`sec-clm-queries`):** `claim_queries` (`round`, `asked_on`, `question`, `reply`, `replied_on`, `files`).
- **Payment summary (`sec-clm-result`, read-only from Payments tab):**
  - US (`us_result_group`): `submitted_at`, `us_insurer_claim_no`, `allowed_amount`, `paid_amount`, `patient_responsibility`.
  - IN (`settlement_group`): `payment_amount`, `payment_tds`, `payment_deduction`, `payment_utr`, `payment_date`.
