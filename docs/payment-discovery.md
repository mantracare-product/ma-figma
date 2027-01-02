# MantraAssist: payment discovery

**Purpose:** input for designing a **Payment** workflow stage that blocks progress until money is received.
**Basis:** branch `main`, commit `9aa1cbf5`, read on 2 January 2027. Analysis only; no code, configuration or data was changed.
**Paths** are relative to `src/` unless they start with `docs/`, `api/`, `server/` or `utility/`.

**Labels**

| Label | Meaning |
|---|---|
| **[C]** Confirmed | Read in the code at the cited place |
| **[C-run]** Confirmed by running | Reproduced by calling the real services against an in-memory stand-in for browser storage. No screens were driven |
| **[I]** Inferred | Follows from the code, but not executed or not traced end to end |
| **[U]** Unknown | Cannot be answered from this repository |

> **Read this first.** The repository is a **front-end prototype**. There is no database, schema, migration, payment API, payment webhook or Stripe integration in it. Records live in the browser (`localStorage` / `sessionStorage`). Whether a separate production backend exists for MantraAssist is **[U]**. Everything below describes this code base. Confirm question 1 in section 9 before estimating anything.

Because there is no API or database, "UI, API and database differ" becomes **"screens and the browser-side service/store layer differ"**. Those differences are marked **UI vs store**.

---

## 1. One-page summary

**What exists**

- Configurable **workflows** (called processes) with stages, for contacts, appointments, invoices, claims, encounters, payments and tasks. **[C]**
- **Appointments** that can be booked by staff, by a patient in the portal, by a reception kiosk, by automation rules and by imports. **[C]**
- **Invoices**, manual **payment records**, refunds as negative payments, client credit, coupons, insurance claims, and "payment link" tracking records. **[C]**
- A **partial payment gate** on one thing only: the **online join link** of an appointment. **[C]**

**What does not exist**

- **No real money collection.** Every "card", "QR" or "payment link" payment is a button that writes a record. Nothing is verified. **[C]**
- **No Stripe** objects, webhooks, retries or idempotency. "Stripe" appears only as label and feature text. **[C]**
- **No stage of any workflow is blocked by payment.** There is no payment stage type. **[C]**
- **No single place** through which stage moves pass. At least 25 code paths move stages, many by writing storage directly. **[C]**
- **No server-side rules, no permission checks on money or stage moves**, and no audit trail for patient billing. **[C]**

**The five facts that most affect a Payment stage**

1. "Paid" can be set **without any money**: moving an invoice to its Paid stage sets it paid with amount paid 0 and no payment record. **[C-run]**
2. The same money can be **recorded twice**, and a cancelled (void) invoice can be paid. **[C-run]**
3. **Cancelling an appointment voids its invoice even if it was paid**, with no refund or credit. **[C-run]**
4. There are **two unconnected ledgers** for appointment money: the appointment's own "advance" record and the invoice. Paying one does not update the other. **[C-run]**
5. Appointments have **no server lock or conflict check**: two bookings for the same staff member and time both succeed at service level. **[C-run]**

**Conclusion.** A gate added to screens would be bypassed. A reliable Payment stage needs (a) a server that owns records, (b) one function that performs every stage move and checks money there, and (c) "paid" calculated from verified payment records, never typed or dragged.

---

## 2. Entity relationship diagram

These are browser records, not database tables. Links are plain ID strings with nothing enforcing them.

```mermaid
erDiagram
    CLIENT ||--o{ APPOINTMENT : "clientId optional"
    CLIENT ||--o{ INVOICE : "clientId"
    CLIENT ||--o{ ENCOUNTER : "clientId"
    CLIENT ||--o{ CLIENT_DEPOSIT : "clientId"
    CLIENT ||--o| CLIENT_CREDIT : "balance by clientId"
    PROCESS ||--|{ STAGE : "has"
    PROCESS ||--o{ APPOINTMENT : "processId"
    STAGE ||--o{ APPOINTMENT : "currentStageId"
    PROCESS ||--o{ INVOICE : "processId"
    PROCESS ||--o{ ENCOUNTER : "processId"
    SERVICE ||--o{ APPOINTMENT : "serviceId"
    SERVICE ||--o{ ENCOUNTER_LINE : "serviceId optional"
    APPOINTMENT ||--o| APPOINTMENT_PAYMENT : "embedded payment"
    APPOINTMENT ||--o{ ENCOUNTER : "appointmentId optional"
    APPOINTMENT ||--o{ INVOICE : "appointmentId"
    APPOINTMENT ||--o{ CLAIM : "appointmentId optional"
    ENCOUNTER ||--o{ ENCOUNTER_LINE : "lines"
    ENCOUNTER_LINE }o--o| INVOICE : "invoiceId"
    ENCOUNTER_LINE }o--o| CLAIM : "claimId"
    INVOICE ||--|{ INVOICE_LINE : "lineItems"
    INVOICE }o--o{ CLAIM : "claimIds and invoiceId"
    INVOICE ||--o{ PAYMENT : "invoiceId or allocations"
    CLAIM ||--o{ PAYMENT : "claimId"
    PAYMENT_LINK }o--o| INVOICE : "invoiceId optional"
    PAYMENT_LINK ||--o{ PAYMENT : "paymentEntityId"
    COUPON ||--o{ INVOICE : "couponCode"

    APPOINTMENT {
        number id
        string status
        string currentStageId
        string paymentRequirement
        string invoiceId
    }
    APPOINTMENT_PAYMENT {
        number advanceAmount
        number balanceDue
        string status
        boolean gateJoinLink
    }
    INVOICE {
        string id
        string status
        number total
        number amountPaid
        string currency
    }
    PAYMENT {
        string id
        string invoiceId
        number amount
        string method
    }
    PAYMENT_LINK {
        string id
        number amount
        number amountReceived
        string currentStageId
    }
    ENCOUNTER {
        string id
        string stageId
        string appointmentId
    }
    ENCOUNTER_LINE {
        number units
        number unitPrice
        string billTo
    }
```

### Where each record lives

