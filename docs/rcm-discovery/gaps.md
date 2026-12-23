# F. Gaps and inconsistencies

Discovery only. Nothing was built. "Covered by" names an existing component that could be reused (hard rule: no new components). Where nothing fits, it is a **gap**, listed with the reason. Status uses Exists / Partial / Missing. Paths are relative to the repo root; the survey notes behind each line are cited in `data-model.md` and `components.md`.

## 1. Happy path vs what exists

| # | Planned need | Status | Existing component that could cover it | Why it cannot be covered / what is missing |
|---|---|---|---|---|
| 1a | Contact has an **Insurance** tab | Missing | Contact tab bar (`pages/ClientProfile.tsx:2809-2818`, hard-coded array) | Tabs are not configurable. Adding one means editing that array. Not a settings change |
| 1b | **Payers** and **Claims** sub-tabs inside it | Missing | `PageTopBar` mode pills (already used as sub-tabs: Forms / Form Flows, Methods / Types / Insurance Providers) | No dedicated nested tab component. PageTopBar modes are the nearest reuse |
| 1c | Patient insurance details (payer, member id, group, subscriber, primary/secondary, dates) | Partial | Overview section "Insurance Providers" (registry groups `active_insurances_group`, `archived_insurances_group`, `FieldRegistryContext.tsx:1714-1795`) is configurable. `ClientInsurance` store (`src/lib/clientInsuranceStore.ts`) and the unrendered `ClientInsuranceCard` | The two are unlinked. Overview has provider as free text, no member id, subscriber, subscriber DOB, relationship, priority or card image. The store has memberId, groupNo, holderName, relation, priority in its type but no UI sets them except insurer, policy no., TPA, valid till. Claims read only the store |
| 1d | Patient claims list on the contact | Partial | `ClientClaimsCard` (`claims/ClaimsLinks.tsx:74`) imported, not rendered; matches claims by patient **name** | Needs a claim to carry a reliable client id. `Claim.clientId` is declared and never set; `patientId` is a snapshot |
| 2a | Product & Services holds default code and price | Partial | `Service.cptCode` and `price` (`src/lib/servicesStore.ts:14-44`), ServiceDrawer registry field "CPT / Service Code" | Works for CPT only |
| 2b | Code system (CPT / HCPCS / CDT) | Missing | Registry could hold an extra `new_list` field on the service module | No field exists. `CPTCodeInput` has one mixed list (CDT D-codes sit in the CPT list); no HCPCS dataset at all |
| 2c | Default modifiers and units per service | Missing | Registry custom fields on module `service` (stored in `Service.customFields`) | Not read by invoices or claims, so a custom field alone does nothing downstream |
| 2d | "No fixed ICD" on a service | Exists | Service has no ICD field | n/a |
| 3a | Insurance and eligibility captured at booking | Missing | Appointment registry custom fields (module `appointment`) | Booking form has no payer field. `primaryInsurance` / `secondaryInsurance` on `ScheduleAppointmentDrawer.tsx:95-96` are never read |
| 3b | Eligibility check | Partial | Claim drawer button "Check eligibility · 5 credits" and `eligibility {verified, at}` badge | Mock, claim-only, spends mock credits. Not reachable from appointment or contact |
| 3c | Pre-authorization | Partial | Claim "Preauth details" card and "Prior auth" stage | Claim-only; India has a 30-field IRDAI form, US has 5 fields. Not on appointment |
| 4a | Walk-in with **no** appointment | Missing | Reception walk-in (`/reception/walk-in`) | Always creates an appointment row (`src/reception/lib/api/mockMaClient.ts:1471-1495`) |
| 4b | **Several encounters per appointment** (doctor, optical, pharmacy) | Missing | Reception `Journey` stations (doctor_room, pharmacy, lab, billing); `SessionNote` (many per appointment) | No Encounter entity, type, store or route. A process instance is unique per (client, process): a second visit overwrites the first (`processLogsStore.ts:336-356`). No optical station type. Appointment has one `serviceId` and no link to a process instance |
| 4c | Patient "joins" and enters the encounter process | Partial | Check-in moves the contact to stage "Client Checked In" of process "Patient Encounter"; kiosk creates a Journey and queue ticket; online "Session Started" stage | Three unconnected mechanisms. Staff UI has no Check-in button (`checkInAppointment` has no UI caller). Stage "Initial Contact" written by walk-in does not exist in Patient Encounter |
| 5a | Encounter diagnoses (ICD) | Partial | Ophthalmology template table `ap_diagnoses` (`src/app/data/seeds/ophthalmologyEncounter.ts:921-952`) on a process record; `ICDCodeInput` | Only for industry "Ophthalmology" and Patient contacts, stored flat on `callLogs`. Static 27-code US list, not searchable ICD-10-CM |
| 5b | Service lines from Product & Services, editable code / units / modifiers | Partial | Template table `bill_cpt` has cpt, modifiers, dx_pointer, units, charge; Invoice "Line Items" table has product, qty, price, discount, tax | `bill_cpt` picks codes from an advance list, **not from Product & Services**. Invoice lines drop `serviceId` and `code`, have no modifier and no diagnosis link |
| 5c | Each line linked to a diagnosis | Partial | `bill_cpt.dx_pointer` (`listBindConfig` to the Dx table); claim `diagnosisPointer` A-D | Claim UI has no pointer input (defaults "A"). Invoice lines: none |
| 5d | Documents per encounter | Missing | `DocumentsTab`, Activity panel | `entityType` has no `encounter`; documents are keyed to client id |
| 6a | Provider signs and **locks** the encounter | Partial | `SessionNote` Sign & Lock is real. Template fields `sign_*` and `enc_status` "Locked" | Lock on the template is not enforced by any code. Sign & Lock applies to the note, not to the diagnoses and lines |
| 6b | Code review step | Partial | Required-fields-per-stage gate (`RequiredFieldsModal`, registry `required` + `requiredStages`) could express "dx required before sign-off" | Only for stage names that match; no reviewer role or review stage exists |
| 7a | Claim from patient + appointment + linked encounters | Partial | New claim drawer "Start from": Client, Appointment, Invoice | Encounter selector missing (no encounter entity). Invoice lines are not copied into claim lines |
| 7b | Group lines by **payer and claim type**, producing several claims | Missing | none | A claim has one payer and a flat `lines[]`. Nothing splits lines. `claimType` is only Cashless / Reimbursement; Professional / Institutional / Dental are labels on a registry field that is not wired to the claim |
| 7c | Uninsured items to a **patient invoice** | Missing | Invoice "Payment Breakdown" (Insurance cover / Self pay) | One `insuranceExpected` number per invoice. No separate patient invoice is ever created |
| 8a | Submit claim | Partial | CMS-1500 PDF and modal (US), "Submit claim via Mantra" canned step | `submitClaimElectronically` (837P) and `ClaimSubmissionModal` are unreachable. No real transmission |
| 8b | Approve and post payment | Partial | Claim Payments tab, `RecordPaymentModal` (insurer), `ClaimsBridge` auto-posts to the invoice when a claim becomes Paid | No ERA / 835, no per-line adjustments (CO/PR/OA). TDS and UTR are India fields |
| 8c | Patient share invoiced | Partial | `whoPays()` recomputes patient share from approvals (`src/lib/invoiceWhoPays.ts`); claim shows "Patient pays" and "Collect from patient X" | Display only; no statement or second invoice is generated |
| US | Design for US first | Partial | `US claims (legacy)` workflow, CMS-1500, POPULAR_PAYERS, ICD-10-CM | Default region is India. **No UI control sets region** (`mantra_claim_region` is only read). The Mantra-managed US workflow reuses the India cashless stages |

