# ABDM Milestone 1 plan for MantraAssist

Status: draft for review. Documentation only, no application code was changed.

## How to read this document

- **[Code]** is a fact about this repository.
- **[ABDM]** is a requirement taken from the official sources below.
- **[Suggestion]** is a proposal, open to change.
- **EXISTS** is used as it is today, **CHANGE** is existing code to modify, **NEW** does not exist yet.
- **UNVERIFIED** means the sources do not settle the point.

### Sources

Repository `github.com/nha-in/docs`, commit `a421dbdf` (14 December 2026):

- API specs in `catalogue/hiecm/openapi/v3/`: `hiecm-m1.yaml`, `hiecm-gateway.yaml`, `hiecm-scan-and-register.yaml`.
- M1 test sheet: `plugins/abdm-integrators-assistant/skills/abdm-m1/workbook/M1_ABHA_CREATION_VERIFICATION_SCAN_AND_SHARE.xlsx`. The repository labels its source as NHA, 22 October 2026. Confirm with NHA that this is still the current sheet.
- Guidance pages in `catalogue/hiecm/concepts/` and `flows/`. These are the repository's explanation of the spec and sheet, not the spec itself.

Linked pages on `sandbox.abdm.gov.in` (consent language, new vs returning patient) were not read.

### Assumptions in use

The step 1 questions are not answered yet, so this plan assumes:

1. There is no backend or database outside this repository.
2. ABDM facility registration is per location.
3. A platform admin allows ABDM for an Indian organization, then its admin switches it on.
4. The staff app comes first and the kiosk later.
5. Tokens reset daily per location and counter.
6. New documents are hidden from patients by default.
7. MantraAssist is a private entity, not a government one.

---

## 1. Summary

ABHA is India's health account number for a person. Milestone 1 lets a clinic create one, check one a patient already has, show its card, and register a patient who scans the clinic's QR code.

ABDM will be an integration that each organization switches on. It is off by default, and with it off nothing changes. ABHA stays optional for every patient.

**The largest part of the work is not ABDM.** MantraAssist, as found in this repository, keeps data in the browser and simulates login. ABDM needs a server, a database, real sign-in and a public address that ABDM can call. Those are phase 0.

M1 has four parts to build:

1. A foundation: backend, database, sign-in, permissions, audit.
2. An ABDM module: session token, encryption, API calls, callbacks.
3. Desk screens: create, verify, card, Scan and Share queue.
4. Portal: view-only ABHA details.

---

## 2. Current architecture as it affects ABDM

All items are **[Code]**.

| Area | What exists | Effect on ABDM |
| --- | --- | --- |
| Stack | React 18, Vite, React Router, Tailwind, TypeScript (`package.json`) | Frontend can be kept |
| Server | Functions for avatar, speech and AI replies only (`api/`, `server/avatarApi.ts`) | No place for secrets-based patient APIs or callbacks yet |
| Database | None. Browser storage (`src/lib/clientsStore.ts:96`) | ABDM cannot reach a patient record |
| Patient model | `Client`, open-ended type (`src/data/canonicalClients.ts:23`) | No date of birth, address, ABHA or consent fields |
| Patient copies | Per-organization and global lists (`src/lib/clientsStore.ts:103-111`) | Copies diverge; some screens write only the global one (`src/app/pages/ClientProfile.tsx:1091`) |
| Patient IDs | Several generators (`src/lib/clientsStore.ts:170`, `src/app/pages/Clients.tsx:942`) | IDs can collide |
| Registration | Staff (`src/app/pages/Clients.tsx:911`), kiosk (`src/reception/avatar/AvatarReceptionView.tsx:2783`), portal (`src/app/pages/patient/PatientRegisterScreen.tsx`) | Three entry points to keep consistent |
| Duplicates | Phone, name or ID matching (`src/lib/clientsStore.ts:126`, `:298`); no merge | Cannot meet the ABHA uniqueness test as is |
| Appointments | `src/lib/appointmentService.ts:126`, plus a kiosk store (`src/reception/lib/api/mockMaClient.ts:50`) | Two sources of visits |
| Encounters | Store exists (`src/lib/encountersStore.ts:46`); no screen creates one | M2 will need a visit record |
| Queue | Kiosk tickets, numbered from list length (`src/reception/lib/api/mockMaClient.ts:1138`) | No daily reset, no desk queue screen |
| Portal | Reads the same browser records (`src/app/pages/patient/PatientProfileScreen.tsx:137`) | "One record" holds only within one browser |
| Documents | `showToPatient` flag (`src/lib/clientDocumentsStore.ts:23`) | Unflagged documents are visible (`src/app/pages/patient/PatientDocumentsScreen.tsx:129`) |
| Organizations | Three lists (`src/app/context/OrganizationContext.tsx:3`, `src/data/tenantOrganizations.ts`, `src/lib/platform/organizations.ts:18`) | No single source for country or for the switch |
| Settings and integrations | Global config, plain-text credentials (`src/lib/integrationsRegistry.ts:741-784`) | Must not hold ABDM secrets |
| Feature flags | None; plan gating hides sidebar items only (`src/lib/featureGating.ts`) | Need a real server-side switch |
| Roles | Types (`src/types/permissions.ts`); no enforcement found (`src/lib/permissions.ts:3`) | ABHA actions need enforced permissions |
| Webhooks | No inbound handler | Callbacks are NEW |
| Audit | Editable browser storage (`src/lib/auditLogsStore.ts:301`) | Not usable for consent evidence |
| Tests | Vitest (`src/lib/__tests__/`, `src/reception/__tests__/`), one Playwright spec (`e2e/kiosk-layout.e2e.ts`) | Framework EXISTS |