| Record | Storage key | Type and code |
|---|---|---|
| Appointment | `appointments_v1` (new workspace: `appointments_<orgId>`) | `lib/appointmentService.ts` (`Appointment`) **[C]** |
| Invoice | `mantra_invoices_v1` (`invoices_<orgId>`) | `app/types/invoiceTypes.ts` (`ClientInvoice`) **[C]** |
| Payment, refund, insurer receipt | `mantra_payments_v1` (one list, not split by organization) | `app/types/invoiceTypes.ts` (`Payment`) **[C]** |
| Payment link | `mantra_payment_entities_v1` | `lib/paymentWorkflow.ts` (`PaymentEntity`) **[C]** |
| Client credit | `mantra_client_credits_v1` | `app/context/InvoiceContext.tsx` **[C]** |
| Deposit | `mantra_client_deposits_v1` | `lib/depositsStore.ts` **[C]** |
| Encounter | `mantra_encounters_v1` (`encounters_<orgId>`) | `lib/encountersStore.ts` **[C]** |
| Claim | `mantra_claims_v1` (`claims_<orgId>`) | `lib/claimsStore.ts` (`Claim`) **[C]** |
| Workflows and stages | `process_store_processes`, `process_store_steps` | `lib/useProcessStore.ts` **[C]** |
| Automation rules, stage-move log | `mantra_global_automation_rules_v1`, `mantra_stage_moves_log_v1` (latest 500) | `lib/useAutomationStore.ts` **[C]** |
| Service catalog | `ma_services_store` | `lib/servicesStore.ts` (`Service`) **[C]** |
| Coupon | `mantra_coupons_v1` | `lib/couponsStore.ts` **[C]** |

`plansBillingStore.ts`, `ordersBillingStore.ts` and workspace billing are **the clinic paying for the software**. They are not patient billing and are out of scope. **[C]**

---

## 3. Flow diagrams

### 3.1 Booking

```mermaid
flowchart TD
    A["Staff drawer or patient portal"] --> B["createBookedAppointment"]
    K["Reception kiosk booking"] --> K1["Saved in the kiosk's own store as confirmed"]
    K1 --> C
    R["Rule action, CSV import, web form test, ABDM mock"] --> C
    W["Kiosk walk-in"] --> WS["Writes appointments_v1 directly as arrived"]
    B --> C["appointmentService.createAppointment, or a direct storage write for the web form"]
    C --> D{"Booking rule or service routes to a workflow?"}
    D -->|yes| E["Use that workflow and stage"]
    D -->|no| F["Default appointment workflow, initial stage Booked"]
    E --> G["Save with status scheduled. No conflict check, no lock"]
    F --> G
    G --> H{"Invoice requested, required before join, paid now, or rule?"}
    H -->|yes| I["createInvoiceFromAppointment"]
    I --> J{"markPaidNow?"}
    J -->|yes| J1["recordPayment card_on_file. Nothing is charged"]
    J -->|no| J2["If required before join: mark invoice sent"]
    H -->|no| L["Emit appointment.booked"]
    J1 --> L
    J2 --> L
```

The web form test page writes to storage itself and can set any status (`app/pages/WebFormsTest.tsx`), so it skips steps D to L. **[C]**
Booking is **never refused for non-payment**. **[C]** (`lib/appointmentService.ts`, `createAppointment`)

### 3.2 Stage movement (appointments)

```mermaid
flowchart TD
    A["Detail drawer"] --> V1{"Required fields filled? screen check"}
    B["Table or Kanban"] --> V2{"Required fields filled? screen check"}
    C["Edit drawer, automation rule"] --> M
    U["Timeline undo"] --> U1["Writes storage directly. Old stage restored, status not. No events"]
    V1 -->|yes| M["appointmentService.moveToStage"]
    V2 -->|yes| Q["executeQuickStageChange writes storage itself"]
    D["Client profile quick change"] --> S["Writes sessionStorage only. No events, no log"]
    M --> S1["Set stage; status becomes completed, cancelled or scheduled"]
    Q --> S2["Set stage and mapped status"]
    S1 --> E["logStageMove and stage.entered events"]
    S2 --> E
    E --> F["ruleEngine runs matching rules"]
    F --> G["Rules may move stages again"]
```

**No check anywhere looks at payment.** **[C]** "Required fields" tests only that fields are non-empty (`lib/processFieldValidation.ts`, `getMissingRequiredProcessFields`).

### 3.3 Encounter

```mermaid
flowchart TD
    A["createEncounter. Only callers: ABDM scan and share mock; demo data is written directly"] --> B["Checked In"]
    B -->|"first edit"| C["In Progress"]
    B -->|"signEncounter"| D["Code Review"]
    C -->|"signEncounter, needs a diagnosis"| D
    D -->|"markCodesReviewed"| E["Ready to bill"]
    E -->|"all encounters of the appointment ready"| F["Appointment marked completed"]
    B -->|cancelEncounter| X["Cancelled"]
    C -->|cancelEncounter| X
    D -->|cancelEncounter| X
    E -->|"createBilling, no screen calls it"| I["Patient lines to invoice, insurance lines to claim"]
    D -->|"generateFinalBill, claim drawer, India claims"| I2["Insurance lines added to appointment invoice"]
    E -->|generateFinalBill| I2
```

**UI vs store:** the encounter rules exist and are unit-tested, but **no screen creates, edits, signs, reviews or cancels an encounter**. **[C]** Designs in `docs/rcm-4/design/05` to `10` are not built. **[I]**

### 3.4 Payment

```mermaid
flowchart TD
    S["Staff: record payment, drawers or Payments page"] --> IC["InvoiceContext.recordPayment"]
    K1["Kanban drag to Paid records balance as cash"] --> R
    P["Portal QR confirm button"] --> R
    B["Portal prepaid booking, simulated card or QR"] --> R
    K["Reception kiosk pay button"] --> R
    IC --> R["invoiceService.recordPayment"]
    L["Generate or share a payment link"] --> LE["PaymentEntity in Created, then Sent"]
    LE --> T["recordPaymentReceived. Only caller is a developer test popup"]
    T --> R
    R --> U["Add to amountPaid, write Payment row, set partial or paid"]
    U --> EV["Emit invoice.paid or invoice.partially_paid"]
    ADV["Pay advance on appointment"] --> AP["recordAppointmentPayment updates appointment.payment only"]
    G["Any gateway or webhook"] -.->|"does not exist"| R
```