## 2. Things that cannot be done with existing components (list, do not build)

1. A nested sub-tab bar (Payers | Claims) under a tab: no component; PageTopBar mode pills are the only precedent.
2. An Insurance tab on the contact: the tab list is a code array, not a setting.
3. An Encounter entity, its list/drawer, and the stage bar on it: process store entity types have no `encounter`; field registry has no `encounter` module; Activity and Documents have no encounter id.
4. Grouping service lines by payer and claim type, and generating several claims or a patient invoice: no such logic or component.
5. Line-level modifiers, units, diagnosis pointer on invoice and claim lines: invoice table has no such columns; claim coding card has no such inputs.
6. A real payer list and a code-system selector: lists are static TS arrays; no store or settings screen.
7. A region (US / IN) control: nothing in Settings.
8. Payer EDI 270/271, 837, 835: only mock credits and canned results.
9. Sign-and-lock for an encounter and a code-review gate: only the note has it.

## 3. Inconsistencies found

### 3.1 Wrong or doubtful sample codes
- X-Ray Imaging is coded CPT `70450` (CT head without contrast): `src/lib/servicesStore.ts:106`, `src/lib/mockServicesData.ts:38-44`. The same code is offered as "70450 - CT Head / Brain without contrast" in the service registry list (`FieldRegistryContext.tsx:2062-2067`).
- Blood Test & Lab Panel ("full blood count and metabolic screening") is coded `80053`, which is a comprehensive metabolic panel (CBC would be 85025): `mockServicesData.ts:60-66`.
- `99441`, `99442`, `99443` (telephone E/M) were deleted from CPT in 2025 but remain in the suggestion list: `src/lib/cptCodes.ts:32-34`.
- E/M descriptions use pre-2024 time ranges ("45-59 min" and similar): `cptCodes.ts:22-30`. The registry labels differ again ("99213 - Established Patient 15 min", "99214 - Detailed Established Visit"): `FieldRegistryContext.tsx:2062-2067`. Two diverging lists for the same field.
- `99204` is attached to a 60-minute Initial Consultation and `99213` to a 30-minute Follow-up (time vs level mismatch): `mockServicesData.ts:11,22`.
- ICD `Z49.1` (dialysis) categorised "Oncology": `src/lib/icdCodes.ts:249`.
- ICD `R53.83` described as "Other chronic fatigue" (official: "Other fatigue"; chronic is R53.82): `icdCodes.ts:171`.
- CDT dental codes (`D0120`, `D0150`, `D1110`, `D0210`) live inside the CPT list under category "Dental"; no HCPCS Level II sample anywhere.
- Sample invoice claims pair India insurers (Star Health, HDFC Ergo, ICICI Lombard) with US CPT codes and dollar amounts: `src/lib/invoiceBalance.ts:101-192`.
- India claim seed lines have empty codes (`cptCode: ""`) and empty NPI.
- `MCD01` as the Medicaid payer id is a placeholder; "Medicare Part B (Noridian/Novitas)" mixes two MACs under one id: `claimsStore.ts:250-258`.