---

## 3. Where each ABDM piece will live

All **[Suggestion]**. The server stack and database are not chosen yet (open question 1).

```mermaid
flowchart LR
  Staff["Staff app"] --> API["MantraAssist backend"]
  Portal["Patient portal"] --> API
  API --> DB[("Database")]
  API --> Mod["ABDM module"]
  Mod --> GW["ABDM gateway"]
  Mod --> ABHA["ABHA service"]
  GW -->|"callbacks"| CB["Public callback endpoint"]
  CB --> Mod
```

| Piece | Location | Label |
| --- | --- | --- |
| Gateway session token, cached and renewed | Backend, `server/abdm/session` | NEW |
| Public certificate fetch and encryption | Backend, `server/abdm/crypto` | NEW |
| ABHA service client | Backend, `server/abdm/abha` | NEW |
| Callback receiver and worker | Backend, `server/abdm/callbacks` | NEW |
| Matching and queue tokens | Backend, `server/abdm/scanShare` | NEW |
| Per-organization switch, checked on every request | Backend | NEW |
| Patients, ABHA link, consent, audit, tokens | Database | NEW |
| Desk screens | `src/app/pages`, `src/app/components/abdm/` | NEW and CHANGE |
| Portal ABHA view | `src/app/pages/patient/PatientProfileScreen.tsx` | CHANGE |
| Kiosk | `src/reception/` | Later, not in the first release |

The current `api/` functions run per request (`vercel.json`). Token caching and fast callback replies need shared storage or an always-on service. Decide hosting with that in mind. Where ABDM requires data to stay in India, host in India (UNVERIFIED, check with legal).

---

## 4. Screens

### 4.1 Screen table

| Screen | Label | Route | Component file | What changes | Who sees it |
| --- | --- | --- | --- | --- | --- |
| ABDM settings | NEW tab in existing Settings | `/settings/abdm` | `src/app/pages/Settings.tsx`, `src/app/components/abdm/AbdmSettings.tsx` | Switch, facilities, counters, QR, connection check | Org admin, only if platform allows |
| Platform org drawer | CHANGE | `/admin` | `src/app/components/admin/AdminOrgDetailDrawer.tsx` | "Allow ABDM" for Indian organizations | Platform admin |
| Add patient | CHANGE | `/clients` | `src/app/pages/Clients.tsx` | ABHA step before the form; "Not now" exit | Front desk with permission |
| Create ABHA | NEW | drawer on `/clients` | `src/app/components/abdm/CreateAbhaDrawer.tsx` | Consent, Aadhaar, OTP, mobile, address, card | Front desk |
| Verify ABHA | NEW | drawer on `/clients` | `src/app/components/abdm/VerifyAbhaDrawer.tsx` | Number, address, mobile, Aadhaar, QR read | Front desk |
| Patient record | CHANGE | `/clients/:id` | `src/app/pages/ClientProfile.tsx` | ABHA card section and actions | Staff with permission |
| Scan and Share queue | NEW | `/queue` | `src/app/pages/AbdmQueue.tsx` | Tokens by counter, confirm uncertain matches | Front desk |
| Sidebar | CHANGE | all | `src/app/context/SidebarMenuContext.tsx` | "Queue" item when ABDM is on | Permitted staff |
| Error states | NEW | inside the drawers | `src/app/components/abdm/AbdmNotice.tsx` | One component for all ABDM messages | Same as parent |
| Portal profile | CHANGE | `/patient/profile` | `src/app/pages/patient/PatientProfileScreen.tsx` | View-only ABHA section | The patient |

With ABDM off, none of the new items render, and `/settings/abdm` and `/queue` redirect away.

### 4.2 Text wireframes

**ABDM settings**

