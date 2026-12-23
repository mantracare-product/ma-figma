# D. Data model: what exists today

Discovery only. No app code was changed. Everything below is read from `src/` (paths relative to the repo root).
**Every entity is mock/local data.** There is no backend: all of it lives in `localStorage` (a few in `sessionStorage`) of the browser. "Seeded" means the app writes sample rows on first load.

Region matters for money and codes: `localStorage.mantra_claim_region` (default `IN`, rupee). Nothing in `src` ever writes it (`src/lib/claimsStore.ts:501-503`, `src/lib/regionMoney.ts:2-4`). US view was reached only by setting it by hand in the browser.

## 1. Entity map (as built)

```
Client (Contact) --1..n--> Appointment      (match by clientId OR email/phone/name)
Client            --0..n--> ClientInsurance (mantra_client_insurance_v1)   [no UI mounted]
Client            --free text--> active_insurances_group / archived_insurances_group  (inside client record)
Appointment       --0..1--> Invoice          (appointment.invoiceId, one invoice per appointment)
Appointment       --1--> Service             (single serviceId)
Appointment       --?--> Process instance    NO LINK (not found)
Appointment       --n--> SessionNote         (note.appointmentId)
Client+process   --1--> CallLog "process instance" (id PRC-<clientId>)  -> flat custom field values
Invoice           --0..n--> Claim            (invoice.claimIds[] and claim.invoiceId)
Claim             --1--> Payer (snapshot)    (claim.payer, one payer per claim)
Claim             --0..1--> Appointment      (claim.appointmentId)
Claim / Invoice   --n--> Payment             (payment.claimId / payment.invoiceId)
Encounter         NOT FOUND (no type, store or route)
Diagnosis (entity) NOT FOUND (only claim.diagnosisCodes[] and a table field in a process template)
```

## 2. Patient / Contact

| | |
|---|---|
| Type | `Client` in `src/data/canonicalClients.ts:23-50`. A second, different `Client` interface and a second 30-record seed exist in `src/app/pages/ClientProfile.tsx:164-220` |
| Storage | `localStorage clients_<orgId>` (`clients_demo`, `clients_eye-mantra`, `clients_signup`) plus mirrors `clients` (local and session). `src/lib/clientsStore.ts` |
| Seed | `initialClients`: 80 records (20 each Lead, Client, Supplier, Vendor). Org "Eye Mantra" gets the 20 "Client" records (shown as Patients), demo org gets the 20 Leads (`clientsStore.ts:55-70`). No seed has insurance, DOB, or any `*_group` data |
| Fields on type | id, name, email, phone, country, countryCode, countryFlag, processes[], stage, responsible, lastContact, status, source, contactType, contact_type (duplicate), leadAttribution, companyName, jobPosition, numberOfEmployees, location, visibleFieldKeys, customSections, age, gender, relation, plus an index signature `[key: string]: any` that holds all registry fields (`date_of_birth`, `active_insurances_group`, `hx_*` ...) |
| Required | only `name` (`ClientProfile.tsx:1170-1255`) |
| Categories | Lead, Patient, Supplier, Vendor (`src/lib/contactCategoriesStore.ts:14-19`, `ma_contact_categories`). `"Patient"` is not in the `ContactType` union; legacy value `"Client"` is mapped to Patient at read time |
| Stage | free string, not an enum. It is the stage name of the contact's process |
| Ids | four formats: `CL-<100..999 random>` (ClientProfile), `CL-0NN` (`addOrUpdateClient`), `CL-SIM-<ts>`, `CL-<last 4 of ms>` (dead code) |

Patient insurance, two unlinked places:

1. **Overview section "Insurance Providers"** (`sec-patient-insurance`): registry groups `active_insurances_group` and `archived_insurances_group` (`src/app/context/FieldRegistryContext.tsx:1714-1795`). Table sub-fields: UID (text), Insurance Provider (free text), Status (Active/Pending/Inactive; archived list: Archived/Expired/Inactive), Effective Date, Expiry Date, Policy Number, Group Number, Plan Type (PPO, HMO, EPO, POS, HDHP, Medicare, Medicaid, Other). Saved inside the client record.
2. **`ClientInsurance`** (`src/lib/clientInsuranceStore.ts:7-20`), key `mantra_client_insurance_v1`: `{id, clientId, insurerId, insurerName, tpaName?, policyNo, memberId?, groupNo?, holderName?, relation?, validTill?, priority: "primary"|"secondary"}`. No seed. Claims and invoices read only this store. The only UI that writes it is the claim drawer Insurance card "+ Add policy". `ClientInsuranceCard` (the card for this store) is imported in `ClientProfile.tsx:2` but never rendered.