### 3.5 Invoice

```mermaid
flowchart TD
    A["Booking"] --> C["createInvoiceFromAppointment, one non-void invoice per appointment"]
    B["Automation rule, invoice drawer, portal prepaid"] --> C
    E["Encounter billing"] --> N["New or existing invoice"]
    CL["Claim submit or India final bill"] --> N
    SIM["Chat simulator writes storage"] --> N
    RP["recordPayment for an unknown id"] --> INV["Invents a paid invoice"]
    C --> D["Draft"]
    N --> D
    D -->|send| S["status sent. Nothing is transmitted by the rule action"]
    D -->|payment| P["partial or paid"]
    S -->|payment| P
    S -->|"past due date, when billing screens load"| O["overdue"]
    D -->|"void or appointment cancel"| V["void"]
    P -->|"void or appointment cancel"| V
    D -->|"stage move to Paid"| PX["paid with no money"]
```

### 3.6 Cancel and reschedule

```mermaid
flowchart TD
    R["rescheduleAppointment"] --> R1["Change date and time only"]
    R1 --> R2["No conflict check. Stage, status, invoice, payment, encounters unchanged"]
    R2 --> R3["Emit appointment.rescheduled"]
    C["cancelAppointment"] --> C1["status cancelled, stage unchanged"]
    C1 --> C2["Emit appointment.cancelled"]
    C2 --> C3["Cancel unsent draft claims, non-India only; others flagged"]
    C3 --> C4{"appointment has invoiceId?"}
    C4 -->|yes| C5["Void it, even if paid"]
    C4 -->|no| C6["Find linked invoice; void only if not paid"]
    SM["Stage move into a cancelled stage"] --> SM1["status only. Invoice and claims untouched"]
```

Sources: `lib/appointmentService.ts` (`rescheduleAppointment`, `cancelAppointment`, `moveToStage`), `lib/claimLifecycle.ts` (`handleAppointmentCancelledForClaims`). **[C]**

---

## 4. State tables

"Who" means which screen or process can trigger it. **No role is enforced** (appendix A.6.1).

### 4.1 Appointment

An appointment has **two independent fields**: `status` (a fixed list) and a **stage** (configurable). **"Booked" is a stage name, not a status.** There is no "Confirmed" status. **[C]**

Status values: `scheduled, completed, cancelled, no-show, pending-accept, rescheduled, checked-in`.
Default stages: Booked, Reminder, Session Started, Completed, Reschedule, No-show (`lib/useProcessStore.ts`). **[C]**

| State | Trigger | Next | Who |
|---|---|---|---|
| none | booking | `scheduled`, initial stage | staff, portal patient, kiosk, rule, ABDM mock, CSV import |
| none | web form | `pending-accept` (a mapped field can override) | form submitter |
| none | kiosk walk-in | `arrived` (not in the status list) | walk-in |
| `pending-accept` | no accept action found **[I]** | only generic edits or stage moves | staff |
| any | reschedule | same status, new date and time | staff |
| any | mark completed, or all encounters ready | `completed` | staff, system |
| any except cancelled | mark no-show | `no-show`. Manual only; no job does it | staff |
| any | cancel | `cancelled`, stage unchanged, invoice voided | staff |
| any, **including cancelled and no-show** | `moveToStage` | `completed`, `cancelled` or `scheduled`, by stage category | staff, rule |
| any | undo a stage move | previous stage, status unchanged | staff |
| any | table or Kanban stage move | mapped status, for example `rescheduled` | staff |
| any | check-in | status unchanged, `checkedInAt` set | portal, kiosk |

Any stage can move to any stage. **[C]**

### 4.2 Invoice

Status values: `draft, sent, viewed, partial, paid, overdue, void`. `status`, `currentStageId` and `amountPaid` are **stored separately** and written by different code, so they can disagree. **[C]** The default invoice workflow stages are Draft, Partial payment, Paid. **[C]**

| State | Trigger | Next | Who |
|---|---|---|---|
| none | any creation path (3.5) | `draft` | staff, rule, booking, patient, claim flow |
| `draft` | send, or booking "require before join" | `sent` | staff, rule, system |
| any, **including void** | payment below total | `partial` (stage unchanged) **[C-run]** | staff, patient, kiosk |
| any, **including void** | payment reaching total | `paid`, Paid stage | staff, patient, kiosk |
| `paid` or `partial` | unlink a payment | `partial` or `sent` | staff (`lib/paymentLinking.ts`) |
| unpaid and past due | billing screens load | `overdue` | browser |
| any | move to Paid stage | `paid`, **amount paid unchanged, no payment row** **[C-run]** | staff, rule |
| any | move to "Partial payment" stage | **`draft`** (category mismatch) **[C-run]** | staff, rule, linking |
| any, including paid | void | `void`. No refund | staff, appointment cancel |
| `draft` | delete | hard-deleted (other states are voided) | staff |
| `viewed` | no automatic trigger found **[I]** | | |

The "Partial payment" mismatch: the default stage has category `payment_recorded`, but `invoiceService.moveToStage` only recognises `partially_paid`. **[C]**

### 4.3 Payment

A **Payment row** has **no enforced status**. Rows written by `invoiceService.recordPayment` carry `completed`; other code writes `settled` or `unlinked`. **[C]** What screens show as a payment's stage comes from a workflow.

**Payment link record** (`lib/paymentWorkflow.ts`). Default stages: Created, Sent, Partially Settled, Payment Settled Positively, Payment Settled Negatively, Payment Failed. **[C]**

| State | Trigger | Next | Who |
|---|---|---|---|
| none | generate, copy or send link | Created | staff |
| Created | `markPaymentSent` | Sent | staff share action, test popup |
| Created or Sent | `recordPaymentReceived`, below amount | unchanged | **developer test popup only** |
| Created or Sent | received reaches amount | Settled Positively | **developer test popup only** |
| any | `markPaymentFailed` | Payment Failed | no caller found **[I]** |
| any | manual stage change in the payment drawer | **any stage, no money check** | staff |

**Hand-recorded payments** get a computed stage (`resolveAutoPaymentStage`): balance zero gives Settled Positively (Negatively if refunded); balance left with a deposit allocation gives Partially Settled; otherwise Created. A record with no stage displays as completed. **[C]**