```text
ABDM (India)                                   [Off | On]
Status: Not connected
Environment: Sandbox
Facilities
  Location        HFR facility ID    Status        Action
  Main clinic     [__________]       Registered    [Edit]
Counters
  OPD1  Front desk    [Show QR] [Print]
  [+ Add counter]
[Check connection]
```

**Add patient**

```text
New patient
ABHA (optional)
  [Create ABHA]  [Verify existing ABHA]  [Read ABHA QR]  [Not now]
----------------------------------------------------------------
Name*        [filled from ABHA, locked]
Gender       [locked]        Date of birth [locked]
Mobile*      [editable]      Email  [editable]
Address, district, state, PIN code   [editable]
Stage*  Responsible*                 [existing fields]
                                        [Cancel] [Save patient]
```

**Create ABHA** (right drawer, five steps)

```text
Create ABHA    1 Consent  2 Aadhaar  3 OTP  4 Mobile  5 Address
1: full consent text, declarations, staff and patient confirmation  [I agree]
2: Aadhaar number [XXXX XXXX 1234]                                 [Send OTP]
3: OTP sent to *******1234   [_ _ _ _ _ _]
   Resend in 00:60   Resends used 0 of 2                           [Verify]
4: Mobile for ABHA messages [__________]        [Send OTP if different]
5: Suggestions (o) name1@abdm ( ) name2 ( ) name3   or  [own address]
Done: ABHA number, address, card   [Download card] [Use in registration]
```

**Verify ABHA**

```text
Verify ABHA
Find by:  (ABHA number) (ABHA address) (Mobile) (Aadhaar)
[input]
OTP by:  ( ) Aadhaar-linked mobile  ( ) ABHA-linked mobile    [Send OTP]
(mobile search) choose one profile:  name | masked number | address
[_ _ _ _ _ _]   Resend in 00:60                                [Verify]
Result: photo, name, gender, DOB, address   [Use in registration]
```

**Patient record**

```text
ABHA                                        Verified 12 Jan
Number   XX-XXXX-XXXX-1234
Address  name@abdm
[View card] [Show QR] [Verify again] [Update mobile]
(no ABHA)   Not linked   [Create ABHA] [Verify ABHA]
```

**Scan and Share queue**

```text
Queue        Location [Main v]  Counter [All v]  Today
Token  Name        ABHA address   Match              Status    Action
12     A. Patient  a@abdm         Existing CL-014    Waiting   [Call] [Done]
13     B. Patient  b@abdm         New                Waiting   [Call] [Done]
14     C. Patient  c@abdm         Check: 1 possible  Waiting   [Review]
Review:  from ABHA  |  in our record     [Same person] [New patient]
```

**Error states**

```text
(!) <message exactly as ABDM sent it>
    Reference: <request id>
    [Try again]  [Continue without ABHA]
ABDM unavailable: "ABHA cannot be checked right now. Register without ABHA
and verify later."                          [Continue without ABHA]
```

**Portal view**

```text
My profile
ABHA (view only)
  Number   XX-XXXX-XXXX-1234
  Address  name@abdm
  [View card]
To correct these details, ask the clinic.
```

---

## 5. Flows

### 5.1 Main desk journey

```mermaid
flowchart TD
  A["Start new patient"] --> B{"ABDM on for this organization?"}
  B -->|"No"| F["Existing registration form"]
  B -->|"Yes"| C{"ABHA step"}
  C -->|"Verify"| V["Verify existing ABHA"]
  C -->|"Create"| N["Create ABHA"]
  C -->|"Not now"| F
  V --> L{"ABHA number already on a record?"}
  N --> L
  L -->|"Yes"| O["Open that record, compare details"]
  L -->|"No"| M["Search by mobile, name, gender, age"]
  M --> F2["Filled form for staff to confirm"]
  F2 --> S["Save one patient record"]
  F --> S
```

### 5.2 New patient scans

```mermaid
sequenceDiagram
  actor P as Patient
  participant G as ABDM
  participant M as MantraAssist
  participant D as Desk queue
  P->>G: Scans counter QR and agrees to share
  G->>M: POST /api/v3/hip/patient/share
  M-->>G: 200 at once
  M->>M: Check organization, facility, request id
  M->>M: No match, create patient with no typing
  M->>M: Issue token for this counter
  M->>G: POST on-share with token
  M->>D: Show token
```

### 5.3 Existing patient scans

```mermaid
flowchart TD
  A["Profile received"] --> B{"ABHA number or address on a record?"}
  B -->|"Yes"| C["Use that patient"]
  B -->|"No"| D{"Name, mobile and gender match?"}
  D -->|"One full match"| E["Queue row asks staff: same person?"]
  D -->|"No match"| F["Create new patient"]
  E -->|"Same"| C
  E -->|"Different"| F
  C --> G["Add new ABHA address if different, issue token"]
  F --> G
```

