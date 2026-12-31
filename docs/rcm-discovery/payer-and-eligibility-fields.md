# Adding a Payer & Checking Eligibility — Fields & Tooltips Reference

This document lists the sections, fields, and `InfoTooltip` text used in:
1. **Add / Edit Payer (Patient Insurance)** — [ClientPayerDrawer.tsx](file:///e:/mantra-assist/src/app/components/client/ClientPayerDrawer.tsx) + [TaskStyleSections.tsx](file:///e:/mantra-assist/src/app/components/ui/TaskStyleSections.tsx)
2. **Add / Edit Payer (Claims / Organization)** — [PayerDrawer.tsx](file:///e:/mantra-assist/src/app/components/claims/PayerDrawer.tsx) + [TaskStyleSections.tsx](file:///e:/mantra-assist/src/app/components/ui/TaskStyleSections.tsx)
3. **Verify Eligibility** — [EligibilityDrawer.tsx](file:///e:/mantra-assist/src/app/components/eligibility/EligibilityDrawer.tsx) + [eligibilityFormSpec.ts](file:///e:/mantra-assist/src/lib/eligibilityFormSpec.ts)

> **Tooltip fallback rule** (in `TaskStyleSections.tsx` & `EligibilityDrawer.tsx`):
> Every field displays `f.helpText || f.description || f.placeholder || "Configure <field label>."` in its `InfoTooltip`.

---

## 1. Add / Edit Payer (Patient Insurance — `payer` module)

> Note: The **Latest eligibility** (`sec-pay-eligibility`) section is excluded from `ClientPayerDrawer`.

### Section 1: Coverage details (`sec-payer-coverage`)
- **Section tooltip:** `Coverage details settings and details.`

| Field Key | Label | Type | Required / Visibility | Tooltip Shown |
|---|---|---|---|---|
| `payer` | Select Payer | `new_list` | Required | `Select payer...` |
| `payer_id` | Payer ID | `text` | Read-only · `region != "IN"` | `Configure payer id.` |
| `policy_name` | Policy | `new_list` | Shown when `payer` is selected | `Select policy...` |
| `covers` | Covers | `select` | Required (`medical` / `vision` / `dental`) | `Configure covers.` |
| `plan_type` | Plan Type | `select` | Optional | `Configure plan type.` |
| `member_id` | Member ID | `text` | Required | `Member ID` |
| `group_number` | Group Number | `text` | Optional | `Group #` |
| `tpa_name` | TPA | `text` | `region == "IN"` | `TPA name` |
| `policy_no` | Policy no. | `text` | `region == "IN"` | `Policy number` |
| `corporate_name` | Corporate name | `text` | `region == "IN"` | `Corporate name` |
| `employee_id` | Employee ID | `text` | `region == "IN"` | `Employee ID` |
| `effective_date` | Effective Date | `date` | Optional | `Configure effective date.` |
| `expiry_date` | Expiry Date | `date` | Optional | `Configure expiry date.` |
| `priority` | Priority | `select` | Optional (`Primary` / `Secondary` / `Tertiary`) | `Configure priority.` |

### Section 2: Subscriber (`sec-payer-subscriber`)
- **Section tooltip:** `Subscriber settings and details.`

| Field Key | Label | Type | Required / Visibility | Tooltip Shown |
|---|---|---|---|---|
| `relationship` | Relationship to patient | `select` | Required (`Self` / `Spouse` / `Child` / `Parent` / `Other`) | `Configure relationship to patient.` |
| `subscriber_dob` | Date of birth | `date` | Optional | `Configure date of birth.` |
| `subscriber_name` | Subscriber name | `text` | Optional | `Subscriber name` |

### Section 3: Insurance card (`sec-payer-card`)
- **Section tooltip:** `Insurance card settings and details.`

| Field Key | Label | Type | Required / Visibility | Tooltip Shown |
|---|---|---|---|---|
| `card_front` | Front | `file` | Optional | `Configure front.` |
| `card_back` | Back | `file` | Optional | `Configure back.` |

---

## 2. Add / Edit Payer (Claims / Organization — `orgPayer` module)

### Section 1: Payer details (`sec-opayer-details`)
- **Section tooltip:** `Payer details settings and details.`

| Field Key | Label | Type | Required | Tooltip Shown |
|---|---|---|---|---|
| `payer_name` | Select Payer | `new_list` | Required | `Select payer...` |
| `payer_edi_id` | Payer ID (EDI) | `text` | Optional | `00060` |
| `payer_kind` | Type | `select` | Optional | `Configure type.` |
| `payer_region` | Region | `select` | Optional | `Configure region.` |
| `payer_address` | Address | `text` | Optional | `Street, city, state, postal code` |
| `payer_policies` | Supported Policies | `multiselect` | Optional | `Policies offered by this payer.` |

### Section 2: Contact & submission (`sec-opayer-contact`)
- **Section tooltip:** `Contact & submission settings and details.`

| Field Key | Label | Type | Required | Tooltip Shown |
|---|---|---|---|---|
| `payer_phone` | Contact phone | `tel` | Optional | `+1 (555) 000-0000` |
| `payer_email` | Contact email | `email` | Optional | `claims@payer.com` |
| `payer_preauth_email` | Preauth email | `email` | Optional | `preauth@payer.com` |
| `payer_hard_copy` | Hard copy required | `yes_no` | Optional | `Claim documents must also be couriered to this payer.` |

---

## 3. Verify Eligibility (`EligibilityDrawer.tsx` & `eligibilityFormSpec.ts`)

### Section 1: Patient & Insurance (`sec-elg-who`)
- **Section tooltip:** `Select the patient and insurance policy to verify eligibility.`

| Field Key | Label | Type | Required / Visibility | Tooltip Shown |
|---|---|---|---|---|
| `elg_client` | Client | `select` | Required | `Configure client.` |
| `elg_payer` | Payer | `select` | Required | `Configure payer.` |
| `elg_claim` | Claim | `text` | Read-only · when opened from a claim | `Configure claim.` |

### Section 2: Auto-filled Details (Patient / Policy / Policyholder)
- **Section tooltip:** `Patient, policy, and policyholder details used for the eligibility check.`

#### Patient (`sec-elg-patient`)
| Field Key | Label | Type | Required / Visibility | Tooltip Shown |
|---|---|---|---|---|
| `elg_patient_name` | Name | `text` | Required | `As written on the insurance card` |
| `elg_patient_dob` | Date of birth | `date` | Required | `Configure date of birth.` |
| `elg_patient_sex` | Sex | `select` | Optional | `Configure sex.` |
| `elg_patient_phone` | Phone | `tel` | `region == "IN"` | `Configure phone.` |

#### Policy (`sec-elg-policy`)
| Field Key | Label | Type | Required / Visibility | Tooltip Shown |
|---|---|---|---|---|
| `elg_payer_name` | Insurer | `text` | Required | `Configure insurer.` |
| `elg_payer_id` | Payer ID | `text` | Required · Read-only · `US` + `Through Mantra` | `Configure payer id.` |
| `elg_covers` | Covers | `select` | Required · `US` | `Configure covers.` |
| `elg_plan_type` | Plan type | `select` | `US` | `Configure plan type.` |
| `elg_member_id` | Member ID | `text` | Required · `US` | `Configure member id.` |
| `elg_group_number` | Group number | `text` | `US` | `Configure group number.` |
| `elg_tpa_name` | TPA | `text` | `IN` | `Configure tpa.` |
| `elg_policy_no` | Policy no. | `text` | Required · `IN` | `Configure policy no..` |
| `elg_card_id` | Member / card ID | `text` | `IN` | `Configure member / card id.` |
| `elg_corporate_name` | Corporate name | `text` | `IN` | `Configure corporate name.` |
| `elg_employee_id` | Employee ID | `text` | `IN` | `Configure employee id.` |
| `elg_valid_till` | Valid till | `date` | Optional | `Configure valid till.` |

#### Policyholder (`sec-elg-subscriber`)
| Field Key | Label | Type | Required / Visibility | Tooltip Shown |
|---|---|---|---|---|
| `elg_relationship` | Relationship to patient | `select` | Required | `Configure relationship to patient.` |
| `elg_subscriber_name` | Name | `text` | Required | `Configure name.` |
| `elg_subscriber_dob` | Date of birth | `date` | Required · `US` | `Configure date of birth.` |

### Section 3: What to check (`sec-elg-request`)
| Field Key | Label | Type | Required / Visibility | Tooltip Shown |
|---|---|---|---|---|
| `check_method` | How to check | `select` | Required (`Through Mantra` / `Insurer or TPA portal` / `Phone`) | `Configure how to check.` |
| `service_date` | Service date | `date` | Required · `US` | `Configure service date.` |
| `admission_date` | Admission date | `date` | Required · `IN` | `Configure admission date.` |
| `service_type` | Service type | `select` | Required · `US` | `Configure service type.` |
| `treatment_type` | Treatment type | `select` | Required · `IN` | `Configure treatment type.` |
| `provider` | Doctor | `select` | `US` | `Configure doctor.` |
| `provider_npi` | NPI | `text` | Required · `US` + `Through Mantra` | `Configure npi.` |
| `planned_treatment` | Planned treatment | `text` | `IN` | `Configure planned treatment.` |
| `estimated_amount` | Estimated amount | `money` | `IN` | `Configure estimated amount.` |

### Section 4: Result (`sec-elg-result`, manual portal/phone entry)
| Field Key | Label | Type | Required / Visibility | Tooltip Shown |
|---|---|---|---|---|
| `result_status` | Result | `select` | Required | `Configure result.` |
| `failure_reason` | Reason | `textarea` | Required when `not_found` / `could_not_check` | `Configure reason.` |
| `plan_name` | Plan name | `text` | When `active` / `inactive` | `Configure plan name.` |
| `cover_start` | Cover starts | `date` | When `active` / `inactive` | `Configure cover starts.` |
| `cover_end` | Cover ends | `date` | When `active` / `inactive` | `Configure cover ends.` |
| `prior_auth_needed` | Prior authorization | `select` | `US` + `active` | `Configure prior authorization.` |
| `network_status` | Clinic in network | `select` | `US` + `active` | `Configure clinic in network.` |
| `copay_amount` | Copay | `money` | `US` + `active` | `Configure copay.` |
| `coinsurance_percent` | Coinsurance % (patient pays) | `number` | `US` + `active` | `Configure coinsurance % (patient pays).` |
| `deductible_total` | Deductible | `money` | `US` + `active` | `Configure deductible.` |
| `deductible_remaining` | Deductible left | `money` | `US` + `active` | `Configure deductible left.` |
| `oop_max` | Out-of-pocket maximum | `money` | `US` + `active` | `Configure out-of-pocket maximum.` |
| `oop_left` | Out-of-pocket left | `money` | `US` + `active` | `Configure out-of-pocket left.` |
| `exam_available_from` | Next eye exam from | `date` | `US` + `vision` + `active` | `Configure next eye exam from.` |
| `frames_allowance` | Frames allowance | `money` | `US` + `vision` + `active` | `Configure frames allowance.` |
| `frames_available_from` | Next frames from | `date` | `US` + `vision` + `active` | `Configure next frames from.` |
| `cashless_available` | Cashless at this hospital | `select` | Required · `IN` + `active` | `Configure cashless at this hospital.` |
| `sum_insured` | Sum insured | `money` | `IN` + `active` | `Configure sum insured.` |
| `cover_remaining` | Cover left | `money` | Required · `IN` + `active` | `Configure cover left.` |
| `policy_copay_percent` | Co-pay % (patient pays) | `number` | `IN` + `active` | `Configure co-pay % (patient pays).` |
| `room_limit` | Room rent limit | `text` | `IN` + `active` | `Configure room rent limit.` |
| `treatment_limit` | Limit for this treatment | `money` | `IN` + `active` | `Configure limit for this treatment.` |
| `waiting_period` | Waiting period | `select` | `IN` + `active` | `Configure waiting period.` |
| `not_covered` | Not covered | `textarea` | `active` | `Configure not covered.` |
| `spoke_to` | Spoke to | `text` | Required when `check_method == "phone"` | `Configure spoke to.` |
| `reference_no` | Reference no. | `text` | Optional | `Configure reference no..` |
| `proof_file` | Proof | `file` | Manual (`portal` / `phone`) | `Configure proof.` |
| `result_note` | Note | `textarea` | Optional | `Configure note.` |