**Appointment advance record** (`appointment.payment`):

| State | Trigger | Next | Who |
|---|---|---|---|
| `advance_due` | pay advance | `advance_paid` (or `paid` if nothing left) | staff, portal |
| any except `paid` | pay balance | `paid` | staff, portal |

Defined values also include `none` and `balance_due`. There are no refund or credit states. **[C]** (`lib/appointmentBooking.ts`, `recordAppointmentPayment`)

---

## 5. APIs, webhooks, events and jobs

### 5.1 Server endpoints

| Endpoint | Purpose | Relevant to payment? |
|---|---|---|
| `api/tts.ts`, `api/simli-token.ts`, `api/appearance.ts` | Reception avatar | No |
| `api/stt/transcribe.ts` | Speech to text | No |
| `api/onboarding/extract.ts` | Onboarding extraction | No |
| `api/process/simulate-reply.ts` | Simulated chat reply for a stage | No |
| `/api/public/pricing` (dev server only, `vite.config.ts`) | Software plan pricing | No |
| `/api/voice/outbound`, `/api/integrations/whatsapp/meta-signup-callback` | **Called by screens, but no handler exists here** | Unknown backend |

**There is no endpoint for appointments, stages, encounters, invoices, payments or claims, and no inbound webhook.** **[C]** `utility/test-whatsapp-webhook.js` is an outbound test script, not a receiver. **[C]**

**Stripe:** no SDK in `package.json`; no Customer, PaymentIntent, Checkout Session, Charge, Refund or webhook object anywhere. Mentions are text (`lib/featureUpgradeCmsStore.ts`), a "connected" flag that adds a payment-mode option (`lib/invoiceWhoPays.ts`) and sample data for software orders. **Retries and duplicate handling: none.** **[C]**

### 5.2 Functions that act as the internal API

| Function | File | Notes |
|---|---|---|
| `createAppointment`, `rescheduleAppointment`, `cancelAppointment`, `moveToStage`, `checkInAppointment`, `completeAppointment`, `markNoShow`, `updateAppointment` | `lib/appointmentService.ts` | `updateAppointment` accepts any field |
| `getAppointmentPaymentLockState` | same | The only existing "is it paid?" gate |
| `createBookedAppointment`, `recordAppointmentPayment` | `lib/appointmentBooking.ts` | |
| `createInvoiceFromAppointment`, `recordPayment`, `moveToStage`, `voidInvoice`, `sendInvoice`, `checkOverdueInvoices` | `lib/invoiceService.ts` | `recordPayment` checks no amount, status or duplicate |
| `createPaymentFromLink`, `recordPaymentReceived`, `setPaymentStage` | `lib/paymentWorkflow.ts` | Only `recordPaymentReceived` rejects over-payment |
| `linkPayment`, `unlinkPayment`, `splitPayment` | `lib/paymentLinking.ts` | |
| `createBilling`, `generateFinalBill`, `postInsurancePayment` | `lib/rcmBillingActions.ts` | Only `generateFinalBill` is wired to a screen |

### 5.3 Events

An **in-memory, same-tab** event bus (`lib/eventBus.ts`). Nothing is stored, queued, retried or sent to other tabs. **[C]**

| Emitted | Not emitted |
|---|---|
| `appointment.booked, rescheduled, cancelled, completed, no_show, checked_in` | `payment.completed`, `payment.failed` are offered as automation triggers but **nothing emits them** |
| `invoice.created, sent, paid, partially_paid, overdue, voided` | any event from payment-link stage changes |
| `client.checked_in, updated, field_updated, product_assigned`; `field.updated` | refunds |
| `task.created, updated` | |
| `stage.entered`, `<type>.entered_stage`, `stage.exited` | |

### 5.4 Automations and jobs

- Live engine: `lib/ruleEngine.ts`. It handles conditions, field update (changes the event data only), stage move, generate invoice, generate document, schedule appointment, and send payment/invoice. **[C]**
- **Send payment** only marks the invoice `sent`. No message and no link is produced, although the screen text promises a secure payment link (`app/components/process/StepParametersFields.tsx`). **[C]**
- Message, call and email steps have **no handler** in the engine, and delays are not applied. **[C]** `lib/automationExecutionEngine.ts` (delays) is used only by tests. **[C]**
- Rules triggered on check-in are **deleted every time rules are read** (`lib/useAutomationStore.ts`, `getStoredRules`). **[C]**
- One appointment move can emit stage events more than once, and each event gets a new ID, so duplicate protection does not catch it. **[C]** A rule that moves stages on "entered any stage" may loop. **[I]**
- **Background jobs: none.** No scheduler, cron or worker. Overdue is checked when billing screens load. **[C]** No reminder scheduler was found. **[I]**

---

## 6. Walkthrough of one visit

Example: staff books an in-person consultation for an existing client. **M** marks a point where money can be collected.

| # | Step | What happens | Money |
|---|---|---|---|
| 1 | Staff opens Book Appointment, picks client, service, staff member, slot | Slots exclude past, closed and overlapping times for that staff member. The check is not repeated on save | |
| 2 | Optional advance is set (percent, "gate join link") | Default from the service, then the organization, then 25% (`lib/appointmentBooking.ts`) | **M1** staff "Pay advance": updates the appointment only, no invoice or Payment row |
| 3 | Save | Appointment `scheduled`, stage Booked, `appointment.booked` emitted | |
| 4 | Invoice, if requested or a rule exists | Draft invoice from the service price plus tax | **M2** "mark paid now": records `card_on_file`, charges nothing |
| 5 | Patient uses portal pay screen (optional) | Shows a QR code; the patient presses confirm | **M3** full balance recorded as paid, unverified |
| 6 | Reception or kiosk check-in | `checkedInAt` set. **No payment check** | **M4** kiosk billing button |
| 7 | Consultation | Stage moved to Session Started by hand. **No payment check.** No encounter is created automatically | |
| 8 | Complete | Status `completed` | |
| 9 | Billing | Staff records payment, or drags the invoice to Paid (records the whole balance as cash) | **M5** |
| 10 | Insurance, if any | Claim raised; insurer money recorded as a Payment with `claimId`; patient share billed | **M6** |