**[ABDM]** Case 702 matches on name, mobile, gender, ABHA number and ABHA address. **[Suggestion]** An exact ABHA number or address is certain. Anything else gets one confirmation click. The token is issued without waiting for the click.

### 5.4 Walk-in with ABHA

```mermaid
flowchart TD
  A["Patient gives ABHA number, address or mobile"] --> B["Send OTP"]
  B --> C["Patient reads OTP to staff"]
  C --> D["Fetch profile"]
  D --> E["Confirm filled form"]
  E --> F["Save and link ABHA"]
```

### 5.5 Walk-in without ABHA

```mermaid
flowchart TD
  A["Staff offers ABHA"] --> B{"Patient wants one?"}
  B -->|"Yes, has Aadhaar"| C["Create ABHA"]
  B -->|"Not now"| D["Normal form"]
  C --> E["Save and link ABHA"]
  D --> F["Save with ABHA empty"]
```

### 5.6 Returning patient

```mermaid
flowchart TD
  A["Search by phone, name or ID"] --> B["Open record"]
  B --> C{"ABHA linked?"}
  C -->|"Yes"| D["Continue the visit, ask nothing"]
  C -->|"No"| E{"Add ABHA now?"}
  E -->|"Yes"| F["Verify or create, then link to this record"]
  E -->|"Not now"| D
```

### 5.7 Patient declines

```mermaid
flowchart TD
  A["Consent screen"] --> B{"Agrees?"}
  B -->|"No"| C["Send nothing to ABDM"]
  C --> D["Record a decline in audit"]
  D --> E["Continue registration without ABHA"]
  B -->|"Yes"| F["Continue ABHA creation"]
```

A patient who taps Cancel in their PHR app shares nothing, and MantraAssist receives nothing.

### 5.8 Wrong OTP

```mermaid
flowchart TD
  A["Submit OTP"] --> B{"Accepted?"}
  B -->|"Yes"| C["Next step"]
  B -->|"No"| D["Show ABDM message unchanged"]
  D --> E["Stay on the screen, same txnId"]
  E --> A
```

**[ABDM]** The OTP has six digits. A retry keeps the same `txnId` and does not ask for Aadhaar again.

### 5.9 OTP expired or not received

```mermaid
flowchart TD
  A["Waiting for OTP"] --> B{"60 seconds passed?"}
  B -->|"No"| A
  B -->|"Yes"| C{"Resends used below 2?"}
  C -->|"Yes"| D["Resend with same txnId, show counter"]
  D --> A
  C -->|"No"| E["Show the maximum resend message, no call"]
  E --> F["Continue without ABHA or try after 30 minutes"]
```

**[ABDM]** Case CRT_ABHA_106 fixes the message: "Maximum OTP resend attempts reached. Please try again after 30 mins". **[Suggestion]** Enforce the count on the server too.

### 5.10 Mobile differs from the Aadhaar mobile

```mermaid
flowchart TD
  A["Aadhaar OTP accepted"] --> B{"Communication mobile equals Aadhaar mobile?"}
  B -->|"Yes"| C["No second OTP"]
  B -->|"No"| D["Send OTP to the new mobile"]
  D --> E{"Verified?"}
  E -->|"Yes"| C
  E -->|"No"| F["Show message, retry or use the Aadhaar mobile"]
```

For an existing ABHA whose mobile differs from our record, ask Yes or No before updating ABHA. This update is available after an ABHA number login, not an ABHA address login.

### 5.11 No mobile linked to Aadhaar

```mermaid
flowchart TD
  A["Request Aadhaar OTP"] --> B["ABDM reports it cannot send"]
  B --> C["Show ABDM message"]
  C --> D["Advise updating the mobile at an Aadhaar centre"]
  D --> E["Continue without ABHA"]
```

**UNVERIFIED:** the exact error returned in this situation. Biometric and face methods are optional in the test sheet and are left out of the first release.

### 5.12 ABHA already exists

```mermaid
flowchart TD
  A["Create with Aadhaar OTP"] --> B{"isNew in the response"}
  B -->|"true"| C["New account"]
  B -->|"false"| D["Existing account, not an error"]
  C --> E["Profile, card, ABHA address step"]
  D --> E
```

**[ABDM]** An existing person may add another ABHA address. If a chosen address is taken, show "ABHA address already exists." with the two choices.

### 5.13 Details do not match

