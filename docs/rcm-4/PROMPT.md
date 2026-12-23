# Build the RCM flow in the Mantra Assist prototype (branch `rcm-4`)

You are working in the Mantra Assist prototype. Build the revenue cycle (RCM) happy path: patient insurance, billing codes, appointment, several encounters, claims, insurance payment, patient invoice. The design is approved. There are 17 screens in `docs/rcm-4/design/`, numbered in flow order. Open each picture before you build that screen.

Paths below come from the discovery you did earlier (components, data model, gaps, user journey). They are relative to `src/app/` unless they start with `src/`. Line numbers may have moved, so search by name.

## 1. Rules

1. **Existing components only.** Do not create a new visual component, a new drawer shell, a new table, a new tab bar style or a new colour. New files are allowed only for data, logic and composition (stores, types, pure functions, and tab content that arranges existing components). If something cannot be done with an existing component, stop on that item, tell me which component is closest, and continue with the rest.
2. **Nothing hard-coded that a clinic would want to change.** Stages come from the process store. Fields and sections come from the field registry. Payers, services, providers and prices come from their stores. The sample patient, IDs and amounts in this file are test data and must never appear in component code.
3. **Reuse, do not fork.** If a drawer needs a new data source, extend its props. Do not copy the file.
4. **Do not break what works.** India claims, old invoices, existing "Patient Encounter" contact processes and session notes must behave as they do today. Every new field is optional on old records. Migrations run once, and never delete the old data.
5. **Happy path only.** No denials, appeals, secondary claims or real payer connections. Eligibility, submission and payment advice stay the existing mock actions that spend mock credits.
6. **Design wins on layout, this file wins on behaviour.** Section 7 lists the places where the two differ on purpose.
7. **Branch.** Work on `rcm-4`. Check with `git status` and `git branch` first, and leave any uncommitted work you find untouched. Make one commit per phase. Do not push, merge or open a pull request until I ask.

| Need | Use this |
|---|---|
| Lists | `TableComponent` |
| Right drawers | `DrawerShell`, or the drawer that screen already has |
| Small dialogs | `Modal` |
| Sub-tabs (Payers / Claims) | `PageTopBar` mode pills, as in Forms / Form Flows on the contact |
| Stage bar in a drawer | `ChevronStageRibbon` |
| Stage bar in a table | `SegmentedStageBar` |
| Sections and fields | `DraggableOverviewSections`, `FieldInputRenderer`, `FieldRegistryContext` |
| Missing-field stop | `RequiredFieldsModal` |
| Code pickers | `CPTCodeInput`, `ICDCodeInput` |
| Dropdowns | `PremiumSelect`, or `AdminSelect` inside registry fields |
| Counters above lists | `MetricCapsuleRow` |
| Timeline | `ActivitySidebarShell` + `ActivityTab` |
| Files | `DocumentsTab` |
| Sign and lock | the pattern in `SessionNotesPanel` and `signAndLockSessionNote` |

## 2. Before you code

1. Read the 17 pictures and the discovery docs.
2. Confirm that each component, store and function named in this file still exists on `rcm-4`. List anything that differs.
3. Write a short plan: the files you will touch in each phase. Then start. Do not wait for me unless a rule in section 1 cannot be kept.
4. Record the current state of the type check, lint, build and tests, so you can tell old failures from new ones.

## 3. Data model

Keep the app's storage pattern (localStorage, plus the `_<orgId>` variant for a fresh workspace). Put all reads and writes in the stores, not in components.

### 3.1 Patient payer: extend `ClientInsurance` (`src/lib/clientInsuranceStore.ts`)
This becomes the only place for patient insurance. Claims already read it. Keep `insurerId`, `insurerName`, `memberId`, `policyNo`, `groupNo`, `holderName`, `relation`, `validTill` and `priority`. Add:

```ts
payerId?: string            // EDI payer id
covers: "medical" | "vision" | "dental"
planType?: string
effectiveDate?: string
subscriberDob?: string
cardFront?: string; cardBack?: string
status: "active" | "archived"
eligibility?: { status: "verified" | "not_checked" | "inactive"; checkedAt?: string;
                copay?: number; coinsurancePercent?: number; deductibleLeft?: number }
```