Not found anywhere for a patient: subscriber / policyholder DOB, payer id, copay and deductible, eligibility result, insurance card images, primary/secondary on the Overview table.

## 3. Product & Service

| | |
|---|---|
| Type | `Service` in `src/lib/servicesStore.ts:14-44` |
| Storage | `localStorage ma_services_store` (read from `ma_services_demo` in demo mode, write always to `ma_services_store`: `servicesStore.ts:136-177`); per-contact assignment `ma_client_products` (`:47`); categories `ma_service_categories` |
| Seed | `DEFAULT_SERVICES` (4): Initial Consultation 99204 $150, Follow-up Visit 99213 $75, Dental Cleaning D1110 $120, X-Ray Imaging 70450 $80 (`servicesStore.ts:102-107`). Fallback `MOCK_SERVICES` (6) in `src/lib/mockServicesData.ts` |
| Fields | id, name, description, category, `cptCode?` (the only code field), duration, slotDuration, price, currency, tax (percent), isActive, availableForAppointment, showInAiReception, deliveryModes, requirePaymentForOnlineJoin, isPrepaid, prepaidDepositType/Amount, assignedEmployees, locationIds, maxSeats, locationSeats, locationEmployees, locationRooms, color, customFields |
| Not found | code system (CPT / HCPCS / CDT), ICD, modifiers, units, default diagnosis. `grep codeSystem\|code_system\|codeType` returns nothing |
| Other types | `AdminServiceItem` (`src/app/pages/admin/AdminProductsServices.tsx:36-56`, store `ma_admin_services_store_v2`, never read by the clinic catalogue); `MockService` (`src/app/types/invoiceTypes.ts:129-139`) |

## 4. Appointment

| | |
|---|---|
| Type | `Appointment` in `src/lib/appointmentService.ts:126-175` |
| Storage | `appointments_v1` in both sessionStorage and localStorage (`appointmentService.ts:393`); fresh workspace `appointments_<orgId>`. Seed is an empty array (`:402`). Per-appointment custom values `mantra_appt_fields_<id>`; draft `mantra_appt_draft_v1` |
| Fields | id (e.g. `APT-0101`), clientName/Email/Phone, clientId, employeeId, serviceId (one), date, time, duration, status, title, serviceName, employeeName, description, notes, tags, processId, stageId, invoiceId, location, sessionType, meeting fields, paymentRequirement, room fields, tokenNumber, checkedInAt, source, bookingType, `payment` (advance record) |
| Status | `scheduled`, `completed`, `cancelled`, `no-show`, `pending-accept`, `rescheduled`, `checked-in`. Only the first four are ever written; `checkInAppointment` only sets `checkedInAt` (`appointmentService.ts:1410-1432`) |
| Stages | workflow "Appointment Flow": Booked, Reminder, Session Started, Completed, Reschedule, No-show. No Cancelled stage (`src/lib/useProcessStore.ts:535-700`) |
| Not found | payer / insurance, eligibility, pre-auth, diagnosis, service lines, units, modifiers, encounter ids. `primaryInsurance` / `secondaryInsurance` exist only on a form-values type and are never read (`ScheduleAppointmentDrawer.tsx:95-96`) |
| Reception copy | `AppointmentSummary` (`src/reception/types/reception.ts:359-378`) in `ma_reception_mock_appointments`, a separate record. Walk-in also pushes a raw row into `appointments_v1` (`src/reception/lib/api/mockMaClient.ts:1471-1495`) |

## 5. Encounter / process (closest things; there is no Encounter entity)