```mermaid
flowchart TD
  A["ABHA profile received"] --> B{"Differs from our record?"}
  B -->|"No"| C["Link"]
  B -->|"Yes"| D["Side by side comparison"]
  D --> E{"Same person?"}
  E -->|"Yes"| F["Link, staff chooses which editable fields to update"]
  E -->|"No"| G["Do not link, search again or create new"]
```

Name, date of birth and gender from ABHA are read-only on a form filled from ABHA **[ABDM]**. Keep the old values in the audit record **[Suggestion]**.

### 5.14 ABHA linked to another record

```mermaid
flowchart TD
  A["ABHA verified"] --> B{"Number already on another patient?"}
  B -->|"No"| C["Link"]
  B -->|"Yes"| D["Show: This ABHA profile is already linked to HMIS Beneficiary ID"]
  D --> E["Compare details"]
  E --> F["Open the linked record"]
  E --> G["Raise for admin to unlink, with a reason"]
```

The database must refuse a second link even if a screen allows it **[Suggestion]**.

### 5.15 Network or ABDM down

```mermaid
flowchart TD
  A["Call ABDM"] --> B{"Reply in time?"}
  B -->|"Yes"| C["Continue"]
  B -->|"No or 5xx"| D["Show unavailable state"]
  D --> E["Continue without ABHA"]
  D --> F["Try again"]
  F --> A
```

Back off after repeated timeouts. Do not resend with a new request id while a callback may still arrive. If `on-share` fails, keep the queue token, show "Not sent to patient app" and retry.

### 5.16 Cancel midway

```mermaid
flowchart TD
  A["Staff closes the drawer"] --> B{"ABHA already created by ABDM?"}
  B -->|"No"| C["Discard transaction and tokens"]
  B -->|"Yes"| D["Offer to link it now"]
  D --> E["If skipped, mark as to verify later"]
  C --> F["Form keeps what staff had typed"]
  E --> F
```

An ABHA that ABDM has created cannot be undone by closing our screen.

### 5.17 No ABHA app

```mermaid
flowchart TD
  A["Patient cannot scan"] --> B["Desk takes ABHA number, address or mobile"]
  B --> C["OTP verification"]
  C --> D["Filled form and save"]
  A --> E["No ABHA at all: create or register without it"]
```

### 5.18 Same patient scans twice

```mermaid
flowchart TD
  A["Second share"] --> B{"Same request id as before?"}
  B -->|"Yes"| C["Repeat delivery, ignore"]
  B -->|"No"| D{"Same counter and an active entry?"}
  D -->|"Yes"| E["Keep the queue entry, reply with its token"]
  D -->|"No"| F["New entry and token for this counter, same patient"]
```

**[ABDM]** Case 702 allows a new token number but no second queue entry. **[Suggestion]** Reply with the same token to avoid confusion.

### 5.19 Organization without ABDM

```mermaid
flowchart TD
  A["Any screen"] --> B{"ABDM on?"}
  B -->|"No"| C["Screens exactly as today"]
  A2["Callback for a facility that is off or unknown"] --> D["Reject, log without patient data"]
```

---

## 6. Data model changes

All **[Suggestion]**. Every table carries `organization_id`.

| Table | Label | Main fields |
| --- | --- | --- |
| `patients` | CHANGE (moved to the database) | Existing `Client` fields, plus day, month and year of birth, address line, district, state, PIN code, photo reference |
| `patient_abha` | NEW | patient_id, abha_number (encrypted, with a unique lookup hash per organization), addresses, preferred address, KYC flag, method, verified_at, verified_by, unlinked_at |
| `abdm_org_settings` | NEW | allowed_by_platform, enabled (default false), environment, enabled_by, enabled_at |
| `abdm_facilities` | NEW | location_id, hip_id, name, registration status |
| `abdm_counters` | NEW | facility_id, counter_id (1 to 20 letters and digits), name, active |
| `abdm_consents` | NEW | patient_id or pending transaction, purpose, code, version, text language, agreed_at, staff user, patient name confirmed, agreed or declined |
| `abdm_transactions` | NEW | type, txn id, state, resend count, last sent at, expiry, request ids. No Aadhaar, no OTP |
| `abdm_callback_inbox` | NEW | request_id (unique), hip_id, type, encrypted body, received_at, status, attempts |
| `queue_tokens` | NEW | facility, counter, date, number, patient_id, source, status, expires_at, share request id, sent-to-ABDM status |
| `audit_events` | NEW | actor, action, patient_id, organization, time, result, request id. Append only |
| `encounters` | CHANGE (moved to the database) | Visit created from a token, for M2 linking later |

Rules:

