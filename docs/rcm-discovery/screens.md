# B. Screens, drawers, tabs and modals

Discovery only. Screenshots are in `screenshots/` (1920x1080, long forms captured in scrolled parts named `-partN`). Numbers below refer to the file prefix, e.g. `05-` to `09-` means `05-contacts-add-patient-drawer-overview-part1.png` and onward. **Every one of the 257 files is listed in the appendix at the end.** Paths are relative to the repo root (`src/app/...`). "Not found" means searched for and absent.

Setup used for the captures: logged in as SystemAdmin, org "Eye Mantra New", seeded data only plus what the journey created (patient "Sample Patient", appointment `APT-0101` for Michael Chen, one invoice, one US claim). Region was India by default; the US claim views (171-204) were captured after setting `localStorage.mantra_claim_region = "US"` by hand because no UI control sets it. `/deals` was captured under the dev server because the production preview build hung on its loader.

---

## 1. Contacts

### 1.1 Contacts list, route `/clients` (and `/clients?category=Patient`), file `pages/Clients.tsx`
- Screenshots: 01 (Leads, empty in this org), 02 (category dropdown), 03 (Patients list), 04 (row menu), 16 (list after creating a patient).
- Components: `PageHeader`, `PageTopBar`, `TableComponent`, `DropdownMenu`, `DrawerShell` (import), `Modal`.
- Controls: category switcher (Lead, Patient, Supplier, Vendor, "+ Add Category"), search, "Filter by source" select (All Sources, Facebook, Instagram, Google Ads, WhatsApp, Website, Self Gen, Referral, Bitirix), filter panel, Import, Export, primary **Add Patient** (label follows the category).
- Columns: Name, Email, Phone, Source, Responsible, Last Contact, Activity. No stage, category or insurance column.
- Row menu: View Contact, Send Invite, Call, Delete.
- Stage / status: stage is a free string; status Active / Inactive.

### 1.2 Contact drawer, route `/clients/:id` and `/clients/new`, file `pages/ClientProfile.tsx` (hand-rolled panel)
- Create mode: 05-09 (Overview, 5 parts), 14 (name filled), 15 (after Save Contact). Existing patient (Michael Chen): 17.
- Components: `DraggableOverviewSections`, `ActivitySidebarShell` + `ActivityTab`, `FieldInputRenderer`.
- Tabs (hard-coded, `ClientProfile.tsx:2809-2818`): Overview, Processes (21), Forms (22), Appointments (23), Notes (24), Invoices (25), Tasks (26), Calls (27), Documents (28), Product/Services (29). **There is no Insurance tab** and no Payers / Claims sub-tabs.
- Overview sections for a Patient: General Information (name, contact_type, date_of_birth, age, gender, height, weight, sexual_orientation, primary_care_provider, referral_source), Preferred Pharmacy, Emergency Contact, Responsible Parties (financial guarantor, related persons), **Insurance Providers**, Medical & Social History. Defaults do not place email, phone or status on the Patient layout.
- Required: only Name. Types: text, list (Contact Type: Lead, Patient, Supplier, Vendor), date, number, select, group tables.
- **Insurance Providers section**: 18 (empty), 19 (Add Row; a horizontal-scroll inline table), 20 (Status dropdown). Columns: UID (text), Insurance Provider (free text), Status (Active / Pending / Inactive), Effective Date (date), Expiry Date (date), Policy Number (text), Group Number (text), Plan Type (PPO, HMO, EPO, POS, HDHP, Medicare, Medicaid, Other). A second table, Archived Insurances, has Archived / Expired / Inactive.
- Layout controls: Add Field opens **Select Fields** modal (10), Add Section (11), Choose layout dropdown (12), section gear **Customize layout & fields** (13).
- Invoices tab: filter All / Paid / Overdue / Draft, "Add payment", "Create Invoice" (opens the shared Create Invoice drawer). Product/Services tab: **Assign Product** dropdown with "Create New Product" (a separate hard-coded drawer, see gaps).

---

## 2. Appointments

### 2.1 Appointments page, route `/appointments`, file `pages/Appointments.tsx`
- List 30 (empty before booking); after booking 48-49; Calendar 31 (month) and 51 (with appointment); Availability: Manage Slots 32, Days Off 33; workflow gear 34; Import drawer 35; Export modal 36; workflow selector 50.
- Components: `PageHeader`, `PageTopBar` (mode pills List / Calendar / Availability), `TableComponent`, `SegmentedStageBar`, `AppointmentCalendarView`, `TeamAvailabilityTab`, `DataExportModal`, `WorkflowGearDropdown`.
- List columns: Appointment ID (`APT-0101`), Title, Stages, Client, Date, Time, Provider, Service, Location, Activity. Row menu: Join Call, View Details, Edit Details, Reschedule, Mark as Complete, No Show, Cancel / Delete (49).
- Stages (workflow "Appointment Flow"): Booked, Reminder, Session Started, Completed, Reschedule, No-show. Status values: scheduled, completed, cancelled, no-show, pending-accept, rescheduled, checked-in.
- No `?tab=` support (only `?id=`).

### 2.2 Book Appointment drawer, file `components/appointments/AppointmentDrawer.tsx` (`DrawerShell`)
- Screenshots: 37-38 (empty), 39 (Client dropdown), 40 (Service dropdown), 41 (Session mode), 42-43 (filled), 44 (Location), 45 (date and slots), 46-47 (ready), 48 (after booking).
- Fields: Title (text, required), Client (searchable select, required), Team member (optional, "No preference"), Service (select, required; only services with "Available for appointment"), Session mode (In-person / Online, required), Description (textarea), custom workflow fields; Location (required, in-person) or Channel + Connected account (online); Date (required) and time slot (required); Advance payment switch, Advance percentage (1-100), Advance Amount and Balance Amount (formulas).
- Also has a Workflow select and a read-only stage ribbon. Footer: Cancel / Book Appointment.
- **Not present: payer, member id, eligibility, pre-auth, several services.**

