# Changes: Video Meetings, Appointment Booking v2, Portal and Resources

Six phases, one commit each. Type-check is clean against the 40-error pre-existing baseline.
`vite build` already fails on a missing `simli-client` package (not touched). 25 unit tests already fail on a clean checkout (unrelated); new tests pass.

## 1. Integrations > Video Meetings (647dcc9)
- New category after Telephony: Zoom, Google Meet, Teams, Webex, Custom link. Providers are data in `src/lib/videoMeetingsStore.ts` (`VIDEO_PROVIDERS`).
- `VideoMeetingDetailsDrawer` (Overview / Admin / Billing) and `VideoMeetingConfigDrawer` (add via mock OAuth, set default, rename, remove with confirm, reconnect, test connection). Only Admin and SystemAdmin can edit.
- Deep links: `/integrations?category=video-meetings` and `...&provider=zoom&drawer=config` (redirects to `/settings/integrations`).
- `DrawerShell` now has a drawer stack (Esc closes the top one), focus trap and focus restore.
- Wording map: `src/lib/terminology.ts` (healthcare shows "Online (Teleconsultation)").

## 2. Appointment Booking v2 (38ae32a, 386715a)
- One `AppointmentDrawer` (`src/app/components/appointments/AppointmentDrawer.tsx`) with `create | view | edit`. Sections: Workflow, Details, Location/Channel, Date and slots, Payment.
- Shared rules: `src/lib/appointmentBooking.ts` (modes, payment, slots, validation, `createBookedAppointment`). Form hook: `src/hooks/useAppointmentForm.ts`.
- Session mode comes from `Service.deliveryModes`; blocked modes say "Not available for this service" or "Select a service first".
- Online: connected-only Channel and Account dropdowns, footers "Connect another channel" (saves a draft, resumes on return) and "Add account" (stacked config drawer), link preview with copy/regenerate.
- Advance payment: toggle, percent, summary, "gate join link". Status chip and `recordAppointmentPayment`.
- `PaymentSheet` + `AppointmentPaymentSheet` (`src/app/components/payments/`) are used by admin ("Collect advance") and the portal ("Pay advance (X%) - amount"). `/patient/book` now books through `createBookedAppointment`.
- Appointment list and calendar show new bookings; the old `ScheduleAppointmentDrawer.tsx` is unused.

## 3. Client Portal QR codes (1bbe0f3)
- `ClientPortalQRCode.workflows[]` = `{pipelineId, stageId, taskTemplateIds[]}`. Legacy fields mirror the first mapping; `getQRMappings` reads old QR codes unchanged.
- Settings > Organization > Client Portal: create/edit form with multiple workflows, per-workflow initial stage and task templates; cards show workflow and template counts; new Edit action.
- `src/lib/qrEnrollment.ts`: one contact, enrolled in all workflows (`processStages`), templates instantiated once per (contact, workflow, template).

## 4. Tasks: attach Forms (ed58a2c)
- `TaskFormsPicker` (collapsible "Forms" row: search, multi-select, reorder, Required) in the quick-create modal and the full drawer; carried through "Advance settings", templates and Save as Template.
- `TaskFormsSection` on admin and portal task detail; fill modal; submissions in `src/lib/taskFormsStore.ts` keyed by task and contact.
- Required forms block completion: store guard (`updateTask`, `updateTaskStage`) plus disabled "Mark as done" with a reason.

## 5. Resources: Mantra Pages and audience (8d59633)
- New `page` type: JSON `{version, sections[]}` (heading, rich text, image, video, checklist, callout, CTA, FAQ, file, divider). `PageBuilderDrawer` has preview, draft/published and debounced autosave. `PageRenderer` is shared by preview and portal.
- Every resource has `audience` (Team members | Clients | Both, narrowed by roles, contact categories or contacts). Existing resources migrate to Team members. Pages tab, "Visible to" column and filter.
- Pages are excluded from task attachment pickers.

## 6. Portal Resources (f42e309)
- `/patient/resources`: client-visible resources only, type filters, search, reader drawer; `?open=<id>` deep link.
- "Resources" toggle in Client Portal Features; nav item hidden when off; the route shows a message.
- `ClientResourcesStrip` on Today and above Upcoming visits.

## Data model changes
`Appointment` (+channel, location, timezone, payment), `Service` modes migration, `ClientPortalQRCode.workflows`, `ClientPortalFeaturesConfig.resources`, `TaskEntity/TaskTemplate.attachedForms`, `ResourceItem` (+audience, page, status).

## Seed data
Zoom and Meet accounts; services both / online-only / in-person-only; QR "Front Desk (2 workflows)" with two templates (created when an org has none); task TSK-100 with a required form; published client-visible page "Welcome".

## How to test
1. `/integrations?category=video-meetings&provider=zoom&drawer=config`: add, default, rename, remove.
2. Appointments > Book Appointment: pick Follow-up Visit (online only), Dental Cleaning (in-person only); enable advance; book; open it, then Collect advance.
3. `/patient/book`: Upcoming shows the chip and "Pay advance"; Join appears after paying.
4. Settings > Organization > Client Portal: Edit the seeded QR, then open its dev link and register.
5. Tasks: TSK-100 (Mark as done blocked until the required form is submitted).
6. Resources: Pages tab, New Mantra Page, publish; `/patient/resources`.

## Assumptions and open questions
- Availability flag is the existing `Service.deliveryModes` (no new field).
- Multi-workflow QR: one contact record, enrolled in every workflow at its initial stage; confirm this matches intent.
- Video Billing tab is placeholder (provider-billed, usage meter).
- Default advance percent: service deposit, else org key `mantra_default_advance_percent`, else 25.
- Advance payments do not create invoices.
- View mode wraps the existing detail drawer to keep notes, documents, invoices and calls.
- Signature, drawing and file form fields are captured as typed text in task forms.
- Rich text uses a safe mini-syntax (bold, italic, links, lists), not full WYSIWYG.

## Round 2

- Video providers reuse `IntegrationDetailsDrawer` (Connect footer, no tabs) and the shared `Drawer` Configure pattern (`VideoMeetingConfigDrawer`, Accounts only). `VideoMeetingDetailsDrawer` deleted.
- Book appointment (`AppointmentDrawer.tsx`): numbered, draggable section cards via `DraggableOverviewSections`, stage ribbon header, no Activity or extra tabs, nothing prefilled except the workflow. Insurance card (`AppointmentClaimCard`) removed from the detail drawer and deleted from `ClaimsLinks.tsx`; other claims features untouched.
- Tasks: `TaskFormsPicker variant="chip"` in the quick-create modal; the row variant stays in the drawer.
- Resources: For Team / For Contacts toggle and Type dropdown with counts, both stored in the URL (`?audience=&type=`). Add/Edit drawer uses `PremiumSelect`, chip audience picker, collapsible Source row.
- Mantra Pages: `MantraPageDrawer` (view + edit), `PageSectionsView`, `pageTemplates.ts`; round-1 `PageRenderer` and `PageBuilderDrawer` deleted. Old pages migrate through `migratePage`. No public URL.
- Not browser-verified: the extension was disconnected. Type-check shows no new errors versus baseline.