- Allow one active primary payer per patient for each `covers` value. Saving a second one as primary asks whether to make the first one secondary.
- Records without `covers` read as `medical`. Records without `status` read as `active`.
- Migration: copy each contact's `active_insurances_group` and `archived_insurances_group` rows into this store once. Match the provider name to the payer list and keep the typed name if there is no match. Then hide the Overview section "Insurance Providers", and leave its old data in place.
- US payer choices come from `POPULAR_PAYERS`. Add "VSP Vision Care" with an empty payer id. Do not invent ids.

### 3.2 Service: extend `Service` (`src/lib/servicesStore.ts`)
Keep `cptCode` as the field that holds the code, so existing readers keep working. Add:

```ts
codeSystem?: "CPT" | "HCPCS" | "CDT" | "None"
defaultModifiers?: string[]
defaultUnits?: number       // 1 when empty
billTo?: "medical" | "vision" | "dental" | "patient"
priorAuthRequired?: boolean
```

- Services without `codeSystem`: use CDT for codes that match `D` + 4 digits, HCPCS for any other letter + 4 digits, CPT for 5 digits, and None when there is no code.
- Never store a diagnosis on a service.
- Demo mode reads `ma_services_demo` but writes `ma_services_store`. Make both use the same key, or saved codes will not show in demo mode.

### 3.3 Appointment: extend `Appointment` (`src/lib/appointmentService.ts`)
Add `medicalInsuranceId?`, `visionInsuranceId?`, `dentalInsuranceId?`, `priorAuthRequired?`, `priorAuthNumber?`, `priorAuthDate?`. Encounters point to the appointment. Do not store a second list of encounter ids on it.

### 3.4 Encounter: new store `src/lib/encountersStore.ts`, key `mantra_encounters_v1`
Today the closest record is `PRC-<clientId>`, which is overwritten on the next visit. Do not build on it.

```ts
interface Encounter {
  id: string                 // APT-0101 gives ENC-0101-1, ENC-0101-2. Walk-in: ENC-W0001
  clientId: string
  appointmentId?: string     // empty for a walk-in
  type: string               // "Doctor consultation", "Optical", "Pharmacy": registry list
  providerId?: string; providerName: string
  startedAt: string
  placeOfService?: string
  orderedInEncounterId?: string
  processId: string; stageId: string
  diagnoses: EncounterDiagnosis[]
  lines: EncounterLine[]
  fieldValues: Record<string, unknown>   // exam sections from the registry
  signature?: { by: string; at: string }
  codeReview?: { by: string; at: string }
  addenda: { text: string; by: string; at: string }[]
}
interface EncounterDiagnosis {
  id: string; icd10: string; description: string
  eye?: "OD" | "OS" | "OU"; status?: string; prognosis?: string
}
interface EncounterLine {
  id: string; serviceId?: string; description: string
  codeSystem: string; code?: string; modifiers: string[]; units: number
  unitPrice: number          // copied from the service when the line is added
  diagnosisIds: string[]     // links by row id. The letters A, B, C are display only
  billTo: { kind: "insurance"; insuranceId: string } | { kind: "patient" }
  claimId?: string; invoiceId?: string   // set when billed
}
```

- The next number is the highest existing number for that appointment plus one, not the row count.
- The line charge is `units * unitPrice`, rounded to cents.
- **Enforce the lock inside the store's update functions**, not only in the UI. An update that is not allowed returns an error and changes nothing.

Also needed:
- `useProcessStore`: a new entity type `encounter` with a default workflow named **"Encounter Flow"**: Checked In, In Progress, Signed, Code Review, Ready to bill (won), Cancelled (lost). Do not name it "Patient Encounter", because a contact process already has that name and some code looks processes up by name. Editable on `/process` like the others.
- `FieldRegistryContext`: new modules `payer` and `encounter`, both visible in Settings > Sections / Fields. Reuse the exam sections of `ophthalmologyEncounter.ts` (such as slit lamp and fundus) for the encounter module, with the same industry rule as today. The Diagnoses and the Services and products sections are for every clinic type.
- `DocumentsTab`: entity type `encounter`, and an `encounterId` on the document record.
- `ActivityTab`: an `encounterId` prop.