- A unique index on organization plus ABHA number hash enforces one ABHA per patient (case TAGGING_UNIQUEPATIENTID_UNIQUEABHANUMBER).
- A unique index on facility, counter, date and number prevents duplicate tokens.
- ABDM user tokens (`X-token`) are held briefly on the server and never stored with the patient.
- The gateway client ID and secret live in a secret store, not in these tables.
- **Not blocking M2 and M3:** keep a stable patient ID, store all ABHA addresses, keep visits as separate records, and keep consent records general enough for new purposes.

---

## 7. API list

### 7.1 Our endpoints (NEW, **[Suggestion]**)

All need a signed-in user, a permission, and ABDM switched on for that organization.

| Method and path | Purpose |
| --- | --- |
| `GET, PUT /api/abdm/settings` | Read and change the switch |
| `POST /api/abdm/facilities`, `POST /api/abdm/counters` | Register facility and counters |
| `POST /api/abdm/consents` | Record agreement or decline |
| `POST /api/abdm/enrol/otp` | Send Aadhaar OTP |
| `POST /api/abdm/enrol/verify` | Verify OTP and enrol |
| `POST /api/abdm/enrol/mobile/otp`, `.../mobile/verify` | Verify a different mobile |
| `GET /api/abdm/enrol/suggestions`, `POST /api/abdm/enrol/address` | ABHA address |
| `POST /api/abdm/verify/search` | Search by mobile or ABHA address |
| `POST /api/abdm/verify/otp`, `.../verify/confirm` | Verify an existing ABHA |
| `POST /api/patients/:id/abha`, `DELETE /api/patients/:id/abha` | Link and unlink |
| `GET /api/patients/:id/abha/card`, `.../qr` | Card and QR |
| `GET /api/abdm/queue`, `PATCH /api/abdm/queue/:id` | Desk queue |
| `POST /api/abdm/queue/:id/match` | Confirm an uncertain match |
| `GET /api/portal/me/abha` | Portal view, own record only |

### 7.2 ABDM calls **[ABDM]**

Gateway host: `https://dev.abdm.gov.in` (sandbox), `https://apis.abdm.gov.in` (production).
ABHA service host: `https://abhasbx.abdm.gov.in` (sandbox). Production host: **UNVERIFIED**.

| Purpose | Method and path |
| --- | --- |
| Session token | `POST /api/hiecm/gateway/v3/sessions` |
| Set callback URL | `PATCH /api/hiecm/gateway/v3/bridge/url` |
| Check services | `GET /api/hiecm/gateway/v3/bridge-services` |
| Register facility service | `/v1/bridges/MutipleHRPAddUpdateServices` (spelled this way; host and method **UNVERIFIED**) |
| Public certificate | `GET /abha/api/v3/profile/public/certificate` |
| Enrolment OTP, and mobile OTP | `POST /abha/api/v3/enrollment/request/otp` |
| Enrol by Aadhaar | `POST /abha/api/v3/enrollment/enrol/byAadhaar` |
| Verify new mobile | `POST /abha/api/v3/enrollment/auth/byAbdm` |
| Address suggestions | `GET /abha/api/v3/enrollment/enrol/suggestion` |
| Create address | `POST /abha/api/v3/enrollment/enrol/abha-address` |
| Login OTP (number, mobile, Aadhaar) | `POST /abha/api/v3/profile/login/request/otp` |
| Login verify | `POST /abha/api/v3/profile/login/verify` |
| Choose account (mobile route) | `POST /abha/api/v3/profile/login/verify/user` |
| Search by mobile | `POST /abha/api/v3/profile/account/abha/search` |
| Address search, OTP, verify | `POST /abha/api/v3/phr/web/login/abha/search`, `.../abha/request/otp`, `.../abha/verify` |
| Address profile, card, QR | `GET /abha/api/v3/phr/web/login/profile/abha-profile`, `.../abha/phr-card`, `.../abha/qr-code` |
| Profile, card, QR | `GET /abha/api/v3/profile/account`, `.../abha-card`, `.../qrCode` |
| Update mobile | `POST /abha/api/v3/profile/account/request/otp`, `.../account/verify` |
| Scan and Share reply | `POST /api/hiecm/patient-share/v3/on-share` |

Request rules:

- The session call sends `clientId`, `clientSecret`, `grantType: client_credentials`. The token lasts `expiresIn` seconds (the example shows 1200).
- Gateway calls carry `REQUEST-ID`, `TIMESTAMP` (ISO 8601 UTC) and `X-CM-ID` (`sbx` in sandbox).
- Aadhaar, mobile and OTP values are encrypted with the public certificate. Read the algorithm from the response (currently `RSA/ECB/OAEPWithSHA-1AndMGF1Padding`).
- Profile calls also need `X-token`. A login that returns no `refreshToken` must go through account selection first.
- On login, only `ABDM-1114` means no ABHA exists. Do not offer creation on any other error.
- Enrolment sends `consent` with `code: abha-enrollment` and `version: 1.4`.