| Concept | Where | What it holds |
|---|---|---|
| Process instance ("Patient Encounter" row) | `CallLog` in `src/lib/processLogsStore.ts:8-28`, key `callLogs` (plus `callLogs_<orgId>`). Id `PRC-<clientId>`. Unique per (clientId, process name): a second visit overwrites the first (`processLogsStore.ts:336-356`) | client, process name, current stage, dates, plus **all custom field values flat on the record** (`[key: string]: any`) |
| Legacy `Deal` | key `deals` | hard-coded demo rows with rupee amounts (`src/app/pages/Deals.tsx:97-101`) |
| Encounter field template | `src/app/data/seeds/ophthalmologyEncounter.ts` (registered in `FieldRegistryContext.tsx:1887-1890`) | sections Encounter Details, Assessment & Plan, Coding & Billing, Sign-off ... Dx table `ap_diagnoses` (ICD-10, eye, status, plan; `:921-952`); CPT table `bill_cpt` (cpt, modifiers [RT, LT, 50, 25, 59, 24, 79, GA], dx_pointer, units, charge; `:1048-1080`); `bill_claim`, `bill_invoice` links; `enc_status` (Draft, Ready for review, Signed, Amended, Locked) with **no code enforcing lock**. Scoped to industry "Ophthalmology" and Patient contacts; values stored flat on the `callLogs` row |
| Reception `Journey` | `src/reception/types/reception.ts:204`, keys `ma_reception_journeys`, `ma_reception_queues` | per-visit multi-station path: Check-in & Vitals, Doctor Consultation, Pharmacy, Billing & Checkout. No optical station type. Not linked to a process instance |
| `SessionNote` | `src/lib/sessionNotesStore.ts:55-81`, key `mantra_session_notes_v1` | clientId, appointmentId?, template, sections, vitals, `status: "draft"|"signed"`, signedAt/By, addendums. **The only real sign-and-lock** (`signAndLockSessionNote`, `:255`). Several notes per appointment are possible |
| `ScribeSession` | `src/lib/scribeSessionStore.ts:64-96`, sessionStorage only | free-text diagnosis, one `icd10Code` string, secondaryDiagnosis[] |

## 6. Invoice and payment

`ClientInvoice` (`src/app/types/invoiceTypes.ts:16-72`), storage `mantra_invoices_v1` (fresh workspace `invoices_<orgId>`). **Seed is empty** (`invoiceService.ts` `INITIAL_INVOICES = []`).

- Header: id (`INV-CL-####`), invoiceNumber, clientId/Name/Email/Phone, appointmentId, appointmentTitle, doctorName, processId (the invoice workflow id), currentStageId, status (`draft|sent|viewed|partial|paid|overdue|void`, deprecated), currency, dates, createdBy.
- Money: subtotal, discountType/Value/Amount, taxAmount, total, amountPaid.
- Type flags: `paymentType` (self_pay, insurance, write_off), `invoiceCategory` (deposit, refund), `billingType` (cash, insurance).
- Insurance split: `insuranceId`, `insuranceExpected`, `patientExpected`, `insuranceExpectedEdited`, `copayType/Value`, `deductibleRemaining`, `claimIds[]`. The split is **one number per invoice** (`src/lib/invoiceWhoPays.ts`).
- `InvoiceLineItem` (`invoiceTypes.ts:4-14`): id, source, serviceId?, code?, description, quantity, unitPrice, discountAmount?, taxPercent?. `code` is never filled by a real create path; the drawer drops `serviceId` and `code` when saving (`InvoiceDetailDrawer.tsx:804-811`). No modifier, no diagnosis link, no per-line payer.
- Stages (default invoice workflow, 4): Draft, Partial payment, Paid, Overdue (`useProcessStore.ts:684-790`).
- One invoice per appointment: same `appointmentId` returns the existing invoice (`invoiceService.ts:606-613`).
- Per-invoice custom field values: `mantra_inv_fields_<invoiceId>`.

`Payment` (`invoiceTypes.ts:81-114`), storage `mantra_payments_v1`: id, invoiceId (`"UNLINKED"` allowed), clientId, amount, method, paymentType, paymentDate, receiptNumber, claimId, payerType (patient/insurer), insurerName, utr, tdsAmount, deductionAmount, deductionHandling, bankName, parentPaymentId. `utr` and `tdsAmount` are India notions on the shared type. Refunds are negative amounts.

Settings lists (`src/lib/paymentSettingsStore.ts`): methods `mantra_payment_methods_v2`, types `mantra_payment_types_v1`, insurance providers `mantra_insurance_providers_v1` (a plain string list: Blue Cross Blue Shield, Aetna, Star Health, ICICI Lombard).

## 7. Claim

`Claim` in `src/lib/claimsStore.ts:42-153`, storage `mantra_claims_v1` (`claims_<orgId>` in a fresh workspace). Seed: 6 India claims (`claimsStore.ts:300-336`), one seeded payment. No US seed.