### 3.5 Claim: extend `Claim` (`src/lib/claimsStore.ts`)
- Always set `clientId` on new claims. Add `encounterIds?: string[]` and `formType?: "Professional" | "Institutional" | "Dental"`. Do not reuse `claimType`, which means Cashless / Reimbursement for India.
- Add to each line: `encounterId?`, `encounterLineId?`, `modifiers?: string[]`, `diagnosisPointers?: string[]`, `renderingProvider?`. Also fill the old `modifier` and `diagnosisPointer` strings, so old readers and the CMS-1500 keep working.
- Allow up to 12 diagnoses per claim (A to L) and up to 4 per line.

### 3.6 Payment and invoice
- `Payment`: add `lines?: { claimLineId; billed; allowed; writeOff; patientShare; paid }[]`.
- `InvoiceLineItem`: add `encounterId?`, `encounterLineId?`, `claimId?`. Stop dropping `serviceId` and `code` when the invoice drawer saves.

### 3.7 Region
There are two region readers (`src/lib/regionMoney.ts` and `claimsStore.ts`). Make them one function. The default becomes `US`. A stored value still wins. Check that all money on the screens in this flow uses it, so a $150 service never shows as rupees.

## 4. Business logic

Write these as pure functions with unit tests, outside components.

**`resolveBillTo(service, appointment, insurances, serviceDate)`**
Patient items return patient. Otherwise use the payer chosen on the appointment for that coverage, then the patient's active primary payer for that coverage that is valid on the service date, then patient.

**`linesFromService(service)`**
Copies code, code system, units, modifiers and price. If the default modifiers include both RT and LT, it creates two lines, one per eye.

**`buildBilling(encounters, insurances)`**
- Uses only lines that are not billed yet, from encounters in Ready to bill.
- Groups insurance lines by `insuranceId` + `formType`. CDT codes are Dental, everything else is Professional.
- Each group is one claim. Its diagnosis list holds only the diagnoses its lines use, without duplicates, in order of first use, with letters restarting at A. Line pointers are rewritten to the new letters.
- The claim's rendering provider is the provider of its first line. Each line also keeps its own.
- Patient lines form the patient invoice.
- Returns claims, invoice lines, totals and problems. Totals must add up: claims + patient = all charges.

**`createBilling(...)`**
- Creates the claims and the invoice, then marks each encounter line with its `claimId` or `invoiceId`. If any part fails, nothing is saved.
- Running it twice must not create duplicates. After it runs, the appointment button becomes "View Claims".
- One invoice per appointment stays the rule. If the appointment already has an invoice, add lines to it and keep its payments. For a walk-in, make one invoice for the encounter.
- The invoice holds only what the patient owes, so set `insuranceExpected` to 0 and do not stamp the category "deposit". Generate the id from the highest existing number, because the current `1050 + count` can collide.
- If there are no patient lines, create no invoice yet. It is created when a patient share arrives.
- New claims start in Coverage Verified when the payer's eligibility is verified, otherwise in Draft & Intake.

**`postInsurancePayment(claim, lines)`**
- For each line: `allowed + writeOff = billed` and `paid + patientShare = allowed`. Block saving and show which line is wrong if not.
- Updates the claim's paid, adjustment and patient responsibility amounts, and moves it to Paid & Settled.
- Adds the patient share to the appointment's invoice as one line per claim ("Copay, <payer>"). Recording or editing again updates that line and never adds a second one. A share of $0 adds no line.
- Recalculates the invoice stage. An invoice that was Paid goes back to Partial payment when a share is added.
- **Important:** `ClaimsBridge` currently posts the insurer's payment to the linked invoice when a claim becomes Paid. For claims made from encounters, that would wrongly lower the patient's balance. Skip that posting for claims that have `encounterIds`, and keep it for all others.

**Encounter stage rules**
- Checked In moves to In Progress on the first edit. At that moment, if there are no diagnoses and "Ordered in" is set, copy the diagnoses from that encounter. Staff can delete the ones that do not apply.
- **Sign & Lock** needs at least one diagnosis. Every insurance line needs a code and at least one linked diagnosis. Show what is missing with `RequiredFieldsModal`. Signing records name and time, then moves the encounter through Signed to Code Review.
- In Code Review, exam fields and diagnoses are locked. Only code, modifier, units, linked diagnosis and Bill to can change on a line, and each change is written to Activity with the old and new value.
- **Mark codes reviewed** repeats the checks and moves to Ready to bill. Everything is then read-only. Only an addendum can be added.
- The stage ribbon cannot be used to skip these checks or to go back past Signed.
- When every encounter of an appointment that is not cancelled is Ready to bill, the appointment moves to Completed.