### 7.3 Callback from ABDM

| Callback | Expected handling |
| --- | --- |
| `POST /api/v3/hip/patient/share` (under our registered URL) | Reply 200 at once, then process and call `on-share` |

Fields received: `intent`, `metaData` (`hipId`, `context` = counter, optional location), `profile.patient` (ABHA number optional, ABHA address, name, gender, birth year with optional day and month, address, phone). Ignore any `intent` other than `PROFILE_SHARE` in M1.

Counter QR content **[ABDM]**: `https://phrsbx.abdm.gov.in/share-profile?hip-id=<HIP_ID>&counter-id=<COUNTER_ID>` (sandbox; production host **UNVERIFIED**).

Before processing a callback: require a bearer token, require a facility we serve, and drop repeats by `REQUEST-ID`. The sources say the key for verifying the token's signature is **not published**. Confirm this with NHA at onboarding.

### 7.4 Conflicts and gaps in the sources

| Point | What differs | Plan |
| --- | --- | --- |
| Callback path | Test sheet lists `/api/hiecm/patient-share/v3/share`; spec says `/api/v3/hip/patient/share` | Follow the spec, confirm in sandbox |
| Token life | Sheet says 60 minutes; spec names no unit for `expiry`; guidance says send seconds and shows 1800 | Send 3600, confirm at onboarding |
| Reply time | Guidance says reply within 30 seconds; not in the spec text read | Aim for under 10 seconds |

---

## 8. Portal sync and access rules

**[Suggestion]** unless marked.

- One patient record in the database. The portal reads it through our API and keeps no second copy. There is no sync job because there is nothing to sync.
- The portal shows ABHA number (masked), address, verification date and card. It cannot create, edit, link or unlink.
- The portal never calls ABDM and never receives ABDM tokens.
- Every portal request is limited to the signed-in patient, enforced on the server. A patient ID in the URL grants nothing (**CHANGE**: `src/app/routes.tsx:203`, `src/app/pages/patient/PatientPortalLayout.tsx:137-195`).
- Portal sign-in needs a real OTP (**CHANGE**: `src/app/pages/patient/PatientLoginScreen.tsx:219`).
- A shared phone number does not by itself open a family member's record (**CHANGE**: `src/app/pages/patient/PatientPortalLayout.tsx:267`).
- Documents: the server returns only those explicitly marked visible. A missing flag means hidden (**CHANGE**: `src/app/pages/patient/PatientDocumentsScreen.tsx:129`).
- Remove the seeded sample documents from real patients (`src/app/pages/patient/PatientDocumentsScreen.tsx:70-115`).
- The ABHA card is fetched while the desk holds the patient's token. Save it as a document on the record, visible to that patient. The portal cannot fetch it later without a fresh patient login.

---

## 9. Risks, gaps and security issues

### 9.1 Found in the current code **[Code]**

| Severity | Issue | Where |
| --- | --- | --- |
| Critical | Staff are always treated as signed in; a URL parameter signs in as a member | `src/app/context/AuthContext.tsx:92`, `:114-131` |
| Critical | Portal OTP is never checked | `src/app/pages/patient/PatientLoginScreen.tsx:219` |
| Critical | Portal record is chosen by URL or storage; an unknown ID can show another patient | `src/app/pages/patient/PatientPortalLayout.tsx:137-195` |
| High | Patient switcher ships in the portal | `src/app/pages/patient/PatientPortalLayout.tsx:860` |
| High | Patient data and documents are unencrypted in browser storage | `src/lib/clientsStore.ts:96`, `src/lib/clientDocumentsStore.ts:30-58` |
| High | Integration credentials stored in plain text in the browser | `src/lib/integrationsRegistry.ts:779` |
| High | Kiosk mock accepts fixed OTPs and logs phone numbers | `src/reception/lib/api/mockMaClient.ts:642-660` |
| Medium | Speech and reply functions allow any origin with no sign-in | `api/stt/transcribe.ts:131`, `api/process/simulate-reply.ts:5` |
| Medium | Aadhaar scans can be uploaded as claim documents | `src/lib/claimDocs.ts:75` |
| Medium | Hardcoded webhook URL may contain real personal data | `utility/test-whatsapp-webhook.js` |
| Medium | Cross-window messages sent to any origin | `src/lib/mantraBridge.ts:46` |

### 9.2 Security rules for M1 **[Suggestion]**, following the brief