**Patient portal prepaid variant:** the appointment is created **first**, then an invoice, then a simulated payment is recorded (`app/pages/patient/PatientBookingScreen.tsx`). If payment failed, the appointment would still exist. **[C]** The service editor says "booking confirmation is issued only upon successful payment" (`app/components/services/ServiceDrawer.tsx`); nothing enforces that. **[C]**

---

## 7. Gaps and risks for payment gating

### 7.1 Every path that can create a Booked appointment, or set one to Booked/scheduled

| # | Path | Code | Conflict check | Runs through `createAppointment` |
|---|---|---|---|---|
| 1 | Staff booking drawer | `app/components/appointments/AppointmentDrawer.tsx` | screen only | yes |
| 2 | Patient portal booking (`force`) | `app/pages/patient/PatientBookingScreen.tsx` | screen only, weaker: a chosen clinician excludes identical start times only | yes |
| 3 | Client profile schedule drawer | `app/pages/ClientProfile.tsx` | service: none; drawer: **[U]** | yes |
| 4 | Activity tab schedule drawer | `app/components/activity/ActivityTab.tsx` | service: none; drawer: **[U]** | yes |
| 5 | CSV import (first staff and service; times kept as typed) | `app/pages/Appointments.tsx` | none | yes |
| 6 | Reception kiosk booking | `reception/lib/api/mockMaClient.ts` | fixed slot list, text match | yes, but errors are only logged |
| 7 | Kiosk walk-in (`arrived`) | same | none | **no**, direct storage write |
| 8 | Automation rule "schedule appointment" | `lib/ruleEngine.ts` | none | yes |
| 9 | ABDM walk-in share (mock) | `lib/abdm/mockService.ts` | none | yes |
| 10 | Web form test page (`pending-accept`) | `app/pages/WebFormsTest.tsx` | none | **no** |
| 11 | Table or Kanban move to a booked stage | `app/pages/Appointments.tsx` | n/a | **no** |
| 12 | `moveToStage` to any open stage (drawers, rules) | `lib/appointmentService.ts` | n/a | **no** |
| 13 | `updateAppointment` with any status (client profile and others) | `app/pages/ClientProfile.tsx` | n/a | **no** |
| 14 | Demo data seeding | `lib/navodyaDemoSeed.ts` | n/a | **no** |
| 15 | Timeline undo back to Booked (status left as it was) | `lib/useAutomationStore.ts` (`undoStageMove`) | n/a | **no** |

All **[C]**. Kiosk booking passes stage `'Confirmed'`, which is not a default stage, so the initial stage is likely used. **[I]** It also drops AM/PM without converting, so 02:30 PM is stored as 02:30. **[C]**

**Claimed but not real:** WhatsApp, SMS, email, website chat and call agents have only an "allow booking" setting or prompt text; no code there creates an appointment. **[C]** for the code searched; booking by these channels through an external backend is **[U]**. The process chat simulator prints "Appointment booked" and may create an invoice without an appointment. Call logs show sample "Appointment booked" actions. **[C]** The companion app / patient CareBot only links to portal booking. **[C]**

### 7.2 Every path that moves a stage

"Fields" = required-field pop-up. None checks payment.

| # | Record | Path | Fields | Code |
|---|---|---|---|---|
| 1 | Appointment | `moveToStage` (used by several below) | no | `lib/appointmentService.ts` |
| 2 | Appointment | create, complete, no-show | no | same |
| 3 | Appointment | detail drawer | yes | `AppointmentDetailDrawer.tsx` |
| 4 | Appointment | table / Kanban quick change | yes | `app/pages/Appointments.tsx` |
| 5 | Appointment | edit drawer save | no | `AppointmentDrawer.tsx` |
| 6 | Appointment | client profile quick change (session storage only) | no | `app/pages/ClientProfile.tsx` |
| 7 | Appointment | join / "Session Started" | no | `PatientBookingScreen.tsx`, `AppointmentDetailDrawer.tsx` |
| 8 | Invoice | `invoiceService.moveToStage` | no | `lib/invoiceService.ts` |
| 9 | Invoice | list select and Kanban | yes on some branches | `app/pages/Invoices.tsx` |
| 10 | Invoice | detail drawer (and auto-advance on payment) | yes / no | `InvoiceDetailDrawer.tsx` |
| 11 | Invoice | `updateInvoiceStatus`, client profile | no | `app/context/InvoiceContext.tsx`, `ClientProfile.tsx` |
| 12 | Invoice | overdue check, record payment, link / unlink, claim billing | no | `lib/invoiceService.ts`, `lib/paymentLinking.ts`, `lib/rcmBillingActions.ts` |
| 13 | Payment | drawer manual change; link functions | no | `PaymentDetailDrawer.tsx`, `lib/paymentWorkflow.ts` |
| 14 | Claim | list and drawer | yes | `app/pages/Claims.tsx`, `ClaimDetailDrawer.tsx` |
| 15 | Claim | one-click actions, raise, bulk create | no | `lib/claimActions.ts`, `lib/claimRaise.ts` |
| 16 | Encounter | sign, review, cancel, move. **Only rules enforced in the store** | n/a | `lib/encountersStore.ts` |
| 17 | Contact / deal | Kanban, list, drawer | yes on most | `app/pages/Deals.tsx`, `ProcessDetailDrawer.tsx` |
| 18 | Contact | client profile stage changes | some | `app/pages/ClientProfile.tsx` |
| 19 | Contact | `moveClientToStage` (matches stage names, including partial text) | no | `lib/clientsStore.ts` |
| 20 | Contact | **patient portal can set any stage name**; paying or booking sets "Payment Done" | no | `PatientPortalLayout.tsx`, `PatientPaymentScreen.tsx`, `PatientBookingScreen.tsx` |
| 21 | Contact | QR check-in, CareBot check-in | no | `app/pages/patient/` |
| 22 | Contact | chat test tools, ABDM mock | no | `TestProcessChatDrawer.tsx`, `TestWebsiteChatDrawer.tsx`, `lib/abdm/mockService.ts` |
| 23 | Kiosk journey | `completeStage` (separate stage list) | no | `reception/lib/api/mockMaClient.ts` |
| 24 | Task | auto complete / reopen from checklist | no | `lib/tasksStore.ts` |
| 25 | Any | automation rule stage move | no | `lib/ruleEngine.ts` |
| 26 | Any | undo from timeline (direct write; status not restored) | no | `app/components/automation/StageMovementTimelineModal.tsx`, `lib/useAutomationStore.ts` |
| 27 | Any | deleting a workflow stage rewrites records' stage IDs | no | `app/pages/Process.tsx` |