## 5. Screens, in build order

Each phase ends with a commit and a working app.

### Phase 1. Data and logic
Sections 3 and 4, with tests and migrations. No visible change except the default region.

### Phase 2. Set up (pictures 01, 02, 03)

**01 Contact > Insurance > Payers** (`pages/ClientProfile.tsx`)
- Add one tab, "Insurance", after Notes in the tab list. Inside it, `PageTopBar` pills with counts: Payers, Claims. Then search and "Add Payer".
- Columns: Payer (plan type below), Covers, Priority, Member ID, Group No., Subscriber, Valid till, Eligibility. Archived payers stay in the list with "Archived" as priority.
- A row opens the payer drawer. Row menu: Edit, Check eligibility, Archive.

**02 Add Payer** (`DrawerShell` over the contact drawer)
- Registry module `payer`. Sections: Coverage details, Subscriber, Insurance card, Eligibility.
- Payer, Covers, Member ID and Relationship are required. Payer ID fills in from the payer and is read-only. When the relationship is Self, the subscriber name and date of birth fill in from the patient.
- "Check eligibility · 5" uses the mock action the claim drawer has. Move that action so it works on a `ClientInsurance` record, and let the claim drawer, this drawer and the booking drawer share it. It fills copay, coinsurance and deductible, which are read-only.

**03 Product & Services > Billing codes** (`ServiceDrawer`)
- Add the registry section "Billing codes": Code system, Code, Default modifiers, Default units, Usually billed to, Prior authorization.
- Code uses `CPTCodeInput`, filtered by code system. Add a small HCPCS list next to `src/lib/cptCodes.ts` with only the V-codes in section 6. A typed code that is not on the list is allowed. Remove the old "CPT / Service Code" field from the section it is in now, so there is one code field.
- With code system None, hide Code and Default modifiers.
- List: add System, Code and Bill to columns.

### Phase 3. The visit (pictures 04 to 09)

**04 Book appointment** (`AppointmentDrawer`)
- Add the section "Insurance" after Appointment details: Medical payer, Vision payer, eligibility status with the check button, copays, Prior authorization. Show Dental payer only when the patient has one.
- When a client is picked, fill in the active primary payers. Hide the section's fields and show a link to add a payer when the patient has none. Insurance never blocks booking.
- "Yes" on prior authorization shows the authorization number and date. It defaults to Yes when the service needs it.
- The contact profile still opens the older `ScheduleAppointmentDrawer`. Point it to `AppointmentDrawer`, so both places have the Insurance section. If that breaks something the older drawer does, tell me instead.

**05 Appointment > Encounters** (`AppointmentDetailDrawer`)
- Add the tab "Encounters (n)" after Overview: search, stage filter, "Add Encounter", totals strip (Encounters signed, Charges, Bill to insurance, Bill to patient), and a table with Encounter ID, Encounter (provider below), Stage, Lines, Charges, Docs, Sign-off.
- Moving the appointment to Session Started, or checking the patient in, creates the first encounter once. It takes the appointment's provider and adds the appointment's service as the first line.
- "Add Encounter" opens a `Modal` with Encounter type, Provider and Ordered in (defaults to the first encounter).
- "Create Claims" in the header is disabled until every encounter that is not cancelled is Ready to bill. Its tooltip says what is left.

**06, 07, 08 Encounter drawer** (`ProcessDetailDrawer`, one drawer for all types)
- Let the drawer take an encounter as its record, while `PRC-` records keep working as they do.
- Tabs: Overview, History, Documents (n). The Activity panel starts collapsed here so the tables fit.
- Sections: Encounter details, exam sections, Diagnoses, Services and products, Sign-off.
- Diagnoses table: letter, ICD-10 (`ICDCodeInput`, US list), Eye, Status, Prognosis. The first row is the primary diagnosis. Show Eye only for the Ophthalmology industry.
- Services table: Product / Service, Code, Modifier, Units, Diagnosis (up to 4 letters), Bill to, Charge, and the total. "Add from Product & Services" picks from the services store. Bill to lists the patient's active payers plus Patient.
- Deleting a diagnosis that a line uses asks first, then removes the link.
- Footer. Before signing: Save draft, Sign & Lock. In Code Review: Add addendum, Mark codes reviewed. After that: Add addendum.
- The Process page lists encounters when "Encounter Flow" is selected. "Add" there makes a **walk-in encounter**: patient, type and provider, no appointment. When a walk-in encounter is Ready to bill, its footer shows "Create Claims". You found earlier that `/deals` can hang on "Loading Workspace" in the production build. Check whether it affects this, and tell me the cause if it does.