### 2.3 Appointment detail drawer, file `components/appointments/AppointmentDetailDrawer.tsx` (hand-rolled)
- Overview 52-53; tabs Notes 54, Documents 55, Invoices 56, Calls 57. Components: `ChevronStageRibbon`, `DraggableOverviewSections`, `ActivitySidebarShell`, `SessionNotesPanel`, `DocumentsTab`, `TableComponent`.
- Invoices tab: **+ Create Invoice** (opens the Create Invoice drawer prefilled), status filter, table Invoice ID / Title / Amount / Status / Due Date.

### 2.4 Session note editor, file `components/clinical/SessionNoteEditorDrawer.tsx`
- New note 58, filled 59, after Sign & Lock 60, Notes tab with signed note 61, locked view 62.
- Fields: Title (required to sign), template select, template sections (Assessment (A) required), Clinician / Provider, Session Date & Time, Duration, Vitals (BP, Pulse, Temp, SpO2, Weight). Buttons: save draft, **Sign & Lock**. Status: draft, signed. After signing: read-only, addendum only.

---

## 3. Process / encounter

### 3.1 Workflows designer, route `/process` (sidebar "Workflows"), file `pages/Process.tsx`
- 122 (Patient Encounter default), 123 (entity dropdown), 124-128 (entities Appointments, Invoices, Payments, Insurance & Claims, Tasks), 129 (Add stage = Create Stage modal), 130 (Edit Process Details), 131 (Add Workflow), 132 (gear), 133 (clicking a stage: nothing, `STAGE_VIEW_ENABLED = false`), 134 (Test Process).
- Components: `PageTopBar`, `ChevronStageRibbon` (draggable), `ProcessSettingsDropdown`, `Modal`.
- Create Stage fields: Stage name (text), color, description, position (initial / intermediate / final), outcome (won / lost).
- Stages shown: Patient Encounter = Client Checked In, Book Appointment, Move to Pharmacy, Pay Bill, Payment Done. Insurance & Claims = Draft & Intake, Coverage Verified, Prior auth, Submitted (837P), Under Review, Paid & Settled, Denied, Cancelled (differs from the stages on the Claims page for India).
- This is a designer, not a runtime list. Configurable: stages, automations, portal cards.

### 3.2 Process runtime, route `/deals` (sidebar "Process"), file `pages/Deals.tsx`
- List 135, Kanban 136. Columns: Process ID (`PRC-CL-...`), Title, Stage (segmented bar), Client, Created, Activity, Responsible, Alert.
- Detail drawer, file `components/deals/ProcessDetailDrawer.tsx`: Overview 137-152 (16 parts), History 153, Documents 154. Tabs: Overview, History, Documents. Overview shows Contact Details and Encounter Details (Appointment, Visit Type, Encounter Date & Time, Provider, Technician ...), History Review and the other sections of the "Ophthalmology" template (Dx table, Coding & Billing CPT table, Sign-off) when industry scope matches.
- Records are `callLogs`; one per contact and process.
- Captured under the dev server (prod hang).

---

## 4. Product & Services

### 4.1 Services list, route `/services`, file `pages/Services.tsx`
- 107 (list, 4 seeded), 108 (filter), 109 (row menu), 110 (export).
- Columns: Product / Service, CPT / Code, Category, Duration, Price, Tax, Responsible, Created, Activity. Filter select: All Offerings, Appointment, Prepaid, AI Reception. Row menu: Edit, Delete.

### 4.2 Service drawer, file `components/services/ServiceDrawer.tsx` (`DrawerShell`)
- Add 111, Category dropdown 112, CPT / Service Code dropdown 113 (6 presets), typed "992" 114, Availability tab 115-116, Edit 117.
- Overview fields (registry module `service`): Service Name (text, required), Category (new_list: Consultation, Dental, Diagnostics, Treatment, Surgical, General), CPT / Service Code (new_list, 6 presets: 99204, 99213, 99214, D1110, 70450, 99203; custom allowed), Description (textarea), Slot Duration (number), Pricing & Currency (money), Tax (%).
- Availability tab (only when "Available for appointment" is ticked): consultation mode, video provider, prepaid deposit, Location rules (location, seats, room, directions, assigned users).
- Not present: code system, ICD, modifiers, units.

### 4.3 Admin catalogue, route `/admin/products-services`, file `pages/admin/AdminProductsServices.tsx`
- 118 (list), 119-120 (Add Service drawer), 121 (CPT suggestions "Standard CPT / HCPCS Suggestions"). Native inputs, `CPTCodeInput`, separate store. A third create-product form exists on the contact drawer (29).

---

## 5. Invoice and payments

### 5.1 Invoices list, route `/invoices`, file `pages/Invoices.tsx`
- Empty 63; gear 64; with invoice 86; row menu 87. Payments mode 69 and 98.
- Components: `PageTopBar` (modes All Invoices / Payments), `MetricCapsuleRow`, `TableComponent`, `SegmentedStageBar`, `WorkflowGearDropdown`.
- Columns: Invoice ID, Stage, Client, Amount, Patient Amount, Patient Balance, Insurance Amount, Insurance Balance, Write Off, Total Balance, Due Date, Created, Activity, Responsible. Row menu: Add Payment, Generate Payment Link, Send Invoice, View Document, Edit, Delete / Void.
- Stages: Draft, Partial payment, Paid, Overdue.

### 5.2 Create / detail invoice drawer, file `components/invoices/InvoiceDetailDrawer.tsx` (hand-rolled; `CreateInvoiceDrawer` wrapper)
- Create: 70-72 (Overview), 73 (Client dropdown), 74 (Link with claim: hard-coded samples), 75 (Invoice category: Deposit / Refund), 76-78 (line row added), 79 (Product dropdown from Product & Services), 80 (line table scrolled right), 81 (Workflow dropdown), 82-84 (tabs Claims, Documents, Payments), 85 (after Save).
- Detail: 88-90 (Overview), 91 Claims, 92 Documents, 93 Payments.
- Tabs: Overview, Claims, Documents, Payments.
- Fields: Client (required), Invoice number, Issue date, Due date, Invoice category, Refund amount, Link with claim, Workflow; Line Items table: Product Name (bound to Product & Services, required), Quantity, Price, Discount, Discount (%), Tax (%); read-only Subtotal, Tax Amount, Payable Amount; Payment Breakdown: Insurance cover, Self pay. **No code, modifier, diagnosis or units columns.**
- Footer (saved): Generate Payment Link, Send Invoice, Create claim (disabled unless billing type is insurance), Add payment.
- Claims tab shows a hard-coded sample row "CLM-1042 / Self-Pay (Sample)" when no claim is linked.

