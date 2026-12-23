# C. Reusable component inventory

Discovery only. Paths are under `src/app/` unless they start with `src/`. "Used by" counts are distinct non-backup files that import the component (import-based; may be off by 1-2). **Configurable** means driven by definitions the admin can edit in Settings or Admin; **Fixed** means hard-coded in code or props only.

HARD RULE for later work: reuse these. Where several exist for one job, the "Use for RCM" column names the one that is standard and configurable.

## 1. Tables

| Component | File | Main props / variants | Used by | Configurable? | Use for RCM |
|---|---|---|---|---|---|
| **TableComponent** | `components/ui/TableComponent.tsx` | `data`, `columns` (id, header, render, width, defaultVisible), `rowActions` (array or fn), `enableSelection`, `bulkActions`, `enableColumnCustomization` + `tableId`, pagination, `emptyMessage`, `onRowClick`, `renderFooter`, `mobileLayout` | about 45 files: Clients, Appointments, Invoices, Claims, Services, Deals, ClientProfile (5 tables), DocumentsTab, PaymentSettingsDrawer ... | Columns are fixed per page in code. The user can show, hide and reorder columns | Yes, the standard |
| `ui/table.tsx` | `components/ui/table.tsx` | shadcn primitives | 0 files | n/a | Dead |
| Hand-rolled `<table>` | `claims/ClaimPaymentsTab.tsx:135`, `claims/ClaimDocumentsTab.tsx:107`, `claims/CMS1500Modal.tsx:277`, `client/ClientInsuranceCards.tsx:94`, `invoices/InvoiceDetailDrawer.tsx:1965`, `invoices/UnlinkedPayments.tsx:36`, `pages/Settings.tsx:10738` and others | own Tailwind classes | one each | Fixed | Inconsistent with the standard |

## 2. Drawers and modals

| Component | File | Main props | Used by | Configurable? |
|---|---|---|---|---|
| **DrawerShell** | `components/ui/DrawerShell.tsx` | `isOpen, onClose, title, subtitle, width, zIndex, headerRight, outsideLeftActions, stageRibbon, tabs, footer, children`; Esc and focus stack | about 63 files: ServiceDrawer, AppointmentDrawer (create/edit), PaymentDetailDrawer, TaskDetailDrawer, product sub-drawer in ClientProfile | Fixed shell, content is yours. Has slots for stage ribbon, tabs and the outside-left close rail |
| **CustomSideDrawer** (in `components/ui/drawer.tsx`) | same | `isOpen, onClose, title, headerRight, tabs, footer, maxWidth, zIndex` | about 24 files: ScheduleAppointmentDrawer, SendInvoiceDrawer, PaymentSettingsDrawer, LinkPaymentDrawer, ShareFormDrawer | Fixed |
| Hand-rolled right panel (`fixed inset-0 ... justify-end`) | `pages/ClientProfile.tsx:2737` (contact), `invoices/InvoiceDetailDrawer.tsx:1633`, `claims/ClaimDetailDrawer.tsx:1015`, `appointments/AppointmentDetailDrawer.tsx:770`, `deals/ProcessDetailDrawer.tsx:1057`, about 35 more | each its own markup | one each | Fixed |
| Wrappers | `invoices/CreateInvoiceDrawer.tsx` (to InvoiceDetailDrawer `mode="create"`), `claims/CreateClaimDrawer.tsx` (to ClaimDetailDrawer `isCreateMode`), `contacts/ContactDetailDrawer.tsx` (to ClientProfile) | prefill props | | |
| `BottomDrawer`, `sheet` | `components/ui/` | | 0 and 2 files | Dead / niche |
| **Modal** | `components/ui/Modal.tsx` | `isOpen, onClose, title, headerAction, footer, maxWidth, zIndex` | 38 files | Fixed. The standard modal |
| PremiumDialog | `components/ui/PremiumDialog.tsx` | `open, title, size, footer` | 2 files | Fixed |
| Hand-rolled overlays | ClientProfile.tsx:4991, Clients.tsx:4780, ClaimStatusModal, CMS1500Modal, ClaimSubmissionModal | | | Duplicates of Modal |
| RequiredFieldsModal | `components/deals/RequiredFieldsModal.tsx` | missing fields for a stage move | 9 files | Configurable: driven by field registry `required` and `requiredStages` |