All **[C]** except that the search was by pattern, so the list may not be complete. **[I]** Contact stages are stored as **names** in more than one place (`client.stage`, `processStagesMap`, the process log), so renaming a stage breaks matching. **[C]**

### 7.3 Risks

| # | Risk | Label | Where |
|---|---|---|---|
| R1 | Invoice set to paid by a stage move with no money | C-run | `invoiceService.moveToStage` |
| R2 | Same payment recorded twice; amount paid reached double the total | C-run | `invoiceService.recordPayment` |
| R3 | Over-payment accepted by the service (caps exist only on some screens). The staff path can both credit the excess and leave amount paid above total | C-run (service), I (staff path) | `invoiceService`, `InvoiceContext.recordPayment` |
| R4 | Void invoice can be paid and becomes `partial`/`paid` | C-run | `recordPayment` |
| R5 | Cancel voids a paid invoice; payment rows stay; no refund or credit | C-run | `cancelAppointment` |
| R6 | Advance and invoice ledgers disagree; paid invoice can leave the join link locked | C-run | `getAppointmentPaymentLockState` |
| R7 | Moving to "Partial payment" stage sets status `draft`; existing tests for link/unlink fail with this symptom | C-run | `invoiceService.moveToStage`, `paymentLinking` |
| R8 | One payment split across two invoices is left as a single row pointing at the **second** invoice only | C-run | `InvoiceContext.recordPayment` with `invoiceService.recordPayment` |
| R9 | A staff payment saved as unlinked (several invoices, or a remainder) adds the **full** amount to client credit **and** pays the invoices | C | `InvoiceContext.recordPayment` |
| R10 | Portal shows a fully paid invoice's **total** as still due | C | `PatientPaymentScreen.tsx` (`balanceDue`) |
| R11 | Portal pay screen can fall back to **another client's** invoice, or create a sample one; the kiosk can list others' unpaid invoices | C | `PatientPaymentScreen.tsx`, `mockMaClient.ts` |
| R12 | Recording against an unknown invoice ID creates a paid invoice for a hard-coded client | C | `recordPayment` |
| R13 | Portal prepaid invoice applies a default 8% tax while the amount collected uses the service tax | C | `PatientBookingScreen.tsx`, `createInvoiceFromAppointment` |
| R14 | Refunds are negative rows; the original invoice stays paid; no money moves | C | `PaymentDetailDrawer.tsx` |
| R15 | Two tabs can overwrite each other (read, change, write with no locking) | I | all stores |
| R16 | Invoice numbering uses two schemes (`1050 + count` and max + 1), so IDs can collide | I | `invoiceService`, `lib/rcmBilling.ts` |
| R17 | Insurance lines added to the appointment invoice raise its total, which would change any "balance due" gate | C | `generateFinalBill` |
| R18 | Appointment invoice's booking line can be billed again from an encounter line | I | `createBilling` |

### 7.4 What would a gate check? (unsettled today)

"Paid" currently has at least six meanings: invoice `status`, invoice stage, invoice `amountPaid >= total`, `appointment.payment.status`, `appointment.paymentRequirement = "paid"`, and a contact stage named "Payment Done". **[C]** The design must pick one.

The existing gate (`getAppointmentPaymentLockState`) decides in this order: **[C]**
1. If the appointment has an advance record, only that record counts. Locked when the advance is unpaid and "gate join link" is on.
2. Else `waived` or `bill_after_visit`: never locked.
3. Else `paid`, or invoice settled: unlocked.
4. Else locked if `require_before_join`, or if online with an unpaid invoice.

---

## 8. Reuse, change, missing

### Reuse

| Item | Why |
|---|---|
| Process and stage model with `systemCategory` | A `payment` category or stage type fits, and lookup by category survives renames |
| `paymentRequirement` values and service prepaid / deposit fields | Already express "must pay before", "bill later", "waived" |
| `buildInstallmentStages`, `resolveInstallmentStage` | Threshold logic for partial and installment gates |
| Payment link record (`PaymentEntity`) | Has amount, amount received, history; could hold a gateway session ID |
| `invoiceBalance.ts`, invoice line model, coupon rules | Starting point for a server-side balance |
| Encounter store's guarded transitions | Good pattern: rules enforced where data is written |
| Required-field pop-up | A place to show "payment needed" (display only, not enforcement) |
| Event names (`invoice.paid`, `stage.entered`) | Usable as the contract for a real event system |

### Must change

| Item | Change |
|---|---|
| Stage moves | Route **every** path in 7.2 through one server-side transition function that checks the gate |
| "Paid" | Derive status from verified payments; stop writing `status`, stage and `amountPaid` independently |
| Invoice Paid stage | Must not be reachable by drag, select or rule without money |
| Two money ledgers | Make the appointment advance a payment against an invoice |
| Cancel | Never void a paid invoice; define refund or credit |
| `recordPayment` | Reject duplicates, void invoices, unknown invoices and over-payment |
| Portal and kiosk payment screens | Use real verification; never fall back to another client's invoice |
| Automations | Payment events must fire; "send payment" must really send; control re-firing |
| Wording that promises enforcement | ServiceDrawer and automation step text |

### Missing

1. Backend, database, authentication and enforced permissions.
2. Payment gateway: checkout or payment intents, **signed webhooks**, idempotency keys, retries, reconciliation, real refunds.
3. A Payment **stage type** with configuration: amount basis (full, deposit, percent), which record it applies to, what it blocks, who may override, what happens on failure or expiry.
4. Slot holding while payment is pending, with timed release (needs jobs).
5. Audit trail for money, stage moves and overrides.
6. Delivery of payment links by WhatsApp, SMS and email.
7. Organization ID, currency and time zone on every money record.

### Suggested design direction (a recommendation, not a finding)