### 3.2 Stage-name mismatches
- Claims have two stage sets: India (New, Docs, Preauth, Query, Approved, Final, Final OK, Payment received, Denied, Cancelled) vs the US workflow (Draft & Intake, Coverage Verified, Prior auth, Submitted (837P), Under Review, Paid & Settled, Denied, Cancelled). Required-field rules are keyed on India stage names, so the US stages hit only the 5 always-required fields (`claim_number`, `service_date`, `client_name`, `payer_name`, `policy_number`) plus Denied / Cancelled. The rule for "Preauth raised" matches no stage (`FieldRegistryContext.tsx:2543`).
- The Claims page works on entity `insurance`; a separate entity `claim` ("Claims Management": Draft, Submitted, In Review, Paid, Denied) also exists (`useProcessStore.ts:963-980`) and is not in the ensure-list. `/admin/process-templates` offers both Insurance and Claims.
- Appointment: required categories include `cancelled`, but there is no Cancelled stage (`useProcessStore.ts:527`). The stage workflow shows Reschedule as a final "lost" stage.
- Invoice: required categories include `void`, but the default workflow has 4 stages (Draft, Partial payment, Paid, Overdue). Code assumes ids `inv-6` / `inv-7` (`invoiceService.ts:608,894`) that do not exist (generated ids are `inv-inv-*`). `InvoiceStatus` has sent / viewed / void; the help text lists 6 stages.
- `ClaimStatus` includes "Denied" but it is never produced (maps to "Rejected": `src/lib/claimStatus.ts:15-16`). The export modal's status filter values (`ready`, `submitted`) do not match claim status strings.
- Walk-in writes stage "Initial Contact" into process "Patient Encounter", which has no such stage (`mockMaClient.ts`; `processLogsStore.ts:165` has a normalisation pass for it).
- Contact stage defaults differ by creator: "Initial Contact", "Unassigned", "Confirmed", "New Contact". Contact `status` options are lowercase in the registry (`active`) but capitalised in records (`Active`).
- Seed contact "Michael Chen" carries "Final Stage: Insurance Verification" while the Patient Encounter process has no such stage (seen in the contact drawer activity).

### 3.3 Duplicate components and concepts
- Booking drawers: `AppointmentDrawer` and the older `ScheduleAppointmentDrawer` (still used by the contact profile and ActivityTab).
- Product create UIs: `ServiceDrawer`, the Admin drawer (native inputs), and the contact-profile "Create New Product" form. The Service drawer forces USD on save; the contact form honours the currency choice; admin uses its own store.
- Payer lists: five unrelated (see `data-model.md` section 8).
- Member / policy id captured twice in the new-claim drawer: the Insurance card (Member ID, Group No.) and a registry-driven section ("Member / Policy ID *", "Insurance Payer *"). Create claim failed with "Missing required fields: Member / Policy ID" when only the second copy was filled.
- Diagnosis models: scribe `primary_diagnosis` / `icd_code` (6 text options), encounter template `ap_diagnoses`, claim `diagnosis_codes` free text, and claim `diagnosisCodes[]`.
- Two `Client` interfaces and two client seed sets (`canonicalClients.ts`, `ClientProfile.tsx:164-220`). Four client-id formats.
- Drawer shells: DrawerShell, CustomSideDrawer, about 45 hand-rolled panels; tables: TableComponent vs about 12 hand-rolled; tab bar copied in 12 files; stage bars: 5 variants.
- Two money formatters and two region readers (`regionMoney.ts:2` and `claimsStore.ts:501`).
- Backups and stray files: `Clients.tsx.backup`, `Deals.tsx.backup`, `Process.tsx.backup`, `Process.tsx.backup2`, `Services.tsx.bak`.