## 3. Tabs

| Component | File | Notes |
|---|---|---|
| Underline tab bar | **no component**. Markup copied inline in 12 files (`ClientProfile.tsx:2807-2840`, `InvoiceDetailDrawer.tsx:1746`, `ClaimDetailDrawer.tsx:1090-1124`, `AppointmentDetailDrawer.tsx:875`, PaymentDetailDrawer, ProcessDetailDrawer ...) | Tab lists are hard-coded arrays. Fixed |
| PillTabs | `components/ui/PillTabs.tsx` | 1 user (Resources page) |
| `ui/tabs.tsx` (shadcn) | | 0 users |
| PageTopBar mode pills | `components/layout/PageTopBar.tsx` | Used for sub-tabs inside tabs today: Forms / Form Flows in the contact profile, All Invoices / Payments, List / Calendar / Availability, Methods / Types / Insurance Providers, Fields / Sections in Settings. The closest existing thing to "Payers | Claims" sub-tabs |

No nested sub-tab component exists.

## 4. Stage bars

| Component | File | Input | Configurable? | Used by |
|---|---|---|---|---|
| **ChevronStageRibbon** | `components/common/ChevronStageRibbon.tsx` | stages (id, name, color, stageCategory), `activeStageId`, `onStageClick`, `onAddStage` | Yes, from the process store (`src/lib/useProcessStore.ts`), editable on `/process` | Appointment, Claim, Invoice, Payment, Process drawers, Deals |
| **SegmentedStageBar** | `components/common/SegmentedStageBar.tsx` | stages, `currentStageName/Id`, `onStageSelect`, `interactive` | Yes | table cells in Appointments, Invoices, Claims, Deals, ClientProfile, Tasks |
| ClaimProgressBar / InvoiceProgressBar | `claims/ClaimProgressBar.tsx`, `invoices/InvoiceProgressBar.tsx` | thin wrappers over SegmentedStageBar | Yes. ClaimProgressBar falls back to the `insurance` process, not `claim` | Claims.tsx imports it unused; InvoiceProgressBar used by Invoices and ClientProfile |
| StagePill | `components/common/StagePill.tsx` | stage, stages, onSelect | Yes | Invoices only |
| ProcessStageSelect | `components/ui/ProcessStageSelect.tsx` | process and stage dropdowns | Mixed: store first, hard-coded fallback map of 5 demo processes | 6 files |
| StageProgressBar | `components/StageProgressBar.tsx` | stages, currentStage | **Fixed**, hard-coded hex colors | Clients, Deals (oldest variant) |

Stage data: `EntityType = client | appointment | invoice | insurance | claim | task | payment` (`useProcessStore.ts:93`). There is **no encounter entity type**.

## 5. Fields, sections, layouts (the configurable core)