Treat the Payment stage as a **condition on leaving the stage**: the transition function allows the move only if verified payments cover the required amount for the linked invoice, or a permitted user records an override with a reason. Only the gateway webhook or an authorised manual receipt creates a verified payment.

---

## 9. Open questions for the product manager

1. Is there a production MantraAssist backend outside this repository? If so, its payment, invoice and stage code needs the same review.
2. Which gateway(s)? Stripe only, or also an Indian provider (UPI appears in the portal screen)? One merchant account per clinic?
3. Which workflows get the Payment stage: appointment, contact/process, encounter, invoice, or all?
4. What does it block: entering the stage, leaving it, check-in, session start, join link, completion, or booking itself?
5. Amount required: full total, deposit, percent, fixed, or installment threshold? What about tax and coupons?
6. Is a slot reserved while unpaid? For how long, and what happens on expiry?
7. Which counts as paid: cash at desk, staff-marked bank transfer, client credit, deposits, insurance approval or pre-authorisation?
8. Who can override or waive, and must they give a reason?
9. Insurance patients: is the gate on the patient share only? What if the share is unknown at booking?
10. Cancel, reschedule, no-show: refund, credit, forfeit or fee? Does a deposit move with a reschedule?
11. If a refund or chargeback happens after the gate was passed, does the record move back or only raise a flag?
12. Should automations and imports be held at the gate, or allowed through with a flag?
13. Do walk-ins and kiosk visitors have to pay before check-in?
14. One currency per organization, or per location or service?

---

## Appendix A. Current behaviour by area

### A.1 Workflows

- **Kinds of record with workflows:** contact (`client`), `appointment`, `invoice`, `insurance`, `claim`, `task`, `payment`, `encounter` (`lib/useProcessStore.ts`, `EntityType`). **[C]**
- **A workflow (`Process`) holds:** stages, record kind, scoping, permissions, mode (`self` or `mantra`), "allow appointment booking", installment settings for invoices. Claim workflows are kept separately in `lib/claimWorkflows.ts`. **[C]**
- **A stage holds:** name, `systemCategory` (its fixed role), outcome group (`in_progress`, `success`, `lost`), initial/final flags, `stageType`, automation steps, calling and chatbot settings, transitions to other workflows. **[C]**
- **Stage types** are free text about communication only: "AI Receives Calls", "AI Makes Calls", "No Call Activity", "Transfer to Human" (`app/pages/Process.tsx`). **There is no payment type.** **[C]**
- **Roles a workflow must contain** (`REQUIRED_SYSTEM_CATEGORIES`): **[C]**

| Record | Required |
|---|---|
| appointment | booked, rescheduled, completed, cancelled |
| invoice | draft, paid, void |
| insurance | draft, submitted, paid, failed |
| claim | draft, submitted, paid, denied |
| task | created, completed, overdue |
| payment | created, sent, completed, failed |
| encounter | checked_in, signed, ready_to_bill, cancelled |
| contact | none |

- **Configuration:** admins edit templates (`app/pages/admin/AdminProcessTemplates.tsx`); organizations edit workflows on the Process screen. One list per browser (see A.6). **[C]**
- **Validations on a move:** required fields, on some screens only. Claim workflows run by Mantra refuse manual moves. Encounter rules are enforced in the store. No transition graph. **[C]**
- **Automations on a move:** section 5.4. **Notifications on a move:** none found in the move functions. Some features create in-app notifications (for example task completion). **[I]**

### A.2 Appointments

- **Main fields:** ID (highest + 1), client ID (optional) and copied name, email, phone; staff ID; service ID (defaults to 1); date, time, duration, time zone; status; workflow and stage; invoice ID; payment requirement (`paid`, `require_before_join`, `bill_after_visit`, `waived`); advance record; insurance and prior-authorisation fields; location, room, meeting link; source. No organization ID. **[C]**
- **Booking channels:**

| Channel | Creates a record today? |
|---|---|
| Staff | Yes |
| Web: patient portal | Yes |
| Web form | Only the test page was found to create one |
| Companion app / CareBot | No, links to portal booking |
| Call (AI agent), WhatsApp, SMS, email, website chat | No code found that creates one (**[U]** for any external backend) |
| Reception kiosk | Yes |
| Automation rule, CSV import | Yes |

- **Slot locking and holds:** none. **Double booking:** prevented only by which slots a screen offers; the service accepts any time. **[C-run]** With "any staff", no staff ID is saved, so the booking may not block a particular person. **[I]**
- **Reschedule:** section 3.6. The portal has no reschedule or cancel. **[C]** for the portal screens searched.
- **No-show:** manual only, no financial effect. **[C]**

### A.3 Encounters, products and prices

- An encounter links to one appointment (optional) and several can share it. Its stages belong to a separate "Encounter Flow". The "Patient Encounter" contact workflow is a **different thing**. **[C]**
- Booking does not create an encounter. Reschedule and cancel never touch encounters. **[C]**
- A service holds `price`, `currency`, `tax` %, prepaid flag, deposit type and amount, "require payment for online join", billing codes. **[C]** No per-organization, location, staff or client price override was found. **[C]** Payer rates are used only on claim screens. **[C]**
- Prices are **copied** into encounter lines and invoice lines. An appointment stores no price unless it has an advance record. Services attached to a contact or process store IDs only, so later billing uses the current price. **[C]**
- Coupons apply at invoice level, only in the invoice drawer; not at booking or in the portal. **[C]**
- Fallbacks differ by path. **[C]**

| Path | Price if missing | Tax if missing |
|---|---|---|
| Booking | 150 (0 stays 0) | 0% |
| `createInvoiceFromAppointment` | 150 | 8% |
| Rule engine, invoice drawer cards | 150 (also replaces 0) | 5% |
| Encounter and claim billing | line price | 0% (service tax ignored) |

### A.4 Payments