- Identity: id, claimNumber (`CLM-<year>-<4 digits>`).
- Patient snapshot (copied, not re-synced): patientId, patientName, patientDob, patientGender, patientAddress, patientPhone, patientEmail. `clientId` is declared and never set.
- Insurance: insuredId (member/policy), groupNumber, **payer (one `ClaimPayer`)**, insuranceId, tpaName, secondaryInsuranceId, `eligibility {verified, at}` (a badge, not a stage).
- Links: appointmentId, invoiceId (single each). `scribeSessionId` and `serviceId` are declared and never written. **No encounter id.**
- Providers: renderingProvider name/NPI, billingProvider name/NPI/taxId/address, placeOfService (free text), facility, supervising, referring.
- Coding: serviceDate, `diagnosisCodes[]` (pointer A-D, max 4), `lines[]` of `{id, serviceDate, cptCode, description, modifier (one string), diagnosisPointer, units, chargeAmount}`. The field named `cptCode` also holds CDT, HCPCS and India package codes. No code system, no revenue code, no per-line place of service.
- Money: totalCharge, amountPaid, patientResponsibility, contractualAdjustment, initialApprovedAmount, finalBillAmount, finalApprovedAmount, insurerClaimNo.
- Status: `ClaimStatus` = Draft, Ready to Submit, Submitted, Accepted, Under Review, Paid, Denied, Rejected, Cancelled. "Denied" is never produced; failed stages map to "Rejected" (`src/lib/claimStatus.ts:15-16`).
- Claim type: `claimType?: "Cashless" | "Reimbursement"` (India). Professional / Institutional / Dental exists only as option labels of registry field `claim_type` (`FieldRegistryContext.tsx:2544-2558`) and is not wired to the claim.
- India-only: preauthRef, packageName, preauthDetails (IRDAI Part C), queries[], courier, closure.
- Mantra hand-off: raisedAt, teamRequests, claimMessages, claimActivity, claimDocuments (via `window.postMessage`, `src/lib/mantraBridge.ts`).
- `ClaimPayer` (`claimsStore.ts:16-23`): id, name, payerId (EDI id), type (Commercial, Medicare, Medicaid, Private).

Claim workflows (`src/lib/claimWorkflows.ts`): 4 system workflows (cashless and reimbursement, each "You manage" or "Mantra managed"; the Mantra ones are locked) plus the user-editable "US claims (legacy)" (entity `insurance`): Draft & Intake, Coverage Verified, Prior auth, Submitted (837P), Under Review, Paid & Settled, Denied, Cancelled.

## 8. Payers: five unrelated lists

| List | File | Content |
|---|---|---|
| `POPULAR_PAYERS` (US) | `claimsStore.ts:250-258` | Blue Cross Blue Shield 00060, Aetna 60054, UnitedHealthcare (Optum) 87726, Cigna 62308, Medicare Part B 00400, State Medicaid Direct `MCD01`, Humana 61101 |
| `INDIA_PAYERS` | `claimsStore.ts:260-269` | Star Health, HDFC Ergo, Medi Assist (TPA), ICICI Lombard, Niva Bupa, Care Health, Paramount (TPA), Ayushman Bharat |
| Insurer directory | `src/lib/insurerDirectory.ts` (`mantra_insurer_directory_v1`) | 5 India insurers with contact emails; ids do not match `INDIA_PAYERS` ids; matched by name |
| Payment settings providers | `paymentSettingsStore.ts:12-19` | BCBS, Aetna, Star Health, ICICI Lombard |
| Contact free text | Overview group table | "e.g. Blue Cross, Aetna" |

## 9. Other stores touched by the flow

`activityEngine_v1` (activity timeline), `clientSavedDocuments` (documents, session and local), `mantra_clinic_settings_v1`, `mantra_claim_forms_v1`, `mantra_claim_credits_v1` (250 mock credits), `mantra_claims_workflow_<user>`, `mantra_claim_fieldvalues_<claimId>`, `mantra_claim_sections_v3_<orgId>`, `mantra_claim_cards_v2_<orgId>`, `process_store_processes` (all workflow definitions), `mantra_field_registry_v1` and `mantra_section_registry_v1` (fields and sections), `ma_org_layout_templates_v1`, `mantra_rcm_ma_url`.

## 10. What is mock or fake

- Whole app: browser storage, no server.
- Eligibility check, prior-auth, submit, "fetch payment advice": canned results that spend mock credits (`src/lib/claimActions.ts`, `claimCredits.ts`).
- `submitClaimElectronically` fake tracking id (`claimsStore.ts:430-461`): unreachable.
- Invoice drawer "Link with claim" list and Claims-tab row "CLM-1042": hard-coded samples (`src/lib/invoiceBalance.ts:101-192`, `InvoiceDetailDrawer.tsx:1232-1253`).
- Send Invoice, payment links (`pay.mantraassist.mock`): nothing is sent.
- Reception OTP `1234`, Simli avatar (needs credits), mock integrations for meeting links.
- Claim status modal tracking numbers (`MTR-837P-...`, `BATCH-20260824-02`): hard-coded fallbacks.