| Component | File | What it does | Configurable? |
|---|---|---|---|
| **FieldInputRenderer** | `components/fields/FieldInputRenderer.tsx` | renders any field definition. About 27 types: text, string, email, tel, textarea, richtext, date, date_time, time, number, money, link, yes_no, rating, list_select, list_open, new_list, group, group_repeatable, table, crm_bind, signature, drawing, chart, drawer, file ... | Yes |
| **FieldRegistryContext** | `context/FieldRegistryContext.tsx` | field and section definitions. Modules: client, process, appointment, call, service, organization, teamMember, scribe, invoice, claim, payment (+ deal). Keys `mantra_field_registry_v1`, `mantra_section_registry_v1`. API: `getFieldsForOrg`, `getSectionsForOrg`, `addCustomField`, `addCustomSection` | Yes. **No module for encounter, payer, insurance or diagnosis** |
| **DraggableOverviewSections** | `components/profile/DraggableOverviewSections.tsx` | the section and field layout used in Contact, Service, Appointment, Invoice, Payment, Process drawers. Per section: reorder, rename, Customize layout & fields (columns, required), Add Field, Add Section | Yes |
| SelectFieldsModal / CreateFieldModal | `components/help/FieldManager.tsx` | add registered or custom fields to a drawer | Yes |
| AdminFieldDrawer / AdminSectionDrawer | `pages/admin/components/` | full field and section editors | Yes |
| ChooseLayoutControl + layoutTemplatesStore | `components/common/ChooseLayoutControl.tsx`, `src/lib/layoutTemplatesStore.ts` | saved layout templates. Entities: client, appointment, invoice, process, payment, sidebar. **No claim, no service** | Yes |
| ClaimUi primitives | `claims/ClaimUi.tsx` | `ClaimCard`, `Grid`, `TextField`, `SelectField`, `FileField`, `SegToggle`, `AddLink`. A parallel mini field set used by the fixed claim cards and the unrendered contact insurance card | **Fixed** |
| ClaimOverviewCards | `claims/ClaimOverviewCards.tsx` | fixed card set: Patient, Insurance, Visit, Diagnosis and charges, Preauth, Approvals, Queries, Courier, Closure | Fixed (reorder and collapse only) |
| FIELD_DATABASE | not found in `src/` | | |

## 6. Dropdowns and code inputs

| Component | File | Notes |
|---|---|---|
| PremiumSelect | `components/ui/PremiumSelect.tsx` | options, searchable, `ariaLabel`. 14 files. Standard |
| AdminSelect | `components/ui/AdminSelect.tsx` | used by FieldInputRenderer for all list fields |
| ui/select (shadcn) | | 19 files |
| BookingSelect | `components/appointments/booking/BookingSelect.tsx` | searchable; 7 files |
| dropdown-menu | `components/ui/dropdown-menu.tsx` | row menus. 13 files |
| WorkflowGearDropdown | `components/workflow/WorkflowGearDropdown.tsx` | the gear next to the primary button in lists |
| **CPTCodeInput** | `components/ui/CPTCodeInput.tsx` | searches `src/lib/cptCodes.ts`, about 38 codes. CPT, CDT and E/M share one list. No HCPCS list, no modifiers, no code-system field. Used in Admin Products, the contact "Create New Product", Services (import unused). **Not used in claim coding** |
| **ICDCodeInput** | `components/ui/ICDCodeInput.tsx` | region-aware (`IN` or `US`), `src/lib/icdCodes.ts`. Used only in `claims/ClaimCodingCard.tsx` |
| Service drawer "CPT / Service Code" | registry field `cptCode`, `new_list`, 6 preset options (`FieldRegistryContext.tsx:2050-2070`) | does not use CPTCodeInput |

## 7. Buttons, cards, metrics, headers

| Component | File | Notes |
|---|---|---|
| Button | `components/ui/Button.tsx` | variants primary, blue, secondary, outline, ghost, destructive; sizes sm, md, lg, icon. 53 files |
| PillButton | `components/ui/PillButton.tsx` | 0 users |
| MetricCapsuleRow | `components/ui/MetricCapsuleRow.tsx` | KPI strip that doubles as a filter. Invoices, Claims, Appointments, Payments |
| PageHeader / PageTopBar | `components/layout/` | list-page header, search, primary action, secondary actions, mode pills, gear |
| HowItWorksButton | `components/help/HowItWorksModal.tsx` | |
| DataExportModal | `components/common/DataExportModal.tsx` | |
| ui/card, badge, pagination, checkbox, avatar, progress | | 0 users |
| Status chips | inline spans, `StagePill`, `StatusPill` in `claims/ClaimsLinks.tsx:39` and a second one in `activity/ActivityTab.tsx:203` | no shared badge |
| EmptyState, filter bar | not found | each page rolls its own |