**09 Encounter > Documents**
- `DocumentsTab` with entity type `encounter`: upload, generate and the "Patient sees" switch as they work today. These files also appear in the contact's Documents tab.

### Phase 4. Billing (pictures 10 to 13)

**10 Encounters signed**
- The same tab as 05. When everything is ready, show the "Next: create the claims" card that the claim drawer uses, and turn on "Create Claims".

**11 Create Claims** (`CreateClaimDrawer` / `ClaimDetailDrawer` create mode)
- Start from: Client, Appointment, Region, Handled by, and an Encounters multi-select. From the appointment, all of it is filled in.
- Below: totals strip, one card per claim from `buildBilling`, and one card for the patient invoice. The cards are a preview and are read-only. To move a line to another payer, change Bill to during code review.
- The main button says what it will do, such as "Create 2 claims and 1 invoice". It then opens the claims list with a toast.
- Creating a claim without encounters must still work as it does today, and so must India claims.

**12 Claims list** (`pages/Claims.tsx`)
- Add the columns Appointment and Encounters. Rename the workflow "US claims (legacy)" to "US claims" and select it by default when the region is US. Change only the name, not the ids.

**13 Claim detail** (`ClaimDetailDrawer`, `ClaimCodingCard`)
- Diagnosis and charges: add Mod and Dx columns, and a chip that names the source encounters. For these claims the card is read-only, because the encounter is the source.
- Header chips link to the invoice, the appointment and each encounter.
- Remove the duplicate Member ID and Payer fields lower in the drawer for US claims, and make validation read the Insurance card.
- Replace the hard-coded provider, NPI, billing provider, tax id and place of service with values from the encounter, the team member and the clinic details. If a team member has no NPI field, add it to the registry module `teamMember`. Leave a missing value empty and show it as missing.
- Skip Prior auth when no line needs it. Hide the India-only fields (Preauth IRDAI form, courier, TDS, UTR) for US claims.
- The CMS-1500 view and PDF must show the diagnosis letters, modifiers, pointers and units of the claim.
- The claim's Documents tab also lists its encounters' files.

### Phase 5. Getting paid (pictures 14 to 17)

**14 Contact > Insurance > Claims**
- `TableComponent` with Claim ID, Payer, Appointment, Service date, Stage, Claimed, Received, Patient pays. A row opens the claim. "New Claim" opens the create drawer with the patient filled in.
- Match by `clientId`, then by `patientId` for old claims. Never match by name.

**15 Record payment** (the shared Record payment drawer)
- When the payment type is Insurance and a US claim is picked, show "Payment by line": Billed, Allowed, Write-off (CO-45), Patient copay (PR-3), Paid. Changing Allowed fills in the write-off. Changing the copay fills in Paid. The payment amount is the sum of Paid.
- The strip below shows Allowed, Write-off, Insurance paid, Patient owes.

**16 Claim > Payments** (`ClaimPaymentsTab`)
- For US claims, the strip shows Billed, Allowed, Write-off, Received, Patient pays, Balance. Below it, the payments table and the by-line table, both with `TableComponent`. India claims keep their current strip.
- "Open patient invoice" in the footer when there is a patient share.

**17 Patient invoice** (`InvoiceDetailDrawer`)
- Line items get a From column that links to the encounter or the claim. Lines that came from billing are read-only, and staff can still add rows.
- Payment breakdown lists each linked claim: Billed, Write-off, Insurance paid, Patient pays. The old single "Insurance cover" number stays for invoices with no encounter claims.
- The Claims tab shows the real linked claims, not the hard-coded sample (`CLM-1042`).

## 6. Test data and the story to run

Add the sample services once, only if they are missing, and without changing services that exist. Tax is 0 on all of them. Do not seed the encounters, claims or payments. Create those by using the app, so the flow is really tested.