### 3.4 Currency and numbers
- A USD 150 service at 5% tax became rupee 157.50 on a new invoice (service saves `USD`, invoice drawer draft `INR`, service layer `$`, display follows `mantra_claim_region` default IN). The invoice Claims tab then showed the sample "CLM-1042" at $157.50 beside rupee totals.
- Saving a new invoice showed header `INV-CL-1471` and toast "Draft invoice INV-CL-1050 saved!". Id generation `INV-CL-${1050+count}` can collide.
- Hard-coded defaults: price 150 and tax 8% in `invoiceService.ts:623,643`; tax 5% in the drawer rows; `createdBy: "Admin User"`.
- Every new invoice is stamped category "deposit" (`InvoiceDetailDrawer.tsx:1148`); only Deposit and Refund exist.
- `Claim` money hard-codes `$` in `ClaimStatusModal`; registry fields `allowed_amount` / `paid_amount` are USD while approval fields are INR.
- New claim from a linked invoice of $157.50 showed Claimed $0.00 and an empty charge line; invoice lines are not copied (`claimLinking.ts:16` also forces `cptCode: ""`).
- New claim drawer hard-codes rendering provider "Dr. Priya Sharma", NPI, billing provider, tax id and place of service "11 - Office" (`ClaimDetailDrawer.tsx:221-226`). `patientGender` defaults to "Female" with no input.

### 3.5 Behaviour gaps seen at runtime or in code
- Booking has no insurance or eligibility field; a service must have "Available for appointment" ticked to be bookable.
- `/process` stage click is a dead end (`STAGE_VIEW_ENABLED = false`, `Process.tsx:740`).
- `/deals` stayed on "Loading Workspace" for more than 77 s in the production preview build (fresh state, no console errors); under the dev server it rendered after about 28 s. Not root-caused. Process-runtime shots were taken with the dev server.
- Contact Overview Insurance table is a cramped horizontal-scroll table.
- Patient default layout shows no email, phone or status fields (registry fields exist but are not placed in the Patient sections).
- "Add New Contact" modal in `Clients.tsx:3141` and several other modals are dead code. "Save filter" is a stub.
- Invoice drawer "Link with claim" lists hard-coded sample claims and overwrites line items when picked.
- `invoiceService` `recordPayment` for an unknown id auto-creates a paid invoice for "CL-001".
- `ServiceDrawer` sets `isActive: true` on every save; demo-mode services read `ma_services_demo` but write `ma_services_store`.
- India-only fields appear in the US claim: "PREAUTH DETAILS", Approvals, courier logic.
- Settings has no claims, payer or region tab. Insurer directory and Clinic live only under the `/claims` gear; payment settings (with its own insurance provider list) under the Invoices gear. Settings "Billing" is Mantra SaaS plans and credits, not patient billing. `/payments` and `/transactions` are also SaaS billing.
- `/admin/process-templates` already lists RCM step ids (`run_eligibility`, `create_claim`, `submit_claim`, `post_remittance` ...) as trigger allow-lists with no engine behind them, and a claim "Stage Phase" select (Eligibility, Prior auth, Charge capture, Claim) that the clinic `Stage` type does not store.

### 3.6 Dead or unreachable UI (cannot be screenshotted)
`InvoiceFieldConfigModal`, `InvoiceBillingCards`, `InvoiceDocumentModal`, `InvoicePreviewPanel`, `AddDocumentTemplateModal`, `DepositDetailDrawer`, invoice kanban board, `ClaimSubmissionModal`, `ClaimCreditsDrawer`, `ClaimDocSlots`, `ClaimsOverviewRow`, `VisitJourneyCard`, `FaceCheckinCard`, `SendInviteModal`, `AppointmentCard`, `AppointmentFilterModal`, the legacy "Add New Contact" modal.

## 4. Capture limits (what the screenshots do not cover)
- US claims view was reached by setting `localStorage.mantra_claim_region = "US"` (no UI control).
- Eligibility, submission and payment advice are mocks.
- Unreachable components above were not captured.
- `/deals` was captured under the dev server (production preview hung).
- Reception avatar needs Simli credits, so only the kiosk panels that render without it were captured.
- Mobile layouts and dark mode were not captured.