## 8. Activity and documents

| Component | File | Notes |
|---|---|---|
| ActivitySidebarShell + ActivityTab | `components/activity/` | right-hand timeline and composer. Props include `clientId`, `appointmentId`, `claimId`, `invoiceId`. **No encounter id** (not found). Fixed |
| DocumentsTab | `components/profile/DocumentsTab.tsx` | `entityType: client | process | appointment | invoice | claim`. **No `encounter`**. Documents are keyed to client id |
| ClaimDocumentsTab, ClaimFormDocs, CMS1500Modal | `components/claims/` | claim attachments, form generation, CMS-1500 view. ClaimDocSlots is unused |
| SessionNotesPanel / SessionNoteEditorDrawer | `components/clinical/` | the only sign-and-lock UI |

## 9. Domain components that carry the RCM flow today

| Component | File | Role |
|---|---|---|
| ClientProfile (contact drawer) | `pages/ClientProfile.tsx` | 10 hard-coded tabs; Overview is configurable |
| ClientInsuranceCard / ClientDefaultsCards / ClientClaimsCard | `components/client/ClientInsuranceCards.tsx`, `components/claims/ClaimsLinks.tsx:74` | **imported but never rendered** |
| ServiceDrawer | `components/services/ServiceDrawer.tsx` | registry-driven (module `service`) |
| AppointmentDrawer, AppointmentDetailDrawer | `components/appointments/` | booking form and detail view; ScheduleAppointmentDrawer is an older duplicate still used by the contact profile |
| ProcessDetailDrawer | `components/deals/ProcessDetailDrawer.tsx` | the runtime "process" record; hosts the encounter template sections |
| InvoiceDetailDrawer / SendInvoiceDrawer / PaymentDetailDrawer / PaymentSettingsDrawer | `components/invoices/` | |
| ClaimDetailDrawer / ClaimCodingCard / ClaimPaymentsTab / ClaimFooter | `components/claims/` | |

## 10. Duplicates, dead code, one-offs (feeds gaps.md)

- Three drawer shells plus about 45 hand-rolled panels; about 12 hand-rolled tables; 12 copies of the tab bar; 6 select components; 3 tooltip components.
- Two `VariablePickerButton` files (`components/ui/` and `components/process/`).
- Backups that pollute greps: `pages/Clients.tsx.backup`, `Deals.tsx.backup`, `Process.tsx.backup`, `Process.tsx.backup2`, `Services.tsx.bak`.
- Components with no importers: ui/table, tabs, card, badge, pagination, PillButton, MotionCard, SettingsRow, BottomDrawer, SlotDurationPicker, sonner, AppointmentFilterModal, ClaimDocSlots, ClaimCreditsDrawer, InvoiceBillingCards, InvoicePreviewPanel, InvoiceFieldConfigModal, VisitJourneyCard, FaceCheckinCard, StageMultiSelect, ProcessMultiSelect.
- Hard-coded hex colors: Process.tsx 170, Settings.tsx 42, ClientProfile 29, InvoiceDetailDrawer 17. Inline `fontFamily` styles: ClientProfile 86, Clients 155, Settings 106.

## 11. Configurable vs fixed

| Area | Configurable | Fixed |
|---|---|---|
| Stages (appointment, invoice, insurance, claim, payment, task, contact process) | process store via `/process` | StageProgressBar; system claim workflows (read-only) |
| Fields and sections | field registry via Settings > Sections / Fields and `/admin/custom-fields` | ClaimUi cards, Invoice and Payment base sections, claim coding lines |
| Layouts | layoutTemplatesStore (not claim, not service) | |
| Table columns | user show/hide/reorder | column definitions |
| Tabs | none | all |
| Code lists (CPT, ICD, payers) | none (static TS arrays) | all |