### 5.3 Send Invoice drawer (94), file `components/invoices/SendInvoiceDrawer.tsx` (`CustomSideDrawer`)
Channel (Email, SMS, WhatsApp, Patient Companion App), Connected account (hard-coded), Recipient, Message, format PDF / Word, payment links. Nothing is sent.

### 5.4 Generate payment link (95), `ShareFormDrawer`.

### 5.5 Record payment drawer (96-97 from an invoice; 99-106 from Payments mode), file `components/invoices/PaymentDetailDrawer.tsx` (`DrawerShell`)
- Fields: Client (required), Payment type (101: Self-Pay, Insurance, Write-Off, Refund), Payment date (required), Insurance provider (appears for type Insurance, 102-104), Payment method (locked to "Credit (Insurance/ EMI)" for Insurance), Receipt / Transaction ref, Notes, Document, Amount (required), Link Invoice (multi-select with per-invoice amounts). Tabs Overview, Documents. Stages come from the payment workflow (Created, Sent, Partially Settled, ...).

### 5.6 Payment settings drawer (65-68), file `components/invoices/PaymentSettingsDrawer.tsx`
Modes Methods (65), Types (66), Insurance Providers (67); **Add Option** modal (68). Table: Option Name, Created At, Status. This provider list is separate from the claim payer lists.

---

## 6. Insurance & Claims

### 6.1 Claims list, route `/claims`, file `pages/Claims.tsx`
- India default 155 (5 seeded claims); workflow selector 156 (5 workflows); Customize Columns 157; row menu 158; Export 159; gear 160. US view: 171 (list), 172 (workflow selector), 196 (list with created claim), 197 (row menu), 204 (View Status modal).
- Components: `PageTopBar`, `MetricCapsuleRow` (Open, In query, Approved unpaid, Received this month), `TableComponent`, `SegmentedStageBar`, `WorkflowGearDropdown`, `DataExportModal`.
- Columns: Claim ID, Patient, Insurer, TPA (hidden), Stage, Next step, Claimed, Approved, Received, optional Age, Invoice, Service date, Claim type, Created, Responsible. Row menu: Edit Claim, View Status (self workflows), View CMS-1500 Form (US).
- Workflows: Cashless claim (You manage) New, Docs, Preauth, Query, Approved, Final, Final OK, Payment received, Denied, Cancelled; Reimbursement (You manage); two Mantra-managed (locked); "US claims (legacy)" Draft & Intake, Coverage Verified, Prior auth, Submitted (837P), Under Review, Paid & Settled, Denied, Cancelled.
- Statuses: Draft, Ready to Submit, Submitted, Accepted, Under Review, Paid, Denied (never produced), Rejected, Cancelled.

### 6.2 Claims settings drawers: Insurers directory (161), Clinic details (162). Files `components/claims/ClaimSettingsDrawers.tsx`. Insurers: name, preauth email, claims email, hard copy, preauth form upload. Clinic: hospital name, ROHINI ID, address, email, stamp.

### 6.3 New claim drawer, file `components/claims/ClaimDetailDrawer.tsx` in create mode (`CreateClaimDrawer`)
- Empty 173-178; client select 179; linked to appointment and invoice 180-185; member id filled 186; after Create 187.
- "Start from": Client (required), Appointment, Invoice, Region (India / US), Handled by (Mantra / You). Cards: Patient (name, DOB, phone, email, address), Insurance (Policy, Insurer, Member ID, Group No., Secondary insurance, Check eligibility, Add policy), Visit (facility, rendering provider, supervising, referring, NPI, place of service, admission and discharge dates), Diagnosis and charges, Preauth details, Approvals, Queries. Plus registry section with duplicate "Insurance Payer" and "Member / Policy ID" fields.
- Create needs Member ID; "Missing required fields: Member / Policy ID" when only the registry copy was filled.

### 6.4 Saved claim drawer (US 188-195; India seeded claim 163-166)
- Header chips (details count, Link invoice, Link appointment), `ChevronStageRibbon`, tabs Overview, Payments (200; India 168), Documents (201; India 169-170), Configure Sections menu (167), Check eligibility result (194), Diagnosis and charges editor (195: ICD letters, lines with Description, CPT, Qty, Charge; **no modifier or pointer input**).
- Footer: credits chip, Download, Mail, primary "Send prior auth via Mantra" / "Submit claim via Mantra".
- Components: `ClaimCard` and primitives from `ClaimUi.tsx`, `ClaimCodingCard`, `ICDCodeInput`, hand-rolled tables.

### 6.5 CMS-1500 modal (198-199), file `components/claims/CMS1500Modal.tsx`. Export JSON, Print, Download PDF.

### 6.6 Claim payment: Record payment from claim (202-203) reuses the invoice Record payment drawer with `defaultFrom="insurer"`.

---

## 7. Settings

All under `/settings/<tab>`, file `pages/Settings.tsx`.
- Organization (205-212): General, Availability (207-208), Security (209-210), Contact Portal (211-212). General has Location (United States), billing address and billing contact.
- Team (213-214), Integrations (217-218), AI Voices / Models (219-220), AI Receptionist (221-222; walk-in toggle), Audit Logs (223-224), Appearance (225-226), Notifications (227-228), Billing (229-230; Mantra plans and credits, not patient billing).
- **Sections / Fields** (215-216 landing; 231-245): entity select (231): Organizations, Contact, Calls, Processes, Appointments, Services, Invoices, Insurance & Claims, Forms, Team. Fields view per entity: Contact 232-233, Processes 234-235, Appointments 236-237, Services 238-239, Invoices 240-241, Insurance & Claims 242-243. Sections mode 244. Add Field drawer 245. Columns: Label, Key, Type, Field Type, Required.
- There is **no Settings tab for claims, payers, region, code sets or insurance**. Insurer directory and Clinic details are under the Claims gear; payment methods, types and insurance providers under the Invoices gear.