| Service | System | Code | Modifiers | Bill to | Price |
|---|---|---|---|---|---|
| Initial Consultation | CPT | 99204 | | medical | 150 |
| OCT Macula | CPT | 92134 | | medical | 85 |
| Refraction | CPT | 92015 | | vision | 40 |
| Eyeglass Frame | HCPCS | V2020 | | vision | 140 |
| Bifocal Lens (per lens) | HCPCS | V2203 | RT, LT | vision | 60 |
| Anti-reflective Coating (per lens) | HCPCS | V2750 | RT, LT | patient | 45 |
| Lubricant Eye Drops | None | | | patient | 18 |
| AREDS2 Supplement | None | | | patient | 32 |

Codes are sample data until a biller has checked them. If an ICD code in this story is missing from `src/lib/icdCodes.ts`, add it.

Run this in the browser with the contact Michael Chen:

1. Add two payers: Blue Cross Blue Shield (medical, copay $30) and VSP Vision Care (vision, copay $25). Check eligibility on both.
2. Book Initial Consultation with Dr. Priya Sharma. Both payers fill in by themselves.
3. Move the appointment to Session Started. One doctor encounter appears, with one $150 line.
4. Doctor encounter: diagnoses A H35.3131, B H04.123, C H52.4. Lines: consultation (A, B), OCT Macula (A), Refraction (C). Total **$275**. Upload a document. Sign, then review the codes.
5. Optical encounter: keep H52.4 only. Add the frame, the bifocal lenses and the coating. That gives 5 lines, total **$350**. Sign, then review.
6. Pharmacy encounter: keep H04.123 and H35.3131. Add eye drops and AREDS2. Total **$50**. Sign, then review.
7. The appointment is Completed. Charges **$675**: insurance **$535**, patient **$140**. Create Claims.
8. Result: a Blue Cross claim of **$235** (2 lines, diagnoses A and B), a VSP claim of **$300** (4 lines, H52.4 is A), and one invoice of **$140**.
9. Record the patient's $140 on the invoice. It becomes Paid.
10. Submit both claims, then post the payments:

| Claim line | Billed | Allowed | Write-off | Patient | Paid |
|---|---|---|---|---|---|
| 99204 | 150 | 128 | 22 | 30 | 98 |
| 92134 | 85 | 42 | 43 | 0 | 42 |
| **Blue Cross total** | **235** | **170** | **65** | **30** | **140** |
| 92015 | 40 | 35 | 5 | 25 | 10 |
| V2020 | 140 | 100 | 40 | 0 | 100 |
| V2203 RT | 60 | 40 | 20 | 0 | 40 |
| V2203 LT | 60 | 40 | 20 | 0 | 40 |
| **VSP total** | **300** | **215** | **85** | **25** | **190** |

11. The same invoice is now **$195**, with **$140** paid and **$55** due, in Partial payment. Record $55. It becomes Paid.

Also check:
- A second visit for the same patient makes new encounters and leaves the first visit's encounters unchanged.
- Clicking Create Claims twice, or reloading in the middle, makes no duplicates.
- Editing a signed encounter through the store is refused.
- A walk-in encounter with no appointment can be billed.
- Two patients with the same name do not see each other's claims.
- Editing a posted payment changes the copay line and does not add another.
- An India claim can still be created and paid.
- An older invoice, an older claim and an older `PRC-` process record still open.

## 7. Where to differ from the pictures

- **Pictures 06 to 09** show the process name "Patient Encounter". Use "Encounter Flow".
- **Picture 07** shows every field locked in Code Review. Code, Modifier, Units, Diagnosis link and Bill to must be editable there, as section 4 says.
- **Pictures 06 and 08**, sign-off text. Use: "After signing, the exam and diagnoses are locked. Codes, units and payer can still be corrected in code review."
- **Collapsed Activity panel** in the pictures is a guess. Use the panel's real collapsed state.
- IDs, dates, NPI numbers and credit counts in the pictures are examples.

## 8. Out of scope

Denials and appeals, secondary insurance claims, pharmacy claims for prescription drugs (NCPDP), real 270/271, 837 and 835 connections, clean-up of old duplicate components, and any redesign of screens that are not listed here.

## 9. When you are done

1. Run the type check, lint, build and tests. Report real results, and separate failures that were there before you started.
2. Run the story in section 6 in the browser at 1920 x 1080. Save one screenshot per screen in `docs/rcm-4/built/`, with the same file names as the design. Compare each pair and fix visible differences.
3. Give me a short report: what was built in each phase, files added and changed, anything that differs from the design and why, anything you could not do with existing components, and the commit list.