- **Fields:** invoice ID (or `UNLINKED`), allocations, claim ID, client ID, amount (negative means refund), method, type (`self_pay`, `insurance`, `write_off`), payment link ID, date, receipt details, insurer details. **[C]**
- **Methods:** `card_on_file`, `cash`, `check`, `external_terminal`, `payment_link`, `bank_transfer`, `credit_balance`. The portal also writes `qr_code` and `credit_card`, which are outside the declared list. Clinics can configure method labels (`lib/paymentSettingsStore.ts`). All are labels only. **[C]**
- **Partial payments:** supported; the invoice becomes `partial`. **[C]**
- **Deposits:** a separate deposit list exists, but nothing calls `addDeposit` or `refundDeposit`, so it holds sample rows, which can be consumed from the invoice drawer. **[C]** Client credit is a second, separate balance. **[C]**
- **Refunds:** a negative payment linked to a refund invoice or an earlier payment. No money moves. **[C]**
- **Retries, duplicates:** no retry logic and no idempotency key. **[C]**

### A.5 Invoices and claims

- **Created:** section 3.5. **Line items:** description, quantity, unit price, discount, tax %, and optional service, encounter and claim links. **[C]**
- **Discounts and coupons:** invoice-level amount or percent, plus coupon code. Invoice service reduces tax in proportion to discount; encounter billing totals do not. **[C]**
- **Applying money:** payments add to `amountPaid`; client credit and deposits are applied from staff screens; insurer money is a payment carrying a claim ID, and the patient share is billed on the invoice. **[C]**
- **Claim statuses:** Draft, Ready to Submit, Submitted, Accepted, Under Review, Paid, Denied, Rejected, Cancelled (`lib/claimStatus.ts`), derived from the stage and also stored. Default US stages run Draft, pre-authorisation, submitted, partially settled, settled or rejected, cancelled. Payer responses are simulated. **[C]**

### A.6 Cross-cutting

#### A.6.1 Permissions
- The app treats the visitor as signed in by default, with role `SystemAdmin`; login stores a dummy token (`app/context/AuthContext.tsx`). **[C]**
- A permission model exists (`types/permissions.ts`, `lib/permissions.ts` `canDoAction`, including per-process and per-stage overrides) but **nothing calls it**. **[C]**
- Only Settings routes are role-guarded (`app/components/auth/SettingsGuard.tsx`). Claims have a screen-only role rule (`lib/claimAccess.ts`). Recording, refunding, voiding and stage moves are unrestricted. **[C]**

#### A.6.2 Audit log
- `lib/auditLogsStore.ts` records **admin** actions (users, roles, plans, software orders and similar). It is browser storage, editable by the user, with a placeholder IP address. **[C]**
- **No audit entries for appointment, invoice or patient payment changes.** There are activity-timeline entries and a stage-move log (500 newest), but void and payment link/unlink write no activity entry and invoice delete is permanent. **[C]**

#### A.6.3 Multiple organizations
- One browser holds all data. Appointment, invoice, claim and encounter keys are split by organization **only for a newly signed-up workspace**. Payments, credits, deposits, payment links and workflows are global. **[C]**
- Records carry no organization ID; stage logs and events use `"default"`. **[C]**
- Workflows are "per organization" only by filtering on industry category, industry and location (`lib/useProcessStore.ts`, `isProcessMatchingScope`). **[C]** How admin template changes reach existing workflows is **[U]**.
- Coupons are organization-scoped. **[C]**

#### A.6.4 Currency
- Screen money format comes from a browser value `mantra_claim_region` (`lib/regionMoney.ts`). No code in `src/` writes it, so it shows US dollars unless set by hand. **[C]**
- Invoices store `"$"` (India final bill `"₹"`), appointment advances and services store `"USD"`, the portal QR code is fixed to USD. The organization's `currency` field is not used when invoices are created. **[C]**
- There is no minor-unit (cents) handling; amounts are decimal numbers. **[C]**

#### A.6.5 Time zones
- Appointment `date` and `time` are plain text with no offset; `timezone` is stored as a label. Slot and "past time" calculations use the **browser's** local time. **[C]**
- Invoice due dates and payment dates are UTC calendar days, so they can be a day off locally. **[C]**

#### A.6.6 Background jobs
None (section 5.4). A gate that needs expiry ("release the slot if unpaid in 15 minutes") has nothing to run on. **[C]**

## Appendix B. Where screens and the service layer behave differently

There is no server API or database to compare against.

| Topic | Screen says or does | Service or store does |
|---|---|---|
| Required fields | Blocks some moves | No check |
| Slot availability | Offers only free slots | Accepts any slot |
| Prepaid service | "Confirmed only upon successful payment" | Books first, never refuses |
| Send payment automation | Promises a secure payment link | Marks invoice sent |
| Payment link | Presented as a way to collect | Only a developer popup records money against it |
| QR / card payment | Looks like a gateway step | A button writes "paid" |
| Over-payment | Some screens cap it | `recordPayment` accepts it |
| Encounters | No screens | Rules exist |
| `payment.completed` / `failed` triggers | Selectable | Never emitted |
| Roles | Role model and settings screens | Not checked |

All **[C]**.

---

## Verification

**Diagrams and tables** were checked against the cited functions. The main behaviours behind 3.1, 3.4, 3.5, 3.6 and 4.2 were reproduced by running the services (R1 to R8 and the double booking). Diagrams in 3.2 and 3.3 rest on reading only.

**Existing tests:** seven relevant test files were run: 65 tests passed, **10 failed** on this commit.
- 4 in `paymentWorkflowAndOptionScope.test.ts`: they expect older stage names such as "Completed"; the code now has "Payment Settled Positively".
- 6 in `claimsPhase5Payments.test.ts`: they include the `partial` versus `draft` mismatch (R7) and expectations that appear to predate the current allocation design and sample data. **[I]**; not all six were diagnosed.

**Not verified**
- No screen was clicked through. UI behaviour, including which screen copy of invoices wins after a staff payment, comes from reading code.
- Whether any backend exists outside this repository.
- Large screens (`InvoiceDetailDrawer`, `ClaimDetailDrawer`, `Payments.tsx`, `Process.tsx`) were searched and read in parts, not in full.
- "No caller found" and "no such code" statements come from text searches.
- Slot filtering inside the client profile and activity-tab schedule drawers.
- Which portal buttons call the "set any stage" function beyond CareBot and the pay screen.
- How admin template changes propagate to organization workflows.
- Whether the patient-facing URL of a payment link has any handler. None was found.
- R18, R15 and R16 are inferred and were not reproduced.