- Never store Aadhaar or OTP, and never put them in logs, error reports, analytics, audit rows or browser storage.
- Turn off request body logging on every ABDM route, including at the host and proxy.
- Mask Aadhaar on screen. Clear the field after the OTP request.
- Keep the client secret, gateway token and `X-token` on the server.
- Store callback bodies encrypted and delete them after a set period. The repository guidance says to log the whole share body; do not do that in application logs.
- Rate limit OTP requests per patient, staff user and organization.
- Ask whether claim uploads of Aadhaar cards need masking or removal.

### 9.3 Delivery risks

| Risk | Response |
| --- | --- |
| Phase 0 is larger than ABDM itself | Plan and estimate it separately |
| Sandbox registration, HFR IDs and certification take time | Start them now |
| Callbacks need a public HTTPS address | Set up a sandbox deployment early |
| Specs change | Keep all ABDM calls in one module, record the spec commit |
| Migrating browser data to a database | Decide whether any current data is real |
| Data protection law (DPDP Act 2023) | Legal review of consent, retention and deletion |

---

## 10. Task breakdown in build order

| # | Task | Label | Needs | Test cases or checks |
| --- | --- | --- | --- | --- |
| 1 | Sandbox registration, HFR facility IDs, hosting choice | NEW | none | Session call succeeds |
| 2 | Backend, database, one organization model | NEW | 1 | Data survives across browsers |
| 3 | Real staff sign-in and server permissions | CHANGE | 2 | No access without sign-in; role checks |
| 4 | Patients, documents, appointments, encounters in the database | CHANGE | 2, 3 | Existing tests pass; no duplicate IDs |
| 5 | Audit events and consent records | NEW | 3, 4 | Rows cannot be edited |
| 6 | Organization switch, settings tab, facilities, counters | NEW | 3 | Off by default; off means screens unchanged |
| 7 | ABDM module: session, certificate, encryption, error mapping | NEW | 1, 6 | Token renews; encryption accepted; no secrets in logs |
| 8 | Create ABHA with consent, OTP, mobile, address | NEW | 5, 7 | CRT_ABHA_101 to 109, 112 |
| 9 | Profile, card, QR | NEW | 8 | CRT_ABHA_113 to 115 |
| 10 | Matching and one ABHA per patient | NEW | 4, 8 | CRT_ABHA_116, TAGGING case |
| 11 | Verify by number and address | NEW | 7, 10 | VRFY_ABHA_101, 102, 201, 202 |
| 12 | Find by mobile | NEW | 11 | VRFY_ABHA_301 to 308 |
| 13 | Verify by Aadhaar | NEW | 8, 11 | VRFY_ABHA_401 to 405 |
| 14 | Add patient and patient record screens | CHANGE | 8 to 13 | Registration completes without ABHA |
| 15 | Callback receiver and bridge URL | NEW | 2, 7 | Rejects missing token, unknown facility, repeats |
| 16 | Scan and Share, matching, tokens, desk queue | NEW | 10, 15 | SHARE_PATIENT_PROFILE_701, 702 |
| 17 | Portal sign-in, access rules, ABHA view | CHANGE | 3, 4, 9 | Patient sees only own data and visible documents |
| 18 | Mobile update and ABHA QR reading (optional cases) | NEW | 11 | PROF_ABHA_601, VRFY_ABHA_501 |
| 19 | Security review, full test sheet run, certification | NEW | all | All mandatory cases pass |

Tests to add in the repository (Vitest and Playwright):

- Switch off: no ABDM route, menu item or call.
- Aadhaar and OTP never appear in logs, database or browser storage.
- Each flow in section 5, against a mock ABDM server.
- Two shares at once produce different token numbers.
- One organization cannot read another's patients, queue or settings.

Out of first release, all optional or government-only in the test sheet: face, biometric, demographic authentication, driving licence, child ABHA, benefit programmes. Demographic authentication is **mandatory for government integrators**, so this changes if MantraAssist sells to them in that role.

---

## 11. Open questions for product

1. Is there a backend and database outside this repository? If not, which stack and host?
2. Is any current browser data real and in need of migration?
3. Is the sandbox registered, and which facilities have HFR IDs? Send no secrets in documents or chat.
4. Is ABDM facility registration per location, as assumed?
5. Who may switch ABDM on, as assumed in item 3 of the assumptions?
6. Is MantraAssist certifying as a private integrator?
7. Should Scan and Share tokens and kiosk tokens share one numbering?
8. Is "ABHA address or number is certain, anything else needs one click" the right matching rule?
9. Should existing documents become hidden, or only new ones?
10. Which staff roles may create, verify, unlink and see ABHA details?
11. How long should callback bodies, consent records and audit events be kept?
12. Which consent languages are needed besides English?
13. When does the kiosk need ABHA?
14. Should Aadhaar be encrypted in the browser, so the plain number never reaches our server? The brief places encryption in the backend, and this plan follows the brief.