## 8. Other screens captured
- Overview dashboard tabs Revenue 246-247 and A/R 248-249.
- Admin custom fields `/admin/custom-fields` 250-251 (modules include Insurance & Claims and Payments); Admin process templates `/admin/process-templates` 252-253 (entities Processes, Appointments, Invoices, Insurance, Claims, Tasks, Payments).
- Reception kiosk walk-in 254, kiosk billing 255; patient portal bill 256 and book 257.

## 9. Not captured (unreachable or out of scope)
Insurance tab and Payers / Claims sub-tabs (not found); encounter screens (not found); invoice field-config modal, invoice kanban, ClaimSubmissionModal, ClaimCreditsDrawer, ClaimDocSlots, the legacy "Add New Contact" modal (dead code); stage required-field gate modal, Part C / cover letter / summary documents and the Mantra team panel (not reached); mobile and dark mode.

---

## Appendix. Every screenshot

| File | What it shows |
|---|---|
| `screenshots/01-contacts-leads-list-empty.png` | /clients default category Leads (no leads seeded in this org) |
| `screenshots/02-contacts-category-dropdown-open.png` | category dropdown open |
| `screenshots/03-contacts-patients-list.png` | Patients list |
| `screenshots/04-contacts-row-action-menu-open.png` | row actions menu |
| `screenshots/05-contacts-add-patient-drawer-overview-part1.png` | Add Patient drawer, Overview tab (scroll part 1) |
| `screenshots/06-contacts-add-patient-drawer-overview-part2.png` | Add Patient drawer, Overview tab (scroll part 2) |
| `screenshots/07-contacts-add-patient-drawer-overview-part3.png` | Add Patient drawer, Overview tab (scroll part 3) |
| `screenshots/08-contacts-add-patient-drawer-overview-part4.png` | Add Patient drawer, Overview tab (scroll part 4) |
| `screenshots/09-contacts-add-patient-drawer-overview-part5.png` | Add Patient drawer, Overview tab (scroll part 5) |
| `screenshots/10-contacts-select-fields-modal.png` | Add Field -> Select Fields modal |
| `screenshots/11-contacts-add-section-modal.png` | Add Section |
| `screenshots/12-contacts-choose-layout-dropdown-open.png` | Choose layout dropdown |
| `screenshots/13-contacts-customize-layout-fields-modal.png` | Section gear: Customize layout & fields |
| `screenshots/14-contacts-add-patient-name-filled.png` | Add Patient drawer with only the required Name filled |
| `screenshots/15-contacts-after-save-new-patient.png` | After Save Contact (drawer state / toast) |
| `screenshots/16-contacts-new-patient-in-list.png` | Patients list filtered to the newly created patient |
| `screenshots/17-contacts-patient-drawer-overview-top.png` | Existing patient (seed: Michael Chen) opened from list; Overview tab |
| `screenshots/18-contacts-overview-insurance-providers-empty.png` | Overview > Insurance Providers section, no rows |
| `screenshots/19-contacts-insurance-add-row-form.png` | Active Insurances > Add Row (inline table row, horizontal scroll) |
| `screenshots/20-contacts-insurance-status-dropdown-open.png` | Insurance row: Status dropdown open |
| `screenshots/21-contacts-patient-tab-processes.png` | Patient drawer tab: Processes |
| `screenshots/22-contacts-patient-tab-forms.png` | Patient drawer tab: Forms |
| `screenshots/23-contacts-patient-tab-appointments.png` | Patient drawer tab: Appointments |
| `screenshots/24-contacts-patient-tab-notes.png` | Patient drawer tab: Notes |
| `screenshots/25-contacts-patient-tab-invoices.png` | Patient drawer tab: Invoices |
| `screenshots/26-contacts-patient-tab-tasks.png` | Patient drawer tab: Tasks |
| `screenshots/27-contacts-patient-tab-calls.png` | Patient drawer tab: Calls |
| `screenshots/28-contacts-patient-tab-documents.png` | Patient drawer tab: Documents |
| `screenshots/29-contacts-patient-tab-product-services.png` | Patient drawer tab: Product/Services |
| `screenshots/30-appointments-list-empty.png` | /appointments List view (no appointments seeded) |
| `screenshots/31-appointments-calendar-month.png` | Calendar view (month default) |
| `screenshots/32-appointments-availability-manage-slots.png` | Availability > Manage Slots |
| `screenshots/33-appointments-availability-days-off.png` | Availability > Days Off |
| `screenshots/34-appointments-workflow-gear-menu-open.png` | Gear (workflow settings) dropdown |
| `screenshots/35-appointments-import-drawer.png` | Import Appointments drawer |
| `screenshots/36-appointments-export-modal.png` | Export Appointments |
| `screenshots/37-appointments-book-drawer-part1.png` | Book Appointment drawer (scroll part 1) |
| `screenshots/38-appointments-book-drawer-part2.png` | Book Appointment drawer (scroll part 2) |
| `screenshots/39-appointments-book-client-dropdown-open.png` | Book drawer: Client dropdown open |
| `screenshots/40-appointments-book-service-dropdown-open.png` | Book drawer: Service dropdown open |
| `screenshots/41-appointments-book-session-mode-dropdown-open.png` | Book drawer: Session mode dropdown |
| `screenshots/42-appointments-book-drawer-filled-part1.png` | Book drawer after filling client/service/mode (scroll part 1) |
| `screenshots/43-appointments-book-drawer-filled-part2.png` | Book drawer after filling client/service/mode (scroll part 2) |
| `screenshots/44-appointments-book-location-dropdown-open.png` | Book drawer: Location dropdown |
| `screenshots/45-appointments-book-slots.png` | Book drawer: date and time slots |
| `screenshots/46-appointments-book-drawer-ready-part1.png` | Book drawer ready to submit (scroll part 1) |
| `screenshots/47-appointments-book-drawer-ready-part2.png` | Book drawer ready to submit (scroll part 2) |
| `screenshots/48-appointments-after-booking.png` | After clicking Book Appointment |
| `screenshots/49-appointments-row-action-menu-open.png` | Appointment row actions menu |
| `screenshots/50-appointments-process-dropdown-open.png` | Process/workflow dropdown in top bar |
| `screenshots/51-appointments-calendar-with-appointment.png` | Calendar view with booked appointment |
| `screenshots/52-appointments-detail-drawer-overview-part1.png` | Appointment detail drawer: Overview (scroll part 1) |
| `screenshots/53-appointments-detail-drawer-overview-part2.png` | Appointment detail drawer: Overview (scroll part 2) |
| `screenshots/54-appointments-detail-tab-notes.png` | Appointment detail drawer tab: Notes |
| `screenshots/55-appointments-detail-tab-documents.png` | Appointment detail drawer tab: Documents |
| `screenshots/56-appointments-detail-tab-invoices.png` | Appointment detail drawer tab: Invoices |
| `screenshots/57-appointments-detail-tab-calls.png` | Appointment detail drawer tab: Calls |
| `screenshots/58-appointments-new-session-note-editor.png` | Notes > New Note editor drawer |
| `screenshots/59-appointments-session-note-editor-filled.png` | Session note editor with sample text |
| `screenshots/60-appointments-session-note-after-sign-and-lock.png` | After Sign & Lock |
| `screenshots/61-appointments-notes-tab-with-signed-note.png` | Notes tab after Sign & Lock |
| `screenshots/62-appointments-signed-note-locked-view.png` | Signed note reopened (locked, addendum only) |
| `screenshots/63-invoices-list-empty.png` | /invoices All Invoices (empty) |
| `screenshots/64-invoices-gear-menu-open.png` | Invoices gear dropdown |
| `screenshots/65-invoices-payment-settings-drawer-methods.png` | Payment settings drawer: Methods |
| `screenshots/66-invoices-payment-settings-types.png` | Payment settings: Types |
| `screenshots/67-invoices-payment-settings-insurance-providers.png` | Payment settings: Insurance Providers |
| `screenshots/68-invoices-payment-settings-add-option-modal.png` | Add Payment Option modal |
| `screenshots/69-invoices-payments-mode-empty.png` | Invoices page, Payments mode |
| `screenshots/70-invoices-create-drawer-part1.png` | Create Invoice drawer, Overview (scroll part 1) |
| `screenshots/71-invoices-create-drawer-part2.png` | Create Invoice drawer, Overview (scroll part 2) |
| `screenshots/72-invoices-create-drawer-part3.png` | Create Invoice drawer, Overview (scroll part 3) |
| `screenshots/73-invoices-create-client-dropdown-open.png` | Create Invoice: Client dropdown |
| `screenshots/74-invoices-create-link-claim-dropdown-open.png` | Create Invoice: Link with claim dropdown (hard-coded sample claims) |
| `screenshots/75-invoices-create-category-dropdown-open.png` | Create Invoice: Invoice category dropdown |
| `screenshots/76-invoices-create-line-item-row-added-part1.png` | Create Invoice: line item row added (scroll part 1) |
| `screenshots/77-invoices-create-line-item-row-added-part2.png` | Create Invoice: line item row added (scroll part 2) |
| `screenshots/78-invoices-create-line-item-row-added-part3.png` | Create Invoice: line item row added (scroll part 3) |
| `screenshots/79-invoices-create-product-dropdown-open.png` | Create Invoice: line item Product dropdown (from Product & Services) |
| `screenshots/80-invoices-create-line-item-columns-scrolled-right.png` | Create Invoice: line item table scrolled right (remaining columns) |
| `screenshots/81-invoices-create-workflow-dropdown-open.png` | Create Invoice: Workflow dropdown |
| `screenshots/82-invoices-create-tab-claims.png` | Create Invoice drawer tab: Claims |
| `screenshots/83-invoices-create-tab-documents.png` | Create Invoice drawer tab: Documents |
| `screenshots/84-invoices-create-tab-payments.png` | Create Invoice drawer tab: Payments |
| `screenshots/85-invoices-after-save.png` | After Save on Create Invoice |
| `screenshots/86-invoices-list-with-invoice.png` | /invoices with one saved draft invoice |
| `screenshots/87-invoices-row-action-menu-open.png` | Invoice row actions menu |
| `screenshots/88-invoices-detail-drawer-overview-part1.png` | Invoice detail drawer: Overview (scroll part 1) |
| `screenshots/89-invoices-detail-drawer-overview-part2.png` | Invoice detail drawer: Overview (scroll part 2) |
| `screenshots/90-invoices-detail-drawer-overview-part3.png` | Invoice detail drawer: Overview (scroll part 3) |
| `screenshots/91-invoices-detail-tab-claims.png` | Invoice detail: Claims tab |
| `screenshots/92-invoices-detail-tab-documents.png` | Invoice detail: Documents tab |
| `screenshots/93-invoices-detail-tab-payments.png` | Invoice detail: Payments tab |
| `screenshots/94-invoices-send-invoice-drawer.png` | Send Invoice drawer |
| `screenshots/95-invoices-generate-payment-link.png` | Generate Payment Link |
| `screenshots/96-invoices-record-payment-drawer-part1.png` | Record payment drawer (scroll part 1) |
| `screenshots/97-invoices-record-payment-drawer-part2.png` | Record payment drawer (scroll part 2) |
| `screenshots/98-payments-mode-list-empty.png` | /invoices Payments mode (empty) |
| `screenshots/99-payments-record-payment-new-part1.png` | Add Payment (Record payment) drawer (scroll part 1) |
| `screenshots/100-payments-record-payment-new-part2.png` | Add Payment (Record payment) drawer (scroll part 2) |
| `screenshots/101-payments-type-dropdown-open.png` | Record payment: Payment type dropdown |
| `screenshots/102-payments-type-insurance-selected.png` | Record payment: type Insurance selected (provider field appears) |
| `screenshots/103-payments-select-dropdown-1-open.png` | Record payment (Insurance): first Select dropdown (likely Insurance provider) |
| `screenshots/104-payments-select-dropdown-2-open.png` | Record payment (Insurance): second Select dropdown (likely Link invoice) |
| `screenshots/105-payments-record-payment-insurance-form-part1.png` | Record payment drawer, type Insurance (scroll part 1) |
| `screenshots/106-payments-record-payment-insurance-form-part2.png` | Record payment drawer, type Insurance (scroll part 2) |
| `screenshots/107-services-list.png` | /services Product & Services list (seed data) |
| `screenshots/108-services-filter-panel-open.png` | Filter control opened |
| `screenshots/109-services-row-action-menu-open.png` | Service row actions menu |
| `screenshots/110-services-export-modal.png` | Export Products & Services |
| `screenshots/111-services-add-product-drawer.png` | Add Product drawer |
| `screenshots/112-services-add-category-dropdown-open.png` | Add Product: Category dropdown |
| `screenshots/113-services-add-cpt-code-dropdown-open.png` | Add Product: CPT / Service Code dropdown (preset list) |
| `screenshots/114-services-add-cpt-code-typed-992.png` | Add Product: CPT field after typing 992 |
| `screenshots/115-services-add-availability-tab-part1.png` | Add Product: Availability tab (after ticking Available for appointment) (scroll part 1) |
| `screenshots/116-services-add-availability-tab-part2.png` | Add Product: Availability tab (after ticking Available for appointment) (scroll part 2) |
| `screenshots/117-services-edit-product-drawer.png` | Edit Product drawer (Initial Consultation) |
| `screenshots/118-admin-products-services-list.png` | /admin/products-services catalogue |
| `screenshots/119-admin-products-services-add-drawer-part1.png` | Admin catalogue: Add Service drawer (scroll part 1) |
| `screenshots/120-admin-products-services-add-drawer-part2.png` | Admin catalogue: Add Service drawer (scroll part 2) |
| `screenshots/121-admin-products-services-cpt-suggestions.png` | Admin: CPT field suggestions (Standard CPT / HCPCS Suggestions) |
| `screenshots/122-workflows-designer-patient-encounter.png` | /process (sidebar: Workflows) default: Patient Encounter process |
| `screenshots/123-workflows-entity-dropdown-open.png` | Workflows: entity dropdown (Select Entity) |
| `screenshots/124-workflows-entity-appointments.png` | Workflows designer, entity: Appointments |
| `screenshots/125-workflows-entity-invoices.png` | Workflows designer, entity: Invoices |
| `screenshots/126-workflows-entity-payments.png` | Workflows designer, entity: Payments |
| `screenshots/127-workflows-entity-insurance-claims.png` | Workflows designer, entity: Insurance & Claims |
| `screenshots/128-workflows-entity-tasks.png` | Workflows designer, entity: Tasks |
| `screenshots/129-workflows-add-stage-modal.png` | Workflows: Add stage -> Create Stage modal |
| `screenshots/130-workflows-edit-process-details.png` | Workflows: Edit Process Details |
| `screenshots/131-workflows-add-workflow.png` | Workflows: Add Workflow |
| `screenshots/132-workflows-gear-menu-open.png` | Workflows: gear menu |
| `screenshots/133-workflows-stage-click-no-detail-view.png` | Workflows: clicking a stage chevron (stage view disabled in code) |
| `screenshots/134-workflows-test-process-drawer.png` | Workflows: Test Process |
| `screenshots/135-process-runtime-list.png` | /deals (sidebar: Process) runtime list |
| `screenshots/136-process-runtime-kanban.png` | /deals Kanban view |
| `screenshots/137-process-runtime-detail-drawer-overview-part1.png` | Process detail drawer: Overview (scroll part 1) |
| `screenshots/138-process-runtime-detail-drawer-overview-part2.png` | Process detail drawer: Overview (scroll part 2) |
| `screenshots/139-process-runtime-detail-drawer-overview-part3.png` | Process detail drawer: Overview (scroll part 3) |
| `screenshots/140-process-runtime-detail-drawer-overview-part4.png` | Process detail drawer: Overview (scroll part 4) |
| `screenshots/141-process-runtime-detail-drawer-overview-part5.png` | Process detail drawer: Overview (scroll part 5) |
| `screenshots/142-process-runtime-detail-drawer-overview-part6.png` | Process detail drawer: Overview (scroll part 6) |
| `screenshots/143-process-runtime-detail-drawer-overview-part7.png` | Process detail drawer: Overview (scroll part 7) |
| `screenshots/144-process-runtime-detail-drawer-overview-part8.png` | Process detail drawer: Overview (scroll part 8) |
| `screenshots/145-process-runtime-detail-drawer-overview-part9.png` | Process detail drawer: Overview (scroll part 9) |
| `screenshots/146-process-runtime-detail-drawer-overview-part10.png` | Process detail drawer: Overview (scroll part 10) |
| `screenshots/147-process-runtime-detail-drawer-overview-part11.png` | Process detail drawer: Overview (scroll part 11) |
| `screenshots/148-process-runtime-detail-drawer-overview-part12.png` | Process detail drawer: Overview (scroll part 12) |
| `screenshots/149-process-runtime-detail-drawer-overview-part13.png` | Process detail drawer: Overview (scroll part 13) |
| `screenshots/150-process-runtime-detail-drawer-overview-part14.png` | Process detail drawer: Overview (scroll part 14) |
| `screenshots/151-process-runtime-detail-drawer-overview-part15.png` | Process detail drawer: Overview (scroll part 15) |
| `screenshots/152-process-runtime-detail-drawer-overview-part16.png` | Process detail drawer: Overview (scroll part 16) |
| `screenshots/153-process-runtime-detail-tab-history.png` | Process detail drawer: History |
| `screenshots/154-process-runtime-detail-tab-documents.png` | Process detail drawer: Documents |
| `screenshots/155-claims-list-india-default.png` | /claims default (region IN; 5 seeded claims in Cashless 'You manage' workflow) |
| `screenshots/156-claims-workflow-dropdown-open.png` | Claims: workflow selector open (5 workflows) |
| `screenshots/157-claims-customize-columns-open.png` | Claims: Customize Columns |
| `screenshots/158-claims-row-action-menu-open.png` | Claims: row actions menu |
| `screenshots/159-claims-export-modal.png` | Claims: export |
| `screenshots/160-claims-gear-menu-open.png` | Claims: gear menu (Insurers, Clinic) |
| `screenshots/161-claims-insurer-directory-drawer.png` | Claims gear > Insurers directory |
| `screenshots/162-claims-clinic-details-drawer.png` | Claims gear > Clinic details |
| `screenshots/163-claims-detail-drawer-overview-part1.png` | Claim detail drawer: Overview (CLM-2026-0041) (scroll part 1) |
| `screenshots/164-claims-detail-drawer-overview-part2.png` | Claim detail drawer: Overview (CLM-2026-0041) (scroll part 2) |
| `screenshots/165-claims-detail-drawer-overview-part3.png` | Claim detail drawer: Overview (CLM-2026-0041) (scroll part 3) |
| `screenshots/166-claims-detail-drawer-overview-part4.png` | Claim detail drawer: Overview (CLM-2026-0041) (scroll part 4) |
| `screenshots/167-claims-configure-sections-menu-open.png` | Claim drawer: Configure Sections menu |
| `screenshots/168-claims-detail-tab-payments.png` | Claim drawer: Payments tab |
| `screenshots/169-claims-detail-tab-documents-part1.png` | Claim drawer: Documents tab (scroll part 1) |
| `screenshots/170-claims-detail-tab-documents-part2.png` | Claim drawer: Documents tab (scroll part 2) |
| `screenshots/171-claims-list-us-region-set.png` | /claims after localStorage mantra_claim_region=US (no UI control exists to set this) |
| `screenshots/172-claims-us-workflow-dropdown-open.png` | Claims (US region): workflow selector open |
| `screenshots/173-claims-new-claim-drawer-part1.png` | New claim drawer (scroll part 1) |
| `screenshots/174-claims-new-claim-drawer-part2.png` | New claim drawer (scroll part 2) |
| `screenshots/175-claims-new-claim-drawer-part3.png` | New claim drawer (scroll part 3) |
| `screenshots/176-claims-new-claim-drawer-part4.png` | New claim drawer (scroll part 4) |
| `screenshots/177-claims-new-claim-drawer-part5.png` | New claim drawer (scroll part 5) |
| `screenshots/178-claims-new-claim-drawer-part6.png` | New claim drawer (scroll part 6) |
| `screenshots/179-claims-new-client-select-open.png` | New claim: Client select (native select, open) |
| `screenshots/180-claims-new-claim-linked-to-appointment-and-invoice-part1.png` | New claim: client + appointment + invoice chosen (scroll part 1) |
| `screenshots/181-claims-new-claim-linked-to-appointment-and-invoice-part2.png` | New claim: client + appointment + invoice chosen (scroll part 2) |
| `screenshots/182-claims-new-claim-linked-to-appointment-and-invoice-part3.png` | New claim: client + appointment + invoice chosen (scroll part 3) |
| `screenshots/183-claims-new-claim-linked-to-appointment-and-invoice-part4.png` | New claim: client + appointment + invoice chosen (scroll part 4) |
| `screenshots/184-claims-new-claim-linked-to-appointment-and-invoice-part5.png` | New claim: client + appointment + invoice chosen (scroll part 5) |
| `screenshots/185-claims-new-claim-linked-to-appointment-and-invoice-part6.png` | New claim: client + appointment + invoice chosen (scroll part 6) |
| `screenshots/186-claims-new-insurance-member-id-filled.png` | New claim: Insurance section with sample member id and group |
| `screenshots/187-claims-after-create-claim.png` | After Create claim (US claim, handled by You): toast + saved-claim drawer |
| `screenshots/188-claims-us-claim-saved-drawer-part1.png` | Saved US claim drawer: Overview (scroll part 1) |
| `screenshots/189-claims-us-claim-saved-drawer-part2.png` | Saved US claim drawer: Overview (scroll part 2) |
| `screenshots/190-claims-us-claim-saved-drawer-part3.png` | Saved US claim drawer: Overview (scroll part 3) |
| `screenshots/191-claims-us-claim-saved-drawer-part4.png` | Saved US claim drawer: Overview (scroll part 4) |
| `screenshots/192-claims-us-claim-saved-drawer-part5.png` | Saved US claim drawer: Overview (scroll part 5) |
| `screenshots/193-claims-us-claim-saved-drawer-part6.png` | Saved US claim drawer: Overview (scroll part 6) |
| `screenshots/194-claims-us-check-eligibility-result.png` | Saved claim: after Check eligibility (mock) |
| `screenshots/195-claims-us-coding-editor-open.png` | Saved claim: Diagnosis and charges editor open |
| `screenshots/196-claims-us-list-with-claim.png` | /claims (US region) with the created claim |
| `screenshots/197-claims-us-row-action-menu-open.png` | US claim row actions menu |
| `screenshots/198-claims-cms1500-modal-part1.png` | View CMS-1500 Form modal (scroll part 1) |
| `screenshots/199-claims-cms1500-modal-part2.png` | View CMS-1500 Form modal (scroll part 2) |
| `screenshots/200-claims-us-detail-tab-payments.png` | US claim: Payments tab |
| `screenshots/201-claims-us-detail-tab-documents.png` | US claim: Documents tab |
| `screenshots/202-claims-us-record-payment-modal-part1.png` | US claim: Record payment from claim (scroll part 1) |
| `screenshots/203-claims-us-record-payment-modal-part2.png` | US claim: Record payment from claim (scroll part 2) |
| `screenshots/204-claims-view-status-modal.png` | Claim row action: View Status modal |
| `screenshots/205-settings-organization-general-part1.png` | /settings Organization > General (scroll part 1) |
| `screenshots/206-settings-organization-general-part2.png` | /settings Organization > General (scroll part 2) |
| `screenshots/207-settings-organization-availability-part1.png` | Settings Organization > Availability (scroll part 1) |
| `screenshots/208-settings-organization-availability-part2.png` | Settings Organization > Availability (scroll part 2) |
| `screenshots/209-settings-organization-security-part1.png` | Settings Organization > Security (scroll part 1) |
| `screenshots/210-settings-organization-security-part2.png` | Settings Organization > Security (scroll part 2) |
| `screenshots/211-settings-organization-contact-portal-part1.png` | Settings Organization > Contact Portal (scroll part 1) |
| `screenshots/212-settings-organization-contact-portal-part2.png` | Settings Organization > Contact Portal (scroll part 2) |
| `screenshots/213-settings-team-part1.png` | Settings tab: Team (scroll part 1) |
| `screenshots/214-settings-team-part2.png` | Settings tab: Team (scroll part 2) |
| `screenshots/215-settings-sections-fields-part1.png` | Settings tab: Sections / Fields (scroll part 1) |
| `screenshots/216-settings-sections-fields-part2.png` | Settings tab: Sections / Fields (scroll part 2) |
| `screenshots/217-settings-integrations-part1.png` | Settings tab: Integrations (scroll part 1) |
| `screenshots/218-settings-integrations-part2.png` | Settings tab: Integrations (scroll part 2) |
| `screenshots/219-settings-ai-voices-models-part1.png` | Settings tab: AI Voices / Models (scroll part 1) |
| `screenshots/220-settings-ai-voices-models-part2.png` | Settings tab: AI Voices / Models (scroll part 2) |
| `screenshots/221-settings-ai-receptionist-part1.png` | Settings tab: AI Receptionist (scroll part 1) |
| `screenshots/222-settings-ai-receptionist-part2.png` | Settings tab: AI Receptionist (scroll part 2) |
| `screenshots/223-settings-audit-logs-part1.png` | Settings tab: Audit Logs (scroll part 1) |
| `screenshots/224-settings-audit-logs-part2.png` | Settings tab: Audit Logs (scroll part 2) |
| `screenshots/225-settings-appearance-part1.png` | Settings tab: Appearance (scroll part 1) |
| `screenshots/226-settings-appearance-part2.png` | Settings tab: Appearance (scroll part 2) |
| `screenshots/227-settings-notifications-part1.png` | Settings tab: Notifications (scroll part 1) |
| `screenshots/228-settings-notifications-part2.png` | Settings tab: Notifications (scroll part 2) |
| `screenshots/229-settings-billing-part1.png` | Settings tab: Billing (scroll part 1) |
| `screenshots/230-settings-billing-part2.png` | Settings tab: Billing (scroll part 2) |
| `screenshots/231-settings-fields-entity-select-open.png` | Settings > Sections/Fields: Target entity select open |
| `screenshots/232-settings-fields-contact-part1.png` | Settings > Sections/Fields > entity Contact (Fields mode) (scroll part 1) |
| `screenshots/233-settings-fields-contact-part2.png` | Settings > Sections/Fields > entity Contact (Fields mode) (scroll part 2) |
| `screenshots/234-settings-fields-processes-part1.png` | Settings > Sections/Fields > entity Processes (Fields mode) (scroll part 1) |
| `screenshots/235-settings-fields-processes-part2.png` | Settings > Sections/Fields > entity Processes (Fields mode) (scroll part 2) |
| `screenshots/236-settings-fields-appointments-part1.png` | Settings > Sections/Fields > entity Appointments (Fields mode) (scroll part 1) |
| `screenshots/237-settings-fields-appointments-part2.png` | Settings > Sections/Fields > entity Appointments (Fields mode) (scroll part 2) |
| `screenshots/238-settings-fields-services-part1.png` | Settings > Sections/Fields > entity Services (Fields mode) (scroll part 1) |
| `screenshots/239-settings-fields-services-part2.png` | Settings > Sections/Fields > entity Services (Fields mode) (scroll part 2) |
| `screenshots/240-settings-fields-invoices-part1.png` | Settings > Sections/Fields > entity Invoices (Fields mode) (scroll part 1) |
| `screenshots/241-settings-fields-invoices-part2.png` | Settings > Sections/Fields > entity Invoices (Fields mode) (scroll part 2) |
| `screenshots/242-settings-fields-insurance-claims-part1.png` | Settings > Sections/Fields > entity Insurance & Claims (Fields mode) (scroll part 1) |
| `screenshots/243-settings-fields-insurance-claims-part2.png` | Settings > Sections/Fields > entity Insurance & Claims (Fields mode) (scroll part 2) |
| `screenshots/244-settings-fields-sections-mode-contact.png` | Settings > Sections/Fields > Sections mode (Contact) |
| `screenshots/245-settings-fields-add-field-drawer.png` | Settings > Sections/Fields > Add Field |
| `screenshots/246-overview-tab-revenue-part1.png` | Overview tab: Revenue (scroll part 1) |
| `screenshots/247-overview-tab-revenue-part2.png` | Overview tab: Revenue (scroll part 2) |
| `screenshots/248-overview-tab-a-r-part1.png` | Overview tab: A/R (scroll part 1) |
| `screenshots/249-overview-tab-a-r-part2.png` | Overview tab: A/R (scroll part 2) |
| `screenshots/250-admin-custom-fields-part1.png` | /admin/custom-fields (scroll part 1) |
| `screenshots/251-admin-custom-fields-part2.png` | /admin/custom-fields (scroll part 2) |
| `screenshots/252-admin-process-templates-part1.png` | /admin/process-templates (scroll part 1) |
| `screenshots/253-admin-process-templates-part2.png` | /admin/process-templates (scroll part 2) |
| `screenshots/254-reception-walk-in.png` | /reception/walk-in kiosk walk-in panel |
| `screenshots/255-reception-billing.png` | /reception/billing kiosk |
| `screenshots/256-patient-portal-bill.png` | /patient/bill portal |
| `screenshots/257-patient-portal-book.png` | /patient/book portal |
