# MantraAssist ABDM Integration: Product Requirements Document (M1 to M4)

**As built on branch `abdm-m1-prototype` (commit `349a8331`). Written 30 December 2026.** Readers: product, engineering, QA, operations.

> **Read this first.** ABDM in this build is a **frontend prototype**. Nothing is sent to ABDM, UIDAI, HFR, HPR or any HIP/HIU. All ABDM data is kept in the browser (`src/lib/abdm/index.ts`, `src/lib/abdm/mockService.ts`, `src/lib/abdm/m4Registry.ts`, `src/lib/abdm/m3Hiu.ts`). Nothing here is certified, and no NHA test case was run against the sandbox. The most serious open problems are listed in [section 7](#7-gaps).

## How to read this document

| Tag | Meaning |
|---|---|
| WORKING | Works in the frontend. It does not imply a backend or ABDM call. |
| MOCKED | The screen behaves, but the result is made up in the browser. |
| NEEDS BACKEND | Cannot be real without a server or ABDM gateway. |
| NOT BUILT | Absent, or present in code but unreachable by a user. |
| Not verified | Could not be confirmed. |

- Requirement IDs: `GEN-`, `M1-`, `M2-`, `M3-`, `M4-` plus three digits. The full list is in [case-inventory.md](case-inventory.md); what was and was not covered is in [coverage-report.md](coverage-report.md).
- Sources are cited as `path:line` at the commit above.
- Screenshots are 1440x900, from the development server, with sample data. Testing aids ("Simulate" controls) were hidden before capture; they are listed only in the [appendix](#appendix-a-simulate-controls-testing-aids).

## Contents

1. [Overview](#1-overview)
2. [Without and with the integration](#2-without-and-with-the-integration)
3. [Setup journey](#3-setup-journey)
4. [Milestone chapters](#4-milestone-chapters): [settings and gating](#gen-turning-abdm-on-gating-and-abdm-settings), M1, M2, M3, M4
5. [One patient across all phases](#5-one-patient-across-all-phases)
6. [Reference](#6-reference)
7. [Gaps](#7-gaps)
8. [NHA test case traceability](#8-nha-test-case-traceability)
9. [Appendix A: Simulate controls](#appendix-a-simulate-controls-testing-aids)

## 1. Overview

### 1.1 Purpose
ABDM (Ayushman Bharat Digital Mission) is India's national digital health network. The integration lets a clinic using MantraAssist identify patients by their national health ID (ABHA), link the clinic's records to that ID, request a patient's records from other providers with the patient's consent, and register the clinic and its professionals in the national registries.

### 1.2 Scope (what the build contains)

| Milestone | In the build | State |
|---|---|---|
| Settings and gating | ABDM card for India organisations, ABDM settings drawer, counters | Frontend, mock |
| M1: ABHA | Create and verify ABHA, ABHA on the add-patient form, patient record and patient portal. Scan and Share logic and a queue page exist in code but **cannot be reached** | Frontend, mock |
| M2: linking (HIP) | Appointment workflows, record-type to template mapping, link status on documents | Local status only |
| M3: records from others (HIU) | Consent request, request log, view-only external records, permission list | Frontend, mock |
| M4: registries | Facility search and registration (HFR), professional ID and profile (HPR) | Frontend, mock |

### 1.3 Out of scope (not in this build)
No backend or ABDM gateway, no credentials or environment configuration, no encryption or FHIR, no patient-facing consent, no HIP-side response to other providers' requests, no user-initiated linking or discovery, no face, biometric or demographic authentication, no driving-licence route, no multilingual consent, no NHCX or claims work.

### 1.4 Roles in plain words

| Term | Plain meaning | In MantraAssist |
|---|---|---|
| ABHA | The patient's national health account: a 14-digit number and an address such as `name@abdm` | Created or verified in M1 and stored on the patient |
| HIP (Health Information Provider) | A facility that holds records and shares them with consent | The clinic's facility, linked as HIP (M4); record linking (M2) |
| HIU (Health Information User) | A facility that asks to read records, with consent | The clinic requesting other providers' records (M3) |
| HFR (Health Facility Registry) | National list of health facilities | Find or register the clinic (M4) |
| HPR (Healthcare Professionals Registry) | National list of health professionals | A team member's HPID and profile (M4) |

Product roles used by the screens: **System Admin** (the only role that can open ABDM settings), any staff user who can open a patient, **team members** enabled under "Who Can Request", and the **patient** (view-only ABHA in the portal). Most ABHA and linking actions have no permission check at all (see [6.6](#66-permissions-matrix)).

## 2. Without and with the integration

### 2.1 Screen by screen

"Without" means ABDM off, which is the default for every organisation. A non-India organisation normally stays in this state because the ABDM card is hidden from it.

| Screen | Unchanged | Added with ABDM on | Hidden without ABDM | Behaves differently |
|---|---|---|---|---|
| Settings > Integrations | All other integrations | ABDM card shows "Connected" / "Manage" (India) | Card hidden for non-India; "Records Shared" and "Who Can Request" tabs hidden when off | Any save in the drawer can switch ABDM on. There is no switch to turn it off |
| Add patient drawer | Contact fields | ABHA section and popup, "Save Patient" footer (targeted contact category) | ABHA UI | Fields stay locked until an ABHA choice is made, and can stay locked afterwards until a tab is switched (GAP-M1-25); patient IDs become sequential |
| Patient record, Overview | Other sections | "ABDM / ABHA Details" row and ABHA fields | ABHA UI | Name, gender and date of birth lock once linked |
| Patient record, Documents | Generate, download, share, delete | "Our documents" / "From other providers" sub-tabs, upload "Link with ABHA" toggle | Sub-tabs, toggle | The "ABHA" status column is shown **even with ABDM off**; generated documents then read "Not eligible" |
| Process record, Documents | Document actions | "ABHA" column, sub-tabs | Toggle | Passes an appointment to the link check |
| Appointment, invoice, payment documents | Document actions | "ABHA" column | Toggle | Never eligible to link |
| Document template drawer | Rest of drawer | "Link with ABHA" and "ABHA Category" | That block | New template default category is "General" |
| Patient portal profile | Other tabs | "ABHA (view only)" | ABHA card | Identity fields lock when linked |
| Team member drawer | Existing tabs | "HPR" tab | "HPR" tab | "PROFESSIONAL REGISTRATION NUMBER" is shown **whether or not ABDM is on**, in any country |
| Organisation locations | Other fields | State and City dropdowns, "ZIP / PIN" | Nothing | Changed for **every organisation**, ABDM or not: Indian states only |
| Team lists, demo organisation, processes list | | | | Changed for everyone: some location names are replaced, "Demo Mantra Care" is now India, two fixed process entries are gone |
| Settings > Sections / Fields | Other sections | "ABDM / ABHA Details" section | Nothing | Listed **even with ABDM off** |
| Sidebar | Everything | Nothing | | **No "Queue" entry** |

### 2.2 By situation

| Situation | What the user gets | Cases |
|---|---|---|
| ABDM off | Screens as before, except the always-visible changes above (ABHA column, registration number, location fields, "ABDM / ABHA Details" in Sections / Fields) | GEN and chapter cases tagged "ABDM off" |
| Non-India organisation | No ABDM card. "Medical Compliances" is still listed with no items. If ABDM had been switched on before the country changed, patient-screen features stay on because only the switch is checked | GEN-002, GEN-003 |
| Not set up (ABDM on, no facility) | ABHA create and verify still work. "Request documents" is disabled. Counters cannot be added. Without appointment workflows and template mapping, generated documents are "Not eligible" | M2, M3, M4 chapters |
| Center not linked (facility saved, not HIP/HIU linked) | Counters are blocked until HIP linked. **Record linking does not check this. Requesting records needs only a saved facility ID** | M2, M3 chapters |
| Patient without ABHA | "ABHA: Not linked". "Request documents" is disabled with "Link ABHA". The upload popup **still shows** the ABHA toggle; eligible documents show "SMS sent" if a 10-digit phone exists | M2, M3 chapters |
| User not permitted | ABDM settings: non-System Admin is redirected. Requesting and opening external records: blocked, except "Request again" in the logs. HPR: other members are read-only. ABHA create, verify, link and record linking: **no check** | 6.6 |

## 3. Setup journey

Do these in order. Step 7 (team members) has to be **partly done before step 2** if the facility must be registered rather than found, because HFR registration requires an HPID or HPR ID.

```mermaid
flowchart TD
  A["Switch to an India organisation"] --> B["1. Integration: open ABDM and switch it on by using it"]
  B --> C["2. Facility: find or register, link as HIP and HIU"]
  C --> D["3. Roles: System Admin does setup"]
  D --> E["4. Counters: needs HIP linked facility"]
  E --> F["5. Templates: Link with ABHA category"]
  F --> G["6. Workflows: choose appointment workflows"]
  G --> H["7. Team members: registration number, HPID, Who Can Request"]
  H -.->|"HPID needed to register a facility"| C
```

| Step | Who | What, with exact labels | Result | Limits today |
|---|---|---|---|---|
| 0 | Any user | Switch to an India organisation (for example "Demo Mantra Care"). The default organisation is in the United States | ABDM card appears | Country is the only gate |
| 1. Integration | System Admin | Settings > Integrations > "Medical Compliances" > ABDM > "View" > "Continue". In "General" set "Applies to Contact Category", or use "Test Connection" | ABDM is on | No "Enable" switch, no "Allow ABDM" control, no credentials, no way to switch off |
| 2. Facility | System Admin | "Facilities" > "Add facility" > "Find facility" > select > "MantraAssist Location", "Name shown to patients" > "Save". If not listed: "Register facility" > 3 steps > "Submit to HFR" | Facility row with HIP/HIU status | Mocked registry. A facility approved on submit cannot then be linked (GAP-M4-02) |
| 3. Roles | | No ABDM role exists. Setup is System Admin only | | Checks are in the screen only |
| 4. Counters | System Admin | Open the HIP linked facility > "Add counter": "Counter code", "Desk name", "Queue workflows & stages" > "Add counter" > "Print" / "Download" | Counter with a placeholder QR | No queue screen; "Edit counter" crashes (GAP-GEN-01) |
| 5. Templates | Any user | Document template > "Advance Settings" > "Link with ABHA" > "ABHA Category". Review in ABDM drawer > "Records Shared" | Record types mapped | Forms cannot be mapped; templates last only for the browser session |
| 6. Workflows | System Admin | ABDM drawer > "General" > "Appointment Workflow" (workflows must already exist) | Appointments on those workflows can link records | |
| 7. Team members | Member, then System Admin | Own member > "Personal Info" > "PROFESSIONAL REGISTRATION NUMBER" > "Save Changes". Own member > "HPR" > "Create HPID via Aadhaar" or "Link Existing HPID". ABDM drawer > "Who Can Request" > "Add HIU" | Member can request records | Saving the member from Settings can erase the registration number (GAP-M4-01) |

## 4. Milestone chapters

### GEN. Turning ABDM on, gating and ABDM settings

ABDM in this build is a frontend prototype. All settings live in the browser and nothing is sent to ABDM (src/lib/abdm/index.ts:25-30, src/lib/abdm/mockService.ts:1-5).

#### GEN.1 Availability and gating

**Goal and user.** Show ABDM only to India organisations, and only show ABDM controls in daily screens once ABDM is on.
**Entry point / component.** Not a screen. `useAbdm()` (src/lib/abdm/useAbdm.ts:10-41), `isIndia` (src/lib/abdm/index.ts:32), `isAbdmOn` (src/lib/abdm/index.ts:35-36). **Tag:** WORKING.
**Preconditions and gating.**

| Gate | Rule | Where applied |
|---|---|---|
| India | country is "india" or "in", case-insensitive | Marketplace list (src/app/pages/settings/integrations/IntegrationsPage.tsx:92-95), drawer tabs (src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1062) |
| ABDM on | `settings.enabled` only; country is **not** checked | `useAbdm().on` |
| Allowed by platform | `settings.allowedByPlatform` is stored and returned as `allowed`, but no rendered screen uses it | src/lib/abdm/useAbdm.ts:38, src/app/pages/Settings.tsx:955 |

**Flow.** 1. A screen calls `useAbdm()`. 2. It reads the active organisation's settings; until loaded `on` is false. 3. It reloads on any mock change or `storage` event.
**Fields.** None.

**Conditions.**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| GEN-001 | Active organisation country is "India" or "IN" | ABDM appears in the Integrations marketplace | "ABDM (Ayushman Bharat Digital Mission)" | none | WORKING | src/app/pages/settings/integrations/IntegrationsPage.tsx:92-95; src/lib/abdm/index.ts:32 |
| GEN-002 | Organisation is not India | ABDM card is removed. The category "Medical Compliances" view shows the empty connected block and an empty "Available Medical Compliances integrations" section | "No Medical Compliances integrations connected yet" | Switch to an India organisation | WORKING | src/app/pages/settings/integrations/IntegrationsPage.tsx:92-95; src/app/pages/settings/integrations/components/GettingStartedHero.tsx:82 |
| GEN-003 | ABDM was on and the organisation country is later not India | `on` stays true (country is ignored), card is hidden, so ABDM cannot be managed | none | none | WORKING (inconsistent) | src/lib/abdm/index.ts:35-36; src/lib/abdm/useAbdm.ts:39; src/app/pages/settings/integrations/IntegrationsPage.tsx:92-95 |
| GEN-004 | ABDM settings still loading | `on` is false, so no ABDM control flashes | none | none | WORKING | src/lib/abdm/useAbdm.ts:6-9; src/lib/abdm/useAbdm.ts:30-40 |
| GEN-005 | Settings change in this tab or another | `useAbdm` reloads (subscribe + `storage` event) | none | none | WORKING | src/lib/abdm/useAbdm.ts:15-28 |
| GEN-006 | Fresh browser (no saved active organisation) | Active org is "Eye Mantra New" (United States), so ABDM is hidden until the user switches to an India organisation such as "Demo Mantra Care" | none | Switch organisation | WORKING | src/app/context/OrganizationContext.tsx:51-78 |

![GEN-002](screenshots/GEN-002-non-india-integrations.png)
*Covers GEN-002, GEN-006 (ABDM hidden).*


**Statuses.** Per organisation: Off (default) and On.

```mermaid
stateDiagram-v2
  [*] --> Off
  Off --> On : category change, connection test, facility save or link
  note right of On
    No control in the app returns ABDM to Off
  end note
```

**Data.** `mantra_abdm_mock_v1`, `{orgId}.settings` = `allowedByPlatform`, `enabled`, `environment: "sandbox"`, `enabledBy`, `enabledAt` (src/lib/abdm/types.ts:8-14). Active organisation: `mantra_active_org_id_v1`.
**Edge cases.** A browser that already holds `mantra_organizations_v1` keeps its saved organisation list, so the India default for "Demo Mantra Care" may not reach it (src/app/context/OrganizationContext.tsx:128-153). Not verified in a running app.
**Acceptance criteria.**
- Given a United States organisation, when Integrations is opened, then no ABDM card is listed.
- Given an India organisation with ABDM never enabled, when any screen reads `useAbdm`, then `on` is false.

**Screenshots:** GEN-002.

#### GEN.2 ABDM in the Integrations marketplace

**Goal and user.** System Admin finds ABDM and opens its settings.
**Entry point / route / component.** Settings > Integrations, `/settings/integrations` (category "Medical Compliances", `?cat=medical-compliances`; deep link `/settings/integrations/abdm`). `Settings` → `IntegrationsPage` → `IntegrationCard` / `IntegrationDetailsDrawer` → `AbdmConfigDrawer`.
**Preconditions and gating.** Role SystemAdmin; India organisation.
**Flow.**
1. User opens Integrations, which starts on the category "Telephony". ABDM appears after choosing the category "Medical Compliances" or by searching "abdm" (GEN-007: there is no all-categories view).
2. Not connected: the card shows "Not connected" and "View". The details drawer shows the CMS content and "Continue".
3. "Continue" closes the details drawer and opens the ABDM drawer.
4. Connected (ABDM on): the card shows "Connected" and "Manage", which opens the ABDM drawer directly.

**Fields.** Search box and category filter are the existing marketplace controls; no ABDM-specific input.

**Conditions.**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| GEN-007 | "All categories" view (hero, "Recommended to get started", "Included in your plan") | Cannot be opened: the page accepts only single categories and falls back to "Telephony". These blocks, including any ABDM card in them, are never shown | none | none | NOT BUILT (unreachable) | src/app/pages/settings/integrations/IntegrationsPage.tsx:62-70; src/app/pages/settings/integrations/IntegrationsPage.tsx:84-88; src/app/pages/settings/integrations/IntegrationsPage.tsx:500-575 |
| GEN-008 | Medical Compliances view, ABDM off | Empty connected block; card under "Available Medical Compliances integrations" shows "Not connected" and "View" | "No Medical Compliances integrations connected yet" / "Select any integration below to review details and connect your account." | Open card, "Continue" | WORKING | src/app/pages/settings/integrations/IntegrationsPage.tsx:591-599; src/app/pages/settings/integrations/components/IntegrationCard.tsx:100-156 |
| GEN-009 | ABDM on | Card shows "Connected" and "Manage"; "Manage" opens the ABDM drawer | "Connected" | "Manage" | WORKING | src/app/pages/settings/integrations/useIntegrationStatus.ts:58-60; src/app/pages/settings/integrations/components/IntegrationCard.tsx:141; src/app/pages/settings/integrations/IntegrationsPage.tsx:166-171 |
| GEN-010 | Not connected, card or "View" clicked | Details drawer opens; "Continue" opens the ABDM drawer | "Continue" | "Continue" | WORKING | src/app/pages/settings/integrations/components/IntegrationDetailsDrawer.tsx:228; src/app/pages/settings/integrations/IntegrationsPage.tsx:756-759 |
| GEN-011 | Connected, details drawer opened | Footer button reads "Manage" | "Manage" | "Manage" | WORKING | src/app/pages/settings/integrations/components/IntegrationDetailsDrawer.tsx:228 |
| GEN-012 | Search matches "abdm" (name, description or category) | Card listed under "Search results"; if nothing matches the search, "Nothing matches your search" | "Search results" | none | WORKING | src/app/pages/settings/integrations/IntegrationsPage.tsx:265-272 |
| GEN-013 | URL `/settings/integrations/abdm` | India org: details drawer opens. Non-India: nothing opens | none | none | WORKING | src/app/pages/settings/integrations/IntegrationsPage.tsx:152-157; src/app/pages/Settings.tsx:8097 |
| GEN-014 | Platform admin has ABDM inactive and org is not connected | Search and category cards show "Unavailable", "View" disabled. Card body stays clickable and "Continue" still opens the drawer | "Unavailable" / "Temporarily unavailable" (tooltip) | Platform admin reactivates | WORKING (inconsistent) | src/app/pages/settings/integrations/components/IntegrationCard.tsx:102; src/app/pages/settings/integrations/components/IntegrationCard.tsx:147; src/app/pages/settings/integrations/IntegrationsPage.tsx:444; src/app/pages/settings/integrations/IntegrationsPage.tsx:685 |
| GEN-015 | Inactive with "pause existing" and org is connected | Warning in details drawer. No ABDM feature reads the pause | "This integration is temporarily paused by platform administration. Existing syncs are currently skipped." | Platform admin reactivates | MOCKED | src/app/pages/settings/integrations/components/IntegrationDetailsDrawer.tsx:39-41; src/app/pages/settings/integrations/components/IntegrationDetailsDrawer.tsx:248 |
| GEN-016 | ABDM CMS entry set inactive and org not connected | Details drawer demands an upgrade; "Upgrade now" goes to `/settings/billing/plans` | "Upgrade your plan to use ABDM" | "Upgrade now" | WORKING | src/app/pages/settings/integrations/components/IntegrationDetailsDrawer.tsx:85; src/app/pages/settings/integrations/components/IntegrationDetailsDrawer.tsx:111 |
| GEN-017 | Details drawer content | CMS copy is shown, including claims that do not match the build (e.g. "Centers are synced from your organization locations...") | copy as stored | none | MOCKED | src/lib/featureUpgradeCmsStore.ts:651; src/lib/featureUpgradeCmsStore.ts:684 |

![GEN-012](screenshots/GEN-012-search-results.png)
*Covers GEN-001, GEN-012.*

![GEN-008](screenshots/GEN-008-medical-not-connected.png)
*Covers GEN-008.*

![GEN-009](screenshots/GEN-009-medical-connected.png)
*Covers GEN-009.*

![GEN-010](screenshots/GEN-010-details-not-connected.png)
*Covers GEN-010, GEN-013, GEN-017.*

GEN-011 differs from GEN-010 only by the badge and button label; see GEN-015.

![GEN-014](screenshots/GEN-014-card-unavailable.png)
*Covers GEN-014.*

![GEN-015](screenshots/GEN-015-details-paused.png)
*Covers GEN-011, GEN-015.*

![GEN-016](screenshots/GEN-016-details-upgrade.png)
*Covers GEN-016.*


**Statuses.**

```mermaid
stateDiagram-v2
  [*] --> NotConnected
  NotConnected --> Connected : settings.enabled is true
  NotConnected --> Unavailable : platform admin sets inactive
  Unavailable --> NotConnected : platform admin reactivates
```

**Data.** Connection is derived, not stored separately (src/app/pages/settings/integrations/useIntegrationStatus.ts:58-60). Platform state: `mantra_admin_integrations_status_v1`. Card and drawer copy: `mantra_admin_feature_upgrade_cms_v1`; ABDM is forced "included in plan" when that store is loaded (src/lib/featureUpgradeCmsStore.ts:1272-1275). No credentials are asked for or stored.
**Edge cases.** The status hook reads `mantra_active_org_id_v1` and falls back to `demo` when unset (src/app/pages/settings/integrations/useIntegrationStatus.ts:27), while the default active organisation is `eye-mantra`; no visible effect because the card is hidden for that US organisation.
**Acceptance criteria.**
- Given an India org with ABDM off, when the card is opened and "Continue" clicked, then the ABDM drawer opens and ABDM is still off.
- Given ABDM on, then the card reads "Connected" with "Manage".

**Screenshots:** GEN-008, GEN-009, GEN-010, GEN-012, GEN-014, GEN-015, GEN-016.

#### GEN.3 ABDM drawer: overview and enablement

**Goal and user.** System Admin sets up and monitors ABDM.
**Entry point / component.** Integrations → ABDM. `AbdmConfigDrawer` (src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:91). No route of its own.
**Preconditions and gating.** As GEN.2.
**Flow.**
1. Drawer opens on "General" with KPI capsules "Status", "India Centers", "Counters", "Linked ABHAs".
2. Tabs: "General", "Facilities (n)" (M4; counters in GEN.7), "Records Shared" (M2) and "Who Can Request" (M3) when on, "Audit & Compliance (n)".
3. There is no explicit "Enable" switch. The first category change, connection test or facility save/link switches ABDM on.
4. "Done" closes.

**Fields.** None in the shell.

**Conditions.**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| GEN-018 | ABDM drawer opened, ABDM off | Title, subtitle, 4 KPI capsules, tabs "General", "Facilities (n)", "Audit & Compliance (n)", footer "Test Connection", "Done". Opening does not switch ABDM on | "NHA M1 integration — contact category routing, Indian HFR centers, Scan & Share QRs, and audit logs" | none | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1059-1140 |
| GEN-019 | ABDM on and India org | Tabs "Records Shared" and "Who Can Request" are added | none | none | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1062-1067 |
| GEN-020 | No center linked / at least one linked | KPI "Status" shows "Setup needed" / "Ready" | "Setup needed", "Ready" | none | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:516-517; src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:765-772 |
| GEN-021 | Drawer open | KPI "India Centers" shows linked / India organisation locations (not facilities added) | "India Centers" | none | WORKING (inconsistent) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:516; src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:775-781 |
| GEN-022 | Drawer open | KPI "Counters" and "Linked ABHAs" show stored totals | "Counters", "Linked ABHAs" | none | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:783-798 |
| GEN-023 | "Done" clicked | Closes without the unsaved-changes check | none | none | WORKING (inconsistent) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1137 |
| GEN-024 | Closed by the drawer close control with unsaved "Who can request records" changes | Browser confirm; cancel keeps the drawer open | "You have unsaved changes in \"Who can request records\". Discard changes?" | none | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:95-103 |
| GEN-025 | Drawer reopened | Drafts, counter forms, error and connection result are cleared; selected tab is kept | none | none | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:343-355 |
| GEN-026 | ABDM off and user changes a contact category, runs "Test Connection", or saves/links a facility | ABDM is switched on silently; audit `abdm.on`; platform "allowed" is set true | none | none | WORKING (MOCKED store) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:501-505; src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:527; src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:535; src/lib/abdm/mockService.ts:316-327 |
| GEN-027 | ABDM off and user only toggles an Appointment Workflow | Selection is saved; ABDM stays off | none | none | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:188-193 |
| GEN-028 | User wants to switch ABDM off | No control exists in the running app | none | none available | NOT BUILT | src/lib/abdm/mockService.ts:316; src/app/components/abdm/AbdmSettings.tsx:86-90 (not rendered) |
| GEN-029 | Platform admin wants to allow or disallow ABDM for an org | The "Allow ABDM" switch component is not rendered anywhere | none | none | NOT BUILT | src/app/components/abdm/AbdmPlatformSwitch.tsx:26-34; src/lib/abdm/mockService.ts:308-314 |
| GEN-030 | User looks for Settings > ABDM | No such tab; `AbdmSettings` is not imported by any screen | none | none | NOT BUILT | src/app/components/abdm/AbdmSettings.tsx:16 |

![GEN-018](screenshots/GEN-018-drawer-abdm-off.png)
*Covers GEN-018, GEN-020, GEN-035.*

![GEN-019](screenshots/GEN-019-drawer-abdm-on.png)
*Covers GEN-019, GEN-020, GEN-021, GEN-022, GEN-026.*


**Statuses.** KPI "Status".

```mermaid
stateDiagram-v2
  [*] --> SetupNeeded
  SetupNeeded --> Ready : at least one center linked
  Ready --> SetupNeeded : no linked center
```

"Linked" here means: HFR id is `IN` + 10 letters/digits, display name is valid and facility status is `linked` (src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:90-91, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:441-450).
**Data.** `abdm.setEnabled` writes settings and an `abdm.on` audit event with the user's name, or "Staff" (src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:503).
**Edge cases.** ABDM cannot be switched off, disallowed by the platform, or managed from a Settings tab in the running app (GEN-028 to GEN-030).
**Acceptance criteria.**
- Given ABDM off, when "Test Connection" is clicked, then ABDM turns on and the tabs "Records Shared" and "Who Can Request" appear.
- Given no linked center, then "Status" reads "Setup needed".

**Screenshots:** GEN-018, GEN-019.

#### GEN.4 General settings

**Goal and user.** Choose which contacts and which appointment workflows ABDM applies to.
**Entry point.** ABDM drawer → "General" (src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1171-1272).
**Preconditions and gating.** Drawer access only.
**Flow.** 1. Pick categories in "Applies to Contact Category". 2. Pick workflows in "Appointment Workflow". 3. Each tick saves immediately; there is no Save button.

| Field | Type | Required | Validation | Default | Editable |
|---|---|---|---|---|---|
| Applies to Contact Category | multi-select of contact categories | at least one | last one cannot be unticked | "Patient" | yes |
| Appointment Workflow | multi-select of appointment-type workflows visible to the org | no | none | none selected | yes |

**Conditions.**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| GEN-031 | Category chosen in "Applies to Contact Category" (default "Patient") | Saved per org; other screens update; ABDM switched on if off | "ABDM applies to: {categories}" | none | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:519-529; src/lib/abdm/index.ts:41-64 |
| GEN-032 | User unticks the only selected category | It stays selected | "ABDM applies to: {category}" | none | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:524 |
| GEN-033 | Workflows ticked in "Appointment Workflow" | Saved immediately; button reads count. No toast | "Select appointment workflow" / "{n} workflow(s) selected" (rendered "1 workflow selected", "2 workflows selected") | none | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:188-193; src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1220-1262; src/lib/abdm/recordTypesMapping.ts:281-295 |
| GEN-034 | Org has no visible appointment workflows | Dropdown empty state | "No appointment workflows found." | Create an appointment workflow | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1239-1242 |
| GEN-035 | General tab shown | Help text explains effect of category | "When adding a contact in a selected category, MantraAssist opens the ABHA verification/creation popup before the patient form and displays ABDM / ABHA Details as their top draggable overview section." | none | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1267-1270 |

![GEN-031](screenshots/GEN-031-category-dropdown.png)
*Covers GEN-031.*

Workflow selection: see M2-001. GEN-034 was not reproduced: the organisations used all list "Appointment Flow".


**Statuses.** None.

```mermaid
flowchart LR
  A["Tick category or workflow"] --> B["Saved immediately"] --> C["Other screens read the setting"]
```

**Data.** `mantra_abdm_contact_categories_v1` = `{orgId: string[]}` (src/lib/abdm/index.ts:38-64); `mantra_abdm_appointment_workflows_v1` = `{orgId: string[]}` (src/lib/abdm/recordTypesMapping.ts:269-295). The selected workflows are read by scan-to-appointment matching (src/lib/abdm/m2Linking.ts:231) and document sharing eligibility (src/lib/abdm/recordTypesMapping.ts:301-320); those rules are in M2.
**Edge cases.** Records created from a scan take the first selected category (src/lib/abdm/patientDirectory.ts:44, M1).
**Acceptance criteria.**
- Given only "Patient" is ticked, when it is unticked, then it remains ticked.
- Given two workflows ticked, then the button reads "2 workflows selected" and the choice survives reopening.

**Screenshots:** GEN-018, GEN-031, M2-001.

#### GEN.5 Connection test and error display

**Goal and user.** Admin checks the connection.
**Entry point.** Drawer footer "Test Connection" (src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1118-1135). **Tag:** MOCKED, NEEDS BACKEND.
**Preconditions and gating.** Drawer access only.
**Flow.** 1. Click. 2. Button shows "Checking..." and is disabled. 3. ABDM is switched on if off. 4. The mock returns success; toast and green text show the message. No network call is made.
**Fields.** None.

**Conditions.**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| GEN-036 | "Test Connection" clicked | Button disabled "Checking...", ABDM switched on if off, success toast and inline text | "Mock connection succeeded. No call was made to ABDM." | none | MOCKED | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:531-543; src/lib/abdm/mockService.ts:329-332 |
| GEN-037 | Connection check while ABDM off (service rule) | Error; not reachable from drawer because it enables first | "ABDM is not switched on for this organization." | Switch ABDM on | WORKING (unreachable) | src/lib/abdm/mockService.ts:192-195 |
| GEN-038 | A non-ABDM exception is thrown | Generic message in AbdmNotice | "Something went wrong. Try again, or continue without ABHA." | Retry the action | WORKING | src/app/components/abdm/AbdmNotice.tsx:11-14 |
| GEN-039 | An AbdmError carries a request id | Message plus reference line | "Reference: {requestId}" | none | WORKING | src/app/components/abdm/AbdmNotice.tsx:32-33 |

![GEN-036](screenshots/GEN-036-test-connection.png)
*Covers GEN-036.*


**Statuses.**

```mermaid
stateDiagram-v2
  Idle --> Checking : Test Connection
  Checking --> Success : mock reply
  Checking --> Error : exception
```

**Data.** Nothing stored beyond the enablement in GEN.3; the result is cleared when the drawer is reopened.
**Edge cases.** The mock has no failure path once ABDM is on.
**Acceptance criteria.** Given the drawer is open, when "Test Connection" is clicked, then "Mock connection succeeded. No call was made to ABDM." is shown.
**Screenshots:** GEN-036.

#### GEN.6 Audit & Compliance tab

**Goal and user.** Admin reviews ABDM events for the organisation.
**Entry point.** Drawer → "Audit & Compliance (n)" (src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1325-1372).
**Preconditions and gating.** Drawer access only; works with ABDM off.
**Flow.** 1. Open tab. 2. Read the two safeguard statements (shown twice) and the event table.
**Fields.** Read only.

**Conditions.**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| GEN-040 | No events | Empty table | "No ABDM audit events recorded yet for this organization." | none | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1325-1370 |
| GEN-041 | Events exist | Columns "Event", "Actor", "Contact" ("—" if none), "Timestamp", "Result" (ok / declined / failed) | "Result" | none | WORKING (MOCKED store) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:801-859 |
| GEN-042 | Audit tab open | "Data Privacy & NHA M1 Safeguards" block is rendered twice | "Consent version 1.4 is recorded before every Aadhaar OTP enrollment request." / "Aadhaar numbers and OTPs are never persisted in storage or audit logs." | none | WORKING (defect) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1331-1362 |
| GEN-043 | Facility, counter, category or workflow settings change | No audit event is written | none | none | NOT BUILT | src/lib/abdm/mockService.ts:358-501; src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:188-193; src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:519-529 |

![GEN-040](screenshots/GEN-040-audit-empty.png)
*Covers GEN-040, GEN-042.*

![GEN-041](screenshots/GEN-041-audit-events.png)
*Covers GEN-041.*


**Statuses.** Event result: `ok`, `failed`, `declined`; an event never changes.

```mermaid
flowchart LR
  A["ABDM action"] --> B["audit event: ok, failed or declined"] --> C["Audit and Compliance table"]
```

**Events written by the mock:** `abdm.on`, `abdm.off`, `abdm.allow`, `abdm.disallow` (src/lib/abdm/mockService.ts:312, src/lib/abdm/mockService.ts:325); `abha.consent` (src/lib/abdm/mockService.ts:517); `abha.link.{method}` (src/lib/abdm/mockService.ts:291); `abha.mobile_updated` (src/lib/abdm/mockService.ts:621); `abha.unlink_requested` (src/lib/abdm/mockService.ts:735); Scan and Share events returned by the share processor (src/lib/abdm/mockService.ts:808-811, src/lib/abdm/shareProcessor.ts:278). `abdm.off`, `abdm.allow` and `abdm.disallow` cannot be produced from the running app.
**Data.** `mantra_abdm_mock_v1`, `{orgId}.audit` = `id, actor, action, patientId?, at, result, replaced?` (src/lib/abdm/types.ts:110-118). The tab states that Aadhaar numbers and OTPs are never stored; verifying that belongs to M1.
**Edge cases.** The log is editable browser storage, so it is not tamper-proof. There is no export, filter or retention rule.
**Acceptance criteria.** Given ABDM was just switched on, when the tab is opened, then a row with event `abdm.on` and result `ok` is listed.
**Screenshots:** GEN-040, GEN-041.

#### GEN.7 Counters and Scan and Share QR

**Goal and user.** Admin creates reception counters for a HIP-linked facility and prints a QR for each.
**Entry point.** ABDM drawer → "Facilities (n)" → row (or "View details") → "Counters & Scan and Share QRs" (src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1525-1795).
**Preconditions and gating.** A saved facility linked as HIP (facility setup: M4). **Tag:** WORKING in the frontend except editing (broken); the QR is MOCKED.
**Flow.**
1. Click "Add counter".
2. Enter "Counter code", optional "Desk name", optional workflow and stage rows.
3. Click "Add counter". The counter is stored; a QR image is generated and shown.
4. "Print" or "Download" the QR; delete with the bin icon and confirm.

| Field | Type | Required | Validation | Default | Editable after save |
|---|---|---|---|---|---|
| Counter code | text | yes | letters and digits, 1–8, upper-cased, unique per center | empty | intended, but edit is broken |
| Desk name | text | no | none | the code | same |
| Queue workflows & stages: workflow | dropdown (non-hidden contact workflows of the org) | no | none | empty | same |
| Stage | dropdown of that workflow's stages | no | disabled until workflow chosen | first stage | same |

**Conditions.**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| GEN-044 | Facility not linked as HIP | Counters cannot be added | "Link this facility as HIP above to add Scan & Share counters and generate QRs." | Link the facility as HIP (M4) | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1531-1534 |
| GEN-045 | HIP linked, no counters | Empty state | "No counters yet. Click + Add counter to generate a Scan & Share QR." | "Add counter" | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1537-1541 |
| GEN-046 | "Add counter" clicked, code empty | Form "Counter code", "Desk name", workflow rows; submit disabled | placeholders "e.g. REG1", "e.g. Front Desk" | none | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1719-1770 |
| GEN-047 | Code has characters other than letters/digits | Inline error, submit disabled (input upper-cases and caps at 8) | "1-8 letters/numbers only." | Correct the code | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:92; src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1721-1723 |
| GEN-048 | Code already used at this center (any case) | Inline error, submit disabled | "Counter code already exists in this center." | Use another code | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1724-1725 |
| GEN-049 | Valid counter submitted | Saved; desk name defaults to code; row with QR, Print, Download, Edit, Delete | "Added counter {CODE}" | "Print" or "Download" | WORKING (MOCKED store) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:571-592 |
| GEN-050 | Workflow chosen in "Queue workflows & stages" | First stage auto-selected; stage disabled until a workflow is chosen; rows can be added/removed; rows without a workflow are dropped | "Select workflow...", "Select stage...", "Select workflow first" | none | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:641-762; src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:579 |
| GEN-051 | "Print" clicked | New window with title "{patient display name or location} — {desk name} ({code})" and QR, then print; blocked pop-up does nothing | window title as stated | none | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:619-630 |
| GEN-052 | "Download" clicked | Saves `abdm-qr-{location}-{code}.png` | none | none | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:632-639 |
| GEN-053 | QR not yet generated | "Print" and "Download" disabled, icon placeholder | none | none | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:470-499 |
| GEN-054 | Delete (bin) clicked | Inline "Cancel" / "Delete" confirmation | "Delete" | "Delete" or "Cancel" | WORKING | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1658-1673 |
| GEN-055 | Delete confirmed | Counter removed; tokens are not touched | "Deleted counter {CODE}" | none | WORKING (MOCKED store) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:612-617; src/lib/abdm/mockService.ts:496-501 |
| GEN-056 | "Edit counter" (pencil) clicked | Render fails: `handleSaveEditCounter` is not defined; app shows an error screen. Editing a counter is impossible | "Unexpected Application Error!" / "handleSaveEditCounter is not defined" | Reload; delete and re-add the counter | NOT BUILT (broken) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1631; src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:594 |
| GEN-057 | Service-level validation | Code 1 to 20 letters/digits, unique per location; UI limit is 8, so these are not reachable | "Counter ID uses 1 to 20 letters and digits." / "That counter ID is already used at this location." | none | WORKING (unreachable) | src/lib/abdm/mockService.ts:441-468; src/lib/abdm/mockService.ts:470-481 |
| GEN-058 | QR generated | QR holds placeholder text beginning "MOCK ABDM QR - facility"; an ABHA app cannot use it | none | none | MOCKED, NEEDS BACKEND | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:483-486 |

Facility not linked and no-counters states: see M4-044 and M4-021.

![GEN-046](screenshots/GEN-046-counter-add-form.png)
*Covers GEN-046.*

![GEN-047](screenshots/GEN-047-counter-invalid-code.png)
*Covers GEN-047.*

![GEN-048](screenshots/GEN-048-counter-duplicate.png)
*Covers GEN-048.*

![GEN-049](screenshots/GEN-049-counter-list.png)
*Covers GEN-049, GEN-058.*

![GEN-050](screenshots/GEN-050-counter-workflow-rules.png)
*Covers GEN-050.*

![GEN-054](screenshots/GEN-054-counter-delete-confirm.png)
*Covers GEN-054.*

![GEN-056](screenshots/GEN-056-counter-edit-crash.png)
*Covers GEN-056.*


**Statuses.**

```mermaid
stateDiagram-v2
  [*] --> Adding : Add counter
  Adding --> Saved : valid submit
  Adding --> [*] : Cancel
  Saved --> ConfirmDelete : bin icon
  ConfirmDelete --> Saved : Cancel
  ConfirmDelete --> [*] : Delete
  Saved --> Crash : Edit counter
```

**Data.** `mantra_abdm_mock_v1`, `{orgId}.counters` = `code, name, location, workflowId?, workflowRules?[{processId, stageId?}]` (src/lib/abdm/types.ts:18-42). QR images are generated in the browser and not stored. Counter changes are not audited.
**Edge cases.** Renaming an organisation location moves its counters when the facility holds a matching `locationId` (src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:366-381, src/lib/abdm/mockService.ts:389-430). The row does not show which workflows a counter is mapped to.
**Acceptance criteria.**
- Given a HIP-linked center, when "REG1" is added, then a row "REG1" with a QR appears and the toast reads "Added counter REG1".
- Given "REG1" exists, when "reg1" is typed, then the add button is disabled.
- Given a saved counter, when the pencil is clicked, then an edit form should open. **Fails in this build (GEN-056).**

**Screenshots:** M4-044, M4-021, GEN-046 to GEN-050, GEN-054, GEN-056.

#### GEN.8 Permissions and other screens

**Goal and user.** Keep ABDM setup with System Admins; record ABDM's footprint elsewhere.
**Entry point / component.** `SettingsGuard` wraps all `/settings` routes (src/app/routes.tsx:298-312).
**Preconditions and gating.** Role `SystemAdmin`.
**Flow.** A non-admin is redirected to `/` with an error toast.
**Fields.** None.

**Conditions.**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| GEN-059 | Signed-in role is not SystemAdmin and opens Settings | Redirect to `/` | "Access restricted: Settings requires System Admin privileges." | Sign in as System Admin | WORKING | src/app/components/auth/SettingsGuard.tsx:8-22 |
| GEN-060 | Any SystemAdmin | Full access to every ABDM setting; no finer ABDM permission | none | none | NOT BUILT | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:91-117 |
| GEN-061 | Settings > Sections / Fields (client module) | System section "ABDM / ABHA Details" is defined for Patient, Lead and Client with no ABDM or country condition | "ABDM / ABHA Details" | none | WORKING (shown with ABDM off) | src/app/context/FieldRegistryContext.tsx:2803-2812 |
| GEN-062 | User looks for the Scan and Share queue | No sidebar item and no `/queue` route; `AbdmQueue` page is not imported | none | none available | NOT BUILT (see M1) | src/app/routes.tsx:270-275; src/app/pages/AbdmQueue.tsx:17; src/app/components/layout/Sidebar.tsx:65 |
| GEN-063 | Admin > Integrations | Under category "Medical Compliances", card "ABDM" with badge "Active", rating 4.7 and an on/off switch (the page opens on "Telephony") | "Ayushman Bharat Digital Mission — ABHA verification, HFR facilities, and Scan & Share QR" | none | MOCKED | src/lib/adminIntegrationsStore.ts:103-104 |

![GEN-059](screenshots/GEN-059-settings-access-restricted.png)
*Covers GEN-059.*

![GEN-061](screenshots/GEN-061-sections-fields-abha.png)
*Covers GEN-061.*

![GEN-062](screenshots/GEN-062-queue-not-found.png)
*Covers GEN-062: `/queue` shows "Page not found".*

![GEN-063](screenshots/GEN-063-admin-catalog.png)
*Covers GEN-063.*


**Statuses.** None.

```mermaid
flowchart LR
  A["Open Settings"] --> B{"Role is SystemAdmin?"}
  B -->|yes| C["Integrations and ABDM drawer"]
  B -->|no| D["Redirect to / with error toast"]
```

**Data.** None written.
**Edge cases.** The role is read from browser storage (src/app/context/AuthContext.tsx:58-70), so the guard is a UI check only; a backend must enforce it.
**Acceptance criteria.** Given a Specialist, when `/settings/integrations` is opened, then they land on `/` and see "Access restricted: Settings requires System Admin privileges."
**Screenshots:** GEN-059, GEN-061, GEN-062, GEN-063.

---

### M1: ABHA creation, verification and patient registration

Source of truth: the code on branch abdm-m1-prototype. Every ABDM, UIDAI and card reply comes from the browser mock (`src/lib/abdm/mockService.ts`): tag MOCKED means the screen works but needs a backend before real use. WORKING means frontend behaviour that needs no ABDM call. Behaviour is from code reading; the screenshots and the points marked "seen in the running app" were checked in the dev app with browser automation. Messages ending in masked digits are shown as `*******nnn`.

**Headline:** ABHA create, verify and link work against the mock. **Scan and Share and the token queue are not reachable in the app.**

#### Add patient: ABHA entry points and gating

**Goal / user:** reception staff register a patient with or without an ABHA. ABHA is optional.
**Entry:** `/clients` > "Add Patient" button (label is "Add <category singular>") opens the contact drawer (`ClientProfile` with id "new"). Components: `src/app/pages/Clients.tsx:1767`, `src/app/pages/ClientProfile.tsx`, `src/app/components/abdm/AbhaModal.tsx`.
**Preconditions:** ABDM setting `enabled` for the active organisation (`src/lib/abdm/index.ts:35`; country is not re-checked here) and the contact type is one of the ABDM target categories (default "Patient"). No user permission is checked (WORKING).

1. Staff opens the drawer. The "ABDM / ABHA Details" section and a footer bar show "ABHA: Not linked" with "Create ABHA", "Verify ABHA", "Continue without ABHA".
2. All fields are locked until one of the three is used.
3. Create/Verify open the popup at Terms or method choice; the start step is reached only with "Back".

| Field | Type | Required | Validation | Default | Locked/editable |
| --- | --- | --- | --- | --- | --- |
| Patient name (popup start step) | text | to create only | non-blank | drawer name (empty on this path) | editable |

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M1-001 | ABDM is on for the organisation and the new contact type is a target category (default "Patient"), in the Add drawer opened from /clients | Footer and "ABDM / ABHA Details" section show ABHA actions | "ABHA: Not linked"; buttons "Create ABHA", "Verify ABHA", "Continue without ABHA" | Choose one | WORKING | src/app/pages/ClientProfile.tsx:1104; src/app/pages/ClientProfile.tsx:3114; src/app/pages/ClientProfile.tsx:5529; src/app/pages/Clients.tsx:1767 |
| M1-002 | New contact, ABHA not yet chosen or skipped | Every field in the drawer is read-only (inert), including Name | None | Use one of the three ABHA buttons to unlock | WORKING | src/app/pages/ClientProfile.tsx:3073; src/app/components/profile/DraggableOverviewSections.tsx:1243 |
| M1-003 | ABDM is off | No ABHA section, footer or popup; Add drawer behaves as before | None | Fill and save | WORKING | src/app/pages/ClientProfile.tsx:1104; src/app/pages/ClientProfile.tsx:5503 |
| M1-004 | Contact type is not a target category (e.g. Lead) | No ABHA section or footer | None | Fill and save | WORKING | src/app/pages/ClientProfile.tsx:922; src/app/pages/ClientProfile.tsx:1104 |
| M1-005 | "Continue without ABHA" clicked in the drawer footer or section | Record will be saved as "verify later". Seen in the running app: fields that were already on screen stay locked (typing does nothing) until the user switches to another drawer tab and back | Toast "Continuing without ABHA"; section shows "Continuing without ABHA (verify later)" | Switch tab and back, fill fields and save | WORKING | src/app/pages/ClientProfile.tsx:3142; src/app/pages/ClientProfile.tsx:3172; src/app/pages/ClientProfile.tsx:5556; src/app/components/profile/DraggableOverviewSections.tsx:1251 |
| M1-006 | "Create ABHA" clicked in the Add drawer | Popup opens directly at Terms and Conditions | Title "Terms and Conditions" | Agree and continue | WORKING | src/app/pages/ClientProfile.tsx:5578; src/app/components/abdm/AbhaModal.tsx:129 |
| M1-007 | "Verify ABHA" clicked in the Add drawer | Popup opens directly at method choice | Title "Verify existing ABHA" | Choose a method | WORKING | src/app/pages/ClientProfile.tsx:5578; src/app/components/abdm/AbhaModal.tsx:129 |
| M1-008 | Back pressed on Terms (or on method choice when not linking a record) | Popup shows the start step with "Patient name" | Title "Add patient"; "ABHA is optional. Care is never refused without it." | Create, Verify or "Continue without ABHA" | WORKING | src/app/components/abdm/AbhaModal.tsx:1213; src/app/components/abdm/AbhaModal.tsx:1383; src/app/components/abdm/AbhaModal.tsx:669 |
| M1-009 | Start step with empty "Patient name" | "Create new ABHA" is disabled; "Verify existing ABHA" stays enabled | Placeholder "Enter patient name" | Type a name | WORKING | src/app/components/abdm/modal/AbhaStartStep.tsx:17 |
| M1-010 | "Continue without ABHA" in the popup (Add drawer) | Popup closes and a save is attempted at once, but the name typed in the popup is not copied to the drawer, so nothing is saved (seen in the running app) | "Please enter a client name" | Type the name in the drawer and save | WORKING | src/app/pages/ClientProfile.tsx:5583; src/app/pages/ClientProfile.tsx:1356; src/app/components/abdm/AbhaModal.tsx:1201 |
| M1-011 | X button, backdrop or Escape on a midway step | Close confirmation appears inside the popup | "Close ABHA verification? Unsaved progress in this popup will be lost."; "Keep going"; "Discard & close" | Keep going or discard | WORKING | src/app/components/abdm/AbhaModal.tsx:208; src/app/components/abdm/AbhaModal.tsx:888; src/app/components/abdm/modal/abhaMachine.ts:103 |
| M1-012 | X button, backdrop or Escape on start, "ABHA created" or "Patient already registered" | Popup closes without asking (on "ABHA created" the new ABHA is not attached to any record) | None | Re-run Verify to link | WORKING | src/app/components/abdm/modal/abhaMachine.ts:103 |

![M1-001](screenshots/M1-001-add-patient-abha-actions.png)
*M1-001-add-patient-abha-actions: covers M1-001, M1-002*

![M1-003](screenshots/M1-003-add-patient-abdm-off.png)
*M1-003-add-patient-abdm-off: covers M1-003*

![M1-004](screenshots/M1-004-add-lead-no-abha.png)
*M1-004-add-lead-no-abha: covers M1-004*

![M1-005](screenshots/M1-005-add-patient-without-abha.png)
*M1-005-add-patient-without-abha: covers M1-005*

![M1-006](screenshots/M1-006-terms.png)
*M1-006-terms: covers M1-006, M1-013*

![M1-007](screenshots/M1-007-verify-methods.png)
*M1-007-verify-methods: covers M1-007, M1-041*

![M1-008](screenshots/M1-008-popup-start.png)
*M1-008-popup-start: covers M1-008, M1-009*

![M1-010](screenshots/M1-010-popup-continue-without-abha.png)
*M1-010-popup-continue-without-abha: covers M1-010, M1-018*

![M1-011](screenshots/M1-011-close-confirm.png)
*M1-011-close-confirm: covers M1-011*

**Statuses and transitions**

```mermaid
flowchart TD
  A["Add drawer: ABHA not linked"] -->|"Create ABHA"| T["Terms"]
  A -->|"Verify ABHA"| V["Method choice"]
  A -->|"Continue without ABHA"| S["Fields unlocked"]
  T -->|"Back"| B["Start step"]
  V -->|"Back"| B
  B -->|"Continue without ABHA"| R["Save attempted: fails without a name"]
```

**Edge cases:** The name typed in the popup is not carried back on "Continue without ABHA". Creation from other places in the app was not examined for an ABHA step (Not verified).

**Acceptance criteria**

- Given ABDM is off, When the Add drawer opens, Then no ABHA text or control is shown.
- Given ABDM is on and type is Patient, When the drawer opens, Then the three ABHA actions are shown.
- Given the popup is on a midway step, When Escape is pressed, Then the close confirmation is shown.

**Screenshot IDs:** M1-001-add-patient-abha-actions, M1-003-add-patient-abdm-off, M1-004-add-lead-no-abha, M1-005-add-patient-without-abha, M1-006-terms, M1-007-verify-methods, M1-008-popup-start, M1-010-popup-continue-without-abha, M1-011-close-confirm

#### ABHA creation: terms and consent (popup)

**Goal / user:** capture the patient's consent before Aadhaar is taken. **Path:** popup steps `create_terms`, `create_consent` (`modal/AbhaTermsStep.tsx`, `modal/AbhaConsentStep.tsx`). Progress bar: "Consent", "Aadhaar", "OTP", "Mobile", "ABHA address".

1. "Read this with the patient before taking Aadhaar." Staff ticks "I agree", presses "Next".
2. Staff ticks "I, <user>, confirm that I have duly informed and explained the beneficiary of the contents of consent for aforementioned purposes." and the patient line, then "I agree", or "Patient declines".

| Field | Type | Required | Validation | Default | Locked/editable |
| --- | --- | --- | --- | --- | --- |
| Terms "I agree" | checkbox | yes | must be ticked | off | editable |
| Aadhaar / legacy records / sharing / anonymisation declarations | checkbox x4 | yes | all ticked | on | editable |
| Document other than Aadhaar | checkbox | no | none | off | editable |
| Staff confirmation, patient confirmation | checkbox x2 | yes | ticked | off | editable |

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M1-013 | Terms step, "I agree" unticked | "Next" disabled | None | Tick "I agree" | WORKING | src/app/components/abdm/AbhaModal.tsx:1220; src/app/components/abdm/modal/AbhaTermsStep.tsx:45 |
| M1-014 | Consent step opens | Declarations for Aadhaar, legacy records, sharing and anonymisation are pre-ticked; "document other than Aadhaar" unticked; both confirmations unticked | Title "Patient consent", "I hereby declare that:" | Confirm both, then "I agree" | WORKING | src/app/components/abdm/modal/abhaMachine.ts:153; src/app/components/abdm/modal/AbhaConsentStep.tsx:38 |
| M1-015 | Any of the four required declarations or either confirmation is unticked | "I agree" disabled | None | Tick all | WORKING | src/app/components/abdm/AbhaModal.tsx:796; src/app/components/abdm/AbhaModal.tsx:1249 |
| M1-016 | "document other than Aadhaar ... (Click here to proceed further)" ticked | Only a flag (otherDocument) is stored; no other-document flow opens | Label as quoted | None | NOT BUILT | src/app/components/abdm/modal/AbhaConsentStep.tsx:60; src/app/components/abdm/AbhaModal.tsx:324 |
| M1-017 | "I agree" on consent | Consent saved (code abha-enrollment v1.4, language en), audit "abha.consent" ok, go to Aadhaar step | Button shows "Saving..." | Enter Aadhaar | MOCKED | src/app/components/abdm/AbhaModal.tsx:317; src/lib/abdm/mockService.ts:504 |
| M1-018 | "Patient declines" | Consent saved with agreed=false, audit result "declined"; popup closes and a save is attempted, which fails with "Please enter a client name" while the drawer has no name (seen in the running app); no record is created | Toast as for save | None | MOCKED | src/app/components/abdm/AbhaModal.tsx:303; src/app/pages/ClientProfile.tsx:5583 |
| M1-019 | New-patient flow where no name exists yet (fields are locked) | Consent statement and stored consent use "Patient" as the patient name | "I, Patient, have been explained about the consent as stated above and hereby provide my consent for the aforementioned purposes." | None available on this path | WORKING | src/app/components/abdm/modal/AbhaConsentStep.tsx:135; src/app/components/abdm/AbhaModal.tsx:321 |

![M1-014](screenshots/M1-014-consent.png)
*M1-014-consent: covers M1-014, M1-015, M1-016, M1-019*

![M1-017](screenshots/M1-017-aadhaar.png)
*M1-017-aadhaar: covers M1-017, M1-020*

Screens shown earlier: M1-006-terms, M1-010-popup-continue-without-abha.

**Edge cases:** Only termsAgreed, otherDocument, staffConfirmed and patientAgreed are stored; the other declarations are not stored individually. No language choice.

**Acceptance criteria**

- Given the consent step, When a confirmation is unticked, Then "I agree" is disabled.
- Given "Patient declines", Then a consent with agreed=false and a "declined" audit entry exist.

**Screenshot IDs:** M1-006-terms, M1-014-consent, M1-017-aadhaar, M1-010-popup-continue-without-abha

#### Aadhaar number and OTP (popup)

**Goal:** verify the patient with Aadhaar OTP. Steps `create_aadhaar`, `create_otp` (also used by verify and mobile steps). Every ABDM/UIDAI reply is MOCKED.

1. Enter 12 digits, "Send OTP" (button shows "Sending...").
2. Enter 6 digits, "Verify" ("Verifying...").

| Field | Type | Required | Validation | Default | Locked/editable |
| --- | --- | --- | --- | --- | --- |
| Aadhaar number | numeric text | yes | UI: digits, max 12; mock: 12 digits starting 1 | empty | editable, masked on blur |
| OTP digit 1-6 | numeric | yes | 6 digits | empty | editable |

**Never stored:** Aadhaar number and OTP are not written to storage or audit (`src/lib/abdm/mockService.ts:1-4,218`). The number stays in the popup's memory until it is reopened.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M1-020 | Aadhaar step | Numeric field, max 12 digits, shown as "XXXX XXXX 1234" when not focused; "Send OTP" disabled while empty | "Used only for this request. MantraAssist does not save it." / "12 digits. The number is masked after entry." | Send OTP | WORKING | src/app/components/abdm/modal/AbhaAadhaarStep.tsx:16; src/app/components/abdm/AbhaModal.tsx:1270 |
| M1-021 | Aadhaar is not 12 digits or does not start with 1 (mock rule) | Inline error under the field | "Aadhaar Number is not valid" | Correct the number | MOCKED | src/lib/abdm/mockService.ts:221; src/app/components/abdm/AbhaModal.tsx:239 |
| M1-022 | Mock ABDM has no linked mobile for the Aadhaar | Red banner | "No mobile number is linked to this Aadhaar. Update it at an Aadhaar centre." | Back or close | MOCKED | src/lib/abdm/mockService.ts:226; src/app/components/abdm/AbhaModal.tsx:247 |
| M1-023 | Mock ABDM is unavailable (any mocked call) | Amber banner with "Without ABHA" and "Retry" | "No reply from ABDM yet. You can retry, or register the patient without ABHA." | Retry repeats the last action; Without ABHA saves without ABHA | MOCKED | src/lib/abdm/mockService.ts:123; src/app/components/abdm/modal/AbhaNoticeBanner.tsx:105 |
| M1-024 | OTP sent | Six digit boxes, paste fills boxes, 60 s resend countdown, "Resends used 0 of 2" | "OTP sent to Aadhaar linked mobile number ending with *******001"; "Didn’t get it? Resend OTP in 1:00" | Enter OTP | MOCKED | src/app/components/abdm/modal/AbhaOtpStep.tsx:22; src/app/components/abdm/AbhaModal.tsx:703 |
| M1-025 | Fewer than 6 digits entered | Verify / Update button disabled | None | Complete the OTP | WORKING | src/app/components/abdm/AbhaModal.tsx:804 |
| M1-026 | Countdown reaches 0 | "Resend OTP" becomes a link | "Resend OTP" | Resend (max 2) | WORKING | src/app/components/abdm/modal/AbhaOtpStep.tsx:87 |
| M1-027 | Third resend attempted | Red banner with "Close" | "Maximum OTP resend attempts reached. Please try again after 30 mins" | Close; the "Resend OTP" link stays visible; no 30 minute lock is enforced | MOCKED | src/lib/abdm/mockService.ts:708; src/app/components/abdm/modal/AbhaNoticeBanner.tsx:51 |
| M1-028 | Wrong OTP (mock: 000000 or 999999) | Red banner | "Invalid OTP. Please enter the correct OTP." | Re-enter | MOCKED | src/lib/abdm/mockService.ts:133 |
| M1-029 | Expired OTP (mock: 888888) | Red banner; expiry is not time based | "OTP has expired. Please request a new OTP." | Resend | MOCKED | src/lib/abdm/mockService.ts:130 |
| M1-030 | Back from "Mobile for ABHA" to OTP and Verify again | Request fails because the OTP stage is used up | "This request has expired. Start again." | Go back to Aadhaar and request a new OTP | MOCKED | src/app/components/abdm/AbhaModal.tsx:1303; src/lib/abdm/mockService.ts:197 |

![M1-021](screenshots/M1-021-aadhaar-invalid.png)
*M1-021-aadhaar-invalid: covers M1-021*

![M1-022](screenshots/M1-022-aadhaar-no-mobile.png)
*M1-022-aadhaar-no-mobile: covers M1-022*

![M1-023](screenshots/M1-023-abdm-unavailable.png)
*M1-023-abdm-unavailable: covers M1-023*

![M1-024](screenshots/M1-024-otp.png)
*M1-024-otp: covers M1-024, M1-025*

![M1-026](screenshots/M1-026-otp-resend-available.png)
*M1-026-otp-resend-available: covers M1-026*

![M1-027](screenshots/M1-027-resend-limit.png)
*M1-027-resend-limit: covers M1-027*

![M1-028](screenshots/M1-028-otp-wrong.png)
*M1-028-otp-wrong: covers M1-028*

![M1-029](screenshots/M1-029-otp-expired.png)
*M1-029-otp-expired: covers M1-029*

![M1-030](screenshots/M1-030-otp-used.png)
*M1-030-otp-used: covers M1-030*

Screens shown earlier: M1-017-aadhaar.

**Statuses and transitions**

```mermaid
stateDiagram-v2
  [*] --> aadhaar_otp
  aadhaar_otp --> mobile_otp: different mobile
  aadhaar_otp --> verified: OTP accepted
  mobile_otp --> verified: OTP accepted
  login_otp --> verified: OTP accepted
  update_otp --> verified: OTP accepted
```

**Edge cases:** A page reload loses the OTP transaction. The 30 minute wait in the message is not enforced.

**Acceptance criteria**

- Given an OTP was sent, When 60 seconds pass, Then "Resend OTP" is available.
- Given two resends, When a third is tried, Then the resend-limit message is shown.

**Screenshot IDs:** M1-017-aadhaar, M1-021-aadhaar-invalid, M1-022-aadhaar-no-mobile, M1-023-abdm-unavailable, M1-024-otp, M1-026-otp-resend-available, M1-027-resend-limit, M1-028-otp-wrong, M1-029-otp-expired, M1-030-otp-used

#### Communication mobile, ABHA address and card (popup)

**Goal:** finish creation. Steps `create_mobile`, `create_mobile_otp`, `create_address`, `create_done`.

1. Confirm or change the mobile; a different number needs its own OTP.
2. Pick a suggestion or type an address, "Create ABHA address".
3. "ABHA created": "Download ABHA card", "Continue to patient form".

| Field | Type | Required | Validation | Default | Locked/editable |
| --- | --- | --- | --- | --- | --- |
| Communication mobile number | tel | yes | 10 digits starting 6-9 | profile mobile | editable |
| ABHA address ("Or type your own") | text | yes | local part 8-18, a-z 0-9, at most one "." and one "_", not first/last, ends @abdm | first suggestion | editable |

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M1-031 | Aadhaar OTP verified, new ABHA | "Mobile for ABHA" step, prefilled with the profile mobile | "This number appears on the ABHA card and profile."; "If this is not the Aadhaar linked number, we will send one more OTP to verify it." | Continue | MOCKED | src/app/components/abdm/AbhaModal.tsx:377; src/app/components/abdm/modal/AbhaMobileStep.tsx:36 |
| M1-032 | Aadhaar already has an ABHA (isNew false) and it is not linked to a record here | Blue banner on the Mobile step with "Continue" (jumps to address step) | "This account already exist" | Continue | MOCKED | src/app/components/abdm/AbhaModal.tsx:358; src/app/components/abdm/modal/AbhaNoticeBanner.tsx:95 |
| M1-033 | Communication mobile is not 10 digits starting 6-9 | Inline error | "Please enter a valid mobile number." | Correct | WORKING | src/app/components/abdm/AbhaModal.tsx:389 |
| M1-034 | Mobile differs from the Aadhaar linked mobile | Second OTP step | "OTP sent to the mobile number ending with *******003" (last 3 digits of the entered number) | Verify, or Back | MOCKED | src/lib/abdm/mockService.ts:557; src/app/components/abdm/AbhaModal.tsx:700 |
| M1-035 | Mobile equals Aadhaar mobile, or second OTP verified | "Choose ABHA address" with up to 3 suggestions, first preselected | "An easy name the patient can remember." | Pick or type | MOCKED | src/app/components/abdm/AbhaModal.tsx:406; src/lib/abdm/mockService.ts:625 |
| M1-036 | Typed address breaks a rule | Rule list shows a cross; "Create ABHA address" disabled | "8 to 18 characters with @abdm", "Letters and numbers", "Up to 1 dot and 1 underscore", "Not first or last" | Fix | WORKING | src/app/components/abdm/modal/AbhaAddressStep.tsx:27; src/app/components/abdm/AbhaModal.tsx:1350 |
| M1-037 | Address already taken (mock: taken@abdm, already.taken@abdm) | Amber banner with "Use existing" (go to Verify) and "Choose another" (clears field) | "ABHA address already exists." | Choose | MOCKED | src/lib/abdm/mockService.ts:652; src/app/components/abdm/modal/AbhaNoticeBanner.tsx:72 |
| M1-038 | Address accepted | "ABHA created" with card image, "Download ABHA card", "Continue to patient form" | "The details are ready to fill the patient form."; button "Creating..." while busy | Continue | MOCKED | src/app/components/abdm/AbhaModal.tsx:430; src/app/components/abdm/modal/AbhaCreatedStep.tsx:15 |
| M1-039 | Card image not yet available | Placeholder; "Download ABHA card" disabled | "Loading ABHA card..." | Wait | WORKING | src/app/components/abdm/modal/AbhaCreatedStep.tsx:25; src/app/components/abdm/AbhaModal.tsx:1363 |
| M1-040 | "Download ABHA card" | Downloads abha-card-sample.svg with name, ABHA number, address, date of birth only | "SAMPLE - PROTOTYPE - NOT A REAL ABHA CARD" | None | MOCKED | src/lib/abdm/mockService.ts:576 |

![M1-031](screenshots/M1-031-mobile.png)
*M1-031-mobile: covers M1-031*

![M1-032](screenshots/M1-032-aadhaar-already-has-abha.png)
*M1-032-aadhaar-already-has-abha: covers M1-032*

![M1-033](screenshots/M1-033-mobile-invalid.png)
*M1-033-mobile-invalid: covers M1-033*

![M1-034](screenshots/M1-034-mobile-otp.png)
*M1-034-mobile-otp: covers M1-034*

![M1-035](screenshots/M1-035-address.png)
*M1-035-address: covers M1-035*

![M1-036](screenshots/M1-036-address-rules.png)
*M1-036-address-rules: covers M1-036*

![M1-037](screenshots/M1-037-address-taken.png)
*M1-037-address-taken: covers M1-037*

![M1-038](screenshots/M1-038-created.png)
*M1-038-created: covers M1-038, M1-040*

**Statuses and transitions**

```mermaid
stateDiagram-v2
  create_otp --> create_mobile
  create_otp --> already_linked: ABHA on another record
  create_mobile --> create_mobile_otp: different number
  create_mobile --> create_address: same number
  create_mobile_otp --> create_address
  create_address --> create_done
```

**Edge cases:** Availability of an address is only checked on submit (mock). Address suggestions are generated locally.

**Acceptance criteria**

- Given a different mobile, When Continue is pressed, Then an OTP for that number is required.
- Given an invalid address, Then "Create ABHA address" is disabled.
- Given an existing ABHA for this Aadhaar, Then "This account already exist" is shown.

**Screenshot IDs:** M1-031-mobile, M1-032-aadhaar-already-has-abha, M1-033-mobile-invalid, M1-034-mobile-otp, M1-035-address, M1-036-address-rules, M1-037-address-taken, M1-038-created

#### Verify existing ABHA (popup)

**Goal:** fetch an existing ABHA by number, address, mobile or Aadhaar. **Entry:** "Verify ABHA" in the Add drawer, on a saved record, or "Link ABHA" in Documents. Progress: "Method", "Details", "OTP", "Confirm".

1. Choose a method. 2. Enter the identifier (Aadhaar needs consent first). 3. "Send OTP", then "Verify". 4. Confirm the profile.

| Field | Type | Required | Validation | Default | Locked/editable |
| --- | --- | --- | --- | --- | --- |
| ABHA number | text | yes | 14 digits (mock) | empty | editable |
| ABHA address | text | yes | name@domain (mock) | empty | editable |
| Mobile number | tel | yes | 10 digits starting 6-9 | empty | editable |
| Aadhaar number | numeric | yes | as above | empty | editable |
| OTP channel | radio | yes | Aadhaar or ABHA mobile | Aadhaar | editable (number, address) |

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M1-041 | Method choice | Four cards: "ABHA number", "ABHA address", "Mobile number", "Aadhaar number"; footer "Back" (new) or "Cancel" (record) | "How would the patient like to verify?" | Choose | WORKING | src/app/components/abdm/modal/AbhaVerifyMethodStep.tsx:15; src/app/components/abdm/AbhaModal.tsx:1383 |
| M1-042 | ABHA number method | Number field and channel radios "OTP to Aadhaar linked mobile" (default) / "OTP to ABHA linked mobile"; "Send OTP" disabled while empty | "Enter the 14 digit number and choose where to send the OTP." | Send OTP | MOCKED | src/app/components/abdm/modal/AbhaVerifyDetailsStep.tsx:36; src/app/components/abdm/AbhaModal.tsx:1428 |
| M1-043 | Number is not 14 digits | Red banner | "Enter the 14 digit ABHA number." | Correct | MOCKED | src/lib/abdm/mockService.ts:240 |
| M1-044 | ABHA address method, not yet searched | "Send OTP" disabled; "Search" disabled while empty | "Search first. Only the methods ABDM returns are shown."; "Searching..." | Search | MOCKED | src/app/components/abdm/modal/AbhaVerifyDetailsStep.tsx:81; src/app/components/abdm/AbhaModal.tsx:1429 |
| M1-045 | Address search succeeds | Channel radios appear (mock always returns both) | "OTP to Aadhaar linked mobile", "OTP to ABHA linked mobile" | Send OTP. Editing the address afterwards keeps the old options | MOCKED | src/app/components/abdm/AbhaModal.tsx:445; src/lib/abdm/mockService.ts:662 |
| M1-046 | Address format wrong | Red banner | "Enter an ABHA address such as name@abdm." | Correct | MOCKED | src/lib/abdm/mockService.ts:665 |
| M1-047 | Mobile method, invalid number searched | Inline error | "Please enter a valid mobile number." | Correct | MOCKED | src/lib/abdm/mockService.ts:254; src/app/components/abdm/AbhaModal.tsx:243 |
| M1-048 | Mobile search finds no ABHA (mock: 9000000099) | Amber banner with "Create ABHA" (goes to Terms) | "ABHA details not found. We did not find any ABHA number linked to this mobile number. Please use an ABHA-linked mobile number." | Create ABHA or change number | MOCKED | src/lib/abdm/mockService.ts:258; src/app/components/abdm/modal/AbhaNoticeBanner.tsx:61 |
| M1-049 | Mobile search finds profiles | Radio list: name, "XX-XXXX-XXXX-nnnn · address"; "Send OTP" disabled until one is picked; no OTP before | "Choose the patient’s profile. No OTP is sent before this." | Pick, Send OTP (no channel choice offered) | MOCKED | src/app/components/abdm/modal/AbhaVerifyDetailsStep.tsx:171; src/app/components/abdm/AbhaModal.tsx:1430 |
| M1-050 | Aadhaar method | Separate consent step with two checkboxes; "Agree and continue" disabled until both ticked; there is no decline button | "Ask the patient before using their Aadhaar to verify ABHA." | Agree, or Back | WORKING | src/app/components/abdm/AbhaModal.tsx:972; src/app/components/abdm/AbhaModal.tsx:1403 |
| M1-051 | Verification consent agreed | Consent saved with purpose "verification" (and tied to the record when linking); Aadhaar number step | "Used only for this request. MantraAssist does not save it." | Send OTP | MOCKED | src/app/components/abdm/AbhaModal.tsx:467 |
| M1-052 | Aadhaar has no ABHA (mock: 111111111115) | Amber banner with "Create ABHA" | "NO ABHA user registered with this Aadhaar Number" | Create ABHA | MOCKED | src/lib/abdm/mockService.ts:229; src/app/components/abdm/AbhaModal.tsx:232 |
| M1-053 | Number, address or mobile verification | No patient consent is asked or stored | None | None | NOT BUILT | src/app/components/abdm/AbhaModal.tsx:483; src/app/components/abdm/AbhaModal.tsx:1067 |
| M1-054 | Login OTP sent over the ABHA channel | Subtitle names the ABHA mobile (Aadhaar channel and mobile search use Aadhaar wording unless "abha" was chosen) | "OTP sent to the ABHA linked mobile number ending with *******001" | Verify | MOCKED | src/app/components/abdm/AbhaModal.tsx:701 |

![M1-042](screenshots/M1-042-verify-number.png)
*M1-042-verify-number: covers M1-042*

![M1-043](screenshots/M1-043-verify-number-invalid.png)
*M1-043-verify-number-invalid: covers M1-043*

![M1-044](screenshots/M1-044-verify-address.png)
*M1-044-verify-address: covers M1-044*

![M1-045](screenshots/M1-045-verify-address-found.png)
*M1-045-verify-address-found: covers M1-045*

![M1-046](screenshots/M1-046-verify-address-invalid.png)
*M1-046-verify-address-invalid: covers M1-046*

![M1-047](screenshots/M1-047-verify-mobile-invalid.png)
*M1-047-verify-mobile-invalid: covers M1-047*

![M1-048](screenshots/M1-048-verify-mobile-none.png)
*M1-048-verify-mobile-none: covers M1-048*

![M1-049](screenshots/M1-049-verify-mobile-list.png)
*M1-049-verify-mobile-list: covers M1-049*

![M1-050](screenshots/M1-050-verify-consent.png)
*M1-050-verify-consent: covers M1-050*

![M1-051](screenshots/M1-051-verify-aadhaar.png)
*M1-051-verify-aadhaar: covers M1-051*

![M1-052](screenshots/M1-052-verify-aadhaar-none.png)
*M1-052-verify-aadhaar-none: covers M1-052*

![M1-054](screenshots/M1-054-verify-otp-abha-channel.png)
*M1-054-verify-otp-abha-channel: covers M1-054*

Screens shown earlier: M1-007-verify-methods.

**Statuses and transitions**

```mermaid
stateDiagram-v2
  verify_method --> verify_number
  verify_method --> verify_address
  verify_method --> verify_mobile
  verify_method --> verify_consent
  verify_consent --> verify_aadhaar
  verify_number --> verify_otp
  verify_address --> verify_otp
  verify_mobile --> verify_otp
  verify_aadhaar --> verify_otp
  verify_otp --> verify_confirm
  verify_otp --> already_linked
```

**Edge cases:** On a saved record, "Create ABHA" from a no-ABHA banner runs the popup create flow, but "Continue to patient form" closes without linking the new ABHA to that record (`src/app/components/abdm/AbhaSection.tsx:247`; GAP-M1-03).

**Acceptance criteria**

- Given a mobile with two ABHAs, When searched, Then both are listed and no OTP is sent until one is chosen.
- Given Aadhaar with no ABHA, Then "Create ABHA" is offered.

**Screenshot IDs:** M1-007-verify-methods, M1-042-verify-number, M1-043-verify-number-invalid, M1-044-verify-address, M1-045-verify-address-found, M1-046-verify-address-invalid, M1-047-verify-mobile-invalid, M1-048-verify-mobile-none, M1-049-verify-mobile-list, M1-050-verify-consent, M1-051-verify-aadhaar, M1-052-verify-aadhaar-none, M1-054-verify-otp-abha-channel

#### Confirm, match, link and mobile update (popup)

**Goal:** make sure the ABHA goes to the right record, once. One ABHA number can be linked to one record per organisation, and one record to one ABHA number (`src/lib/abdm/mockService.ts:264-294`).

1. Review the profile. 2a. New patient: "Use these details", then optional match review. 2b. Saved record: "Link ABHA to this patient", optionally updating the ABHA mobile.

| Field | Type | Required | Validation | Default | Locked/editable |
| --- | --- | --- | --- | --- | --- |
| ABHA profile rows | read-only | - | - | from mock | locked |
| Update ABHA profile mobile? | Yes/No | no | none | unset | editable |

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M1-055 | OTP verified, ABHA not linked elsewhere | "ABHA verified": photo or "Photo" box; Name, ABHA number, ABHA address, Date of birth, Gender, Mobile (******nnnn), Address, District, State, Pin code; "Download ABHA card" | "Check that this is the person at the desk." | "Use these details" or "Link ABHA to this patient" | MOCKED | src/app/components/abdm/AbhaModal.tsx:510; src/app/components/abdm/modal/AbhaConfirmStep.tsx:29 |
| M1-056 | ABHA already linked to another record (verify or create) | "Patient already registered": From ABHA vs In MantraAssist; "Cancel", "Open existing patient"; consent tied to that record | "This ABHA profile is already linked to HMIS Beneficiary ID CL-nnn."; "No second record is created." | Open the record or cancel. No unlink request here | MOCKED | src/app/components/abdm/AbhaModal.tsx:269; src/app/components/abdm/AbhaModal.tsx:778; src/app/components/abdm/modal/AbhaLinkedStep.tsx:59 |
| M1-057 | "Open existing patient" from a patient record or Documents tab popup | Popup closes only; the other record does not open (no handler passed) | None | Search the ID manually | NOT BUILT | src/app/components/abdm/AbhaSection.tsx:242; src/app/components/profile/DocumentsTab.tsx:1736; src/app/components/abdm/AbhaModal.tsx:1547 |
| M1-058 | Record flow: gender or date of birth on the record differ from ABHA | Link button disabled; mobile question hidden | "The gender and date of birth in this ABHA profile differ from the patient record. This ABHA cannot be linked to this patient." (singular "differs" when one differs) | Close; correct the record | WORKING | src/app/components/abdm/AbhaModal.tsx:83; src/app/components/abdm/AbhaModal.tsx:1144; src/app/components/abdm/AbhaModal.tsx:1509 |
| M1-059 | Record flow: record mobile differs from ABHA mobile | Yellow question with "Yes" / "No"; linking is allowed without answering | "The mobile in your record differs from the ABHA profile. Update the ABHA profile mobile?" | Yes, No or just link | WORKING | src/app/components/abdm/modal/AbhaConfirmStep.tsx:69; src/app/components/abdm/AbhaModal.tsx:559 |
| M1-060 | "Yes" and ABHA was verified by address | Button becomes "Verify by ABHA number to update mobile"; popup moves to ABHA number step with number filled in | "You will verify by ABHA number first, in this window."; "To update the ABHA mobile, verify by ABHA number. The number is filled in. Choose where the OTP goes and send it." | Send OTP | MOCKED | src/app/components/abdm/AbhaModal.tsx:567; src/app/components/abdm/AbhaModal.tsx:1088 |
| M1-061 | "Link ABHA to this patient" succeeds | ABHA linked; record name, gender, date of birth overwritten; address, district, state, PIN and photo filled only if empty; overwritten values are not kept in audit | Toast "ABHA linked" | None | MOCKED | src/app/components/abdm/AbhaModal.tsx:545; src/app/components/abdm/AbhaModal.tsx:581; src/app/components/abdm/AbhaSection.tsx:256 |
| M1-062 | "Link ABHA and update mobile" | ABHA is linked first, then an OTP step "Update ABHA mobile" with "Update mobile" and no Back | "OTP sent to the new mobile number ending with *******nnn"; button "Updating..." | Enter OTP. Closing leaves the ABHA linked but the screen is not refreshed by the popup | MOCKED | src/app/components/abdm/AbhaModal.tsx:583; src/app/components/abdm/AbhaModal.tsx:596; src/app/components/abdm/AbhaModal.tsx:1480 |
| M1-063 | Record already has a different ABHA ("Verify again") | Red banner | "This patient already has a different ABHA linked." | Close | MOCKED | src/lib/abdm/mockService.ts:278 |
| M1-064 | New-patient flow: "Use these details" / "Continue to patient form" and similar records exist (same mobile, same name, or same gender and age; max 5) | "Is this an existing patient?" list with reasons "Same mobile", "Same name", "Same gender", "Same age" | "Choose the record to attach this ABHA to, or register a new patient."; "Nothing is merged for you. The ABHA is attached only to the record you choose." | "Attach ABHA to this record" or "None of these: new patient" | WORKING | src/app/components/abdm/AbhaModal.tsx:604; src/app/components/abdm/AbhaModal.tsx:1152 |
| M1-065 | Match candidate has different gender or date of birth | Its "Attach ABHA to this record" is disabled | Same mismatch sentence | Pick another or new patient | WORKING | src/app/components/abdm/AbhaModal.tsx:628; src/app/components/abdm/AbhaModal.tsx:1166 |
| M1-066 | "Attach ABHA to this record" | Links ABHA, overwrites name/gender/DOB, ties consent, closes popup and opens that record; ABHA/Aadhaar document entries are not created | None | None | MOCKED | src/app/components/abdm/AbhaModal.tsx:646; src/app/pages/ClientProfile.tsx:5604 |
| M1-067 | No similar record, or "None of these: new patient" | Popup closes and the Add drawer is prefilled (name, gender, DOB, address, district, state, PIN; phone only if empty) | None | Save | WORKING | src/app/components/abdm/AbhaModal.tsx:635; src/app/pages/ClientProfile.tsx:5590 |

![M1-055](screenshots/M1-055-abha-verified.png)
*M1-055-abha-verified: covers M1-055*

![M1-056](screenshots/M1-056-already-linked.png)
*M1-056-already-linked: covers M1-056*

![M1-058](screenshots/M1-058-gender-dob-mismatch.png)
*M1-058-gender-dob-mismatch: covers M1-058*

![M1-059](screenshots/M1-059-mobile-differs.png)
*M1-059-mobile-differs: covers M1-059*

![M1-060](screenshots/M1-060-mobile-update-via-number.png)
*M1-060-mobile-update-via-number: covers M1-060*

![M1-061](screenshots/M1-061-record-linked.png)
*M1-061-record-linked: covers M1-061, M1-077, M1-078, M1-079, M1-102*

![M1-062](screenshots/M1-062-mobile-update-otp.png)
*M1-062-mobile-update-otp: covers M1-062*

![M1-063](screenshots/M1-063-different-abha.png)
*M1-063-different-abha: covers M1-063*

![M1-064](screenshots/M1-064-match-review.png)
*M1-064-match-review: covers M1-064, M1-065, M1-066*

![M1-067](screenshots/M1-067-add-patient-prefilled.png)
*M1-067-add-patient-prefilled: covers M1-067, M1-068*

**Statuses and transitions**

```mermaid
flowchart TD
  P["Verified profile"] --> L{"Linked to another record?"}
  L -->|yes| X["Patient already registered"]
  L -->|no| R{"Saved record?"}
  R -->|yes| M{"Gender and DOB match?"}
  M -->|no| D["Link disabled"]
  M -->|yes| K["Link, optional mobile OTP"]
  R -->|no| C{"Similar records?"}
  C -->|yes| Q["Attach or new patient"]
  C -->|no| F["Prefill Add drawer"]
```

**Edge cases:** Matching reads only the active organisation's contacts.

**Acceptance criteria**

- Given an ABHA linked to CL-101, When verified for another patient, Then "Patient already registered" is shown and no second record is created.
- Given differing DOB, Then linking is disabled.

**Screenshot IDs:** M1-055-abha-verified, M1-056-already-linked, M1-058-gender-dob-mismatch, M1-059-mobile-differs, M1-060-mobile-update-via-number, M1-061-record-linked, M1-062-mobile-update-otp, M1-063-different-abha, M1-064-match-review, M1-067-add-patient-prefilled

#### Saving the new patient

**Goal:** create the record and the link. **Path:** `ClientProfile.handleSaveNewClient` (`src/app/pages/ClientProfile.tsx:1354`). Save controls: "Save Patient" footer button (after ABHA) or the "Save Contact" tick on the drawer edge.

| Field | Type | Required | Validation | Default | Locked/editable |
| --- | --- | --- | --- | --- | --- |
| Name | text | yes | non-blank | from ABHA | locked when ABHA chosen |
| Gender, Date of birth, Age | select/date/number | no | none | from ABHA | locked when ABHA chosen |
| Phone | tel | no | duplicate check | ABHA mobile if empty | editable |
| Address, District, State, Pin code | text | no | none | from ABHA | editable |

**Saved:** contact in the organisation client store (with abhaPhoto, abhaVerifyLater); link, consent and audit in `localStorage["mantra_abdm_mock_v1"]`; documents "ABHA Card"/"Aadhaar Card" in the client documents store. New contacts from this drawer get country "US" (`ClientProfile.tsx:1378`), also in Indian organisations.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M1-068 | ABHA chosen in the Add drawer | Banner and footer show verified ABHA; "Save Patient"; Name, gender, date of birth, age and ABHA fields locked; address and other fields are meant to be editable but, seen in the running app, every field stays locked until a drawer tab switch | "ABHA verified · &lt;number> · &lt;address>" (full number) | Save Patient | WORKING | src/app/pages/ClientProfile.tsx:1105; src/app/pages/ClientProfile.tsx:5514 |
| M1-069 | Save with ABHA chosen | Record ID next CL-nnn; link saved with actor "Staff"; consent tied; documents "ABHA Card" (and "Aadhaar Card" for Aadhaar methods) added; drawer moves to the new record | "Client created successfully!" | Seen in the running app: URL moves to the new record id, the drawer still shows "Save Patient", and the "ABHA Card" entry appears on Documents after the record is reopened | MOCKED | src/app/pages/ClientProfile.tsx:1377; src/app/pages/ClientProfile.tsx:1469; src/app/pages/ClientProfile.tsx:1039 |
| M1-070 | ABHA link fails during save | Error is swallowed; record is saved without the link and success is still shown | "Client created successfully!" | Verify again from the record | WORKING | src/app/pages/ClientProfile.tsx:1486 |
| M1-071 | Save with no name | Not saved | "Please enter a client name" | Enter name | WORKING | src/app/pages/ClientProfile.tsx:1356 |
| M1-072 | Phone already used by another contact | Existing duplicate phone dialog appears before saving | "Contact already exists on this phone" (existing dialog, not ABDM) | Confirm new or open existing | WORKING | src/app/pages/ClientProfile.tsx:1359 |
| M1-073 | Save after "Continue without ABHA" | Record flagged abhaVerifyLater although no ABHA exists; a Gender picked in the drawer is not saved (confirmed in the running app; the same pick is saved with ABDM off) | Record later shows "Not linked. An ABHA was created earlier: verify it to link." | Re-enter gender | WORKING | src/app/pages/ClientProfile.tsx:1392; src/app/pages/ClientProfile.tsx:1402; src/app/components/abdm/AbhaSection.tsx:216 |
| M1-074 | ABDM on: any new record id | Sequential CL-nnn that skips ids ever linked | None | None | WORKING | src/lib/abdm/patientDirectory.ts:21; src/app/pages/ClientProfile.tsx:1377 |

![M1-069](screenshots/M1-069-patient-saved-with-abha.png)
*M1-069-patient-saved-with-abha: covers M1-069*

![M1-071](screenshots/M1-071-save-without-name.png)
*M1-071-save-without-name: covers M1-071*

![M1-072](screenshots/M1-072-duplicate-phone.png)
*M1-072-duplicate-phone: covers M1-072*

![M1-073](screenshots/M1-073-record-verify-later.png)
*M1-073-record-verify-later: covers M1-073, M1-076*

Screens shown earlier: M1-067-add-patient-prefilled.

**Edge cases:** Consent given for an abandoned registration stays without a patient id.

**Acceptance criteria**

- Given an ABHA was chosen, When saved, Then the record opens with ABHA Status "Verified".
- Given "Continue without ABHA" and a chosen Gender, When saved, Then Gender should be kept (currently fails, confirmed in the running app, GAP-M1-02).

**Screenshot IDs:** M1-067-add-patient-prefilled, M1-069-patient-saved-with-abha, M1-071-save-without-name, M1-072-duplicate-phone, M1-073-record-verify-later

#### ABHA on a saved patient record

**Goal:** see, verify and maintain a patient's ABHA. **Route:** `/clients/:id`, Overview. Components: `AbhaSection.tsx` (compact row, shown in the "ABDM / ABHA Details" section and again in the drawer footer), `ClientProfile.tsx`.
**Gating:** ABDM on and category targeted. No permission check.

| Field | Type | Required | Validation | Default | Locked/editable |
| --- | --- | --- | --- | --- | --- |
| ABHA Number / Address / Status / Verified At / Card | text, file | - | - | from link | locked |
| New mobile for ABHA | numeric | yes | 10 digits | empty | editable |

**Statuses:** "Not linked", "Verify later", "Verified". There is no unlink, so "Verified" is final in the UI.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M1-075 | Record of a target category, not linked | ABHA row in the section and in the drawer footer (two copies) | "ABHA: Not linked"; "Create ABHA", "Verify ABHA" | Choose | WORKING | src/app/pages/ClientProfile.tsx:1034; src/app/components/abdm/AbhaSection.tsx:213; src/app/pages/ClientProfile.tsx:5506 |
| M1-076 | Record flagged verify later, not linked | Same row with different text; section field "ABHA Status" = "Verify later" | "Not linked. An ABHA was created earlier: verify it to link." | Verify ABHA | WORKING | src/app/components/abdm/AbhaSection.tsx:216; src/app/pages/ClientProfile.tsx:1005 |
| M1-077 | Record linked | Row shows masked number and preferred address with "Verify again", "Update mobile" | "ABHA: XX-XXXX-XXXX-0001 · asha.test@abdm" | Optional | WORKING | src/app/components/abdm/AbhaSection.tsx:146 |
| M1-078 | Record linked | "ABDM / ABHA Details" fields: ABHA Number (full, unmasked), ABHA Address, ABHA Status "Verified", ABHA Verified At, ABHA Card "ABHA card available", Address, District, State, Pin code. ABHA fields read-only | None | None | WORKING | src/app/pages/ClientProfile.tsx:1003; src/app/pages/ClientProfile.tsx:3089 |
| M1-079 | Record linked and ABDM on | Name, gender, date of birth, age cannot be edited in the profile; address fields stay editable. Lock disappears when ABDM is off | None | None | WORKING | src/app/pages/ClientProfile.tsx:1105; src/app/components/abdm/AbhaSection.tsx:17 |
| M1-080 | Record linked: Documents tab | "ABHA Card" (category "ABDM / ABHA", visible to patient) and, for Aadhaar based methods, "Aadhaar Card" (category "Identity / KYC", no file) listed | Notes "Verified via ABDM Aadhaar OTP (number not stored)" | View | MOCKED | src/app/pages/ClientProfile.tsx:1045; src/app/pages/ClientProfile.tsx:1066 |
| M1-081 | "Verify ABHA" on a record | Popup starts at method choice; footer "Cancel"; consent, mismatch and mobile rules above apply | Title "Verify existing ABHA" | Verify and link | WORKING | src/app/components/abdm/AbhaSection.tsx:242; src/app/components/abdm/AbhaModal.tsx:129 |
| M1-082 | "Verify again" on a linked record | Same popup; relinks the same ABHA; a different ABHA is rejected | "This patient already has a different ABHA linked." | Close | MOCKED | src/app/components/abdm/AbhaSection.tsx:152; src/lib/abdm/mockService.ts:277 |
| M1-083 | "Update mobile" toggled | Inline field "New mobile for ABHA" (digits only, max 10); "Send OTP" disabled until 10 | None | Send OTP | WORKING | src/app/components/abdm/AbhaSection.tsx:199 |
| M1-084 | "Send OTP" for mobile update | Inline OTP: "6 digit OTP", "Verify", "Resend in 00:59", "Resends used 0 of 2" | "OTP sent to *******nnn" | Verify | MOCKED | src/app/components/abdm/AbhaSection.tsx:183; src/app/components/abdm/OtpStep.tsx:42 |
| M1-085 | Mobile update on an address-verified link | Refused | "The ABHA mobile can be updated only after verification by ABHA number."; "Reference: mock-req-..." | Verify again by ABHA number | MOCKED | src/lib/abdm/mockService.ts:598; src/app/components/abdm/AbdmNotice.tsx:32 |
| M1-086 | Mobile update OTP accepted | ABHA profile mobile changed; audit "abha.mobile_updated"; record phone unchanged | Toast "ABHA mobile updated" | None | MOCKED | src/app/components/abdm/AbhaSection.tsx:190; src/lib/abdm/mockService.ts:614 |
| M1-087 | ABDM off or category not targeted | No ABHA row or footer on the record | None | None | WORKING | src/app/pages/ClientProfile.tsx:1034 |
| M1-088 | ABHA card view and QR on the record | Code for card preview and placeholder QR exists but no button calls it; the non-compact ABHA card layout is never rendered | (unused) "Name, gender and date of birth come from ABHA and are locked." | None | NOT BUILT | src/app/components/abdm/AbhaSection.tsx:100; src/app/components/abdm/AbhaSection.tsx:121; src/app/pages/ClientProfile.tsx:3118 |

![M1-075](screenshots/M1-075-record-not-linked.png)
*M1-075-record-not-linked: covers M1-075*

![M1-080](screenshots/M1-080-record-abha-documents.png)
*M1-080-record-abha-documents: covers M1-080*

![M1-081](screenshots/M1-081-record-verify-popup.png)
*M1-081-record-verify-popup: covers M1-081, M1-082*

![M1-083](screenshots/M1-083-record-update-mobile.png)
*M1-083-record-update-mobile: covers M1-083*

![M1-084](screenshots/M1-084-record-update-mobile-otp.png)
*M1-084-record-update-mobile-otp: covers M1-084*

![M1-085](screenshots/M1-085-record-update-mobile-refused.png)
*M1-085-record-update-mobile-refused: covers M1-085*

![M1-086](screenshots/M1-086-record-mobile-updated.png)
*M1-086-record-mobile-updated: covers M1-086*

![M1-087](screenshots/M1-087-record-abdm-off.png)
*M1-087-record-abdm-off: covers M1-087*

Screens shown earlier: M1-073-record-verify-later, M1-061-record-linked.

**Statuses and transitions**

```mermaid
stateDiagram-v2
  [*] --> NotLinked
  NotLinked --> VerifyLater: skip after creation or continue without ABHA
  NotLinked --> Verified: link
  VerifyLater --> Verified: link
```

**Edge cases:** The lock is applied by the profile and patient portal screens; other edit surfaces were not verified.

**Acceptance criteria**

- Given a linked record, Then name, gender and date of birth cannot be edited in the profile.
- Given a link verified by address, When a mobile update is requested, Then it is refused.

**Screenshot IDs:** M1-075-record-not-linked, M1-073-record-verify-later, M1-061-record-linked, M1-080-record-abha-documents, M1-081-record-verify-popup, M1-083-record-update-mobile, M1-084-record-update-mobile-otp, M1-085-record-update-mobile-refused, M1-086-record-mobile-updated, M1-087-record-abdm-off

#### "Create ABHA" side drawer on a saved record

**Goal:** create an ABHA for an existing patient. This is a second, separate implementation from the popup (`CreateAbhaDrawer.tsx`, `AbhaResult.tsx`, `OtpStep.tsx`), with different consent, labels and matching rules.

1. Consent. 2. Aadhaar. 3. OTP. 4. Mobile. 5. Address. 6. Card summary and link.

| Field | Type | Required | Validation | Default | Locked/editable |
| --- | --- | --- | --- | --- | --- |
| Patient confirms by name | text | yes | non-blank only | record name | editable |
| Aadhaar number (test numbers only) | password | yes | 12 digits | empty | editable |
| 6 digit OTP | numeric | yes | 6 digits | empty | editable |
| Mobile for ABHA messages | numeric | yes | 10 digits | profile mobile | editable |
| Or choose your own | text | if no radio | mock rule on submit | empty | editable |
| Ask an admin to unlink: reason | text | to send | non-blank | empty | editable |

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M1-089 | "Create ABHA" on a saved record | A side drawer "Create ABHA" (not the popup) with steps "1 Consent 2 Aadhaar 3 OTP 4 Mobile 5 Address" | None | Consent | WORKING | src/app/components/abdm/AbhaSection.tsx:231; src/app/components/abdm/CreateAbhaDrawer.tsx:118 |
| M1-090 | Drawer consent step | Shows placeholder text instead of consent wording; checkbox "I (&lt;user>) have explained this to the patient in a language they understand."; "Patient confirms by name" prefilled; "I agree" disabled until ticked and named | "PLACEHOLDER - NOT THE ABDM CONSENT TEXT. The approved consent wording for ABHA creation (code abha-enrollment, version 1.4) must replace this before any real use." | I agree / Patient declines | MOCKED | src/app/components/abdm/CreateAbhaDrawer.tsx:161; src/lib/abdm/sampleData.ts:26 |
| M1-091 | "Patient declines" in drawer | Declined consent saved; drawer closes | None | None | MOCKED | src/app/components/abdm/CreateAbhaDrawer.tsx:54 |
| M1-092 | Drawer Aadhaar step | Password field "Aadhaar number (test numbers only)"; value cleared when sent; "Send OTP" needs 12 digits | "Prototype: never enter a real Aadhaar number." | Send OTP | MOCKED | src/app/components/abdm/CreateAbhaDrawer.tsx:195 |
| M1-093 | Drawer OTP step, errors | Errors shown in a red notice with "Reference:"; "Continue without ABHA" closes the drawer | Same mock messages as the popup | Retry entry | MOCKED | src/app/components/abdm/CreateAbhaDrawer.tsx:309; src/app/components/abdm/AbdmNotice.tsx:10 |
| M1-094 | Drawer resend limit reached and timer 0 | Resend button hidden; alert | "Maximum OTP resend attempts reached. Please try again after 30 mins"; "Continue without ABHA" | Close | MOCKED | src/app/components/abdm/OtpStep.tsx:65 |
| M1-095 | Drawer mobile step | "Mobile for ABHA messages"; "Continue" needs 10 digits; other number needs OTP with "Use the Aadhaar mobile instead" | "A number other than the Aadhaar mobile needs its own OTP." | Continue | MOCKED | src/app/components/abdm/CreateAbhaDrawer.tsx:231; src/app/components/abdm/CreateAbhaDrawer.tsx:246 |
| M1-096 | Drawer second mobile OTP | OTP form plus "Use the Aadhaar mobile instead" | "OTP sent to *******nnn" | Verify or switch back | MOCKED | src/app/components/abdm/CreateAbhaDrawer.tsx:246 |
| M1-097 | Drawer address step | Radio suggestions, "Or choose your own", "Use this address", "Keep &lt;current address>" | If ABHA existed: "This person already has an ABHA. No new account was made." | Choose | MOCKED | src/app/components/abdm/CreateAbhaDrawer.tsx:258 |
| M1-098 | Drawer closed after OTP success | Asks before closing: "Link it now" or "Skip and verify later" (flags the record) | "ABDM has already created or opened this ABHA. Closing does not undo it. Link it now?" | Choose | WORKING | src/app/components/abdm/CreateAbhaDrawer.tsx:114; src/app/components/abdm/CreateAbhaDrawer.tsx:133; src/app/components/abdm/AbhaSection.tsx:236 |
| M1-099 | Drawer done, details differ from the record | Comparison "From ABHA" / "In our record"; checkboxes "Update our mobile from ABHA", "Update our address from ABHA"; "Yes, link" / "No, do not link". Gender and DOB mismatch is NOT blocked here | "Details differ. Same person?"; "Name, gender and date of birth are taken from ABHA." | Yes, link | MOCKED | src/app/components/abdm/AbhaResult.tsx:152; src/app/components/abdm/AbhaResult.tsx:66 |
| M1-100 | Drawer done, details match | "Link to this record"; "Download card" | "Details match this record."; "No differences found." | Link | MOCKED | src/app/components/abdm/AbhaResult.tsx:164; src/app/components/abdm/CreateAbhaDrawer.tsx:299 |
| M1-101 | "No, do not link" | Nothing linked | "Not linked. Search again, or register this person as a new patient."; "Close" | Close | WORKING | src/app/components/abdm/AbhaResult.tsx:154 |
| M1-102 | Drawer link succeeds | Link saved with replaced values in audit; record name, gender, DOB updated | Toast "ABHA linked" | None | MOCKED | src/app/components/abdm/AbhaResult.tsx:66; src/app/components/abdm/AbhaSection.tsx:88 |
| M1-103 | Drawer: ABHA belongs to another record | Alert, comparison, "Open that record", "Continue without ABHA", unlink request reason + "Send" | "This ABHA profile is already linked to HMIS Beneficiary ID CL-nnn" | Open or request unlink | MOCKED | src/app/components/abdm/AbhaResult.tsx:93 |
| M1-104 | Unlink reason sent | Request and audit "abha.unlink_requested" stored; no screen lets an admin act on it | "Unlink request recorded for an admin." | None | NEEDS BACKEND | src/app/components/abdm/AbhaResult.tsx:113; src/lib/abdm/mockService.ts:730 |
| M1-105 | Registration variant of the drawer result (possible records, "Use in registration") and Verify ABHA drawer, AbhaStep, AbdmPatientFields | Dead code: useNewPatientAbha is imported nowhere | (unused) | None | NOT BUILT | src/app/components/abdm/NewPatientAbha.tsx:12; src/app/components/abdm/VerifyAbhaDrawer.tsx:27; src/app/components/abdm/AbhaResult.tsx:191 |
| M1-106 | Old Add Contact modal and pre-drawer ABHA popup in Clients page | Dead code: their open flags are never set to true | (unused) | None | NOT BUILT | src/app/pages/Clients.tsx:3580; src/app/pages/Clients.tsx:5290 |

![M1-089](screenshots/M1-089-drawer-consent.png)
*M1-089-drawer-consent: covers M1-089, M1-090*

![M1-092](screenshots/M1-092-drawer-aadhaar.png)
*M1-092-drawer-aadhaar: covers M1-092*

![M1-093](screenshots/M1-093-drawer-otp-error.png)
*M1-093-drawer-otp-error: covers M1-093*

![M1-094](screenshots/M1-094-drawer-resend-limit.png)
*M1-094-drawer-resend-limit: covers M1-094*

![M1-095](screenshots/M1-095-drawer-mobile.png)
*M1-095-drawer-mobile: covers M1-095*

![M1-096](screenshots/M1-096-drawer-mobile-otp.png)
*M1-096-drawer-mobile-otp: covers M1-096*

![M1-097](screenshots/M1-097-drawer-address.png)
*M1-097-drawer-address: covers M1-097*

![M1-098](screenshots/M1-098-drawer-close-after-create.png)
*M1-098-drawer-close-after-create: covers M1-098*

![M1-099](screenshots/M1-099-drawer-details-differ.png)
*M1-099-drawer-details-differ: covers M1-099*

![M1-100](screenshots/M1-100-drawer-details-match.png)
*M1-100-drawer-details-match: covers M1-100*

![M1-101](screenshots/M1-101-drawer-not-linked.png)
*M1-101-drawer-not-linked: covers M1-101*

![M1-103](screenshots/M1-103-drawer-abha-owned.png)
*M1-103-drawer-abha-owned: covers M1-103*

![M1-104](screenshots/M1-104-drawer-unlink-recorded.png)
*M1-104-drawer-unlink-recorded: covers M1-104*

Screens shown earlier: M1-061-record-linked.

**Edge cases:** The last two rows of the table below list dead code related to these screens.

**Acceptance criteria**

- Given OTP succeeded, When the drawer is closed, Then "Link it now" and "Skip and verify later" are offered.
- Given the ABHA belongs to another record, Then linking is not possible and an unlink reason can be sent.

**Screenshot IDs:** M1-089-drawer-consent, M1-092-drawer-aadhaar, M1-093-drawer-otp-error, M1-094-drawer-resend-limit, M1-095-drawer-mobile, M1-096-drawer-mobile-otp, M1-097-drawer-address, M1-098-drawer-close-after-create, M1-099-drawer-details-differ, M1-100-drawer-details-match, M1-101-drawer-not-linked, M1-061-record-linked, M1-103-drawer-abha-owned, M1-104-drawer-unlink-recorded

#### Linking from the Documents tab

**Entry:** record > Documents > external records sub-tab, "Link ABHA" (the gate and banner are M3; only the ABHA link is covered here). Component `DocumentsTab.tsx:1736` reuses the popup verify flow.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M1-107 | Documents tab, external sub-tab, patient has no ABHA (HIU gate reason "no_abha") | "Link ABHA" button opens the popup at method choice (banner text owned by M3) | "Link ABHA" | Verify and link | WORKING | src/app/components/profile/DocumentsTab.tsx:1233; src/app/components/profile/DocumentsTab.tsx:1736 |
| M1-108 | Linking from the Documents tab | Record gender and date of birth are not passed, so no mismatch block and no mobile update question | None | None | WORKING | src/app/components/profile/DocumentsTab.tsx:1742 |

![M1-107](screenshots/M1-107-documents-link-abha.png)
*M1-107-documents-link-abha: covers M1-107*

![M1-108](screenshots/M1-108-documents-link-no-mismatch-check.png)
*M1-108-documents-link-no-mismatch-check: covers M1-108*

**Edge cases:** The ABHA card / Aadhaar card document entries are only synced by the profile's own link handlers.

**Acceptance criteria**

- Given a patient without ABHA, When "Link ABHA" completes, Then the Documents tab reads the new address.

**Screenshot IDs:** M1-107-documents-link-abha, M1-108-documents-link-no-mismatch-check

#### Patient portal ABHA (view only)

**Goal / user:** the patient sees their ABHA. **Route:** `/patient/profile` (`PatientProfileScreen.tsx:313`, `PortalAbhaSection.tsx`). **Gating:** ABDM on for the active organisation; no category check.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M1-109 | ABDM on, portal profile, linked | Card "ABHA (view only)": Number (masked), Address, Verified; "View card" / "Hide card" | "To correct these details, ask the clinic." | View card | WORKING | src/app/components/abdm/PortalAbhaSection.tsx:19 |
| M1-110 | "View card" | Sample card image shown | alt "Sample ABHA card" | Hide card | MOCKED | src/app/components/abdm/PortalAbhaSection.tsx:30 |
| M1-111 | Portal, not linked | Text only; no create, link or unlink | "No ABHA is linked to your record." | None | WORKING | src/app/components/abdm/PortalAbhaSection.tsx:33 |
| M1-112 | Portal, linked | Name and date of birth read-only, Gender disabled; save keeps record values | None | None | WORKING | src/app/pages/patient/PatientProfileScreen.tsx:132; src/app/pages/patient/PatientProfileScreen.tsx:328; src/app/pages/patient/PatientProfileScreen.tsx:384 |
| M1-113 | Portal, ABDM off | No ABHA card | None | None | WORKING | src/app/pages/patient/PatientProfileScreen.tsx:313 |

![M1-109](screenshots/M1-109-portal-linked.png)
*M1-109-portal-linked: covers M1-109, M1-112*

![M1-110](screenshots/M1-110-portal-card.png)
*M1-110-portal-card: covers M1-110*

![M1-111](screenshots/M1-111-portal-not-linked.png)
*M1-111-portal-not-linked: covers M1-111*

![M1-113](screenshots/M1-113-portal-abdm-off.png)
*M1-113-portal-abdm-off: covers M1-113*

**Edge cases:** The card is the mock sample image.

**Acceptance criteria**

- Given a linked patient, Then name, DOB and gender cannot be changed in the portal.

**Screenshot IDs:** M1-109-portal-linked, M1-110-portal-card, M1-111-portal-not-linked, M1-113-portal-abdm-off

#### Scan and Share and token queue (NOT BUILT in the running app)

**Intended goal:** patient scans a counter QR with an ABHA app; reception gets a token. **What exists:** counters and mock QR images (GEN chapter), a matching library (`src/lib/abdm/shareProcessor.ts`, `mockService.receiveScan`) with unit tests (not run for this PRD), a Queue page file (`src/app/pages/AbdmQueue.tsx`) and a simulator. **What is missing:** `src/app/routes.tsx` has no queue route, nothing imports `AbdmQueue`, `Sidebar.tsx` only adds an unused `ListOrdered` import, the config drawer never opens its simulator, and no app code calls `receiveScan`. Commit history shows the queue was added (0d4cb1c1) and is absent after 23cc1925. None of the rows below is product behaviour today.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M1-114 | Staff looks for the token queue | No route, sidebar item or import exists for the Queue page; /queue does not render it | None | None | NOT BUILT | src/app/routes.tsx; src/app/pages/AbdmQueue.tsx:17; src/app/components/layout/Sidebar.tsx:65 |
| M1-115 | Patient scans a counter QR | No app code calls receiveScan; no patient, visit, token or encounter is created. The counter QR encodes plain text "MOCK ABDM QR - facility ... center ... counter ..." | None | Register at the desk | NOT BUILT | src/lib/abdm/mockService.ts:751; src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:483 |
| M1-116 | Scan simulator | Both entry points are unreachable: the Queue page is not mounted and setSimCounter is never given a counter | (unused) | None | NOT BUILT | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:286; src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1375; src/app/pages/AbdmQueue.tsx:98 |
| M1-117 | Library: patient does not consent | Outcome consent_declined; nothing created | None | Register manually | NOT BUILT | src/lib/abdm/shareProcessor.ts:245 |
| M1-118 | Library: share fails or times out | Outcome share_failed; audit "hip.share.error:&lt;code>" | "ABDM share timed out after 30s. No partial data saved; register manually." | Register manually | NOT BUILT | src/lib/abdm/shareProcessor.ts:260 |
| M1-119 | Library: same identity or request at same counter, token not done or expired | Existing token returned | None | None | NOT BUILT | src/lib/abdm/shareProcessor.ts:294 |
| M1-120 | Library: ABHA matches one link and name, gender, DOB agree | Reuse patient (add new ABHA address); token "existing" | None | None | NOT BUILT | src/lib/abdm/shareProcessor.ts:170; src/lib/abdm/shareProcessor.ts:179 |
| M1-121 | Library: conflicting or name/mobile-only match, or several links | Token "check"; no visit until staff resolve | None | "Same person" / "New patient" | NOT BUILT | src/lib/abdm/shareProcessor.ts:189; src/lib/abdm/shareProcessor.ts:335 |
| M1-122 | Library: no match | Patient created (source "ABHA Scan and Share") and linked, method "scan" | None | None | NOT BUILT | src/lib/abdm/shareProcessor.ts:365; src/lib/abdm/patientDirectory.ts:41; src/lib/abdm/mockService.ts:834 |
| M1-123 | Library: token issued | Number = max for location+counter today + 1; valid 60 minutes; expired tokens read as "expired" | None | None | NOT BUILT | src/lib/abdm/shareProcessor.ts:330; src/lib/abdm/shareProcessor.ts:17; src/lib/abdm/mockService.ts:748 |
| M1-124 | Library: visit attach on share | Attach appointment, create "Walk-in OPD Visit", or ask for selection; encounter "ABHA Scan & Share" created | None | None | NOT BUILT | src/lib/abdm/mockService.ts:891 |
| M1-125 | Queue page code (unmounted): empty, filters, actions | "No one in the queue yet."; "Call" only when Waiting; "Done" unless Done/Expired; "Review" for Check rows | "Token &lt;n>: is this the same person?"; "Not sent to patient app" | None | NOT BUILT | src/app/pages/AbdmQueue.tsx:52; src/app/pages/AbdmQueue.tsx:115; src/app/pages/AbdmQueue.tsx:145 |
| M1-126 | Token expired and Call/Done/resolve attempted (library) | Rejected | "This token has expired. Ask the patient to scan the QR again." | Scan again | NOT BUILT | src/lib/abdm/mockService.ts:957; src/lib/abdm/mockService.ts:971 |

**Statuses and transitions**

```mermaid
stateDiagram-v2
  [*] --> waiting
  waiting --> called: Call
  waiting --> done: Done
  called --> done: Done
  waiting --> expired: 60 minutes
  called --> expired: 60 minutes
```

**Edge cases:** docs/abdm/PROTOTYPE.md and M1-test-report.md still describe /queue; they are stale.

**Acceptance criteria**

- Given a patient scans a counter QR, Then a token valid 60 minutes is issued and shown to reception. **Not met.**

**Screenshot IDs:** none (not reachable or no visible change)

#### Form submissions stamp (change to existing screens)

Small data change in `WebForms.tsx`, `WebFormsTest.tsx`, `taskFormsStore.ts`, used by M2 record sharing. No visible change.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M1-127 | Staff submits a web form for a contact | Submission stamped submittedByRole "staff" and the mapped ABDM record type (mapping is M2) | None | None | WORKING | src/app/pages/WebForms.tsx:1233; src/lib/taskFormsStore.ts:40 |
| M1-128 | Patient-filled form (form test page) | Stamped submittedByRole "patient"; no record type | None | None | WORKING | src/app/pages/WebFormsTest.tsx:579 |

**Edge cases:** See M2.

**Acceptance criteria**

- Given a patient-filled form, Then no ABDM record type is stamped.

**Screenshot IDs:** none (not reachable or no visible change)

#### Data saved (all M1 features)

| Data | Where | Written by |
|---|---|---|
| Consent (code, version, language, staff, patient name, flags, purpose) | `localStorage["mantra_abdm_mock_v1"][orgId].consents` | `mockService.ts:504` |
| ABHA link with full profile | `...[orgId].links` | `mockService.ts:280` |
| Audit: `abha.consent`, `abha.link.<method>`, `abha.mobile_updated`, `abha.unlink_requested` | `...[orgId].audit` | `mockService.ts:188,291,621,735` |
| Unlink requests | `...[orgId].unlinkRequests` | `mockService.ts:734` |
| Patient demographics, abhaPhoto, abhaVerifyLater | organisation client store | `ClientProfile.tsx:1377` |
| "ABHA Card", "Aadhaar Card" document entries | client documents store | `ClientProfile.tsx:1045,1066` |
| OTP transactions | memory only | `mockService.ts:168` |

**Never stored:** Aadhaar number, OTP.

---

### M2: ABHA linking (Health Information Provider)

**What M2 is today.** The frontend lets an organization choose which appointment workflows and document templates count as ABHA records, then marks each generated document with a link status. Linking is a local computation in the browser (`src/lib/abdm/m2Linking.ts:211`). No ABDM gateway, care context, FHIR bundle or SMS exists. Read every "Linked" badge as MOCKED.

**Read first (Critical).** Only one screen path can reach "Linked": generating or downloading a document from the Documents tab of a process record that resolves an appointment. The patient profile, appointment, invoice and payment Documents tabs pass no appointment, and uploads can never be linked (M2-040 to M2-042, M2-061).

**Checked in the running app (development build, Demo Mantra Care):** generating "Clinical Consultation & Session Notes" from a process record with no appointment field, for a patient whose encounter pointed to an appointment, saved the document as "linked" under "OPD visit, <date>, 10:00" (M2-037, M2-071). The badge screenshot under "ABHA column" uses seeded sample rows to show all states side by side.

#### Appointment workflow selection

- **Goal and user:** an administrator chooses which appointment workflows are eligible for ABHA linking.
- **Entry point:** Settings > Integrations (`/settings/integrations`) > ABDM configuration drawer > "General" tab > "Appointment Workflow". Component: `AbdmConfigDrawer` (`src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1220`).
- **Preconditions and gating:** access to the ABDM configuration drawer (see the GEN chapter). No M2-specific permission.

**Flow**
1. User opens the selector. The system lists the organization's appointment workflows.
2. User ticks workflows. Each tick is saved at once under the organization ID.

**Fields**

| Name | Type | Required | Validation | Default | Editable |
|---|---|---|---|---|---|
| Appointment Workflow | multi-select | No (but nothing links without it) | IDs de-duplicated | none selected | editable |

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M2-001 | No workflow has been chosen for the organization (default) | No appointment is eligible for ABHA linking. The control reads the placeholder | "Select appointment workflow" | Select one or more workflows | WORKING | `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1220`, `src/lib/abdm/recordTypesMapping.ts:268` |
| M2-002 | User ticks or unticks a workflow | Saved immediately to local storage; no Save button, no toast. Button shows the count | "1 workflow selected" / "N workflows selected" | None | WORKING | `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:188`, `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1230`, `src/lib/abdm/recordTypesMapping.ts:281` |
| M2-003 | The filtered appointment workflow list is empty | Menu shows an empty line | "No appointment workflows found." | Not verified whether reachable: a default "Appointment Flow" process is seeded | WORKING | `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1238` |
| M2-004 | Menu is opened | Lists only processes with entity type appointment, not hidden (`permissions.canHide !== false`) and matching the active organization | (workflow names) | Tick a workflow | WORKING | `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:173` |

![M2-001](screenshots/M2-001-appt-workflow-select.png)
*Appointment Workflow selector open: M2-001, M2-002, M2-004*

**Data saved:** `mantra_abdm_appointment_workflows_v1` = `{ orgId: [processId] }` (`src/lib/abdm/recordTypesMapping.ts:281`). No audit event.

**Edge cases:** an appointment with no `processId` is treated as `process-appointment-default`; a workflow also matches by name (`src/lib/abdm/m2Linking.ts:238`).

**Acceptance criteria**
- Given no workflow is selected, When an eligible template is generated for an appointment, Then the badge reads "Not eligible · Workflow not selected".
- Given I tick one workflow, Then the control reads "1 workflow selected" and stays so after reload.

**Screenshot IDs:** M2-001

#### Records Shared tab (template mapping)

- **Goal and user:** an administrator reviews, re-categorises or unlinks templates shared to ABHA.
- **Entry point:** ABDM configuration drawer > "Records Shared". Component: `AbdmRecordsSharedSection`.
- **Preconditions and gating:** ABDM on and India organization (`AbdmConfigDrawer.tsx:1059`).

**Flow**
1. User opens the tab. The system prunes missing templates and lists linked ones.
2. User filters or searches.
3. User chooses "Edit" (modal) or "Unlink" (immediate).

**Fields ("Link Template to ABHA" modal)**

| Name | Type | Required | Validation | Default | Editable |
|---|---|---|---|---|---|
| Entity | dropdown: "Contact / Client", "Process / Workflow", "Appointment", "Invoice", "Claim" | Yes | — | first entity of the row's template | editable |
| Document Template | dropdown filtered by entity | Yes ("Link Template" disabled without it) | "Select a document template first." (unreachable, button is disabled) | row's template; changing entity selects that entity's first template | editable |
| ABHA Category | dropdown of 8 record types | Yes | — | row's category ("Prescription" initial) | editable |

**Record types:** Prescription, OP consultation, Diagnostic report, Discharge summary, Immunization record, Health document, Wellness record, Invoice (`recordTypesMapping.ts:18`).

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M2-005 | ABDM is on and the organization is India | Tab "Records Shared" is shown in the ABDM configuration drawer. Otherwise the tab is absent | "Records Shared" | Open the tab | WORKING | `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1059`, `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1313` |
| M2-006 | Tab is open | Shows the description line. The "created afterwards" part is not enforced (see GAP-M2-12) | "Link document templates to ABHA record categories. Changes apply only to appointments and documents created afterwards." | Review mappings | WORKING | `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:277` |
| M2-007 | There are no document templates | Dashed empty box. Unreachable today: built-in templates are always merged back in | "No document templates yet" / "Create a document template first, then link it to an ABHA category here." | Not reachable | WORKING | `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:281`, `src/lib/documentTemplatesStore.ts:787` |
| M2-008 | Templates exist but none is linked | Empty table | "No document templates linked to ABHA yet. Enable 'Link with ABHA' in a template's Advance Settings." | Edit a template and turn on Link with ABHA | WORKING | `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:350` |
| M2-009 | At least one template is linked | Table with columns "Document Template", "Entity", "ABHA Category". "Current category: X" appears under a name when the template category differs from the mapped one | "Current category: {category}" | Row actions "Edit", "Unlink" | WORKING | `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:194`, `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:202` |
| M2-010 | User filters by category or searches | Dropdown "All Categories" + 8 record types with counts; search matches template name, category or entity. No match shows the same empty text as M2-008 | "Search linked document templates..." | Clear the filter | WORKING | `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:123`, `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:290` |
| M2-011 | User chooses "Edit" on a row | Modal opens pre-filled with the first entity of the template, the template and its category | "Link Template to ABHA" | Change and press "Link Template", or "Cancel" | WORKING | `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:154`, `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:355` |
| M2-012 | The template selected in the modal is already linked | Warning under the template picker | "Currently linked to {category} — linking will change its ABHA category." | Confirm or cancel | WORKING | `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:467` |
| M2-013 | The chosen entity has no templates | Dashed box; "Link Template" disabled. Unreachable today: built-in templates cover all five entities | "No document templates available for this entity." | Pick another entity | WORKING | `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:419`, `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:368` |
| M2-014 | "Link Template" is pressed | Template is moved to the chosen category, the template record's own category is overwritten with it, modal closes | "Linked \"{template name}\" to {category}" | None | WORKING | `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:165` |
| M2-015 | "Unlink" is chosen | Mapping removed immediately, no confirmation. The template keeps the category that linking gave it | "Unlinked template from ABHA" | Re-link from the template drawer | WORKING | `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:185` |
| M2-016 | A mapped template no longer exists | Its key is pruned from the mapping when this tab is opened or templates change | (none) | None | WORKING | `src/lib/abdm/recordTypesMapping.ts:128`, `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:106` |
| M2-017 | User wants to link an unlinked template from this tab | There is no add button; the modal is reachable only from a row's "Edit" | (none) | Use the template drawer (M2-019, M2-020) | NOT BUILT | `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:247`, `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:289` |

![M2-005](screenshots/M2-005-records-shared-linked.png)
*Records Shared tab with linked templates: M2-005, M2-006, M2-009, M2-017*

![M2-008](screenshots/M2-008-records-shared-empty.png)
*Records Shared tab, nothing linked: M2-008, M2-010*

![M2-011](screenshots/M2-011-link-template-modal.png)
*Link Template to ABHA modal: M2-011, M2-012*

![M2-014](screenshots/M2-014-template-linked-toast.png)
*Template linked toast: M2-014*

![M2-015](screenshots/M2-015-template-unlinked-toast.png)
*Template unlinked toast: M2-015*

**Data saved:** `mantra_abdm_record_mapping_v1` = `{ orgId: { recordType: ["doc:<templateId>"] } }`; the template's `category` is also rewritten in `sessionStorage.clientDocumentTemplates`. No audit event.

**Edge cases:** templates live in session storage while the mapping lives in local storage, so a custom template disappears in a new browser session and its mapping is pruned.

**Acceptance criteria**
- Given a linked template, When I choose "Unlink", Then the row disappears and I see "Unlinked template from ABHA".
- Given a template linked to Prescription, When I edit it to Invoice and press "Link Template", Then it appears under Invoice only.

**Screenshot IDs:** M2-005, M2-008, M2-011, M2-014, M2-015

#### Link with ABHA on a document template

- **Goal and user:** a template author marks a template as an ABHA record type.
- **Entry point:** Documents tab > "Upload / Generate Document" > "+ Create New Template" or "Edit Template" > "Advance Settings". The drawer title reads "Add Document Template" in both cases. Component: `AddDocumentTemplateDrawer` (also used by the generate drawer and the platform admin templates page).
- **Preconditions and gating:** ABDM on for the active organization.

**Flow**
1. User opens "Advance Settings".
2. User turns on "Link with ABHA"; the system shows "ABHA Category" and sets the template category to it.
3. User saves; the system saves the template and the mapping.

**Fields**

| Name | Type | Required | Validation | Default | Editable |
|---|---|---|---|---|---|
| Link with ABHA | switch | No | — | off (new), mapped state (edit) | editable |
| ABHA Category | select, 8 record types | When switch on | — | matching current category, else "Prescription" | editable |

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M2-018 | ABDM is off | No "Link with ABHA" block in "Advance Settings"; saving does not touch the mapping | (none) | None | WORKING | `src/app/components/profile/AddDocumentTemplateDrawer.tsx:1595`, `src/app/components/profile/AddDocumentTemplateDrawer.tsx:842` |
| M2-019 | ABDM is on; drawer opened | Block shown. Toggle off for a new template; on, with its category, for a mapped template | "Link with ABHA" / "Map this template to an ABDM Health Information category (updates template category)." | Toggle | WORKING | `src/app/components/profile/AddDocumentTemplateDrawer.tsx:463`, `src/app/components/profile/AddDocumentTemplateDrawer.tsx:1595` |
| M2-020 | Toggle is turned on | "ABHA Category" select appears. Default = current template category if it equals a record type, else the last value (initially "Prescription") | "ABHA Category" | Choose category | WORKING | `src/app/components/profile/AddDocumentTemplateDrawer.tsx:1606`, `src/app/components/profile/AddDocumentTemplateDrawer.tsx:1634` |
| M2-021 | Template saved with toggle on | Template category = record type; mapping saved for the active organization | "Document Template \"{name}\" saved!"; from the patient Documents tab a second toast "Template \"{name}\" updated successfully!" (new template: "Template \"{name}\" created and added to templates!") sits on top of it | Drawer closes | WORKING | `src/app/components/profile/DocumentsTab.tsx:1813`, `src/app/components/profile/AddDocumentTemplateDrawer.tsx:822`, `src/app/components/profile/AddDocumentTemplateDrawer.tsx:842` |
| M2-022 | Template saved with toggle off (ABDM on) | Template removed from every record type; its category is left as it is | "Document Template \"{name}\" saved!"; from the patient Documents tab a second toast "Template \"{name}\" updated successfully!" (new template: "Template \"{name}\" created and added to templates!") sits on top of it | Drawer closes | WORKING | `src/app/components/profile/DocumentsTab.tsx:1813`, `src/app/components/profile/AddDocumentTemplateDrawer.tsx:844` |
| M2-023 | Template is assigned to a second record type | It is removed from the previous one: one template has at most one category | (none) | None | WORKING | `src/lib/abdm/recordTypesMapping.ts:243` |
| M2-024 | Template categories are listed | When ABDM is enabled the 8 record types are added to the category list. "Prescription" is no longer a default category and a new template now defaults to "General" (applies to all organizations) | (category names) | Pick a category | WORKING | `src/lib/documentTemplatesStore.ts:33`, `src/lib/documentTemplatesStore.ts:881`, `src/app/components/profile/AddDocumentTemplateDrawer.tsx:435` |

![M2-018](screenshots/M2-018-template-settings-abdm-off.png)
*Template Advance Settings, ABDM off: M2-018*

![M2-019](screenshots/M2-019-template-link-off.png)
*Template Advance Settings, toggle off: M2-019*

![M2-020](screenshots/M2-020-template-link-on.png)
*Template Advance Settings, toggle on: M2-020*

![M2-024](screenshots/M2-024-template-category-list.png)
*Template category list with record types: M2-024*

![M2-021](screenshots/M2-021-template-saved-toast.png)
*Template saved, both toasts: M2-021*

**Data saved:** as in Records Shared.

**Edge cases:** while the switch is on, the saved category is the ABHA category even if the Category field was changed afterwards. Forms cannot be mapped.

**Acceptance criteria**
- Given ABDM is off, Then no "Link with ABHA" block is shown.
- Given ABDM is on, When I save with the switch on and "Invoice", Then the template category is "Invoice" and it is listed under Records Shared.

**Screenshot IDs:** M2-018, M2-019, M2-020, M2-024, M2-021

#### Eligibility and linking

- **Goal and user:** decide, per document, whether it is shared to the patient's ABHA. No user action; it runs on generate, download and upload.
- **Entry point:** `linkDocumentToAbha` (`src/lib/abdm/m2Linking.ts:211`).
- **Preconditions, in order:** not patient-filled; appointment present; appointment workflow selected; template mapped (or upload with "Link with ABHA" and a record type); ABHA address, else 10-digit mobile.

**Flow**
1. The system evaluates the checks in the order above and stops at the first failure.
2. With an ABHA address it applies the simulated gateway outcome.
3. On success it creates or extends the one visit for that appointment.

**Fields:** none entered by the user.

**Statuses**

```mermaid
flowchart TD
  A["Document generated, downloaded or uploaded"] --> B{"Appointment?"}
  B -- no --> N["not_eligible"]
  B -- yes --> C{"Workflow selected?"}
  C -- no --> N
  C -- yes --> D{"Template mapped or upload toggle on?"}
  D -- no --> N
  D -- yes --> E{"ABHA address?"}
  E -- "no, mobile 10+ digits" --> S["sms_sent"]
  E -- "no, no mobile" --> N
  E -- yes --> F{"Outcome"}
  F -- success --> L["linked"]
  F -- failure --> X["failed"]
  F -- "no confirmation" --> W["waiting"]
```

No status changes by itself. A status is replaced only when the same document is saved again through the generate drawer.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M2-025 | No appointment is passed to the check | Status not eligible | "Not eligible · No appointment" | No action on screen | WORKING | `src/lib/abdm/m2Linking.ts:222`, `src/app/components/profile/DocumentsTab.tsx:1479` |
| M2-026 | Appointment's workflow is not selected (matched by ID or by name) | Status not eligible | "Not eligible · Workflow not selected" | Select the workflow (M2-002), then generate or download again | WORKING | `src/lib/abdm/m2Linking.ts:231` |
| M2-027 | Template not mapped, upload has "Link with ABHA" off, or category is not a record type | Status not eligible | "Not eligible · Template not mapped" | Map the template, then generate or download again | WORKING | `src/lib/abdm/m2Linking.ts:258` |
| M2-028 | Patient has no ABHA address but phone has 10+ digits | Status "sms_sent". No SMS is sent | "SMS sent" | No follow-up in the app | MOCKED | `src/lib/abdm/m2Linking.ts:282` |
| M2-029 | Patient has neither ABHA address nor 10-digit phone | Status not eligible | "Not eligible · No ABHA or mobile" | Link ABHA or add a phone number | WORKING | `src/lib/abdm/m2Linking.ts:290` |
| M2-030 | All checks pass (simulated outcome success) | Visit created, keyed by appointment ID, named "OPD visit, &lt;date>, &lt;time>" (time defaults to 09:00); badge green | "Linked · {record type}" (hover: visit name · record type) | None | MOCKED | `src/lib/abdm/m2Linking.ts:100`, `src/lib/abdm/m2Linking.ts:340`, `src/app/components/profile/DocumentsTab.tsx:1487` |
| M2-031 | Another eligible document for an appointment that already has a visit (including a re-evaluation of the same document) | Added to the same visit; flagged as record update | Hover text adds "Record update" | None | MOCKED | `src/lib/abdm/m2Linking.ts:322` |
| M2-032 | Gateway rejects the link (simulation only) | Status failed; no visit entry | "Failed" (hover: "ABDM gateway rejected care-context link (simulated failure).") | No retry control (M2-034) | MOCKED | `src/lib/abdm/m2Linking.ts:299`, `src/app/components/profile/DocumentsTab.tsx:1515` |
| M2-033 | No confirmation from gateway (simulation only) | Status waiting; it never changes afterwards | "Waiting" | None | MOCKED | `src/lib/abdm/m2Linking.ts:307` |
| M2-034 | A link has failed or is waiting | There is no retry, refresh or unlink action. Only generating/downloading the same document again re-runs the check | (none) | Download the document again from the same open drawer | NOT BUILT | `src/app/components/profile/DocumentsTab.tsx:1605`, `src/app/components/profile/GenerateDocumentDrawer.tsx:1030` |
| M2-035 | A patient-filled form is submitted | Never linked: no linking call exists for forms. The engine has a patient-filled guard that no screen uses | (none) | None | WORKING | `src/lib/abdm/m2Linking.ts:213`, `src/app/components/profile/GenerateDocumentDrawer.tsx:814` |
| M2-036 | Facility not HIP-linked, ABDM off, non-India, or no patient consent | The engine checks none of these; only appointment, workflow, template/toggle and ABHA/mobile | (none) | None | NEEDS BACKEND | `src/lib/abdm/m2Linking.ts:211` |
| M2-078 | Records should be linked to ABHA at the gateway (link token, care context, notify) | No gateway call exists; "Linked" is a local flag | (none) | Build backend | NEEDS BACKEND | `src/lib/abdm/m2Linking.ts:315` |
| M2-079 | Patient discovers this facility from a PHR app and links records | No discovery, matching or OTP handling | (none) | Build backend and UI | NOT BUILT | `src/lib/abdm/gateway.ts:1` |
| M2-080 | ABDM requests a linked record (consent + data transfer) | No FHIR bundle, encryption or push | (none) | Build backend | NOT BUILT | `src/lib/abdm/gateway.ts:1` |
| M2-081 | Patient without ABHA address should receive a deep-link SMS | Only the "SMS sent" label is set | "SMS sent" | Build backend | NEEDS BACKEND | `src/lib/abdm/m2Linking.ts:283` |

The ABHA badges are shown in the screenshot under "ABHA column on Documents tables".

**Data saved:** on the document (`clientSavedDocuments`): `abdmEligible, abdmIneligibleReason, abdmRecordType, abdmLinkStatus, abdmLinkError, abdmVisitId, abdmVisitName, abdmRecordUpdate`; visits in `mantra_abdm_m2_visits_v1`. **Never stored:** clinical content in the visit name; link tokens or care contexts (none exist). No audit event is recorded for linking.

**Edge cases:** cancelled appointments are not excluded; the visit is not checked against the patient ID.

**Acceptance criteria**
- Given a selected workflow, a mapped template, an appointment and an ABHA address, When I generate from a process record, Then the badge reads "Linked · {record type}".
- Given a second eligible document for the same appointment, Then it joins the same visit.
- Given no ABHA address and a 10-digit phone, Then the badge reads "SMS sent" and no message is sent.

**Screenshot IDs:** none

#### Generate a document and link it

- **Goal and user:** staff produce a document from a template; eligible ones are marked for ABHA.
- **Entry point:** Documents tab > "Upload / Generate Document" > category > template name. Component: `GenerateDocumentDrawer` ("Generate Document from Template").
- **Preconditions and gating:** none for generating. Linking needs the checks above.

**Flow**
1. User picks a template. The system fills fields, saves a document row and runs the link check.
2. User edits field values (saved to the row, link not re-run).
3. User downloads PDF or DOCX; the link check runs again.

**Fields:** template field values are the existing document generator's; M2 adds no user field.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M2-037 | User picks a template in the generate drawer | A document row is saved at once and the link check runs, before any review | "Document entry created in table from \"{template}\"!" | Edit fields, print or download | MOCKED | `src/app/components/profile/GenerateDocumentDrawer.tsx:759`, `src/app/components/profile/GenerateDocumentDrawer.tsx:864` |
| M2-038 | User downloads PDF or DOCX | Same document ID is saved again and the link check re-runs | "Downloaded \"{file}.pdf\" & saved!" / "Downloaded \"{file}.docx\" & saved!"; on error "Failed to generate document file." | None | MOCKED | `src/app/components/profile/GenerateDocumentDrawer.tsx:1001`, `src/app/components/profile/GenerateDocumentDrawer.tsx:1164`, `src/app/components/profile/GenerateDocumentDrawer.tsx:1169` |
| M2-039 | Generated from a process record that resolves an appointment | Appointment date, time and workflow are used; this is the only UI path that can reach "Linked" | (badge per M2-025..033) | None | MOCKED | `src/app/components/deals/ProcessDetailDrawer.tsx:1483`, `src/app/components/profile/GenerateDocumentDrawer.tsx:809` |
| M2-040 | Generated from the patient profile Documents tab | No appointment is passed | "Not eligible · No appointment" | None | NOT BUILT | `src/app/pages/ClientProfile.tsx:4568`, `src/app/components/profile/GenerateDocumentDrawer.tsx:809` |
| M2-041 | Generated or uploaded from the appointment drawer Documents tab | The tab is not given the appointment ID, so the result is never linked | "Not eligible · No appointment" | None | NOT BUILT | `src/app/components/appointments/AppointmentDetailDrawer.tsx:1165` |
| M2-042 | Generated from invoice or payment documents, or the Invoices page | No appointment is passed; an "Invoice" mapping can never reach "Linked" from here | "Not eligible · No appointment" | None | NOT BUILT | `src/app/components/invoices/InvoiceDetailDrawer.tsx:1937`, `src/app/components/invoices/PaymentDetailDrawer.tsx:1650`, `src/app/pages/Invoices.tsx:1789` |
| M2-043 | ABDM is off or the organization is non-India | The check still runs and ABHA fields are saved on the document. With leftover mapping/workflows and a client-record ABHA address it can still mark "Linked" | "Not eligible · No appointment" (typical) | None | WORKING | `src/app/components/profile/GenerateDocumentDrawer.tsx:814` |
| M2-044 | First generation when the drawer is opened straight on a template | The linked ABHA address is loaded asynchronously; the check can run before it arrives and fall back to the client record's address (else "SMS sent"). Not verified at runtime | (none) | Download again | NEEDS BACKEND | `src/app/components/profile/GenerateDocumentDrawer.tsx:466`, `src/app/components/profile/GenerateDocumentDrawer.tsx:745`, `src/app/components/profile/GenerateDocumentDrawer.tsx:825` |

![M2-037](screenshots/M2-037-generate-document-drawer.png)
*Generate drawer from a process record: M2-037, M2-039*

![M2-038](screenshots/M2-038-document-download-toast.png)
*Download toast in the generate drawer: M2-038*

**Data saved:** document row with ABHA fields. **Acceptance criteria**
- Given the patient profile Documents tab, When I generate any template, Then the badge reads "Not eligible · No appointment".

**Screenshot IDs:** M2-037 (ABDM-off view: M2-043, shown under the ABHA column feature), M2-038

#### ABHA column on Documents tables

- **Goal and user:** staff see each document's ABHA state.
- **Entry point:** every Documents tab (`DocumentsTab.tsx:1474`). The table scrolls horizontally to reach the column.
- **Preconditions and gating:** none; the column is always shown.

**Flow**
1. User opens a Documents tab.
2. The system shows one badge per row. Visit and error details appear on hover.

**Fields:** read-only column.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M2-045 | Any Documents table is shown, ABDM on or off | An "ABHA" column is present | "ABHA" | None | WORKING | `src/app/components/profile/DocumentsTab.tsx:1474` |
| M2-046 | Document has no ABHA data (sample rows, older documents, uploads without the check) | Dash | "—" | None | WORKING | `src/app/components/profile/DocumentsTab.tsx:1539` |
| M2-047 | A linked document is deleted | Removed locally with the usual toast; the visit still lists its ID; no ABDM update or warning | "Document \"{name}\" removed" | None | NEEDS BACKEND | `src/app/components/profile/DocumentsTab.tsx:608` |
| M2-048 | "Show to Patient" is toggled | Changes portal visibility only; ABHA status unaffected | "\"{name}\" is now visible to the patient." / "\"{name}\" is now hidden from the patient." | None | WORKING | `src/app/components/profile/DocumentsTab.tsx:592` |

![M2-043](screenshots/M2-043-documents-abdm-off.png)
*Documents tab with ABDM off: M2-040, M2-043, M2-045, M2-048*

![M2-025](screenshots/M2-025-documents-abha-statuses.png)
*Documents table ABHA badges: M2-025, M2-026, M2-027, M2-028, M2-029, M2-030, M2-032, M2-033, M2-046, M2-081*

**Acceptance criteria**
- Given a failed document, When I hover "Failed", Then the error text is shown.
- Given any document, Then there is no retry or unlink action for ABHA.

**Screenshot IDs:** M2-043, M2-025

#### Upload Document popup

- **Goal and user:** staff attach a file and optionally mark it as an ABHA record.
- **Entry point:** Documents tab > "Upload / Generate Document" > "+ Upload Document".
- **Preconditions and gating:** toggle needs ABDM on, India organization and a targeted contact category (`DocumentsTab.tsx:202`). It does **not** need an ABHA address.

**Flow**
1. User chooses a file.
2. Optionally turns on "Link with ABHA"; the system previews eligibility.
3. User picks a category and presses "Upload".

**Fields**

| Name | Type | Required | Validation | Default | Editable |
|---|---|---|---|---|---|
| File | file | Yes | picker accepts .pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg; no size limit | none | editable |
| Link with ABHA | switch | No | — | off; reset when the file changes | editable |
| Category * | dropdown | Yes | "Upload" disabled until set | empty | editable |

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M2-049 | "+ Upload Document" is chosen (any organization) | A popup "Upload Document" opens (previously the file picker opened directly) | "Upload Document" | Choose a file | WORKING | `src/app/components/profile/DocumentsTab.tsx:1196`, `src/app/components/profile/DocumentsTab.tsx:1833` |
| M2-050 | No file chosen | Only the File area; "Upload" disabled | "Click to choose a file" / "PDF, DOCX, XLSX, PNG, JPG" | Choose a file | WORKING | `src/app/components/profile/DocumentsTab.tsx:1846`, `src/app/components/profile/DocumentsTab.tsx:1930` |
| M2-051 | File chosen or replaced | "Category *" appears; toggle and category are reset | "Select category..." / "Click to replace file" | Pick a category; "Upload" enables | WORKING | `src/app/components/profile/DocumentsTab.tsx:1938`, `src/app/components/profile/DocumentsTab.tsx:2040` |
| M2-052 | ABDM on, India, contact category targeted | "Link with ABHA" toggle shown (off), whether or not the patient has an ABHA address | "Link with ABHA" / "Share this upload as an ABHA health record." | Toggle | WORKING | `src/app/components/profile/DocumentsTab.tsx:202`, `src/app/components/profile/DocumentsTab.tsx:1964` |
| M2-053 | ABDM off, non-India, contact category not targeted, or tab opened from a process/appointment/invoice drawer (no contact category passed) | No toggle and no ABHA fields saved | (none) | Upload as a normal document | WORKING | `src/app/components/profile/DocumentsTab.tsx:152`, `src/app/components/profile/DocumentsTab.tsx:202`, `src/app/components/deals/ProcessDetailDrawer.tsx:1505` |
| M2-054 | Toggle off | Category list = default and custom categories, record types excluded | (category names) | Pick one | WORKING | `src/app/components/profile/DocumentsTab.tsx:2061` |
| M2-055 | Toggle on | Category list = the 8 record types; previous selection cleared | (record types) | Pick one | WORKING | `src/app/components/profile/DocumentsTab.tsx:1977`, `src/app/components/profile/DocumentsTab.tsx:2061` |
| M2-056 | Toggle on and no appointment resolved | Warning under toggle; upload still allowed | "Not eligible: no appointment linked to this upload." | Upload; saved as "Not eligible · No appointment" | WORKING | `src/app/components/profile/DocumentsTab.tsx:2023` |
| M2-057 | Toggle on, appointment workflow not selected | Warning | "Not eligible: this appointment's workflow is not selected for ABHA." | Upload anyway | WORKING | `src/app/components/profile/DocumentsTab.tsx:2025` |
| M2-058 | Toggle on, appointment OK, no ABHA address or mobile | Warning | "Not eligible: patient has no linked ABHA address or mobile." | Upload anyway | WORKING | `src/app/components/profile/DocumentsTab.tsx:2027` |
| M2-059 | Fallback warning | Cannot occur: the preview always supplies a record type | "Not eligible for ABHA linking." | — | WORKING | `src/app/components/profile/DocumentsTab.tsx:2015`, `src/app/components/profile/DocumentsTab.tsx:2028` |
| M2-060 | "Upload" is pressed | Document saved locally with the chosen category; popup closes. No file content is stored, only name and size | "Uploaded \"{file name}\"!" | Row appears in the table | MOCKED | `src/app/components/profile/DocumentsTab.tsx:1889`, `src/app/components/profile/DocumentsTab.tsx:1920` |
| M2-061 | User expects an upload with "Link with ABHA" to link | Not possible in the running app: the tab that shows the toggle passes no appointment; the tab that has the appointment (process drawer) hides the toggle | "Not eligible: no appointment linked to this upload." | None | NOT BUILT | `src/app/components/profile/DocumentsTab.tsx:152`, `src/app/components/profile/DocumentsTab.tsx:1860`, `src/app/components/deals/ProcessDetailDrawer.tsx:1505`, `src/app/pages/ClientProfile.tsx:4568` |

![M2-049](screenshots/M2-049-upload-empty.png)
*Upload popup before a file is chosen: M2-049, M2-050*

![M2-051](screenshots/M2-051-upload-category-link-off.png)
*Upload popup, toggle off (patient without ABHA address): M2-051, M2-052, M2-054*

![M2-053](screenshots/M2-053-upload-abdm-off.png)
*Upload popup, ABDM off: M2-053*

![M2-055](screenshots/M2-055-upload-link-on-warning.png)
*Upload popup, toggle on with warning: M2-055, M2-056, M2-061*

![M2-060](screenshots/M2-060-upload-saved-toast.png)
*Upload saved: toast and new row: M2-060*

**Data saved:** name, category, size, date, uploader, "Show to Patient" = true and the ABHA fields. The file bytes are not stored.

**Acceptance criteria**
- Given no category, Then "Upload" is disabled.
- Given ABDM is off, Then no ABHA toggle is shown.
- Given the patient profile and the toggle on, Then I see "Not eligible: no appointment linked to this upload."

**Screenshot IDs:** M2-049, M2-051, M2-053, M2-055, M2-060

#### Appointment matching and encounters for a shared ABHA visit

- **Goal and user:** place a Scan and Share patient into an appointment so records group into one visit. Runs automatically; the scan and queue screens are in the M1 chapter.
- **Entry point:** `mockService` share submit and match resolution (`src/lib/abdm/mockService.ts:890`, `:1053`).
- **Preconditions and gating:** ABDM on; patient resolved.

**Flow**
1. The system finds same-patient, same-day, same-center, non-cancelled appointments.
2. One: attach. None: create a walk-in. Several: narrow by counter; else leave unassigned.
3. It creates an encounter.

**Fields:** none entered by staff.

```mermaid
flowchart TD
  A["Patient resolved"] --> B{"Same-day appointments"}
  B -- "0" --> C["Create walk-in and attach"]
  B -- "1" --> D["Attach"]
  B -- "2 or more" --> E{"Counter narrows to 1?"}
  E -- yes --> D
  E -- no --> F["Encounter needs appointment selection, no screen"]
```

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M2-062 | Scan and Share patient is resolved and has exactly one non-cancelled appointment that day at that center | The new encounter is attached to it | (none) | None | MOCKED | `src/lib/abdm/m2Linking.ts:122`, `src/lib/abdm/mockService.ts:890` |
| M2-063 | Patient has no appointment that day | A walk-in appointment "Walk-in OPD Visit" (channel "Walk-in (ABHA)") is created and an encounter attached | "Walk-in OPD Visit" (stored; list shows "{patient}_Appointment_{date}") | Listed on the patient's Appointments tab as "{patient}_Appointment_{date}" | MOCKED | `src/lib/abdm/mockService.ts:912`, `src/lib/abdm/mockService.ts:1075` |
| M2-064 | Several same-day appointments | Narrowed by counter name against appointment department, or provider; attached if one remains | (none) | None | MOCKED | `src/lib/abdm/m2Linking.ts:137` |
| M2-065 | Still several | Encounter saved with `needsAppointmentSelection` and candidate IDs; no screen lets staff choose | (none) | None | NOT BUILT | `src/lib/abdm/m2Linking.ts:152`, `src/lib/abdm/mockService.ts:925` |
| M2-066 | Any resolved share | Encounter of type "ABHA Scan & Share" is created; errors are swallowed. No encounter list or detail screen exists | "ABHA Scan & Share" | None | NOT BUILT | `src/lib/abdm/mockService.ts:930`, `src/lib/abdm/mockService.ts:1093` |
| M2-067 | An encounter's appointment is changed (logic only) | Refused for another patient, or once the current appointment has an ABHA visit. No screen calls it | "Encounter and appointment must belong to the same patient." / "Cannot change appointment after it is linked to ABHA." / "Encounter not found" | None | NOT BUILT | `src/lib/abdm/m2Linking.ts:160`, `src/lib/encountersStore.ts:228` |
| M2-068 | A queue token is issued | Tokens carry no appointment ID; the token is not held inside the appointment's visit | (none) | None | NOT BUILT | `src/lib/abdm/shareProcessor.ts:1`, `src/lib/abdm/types.ts:1` |
| M2-069 | Two organizations have appointments with the same ID | ABHA visits are keyed by appointment ID only (not by organization or patient), so records can join the wrong visit | (none) | None | NEEDS BACKEND | `src/lib/abdm/m2Linking.ts:55`, `src/lib/abdm/m2Linking.ts:95`, `src/lib/abdm/m2Linking.ts:317` |

![M2-063](screenshots/M2-063-walkin-appointment.png)
*Walk-in appointment created by scan: M2-063*

**What staff see:** the walk-in record is stored with title "Walk-in OPD Visit", but the patient's "Appointments" tab lists it as "{patient}_Appointment_{date}"; neither the stored title nor the channel "Walk-in (ABHA)" is shown in that list.

**Data saved:** `appointments_v1` (or the fresh-workspace key), `mantra_encounters_v1`.

**Edge cases:** app-created appointments store no department or provider field from this path, so narrowing often cannot work; a repeat scan the same day attaches to the walk-in already created.

**Acceptance criteria**
- Given no appointment today, When the patient is resolved, Then a walk-in appointment (stored title "Walk-in OPD Visit") is listed for the patient.
- Given exactly one appointment today, Then no walk-in is created.

**Screenshot IDs:** M2-063

#### Process (workflow) screen changes

- **Goal and user:** staff work a patient's process record; its Documents tab is the route that carries an appointment to linking.
- **Entry point:** Processes (`/deals`) > record > "Documents"; configuration at `/process`.
- **Preconditions and gating:** none ABDM-specific; the list and count changes apply to all organizations.

**Flow**
1. User opens a record and its "Documents" tab.
2. The system resolves the appointment: record field (ID or title), else the patient's first encounter with an appointment.
3. User generates a document.

**Fields:** none new.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M2-070 | Documents tab opened on a process record that names an appointment (field or record) | That appointment is used for linking | "Documents" | Generate a document | WORKING | `src/app/components/deals/ProcessDetailDrawer.tsx:1483` |
| M2-071 | Record names no appointment | Falls back to the patient's first encounter that has an appointment, of any date | (none) | None | WORKING | `src/app/components/deals/ProcessDetailDrawer.tsx:1497`, `src/app/components/profile/DocumentsTab.tsx:1856` |
| M2-072 | Documents tab of a process record | Client is passed without contact category, so no ABHA upload toggle and no "From other providers" tab | (none) | Use the patient profile for those | NOT BUILT | `src/app/components/deals/ProcessDetailDrawer.tsx:1505`, `src/app/components/profile/DocumentsTab.tsx:152` |
| M2-073 | Processes list is opened (all organizations) | Only processes of the active organization that are not hidden; the fixed entries "Client Intake" and "Client Reactivation" are no longer added | (process names) | Filter | WORKING | `src/app/pages/Deals.tsx:798` |
| M2-074 | Workflow configuration page is opened (all organizations) | Tab counts include only non-hidden processes of the active organization | (counts) | Open a tab | WORKING | `src/app/pages/Process.tsx:1290`, `src/app/pages/Process.tsx:3778` |
| M2-075 | A patient gets a second process record | The stored ID gets a suffix (PRC-CL-001-2) instead of overwriting, but the Processes list drops it and shows PRC-CL-001 again (GAP-M2-22) | (record ID) | None | WORKING | `src/lib/processLogsStore.ts:366`, `src/app/pages/Deals.tsx:1848` |
| M2-076 | Process record title is missing or contains "_—" | Title built as patient_process_date | {patient}_{process}_{date} | None | WORKING | `src/app/components/deals/ProcessDetailDrawer.tsx:1121` |

![M2-072](screenshots/M2-072-process-drawer-documents.png)
*Process record Documents tab: M2-072, M2-076*

![M2-073](screenshots/M2-073-processes-list.png)
*Processes list: M2-073*

![M2-074](screenshots/M2-074-workflow-tabs.png)
*Workflow configuration tabs: M2-074*

![M2-075](screenshots/M2-075-second-process-record.png)
*Second record of one patient in the Processes list (no suffix shown): M2-075*

**Acceptance criteria**
- Given a record naming an appointment, When I generate an eligible template, Then the document is linked under that appointment.

**Screenshot IDs:** M2-072, M2-073, M2-074, M2-075

#### Forms tagging

- **Goal and user:** intended to tag submitted forms with a record type. **NOT BUILT** end to end: there is no screen to map a form.
- **Entry point:** web form and task form submission. **Gating:** a `form:<id>` mapping, which nothing creates.

**Flow**
1. A form is submitted.
2. The system looks up a mapping and finds none.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M2-077 | A web form or task form is submitted | Submission is tagged with a record type if `form:&lt;id>` is mapped. No screen can map a form (and the Records Shared tab would prune such keys), and no linking runs | (none) | None | NOT BUILT | `src/app/pages/WebForms.tsx:1234`, `src/lib/taskFormsStore.ts:40`, `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx:89` |

**Acceptance criteria:** Given any form submission, Then nothing is linked to ABHA.

**Screenshot IDs:** none

#### Intended rules (M2) as built
| Rule | As built |
|---|---|
| One appointment = one ABHA visit; encounters and tokens stay inside it | Partly. Documents group by appointment ID; tokens are outside; encounters can be unassigned. See Gaps. |
| Linking needs a selected workflow and a mapped template, or "Link with ABHA" on an upload | Enforced in the engine (plus appointment and ABHA/mobile). The upload route cannot succeed. |
| Upload popup shows ABHA options only if the patient has an ABHA address | Not built that way. See Gaps. |

---

### M3: Records from other providers (HIU)

M3 lets a permitted clinician ask a patient, by their ABHA address, for consent to see records held by other hospitals and labs, and view them read-only. It is **frontend only**: there is no gateway call, no callback and no FHIR handling. In a production build nothing can move a request past "Requested" except date expiry, because the outcome controls exist only in development builds (`src/app/components/abdm/HiuRequestLogsDrawer.tsx:95`, `src/app/components/abdm/HiuRequestLogsDrawer.tsx:396`). Everything stays in browser localStorage (`src/lib/abdm/m3Hiu.ts:134-148`).

#### Entry and visibility

**Goal and user:** a clinician finds other providers' records inside the patient's Documents tab, separate from the organisation's own documents.
**Entry point / path:** `/clients/:id` > "Documents" > sub-tab "From other providers (n)". `src/app/pages/ClientProfile.tsx:4567`, `src/app/components/profile/DocumentsTab.tsx:867-889`.
**Preconditions and gating:** `showAbhaUploadFeatures` = ABDM enabled, organisation treated as India, and the contact's category in the ABDM target categories (default "Patient"; "Client" counts as Patient). India is decided by organisation country, a location-name match, or a saved location's country (`src/app/components/profile/DocumentsTab.tsx:183-202`).
**Flow:**
1. The user opens a contact and the "Documents" tab. The system evaluates the three conditions.
2. If they pass, the header shows "Our documents (n)" (default) and "From other providers (n)".
3. On the external sub-tab the toolbar shows "Search external records...", "All facilities", "All categories", "Request logs", "Link ABHA" (only with no ABHA) and "Request documents" (`src/app/components/profile/DocumentsTab.tsx:904-992`).

**Fields:** none.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M3-001 | ABDM is on, the organisation is treated as India, and the contact's category matches an ABDM contact category | Documents tab header shows two sub-tabs | "Our documents (n)", "From other providers (n)" | Open "From other providers" | WORKING | `src/app/components/profile/DocumentsTab.tsx:152-202`, `src/app/components/profile/DocumentsTab.tsx:867-889` |
| M3-002 | ABDM is off, or the organisation is not treated as India, or the category does not match | No sub-tabs; the pre-ABDM header is shown | "Client Documents", "{n} files" | Use documents as before | WORKING | `src/app/components/profile/DocumentsTab.tsx:202`, `src/app/components/profile/DocumentsTab.tsx:890-902` |
| M3-003 | The contact record has no `category`/`contactType` value | Sub-tabs are hidden, although the patient record itself treats an empty type as "Patient" | — | Set the contact type | WORKING (inconsistent) | `src/app/components/profile/DocumentsTab.tsx:157-162`, `src/app/pages/ClientProfile.tsx:922-929` |
| M3-004 | Documents tab opened inside an appointment or process drawer | No sub-tabs: the client object passed in carries no category, so HIU is reachable only from the contact profile | — | Open the patient profile | NOT BUILT | `src/app/components/appointments/AppointmentDetailDrawer.tsx:1165-1175`, `src/app/components/deals/ProcessDetailDrawer.tsx:1505-1520` |

![M3-001](screenshots/M3-001-documents-abha-subtabs.png)
*Documents tab with ABHA sub-tabs. Covers M3-001.*

![M3-002](screenshots/M3-002-documents-abdm-off.png)
*Documents tab with ABDM off (unchanged screen). Covers M3-002.*

**Statuses:** none for the tab itself.
```mermaid
flowchart TD
  A["Documents tab"] --> B{"ABDM on, India, category matches?"}
  B -- No --> C["Client Documents (unchanged)"]
  B -- Yes --> D["Our documents / From other providers"]
```
**Data:** nothing saved. **Edge cases:** M3-003, M3-004.
**Acceptance criteria**
- Given ABDM is on and an India organisation, when a Patient contact's Documents tab is opened, then both sub-tabs show.
- Given ABDM is off, when the same tab is opened, then only "Client Documents" and "{n} files" show.

**Screenshot IDs:** M3-001, M3-002

#### Request gating

**Goal and user:** stop requests that cannot be valid, and tell the user why.
**Entry point / path:** "From other providers" sub-tab (`src/app/components/profile/DocumentsTab.tsx:971-993`, `src/app/components/profile/DocumentsTab.tsx:1231-1240`).
**Preconditions:** checked in this order: ABDM/India, patient ABHA address (verified link, else the contact's `abhaAddress`), a facility with a saved HFR ID, the user's registration number (team record, else session user), and the "Who can request" list (`src/lib/abdm/m3Hiu.ts:242-282`, `src/app/components/profile/DocumentsTab.tsx:200`, `src/app/components/profile/DocumentsTab.tsx:249-286`). There is no role-based check.
**Flow:**
1. The system evaluates the gate and shows only the first failing reason in an amber banner and as the button tooltip.
2. The user fixes it (link ABHA, add facility, add registration number, get enabled).
3. When all pass, "Request documents" is enabled.

**Fields:** none. The facility list is read when the tab mounts or the ABDM state or patient changes (`src/app/components/profile/DocumentsTab.tsx:167-181`).

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M3-005 | Patient has no ABHA address | "Request documents" disabled; amber banner and a "Link ABHA" button (toolbar and banner) | "Patient has no ABHA address linked. Link ABHA first." | Link ABHA | WORKING | `src/app/components/profile/DocumentsTab.tsx:971-993`, `src/app/components/profile/DocumentsTab.tsx:1231-1240`, `src/lib/abdm/m3Hiu.ts:253-259` |
| M3-006 | "Link ABHA" clicked | The ABHA modal (M1) opens for this patient; after linking, the ABHA address is re-read and the gate re-evaluates | — | Complete ABHA flow | MOCKED | `src/app/components/profile/DocumentsTab.tsx:1736-1756` |
| M3-007 | No facility in this organisation has a saved HFR facility ID | Button disabled; banner | "No center has an HIU role linked in ABDM settings." | Add a facility in ABDM settings | WORKING | `src/app/components/profile/DocumentsTab.tsx:173-175`, `src/lib/abdm/m3Hiu.ts:260-266` |
| M3-008 | A facility has a saved HFR ID but HIU is not linked | Button is enabled: the check accepts any saved facility ID and never reads the HIU link state | — | — | WORKING (defect) | `src/app/components/profile/DocumentsTab.tsx:173-175` |
| M3-009 | Logged-in user has no professional registration number | Button disabled; banner | "Your profile has no professional registration number." | Add the number to the team member | WORKING | `src/app/components/profile/DocumentsTab.tsx:249-253`, `src/lib/abdm/m3Hiu.ts:267-273` |
| M3-010 | User has a registration number but is not enabled under Who Can Request | Button disabled; banner | "You are not enabled under "Who can request records" in ABDM settings." | Ask an admin to use Add HIU | WORKING | `src/lib/abdm/m3Hiu.ts:274-280` |
| M3-011 | Logged-in team member is deactivated | Blocked with the same banner as M3-010. The dedicated message "Removed or deactivated team members cannot request or open external ABHA records." is never displayed | "You are not enabled under "Who can request records" in ABDM settings." | — | WORKING | `src/lib/abdm/m3Hiu.ts:194-204`, `src/app/components/profile/DocumentsTab.tsx:255-266` |
| M3-012 | ABHA address, facility ID, registration number and permission all present | "Request documents" enabled; with no request yet the empty state shows | "No request yet" / "Send an ABHA consent request to view records shared by other hospitals or labs." | Click "Request documents" | WORKING | `src/app/components/profile/DocumentsTab.tsx:981-993`, `src/app/components/profile/DocumentsTab.tsx:1277-1283` |
| M3-013 | ABDM off or non-India at gate level | Defined message cannot be seen: the tab holding it is not rendered in that state | "ABDM is not enabled for this organization." | — | WORKING (unreachable message) | `src/lib/abdm/m3Hiu.ts:250-252`, `src/app/components/profile/DocumentsTab.tsx:1229` |

![M3-005](screenshots/M3-005-gate-no-abha.png)
*Gate: patient without ABHA address. Covers M3-005.*

![M3-007](screenshots/M3-007-gate-no-hiu-center.png)
*Gate: no facility saved. Covers M3-007.*

![M3-009](screenshots/M3-009-gate-no-registration.png)
*Gate: no registration number. Covers M3-009.*

![M3-010](screenshots/M3-010-gate-not-enabled.png)
*Gate: not enabled. Covers M3-010.*

![M3-012](screenshots/M3-012-ready-no-request.png)
*Gate passed, no request yet. Covers M3-012.*

**Statuses:** blocked or allowed.
```mermaid
flowchart TD
  A["ABHA address?"] -- No --> A1["Link ABHA"]
  A -- Yes --> B["Saved facility ID?"]
  B -- No --> B1["No center has an HIU role"]
  B -- Yes --> C["Registration number?"]
  C -- No --> C1["No registration number"]
  C -- Yes --> D["Enabled in Who Can Request?"]
  D -- No --> D1["Not enabled"]
  D -- Yes --> E["Request documents enabled"]
```
**Data:** nothing saved. **Edge cases:** M3-008 means the intended "HIU center" rule is **not** enforced; the facility is also not matched to the user's or patient's centre. M3-054 shows the gate can be bypassed. In the request drawer, pressing Escape while a dropdown is open closes the whole drawer (seen in the running app).
**Acceptance criteria**
- Given a patient without an ABHA address, when the external sub-tab opens, then "Request documents" is disabled and "Link ABHA" is offered.
- Given a user with a registration number who is not enabled, then the button is disabled with the "not enabled" message.
- Given all conditions pass, then the button is enabled.

**Screenshot IDs:** M3-005, M3-007, M3-009, M3-010, M3-012

#### Who Can Request

**Goal and user:** an administrator chooses who may request and view external records.
**Entry point / path:** Settings > Integrations > ABDM drawer > tab "Who Can Request". AbdmWhoCanRequestSection (`src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:28`), `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1059-1070`.
**Preconditions:** ABDM on and India organisation. No extra role check inside the section.
**Flow:**
1. The tab shows the text "Choose which active team members with a professional registration number can request and view ABHA records from other providers." and lists **only enabled** members (`src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:112-116`, `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:298-300`).
2. "Add HIU" opens a modal; the user picks any active member, confirms the registration number and submits. It saves immediately.
3. Switching a row off stages the change until "Save".
4. Row menu offers "Edit" and "Remove".

**Fields ("Add HIU" modal)**

| Name | Type | Required | Validation | Default | Editable |
|---|---|---|---|---|---|
| Select Team Member * | dropdown of active members (all organisations' members in the team store) | Yes | "Please select a team member." | "Select team member..." | Editable |
| Registration Number * | text, placeholder "e.g. MCI-12345" | Yes | non-blank after trim; no format check | member's existing number | Editable, overwrites the member record |

Table columns: Name, Role, Center, Registration number, Can request (`src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:207-294`). Page size 5.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M3-014 | ABDM drawer opened with ABDM on in an India organisation | Tab "Who Can Request" is listed | — | Open the tab | WORKING | `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1059-1070`, `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1319-1323` |
| M3-015 | ABDM off or non-India organisation | Tab "Who Can Request" is absent | — | — | WORKING | `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1062-1067` |
| M3-016 | Nobody enabled (default for every member, admins included) | Empty table | "No team members enabled yet. Click "+ Add HIU" to add one." | Add HIU | WORKING | `src/lib/abdm/m3Hiu.ts:182-185`, `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:391` |
| M3-017 | "Add HIU" clicked | Modal "Add HIU" with member dropdown and registration number input | — | Pick a member | WORKING | `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:170-175`, `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:412-508` |
| M3-018 | Submit with no member selected | Stays open | "Please select a team member." | Select a member | WORKING | `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:184-187` |
| M3-019 | Submit with blank registration number | Stays open | "Please enter the team member's registration number." | Enter a number | WORKING | `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:188-192` |
| M3-020 | Valid submit | Registration number is written to the team member (overwrites any existing one); permission saved at once; row appears | "Added HIU access for {name}." | — | WORKING | `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:193-204` |
| M3-021 | Row action "Edit" | The same modal opens pre-filled, still titled and buttoned "Add HIU"; the member can be changed; success toast still says "Added HIU access for" | "Added HIU access for {name}." | — | WORKING (mislabelled) | `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:366-375` |
| M3-022 | Row action "Remove" | Permission removed immediately, no confirmation; any unsaved toggle changes are discarded | "Removed HIU access for {name}." | Add HIU to restore | WORKING | `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:376-387` |
| M3-023 | "Can request" switch turned off | Row leaves the list and an unsaved-changes bar appears with "Cancel" and "Save" | "You have unsaved changes to record-request permissions." | Save or Cancel | WORKING | `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:112-116`, `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:395-410` |
| M3-024 | "Save" or "Cancel" on that bar | Save persists; Cancel restores the saved list | "Saved "Who can request records" permissions." | — | WORKING | `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:158-168` |
| M3-025 | Drawer closed with the X or backdrop while unsaved | Browser confirm dialog | "You have unsaved changes in "Who can request records". Discard changes?" | OK discards; Cancel stays | WORKING | `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:95-104`, `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1111` |
| M3-026 | Footer "Done" clicked while unsaved | Drawer closes with no confirmation; the change is lost | — | Re-open and redo | WORKING (defect) | `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1137` |
| M3-027 | List is filtered by "All centers", "All roles" or "Search by name..." | Enabled members are filtered. A member with no matching centre is shown under all organisation centres | — | — | WORKING | `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:43-50`, `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:135-148`, `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:303-353` |
| M3-028 | A member in the list has no registration number | A disabled switch with a hint is coded, but such members are never listed, so it cannot appear | "Add registration number in the team member's profile" | — | WORKING (dead code) | `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:113-116`, `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:285-289` |
| M3-029 | An enabled member is deactivated or loses the registration number | Hidden from the list and blocked; the stored ID is kept, so access returns if reactivated (unless Save/Add/Remove rewrote the list) | — | — | WORKING | `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:75-89` |

![M3-014](screenshots/M3-014-who-can-request-empty.png)
*Who Can Request tab, nobody enabled. Covers M3-014, M3-016.*

![M3-017](screenshots/M3-017-add-hiu-modal.png)
*Add HIU modal. Covers M3-017.*

![M3-018](screenshots/M3-018-add-hiu-no-member.png)
*No member selected. Covers M3-018.*

![M3-019](screenshots/M3-019-add-hiu-no-regno.png)
*Blank registration number. Covers M3-019.*

![M3-020](screenshots/M3-020-who-can-request-enabled.png)
*Member enabled, toast, filters. Covers M3-020, M3-027.*

![M3-023](screenshots/M3-023-who-can-request-unsaved.png)
*Unsaved changes bar. Covers M3-023.*

**Statuses:** a member is enabled or not (default not).
```mermaid
stateDiagram-v2
  [*] --> NotEnabled
  NotEnabled --> Enabled : Add HIU
  Enabled --> Pending : switch off
  Pending --> NotEnabled : Save
  Pending --> Enabled : Cancel
  Enabled --> NotEnabled : Remove
```
**Data:** `mantra_abdm_m3_requesters_v1` = map of organisation ID to member IDs; registration number on the team member. Changes are not written to any audit log.
**Edge cases:** M3-026, M3-028, M3-029.
**Acceptance criteria**
- Given nobody is enabled, when the tab opens, then the empty message shows.
- Given a member and a registration number, when "Add HIU" is submitted, then the member appears and can pass the gate.
- Given an unsaved toggle, when the drawer is closed with the X, then a confirm appears.

**Screenshot IDs:** M3-014, M3-017, M3-018, M3-019, M3-020, M3-023

#### Registration number

**Goal and user:** hold the clinician's professional registration number that M3 (and M4) require.
**Entry point / path:** team member drawer > Personal Info. The user's own profile opens from the sidebar user menu > "Profile"; other members from Settings. TeamMemberDrawer (`src/app/components/TeamMemberDrawer.tsx:1169-1186`).
**Preconditions:** none; the field is added for every organisation.
**Flow:**
1. Open the profile and type the number.
2. Save; the trimmed value is written to the team store.

**Fields**

| Name | Type | Required | Validation | Default | Editable |
|---|---|---|---|---|---|
| PROFESSIONAL REGISTRATION NUMBER | text | No | none (trim only) | empty; seed members have none | Editable |

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M3-030 | Team member profile, Personal Info (any organisation, ABDM on or off) | New free-text field, no validation, placeholder "e.g. MCI-12345" | "PROFESSIONAL REGISTRATION NUMBER" | Save the profile | WORKING | `src/app/components/TeamMemberDrawer.tsx:1169-1186`, `src/app/components/TeamMemberDrawer.tsx:2463-2484` |
| M3-031 | Profile opened from Settings (team) and saved | The member object passed to the drawer omits `registrationNumber`, so the field loads blank and Save writes an empty value, which removes HIU access (confirmed in the running app: Settings > Team > "Admin User" shows the field blank and "Save Changes" stores an empty value) | — | Re-enter the number | WORKING (defect) | `src/app/pages/Settings.tsx:12255-12268`, `src/app/components/TeamMemberDrawer.tsx:708`, `src/app/components/TeamMemberDrawer.tsx:2468` |

![M3-030](screenshots/M3-030-team-member-regno.png)
*Registration number field (ABDM off version of this changed screen). Covers M3-030.*

**Statuses:** none.
```mermaid
flowchart LR
  A["Profile field"] --> C["Team store"]
  B["Add HIU modal"] --> C
  C --> D["M3 gate and viewer access"]
```
**Data:** `mantra_team_members` (mirrored to `settings_allUsers`), field `registrationNumber`. **Edge cases:** M3-031.
**Acceptance criteria**
- Given a number saved in the profile, when the profile is reopened from the sidebar, then the number shows.
- Given a number exists, when the member is saved from Settings, then it must be kept (**fails today, confirmed in the running app**, M3-031).

**Screenshot IDs:** M3-030

#### Consent request form

**Goal and user:** an enabled clinician sends a consent request for chosen record types and dates.
**Entry point / path:** "Request documents" > drawer "Request documents from ABHA". HiuRequestModal (`src/app/components/abdm/HiuRequestModal.tsx:41`), `src/app/components/profile/DocumentsTab.tsx:1645-1659`.
**Preconditions:** the F2 gate (but see M3-054).
**Flow:**
1. The drawer opens with three sections: "Patient & Purpose", "Record Scope & Dates", "Requester Details".
2. The user adjusts values and clicks "Send request".
3. The system validates in the order M3-035 to M3-040 and shows one error at a time.
4. It stores the request (status "Requested", one timeline entry "Consent requested" / "n record type(s) requested by {name}") and closes the drawer (`src/lib/abdm/m3Hiu.ts:419-437`).

**Fields**

| Name | Type | Required | Validation | Default | Editable |
|---|---|---|---|---|---|
| Patient ABHA address | text | Yes | none here | patient's address | Locked |
| Purpose | single select: Care Management, Break the Glass, Public Health, Healthcare Payment, Disease Specific Healthcare Research, Self Requested | Yes | none | Care Management | Editable |
| Record types (n/8) | multi-select: Prescription, OP consultation, Diagnostic report, Discharge summary, Immunization record, Health document, Wellness record, Invoice | Yes | at least one | all 8 | Editable |
| Records from | date | Yes | on or before "Records to" | today − 30 | Editable |
| Records to | date | Yes | not after today | today | Editable |
| Patient must answer by | date | Yes | after today | today + 2 | Editable |
| Access ends | date | Yes | after today (not compared with answer-by) | today + 14 | Editable |
| Requester name | text | — | none | team member, else user, else "Staff" | Locked |
| Registration number | text | — | none at send | effective registration number | Locked |

"Today" is the UTC date (`src/app/components/abdm/HiuRequestModal.tsx:38-39`, `src/lib/abdm/m3Hiu.ts:295`). Record types: `src/lib/abdm/recordTypesMapping.ts:18-27`. "Break the Glass" has no extra step.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M3-032 | "Request documents" clicked | Drawer "Request documents from ABHA" opens with defaults | Subtitle: "Send an ABDM HIU consent request to the patient's ABHA app" | Review and send | WORKING | `src/app/components/abdm/HiuRequestModal.tsx:64-77`, `src/app/components/abdm/HiuRequestModal.tsx:137-146` |
| M3-033 | Purpose control opened | Six options; one selectable | — | Pick one | WORKING | `src/app/components/abdm/HiuRequestModal.tsx:207-236`, `src/lib/abdm/m3Hiu.ts:32-39` |
| M3-034 | Record types control opened | Eight types, multi-select, plus "Select all" / "Clear all" | "All 8 record types selected" / "Select record types..." | Pick types | WORKING | `src/app/components/abdm/HiuRequestModal.tsx:128-135`, `src/app/components/abdm/HiuRequestModal.tsx:251-296` |
| M3-035 | No record type selected on send | Nothing sent | "Select at least one ABDM record type." | Select a type | WORKING | `src/lib/abdm/m3Hiu.ts:292-294` |
| M3-036 | From or To empty | Nothing sent | "From and To dates are required." | Enter dates | WORKING | `src/lib/abdm/m3Hiu.ts:296-298` |
| M3-037 | From after To | Nothing sent | "From date must be on or before To date." | Fix dates | WORKING | `src/lib/abdm/m3Hiu.ts:299-301` |
| M3-038 | To is after today (UTC date) | Nothing sent | "To date cannot be in the future." | Fix date | WORKING | `src/lib/abdm/m3Hiu.ts:295`, `src/lib/abdm/m3Hiu.ts:302-304` |
| M3-039 | "Patient must answer by" empty, today or past | Nothing sent | ""Patient must answer by" must be in the future." | Fix date | WORKING | `src/lib/abdm/m3Hiu.ts:305-307` |
| M3-040 | "Access ends" empty, today or past | Nothing sent | ""Access ends" must be in the future." | Fix date | WORKING | `src/lib/abdm/m3Hiu.ts:308-310` |
| M3-041 | Send fails | Error shown in the drawer, button re-enabled, no request saved. The only failure source is a testing aid | "ABDM Gateway: Unable to reach HIU consent-request endpoint (simulated)."; fallback "Failed to send ABDM consent request." | Send again | MOCKED | `src/app/components/abdm/HiuRequestModal.tsx:122-125`, `src/lib/abdm/m3Hiu.ts:393-395` |
| M3-042 | Valid send | Request stored with status Requested; drawer closes; no success toast; empty state changes | "Waiting for patient" / "Consent request is pending approval in the patient's ABHA app." | Wait, or open "Request logs" | MOCKED / NEEDS BACKEND | `src/app/components/abdm/HiuRequestModal.tsx:102-121`, `src/lib/abdm/m3Hiu.ts:376-438`, `src/app/components/profile/DocumentsTab.tsx:1285-1291` |
| M3-043 | Send clicked | Button reads "Sending..." and is disabled; the mock is synchronous so this is not observable | "Sending..." | — | WORKING | `src/app/components/abdm/HiuRequestModal.tsx:165-172` |
| M3-044 | "Cancel" or close | Drawer closes, nothing saved; values reset on next open | — | — | WORKING | `src/app/components/abdm/HiuRequestModal.tsx:162-164` |
| M3-045 | A request is already pending or granted | A further request is allowed; there is no duplicate check | — | — | WORKING | `src/lib/abdm/m3Hiu.ts:376-438` |

![M3-032](screenshots/M3-032-request-form-default.png)
*Request form defaults. Covers M3-032.*

![M3-033](screenshots/M3-033-request-form-purpose.png)
*Purpose options. Covers M3-033.*

![M3-034](screenshots/M3-034-request-form-record-types.png)
*Record type options. Covers M3-034.*

![M3-035](screenshots/M3-035-error-no-type.png)
*Error: no record type. Covers M3-035.*

![M3-036](screenshots/M3-036-error-dates-required.png)
*Error: dates required. Covers M3-036.*

![M3-037](screenshots/M3-037-error-from-after-to.png)
*Error: From after To. Covers M3-037.*

![M3-038](screenshots/M3-038-error-to-future.png)
*Error: To in future. Covers M3-038.*

![M3-039](screenshots/M3-039-error-answer-by.png)
*Error: answer-by not future. Covers M3-039.*

![M3-040](screenshots/M3-040-error-access-ends.png)
*Error: access end not future. Covers M3-040.*

![M3-042](screenshots/M3-042-waiting-for-patient.png)
*Request sent, waiting. Covers M3-042.*

**Statuses:** a successful send creates "Requested" (see Consent lifecycle).
```mermaid
flowchart TD
  A["Send request"] --> B{"Valid?"}
  B -- No --> C["Error banner"]
  B -- Yes --> D["Saved as Requested"]
  D --> E["Drawer closes"]
```
**Data:** appended to `mantra_abdm_m3_requests_v1` (patient name, ABHA number and address, purpose, types, dates, requester name and registration number, timeline). No consent artefact, request ID from ABDM, or keys exist.
**Edge cases:** M3-041, M3-043, M3-045.
**Acceptance criteria**
- Given default values, when "Send request" is clicked, then one "Requested" entry exists and the tab shows "Waiting for patient".
- Given no record types, when sent, then "Select at least one ABDM record type." shows and nothing is saved.

**Screenshot IDs:** M3-032, M3-033, M3-034, M3-035, M3-036, M3-037, M3-038, M3-039, M3-040, M3-042

#### Request logs and timeline

**Goal and user:** track each consent request and its history.
**Entry point / path:** "Request logs" > HiuRequestLogsDrawer (`src/app/components/abdm/HiuRequestLogsDrawer.tsx:80`); row menu "View timeline" opens "Activity Timeline". `src/app/components/profile/DocumentsTab.tsx:1660-1676`.
**Preconditions:** the external sub-tab is visible. No permission check.
**Flow:**
1. The drawer lists this patient's requests; status filter "All statuses", Requested, Granted, Denied, Expired, Revoked; search by patient, ABHA address or number, purpose, requester (`src/app/components/abdm/HiuRequestLogsDrawer.tsx:110-127`).
2. "View timeline" shows events newest first with date and time.
3. Footer actions depend on status.

**Fields:** filter (dropdown, default "All statuses") and search (text, "Search patient, ABHA, purpose..."). The list does not show ABHA address, ABHA number, requester or answer-by date.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M3-046 | "Request logs" clicked, at least one request | Drawer "Request logs (n)", sorted by latest activity, 10 per page, columns Requested on, Patient, Purpose, Record types, Records from–to, Consent expiry, Status, Recent activity | Subtitle: "ABHA consent requests & external record fetches" | Row menu > "View timeline" | WORKING | `src/app/components/abdm/HiuRequestLogsDrawer.tsx:110-127`, `src/app/components/abdm/HiuRequestLogsDrawer.tsx:160-253`, `src/app/components/abdm/HiuRequestLogsDrawer.tsx:266-354` |
| M3-047 | No request for this patient | Empty state | "No ABHA document requests yet" / "Use "Request documents" in the Documents tab to send a consent request." | Close and request | WORKING | `src/app/components/abdm/HiuRequestLogsDrawer.tsx:321-333` |
| M3-048 | Status filter or search matches nothing | Empty state | "No matching request logs" / "Try adjusting your search or status filter." | Change filter | WORKING | `src/app/components/abdm/HiuRequestLogsDrawer.tsx:110-127`, `src/app/components/abdm/HiuRequestLogsDrawer.tsx:321-333` |
| M3-049 | Timeline opened for a Requested item | "Activity Timeline" drawer, newest first, footer "Refresh status" and "Close" | — | Refresh status | WORKING | `src/app/components/abdm/HiuRequestLogsDrawer.tsx:358-380`, `src/app/components/abdm/HiuRequestLogsDrawer.tsx:455-482` |
| M3-050 | "Refresh status" while still pending | Local store re-read; no gateway call | "Status is still Requested. Waiting for patient response in ABHA app." | Wait | MOCKED | `src/app/components/abdm/HiuRequestLogsDrawer.tsx:134-145` |
| M3-051 | "Refresh status" finds the answer-by date passed | Request becomes Expired | "Consent status updated: expired." | Request again | MOCKED | `src/app/components/abdm/HiuRequestLogsDrawer.tsx:134-140` |
| M3-052 | Timeline opened for Denied, Expired or Revoked | Footer shows "Request again" | "Request again" | Request again | WORKING | `src/app/components/abdm/HiuRequestLogsDrawer.tsx:381-395` |
| M3-053 | "Request again" clicked | Logs close; request drawer pre-filled with purpose, record types and from/to dates; answer-by and access-end reset to +2 and +14 days | — | Send | WORKING | `src/app/components/abdm/HiuRequestLogsDrawer.tsx:387-390`, `src/app/components/profile/DocumentsTab.tsx:1671-1675`, `src/app/components/abdm/HiuRequestModal.tsx:64-73` |
| M3-054 | "Request again" by a user (or for a patient) that fails the request gate | The request drawer opens and the request can be sent (confirmed in the running app): the gate is not re-checked (`canRequest` is passed in but unused) | — | — | WORKING (defect: permission bypass) | `src/app/components/abdm/HiuRequestLogsDrawer.tsx:83-88`, `src/app/components/abdm/HiuRequestLogsDrawer.tsx:381-395`, `src/app/components/profile/DocumentsTab.tsx:1665-1675`, `src/app/components/abdm/HiuRequestModal.tsx:87-126` |
| M3-055 | A user without permission or registration opens "Request logs" | Full logs and timelines are visible; the button is not gated | — | — | WORKING (defect) | `src/app/components/profile/DocumentsTab.tsx:963-969` |

![M3-046](screenshots/M3-046-request-logs.png)
*Request logs list, table scrolled to Status and Recent activity. Covers M3-046.*

![M3-047](screenshots/M3-047-request-logs-empty.png)
*Logs empty. Covers M3-047.*

![M3-048](screenshots/M3-048-request-logs-no-match.png)
*No matching logs. Covers M3-048.*

![M3-049](screenshots/M3-049-timeline-requested.png)
*Timeline of a pending request, refresh toast. Covers M3-049, M3-050.*

![M3-052](screenshots/M3-052-timeline-denied-request-again.png)
*Denied timeline with Request again. Covers M3-052.*

**Statuses:** footer "Refresh status" for Requested; "Request again" for Denied, Expired, Revoked; "Close" only for Granted.
```mermaid
flowchart TD
  A["Request logs"] --> B["View timeline"]
  B --> C{"Status"}
  C -- Requested --> D["Refresh status"]
  C -- "Denied, Expired, Revoked" --> E["Request again"]
  C -- Granted --> F["Close"]
```
**Data:** reads the request store; runs the expiry check on open. Column customisation is stored under table ID `abdm-hiu-request-logs`.
**Edge cases:** M3-051, M3-054, M3-055.
**Acceptance criteria**
- Given a denied request, when "Request again" is used, then purpose, types and record dates are pre-filled.
- Given a user who fails the gate, when "Request again" is shown, then sending must be blocked (**fails today**, M3-054).

**Screenshot IDs:** M3-046, M3-047, M3-048, M3-049, M3-052

#### Consent lifecycle

**Goal and user:** reflect the patient's decision and end access on expiry or revocation.
**Entry point / path:** request store; visible in logs, timeline and the external sub-tab. `src/lib/abdm/m3Hiu.ts:527-745`.
**Preconditions:** a saved request. Grant, deny and revoke come only from development controls today.
**Flow:**
1. A request starts as "Requested".
2. A grant adds two sample facility consents ("Apollo Diagnostics Center", "City General Hospital") and sample records (`src/lib/abdm/m3Hiu.ts:646-713`).
3. Deny, expiry and revoke delete the matching records from storage.
4. Expiry is evaluated when the Documents tab or logs load.

**Fields:** none entered by staff.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M3-056 | Patient grants | Status Granted; records listed; timeline "Consent granted & fetched" | "Consent granted & fetched" | View records | MOCKED / NEEDS BACKEND | `src/lib/abdm/m3Hiu.ts:637-744` |
| M3-057 | Patient denies | Status Denied; no records; external tab shows "Access ended" | "Access ended" / "All prior consent requests have ended, been denied, or been revoked. Request again to view records." | Request again | MOCKED / NEEDS BACKEND | `src/lib/abdm/m3Hiu.ts:581-588`, `src/app/components/profile/DocumentsTab.tsx:1292-1298` |
| M3-058 | Patient grants with a narrower scope | Status Granted; timeline "Consent granted with changes". The logs still show the requested types and dates; the allowed scope is stored but displayed nowhere | "Consent granted with changes" | — | MOCKED / NOT BUILT (display) | `src/lib/abdm/m3Hiu.ts:639-644`, `src/lib/abdm/m3Hiu.ts:715-716`, `src/app/components/abdm/HiuRequestLogsDrawer.tsx:255-262` |
| M3-059 | Requested and answer-by date is before today | Status Expired when next checked | "Consent expired" / "Access ended; external records removed." | Request again | WORKING (checked on view only) | `src/lib/abdm/m3Hiu.ts:527-562` |
| M3-060 | Granted and access-end date is before today | Status Expired; its records are deleted from storage | "Consent expired" / "Access ended; external records removed." | Request again | WORKING (checked on view only) | `src/lib/abdm/m3Hiu.ts:536-561` |
| M3-061 | Patient revokes the whole consent | Status Revoked; all its records deleted | "Consent revoked by patient" / "All records removed immediately." | Request again | MOCKED / NEEDS BACKEND | `src/lib/abdm/m3Hiu.ts:601-612` |
| M3-062 | Patient revokes one facility | That facility's records deleted; request stays Granted | "Consent revoked for {facility}" / "Removed records from that facility; other facilities kept." | — | MOCKED / NEEDS BACKEND | `src/lib/abdm/m3Hiu.ts:613-635` |
| M3-063 | The last granted facility is revoked | Request becomes Revoked | — | Request again | MOCKED | `src/lib/abdm/m3Hiu.ts:620-624` |
| M3-064 | Nobody opens the Documents tab or logs | No background job: expired data stays in storage until the next view | — | — | NEEDS BACKEND | `src/app/components/profile/DocumentsTab.tsx:220-235`, `src/app/components/abdm/HiuRequestLogsDrawer.tsx:97-108` |
| M3-065 | A record is already open when access ends or is revoked | The open viewer is not closed | — | Close the viewer | WORKING (defect) | `src/app/components/profile/DocumentsTab.tsx:1677-1682` |

![M3-056](screenshots/M3-056-timeline-granted.png)
*Granted timeline. Covers M3-056.*

![M3-057](screenshots/M3-057-access-ended.png)
*External tab after denial. Covers M3-057.*

![M3-058](screenshots/M3-058-timeline-granted-with-changes.png)
*Granted with changes. Covers M3-058.*

![M3-059](screenshots/M3-059-timeline-expired.png)
*Expired timeline. Covers M3-059.*

![M3-061](screenshots/M3-061-timeline-revoked.png)
*Revoked timeline. Covers M3-061.*

![M3-062](screenshots/M3-062-revoked-one-facility.png)
*Records after one facility is revoked. Covers M3-062.*

**Statuses and allowed transitions** (development controls can force any transition from any status; that is not product behaviour)
```mermaid
stateDiagram-v2
  [*] --> Requested
  Requested --> Granted : patient grants
  Requested --> Denied : patient denies
  Requested --> Expired : answer-by date passed
  Granted --> Granted : one facility revoked
  Granted --> Revoked : all revoked
  Granted --> Expired : access end passed
  Denied --> [*]
  Expired --> [*]
  Revoked --> [*]
```
Access lasts through the end date (expiry is "date before today", UTC). Per-facility statuses are stored but not displayed.
**Data:** `status`, `statusUpdatedAt`, `facilities[]`, `allowedRecordTypes/FromDate/ToDate`, `timeline[]`. Request entries are kept after access ends; records are deleted.
**Edge cases:** M3-060, M3-064, M3-065.
**Acceptance criteria**
- Given a granted request, when consent is revoked, then its records are no longer in storage or listed.
- Given one of two facilities is revoked, then only the other facility's records remain.
- Given an access-end date in the past, when the tab is opened, then status is "Expired" and records are removed.

**Screenshot IDs:** M3-056, M3-057, M3-058, M3-059, M3-061, M3-062

#### External records list

**Goal and user:** a clinician browses received records by facility and category.
**Entry point / path:** "From other providers" sub-tab. `src/app/components/profile/DocumentsTab.tsx:1229-1412`.
**Preconditions:** a granted consent with records.
**Flow:**
1. Fetch problems show as one banner per facility.
2. Records list in a table; filters and search narrow it.
3. With nothing to list, the first matching message shows: "No request yet" (no requests), "Waiting for patient" (any pending), "Access ended" (all denied, expired or revoked), otherwise "Nothing found".

**Fields:** "Search external records..." (title, category, facility, author); "All facilities"; "All categories" (8 types).

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M3-066 | Consent granted and both facilities fetched | Table: Document Name, Category, Received from, Author, Record date, Access until, Size; 10 per page; sub-tab count updates | — | Open a record | MOCKED | `src/app/components/profile/DocumentsTab.tsx:1307-1412`, `src/lib/abdm/m3Hiu.ts:441-524` |
| M3-067 | One facility only partly received | Banner for that facility with "Retry" | "City General Hospital: Timed out fetching from City General Hospital. Retry this facility."; fallback "Partly received." | Retry | MOCKED | `src/app/components/profile/DocumentsTab.tsx:1243-1273`, `src/lib/abdm/m3Hiu.ts:684-688` |
| M3-068 | "Retry" clicked | Facility records added; banner clears; timeline "Retried fetch for {facility}" / "Received n record(s)." | "Retried fetch for {facility}" | — | MOCKED | `src/app/components/profile/DocumentsTab.tsx:1262-1270`, `src/lib/abdm/m3Hiu.ts:747-783` |
| M3-069 | Granted but no records in range | Empty table | "Nothing found" / "No records matched the consent or active filters." | — | MOCKED | `src/app/components/profile/DocumentsTab.tsx:1299-1305`, `src/lib/abdm/m3Hiu.ts:678-679` |
| M3-070 | Data fetch fails for the consent | One banner per facility, no Retry; empty state "Nothing found" | "ABDM HIU Data Transfer error (502 gateway timeout)." | No in-app recovery except a new request | MOCKED / NOT BUILT (retry) | `src/app/components/profile/DocumentsTab.tsx:1247`, `src/app/components/profile/DocumentsTab.tsx:1261`, `src/lib/abdm/m3Hiu.ts:661-664` |
| M3-071 | A received record cannot be opened (corrupted) | It is left out of the list without any on-screen notice; only the timeline says "Fetched, but 1 corrupted record could not be opened." | "Fetched, but 1 corrupted record could not be opened." | — | MOCKED | `src/lib/abdm/m3Hiu.ts:338-346`, `src/lib/abdm/m3Hiu.ts:731` |
| M3-072 | Facility is in "fetching" state | Banner text is coded but no code path sets this state | "Fetching records from HIP..." | — | NOT BUILT | `src/app/components/profile/DocumentsTab.tsx:1247`, `src/app/components/profile/DocumentsTab.tsx:1258` |
| M3-073 | "Search external records...", "All facilities" or "All categories" used | List filtered. With no match the empty state depends on request statuses (a pending request shows "Waiting for patient") | "Nothing found" | Clear filters | WORKING | `src/app/components/profile/DocumentsTab.tsx:303-317`, `src/app/components/profile/DocumentsTab.tsx:906-961`, `src/app/components/profile/DocumentsTab.tsx:1275-1306` |
| M3-074 | External records exist | They are not copied into "Our documents", cannot be shared or downloaded from the list, and are not shown in the patient portal | — | — | WORKING | `src/lib/abdm/m3Hiu.ts:1-5`, `src/lib/abdm/m3Hiu.ts:134-137`, `src/app/components/profile/DocumentsTab.tsx:1391-1404` |

![M3-066](screenshots/M3-066-external-records.png)
*Records from two facilities. Covers M3-066.*

![M3-067](screenshots/M3-067-fetch-partial.png)
*Partial fetch banner. Covers M3-067.*

![M3-069](screenshots/M3-069-fetch-empty.png)
*Nothing found. Covers M3-069.*

![M3-070](screenshots/M3-070-fetch-error.png)
*Data transfer error banners. Covers M3-070.*

![M3-073](screenshots/M3-073-external-filters.png)
*Category filter. Covers M3-073.*

**Statuses (fetch state per facility):**
```mermaid
stateDiagram-v2
  [*] --> done
  [*] --> partial
  [*] --> empty
  [*] --> error
  partial --> done : Retry
```
"idle" and "fetching" are defined but never set (`src/lib/abdm/m3Hiu.ts:16-22`).
**Data:** `mantra_abdm_m3_records_v1`: title, category, facility, author, record date, access-until, size label, text fields, attachment name. No file content, no FHIR bundle, nothing in the organisation's document store or EHR fields.
**Edge cases:** M3-071, M3-072.
**Acceptance criteria**
- Given a partial fetch, when "Retry" is clicked, then that facility's records appear and the banner clears.
- Given external records exist, when "Our documents" is opened, then none of them appear there.

**Screenshot IDs:** M3-066, M3-067, M3-069, M3-070, M3-073

#### Record viewing

**Goal and user:** an enabled clinician reads a received record without changing or exporting it.
**Entry point / path:** record name or row menu "Preview". `src/app/components/profile/DocumentsTab.tsx:1677-1735` passes the record to GenerateDocumentDrawer with `isReadOnly` and `isExternalReadOnly`.
**Preconditions:** registration number and "Who can request" enablement (`src/lib/abdm/m3Hiu.ts:223-240`).
**Flow:**
1. The system logs the open (`src/lib/abdm/m3Hiu.ts:355-374`).
2. The drawer shows the contact strip, "DOCUMENT PREVIEW" and a page with "ABHA External Health Record · Read-Only", category, facility, author, record date, a field table and, except for invoices, the attachment name.
3. Footer offers "Close" only; there is no print, share or download button.

**Fields:** all read-only.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M3-075 | Permitted user clicks a record name or row menu "Preview" | Read-only drawer opens with the record fields; footer has only "Close"; the open is logged | "ABHA External Health Record · Read-Only" | Close | WORKING (mock data) | `src/app/components/profile/DocumentsTab.tsx:1319-1325`, `src/app/components/profile/DocumentsTab.tsx:1677-1735`, `src/app/components/profile/GenerateDocumentDrawer.tsx:1358-1366` |
| M3-076 | Viewer header | Reuses the generate-document drawer, so the title and subtitle are wrong for an external record and mention print/download | "Generate Document from Template" / "Preview generated document, view field values, print or download as PDF / DOCX" | — | WORKING (defect) | `src/app/components/profile/GenerateDocumentDrawer.tsx:1311-1315` |
| M3-077 | Invoice record | Fields only, no attachment block | — | Close | WORKING (mock data) | `src/app/components/profile/DocumentsTab.tsx:1718-1731` |
| M3-078 | User without a registration number | Record names greyed and disabled, tooltip | "Users without a professional registration number cannot open external ABHA records." | Add the number | WORKING | `src/lib/abdm/m3Hiu.ts:223-233`, `src/app/components/profile/DocumentsTab.tsx:1319-1329` |
| M3-079 | User with a number but not enabled | Same greyed names, different tooltip | "Users not enabled under "Who can request records" cannot open external ABHA records." | Ask an admin | WORKING | `src/lib/abdm/m3Hiu.ts:234-239` |
| M3-080 | Blocked user opens the row menu | "Preview" is disabled | "Preview" | — | WORKING | `src/app/components/profile/DocumentsTab.tsx:1392-1403` |
| M3-081 | Attachment in a record | Only the file name and type are listed; no file is rendered | "Attached Clinical Document (View Only)" | — | MOCKED / NEEDS BACKEND | `src/app/components/profile/DocumentsTab.tsx:1718-1731` |
| M3-082 | User selects text or uses browser print / copy on the viewer | Not prevented | — | — | NOT BUILT | `src/app/components/profile/DocumentsTab.tsx:1677-1735`, `src/app/components/profile/GenerateDocumentDrawer.tsx:1747` |
| M3-083 | A local DOCX template name matches the record title (for example a "Prescription" template) | By code, the drawer would render that local template instead of the received record. Not verified in the running app | — | — | Not verified | `src/app/components/profile/GenerateDocumentDrawer.tsx:275-345`, `src/app/components/profile/GenerateDocumentDrawer.tsx:1747` |
| M3-084 | Dedicated viewer `HiuRecordViewerModal` (says "Read-only external ABHA record · View only (no copy or download)") | Never imported or rendered | — | — | NOT BUILT (dead code) | `src/app/components/abdm/HiuRecordViewerModal.tsx:13-93` |
| M3-085 | Record-open log | Entry (record, patient, user, time) is stored; no screen shows it | — | — | WORKING (write only) | `src/lib/abdm/m3Hiu.ts:355-374`, `src/lib/abdm/m3Hiu.ts:348-353` |

![M3-075](screenshots/M3-075-record-viewer.png)
*Read-only viewer. Covers M3-075, M3-076, M3-081.*

![M3-077](screenshots/M3-077-record-viewer-invoice.png)
*Invoice viewer. Covers M3-077.*

![M3-078](screenshots/M3-078-records-blocked.png)
*Record names disabled: user without a registration number. Covers M3-078.*

![M3-080](screenshots/M3-080-preview-disabled.png)
*User not enabled: names disabled, Preview disabled in row menu. Covers M3-079, M3-080.*

**Statuses:** allowed or blocked.
```mermaid
flowchart TD
  A["Click record"] --> B{"Registration number and enabled?"}
  B -- No --> C["Disabled with tooltip"]
  B -- Yes --> D["Log open"]
  D --> E["Read-only drawer"]
```
**Data:** open log in `mantra_abdm_m3_open_audit_v1`. Record values are inserted into the page as unescaped HTML (`src/app/components/profile/DocumentsTab.tsx:1691-1733`, `src/app/components/profile/GenerateDocumentDrawer.tsx:1747`), which must be fixed before real external data is rendered.
**Edge cases:** M3-082, M3-083, M3-084.
**Acceptance criteria**
- Given an enabled user, when a record is opened, then only "Close" is offered and a log entry is stored.
- Given a user who is not enabled, then names and "Preview" are disabled.

**Screenshot IDs:** M3-075, M3-077, M3-078, M3-080

---

### M4: Health Facility Registry (HFR) and Healthcare Professionals Registry (HPR)

M4 lets a clinic put its facility and its professionals on the national registries. In this build everything runs in the browser: the registries are mock data and nothing is sent to ABDM (`src/lib/abdm/m4Registry.ts:1-4`). "WORKING (frontend)" below means the screen behaves as described, not that anything reaches NHA.

#### F1. Facility list

- **Goal and user:** an administrator sees which locations have an HFR facility and its HIP/HIU state.
- **Entry point:** Settings > Integrations > Medical Compliances > ABDM > tab "Facilities (n)". Route `/settings/integrations`.
- **Component path:** `IntegrationsPage` > `AbdmConfigDrawer` (`src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1274-1311`).
- **Preconditions and gating:** organisation country India (the ABDM card is hidden otherwise, `IntegrationsPage.tsx:92-95`). The Facilities tab itself is not gated on ABDM being enabled (`AbdmConfigDrawer.tsx:1059-1069`). No role or permission check.

**Flow**
1. The user opens the ABDM drawer and the Facilities tab. The system reads facilities and counters from the mock service and registrations from the M4 store.
2. Draft, submitted and rejected registrations are listed first, then locations that have a saved HFR ID or a counter.
3. The user searches, opens a row, uses its menu, or clicks "Add facility".

**Fields:** search box | text | optional | none | empty | editable.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M4-001 | Facilities tab opens and no facility or registration exists | Empty table; organisation locations are not listed | No facility added yet | Add facility | WORKING (frontend) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:382, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1290-1309 |
| M4-002 | A location has a saved HFR ID or a counter | Row shows Facility / Location, HFR Facility ID, Patient Display Name, Status, Counters | Columns as named | Row click or menu | WORKING (frontend) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:869-899, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:927-1001 |
| M4-003 | A registration is draft, submitted or rejected and the location is not already a saved row | Listed first; ID column shows Facility ID, else tracking ID, else "—" | Registration draft / Submitted / Rejected | Continue / Check status / Edit | WORKING (frontend) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:388-396, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:901-916 |
| M4-004 | Status pills | HIP linked and/or HIU linked when linked; otherwise the registration status; approved but unlinked shows HFR not linked | HFR not linked / Registration draft / Submitted / Rejected / HIP linked / HIU linked | — | WORKING (frontend) | src/lib/abdm/m4Registry.ts:549-560, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:875-883 |
| M4-005 | A saved row has a HIP or HIU link error | Extra red pill per failed role | HIP failed / HIU failed | Retry from menu or details | WORKING (frontend) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:978-987 |
| M4-006 | User types in the list search box | Filters on location, facility name, HFR ID or status text | Placeholder: Search facilities by location, HFR ID, or status... | — | WORKING (frontend) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:915-924, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1279-1288 |
| M4-007 | Row menu is opened | Draft: Continue. Submitted: Check status. Rejected: Edit. Saved: View details, plus Retry HIP / Retry HIU only when that role has an error | Menu labels as named | Opens drawer | WORKING (frontend) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1003-1057 |
| M4-008 | Draft, submitted or rejected row is clicked | Draft and rejected open the Register view; submitted opens the status view. A rejected row therefore does not show the rejection reason | Register Health Facility (HFR) / Facility Registration Status | Edit and resubmit | WORKING (frontend) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1297-1307 |
| M4-009 | A draft or submitted registration is saved while the drawer stays open | The table is not recomputed (the row memo does not depend on the registry), so the new row is missing until the ABDM drawer is reopened. Confirmed in the running app after both Save draft and Submit | none | Close and reopen the ABDM drawer | WORKING (frontend) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:356-396, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1838 |

![M4-001](screenshots/M4-001-facilities-empty.png)
*Covers M4-001, M4-009.*

![M4-002](screenshots/M4-002-facilities-statuses.png)
*Covers M4-002, M4-003, M4-004, M4-005, M4-006, M4-008.*

![M4-007](screenshots/M4-007-facility-row-menu.png)
*Covers M4-007.*

**Screenshot IDs:** M4-001-facilities-empty, M4-002-facilities-statuses, M4-007-facility-row-menu


**Statuses**

```mermaid
stateDiagram-v2
  [*] --> NotLinked: "HFR not linked"
  NotLinked --> Draft: "Next step or Save draft"
  Draft --> Submitted: "Submit to HFR"
  Submitted --> Rejected: "Rejected (simulator only)"
  Rejected --> Submitted: "Resubmit"
  Submitted --> Linked: "Approved on Check status (simulator only)"
  Submitted --> Approved: "Approved on Submit (simulator only)"
  NotLinked --> Linked: "Found facility saved"
  state "Approved, not linked" as Approved
  state "HIP linked / HIU linked" as Linked
```

`Approved, not linked` shows as "HFR not linked" and has no way forward (M4-044, confirmed in the running app).

**Data saved:** read only here. Never stored: not applicable.

**Edge cases:** M4-009 (stale table, confirmed in the running app); counters count is 0 for pending registrations (`AbdmConfigDrawer.tsx:907`).

**Acceptance criteria**
- Given no facility was ever added, When the Facilities tab is opened, Then "No facility added yet" is shown and no organisation location is listed.
- Given a registration with status draft, When its row menu is opened, Then only "Continue" is offered.

#### F2. Find facility

- **Goal and user:** administrator finds an existing HFR facility before registering a new one.
- **Entry point:** "Add facility". Component `FacilityLinkDrawer`, view `search` (`src/app/components/abdm/FacilityLinkDrawer.tsx:606-804`).
- **Preconditions and gating:** none; search works when ABDM is not enabled (`mockService.ts:1111-1117`).

**Flow**
1. The drawer "Find facility" opens.
2. The user enters any of the fields and clicks "Find facility".
3. The system filters three built-in facilities and shows "Matching facilities (n)" or the not-found panel.

**Fields**

| Name | Type | Required | Validation | Default | Locked/editable |
|---|---|---|---|---|---|
| HFR Facility ID (optional) | text | No | upper-cased, max 12 | empty | editable |
| Facility name | text | No | substring match | empty | editable |
| Ownership | select: Private, Government, Public-Private Partnership | No | exact match | Any ownership | editable |
| State | select: Delhi, Maharashtra, Karnataka, Tamil Nadu | No | exact match | Any state | editable |
| District | select | No | exact match | Any district | disabled until a state is chosen |

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M4-010 | Add facility is clicked | Second drawer opens on the search view | Find facility — Search ABDM HFR by Facility ID, or name, ownership, state and district | Enter search | WORKING (frontend) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1283-1287, src/app/components/abdm/FacilityLinkDrawer.tsx:545-557 |
| M4-011 | HFR Facility ID is typed | Upper-cased, cut at 12 characters; no format check. When present, all other search fields are ignored | Placeholder: e.g. IN0710001234 | Find facility | WORKING (frontend) | src/app/components/abdm/FacilityLinkDrawer.tsx:610-617, src/lib/abdm/m4Registry.ts:318-343 |
| M4-012 | State is not selected | District list is disabled; choosing a state resets the district | Any district | Select state | WORKING (frontend) | src/app/components/abdm/FacilityLinkDrawer.tsx:644-676 |
| M4-013 | Find facility is clicked (any or no criteria) | Searches a hard-coded list of 3 facilities; empty criteria return all 3. No field is mandatory | Matching facilities (n) | Select a result | MOCKED | src/lib/abdm/m4Registry.ts:160-203, src/lib/abdm/m4Registry.ts:304-360, src/app/components/abdm/FacilityLinkDrawer.tsx:238-259 |
| M4-014 | No facility matches | Dashed panel with a register link | No matching facility found in HFR / Verify the Facility ID or details, or register your facility below. / Not listed? Register facility | Register or change search | WORKING (frontend) | src/app/components/abdm/FacilityLinkDrawer.tsx:699-715 |
| M4-015 | The search call returns an error | Error notice and empty result panel. The mock search only fails if the registry code throws | HFR search failed. | Retry | NEEDS BACKEND | src/app/components/abdm/FacilityLinkDrawer.tsx:250-252, src/lib/abdm/mockService.ts:1111-1117 |
| M4-016 | Search view is shown (before any search) | Register facility button is always present, not only after a failed search | Register facility | Opens Register view | WORKING (frontend) | src/app/components/abdm/FacilityLinkDrawer.tsx:678-689 |

![M4-010](screenshots/M4-010-find-facility.png)
*Covers M4-010, M4-011, M4-012, M4-016.*

![M4-013](screenshots/M4-013-find-results-selected.png)
*Covers M4-013, M4-017.*

![M4-014](screenshots/M4-014-facility-not-found.png)
*Covers M4-014.*

**Screenshot IDs:** M4-010-find-facility, M4-013-find-results-selected, M4-014-facility-not-found


**Statuses:** none.

```mermaid
flowchart LR
  A["Find facility"] --> B{"Match?"}
  B -->|"yes"| C["Matching facilities"]
  B -->|"no"| D["No matching facility found in HFR"]
  A --> E["Register facility (always shown)"]
  D --> E
```

**Data saved:** nothing. Search criteria are not stored.

**Edge cases:** an ID that does not match returns no result even if the name would.

**Acceptance criteria**
- Given the search view, When "Find facility" is clicked with "zzz" as name, Then "No matching facility found in HFR" and "Not listed? Register facility" are shown.

#### F3. Link a found facility

- **Goal and user:** attach a found facility to a MantraAssist location and link it as HIP and HIU.
- **Entry point:** click a search result (`FacilityLinkDrawer.tsx:721-797`).
- **Preconditions and gating:** a location not already used; valid patient name; ABDM enabled for the organisation for linking. No HPID is needed on this path.

**Flow**
1. The user clicks a result and picks "MantraAssist Location".
2. The user checks "Name shown to patients" and clicks "Save".
3. The system writes an approved registration, links HIP then HIU, saves the facility on the location (status `linked`, or `id_saved` if HIP failed) and closes the drawer (`AbdmConfigDrawer.tsx:1811-1840`). The drawer then reloads the list and shows any link error.

**Fields**

| Name | Type | Required | Validation | Default | Locked/editable |
|---|---|---|---|---|---|
| MantraAssist Location | select | Yes | not already used | empty | editable |
| Name shown to patients | text | Yes | 1–15 letters, numbers, spaces | facility name, cleaned, 15 chars | editable |

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M4-017 | A result is clicked | Panel opens with MantraAssist Location and Name shown to patients (pre-filled: facility name, letters/digits/spaces, first 15) | MantraAssist Location * / Name shown to patients * / n/15 | Pick location, Save | WORKING (frontend) | src/app/components/abdm/FacilityLinkDrawer.tsx:721-797 |
| M4-018 | Location list is shown | Physical India locations of the organisation; a location already used by a facility or registration is disabled. Online locations are excluded | <name> (Already used) | Choose another | WORKING (frontend) | src/app/components/abdm/FacilityLinkDrawer.tsx:464-489, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:249-282, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:398-406 |
| M4-019 | No location chosen or name invalid | Save is disabled | Max 15 characters, letters, numbers and spaces only. | Correct input | WORKING (frontend) | src/app/components/abdm/FacilityLinkDrawer.tsx:775-796, src/lib/abdm/m4Registry.ts:254-257 |
| M4-020 | Selected facility ID is already held by another registration in this organisation | Not marked in the result list; Save is refused | Facility <ID> is already registered in this organization. | Choose another facility | WORKING (frontend) | src/lib/abdm/m4Registry.ts:451-453, src/app/components/abdm/FacilityLinkDrawer.tsx:300-301 |
| M4-021 | Save succeeds | A registration is written as approved, then HIP and HIU are linked, the facility is saved on the location and the drawer closes | Facility <ID> saved and linked as HIP & HIU. | View details | MOCKED | src/app/components/abdm/FacilityLinkDrawer.tsx:280-299, src/lib/abdm/m4Registry.ts:446-486, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1811-1836 |
| M4-022 | Save succeeds | Values HFR never returned are stored: latitude 28.6139, longitude 77.2090, Mon–Fri, 09:00 AM - 06:00 PM, proof file verified-hfr-record.pdf, 10 beds, declaration accepted = true | none | — | MOCKED | src/lib/abdm/m4Registry.ts:464-483 |
| M4-023 | One or both roles fail to link | Facility is kept; warning toast; error notice in the ABDM drawer; list shows HIP failed / HIU failed | Facility saved, but linking had an issue: ABDM Bridge Error (HFR-1042): Unable to link <ID> as <HIP\|HIU>. Please retry. | Retry HIP / Retry HIU | MOCKED | src/app/components/abdm/FacilityLinkDrawer.tsx:282-285, src/lib/abdm/m4Registry.ts:501-516, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1830-1834 |
| M4-024 | ABDM is not enabled for the organisation when Save is pressed | The approved registration is written first, then linking is refused. No list row is created, and after the drawer is reopened the location shows as Already used. Confirmed in the running app | ABDM is not switched on for this organization. | No in-product recovery | WORKING (frontend) | src/app/components/abdm/FacilityLinkDrawer.tsx:281-301, src/lib/abdm/mockService.ts:192-195, src/lib/abdm/mockService.ts:1137-1140, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:388-396 |

![M4-019](screenshots/M4-019-invalid-patient-name.png)
*Covers M4-019.*

![M4-020](screenshots/M4-020-already-registered.png)
*Covers M4-020.*

![M4-021](screenshots/M4-021-facility-details-linked.png)
*Covers M4-021, M4-048, M4-049, M4-050, M4-053.*

![M4-023](screenshots/M4-023-facility-link-failed.png)
*Covers M4-023, M4-051, M4-052, M4-054.*

![M4-024](screenshots/M4-024-abdm-off-save-refused.png)
*Covers M4-024.*

Shown in images of other features: M4-017 → M4-013-find-results-selected.png.

**Screenshot IDs:** M4-013-find-results-selected, M4-019-invalid-patient-name, M4-020-already-registered, M4-021-facility-details-linked, M4-023-facility-link-failed, M4-024-abdm-off-save-refused


**Statuses**

```mermaid
stateDiagram-v2
  Selected --> Approved: "Save"
  Approved --> BothLinked: "HIP and HIU succeed"
  Approved --> PartlyLinked: "one role fails"
  Approved --> Unlinked: "both fail"
  Approved --> Orphaned: "ABDM not enabled"
  PartlyLinked --> BothLinked: "Retry"
  Unlinked --> BothLinked: "Retry HIP and Retry HIU"
```

**Data saved:** `mantra_abdm_m4_hfr_v1[org][location]` (registration, link flags, link errors); `mantra_abdm_mock_v1[org].hipIds` and `.facilityMeta` (ID, display name, status, locationId). Never stored: nothing sensitive is entered.

**Edge cases:** M4-022 (fabricated values), M4-024 (orphaned record, confirmed in the running app).

**Acceptance criteria**
- Given ABDM is on and New Delhi Branch is free, When the user saves IN0710001234 with name "Mantra Care Eye", Then "Facility IN0710001234 saved and linked as HIP & HIU." appears and the row shows "HIP linked" and "HIU linked".
- Given IN0710001234 is held by one location, When it is saved on another, Then "Facility IN0710001234 is already registered in this organization." is shown.

#### F4. Register facility (HFR)

- **Goal and user:** a team member with an HPID registers a facility that is not in HFR.
- **Entry point:** "Register facility" or "Not listed? Register facility"; row "Continue" or "Edit". View `register` (`FacilityLinkDrawer.tsx:806-1426`).
- **Preconditions and gating:** signed-in user (matched to a team member by email or name) has an HPID or HPR ID (`:167-179`).

**Flow**
1. The system checks the HPID. Without it, only the gate message and "Open Team" are shown.
2. The user picks "MantraAssist Location"; address details are copied.
3. Step "1. Basic & Address", "Next step"; step "2. Services & Type", "Next step"; step "3. Beds & Submit".
4. The user accepts the declaration and clicks "Submit to HFR". The system validates all steps and records the result.

**Fields**

| Name | Type | Required | Validation | Default | Locked/editable |
|---|---|---|---|---|---|
| MantraAssist Location | select | Yes | chosen, not used | empty | locked on Continue/Edit |
| Facility Name | text | Yes | non-blank only | location name | editable |
| Operational Status | select: Functional, Non-Functional, Under Construction | Yes | — | Functional | editable |
| Address Line 1 | text | Yes | non-blank | from location | read-only if location has address |
| Address Line 2 (optional) | text | No | — | empty | editable |
| State | select (4 states) | Yes | — | from location if one of the 4 | editable |
| District | select | Yes | — | from location city if it matches | editable |
| Sub-district | select (text until a district is chosen) | Yes | non-blank | empty | editable |
| Pincode | text | Yes | 6 digits | from location | editable |
| Latitude / Longitude | text | Yes | non-blank only, no range | empty | editable |
| Working Days | day chips Mon–Sun | If Functional | at least one | location days, else Mon–Sat | locked if location supplies days |
| Opening Hours | text | If Functional | non-blank only | location hours, else 09:00 - 18:00 | editable |
| Address Proof Type | select: Electricity Bill, Water Bill, Lease / Rent Agreement, Municipal Registration Certificate, Property Tax Receipt | Yes | — | empty | editable |
| Address Proof File | file (.pdf,.jpg,.jpeg,.png) | Yes | name only | empty | editable |
| Public Mobile / Public Email (optional) | tel / email | No | none | from location | editable |
| Ownership | select | Yes | — | Private | editable |
| Government Subtype | select: Central Government, State Government, Local Body | If Government | — | empty | editable |
| Central Subtype | select (4 options) | If Central Government | — | empty | editable |
| System of Medicine | select (8) | Yes | non-blank | stored "Allopathy" (M4-036) | editable |
| Facility Type | select: Clinic, Hospital, Diagnostic Centre, Pharmacy | Yes | — | Clinic | editable |
| Facility Subtype | select by type | Yes | — | empty | editable |
| Type of Service | chips (6) | Yes | at least one | Outpatient (OPD) | editable |
| Specialities offered at this facility | checkbox + chips (10) | No | at least one if ticked | off | editable |
| Programme IDs (optional) | chips of programme names (5); no ID value can be typed | No | — | none | editable |
| Total Beds / Total Ventilators | number | Yes | 0 or more | 0 | editable |
| ICU Beds / General Beds / Dental Chairs (optional) | number | No | none | 0 | editable |
| I accept the declaration above | checkbox | Yes | ticked | off | editable |

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M4-025 | Register view opens and the signed-in user has no HPID or HPR ID | Form, stepper, Save draft and Next are hidden | HPID required to register a facility / Only a logged-in team member with a linked Healthcare Professionals ID (HPID) can submit a new HFR facility registration. Link or create your HPID in Settings → Team → HPR first. | Open Team | WORKING (frontend) | src/app/components/abdm/FacilityLinkDrawer.tsx:167-179, src/app/components/abdm/FacilityLinkDrawer.tsx:809-824 |
| M4-026 | Open Team is clicked | Both drawers close and /settings/team opens (not the HPR tab itself) | Open Team | Open own member, HPR tab | WORKING (frontend) | src/app/components/abdm/FacilityLinkDrawer.tsx:818-823, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1806-1810 |
| M4-027 | A location is chosen | Name, address line 1, state, district, PIN, working days, hours, public mobile/email and patient name are copied from the location. Address line 1 and working days become read-only when the location supplies them | From location | Complete step 1 | WORKING (frontend) | src/app/components/abdm/FacilityLinkDrawer.tsx:428-462, src/app/components/abdm/FacilityLinkDrawer.tsx:891-902, src/app/components/abdm/FacilityLinkDrawer.tsx:1015-1052 |
| M4-028 | Drawer was opened with a location (Continue / Edit) | Location picker is locked | MantraAssist Location * | — | WORKING (frontend) | src/app/components/abdm/FacilityLinkDrawer.tsx:828 |
| M4-029 | Next step or Save draft with no location | Blocked | Select a MantraAssist location first. | Select location | WORKING (frontend) | src/app/components/abdm/FacilityLinkDrawer.tsx:308-311, src/app/components/abdm/FacilityLinkDrawer.tsx:328-331 |
| M4-030 | Step 1 field missing or invalid on Next step | Stays on step 1; first failing rule shown | Facility name is required. / Operational status is required. / Address line 1 is required. / State is required. / District is required. / Sub-district is required. / Valid 6-digit pincode is required. / Latitude and longitude are required. / Address proof type is required. / Address proof file is required. | Fill field | WORKING (frontend) | src/lib/abdm/m4Registry.ts:363-381, src/app/components/abdm/FacilityLinkDrawer.tsx:327-340 |
| M4-031 | Operational Status is Functional | Working days and opening hours are mandatory (marked *); otherwise (optional) | Working days are required when the facility is functional. / Opening hours are required when the facility is functional. | — | WORKING (frontend) | src/lib/abdm/m4Registry.ts:372-379, src/app/components/abdm/FacilityLinkDrawer.tsx:1018 |
| M4-032 | An address proof file is chosen | Only the file name is kept; no upload, size or content check | Selected: <file name> | — | MOCKED | src/app/components/abdm/FacilityLinkDrawer.tsx:1082-1098 |
| M4-033 | Ownership = Government | Government Subtype * appears; for Central Government also Central Subtype * | Government subtype is required. / Central Government subtype 2 is required. | Select subtype | WORKING (frontend) | src/lib/abdm/m4Registry.ts:385-388, src/app/components/abdm/FacilityLinkDrawer.tsx:1145-1187 |
| M4-034 | Step 2 field missing | Blocked | Ownership is required. / System of medicine is required. / Facility type is required. / Facility subtype is required. / Select at least one type of service. | Fill field | WORKING (frontend) | src/lib/abdm/m4Registry.ts:383-392 |
| M4-035 | Specialities offered at this facility is ticked | Speciality chips appear; at least one required | Specialities are required when specialities are offered. | Pick a speciality | WORKING (frontend) | src/lib/abdm/m4Registry.ts:393-395, src/app/components/abdm/FacilityLinkDrawer.tsx:1271-1310 |
| M4-036 | System of Medicine is left untouched | The draft stores "Allopathy", which is not one of the listed options, although the list shows "Modern Medicine (Allopathy)" | none | Re-select the option | WORKING (frontend) | src/app/components/abdm/FacilityLinkDrawer.tsx:107, src/app/components/abdm/FacilityLinkDrawer.tsx:1189-1201, src/lib/abdm/m4MasterData.ts:79-88 |
| M4-037 | Step 3 bed counts negative or not a number | Blocked | Total beds must be 0 or more. / Total ventilators must be 0 or more. | Correct | WORKING (frontend) | src/lib/abdm/m4Registry.ts:397-401 |
| M4-038 | Step 3 declaration not ticked | Submit blocked. Declaration text is a placeholder | Please accept the declaration before submitting. / [Placeholder for NHA-approved wording] I declare that the facility details, operational status, address proof, and infrastructure counts submitted for HFR registration are true and accurate to the best of my knowledge. | Tick | WORKING (frontend) | src/lib/abdm/m4Registry.ts:402, src/lib/abdm/m4MasterData.ts:9-10, src/app/components/abdm/FacilityLinkDrawer.tsx:1406-1420 |
| M4-039 | A step tab is clicked | Jumps to any step without validation; Back also does not validate. Submit re-checks all three steps and shows an earlier-step error at the top of the drawer | 1. Basic & Address / 2. Services & Type / 3. Beds & Submit | Go to the failing step | WORKING (frontend) | src/app/components/abdm/FacilityLinkDrawer.tsx:831-854, src/lib/abdm/m4Registry.ts:415-418, src/app/components/abdm/FacilityLinkDrawer.tsx:355-358 |
| M4-040 | Next step passes or Save draft is clicked | Draft stored for the location (Next saves silently) | Facility registration draft saved. | Continue later | WORKING (frontend) | src/app/components/abdm/FacilityLinkDrawer.tsx:307-340 |

![M4-025](screenshots/M4-025-hpid-required.png)
*Covers M4-025, M4-026, M4-047.*

![M4-027](screenshots/M4-027-register-step1.png)
*Covers M4-027, M4-028, M4-031, M4-032, M4-039, M4-040.*

![M4-029](screenshots/M4-029-register-step1-error.png)
*Covers M4-029, M4-030.*

![M4-033](screenshots/M4-033-register-step2-government.png)
*Covers M4-033, M4-034, M4-035.*

![M4-037](screenshots/M4-037-register-step3-declaration.png)
*Covers M4-037, M4-038.*

**Screenshot IDs:** M4-025-hpid-required, M4-027-register-step1, M4-029-register-step1-error, M4-033-register-step2-government, M4-037-register-step3-declaration


**Statuses:** draft → submitted (see F1 diagram).

```mermaid
flowchart LR
  G{"HPID linked?"} -->|"no"| H["Gate and Open Team"]
  G -->|"yes"| S1["1. Basic and Address"] --> S2["2. Services and Type"] --> S3["3. Beds and Submit"] --> X["Submit to HFR"]
```

**Data saved:** `mantra_abdm_m4_hfr_v1[org][location]`: all form values, step, status, tracking ID, updatedAt; file names only. Never stored: file contents.

**Edge cases:** M4-036, M4-039; a draft carries over form values if the location is changed.

**Acceptance criteria**
- Given a user without HPID, When "Register facility" is clicked, Then "HPID required to register a facility" is shown and there is no "Submit to HFR".
- Given step 1 with no file, When "Next step" is clicked, Then "Address proof file is required." is shown (after earlier rules pass).

#### F5. Submission status and outcomes

- **Goal and user:** follow a submitted registration.
- **Entry point:** after submit, or row "Check status". View `status` (`FacilityLinkDrawer.tsx:1428-1471`).
- **Preconditions:** a registration exists; ABDM enabled for the organisation to submit.

**Flow**
1. Submit returns submitted (default), approved or rejected (simulator).
2. Submitted: the view offers "Check status". Rejected: reason and "Edit registration".
3. Approval through "Check status" links HIP and HIU automatically; approval on submit does not.

**Fields:** none.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M4-041 | Submit to HFR passes (no simulation) | Status submitted, tracking ID HFR-TRK-nnnnnn, status view shown | Submitted to HFR (<tracking ID>). / Your facility registration (<tracking ID>) is pending HFR verification. | Check status | MOCKED | src/lib/abdm/m4Registry.ts:419-443, src/app/components/abdm/FacilityLinkDrawer.tsx:359-377, src/app/components/abdm/FacilityLinkDrawer.tsx:1460-1468 |
| M4-042 | Check status on a submitted registration (no simulation) | Nothing changes; status never advances by itself | Current status: submitted (<tracking ID>). | Wait (no callback exists) | NEEDS BACKEND | src/app/components/abdm/FacilityLinkDrawer.tsx:383-426 |
| M4-043 | A pending registration is approved on Check status | Facility ID assigned, HIP and HIU linked automatically, drawer closes. Only reachable with the simulator | HFR Registration approved (<Facility ID>). | View details | MOCKED | src/app/components/abdm/FacilityLinkDrawer.tsx:385-409 |
| M4-044 | Approval is returned directly on Submit | Facility saved with status "ID saved"; HIP/HIU are not linked and the details drawer offers no link button. Confirmed in the running app | HFR Registration approved (<Facility ID>). | No in-product way to link | MOCKED | src/app/components/abdm/FacilityLinkDrawer.tsx:360-375, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1824-1825, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1457-1522 |
| M4-045 | HFR rejects | Status view with red reason and Edit registration (returns to step 1) | HFR Registration rejected. / Simulated ABDM rejection: Address proof image unclear. Please update and resubmit. / HFR rejected this registration. / Edit registration | Edit, resubmit (same tracking ID) | MOCKED | src/lib/abdm/m4Registry.ts:439-442, src/app/components/abdm/FacilityLinkDrawer.tsx:411-421, src/app/components/abdm/FacilityLinkDrawer.tsx:1444-1458 |
| M4-046 | Submit when ABDM is not enabled for the organisation | Call is refused before the error handler; no message is shown | none (internal: ABDM is not switched on for this organization.) | Enable ABDM (see GEN) | WORKING (frontend) | src/lib/abdm/mockService.ts:1119-1126, src/app/components/abdm/FacilityLinkDrawer.tsx:353-380 |
| M4-047 | Submit is attempted without HPID at service level | Refused (the button is hidden in that case) | A logged-in user with a linked HPID is required to register a facility. | — | WORKING (frontend) | src/lib/abdm/m4Registry.ts:412-414 |

![M4-041](screenshots/M4-041-registration-submitted.png)
*Covers M4-041, M4-042.*

![M4-043](screenshots/M4-043-check-status-approved.png)
*Covers M4-043.*

![M4-044](screenshots/M4-044-approved-not-linked.png)
*Covers M4-044, M4-055.*

![M4-045](screenshots/M4-045-registration-rejected.png)
*Covers M4-045.*

![M4-046](screenshots/M4-046-abdm-off-submit-silent.png)
*Covers M4-046.*

Shown in images of other features: M4-047 → M4-025-hpid-required.png.

**Screenshot IDs:** M4-041-registration-submitted, M4-043-check-status-approved, M4-044-approved-not-linked, M4-045-registration-rejected, M4-046-abdm-off-submit-silent, M4-025-hpid-required


**Statuses:** draft → submitted → approved | rejected; rejected → submitted (same tracking ID, `m4Registry.ts:420`). There is no other transition.

```mermaid
stateDiagram-v2
  draft --> submitted
  submitted --> approved
  submitted --> rejected
  rejected --> submitted
```

**Data saved:** `status`, `trackingId`, `facilityId`, `rejectionReason` in the M4 HFR store.

**Edge cases:** M4-046 (silent failure).

**Acceptance criteria**
- Given a submitted registration and no ABDM response, When "Check status" is clicked, Then "Current status: submitted (HFR-TRK-nnnnnn)." appears and nothing changes.

#### F6. Facility details, HIP/HIU linking and retry

- **Goal and user:** view a saved facility, change the patient-facing name, recover a failed link.
- **Entry point:** row click or "View details"; drawer inside `AbdmConfigDrawer.tsx:1385-1796`. Counters on the same drawer are covered in the general configuration chapter.
- **Preconditions:** saved facility row.

**Flow**
1. The drawer shows HFR Facility ID, patient name and HIP/HIU chips.
2. The user edits the name and clicks "Save changes".
3. If a role failed, the user clicks "Retry HIP" or "Retry HIU".

**Fields**

| Name | Type | Required | Validation | Default | Locked/editable |
|---|---|---|---|---|---|
| HFR Facility ID | display | — | — | saved ID | locked |
| Name shown to patients | text | for linking | 0–15 to save, 1–15 to link; letters, numbers, spaces | saved name | editable |

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M4-048 | View details on a saved row | Drawer titled with the location; subtitle HFR Facility ID | HFR Facility ID: <ID> / ABDM Facility Details / Not linked to HFR | — | WORKING (frontend) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1385-1427 |
| M4-049 | Name shown to patients is edited | Save changes enabled only when changed and valid (empty allowed here); saves the name only, does not re-send it to the HIP/HIU link record | Max 15 characters, letters, numbers and spaces only. | Save changes | WORKING (frontend) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1394-1398, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1429-1491, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:546-569 |
| M4-050 | Save changes succeeds | Toast, bottom centre | Saved changes for <location> | — | WORKING (frontend) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:564-568 |
| M4-051 | Role chips | Show state per role | HIP linked / HIP failed / HIP not linked; HIU linked / HIU failed / HIU not linked | — | WORKING (frontend) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1459-1480 |
| M4-052 | A role has a link error | Red box with the error and Retry button | ABDM Bridge Error (HFR-1042): Unable to link <ID> as <role>. Please retry. / Retry HIP / Retry HIU | Retry | MOCKED | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1493-1522 |
| M4-053 | Retry succeeds | Role linked, error cleared | Facility linked as HIP. / Facility linked as HIU. | — | MOCKED | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:408-440, src/lib/abdm/m4Registry.ts:518-525 |
| M4-054 | Retry with an empty or invalid display name | Refused | Name shown to patients must be 1–15 characters, letters, numbers and spaces only. / Name shown to patients must be 1–15 characters with letters, numbers, and spaces only. | Enter a name | WORKING (frontend) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:411-416, src/lib/abdm/m4Registry.ts:498-500 |
| M4-055 | Facility is not HIP linked | Counters & Scan and Share QRs section is blocked | Link this facility as HIP above to add Scan & Share counters and generate QRs. | Link as HIP | WORKING (frontend) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1531-1534 |
| M4-056 | User wants to unlink, delete or edit an approved facility or delete a draft | No control exists | none | — | NOT BUILT | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1003-1057, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1417-1524 |
| M4-057 | ABDM bridge registration (bridge ID, HIP name/type, active flag) | No screen or field exists; "linked" is a local flag | none | — | NOT BUILT | src/lib/abdm/m4Registry.ts:488-526 |
| M4-058 | A location with a saved facility is renamed | When the ABDM drawer is next open, hospital IDs, counters, queue, visits, appointments and the M4 record are re-keyed by location ID; old names kept as aliases for old QRs. Drafts with no saved facility are not moved | none | Open ABDM drawer after renaming | WORKING (frontend) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:365-380, src/lib/abdm/mockService.ts:389-446, src/lib/abdm/m4Registry.ts:283-302 |


Shown in images of other features: M4-048 → M4-021-facility-details-linked.png; M4-049 → M4-021-facility-details-linked.png; M4-050 → M4-021-facility-details-linked.png; M4-051 → M4-023-facility-link-failed.png; M4-052 → M4-023-facility-link-failed.png; M4-053 → M4-021-facility-details-linked.png; M4-054 → M4-023-facility-link-failed.png; M4-055 → M4-044-approved-not-linked.png.

**Screenshot IDs:** M4-021-facility-details-linked, M4-023-facility-link-failed, M4-044-approved-not-linked


**Statuses**

```mermaid
stateDiagram-v2
  NotLinked --> Linked: "link succeeds"
  NotLinked --> Failed: "link fails"
  Failed --> Linked: "Retry succeeds"
```

Applies to HIP and HIU independently. No transition back from Linked.

**Data saved:** `hipLinked`, `hiuLinked`, `hipLinkError`, `hiuLinkError`, `patientDisplayName` (M4 store); `displayName`, `status` (mock ABDM store). HIU retry updates only the M4 store.

**Edge cases:** M4-055 combined with M4-044 leaves no action.

**Acceptance criteria**
- Given a row with "HIP failed", When "Retry HIP" succeeds, Then "Facility linked as HIP." appears and the chip reads "HIP linked".

#### F7. Organisation locations (changed existing screen)

- **Goal and user:** maintain the addresses that facility registration copies.
- **Entry point:** Settings > Organization, location cards. Component `OrganizationDetailDrawer` (`Settings.tsx:5149`).
- **Preconditions and gating:** none. The changes apply with ABDM on or off.
- **Flow:** 1. Expand a location. 2. Choose State, then City. 3. Enter "ZIP / PIN". The system saves to `mantra_org_locations_<orgId>`.

**Fields**

| Name | Type | Required | Validation | Default | Locked/editable |
|---|---|---|---|---|---|
| State | dropdown (12 Indian states) | No | — | location value | editable |
| City | dropdown by state | No | — | first city when state changes and old city is not listed | disabled until state |
| ZIP / PIN | text | No | none | location value | editable |

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M4-059 | Organisation location card is edited | State and City are dropdowns limited to 12 Indian states and their listed cities for every organisation, India or not; City disabled until State chosen | Select state... / Select city... / Select state first / ZIP / PIN | Pick state and city | WORKING (frontend) | src/app/components/settings/OrganizationDetailDrawer.tsx:372-387, src/app/components/settings/OrganizationDetailDrawer.tsx:2102-2196 |
| M4-060 | Organisation is India (demo org or country India) and has no saved locations | Defaults are New Delhi, Mumbai, Bengaluru branches and Online with IST | New Delhi Branch / Mumbai Branch / Bengaluru Branch | — | WORKING (frontend) | src/app/components/settings/OrganizationDetailDrawer.tsx:390-470 |
| M4-061 | Organisation is not India | US defaults stay, but the state list still offers Indian states only | California Branch / New York Branch | — | WORKING (frontend) | src/app/components/settings/OrganizationDetailDrawer.tsx:464-495, src/app/components/settings/OrganizationDetailDrawer.tsx:2118-2125 |
| M4-062 | Any team list is read | Stored member locations California, California Branch, New York and Online are removed; if none remain, New Delhi, Mumbai, Bengaluru are assigned, for all organisations | none | — | WORKING (frontend) | src/lib/teamStore.ts:111-126 |
| M4-063 | OrganizationLocationsSection (also changed) | Imported by Settings but never rendered | none | — | NOT BUILT | src/app/pages/Settings.tsx:32, src/app/components/settings/OrganizationLocationsSection.tsx:87 |

![M4-059](screenshots/M4-059-org-location-india.png)
*Covers M4-059, M4-060.*

![M4-061](screenshots/M4-061-org-location-non-india.png)
*Covers M4-061.*

**Screenshot IDs:** M4-059-org-location-india, M4-061-org-location-non-india


**Statuses:** none.

```mermaid
flowchart LR
  A["Select state"] --> B["Select city"] --> C["ZIP / PIN"]
```

**Data saved:** `mantra_org_locations_<orgId>`; `mantra_team_members` (rewritten locations, M4-062).

**Edge cases:** only 4 of the 12 states exist in HFR registration (`m4MasterData.ts:15-52`), so other states do not prefill.

**Acceptance criteria**
- Given any organisation, When the State dropdown is opened, Then only the 12 listed Indian states are offered (current behaviour, see Gaps).

#### F8. Professional registration number (changed existing screen)

- **Goal and user:** record a member's council registration number; used by HPR and by record requests (M3).
- **Entry point:** team member drawer > Personal Info (`TeamMemberDrawer.tsx:1169-1186`).
- **Preconditions and gating:** none; shown when ABDM is not enabled.
- **Flow:** 1. Open a member. 2. Type the number. 3. "Save Changes"; the system writes it to the team store.

**Fields:** PROFESSIONAL REGISTRATION NUMBER | text | No | trimmed only | stored value (blank from some entry points) | editable.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M4-064 | Team member Personal Info tab is shown, ABDM enabled or not, any country | New field, optional free text | PROFESSIONAL REGISTRATION NUMBER / e.g. MCI-12345 | Save Changes | WORKING (frontend) | src/app/components/TeamMemberDrawer.tsx:1169-1186 |
| M4-065 | Member is opened from the sidebar profile and saved | Trimmed value stored on the team member | Profile updated successfully | — | WORKING (frontend) | src/app/components/TeamMemberDrawer.tsx:2468, src/app/components/layout/MainLayout.tsx:67-75 |
| M4-066 | Member is opened from Settings > Team or /profile and saved | The field loads blank because these callers omit it; Save Changes overwrites the stored number with blank. Confirmed in the running app (Settings > Team, checked with M3) | Profile updated successfully | Re-enter before saving | WORKING (frontend) | src/app/pages/Settings.tsx:12255-12266, src/app/pages/Profile.tsx:36-57, src/app/components/TeamMemberDrawer.tsx:708, src/app/components/TeamMemberDrawer.tsx:2455-2485 |

![M4-064](screenshots/M4-064-member-personal-info-abdm-off.png)
*Covers M4-064, M4-065, M4-066, M4-067.*

**Screenshot IDs:** M4-064-member-personal-info-abdm-off


**Statuses:** none.

```mermaid
flowchart LR
  A["Sidebar profile"] --> K["Number kept"]
  B["Settings Team or /profile"] --> L["Field blank, Save erases number"]
```

**Data saved:** `mantra_team_members` `registrationNumber` (also mirrored to the settings users key, `teamStore.ts:223-224`).

**Edge cases:** M4-066 (confirmed in the running app).

**Acceptance criteria**
- Given a number was saved from the sidebar profile, When the profile is reopened there, Then the number is shown.
- Target, currently failing: Given a saved number, When the member is saved from Settings > Team, Then the number must remain.

#### F9. HPR tab access

- **Goal and user:** each team member manages their own HPR identity; others may view.
- **Entry point:** team member drawer > tab "HPR" (`TeamMemberDrawer.tsx:856-870, 1693-1719`); component `MemberHprTab`.
- **Preconditions and gating:** ABDM enabled for the organisation. Editing only when the viewed member's email or name equals the signed-in user's.
- **Flow:** 1. Open a member. 2. Click "HPR". 3. Self view or read-only view is shown.

**Fields:** none (read-only view).

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M4-067 | ABDM is not enabled for the organisation | No HPR tab | none | Enable ABDM (see GEN) | WORKING (frontend) | src/app/components/TeamMemberDrawer.tsx:856, src/app/components/TeamMemberDrawer.tsx:1694 |
| M4-068 | ABDM is enabled for the organisation | HPR tab added after the existing tabs; organisation country is not checked | HPR | Open tab | WORKING (frontend) | src/app/components/TeamMemberDrawer.tsx:856-870, src/lib/abdm/index.ts:42-43 |
| M4-069 | Viewed member is not the signed-in user | Read-only summary: status, HPID, HPR ID, registration number. Self is decided by matching email or name | Read-only admin view: Only <name> can enter or submit their own HPID and Healthcare Professionals Registry (HPR) details. / HPR Status Summary / not_linked / Not linked / — | Ask the member | WORKING (frontend) | src/app/components/abdm/MemberHprTab.tsx:336-365, src/app/components/TeamMemberDrawer.tsx:1706-1718 |

![M4-068](screenshots/M4-068-hpid-create.png)
*Covers M4-068, M4-070, M4-072.*

![M4-069](screenshots/M4-069-hpr-admin-view.png)
*Covers M4-069, M4-103.*

Shown in images of other features: M4-067 → M4-064-member-personal-info-abdm-off.png.

**Screenshot IDs:** M4-064-member-personal-info-abdm-off, M4-068-hpid-create, M4-069-hpr-admin-view


**Statuses:** shown raw: not_linked, hpid_linked, draft, submitted, verified.

```mermaid
flowchart LR
  A{"ABDM on?"} -->|"no"| N["No HPR tab"]
  A -->|"yes"| B{"Own record?"}
  B -->|"yes"| S["Self view"]
  B -->|"no"| R["Read-only summary"]
```

**Data saved:** nothing.

**Edge cases:** two members with the same name are both treated as self by that name.

**Acceptance criteria**
- Given ABDM on, When a user opens another member's HPR tab, Then the read-only note is shown and no input is offered.

#### F10. Healthcare Professionals ID (HPID)

- **Goal and user:** a team member creates or links an HPID.
- **Entry point:** HPR tab, first card (`MemberHprTab.tsx:370-532`).
- **Preconditions and gating:** self view. All roles.

**Flow**
1. "Create HPID via Aadhaar": tick consent, enter Aadhaar and captcha, "Send Aadhaar OTP".
2. Enter OTP and mobile, "Verify OTP & Create HPID". The system generates an HPID locally.
3. Or "Link Existing HPID": enter it and click "Link HPID".

**Fields**

| Name | Type | Required | Validation | Default | Locked/editable |
|---|---|---|---|---|---|
| I give consent for Aadhaar authentication | checkbox | Yes | ticked | off | editable |
| Aadhaar Number (never stored) | password, numeric | Yes | 12 digits (no checksum) | empty | editable |
| Captcha (enter "ABDM7") | text | Yes | non-blank only | empty | editable |
| OTP | password, numeric | Yes | 6 digits | empty | editable |
| Mobile Number | tel | Yes | 10 digits | empty | editable |
| HPID (e.g. dr.sharma@hpr.abdm) | text | Yes (link mode) | contains @ | empty | editable |

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M4-070 | Self view, no HPID | Card with two modes; Create HPID via Aadhaar is default; consent text is a placeholder | Healthcare Professionals ID (HPID) / not_linked / Create HPID via Aadhaar / Link Existing HPID / [Placeholder for NHA-approved wording] I hereby give my voluntary consent to ABDM / NHA to verify my Aadhaar/identity details for generating and linking my Healthcare Professionals Registry (HPR) / Health Facility Registry (HFR) credentials. | Consent, Aadhaar, captcha | WORKING (frontend) | src/app/components/abdm/MemberHprTab.tsx:370-487, src/lib/abdm/m4MasterData.ts:6-7 |
| M4-071 | Send Aadhaar OTP without consent, 12 digits or captcha | Refused | Consent is required before requesting Aadhaar OTP. / Enter a valid 12-digit Aadhaar number. / Please enter the captcha. | Correct | WORKING (frontend) | src/lib/abdm/m4Registry.ts:590-595, src/app/components/abdm/MemberHprTab.tsx:173-187 |
| M4-072 | Captcha | Fixed label tells the user what to type; any non-blank text passes | Captcha (enter "ABDM7") * / Type ABDM7 | — | MOCKED | src/app/components/abdm/MemberHprTab.tsx:476-485, src/lib/abdm/m4Registry.ts:595 |
| M4-073 | An HPID already exists for the Aadhaar | Refused (simulator only) | An HPID already exists for this Aadhaar. Use 'Link existing HPID' instead. | Link Existing HPID | MOCKED | src/lib/abdm/m4Registry.ts:596-599 |
| M4-074 | OTP request passes | OTP and Mobile Number fields appear; nothing is sent. No resend control | OTP sent to Aadhaar-linked mobile. / 6-digit OTP (never stored) / 10-digit mobile | Enter OTP and mobile | MOCKED | src/app/components/abdm/MemberHprTab.tsx:488-527, src/lib/abdm/m4Registry.ts:600-601 |
| M4-075 | Verify with bad OTP or mobile format | Refused | Enter a 6-digit OTP. / Enter a valid 10-digit mobile number. | Correct | WORKING (frontend) | src/lib/abdm/m4Registry.ts:616-619 |
| M4-076 | OTP wrong or expired | Refused (simulator only; otherwise any 6 digits pass) | Incorrect OTP. Please try again. / OTP expired. Please request a new OTP. | Retry | MOCKED | src/lib/abdm/m4Registry.ts:614-615 |
| M4-077 | Verify passes | HPID generated as <name>.nnnn@hpr.abdm and stored; Aadhaar, OTP, captcha, mobile and consent are not stored. Mobile is not OTP-verified | HPID linked: <hpid> | Profile | MOCKED | src/lib/abdm/m4Registry.ts:620-638, src/app/components/abdm/MemberHprTab.tsx:194-214 |
| M4-078 | Link Existing HPID | Any text containing @ is accepted; no ownership check | HPID (e.g. dr.sharma@hpr.abdm) * / Link HPID / Enter a valid HPID (e.g., dr.sharma@hpr.abdm). / HPID linked: <hpid> | Profile | MOCKED | src/lib/abdm/m4Registry.ts:641-667, src/app/components/abdm/MemberHprTab.tsx:428-446 |
| M4-079 | Change HPID is clicked | Clears the HPID on screen only; the stored one remains until a new one is linked | Change HPID | Create or link another | WORKING (frontend) | src/app/components/abdm/MemberHprTab.tsx:393-399 |

![M4-071](screenshots/M4-071-hpid-otp-request-error.png)
*Covers M4-071.*

![M4-073](screenshots/M4-073-hpid-already-exists.png)
*Covers M4-073.*

![M4-074](screenshots/M4-074-hpid-otp-entry.png)
*Covers M4-074.*

![M4-075](screenshots/M4-075-hpid-otp-verify-error.png)
*Covers M4-075.*

![M4-076](screenshots/M4-076-hpid-otp-incorrect.png)
*Covers M4-076.*

![M4-077](screenshots/M4-077-hpid-linked-not-eligible.png)
*Covers M4-077, M4-079, M4-080, M4-087.*

![M4-078](screenshots/M4-078-hpid-link-existing.png)
*Covers M4-078.*

Shown in images of other features: M4-070 → M4-068-hpid-create.png; M4-072 → M4-068-hpid-create.png.

**Screenshot IDs:** M4-068-hpid-create, M4-071-hpid-otp-request-error, M4-073-hpid-already-exists, M4-074-hpid-otp-entry, M4-075-hpid-otp-verify-error, M4-076-hpid-otp-incorrect, M4-077-hpid-linked-not-eligible, M4-078-hpid-link-existing


**Statuses**

```mermaid
stateDiagram-v2
  not_linked --> otp_pending: "Send Aadhaar OTP"
  otp_pending --> hpid_linked: "Verify OTP"
  not_linked --> hpid_linked: "Link HPID"
```

`otp_pending` is screen state only. There is no unlink.

**Data saved:** `mantra_abdm_m4_hpr_v1[org][memberId]`: `hpid`, `hpidLinkedAt`, `hprStatus`. Never stored or logged: Aadhaar, OTP, captcha, mobile, consent (`m4Registry.ts:600, 620`).

**Edge cases:** no resend, no timer, no attempt limit.

**Acceptance criteria**
- Given consent is unticked, When "Send Aadhaar OTP" is clicked, Then "Consent is required before requesting Aadhaar OTP." is shown.
- Given a successful verify, Then local storage contains the HPID and neither the Aadhaar number nor the OTP.

#### F11. HPR professional profile

- **Goal and user:** a doctor, nurse or pharmacist completes their registry profile.
- **Entry point:** HPR tab, second card (`MemberHprTab.tsx:534-1062`).
- **Preconditions and gating:** self view; effective category Doctor, Nurse or Pharmacist.
- **Flow:** 1. "1. Personal". 2. "2. Registration". 3. "3. Work". "Next step" validates and saves; "Save draft" saves without validating; step tabs jump freely.

**Fields**

| Name | Type | Required | Validation | Default | Locked/editable |
|---|---|---|---|---|---|
| Salutation | select: Dr., Mr., Ms., Mrs., Prof. | Yes | — | Dr. | editable |
| Full Name (KYC locked) | display | — | — | member name | locked |
| KYC Address (locked) | display | — | — | fixed string | locked |
| Nationality | select: Indian, OCI / PIO, Foreign National | Yes | — | Indian | editable |
| Languages Spoken | chips (9) | Yes | at least one | English, Hindi | editable |
| Father's Name, Mother's Name, Communication Address (optional) | text | No | none | empty | editable |
| Profile Photo (optional) | image file | No | name only | empty | editable |
| Category | select (5) | Yes | — | member role, else Doctor | editable |
| Category Type | select by category | Yes | — | stored "Modern Medicine (Allopathy)" | editable |
| Council | select (8) | Yes | — | National Medical Commission (NMC) | editable |
| Professional Registration Number | text, shared with Personal Info | Yes | non-blank | member value | editable (see M4-086) |
| Registration Date | date | Yes | none | empty | editable |
| Registration Certificate | file | Yes | name only | empty | editable |
| Degree | select (10) | Yes | — | MBBS | editable |
| State | select (4) | No rule | — | Karnataka | editable |
| College | select (6) | Yes | — | AIIMS New Delhi | editable |
| University | select (5) | Yes | — | University of Delhi | editable |
| Passing Year | text | Yes | digits, max 4, no range | empty | editable |
| Degree Certificate | file | Yes | name only; chosen name not shown | empty | editable |
| Name on certificate differs from Aadhaar KYC name | checkbox | No | — | off | editable |
| Name-change Proof | file | If names differ | name only | empty | editable |
| Currently working | checkbox | — | — | on | editable |
| Reason for not working | select: Sabbatical / Study Leave, Retired, Between Roles, Other | If not working | — | empty | editable |
| Sector | select: Private, Government, Both | Yes | — | Private | editable |
| Government Work Proof (max 5 MB) | file | If Government/Both | 5 MB | empty | editable |
| Place of Work (Search HFR) | search and pick | If working | picked | empty | editable |
| I accept the HPR declaration | checkbox | Yes | ticked | off | editable |

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M4-080 | Effective category is not Doctor, Nurse or Pharmacist | Profile is replaced by a note. Category comes from the saved profile, else the member role; default team roles such as Admin or Ophthalmologist therefore never see the profile | Only Doctors, Nurses, and Pharmacists complete the 3-step HPR Professional Profile. Other staff members only need an HPID linked above. | HPID only | WORKING (frontend) | src/app/components/abdm/MemberHprTab.tsx:78, src/app/components/abdm/MemberHprTab.tsx:123, src/app/components/abdm/MemberHprTab.tsx:164-165, src/app/components/abdm/MemberHprTab.tsx:535-538, src/lib/abdm/m4MasterData.ts:150-154 |
| M4-081 | Eligible self view | 3-step profile with Save draft and Preview; available even before an HPID is linked | HPR Professional Profile / Complete all 3 steps and submit to HPR / 1. Personal / 2. Registration / 3. Work | Fill step 1 | WORKING (frontend) | src/app/components/abdm/MemberHprTab.tsx:540-602 |
| M4-082 | Step 1 | Full name and KYC address are locked; the address is a fixed string, not eKYC data | Full Name (KYC locked) / KYC Address (locked) / Verified via Aadhaar eKYC (read-only) | Next step | MOCKED | src/app/components/abdm/MemberHprTab.tsx:70-72, src/app/components/abdm/MemberHprTab.tsx:625-638 |
| M4-083 | Step 1 rule fails | Blocked | Salutation is required. / Nationality is required. / Select at least one language. | Fix | WORKING (frontend) | src/lib/abdm/m4Registry.ts:670-674 |
| M4-084 | Step 2 rule fails | Blocked | Category is required. / Category type is required. / Registration council is required. / Professional registration number is required. / Registration date is required. / Registration certificate is required. / Qualification degree is required. / College is required. / University is required. / Qualification year is required. / Qualification certificate is required. | Fix | WORKING (frontend) | src/lib/abdm/m4Registry.ts:675-686 |
| M4-085 | Name on certificate differs is ticked | Name-change Proof upload required | Name on certificate differs from Aadhaar KYC name / Name-change proof is required when names differ. | Attach | WORKING (frontend) | src/lib/abdm/m4Registry.ts:687-689, src/app/components/abdm/MemberHprTab.tsx:871-893 |
| M4-086 | Professional Registration Number is typed inside step 2 | Each keystroke reloads the profile from the saved record and jumps to the saved step, discarding unsaved entries. Confirmed in the running app: typing one character returns the form to step 1 | Placeholder: Reused from Personal Info | Enter it on Personal Info first | WORKING (frontend) | src/app/components/abdm/MemberHprTab.tsx:147-162, src/app/components/abdm/MemberHprTab.tsx:761-769 |
| M4-087 | Category is changed to a non-eligible one in step 2 | The whole profile, including the category selector, disappears | Only Doctors, Nurses, and Pharmacists complete ... | Reopen member (works only if not saved) | WORKING (frontend) | src/app/components/abdm/MemberHprTab.tsx:728-735, src/app/components/abdm/MemberHprTab.tsx:535-538 |
| M4-088 | Category Type default | Stored as "Modern Medicine (Allopathy)", not one of the listed types; a type is not reset when category changes | none | Re-select | WORKING (frontend) | src/app/components/abdm/MemberHprTab.tsx:79, src/app/components/abdm/MemberHprTab.tsx:737-747, src/lib/abdm/m4MasterData.ts:156-162 |
| M4-089 | A certificate or photo file is chosen | Only the file name is kept; nothing uploaded | Registration Certificate * / Degree Certificate * | — | MOCKED | src/app/components/abdm/MemberHprTab.tsx:707-718, src/app/components/abdm/MemberHprTab.tsx:780-793, src/app/components/abdm/MemberHprTab.tsx:859-870 |
| M4-090 | Currently working is unticked | Reason is required | Reason for not working * / Please provide a reason when not currently working. | Select reason | WORKING (frontend) | src/lib/abdm/m4Registry.ts:692-694, src/app/components/abdm/MemberHprTab.tsx:912-927 |
| M4-091 | Currently working, no place of work chosen | Blocked | Please search and select a place of work from HFR. | Search and pick | WORKING (frontend) | src/lib/abdm/m4Registry.ts:695-697 |
| M4-092 | Place of work Search | Mock name search; blank query lists all; no empty-state message | Search hospital or clinic in HFR... / Selected: <name> (<ID>) | Pick | MOCKED | src/app/components/abdm/MemberHprTab.tsx:262-269, src/app/components/abdm/MemberHprTab.tsx:973-1017 |
| M4-093 | Sector is Government or Both | Work proof required, max 5 MB | Government Work Proof (max 5 MB) * / Government proof file must be 5 MB or smaller. / Government employment proof is required for Government / Both. | Attach | WORKING (frontend) | src/lib/abdm/m4Registry.ts:698-705, src/app/components/abdm/MemberHprTab.tsx:948-971 |
| M4-094 | Sector was Government and Currently working is then unticked | Proof field is hidden but still required | Government employment proof is required for Government / Both. | Tick working, set Private | WORKING (frontend) | src/app/components/abdm/MemberHprTab.tsx:912-950, src/lib/abdm/m4Registry.ts:698-701 |
| M4-095 | HPR declaration not ticked | Blocked; declaration is a placeholder | Please accept the declaration before submitting. / [Placeholder for NHA-approved wording] I declare that my registration, qualification, and employment details submitted to the Healthcare Professionals Registry (HPR) are authentic and verifiable. | Tick | WORKING (frontend) | src/lib/abdm/m4Registry.ts:706, src/lib/abdm/m4MasterData.ts:12-13 |
| M4-096 | Save draft or Next step | Saved locally; status becomes draft (even from submitted) unless already verified | HPR profile draft saved. | — | WORKING (frontend) | src/app/components/abdm/MemberHprTab.tsx:232-260 |

![M4-081](screenshots/M4-081-hpr-step1.png)
*Covers M4-081, M4-082, M4-086, M4-096.*

![M4-083](screenshots/M4-083-hpr-step1-error.png)
*Covers M4-083.*

![M4-084](screenshots/M4-084-hpr-step2.png)
*Covers M4-084, M4-085, M4-089.*

![M4-090](screenshots/M4-090-hpr-step3-not-working.png)
*Covers M4-090, M4-094.*

![M4-091](screenshots/M4-091-hpr-step3-work.png)
*Covers M4-091, M4-092, M4-093, M4-095.*

Shown in images of other features: M4-080 → M4-077-hpid-linked-not-eligible.png; M4-087 → M4-077-hpid-linked-not-eligible.png.

**Screenshot IDs:** M4-077-hpid-linked-not-eligible, M4-081-hpr-step1, M4-083-hpr-step1-error, M4-084-hpr-step2, M4-090-hpr-step3-not-working, M4-091-hpr-step3-work


**Statuses:** draft (see F12 diagram).

```mermaid
flowchart LR
  E{"Doctor, Nurse or Pharmacist?"} -->|"no"| N["Note: HPID only"]
  E -->|"yes"| S1["1. Personal"] --> S2["2. Registration"] --> S3["3. Work"]
```

**Data saved:** `mantra_abdm_m4_hpr_v1[org][memberId].profile`; file names and government proof size only. Never stored: file contents.

**Edge cases:** M4-086 (confirmed in the running app), M4-087, M4-094.

**Acceptance criteria**
- Given a member with role "Admin", When the HPR tab is opened, Then the profile note is shown instead of the form.
- Given an eligible member with no registration date, When "Next step" is clicked on step 2, Then "Registration date is required." is shown.

#### F12. HPR preview and submit

- **Goal and user:** review and submit the profile.
- **Entry point:** "Preview" then "Submit to HPR", or "Submit to HPR" on step 3.
- **Preconditions:** stored HPID; all three steps valid; self.
- **Flow:** 1. Click "Preview". 2. Click "Submit to HPR". 3. The system validates and sets status submitted.

**Fields:** none.

**Conditions**

| ID | When | Then | Message shown | Next action | Tag | Source |
|---|---|---|---|---|---|---|
| M4-097 | Preview is clicked | Summary of name, category, council, registration number, degree, place of work, with Submit to HPR | HPR Profile Preview / Preview / Hide preview | Submit | WORKING (frontend) | src/app/components/abdm/MemberHprTab.tsx:552-576 |
| M4-098 | Submit to HPR from Preview with a step 3 rule failing | Nothing visible happens: the step error is not rendered in preview | none | Hide preview | WORKING (frontend) | src/app/components/abdm/MemberHprTab.tsx:271-280, src/app/components/abdm/MemberHprTab.tsx:559-608 |
| M4-099 | Submit passes step 3 but a step 1 or 2 rule fails | Error toast | Text of the failing rule | Fix that step | WORKING (frontend) | src/lib/abdm/m4Registry.ts:724-727, src/app/components/abdm/MemberHprTab.tsx:283-287 |
| M4-100 | Submit without a stored HPID | Error toast | Link or create an HPID before submitting your HPR profile. | Link HPID | WORKING (frontend) | src/lib/abdm/m4Registry.ts:720-723 |
| M4-101 | Submit passes | Status submitted; no later approval or rejection ever arrives. Form stays editable | HPR profile submitted. | — | NEEDS BACKEND | src/lib/abdm/m4Registry.ts:728-746, src/app/components/abdm/MemberHprTab.tsx:288-294 |
| M4-102 | Submission is verified | HPR ID HPR-nnnnnnnn assigned (simulator only) | HPR professional profile verified. / HPR ID: <id> | — | MOCKED | src/lib/abdm/m4Registry.ts:729-730 |
| M4-103 | Service receives a non-self submit | Refused; not reachable from the UI | Only the team member can enter or submit their own HPR professional details. | — | WORKING (frontend) | src/lib/abdm/m4Registry.ts:717-719 |
| M4-104 | HPID or HPR actions, facility actions | No audit event is written | none | — | NOT BUILT | src/lib/abdm/m4Registry.ts:407-747 |

![M4-097](screenshots/M4-097-hpr-preview.png)
*Covers M4-097, M4-098.*

![M4-099](screenshots/M4-099-hpr-submit-earlier-step-toast.png)
*Covers M4-099.*

![M4-100](screenshots/M4-100-hpr-submit-no-hpid-toast.png)
*Covers M4-100.*

![M4-101](screenshots/M4-101-hpr-submitted.png)
*Covers M4-101.*

![M4-102](screenshots/M4-102-hpr-verified.png)
*Covers M4-102.*

Shown in images of other features: M4-103 → M4-069-hpr-admin-view.png.

**Screenshot IDs:** M4-097-hpr-preview, M4-099-hpr-submit-earlier-step-toast, M4-100-hpr-submit-no-hpid-toast, M4-101-hpr-submitted, M4-102-hpr-verified, M4-069-hpr-admin-view


**Statuses**

```mermaid
stateDiagram-v2
  hpid_linked --> draft: "Save draft"
  draft --> submitted: "Submit to HPR"
  submitted --> draft: "Save draft again"
  draft --> verified: "Submit (simulator only)"
```

There is no rejected state for HPR.

**Data saved:** `hprStatus`, `hprId`, `submittedAt`, `verifiedAt`. No audit event.

**Edge cases:** M4-098.

**Acceptance criteria**
- Given a complete profile and linked HPID, When "Submit to HPR" is clicked, Then "HPR profile submitted." appears and the badge reads submitted.

## 5. One patient across all phases

Sample patient: a new walk-in at an India organisation with ABDM on, one saved facility, one mapped template and one selected appointment workflow. Each step states what the build really does.

```mermaid
flowchart TD
  R["Registration with ABHA (M1, mock)"] --> S["Scan and Share at counter (NOT BUILT: unreachable)"]
  S -.-> T["Token in queue (NOT BUILT: no queue route)"]
  R --> A["Appointment"]
  T -.-> E["Encounter (no screen)"]
  A --> D["Document generated from mapped template"]
  D --> L["Link status set locally (M2, mock)"]
  L -.-> SH["Sharing to other providers (NOT BUILT)"]
  R --> Q["Consent request (M3, mock)"]
  Q --> V["View-only external records"]
  V --> X["Revoke or expiry removes records (local only)"]
```

| # | Step | What the user does and sees | What the system does | Tag | Detail |
|---|---|---|---|---|---|
| 1 | Registration | Add patient, create or verify ABHA in the popup, "Save Patient" | Saves the patient with a sequential ID; stores consent and the ABHA link in the browser | MOCKED | M1 chapter. Saving after "Continue without ABHA" loses the chosen gender (GAP-M1-02); fields can stay locked until a tab switch (GAP-M1-25) |
| 2 | Scan | Patient would scan the counter QR | The counter QR is placeholder text. The share-processing library exists, but no screen or callback calls it | NOT BUILT | GAP-M1-01, GAP-GEN-05, GAP-GEN-06 |
| 3 | Token | Staff would work the queue | `AbdmQueue.tsx` has no route and no menu entry | NOT BUILT | GAP-M1-01 |
| 4 | Encounter | No encounter screen exists | The unreachable share logic would attach or create a walk-in visit; an encounter needing an appointment cannot be resolved | NOT BUILT | GAP-M2-10 |
| 5 | Appointment | Book as usual on a selected workflow | Appointment ID becomes the grouping key for an "ABHA visit" | WORKING (local) | M2 chapter. Intended rule "one appointment = one ABHA visit" is only partly met |
| 6 | Documents | Generate from a mapped template in a process record, or upload | Eligibility is checked at template pick time. Profile, appointment, invoice and payment tabs pass no appointment, so their documents never link | WORKING / NOT BUILT | GAP-M2-02, -03, -08 |
| 7 | Linking | "ABHA" column shows the status | Writes "Linked", "SMS sent", "Waiting", "Failed" or "Not eligible" locally; no care context is sent | MOCKED, NEEDS BACKEND | GAP-M2-01 |
| 8 | Sharing | Nothing for staff to see | No consent artefact handling, data push or FHIR | NOT BUILT | GAP-M2-01 |
| 9 | Requesting records | Documents > "From other providers" > "Request documents" | Creates a request in browser storage. Grant, deny and fetch results only happen through testing aids | MOCKED | M3 chapter |
| 10 | Viewing | Open or preview a record (permitted users) | Read-only viewer; an open is logged locally but the log is shown nowhere | MOCKED | GAP-M3-08, -13 |
| 11 | Revocation and expiry | Records disappear from the list; the request log keeps the entry | Expiry is evaluated only when the tab or logs load; a viewer already open stays open. No patient revoke reaches the app | MOCKED | GAP-M3-07 |

**What is never stored** anywhere in this journey: Aadhaar number, OTP, captcha, consent artefacts or signatures, encryption keys, uploaded file contents for HFR/HPR. **Stored unencrypted in the browser:** ABHA links and profile details, consents, consent requests, external record contents.

## 6. Reference

### 6.1 Routes

#### GEN

| Route | Component | Gate | Source |
|---|---|---|---|
| `/settings/integrations[/abdm]` | Settings → IntegrationsPage | SystemAdmin; ABDM row India only | src/app/routes.tsx:298-312, src/app/pages/settings/integrations/IntegrationsPage.tsx:92-95 |
| `/integrations` | redirect to `/settings/integrations` | SystemAdmin | src/app/routes.tsx:10-13 |
| `/admin/integrations` | AdminIntegrations (catalog row ABDM) | admin layout | src/app/routes.tsx:383 |
| `/queue` | **not registered** | | src/app/routes.tsx:270-275 |

#### M1

| Route | Change | File |
|---|---|---|
| /clients, /clients/:id | Add drawer and record ABHA | src/app/routes.tsx:266-271 region |
| /patient/profile | view-only ABHA | src/app/routes.tsx (patient children) |
| /queue | **does not exist** | src/app/routes.tsx (unchanged on this branch) |

#### M2

| Route | M2 use |
|---|---|
| `/settings/integrations` | ABDM drawer: General (workflows), Records Shared |
| `/clients/:id` | Documents tab |
| `/deals` | Process record > Documents |
| `/process` | Workflow tab counts |
| `/web-forms`, `/web-forms/test` | Record type tag on submission |

No M2-only route exists.

#### M3

| Route | What |
|---|---|
| `/clients/:id` (tab "Documents" > "From other providers") | all M3 patient screens (`src/app/routes.tsx:266-269`, `src/app/pages/ClientProfile.tsx:4567`) |
| `/settings/integrations` > ABDM drawer > "Who Can Request" | permissions (`src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1319`) |

No new route is added for M3.

#### M4

| Route | What (M4) | Source |
|---|---|---|
| /settings/integrations?category=medical-compliances | ABDM drawer, Facilities tab | routes.tsx:301-302; IntegrationsPage.tsx:166-170; AbdmConfigDrawer.tsx:1274 |
| /settings/team | Member drawer, HPR tab (also target of "Open Team") | routes.tsx:302; AbdmConfigDrawer.tsx:1806-1810 |
| /profile | Member drawer for the Admin member | routes.tsx:319; Profile.tsx |
| /settings/organization | Location State/City | Settings.tsx:5149 |

### 6.2 Components

#### GEN

AbdmConfigDrawer (src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:91), AbdmNotice, IntegrationCard, IntegrationDetailsDrawer, IntegrationLogo, GettingStartedHero, CategoryTiles. Not rendered: AbdmSettings, AbdmPlatformSwitch, the drawer's CounterScanSimulatorModal instance.

#### M1

Live: AbhaModal + modal/*; CreateAbhaDrawer, AbhaResult, OtpStep, AbdmNotice; AbhaSection (compact); PortalAbhaSection.
Dead or unmounted: NewPatientAbha, AbhaStep, VerifyAbhaDrawer, AbdmQueue, ScanSimulator / CounterScanSimulatorModal, the two AbhaModal instances in Clients.tsx.

#### M2

| Component | Path |
|---|---|
| AbdmConfigDrawer (General, Records Shared) | `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx` |
| AbdmRecordsSharedSection | `src/app/pages/settings/integrations/components/AbdmRecordsSharedSection.tsx` |
| AddDocumentTemplateDrawer | `src/app/components/profile/AddDocumentTemplateDrawer.tsx` |
| GenerateDocumentDrawer | `src/app/components/profile/GenerateDocumentDrawer.tsx` |
| DocumentsTab | `src/app/components/profile/DocumentsTab.tsx` |
| ProcessDetailDrawer | `src/app/components/deals/ProcessDetailDrawer.tsx` |

Dead code in DocumentsTab: `handleFileUpload` (its hidden input is never clicked, `:856`) and `handleGenerateFromTemplate` (`:675`, never called).

#### M3

| Component | Path | State |
|---|---|---|
| DocumentsTab (HIU parts) | `src/app/components/profile/DocumentsTab.tsx` | used |
| HiuRequestModal | `src/app/components/abdm/HiuRequestModal.tsx` | used |
| HiuRequestLogsDrawer | `src/app/components/abdm/HiuRequestLogsDrawer.tsx` | used; props `canRequest`, `requestDisabledReason`, `onRequestDocuments` are unused inside it; `hasAllowedDiff` (:255) is computed and never rendered |
| HiuRecordViewerModal | `src/app/components/abdm/HiuRecordViewerModal.tsx` | dead code (never imported) |
| GenerateDocumentDrawer (`isExternalReadOnly`) | `src/app/components/profile/GenerateDocumentDrawer.tsx` | used as external viewer |
| AbdmWhoCanRequestSection | `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx` | used |

#### M4

- FacilityLinkDrawer (src/app/components/abdm/FacilityLinkDrawer.tsx): search, register, status views.
- AbdmConfigDrawer, Facilities tab and facility details drawer (AbdmConfigDrawer.tsx:853-1057, 1274-1311, 1385-1842).
- MemberHprTab (src/app/components/abdm/MemberHprTab.tsx).
- TeamMemberDrawer (HPR tab, registration number).
- OrganizationDetailDrawer (location fields). OrganizationLocationsSection is changed but never rendered.

### 6.3 Services and functions

#### GEN

| Function | Behaviour | Source |
|---|---|---|
| `getSettings`, `setEnabled`, `setPlatformAllowed`, `subscribe` | org settings; last one has no UI caller | src/lib/abdm/mockService.ts:297-327 |
| `checkConnection` | fixed mock success | src/lib/abdm/mockService.ts:329-332 |
| `listCounters`, `addCounter`, `updateCounter`, `deleteCounter` | counter CRUD; `updateCounter` unreachable (GEN-056) | src/lib/abdm/mockService.ts:437-501 |
| `listAudit` | org audit array | src/lib/abdm/mockService.ts:739-741 |
| `useAbdm`, `isIndia`, `isAbdmOn` | gating | src/lib/abdm/useAbdm.ts:10-41, src/lib/abdm/index.ts:32-36 |
| `get/setAbdmTargetCategories` | category setting | src/lib/abdm/index.ts:41-64 |
| `get/saveAbdmAppointmentWorkflows` | workflow setting | src/lib/abdm/recordTypesMapping.ts:269-295 |
| `toProblem` | error to notice | src/app/components/abdm/AbdmNotice.tsx:11-14 |

All are MOCKED; a backend client is meant to replace the single `abdm` export (src/lib/abdm/index.ts:25-30). NEEDS BACKEND.

#### M1

AbdmGateway (mock): recordConsent, linkConsent, requestEnrolOtp, verifyEnrolOtp, setEnrolMobile, verifyEnrolMobileOtp, suggestAddresses, createAddress, getCard, searchByAddress, searchByMobile, requestMobileProfileOtp, requestVerifyOtp, verifyOtp, resendOtp, requestMobileUpdateOtp, confirmMobileUpdate, linkAbha, getLink, listLinks, findLinkByNumber, requestUnlink, receiveScan*, listQueue*, setTokenStatus*, resolveMatch* (*no reachable caller). Helpers: isValidAbhaAddress, differences, possibleRecords, recordFieldsFrom, maskAbhaNumber, nextPatientId, updateClientRecord, classifyAbhaMatch, processPatientShare, resolveShareMatch.

#### M2

| Function | Path | Used by UI |
|---|---|---|
| linkDocumentToAbha | `src/lib/abdm/m2Linking.ts:211` | Yes |
| resolveAppointmentForScan | `m2Linking.ts:113` | Yes (mockService) |
| canChangeEncounterAppointment / setEncounterAppointment | `m2Linking.ts:160`, `src/lib/encountersStore.ts:228` | No |
| getAbhaVisits / saveAbhaVisits | `m2Linking.ts:77` | Yes |
| get/saveAbdmRecordTypeMapping, setTemplateAbdmRecordType, prune* | `src/lib/abdm/recordTypesMapping.ts:97-256` | Yes |
| get/saveAbdmAppointmentWorkflows | `recordTypesMapping.ts:269` | Yes |
| buildTemplateOptions, getCategoryMappingSuggestions, evaluateDocumentAbhaEligibility | `recordTypesMapping.ts:157, 191, 301` | No (dead code) |

Unit tests exist (`src/lib/abdm/__tests__/m2Linking.test.ts`, `recordTypesMapping.test.ts`). Not run for this PRD.

#### M3

| Function | Line | Purpose |
|---|---|---|
| getHiuAllowedRequesterIds / setHiuAllowedRequesterIds | 182, 187 | permission list |
| canMemberRequestHiu | 194 | member active + registration + enabled |
| evaluateHiuViewAccess | 223 | open-record check |
| evaluateHiuRequestGate | 242 | request button gate |
| validateHiuRequestForm | 284 | form validation |
| getHiuRequests / getHiuRecords / getHiuOpenAuditLogs | 331-353 | reads (records skip `corrupted`); the audit read is used only by tests |
| logExternalRecordOpen | 355 | open log |
| createHiuConsentRequest | 376 | create request (does not re-check the gate) |
| checkAndExpireConsents | 527 | lazy expiry |
| simulateHiuOutcome | 564 | testing aid (grant, deny, revoke, fetch variants) |
| retryFacilityFetch | 747 | retry partial facility |

No M3 methods exist on `AbdmService`/`AbdmGateway` (`src/lib/abdm/service.ts`, `gateway.ts`): screens call `m3Hiu` directly, so a backend swap needs screen changes.

#### M4

| Function | Behaviour | Requires ABDM on | Source |
|---|---|---|---|
| searchHfrFacilities | filters 3 mock facilities | no | m4Registry.ts:304-360; mockService.ts:1111 |
| confirmFoundFacility | writes approved record; called directly by the UI | no | m4Registry.ts:446-486 |
| validateFacilityStep / submitFacilityRegistration | validate, set status | submit: yes | m4Registry.ts:362-444; mockService.ts:1119 |
| linkFacilityRole / linkBothFacilityRoles | set HIP/HIU flags | yes | m4Registry.ts:488-547; mockService.ts:1128-1140 |
| getCenterStatuses | status pills | no | m4Registry.ts:549-560 |
| saveFacility | ID, name, status, locationId | no | mockService.ts:358-387 |
| renameLocation | re-key data | no | mockService.ts:389-446 |
| requestHpidOtp, verifyHpidOtpAndCreate, linkExistingHpid, submitHprProfessionalProfile | HPR | no | m4Registry.ts:590-747; mockService.ts:1146-1177 |
| saveMemberHprRecord | HPR draft (called directly by the UI) | no | m4Registry.ts:574-584 |

### 6.4 Data model and storage

#### GEN

- **AbdmOrgSettings**: allowedByPlatform: boolean; enabled: boolean; environment: "sandbox"; enabledBy?: string; enabledAt?: string (src/lib/abdm/types.ts:8-14)
- **AbdmWorkflowRule**: processId; stageId? (types.ts:18-21)
- **AbdmCounter**: code (comment says 1–20); name; location; workflowId?; workflowRules? (types.ts:35-42)
- **AbdmAuditEvent**: id; actor; action; patientId?; at; result: ok|failed|declined; replaced? (types.ts:110-118)
- **AbdmError**: kind (invalid_input, wrong_otp, otp_expired, resend_limit, unavailable, no_mobile, no_abha, address_taken, already_linked, not_enabled); message; requestId; linkedPatientId? (types.ts:170-192)

| Key | Holds |
|---|---|
| `mantra_abdm_mock_v1` | per org: settings, hipIds, facilityMeta, counters, links, consents, audit, unlinkRequests, queue, visits |
| `mantra_abdm_contact_categories_v1` | `{orgId: categories}` |
| `mantra_abdm_appointment_workflows_v1` | `{orgId: workflowIds}` |
| `mantra_abdm_clock_offset_min` | testing aid only |
| `mantra_active_org_id_v1`, `mantra_organizations_v1` | active organisation and list |
| `mantra_admin_integrations_status_v1` | platform active/paused |
| `mantra_admin_feature_upgrade_cms_v1` | marketplace copy and plan flags |

Never stored by GEN settings: credentials, client secrets, Aadhaar, OTP (no such inputs exist in the drawer).

#### M1

| Type | Fields |
|---|---|
| AbhaProfile | abhaNumber, abhaAddress, name, gender M/F/O, dateOfBirth, mobile, address, district, state, pinCode, photo? |
| AbhaLink | patientId, abhaNumber, addresses[], preferredAddress, method (aadhaar_enrolment, number, address, mobile, aadhaar, scan), verifiedAt, verifiedBy, profile |
| AbdmConsent | id, code "abha-enrollment", version "1.4", language "en", at, agreed, patientName, staffName, termsAgreed?, otherDocument?, staffConfirmed?, patientAgreed?, purpose?, patientId? |
| OtpChallenge | txnId, maskedMobile, resendsUsed |
| PatientPrefill | name, phone?, gender?, dateOfBirth?, address?, district?, state?, pinCode?, photo?, abhaChoice?, abhaVerifyLater?, consentId? |
| QueueToken | id, location, counterCode, date, number, status, match, patientId?, possiblePatientIds, profile, requestIds, sentToPatientApp, expiresAt? |

mantra_abdm_mock_v1 (consents, links, audit, unlinkRequests, queue, visits per org); mantra_abdm_contact_categories_v1 (GEN); mantra_abdm_clock_offset_min (testing aid); patient_portal_active_client_id; organisation client store; client documents store.

#### M2

| Type | Fields |
|---|---|
| AbdmLinkStatus | linked, waiting, sms_sent, failed, not_eligible |
| AbdmM2IneligibleReason | no_appointment, workflow_not_selected, template_not_mapped, no_abha_or_mobile |
| AbdmLinkSimMode (testing) | success, failure, no_confirmation |
| AbhaVisitRecord | id (`abha-visit-<appointmentId>`), appointmentId, patientId, name, linkedAt, linkedRecordIds[] |
| AbdmRecordType | Prescription, OP consultation, Diagnostic report, Discharge summary, Immunization record, Health document, Wellness record, Invoice |
| AbdmRecordTypeMapping | Record<AbdmRecordType, string[] of `doc:<id>` / `form:<id>`> |
| StoredClientDocument (added) | abdmRecordType, abdmEligible, abdmIneligibleReason, abdmLinkStatus, abdmLinkError, abdmVisitId, abdmVisitName, abdmRecordUpdate |
| Encounter (M2 relevant) | id, clientId, appointmentId?, needsAppointmentSelection?, candidateAppointmentIds? |
| TaskFormSubmission / ClientFormSubmission (added) | abdmRecordType? |

| Key | Store | Content |
|---|---|---|
| `mantra_abdm_appointment_workflows_v1` | local | `{orgId: processId[]}` |
| `mantra_abdm_record_mapping_v1` | local | `{orgId: mapping}` |
| `mantra_abdm_m2_visits_v1` | local | AbhaVisitRecord[] (all organizations together) |
| `mantra_abdm_m2_sim_mode_v1` | local | testing only |
| `clientSavedDocuments` | session + local | documents with ABHA fields |
| `clientDocumentTemplates` | session only | templates (with category) |
| `appointments_v1` / `appointments_<signupOrgId>` | session + local | walk-ins |
| `mantra_encounters_v1` / `encounters_<signupOrgId>` | local | encounters |

#### M3

| Type | Fields |
|---|---|
| HiuConsentRequest (:60) | id, orgId, patientId, patientName, abhaNumber, abhaAddress, purpose, recordTypes[], fromDate, toDate, answerBy, accessEnds, requesterName, requesterRegNo, requestedAt, status (Requested, Granted, Denied, Expired, Revoked), statusUpdatedAt, allowedRecordTypes?, allowedFromDate?, allowedToDate?, facilities[], timeline[] |
| HiuFacilityConsent (:41) | id, facilityId, facilityName, status, grantedRecordTypes[], grantedFrom, grantedTo, fetchState (idle, fetching, done, partial, empty, error), fetchError?, recordCount |
| HiuTimelineEntry (:54) | at, event, detail? |
| HiuExternalRecord (:85) | id, orgId, consentRequestId, facilityConsentId, facilityId, facilityName, patientId, title, category, author, recordDate, accessUntil, sizeLabel, structuredFields, attachments?[{name, type: pdf/image, url?}], corrupted? |
| HiuOpenAuditEntry (:104) | id, orgId, recordId, recordTitle, patientId, openedBy, openedAt |
| TeamMember.registrationNumber? | `src/lib/teamStore.ts:9` |

Never stored: Aadhaar, OTP, consent artefact or signature, encryption keys, file contents or FHIR bundles.

| Key | Content |
|---|---|
| mantra_abdm_m3_requests_v1 | consent requests |
| mantra_abdm_m3_records_v1 | external records (plain text) |
| mantra_abdm_m3_open_audit_v1 | record-open log |
| mantra_abdm_m3_requesters_v1 | `{orgId: memberId[]}` |
| mantra_abdm_clock_offset_min | testing clock, shared with M1 |
| mantra_team_members / settings_allUsers | `registrationNumber` |

Window event: `mantra_abdm_m3_updated`.

#### M4

- **CenterM4Status**: "HFR not linked", "Registration draft", "Submitted", "Rejected", "HIP linked", "HIU linked" (m4Registry.ts:8-14).
- **HfrDirectoryFacility**: facilityId, name, ownership, state, district, subDistrict, address, pincode, systemOfMedicine, facilityType, facilitySubtype, operationalStatus, alreadyRegisteredInMantra? (:16-30).
- **FacilityRegistrationDraft**: location, step, name, operationalStatus, addressLine1, addressLine2?, state, district, subDistrict, pincode, latitude, longitude, workingDays[], openingHours, addressProofType, addressProofFileName, publicMobile?, publicEmail?, ownership, govSubtype?, centralSubtype?, systemOfMedicine, facilityType, facilitySubtype, serviceTypes[], offersSpecialities, specialities[], programmeIds[], totalBeds, totalVentilators, icuBeds?, generalBeds?, oxygenBeds? (no UI), dentalChairs?, declarationAgreed, status (draft/submitted/approved/rejected), trackingId?, facilityId?, rejectionReason?, hipLinked?, hiuLinked?, hipLinkError?, hiuLinkError?, patientDisplayName?, updatedAt (:32-82).
- **HprProfessionalProfile**: step, salutation, lockedName, lockedKycAddress, nationality, languages[], fatherName?, motherName?, communicationAddress?, photoDataUrl? (holds a file name), category, categoryType, council, registrationNumber, registrationDate, registrationCertName, degree, qualificationCountry, qualificationState, college, university, qualificationYear, qualificationCertName, namesDiffer, nameChangeProofName?, currentlyWorking, notWorkingReason?, employmentSector, govtProofFileName?, govtProofSizeBytes?, placeOfWorkFacilityId?, placeOfWorkFacilityName?, declarationAgreed, status (draft/submitted/verified), hprId?, submittedAt?, verifiedAt?, updatedAt (:84-126).
- **MemberHprRecord**: memberId, hpid?, hpidLinkedAt?, hprId?, hprStatus (not_linked/hpid_linked/draft/submitted/verified), profile?, updatedAt (:128-136).
- **TeamMember.registrationNumber?** (teamStore.ts:9).

| Key | Content | Source |
|---|---|---|
| mantra_abdm_m4_hfr_v1 | {orgId: {locationName: FacilityRegistrationDraft}} | m4Registry.ts:155 |
| mantra_abdm_m4_hpr_v1 | {orgId: {memberId: MemberHprRecord}} | m4Registry.ts:156 |
| mantra_abdm_m4_sim_v1 | simulator scenario (testing) | m4Registry.ts:157 |
| mantra_abdm_mock_v1 | hipIds, facilityMeta per org | mockService.ts:48 |
| mantra_org_locations_<orgId> | locations | OrganizationDetailDrawer.tsx:532 |
| mantra_team_members | members incl. registrationNumber | teamStore.ts:28 |
| event mantra-abdm-m4-changed | M4 store change | m4Registry.ts:158 |

Never stored: Aadhaar, OTP, captcha, mobile entered for HPID, consent tick, file contents.

### 6.5 Gating matrix

Consolidated view. "On" means the organisation's ABDM switch; country is checked only where stated.

| Surface | ABDM off | Non-India | On, not set up | On, center not linked | Patient without ABHA |
|---|---|---|---|---|---|
| ABDM card and drawer | "Not connected"; 3 tabs | Card hidden | Setup needed | "Status: Setup needed" | n/a |
| Add patient and patient record ABHA | Hidden | Country not re-checked | Available | Available | "Not linked" |
| Patient portal ABHA card | Hidden | Country not re-checked | Available | Available | Shows no linked ABHA |
| Upload "Link with ABHA" toggle | Hidden | Follows the switch | Shown for targeted contacts | Shown | **Shown** (rule not met) |
| "ABHA" document column | **Shown** | **Shown** | Shown | Shown | Shown |
| Record linking check | Not checked | Not checked | "Not eligible" without workflow and mapping | **Not checked** | "SMS sent" with a 10-digit phone, else "Not eligible" |
| "From other providers" | Hidden | Hidden | "Request documents" disabled | Enabled once a facility ID is saved | Disabled, "Link ABHA" |
| Counters | Available if a facility is HIP linked | Unreachable | Not available | Blocked until HIP linked | n/a |
| HPR tab | Hidden | Follows the switch | Shown | Shown | n/a |
| Registration number field | **Shown** | **Shown** | Shown | Shown | n/a |

Detail by area:

#### GEN

| Surface | Non-India | India, ABDM off | India, ABDM on | Center not linked | Not SystemAdmin |
|---|---|---|---|---|---|
| ABDM marketplace card | hidden | "Not connected" | "Connected" | no effect | no access |
| ABDM drawer | unreachable | General, Facilities, Audit | + Records Shared, Who Can Request | "Status: Setup needed" | no access |
| Counters block | unreachable | available if a facility is HIP linked | same | warning, no add | no access |
| Sidebar | unchanged | unchanged | unchanged | unchanged | unchanged |
| Sections / Fields "ABDM / ABHA Details" | listed (Not verified) | listed | listed | listed | no access |

#### M1

| Surface | ABDM on | Category targeted | Country | Permission |
|---|---|---|---|---|
| Add drawer ABHA | required | required | not checked | none |
| Record ABHA row/fields | required | required | not checked | none |
| Portal ABHA card | required | not checked | not checked | none |
| Documents "Link ABHA" | required (M3 gate) | M3 | M3 | M3 |

#### M2

| Surface | ABDM on + India | Contact category targeted | Patient ABHA address | Facility HIP-linked |
|---|---|---|---|---|
| Records Shared tab | Required | — | — | Not checked |
| Template "Link with ABHA" | ABDM on | — | — | Not checked |
| Upload toggle | Required | Required | **Not required** | Not checked |
| Link check (generate/upload) | **Not checked** | Not checked | Else 10-digit mobile gives "SMS sent" | **Not checked** |
| ABHA column | Not checked (always shown) | — | — | — |
| Walk-in / encounter on scan | ABDM on | — | — | See M1 |

#### M3

| Condition | External sub-tab | Request documents | Open record | Who Can Request tab |
|---|---|---|---|---|
| ABDM off | hidden | n/a | n/a | hidden |
| Non-India organisation | hidden | n/a | n/a | hidden |
| Contact category not ABDM / not set on record | hidden | n/a | n/a | n/a |
| No ABHA address | shown | disabled + Link ABHA | yes if already received and user permitted | n/a |
| No facility with saved HFR ID | shown | disabled | yes if permitted | n/a |
| Saved ID, HIU not linked | shown | **enabled** | yes if permitted | n/a |
| User without registration number | shown | disabled (but "Request again" works) | no | n/a |
| User not enabled / deactivated | shown | disabled (but "Request again" works) | no | n/a |

#### M4

| Condition | Facilities tab | Register facility | Link HIP/HIU | HPR tab | Registration number field | Location State/City change |
|---|---|---|---|---|---|---|
| ABDM not enabled | shown | form shown if HPID; submit fails silently | refused: "ABDM is not switched on for this organization." | hidden | shown | applies |
| Non-India organisation | unreachable (ABDM card hidden) | unreachable | unreachable | shown only if ABDM is enabled | shown | applies (Indian states only) |
| Not set up (no facility) | "No facility added yet" | available | n/a | available if on | shown | applies |
| Center not linked | pill "HFR not linked" or registration status | — | counters blocked until HIP linked | unaffected | unaffected | unaffected |
| Patient without ABHA | no effect on M4 | — | — | — | — | — |
| User not permitted | no permission check | no check beyond HPID | no check | other members: read-only | no M4 check | no M4 check |

### 6.6 Permissions matrix

Consolidated view. All checks are in the browser only.

| Action | System Admin | Other staff | Extra condition |
|---|---|---|---|
| Open ABDM settings, counters, facilities, audit, Who Can Request | Yes | No (redirected) | India organisation |
| Create, verify, link ABHA; update ABHA mobile; request unlink | Yes | **Yes, no check** | ABDM on, targeted contact |
| Map templates, choose workflows | Drawer: yes | Template drawer: **no check** | |
| Generate, upload, link and delete documents | Yes | **Yes, no check** | |
| See request logs and external record titles | Yes | **Yes, no check** | |
| "Request documents", open a record | Only if registration number and enabled | Same | "Request again" skips both checks |
| Create or link own HPID, submit own HPR profile | Own member only | Own member only | Matched by email or name |
| Submit HFR registration | With HPID or HPR ID | With HPID or HPR ID (needs drawer access) | |
| Platform "Allow ABDM" for an organisation | No control | No control | |

Detail by area:

#### GEN

| Action | SystemAdmin | Other roles |
|---|---|---|
| View marketplace, open ABDM drawer | yes | no (redirect) |
| Enable ABDM (implicit), general settings, test connection, view audit, counters | yes | no |
| Disable ABDM | no control | no |
| Allow ABDM for an organisation | no control | no control |

#### M1

No M1 screen or service call checks a role or permission (searched the M1 components). Any user who can open the screen can create, verify, link, update the ABHA mobile and request unlink.

#### M2

| Action | Permission check |
|---|---|
| Choose appointment workflows | None in M2 code (drawer access: GEN) |
| Map / unlink templates | None |
| Generate, upload, delete documents; link to ABHA | None |

#### M3

| Action | Any user who sees the tab | Registration number only | Registration number + enabled |
|---|---|---|---|
| See sub-tab, record titles, facility names | yes | yes | yes |
| Open "Request logs" and timeline | yes | yes | yes |
| "Request documents" | no | no | yes |
| "Request again" (from logs) | **yes (defect)** | **yes (defect)** | yes |
| Open / Preview a record | no | no | yes |
| Edit "Who Can Request" | anyone who can open the ABDM drawer (no extra check in the section) | same | same |

#### M4

| Action | Who (as coded) | Source |
|---|---|---|
| View/add/link facility, retry, rename display name | anyone who can open the ABDM drawer | AbdmConfigDrawer.tsx (no role check) |
| Submit HFR registration | signed-in user with HPID or HPR ID | FacilityLinkDrawer.tsx:167-179; m4Registry.ts:412 |
| Create/link HPID, edit/submit HPR | the member themselves (email or name match) | TeamMemberDrawer.tsx:1706-1718 |
| View another member's HPR status | anyone who can open the member drawer | MemberHprTab.tsx:336-365 |

### 6.7 Audit events

#### GEN

`abdm.on`, `abdm.off`*, `abdm.allow`*, `abdm.disallow`* (src/lib/abdm/mockService.ts:312, 325); `abha.consent` (src/lib/abdm/mockService.ts:517); `abha.link.{method}` (src/lib/abdm/mockService.ts:291); `abha.mobile_updated` (src/lib/abdm/mockService.ts:621); `abha.unlink_requested` (src/lib/abdm/mockService.ts:735); Scan and Share processor events such as `hip.share.error:{code}` (src/lib/abdm/mockService.ts:808-811, src/lib/abdm/shareProcessor.ts:278). *No UI path. M3 keeps a separate record-open log (`mantra_abdm_m3_open_audit_v1`, src/lib/abdm/m3Hiu.ts:136) that this tab does not read. Counter, facility and settings edits are not audited.

#### M1

abha.consent (ok / declined); abha.link.<method> (with replaced values only from the drawer path); abha.mobile_updated; abha.unlink_requested; hip.share.error:<code> (library only). Not audited: OTP requests and failures, ABHA searches, card view/download, portal views.

#### M2

None. No M2 action (workflow selection, mapping, linking, failure, deletion) records an audit event.

#### M3

- Record open: stored in `mantra_abdm_m3_open_audit_v1` (who = user name or "Staff", when, record, patient). Not shown on any screen.
- Request timeline (per request, not an audit log): "Consent requested", "Consent granted & fetched", "Consent granted with changes", "Consent denied by patient", "Consent expired", "Consent revoked by patient", "Consent revoked for {facility}", "Retried fetch for {facility}".
- Nothing from M3 reaches the ABDM "Audit & Compliance" tab. Request creation by user ID and permission changes are not audit-logged.

#### M4

None. No M4 action (facility search, registration, linking, HPID, HPR) records an audit event (m4Registry.ts; mockService.ts:358-446, 1111-1177). ABDM on/off events "abdm.on"/"abdm.off" belong to GEN; Save and submit flows can trigger "abdm.on" through ensureAbdmEnabled (AbdmConfigDrawer.tsx:501-505).

## 7. Gaps

115 gaps: 14 Critical, 35 High, 41 Medium, 25 Low. Some describe one defect seen from two areas; these pairs are noted below.

### 7.1 Fix first

Items marked "seen" were reproduced in the running app.

| # | Problem | Gap IDs | Seen |
|---|---|---|---|
| 1 | No backend or ABDM gateway for any milestone; all results are made up in the browser | GEN-02, M1-08, M2-01, M3-01, M4-09 | Yes |
| 2 | Scan and Share and the token queue cannot be reached (`/queue` shows 404) | M1-01, GEN-05, GEN-06 | Yes |
| 3 | "Edit counter" crashes the app | GEN-01 | Yes |
| 4 | Add patient: fields stay locked after an ABHA choice until the tab is switched; the gender chosen after "Continue without ABHA" is lost; the popup route saves nothing without a name | M1-25, M1-02, M1-27 | Yes |
| 5 | Saving a team member erases the professional registration number, which removes record-request access | M4-01, M3-05 (same defect) | Yes |
| 6 | "Request again" sends a consent request without the permission or registration check | M3-02 | Yes |
| 7 | Record linking mostly cannot happen: uploads and most document tabs never link; a process record can link to an unrelated visit | M2-02, M2-03, M2-04 | Process fallback: yes |
| 8 | Staff see placeholder consent text when creating an ABHA from the record drawer | M1-04 | Yes |
| 9 | External health records are stored unencrypted and rendered as unescaped HTML | M3-03, M3-08 | Code reading |
| 10 | A facility approved on submit can never be linked; saving a found facility with ABDM off leaves it stuck | M4-02, M4-03 | Yes |

### 7.2 Intended rules, checked against the code

| Intended rule | Result | What the code really does |
|---|---|---|
| One appointment = one ABHA visit; encounters and tokens stay inside it | **Partly met** | Records are grouped by appointment ID only, shared across organisations and patients. Tokens are not tied to it, and encounters may be unassigned or wrongly assigned (GAP-M2-04, -07, -17) |
| Linking needs a selected workflow and a mapped template, or "Link with ABHA" on an upload | **Met for generated documents only** | It also needs an appointment and an ABHA address or 10-digit mobile. The upload route can never succeed (GAP-M2-02). ABDM on, facility link and consent are not checked (GAP-M2-06) |
| Upload popup shows ABHA options only if the patient has an ABHA address | **Not met** | The toggle shows without one (GAP-M2-05) |
| Records from other providers are view only and removed on revoke or expiry | **Partly met** | View only in the product's controls; browser copy and print are not blocked. Removal is local, happens on next load, and leaves an open viewer on screen (GAP-M3-07, -16) |
| Requesting records needs permission, a registration number and an HIU center | **Not met** | "Request documents" checks permission and number; "Request again" checks neither; any saved facility ID counts as an HIU center (GAP-M3-02, -04) |
| Facilities are added by the user; organisation locations are not listed by default; Register appears only when a facility is not found | **Partly met** | The first two hold. "Register facility" is offered on the search screen from the start (GAP-M4-22). The "India Centers" count still uses organisation locations (GAP-GEN-14) |

### Needed before sandbox testing

1. Build the server side: ABDM session, credentials and environment settings, encryption, callbacks, FHIR, secure storage, server-side permission checks and audit.
2. Restore the queue route and connect the patient-share callback; produce real counter QR codes.
3. Replace all placeholder consent and declaration text with NHA-approved wording; remove pre-ticked consents.
4. Fix the defects in 7.1 rows 3 to 8 and 10.
5. Decide the unbuilt NHA routes that are mandatory for your facility type (face, biometric and other methods, user-initiated linking, discovery).
6. Every row below marked "yes" in the last column.

### 7.3 Full gap list

| ID | Severity | What | Evidence | Before sandbox? |
|---|---|---|---|---|
| GAP-GEN-01 | Critical | "Edit counter" crashes the app: `handleSaveEditCounter` is undefined (`tsc` TS2552 confirms) | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1631 | yes |
| GAP-GEN-02 | Critical | No backend: settings, counters, audit live in browser storage; connection test is fixed text | src/lib/abdm/index.ts:25-30, src/lib/abdm/mockService.ts:329-332 | yes |
| GAP-M1-01 | Critical | Scan and Share and token queue unreachable: no /queue route or menu item, AbdmQueue unimported, simulator never opened, receiveScan never called. NHA 701 and 702 cannot be run | src/app/routes.tsx; AbdmQueue.tsx:17; AbdmConfigDrawer.tsx:286,1375 | yes |
| GAP-M1-02 | Critical | Saving after "Continue without ABHA" overwrites the picked Gender with empty (and sets verify-later). Confirmed in the running app | ClientProfile.tsx:1392-1402 | yes |
| GAP-M1-04 | Critical | Drawer "Create ABHA" shows placeholder consent text | CreateAbhaDrawer.tsx:164; sampleData.ts:26 | yes |
| GAP-M1-25 | Critical | Add drawer: fields locked by the ABHA gate stay locked after "Continue without ABHA" or "Use these details" (lock attribute is set and never removed) until the user switches drawer tab and back | DraggableOverviewSections.tsx:1248-1252 | yes |
| GAP-M2-01 | Critical | No ABDM HIP services: no link token, care context, notify, discovery, OTP linking, data transfer, FHIR or SMS. "Linked" and "SMS sent" are local labels | `src/lib/abdm/m2Linking.ts:211-357`, `src/lib/abdm/gateway.ts` | yes |
| GAP-M2-02 | Critical | Upload "Link with ABHA" can never produce a link: tab with the toggle passes no appointment; process drawer has the appointment but hides the toggle (no contact category) | `DocumentsTab.tsx:152-162, 1860`; `ProcessDetailDrawer.tsx:1505-1522`; `ClientProfile.tsx:4568` | yes |
| GAP-M2-03 | Critical | Patient profile, appointment drawer, invoice and payment documents pass no appointment, so are never eligible | `ClientProfile.tsx:4568`; `AppointmentDetailDrawer.tsx:1165`; `InvoiceDetailDrawer.tsx:1937`; `PaymentDetailDrawer.tsx:1650` | yes |
| GAP-M2-04 | Critical | Process record with no appointment field uses the patient's first (oldest) encounter appointment: documents can join an unrelated visit | `ProcessDetailDrawer.tsx:1497-1503`; `DocumentsTab.tsx:1856-1859` | yes |
| GAP-M3-01 | Critical | No HIU gateway or backend: no consent init/status/on-notify/fetch, no health-information request, decryption or FHIR parsing; outcomes exist only as dev controls | `src/lib/abdm/m3Hiu.ts:1-5`, `:376-438`; `src/app/components/abdm/HiuRequestLogsDrawer.tsx:396` | yes |
| GAP-M3-02 | Critical | "Request again" skips the gate: a user without permission or registration number (or for a patient/centre that fails the gate) can send a request (confirmed in the running app for a user not enabled) | `src/app/components/abdm/HiuRequestLogsDrawer.tsx:381-395`; `src/app/components/profile/DocumentsTab.tsx:1671-1675`; `src/app/components/abdm/HiuRequestModal.tsx:87-126` | yes |
| GAP-M3-03 | Critical | External health records and requests stored unencrypted in localStorage; all checks are client-side | `src/lib/abdm/m3Hiu.ts:134-148` | yes |
| GAP-M4-01 | Critical | Saving a member from Settings > Team or /profile erases the stored professional registration number (callers omit it, drawer saves blank). Affects HPR and record requests (M3). Confirmed in the running app (Settings > Team). | Settings.tsx:12255-12266; Profile.tsx:36-57; TeamMemberDrawer.tsx:708, 2455-2485 | yes |
| GAP-GEN-03 | High | ABDM cannot be switched off in the UI | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:501-505 | yes |
| GAP-GEN-04 | High | Platform "Allow ABDM" is not rendered and not enforced; enabling sets `allowedByPlatform` true itself | src/app/components/abdm/AbdmPlatformSwitch.tsx:6, src/lib/abdm/mockService.ts:316-321 | yes |
| GAP-GEN-05 | High | Scan and Share queue has no route or sidebar entry, so counter QRs lead to no staff screen (M1) | src/app/routes.tsx:270-275 | yes |
| GAP-GEN-06 | High | Counter QR is placeholder text, not an ABDM QR | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:483-486 | yes |
| GAP-GEN-07 | High | No credentials/environment configuration (client id, secret, callback URL, sandbox/production) anywhere; environment is hard-coded "sandbox" | src/lib/abdm/types.ts:8-14, src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1145-1375 | yes |
| GAP-M1-03 | High | Creating an ABHA from the popup on a saved record (via no-ABHA banner) ends without linking it | AbhaSection.tsx:247; AbhaModal.tsx:1371 | yes |
| GAP-M1-05 | High | Drawer path lets staff link despite gender/DOB mismatch, which the popup blocks | AbhaResult.tsx:66,177 | yes |
| GAP-M1-06 | High | Documents-tab link passes no gender/DOB, so the mismatch block is skipped | DocumentsTab.tsx:1742 | yes |
| GAP-M1-07 | High | New-patient consent is recorded with name "Patient" because name is locked before ABHA choice | ClientProfile.tsx:3073; AbhaModal.tsx:321 | yes |
| GAP-M1-08 | High | No backend: ABDM, UIDAI, OTP, card, address suggestions, uniqueness are browser mocks; links live in localStorage | mockService.ts:1 | yes |
| GAP-M1-09 | High | Consent declarations (Aadhaar, legacy, sharing, anonymisation) are pre-ticked, all mandatory, not stored individually; English only; "other document" does nothing | abhaMachine.ts:153; AbhaModal.tsx:796 | yes |
| GAP-M1-11 | High | No permission check on any ABHA action | AbhaSection.tsx; AbhaModal.tsx | no |
| GAP-M1-27 | High | Popup "Continue without ABHA" and "Patient declines" save nothing when no name has been typed; the user sees "Please enter a client name". Seen in the running app | src/app/pages/ClientProfile.tsx | yes |
| GAP-M2-05 | High | Upload popup shows ABHA option without an ABHA address (intended rule not built) | `DocumentsTab.tsx:202, 1964` | yes |
| GAP-M2-06 | High | Link check ignores ABDM on/off, India, facility HIP link and patient consent | `m2Linking.ts:211-297`; `GenerateDocumentDrawer.tsx:814` | yes |
| GAP-M2-07 | High | Visits keyed by appointment ID only, shared across organizations and patients | `m2Linking.ts:55, 317` | yes |
| GAP-M2-08 | High | Documents are linked the moment a template is picked, before review or sign-off; later field edits do not re-run or update | `GenerateDocumentDrawer.tsx:779-865, 958-975` | yes |
| GAP-M2-09 | High | No retry, refresh or unlink for failed/waiting; delete leaves the visit entry and sends nothing | `DocumentsTab.tsx:608, 1605` | yes |
| GAP-M2-10 | High | No encounter screen; "needs appointment selection" cannot be resolved | `mockService.ts:925-944`; `encountersStore.ts:228` | yes |
| GAP-M2-11 | High | Templates are session storage only; mappings are pruned when a custom template vanishes | `documentTemplatesStore.ts:787-832`; `recordTypesMapping.ts:144` | yes |
| GAP-M3-04 | High | HIU centre rule not enforced: any saved facility ID passes; HIU link state ignored; centre not matched to user or patient | `src/app/components/profile/DocumentsTab.tsx:173-175` | yes |
| GAP-M3-05 | High | Saving a member from Settings (team) blanks the registration number, removing HIU access (confirmed in the running app) | `src/app/pages/Settings.tsx:12255-12268`; `src/app/components/TeamMemberDrawer.tsx:708`, `:2468` | yes |
| GAP-M3-06 | High | Edited consent scope (record types, dates) is stored but never displayed (NHA HIU_FLOW_106) | `src/app/components/abdm/HiuRequestLogsDrawer.tsx:255-262` | yes |
| GAP-M3-07 | High | Expiry is lazy (only when tab/logs load); an open record stays on screen after revoke/expiry; no patient-side revoke reaches the app | `src/lib/abdm/m3Hiu.ts:527-562`; `src/app/components/profile/DocumentsTab.tsx:220-235`, `:1677` | yes |
| GAP-M3-08 | High | Record values are injected as unescaped HTML (script injection risk with real external data) | `src/app/components/profile/DocumentsTab.tsx:1691-1733`; `src/app/components/profile/GenerateDocumentDrawer.tsx:1747` | yes |
| GAP-M4-02 | High | Facility approved directly on submit is saved as "ID saved" with no HIP/HIU link and no control to link it (Retry only appears after an error). Confirmed in the running app | AbdmConfigDrawer.tsx:1824-1825, 1044-1053, 1493-1522 | yes |
| GAP-M4-03 | High | With ABDM not enabled, saving a found facility writes an approved record, then fails to link; the location is "Already used", no row exists, no recovery. Confirmed in the running app | FacilityLinkDrawer.tsx:281-301; mockService.ts:1137-1140; AbdmConfigDrawer.tsx:388-396 | yes |
| GAP-M4-04 | High | HPR profile is unreachable for roles other than exactly Doctor/Nurse/Pharmacist (default roles have none of these); choosing a non-eligible category hides the selector | MemberHprTab.tsx:78, 164-165, 535; AddTeamMemberDrawer.tsx:19-26 | yes |
| GAP-M4-05 | High | Typing the registration number in HPR step 2 reloads the form and loses unsaved entries (confirmed in the running app) | MemberHprTab.tsx:147-162, 761-769 | yes |
| GAP-M4-06 | High | State/City lists offer Indian states only, for every organisation, ABDM on or off | OrganizationDetailDrawer.tsx:372-386, 2118-2132 | no |
| GAP-M4-07 | High | Team member locations "California", "California Branch", "New York", "Online" are stripped and replaced for all organisations | teamStore.ts:111-126 | no |
| GAP-M4-08 | High | Saving a found facility stores invented coordinates, hours, proof file, bed count and an accepted declaration | m4Registry.ts:464-483 | yes |
| GAP-M4-09 | High | No backend: HFR search, registration, approval, bridge linking, Aadhaar OTP, captcha, HPID and HPR verification are all mocked; no callbacks, secrets or encryption | m4Registry.ts:1-4, 160-203, 590-747 | yes |
| GAP-M4-10 | High | No audit event and no consent record for any M4 action | m4Registry.ts; mockService.ts:1111-1177 | yes |
| GAP-M4-11 | High | No permission check on facility actions; "self" for HPR also matches by display name | AbdmConfigDrawer.tsx:408-440; TeamMemberDrawer.tsx:1706-1718 | yes |
| GAP-ALL-01 | Medium | One ABDM unit test fails: it uses a fixed "answer by" date that is now in the past ("\"Patient must answer by\" must be in the future."). 63 of 64 tests pass | src/lib/abdm/__tests__/m3Hiu.test.ts:344 | yes |
| GAP-GEN-08 | Medium | ABDM is switched on silently by unrelated actions (category tick, connection test) with no confirmation | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:527, 535 | yes |
| GAP-GEN-09 | Medium | `on` ignores country; a non-India org with ABDM on keeps features but loses the card | src/lib/abdm/index.ts:35-36 | no |
| GAP-GEN-10 | Medium | Permissions are UI-only and only role-based (SystemAdmin) | src/app/components/auth/SettingsGuard.tsx:8 | yes |
| GAP-GEN-11 | Medium | Settings, facility and counter changes are not audited; log is editable and has no export | src/lib/abdm/mockService.ts:358-501 | yes |
| GAP-GEN-12 | Medium | Platform deactivate/pause does not stop any ABDM feature; the "Recommended"/"Included" blocks would ignore "Unavailable" but are unreachable | src/app/pages/settings/integrations/components/IntegrationCard.tsx:147, src/app/pages/settings/integrations/IntegrationsPage.tsx:500-575 | no |
| GAP-GEN-13 | Medium | Marketplace copy claims M1 compliance, location-synced centers and safeguards not verified here | src/lib/featureUpgradeCmsStore.ts:651, 684 | yes |
| GAP-M1-10 | Medium | No consent step for verification by number, address or mobile | AbhaModal.tsx:483 | to confirm with NHA rules |
| GAP-M1-12 | Medium | "Open existing patient" does nothing from record/Documents popups | AbhaSection.tsx:242; DocumentsTab.tsx:1736 | no |
| GAP-M1-13 | Medium | Link errors during new-patient save are swallowed; actor stored as "Staff" | ClientProfile.tsx:1471-1486 | yes |
| GAP-M1-14 | Medium | Two different create implementations (popup, drawer) with different consent, labels, rules | AbhaModal.tsx; CreateAbhaDrawer.tsx | yes |
| GAP-M1-15 | Medium | ABHA card is a sample SVG without gender, photo or address | mockService.ts:576 | yes |
| GAP-M1-16 | Medium | Full ABHA number shown in record fields, save banner and created step; masked elsewhere | ClientProfile.tsx:1003,5517 | no |
| GAP-M1-17 | Medium | No unlink; unlink requests have no admin screen; duplicate requests possible | AbhaResult.tsx:113 | no |
| GAP-M1-18 | Medium | Popup overwrites record name/gender/DOB without keeping old values in audit; "Attach" and verify-by-popup paths differ in documents sync | AbhaModal.tsx:581,646 | no |
| GAP-M2-12 | Medium | Tab says changes apply only to appointments and documents created afterwards; any later generate/download uses the current mapping, for old appointments too | `AbdmRecordsSharedSection.tsx:278` | no |
| GAP-M2-13 | Medium | Forms cannot be mapped or linked | `AbdmRecordsSharedSection.tsx:89`; `WebForms.tsx:1234` | no |
| GAP-M2-14 | Medium | No way to add a link from Records Shared | `AbdmRecordsSharedSection.tsx:247-257` | no |
| GAP-M2-15 | Medium | No audit events for any linking action | `m2Linking.ts` | yes |
| GAP-M2-16 | Medium | No permission check for mapping, workflow choice or linking | `m2Linking.ts`, `AbdmRecordsSharedSection.tsx` | yes |
| GAP-M2-17 | Medium | Queue tokens are not tied to the appointment/visit | `shareProcessor.ts` | no |
| GAP-M2-18 | Medium | ABHA address loads asynchronously; first evaluation can miss it (not verified at runtime) | `GenerateDocumentDrawer.tsx:466-475, 745-756` | yes |
| GAP-M3-09 | Medium | Request logs, timelines and record titles visible to users without permission | `src/app/components/profile/DocumentsTab.tsx:963-969` | yes |
| GAP-M3-10 | Medium | External viewer reuses "Generate Document from Template" title, a print/download subtitle and a "Template: …" label; a local DOCX template with a matching name could replace the content (not verified) | `src/app/components/profile/GenerateDocumentDrawer.tsx:275-345`, `:1311-1315` | yes |
| GAP-M3-11 | Medium | Request list omits ABHA address, ABHA number, requester and answer-by date (HIU_FLOW_102/104) | `src/app/components/abdm/HiuRequestLogsDrawer.tsx:160-253` | yes |
| GAP-M3-12 | Medium | Data-fetch "error" state has no Retry; corrupted records are dropped with no list notice | `src/app/components/profile/DocumentsTab.tsx:1261`; `src/lib/abdm/m3Hiu.ts:338-346` | yes |
| GAP-M3-13 | Medium | Open log is never viewable; request creation and permission changes are not in the ABDM audit tab | `src/lib/abdm/m3Hiu.ts:348-374` | yes |
| GAP-M3-14 | Medium | HIU is unreachable from appointment/process Documents tabs; contacts with no type get no sub-tab although the profile treats them as Patient | `src/app/components/appointments/AppointmentDetailDrawer.tsx:1165`; `src/app/components/profile/DocumentsTab.tsx:157-162` | no |
| GAP-M3-15 | Medium | "Done" closes the ABDM drawer without the unsaved-changes confirm | `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1137` | no |
| GAP-M3-16 | Medium | Record text can be selected, copied or printed by the browser; the only component with select-none is unused | `src/app/components/abdm/HiuRecordViewerModal.tsx:38` | no |
| GAP-M3-17 | Medium | "Who Can Request" lists team members without filtering by organisation | `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:76-79` | yes |
| GAP-M4-12 | Medium | Facilities table and used-location list do not refresh after saving a draft or submitting (confirmed in the running app) | AbdmConfigDrawer.tsx:356-406 | yes |
| GAP-M4-13 | Medium | A rejected row opens the form without showing the rejection reason | AbdmConfigDrawer.tsx:1302-1303, 1022-1026 | yes |
| GAP-M4-14 | Medium | Defaults not in the option lists are stored: "Allopathy", "Modern Medicine (Allopathy)" as category type | FacilityLinkDrawer.tsx:107; MemberHprTab.tsx:79 | yes |
| GAP-M4-15 | Medium | Submit to HFR with ABDM not enabled fails with no message | mockService.ts:1119-1126 | yes |
| GAP-M4-16 | Medium | HPR: Preview submit hides step 3 errors; hidden government proof still required when not working; re-saving demotes submitted to draft | MemberHprTab.tsx:232-260, 271-280, 912-971 | yes |
| GAP-M4-17 | Medium | No facility update, unlink, delete, draft removal or ABDM bridge registration | AbdmConfigDrawer.tsx:1003-1057 | yes |
| GAP-M4-18 | Medium | Placeholder consent/declaration wording and "Captcha (enter "ABDM7")" are visible to users | m4MasterData.ts:6-13; MemberHprTab.tsx:477 | yes |
| GAP-M4-19 | Medium | Hard-coded master data (4 states in HFR vs 12 in organisation locations, 3 facilities, 6 colleges); no LGD/master-data calls | m4MasterData.ts | yes |
| GAP-M4-20 | Medium | Missing validation (facility name, latitude/longitude range, hours, mobile, email, year, dates, file size); only file names kept | m4Registry.ts:362-405, 669-708 | yes |
| GAP-M4-21 | Medium | Location rename sync runs only when the ABDM drawer is opened; drafts without a saved facility are not moved | AbdmConfigDrawer.tsx:365-380 | no |
| GAP-ALL-02 | Low | Earlier notes in docs/abdm (PROTOTYPE.md and the M1 to M4 test reports) describe screens or results that do not match the code; do not use them as evidence | docs/abdm | no |
| GAP-GEN-14 | Low | "India Centers" denominator counts organisation locations, not added facilities | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:516, 779 | no |
| GAP-GEN-15 | Low | Safeguard block duplicated on the Audit tab | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1331-1362 | no |
| GAP-GEN-16 | Low | "Done" skips the unsaved-changes prompt | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1137 | no |
| GAP-GEN-17 | Low | Dead code: AbdmSettings, AbdmPlatformSwitch, drawer simulator state, unused Sidebar import; docs/abdm/PROTOTYPE.md still describes them and calls the demo org US | src/app/components/abdm/AbdmSettings.tsx:16, src/app/components/layout/Sidebar.tsx:65 | no |
| GAP-GEN-18 | Low | Counter code limit differs: UI 8, service and type 20 | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:92, src/lib/abdm/mockService.ts:442 | yes (confirm NHA limit) |
| GAP-GEN-19 | Low | "Medical Compliances" category still shown, empty, to non-India orgs | src/app/pages/settings/integrations/IntegrationsPage.tsx:92-95 | no |
| GAP-GEN-20 | Low | The all-categories marketplace view (hero, "Recommended to get started", "Included in your plan") cannot be opened, so ABDM is found only via the "Medical Compliances" category or search | src/app/pages/settings/integrations/IntegrationsPage.tsx:62-88 | no |
| GAP-M1-19 | Low | "Aadhaar Card" document entry has no file | ClientProfile.tsx:1066 | no |
| GAP-M1-20 | Low | OTP Back from Mobile step leads to "This request has expired. Start again." | AbhaModal.tsx:1303 | no |
| GAP-M1-21 | Low | 30 minute resend wait not enforced; no time-based OTP expiry | mockService.ts:708 | yes (backend) |
| GAP-M1-22 | Low | New contacts get country "US" and +1 code even in Indian organisations | ClientProfile.tsx:1378-1379 | no |
| GAP-M1-23 | Low | Dead code (old add-patient ABHA components, record card view/QR, Clients popups); PROTOTYPE.md and M1-test-report.md describe /queue that no longer exists | NewPatientAbha.tsx; AbhaSection.tsx:100; docs/abdm | no |
| GAP-M1-24 | Low | Counter code limit is 8 in the screen and 20 in the service (GEN) | AbdmConfigDrawer.tsx:84; mockService.ts:442 | no |
| GAP-M1-26 | Low | After saving a new patient with ABHA, the drawer still shows "Save Patient" and the ABHA documents appear only after reopening the record | ClientProfile.tsx:1469 | no |
| GAP-M2-19 | Low | Scan matching compares counter name to department/provider fields that app appointments may not carry; cancelled appointments are excluded on scan but not in the link check | `mockService.ts:890-923`; `m2Linking.ts:221` | no |
| GAP-M2-20 | Low | "ABHA" column shown to organizations with ABDM off or outside India | `DocumentsTab.tsx:1474` | no |
| GAP-M2-21 | Low | Unreachable states and dead code (empty-template texts, fallback warning, unused helpers and handlers); built-in templates reappear after delete | `documentTemplatesStore.ts:793`; `DocumentsTab.tsx:675, 742` | no |
| GAP-M2-22 | Low | Processes list shows the same "Process ID" for a patient's second record: the stored suffix is dropped on display (seen in the running app) | `Deals.tsx:1848-1854`; `processLogsStore.ts:366` | no |
| GAP-M3-18 | Low | "Edit" opens the "Add HIU" modal; "Remove" has no confirmation; disabled-switch hint and two gate messages are unreachable | `src/app/pages/settings/integrations/components/AbdmWhoCanRequestSection.tsx:366-387`, `:285`; `src/lib/abdm/m3Hiu.ts:202`, `:251` | no |
| GAP-M3-19 | Low | "Today" is UTC (wrong between 00:00 and 05:30 IST); access end is not compared with answer-by; no duplicate-request check; no success message after send | `src/app/components/abdm/HiuRequestModal.tsx:38-39`, `:102-126`; `src/lib/abdm/m3Hiu.ts:295-311` | no |
| GAP-M3-20 | Low | `docs/abdm/M3-test-report.md` is inaccurate: it attaches NHA IDs to different behaviours (e.g. 106 = gating, 301 = audit), claims a scope-change diff banner and lists HiuRecordViewerModal as the viewer; none match the code | `docs/abdm/M3-test-report.md` | no |
| GAP-M4-22 | Low | "Register facility" is always shown, not only after "not found" (intended rule 6) | FacilityLinkDrawer.tsx:678-689 | no |
| GAP-M4-23 | Low | "Open Team" does not open the HPR tab; "Change HPID" is not persisted; unused statusChip and unrendered OrganizationLocationsSection | AbdmConfigDrawer.tsx:1071, 1806-1810; MemberHprTab.tsx:396 | no |
| GAP-M4-24 | Low | docs/abdm/M4-test-report.md mentions "Link facility" / "Manage HFR link" buttons that are not in the code | src/app (no match) | no |

## 8. NHA test case traceability

IDs and titles come from the NHA documentation repository (github.com/nha-in/docs). **No case was run against NHA or the ABDM sandbox. None is passed or certified.** "Frontend behaviour present (mock)" means only that the screen behaviour exists. The repository's ABDM unit tests were run on 30 December 2026: 63 passed and 1 failed (see GAP-ALL-01); they test the mocks, not ABDM.

| Milestone | Cases | Frontend behaviour present (mock) | Partial | Not built | Needs sandbox | Not verified |
|---|---|---|---|---|---|---|
| M1 | 100 | 27 | 5 | 68 | 0 | 0 |
| M2 | 13 | 0 | 1 | 9 | 3 | 0 |
| M3 | 16 | 9 | 5 | 0 | 2 | 0 |
| M4 | 190 | 21 | 65 | 103 | 1 | 0 |

### 8.1 M1

| NHA test case ID | Title | PRD case ID(s) | Status |
|---|---|---|---|
| CRT_ABHA_101 | Create ABHA Option | M1-001, M1-006, M1-089 | Frontend behaviour present (mock), not certified |
| CRT_ABHA_104 | Aadhaar Collection and Error Handling | M1-020, M1-021, M1-092 | Frontend behaviour present (mock), not certified |
| CRT_ABHA_102 | Consent collection | M1-014, M1-015, M1-017, M1-090 | Partial |
| CRT_ABHA_103 | Consent collection should be multilingual | none | Not built |
| CRT_ABHA_105 | Aadhaar OTP Collection | M1-024, M1-025 | Frontend behaviour present (mock), not certified |
| CRT_ABHA_106 | Resend OTP | M1-024, M1-026, M1-027 | Frontend behaviour present (mock), not certified |
| CRT_ABHA_107 | OTP based Aadhaar Authentication | M1-028, M1-029 | Frontend behaviour present (mock), not certified |
| CRT_ABHA_108 | Communication Mobile Number Verification – I | M1-031, M1-035 | Frontend behaviour present (mock), not certified |
| CRT_ABHA_109 | Communication Mobile Number verification-II | M1-034 | Frontend behaviour present (mock), not certified |
| CRT_ABHA_112 | Suggested ABHA Address | M1-035, M1-036, M1-037 | Frontend behaviour present (mock), not certified |
| CRT_ABHA_113 | Display of ABHA Number | M1-038, M1-077, M1-078 | Frontend behaviour present (mock), not certified |
| CRT_ABHA_114 | View and Download ABHA details. (If integrators is generating ABHA card) | M1-040 | Partial |
| CRT_ABHA_115 | View and Download ABHA details. (If integrators is not generating ABHA card) | M1-077, M1-078 | Partial |
| CRT_ABHA_116 | Returning patient | M1-064, M1-065, M1-066, M1-067 | Frontend behaviour present (mock), not certified |
| CRT_ABHA_101_FA | Create ABHA Option using Face Auth | none | Not built |
| CRT_ABHA_102_FA | Aadhaar Collection and Error Handling | none | Not built |
| CRT_ABHA_103_FA | Consent Collection | none | Not built |
| CRT_ABHA_104_FA | Consent Collection should be Multilingual | none | Not built |
| CRT_ABHA_105_FA | Generate Face Auth QR Code after Aadhaar Entry | none | Not built |
| CRT_ABHA_106_FA | Scan Face Auth QR Code using ABHA App | none | Not built |
| CRT_ABHA_107_FA | Redirect for ABHA Face RD App Installation | none | Not built |
| CRT_ABHA_108_FA | Successful Aadhaar Face Authentication | none | Not built |
| CRT_ABHA_109_FA | Face Authentication Failure / PID Error Handling | none | Not built |
| CRT_ABHA_110_FA | Communication Mobile Number Collection after Face Auth | none | Not built |
| CRT_ABHA_111_FA | Communication Mobile Number OTP Collection | none | Not built |
| CRT_ABHA_112_FA | Resend OTP for Communication Mobile Number | none | Not built |
| CRT_ABHA_113_FA | Suggested ABHA Address | none | Not built |
| CRT_ABHA_114_FA | Display of Created ABHA Number | none | Not built |
| CRT_ABHA_115_FA | View and Download ABHA Card (If Integrator is Generating ABHA Card) | none | Not built |
| CRT_ABHA_116_FA | View ABHA Details if Integrator is not Generating ABHA Card | none | Not built |
| CRT_ABHA_117_FA | Returning Patient / Revisit Handling | none | Not built |
| CRT_ABHA_201 | Create ABHA Option | none | Not built |
| CRT_ABHA_204 | Aadhaar Collection and Error Handling | none | Not built |
| CRT_ABHA_202 | Consent collection | none | Not built |
| CRT_ABHA_203 | Consent collection should be multilingual | none | Not built |
| CRT_ABHA_205 | Biometric based Aadhaar Authentication | none | Not built |
| CRT_ABHA_206 | Communication Mobile Number Verification – I | none | Not built |
| CRT_ABHA_207 | Communication Mobile Number verification-II | none | Not built |
| CRT_ABHA_208 | Suggested ABHA Address | none | Not built |
| CRT_ABHA_209 | Display of ABHA Number | none | Not built |
| CRT_ABHA_210 | View and Download ABHA details. (If integrators is generating ABHA card) | none | Not built |
| CRT_ABHA_211 | View and Download ABHA details. (If integrators is not generating ABHA card) | none | Not built |
| CRT_ABHA_301 | Create ABHA Option | none | Not built |
| CRT_ABHA_302 | Consent collection | none | Not built |
| CRT_ABHA_303 | Consent collection should be multilingual | none | Not built |
| CRT_ABHA_304 | Aadhaar Collection and Error Handling | none | Not built |
| CRT_ABHA_305 | Demographic Information Based Authentication | none | Not built |
| CRT_ABHA_306 | Profile Completion | none | Not built |
| CRT_ABHA_307 | Display of ABHA Number | none | Not built |
| CRT_ABHA_308 | View and Download ABHA details. (If integrators is generating ABHA card) | none | Not built |
| CRT_ABHA_309 | View and Download ABHA details. (If integrators is not generating ABHA card) | none | Not built |
| CRT_ABHA_401 | Create ABHA Option | none | Not built |
| CRT_ABHA_402 | Consent Collection | none | Not built |
| CRT_ABHA_403 | Communication Mobile Number | none | Not built |
| CRT_ABHA_404 | Mobile Number Verification | none | Not built |
| CRT_ABHA_405 | Document Verification | none | Not built |
| CRT_ABHA_406 | Document Upload | none | Not built |
| CRT_ABHA_407 | Manual Verification and ABHA Creation | none | Not built |
| CRT_ABHA_408 | Display of ABHA Number | none | Not built |
| CRT_ABHA_410 | View and Download ABHA details (If integrators is generating ABHA card) | none | Not built |
| CRT_ABHA_411 | View and Download ABHA details (If integrators is not generating ABHA card) | none | Not built |
| VRFY_ABHA_101 | ABHA Number Verification using Aadhaar OTP | M1-042, M1-055, M1-059, M1-062, M1-068 | Frontend behaviour present (mock), not certified |
| VRFY_ABHA_201 | ABHA Number Verification using Mobile OTP (ABHA Linked Mobile Number) | M1-042, M1-054, M1-068 | Frontend behaviour present (mock), not certified |
| VRFY_ABHA_102 | ABHA Address Verification using Aadhaar OTP | M1-044, M1-045, M1-055, M1-060 | Frontend behaviour present (mock), not certified |
| VRFY_ABHA_202 | ABHA address Verification using Mobile OTP (ABHA Linked Mobile Number) | M1-045, M1-054, M1-055 | Frontend behaviour present (mock), not certified |
| VRFY_ABHA_301 | Validate Communication Mobile Number Input | M1-047 | Frontend behaviour present (mock), not certified |
| VRFY_ABHA_302 | Fetch Associated ABHA Profiles Using Communication Mobile Number | M1-049 | Frontend behaviour present (mock), not certified |
| VRFY_ABHA_303 | No ABHA Profile Linked with Communication Mobile Number | M1-048 | Frontend behaviour present (mock), not certified |
| VRFY_ABHA_304 | Select Required ABHA Profile and Trigger OTP | M1-049 | Frontend behaviour present (mock), not certified |
| VRFY_ABHA_305 | Verify OTP and Open Selected ABHA Profile | M1-055 | Frontend behaviour present (mock), not certified |
| VRFY_ABHA_306 | Auto-populate ABHA Profile Details in HMIS Registration Form | M1-067, M1-068 | Frontend behaviour present (mock), not certified |
| VRFY_ABHA_307 | Incorrect OTP Handling | M1-028 | Frontend behaviour present (mock), not certified |
| VRFY_ABHA_308 | Selected ABHA Profile Already Linked in HMIS | M1-056, M1-057 | Partial |
| VRFY_ABHA_301_FA | Validate Communication Mobile Number Input | none | Not built |
| VRFY_ABHA_302_FA | Fetch Associated ABHA Profiles Using Communication Mobile Number | none | Not built |
| VRFY_ABHA_303_FA | No ABHA Profile Linked with Communication Mobile Number | none | Not built |
| VRFY_ABHA_304_FA | Select Required ABHA Profile and Generate Face Auth QR Code | none | Not built |
| VRFY_ABHA_305_FA | Scan Face Authentication QR Code using ABHA App | none | Not built |
| VRFY_ABHA_306_FA | Redirect for ABHA Face RD App Installation | none | Not built |
| VRFY_ABHA_307_FA | Successful Face Authentication through ABHA Face RD App | none | Not built |
| VRFY_ABHA_308_FA | Fetch Selected ABHA Profile Details after Successful Face Authentication | none | Not built |
| VRFY_ABHA_309_FA | Face Authentication Failure / PID Error Handling | none | Not built |
| VRFY_ABHA_601 | ABHA Retrieval Using Communication Mobile OTP | none | Not built |
| VRFY_ABHA_602 | ABHA Retrieval – No ABHA Linked to Communication Mobile Number | none | Not built |
| VRFY_ABHA_603 | ABHA Details Exist for Communication Mobile Number | none | Not built |
| VRFY_ABHA_701 | Retrieve benefit programs linked to an ABHA number | none | Not built |
| VRFY_ABHA_401 | Fetch ABHA Details Using Aadhaar Number | M1-050, M1-051 | Frontend behaviour present (mock), not certified |
| VRFY_ABHA_402 | Incorrect OTP | M1-028 | Frontend behaviour present (mock), not certified |
| VRFY_ABHA_403 | ABHA Details Not Found for Aadhaar Number | M1-052 | Partial |
| VRFY_ABHA_404 | ABHA Details Exist for Aadhaar Number | M1-055, M1-061, M1-040 | Frontend behaviour present (mock), not certified |
| VRFY_ABHA_405 | Resend OTP Functionality | M1-026, M1-027 | Frontend behaviour present (mock), not certified |
| VRFY_ABHA_801 | Fetch ABHA Details Using Aadhaar Number | none | Not built |
| VRFY_ABHA_802 | Biometric based Aadhaar Authentication | none | Not built |
| VRFY_ABHA_803 | ABHA Details Not Found for Aadhaar Number | none | Not built |
| VRFY_ABHA_804 | ABHA Details Exist for Aadhaar Number | none | Not built |
| PROF_ABHA_601 | Mobile Update | M1-059, M1-062, M1-083, M1-084, M1-085, M1-086 | Frontend behaviour present (mock), not certified |
| VRFY_ABHA_501 | Reading ABHA Profile Info using ABHA QR Code | none | Not built |
| TAGGING_UNIQUEPATIENTID_UNIQUEABHANUMBER | Verify one ABHA Number is linked to the unique patient ID in HMIS | M1-056, M1-063, M1-103 | Frontend behaviour present (mock), not certified |
| SHARE_PATIENT_PROFILE_701 | Share Patient Profile | M1-114, M1-115, M1-123 | Not built |
| SHARE_PATIENT_PROFILE_702 | Returing patient | M1-119, M1-120, M1-121 | Not built |

### 8.2 M2

| NHA test case ID | Title | PRD case ID(s) | Status |
|---|---|---|---|
| Health_RECORD_CREATION_101 | Creation of Health Records | M2-037, M2-038, M2-080 | Not built (FHIR); document generation exists but is not FHIR |
| HIP_INTI_LINK_504 | Generate Link Token | M2-078 | Not built |
| HIP_INTI_LINK_505 | Linking of Health Records | M2-030, M2-031, M2-039, M2-078 | Partial (local status only; needs backend) |
| HIP_INTI_LINK_506 | Pull Records (PHR app) | M2-080 | Needs sandbox (not built) |
| USER_INIT_LINK_601 | Login into PHR App | none | Needs sandbox |
| USER_INIT_LINK_602 | Search for Facility/ HIP | M2-079 | Needs sandbox |
| USER_INIT_LINK_603 | Share User Profile Details with HIP | M2-079 | Not built |
| USER_INIT_LINK_606 | Validate Request | M2-079 | Not built |
| USER_INIT_LINK_604 | Fetch Health Records | M2-079 | Not built |
| USER_INIT_LINK_605 | Provide Consent for Health Record Linking | M2-079 | Not built |
| USER_INIT_LINK_607 | Pull Records | M2-079, M2-080 | Not built |
| HIP_INIT_NOTIFY_HIECM | Sending Notification to Patient with Deep Link | M2-028, M2-081 | Not built |
| HIP_INIT_SHARE_CARECONTEXT | HIP must share health records associated with care context on request | M2-080 | Not built |

### 8.3 M3

| NHA test case ID | Title | PRD case ID(s) | Status |
|---|---|---|---|
| HIU_FLOW_102 | Consent Request Initiation | M3-032 to M3-042, M3-046 | Partial |
| HIU_FLOW_103 | Notification to PHR | none | Needs sandbox |
| HIU_FLOW_104 | Listing of Consent Requests | M3-046 to M3-050, M3-058 | Partial |
| HIU_FLOW_105 | Consent Request is Denied | M3-057 | Frontend behaviour present (mock), not certified |
| HIU_FLOW_106 | Consent Request is Granted | M3-056, M3-058, M3-066 | Partial |
| HIU_FLOW_107 | (no title; view health data of selected HI type) | M3-066, M3-075 to M3-077 | Frontend behaviour present (mock), not certified |
| HIU_FLOW_108 | (same text) | M3-066, M3-075 to M3-077 | Frontend behaviour present (mock), not certified |
| HIU_FLOW_109 | (same text) | M3-066, M3-075 to M3-077 | Frontend behaviour present (mock), not certified |
| HIU_FLOW_110 | (same text) | M3-066, M3-075 to M3-077 | Frontend behaviour present (mock), not certified |
| HIU_FLOW_111 | (same text) | M3-066, M3-075 to M3-077 | Frontend behaviour present (mock), not certified |
| HIU_FLOW_112 | (same text) | M3-066, M3-075 to M3-077 | Frontend behaviour present (mock), not certified |
| HIU_FLOW_113 | (same text) | M3-066, M3-075 to M3-077 | Frontend behaviour present (mock), not certified |
| HIU_FLOW_114 | (same text) | M3-066, M3-075 to M3-077 | Frontend behaviour present (mock), not certified |
| HIU_FLOW_301 | Consent Request is expired | M3-059, M3-060, M3-064 | Partial |
| HIU_FLOW_201 | Revoke Consent (Patient PHR App) | M3-061, M3-062 | Needs sandbox |
| HIU_FLOW_202 | Revoke Consent | M3-061 to M3-065 | Partial |

### 8.4 M4

| NHA test case ID | Title | PRD case ID(s) | Status |
|---|---|---|---|
| HFR-001 | Search through facility id | M4-011 | Partial (no 12-character/"IN" check) |
| HFR-002 | search through facility name | M4-013 | Partial (not enforced as mandatory) |
| HFR-003 | To fill the facility ownership | M4-013 | Partial (not mandatory; short mock list) |
| HFR-004 | To fill the facility state | M4-013 | Partial (not mandatory; short mock list) |
| HFR-005 | To fill the facility district | M4-012 | Partial (mock list) |
| HFR-006 | To fill the facility sub-district | none | Not built (not in search) |
| HFR-007 | To fill the facility pincode | none | Not built (not in search) |
| HFR-008 | To show number of pages | none | Not built (not in search) |
| HFR-009 | To show number of facilities per page | none | Not built (not in search) |
| HFR-010 | To Save the facilty basic details | M4-030 | Partial (only non-blank) |
| HFR-011 | Fill the geographic location | M4-030 | Partial (no range or decimals check) |
| HFR-012 | Fill the geographic location | M4-030 | Partial (no range or decimals check) |
| HFR-013 | To select the country | none | Not built (no country field) |
| HFR-014 | To select the State | M4-030 | Partial (4 states only) |
| HFR-015 | To select the District | M4-030 | Partial (4 states only) |
| HFR-016 | To select the Sub-district | M4-030 | Partial (4 states only) |
| HFR-017 | To fill the facility address | M4-027, M4-030 | Frontend behaviour present (mock), not certified |
| HFR-018 | To fill the facility address | M4-027, M4-030 | Frontend behaviour present (mock), not certified |
| HFR-019 | To enter the facility pincode | M4-027, M4-030 | Frontend behaviour present (mock), not certified |
| HFR-020 | To select the facility working days | M4-031 | Frontend behaviour present (mock), not certified |
| HFR-021 | To fill the opening hours of the facility | M4-031 | Partial (free text) |
| HFR-022 | To select the facility operational status | M4-031 | Frontend behaviour present (mock), not certified |
| HFR-023 | To enter the facility landline number for public display | none | Not built |
| HFR-024 | To enter the facility mobile number for public display | M4-027 | Partial (no validation) |
| HFR-025 | To enter the email for public display | M4-027 | Partial (no validation) |
| HFR-026 | To enter the hospital website link | none | Not built |
| HFR-027 | facility file Uploads | none | Not built |
| HFR-028 | facility file Uploads | none | Not built |
| HFR-029 | facility file Uploads | M4-032 | Partial (mandatory here) |
| HFR-030 | facility file Uploads | M4-032 | Partial (name only, no size check) |
| HFR-031 | To provide the ownership details | M4-033 | Frontend behaviour present (mock), not certified |
| HFR-032 | To provide the ownership details | M4-033 | Partial (mock list) |
| HFR-033 | To provide the ownership details | M4-033 | Partial (mock list) |
| HFR-034 | To provide the details of system of medicine | M4-036 | Partial (wrong default value) |
| HFR-035 | To enter the type of facility | M4-034 | Partial (mock list) |
| HFR-036 | To enter the type of facility | M4-034 | Partial (mock list) |
| HFR-037 | To enter the type of services provided | M4-034 | Frontend behaviour present (mock), not certified |
| HFR-038 | To enter the Specialization | M4-035 | Partial (optional checkbox, not mandatory by type) |
| HFR-039 | Linked program Id | none | Not built (programme chips only, no ID input) |
| HFR-040 | Linked program Id | none | Not built (programme chips only, no ID input) |
| HFR-041 | Linked program Id | none | Not built (programme chips only, no ID input) |
| HFR-042 | Linked program Id | none | Not built (programme chips only, no ID input) |
| HFR-043 | Linked program Id | none | Not built (programme chips only, no ID input) |
| HFR-044 | Linked program Id | none | Not built (programme chips only, no ID input) |
| HFR-045 | Linked program Id | none | Not built (programme chips only, no ID input) |
| HFR-046 | Linked program Id | none | Not built (programme chips only, no ID input) |
| HFR-047 | systemOfMedicineCode | M4-035, M4-036 | Partial (mock list) |
| HFR-048 | isSpecializationAvalaible | M4-035, M4-036 | Partial (mock list) |
| HFR-049 | specialities | M4-035, M4-036 | Partial (mock list) |
| HFR-050 | countIPDBedsWithoutOxygen | M4-037 | Partial (single General Beds field) |
| HFR-051 | countIPDBedsWithOxygen | M4-037 | Partial (single General Beds field) |
| HFR-052 | countICUBedsWithVentilators | M4-037 | Partial (single ICU Beds field) |
| HFR-053 | countICUBedsWithoutVentilators | M4-037 | Partial (single ICU Beds field) |
| HFR-054 | countHDUBedsWithFunctionalVentilators | none | Not built |
| HFR-055 | countHDUBedsWithVentilators | none | Not built |
| HFR-056 | countHDUBedsWithoutVentilators | none | Not built |
| HFR-057 | totalNumberOfVentilators | M4-037 | Frontend behaviour present (mock), not certified |
| HFR-058 | countDayCareBedsWithoutOxygen | none | Not built |
| HFR-059 | countDayCareBedsWithOxygen | none | Not built |
| HFR-060 | totalNumberOfBeds | M4-037 | Frontend behaviour present (mock), not certified |
| HFR-061 | countDentalChairs | M4-037 | Frontend behaviour present (mock), not certified |
| HFR-062 | sourceOfInformation | none | Not built |
| HFR-063 | sourceUniqueID | none | Not built |
| HFR-064 | To edit the facilty basic details | M4-056 | Not built (no facility update) |
| HFR-065 | Change the geographic location | M4-056 | Not built (no facility update) |
| HFR-066 | Change the geographic location | M4-056 | Not built (no facility update) |
| HFR-067 | To select the country | M4-056 | Not built (no facility update) |
| HFR-068 | To edit the State | M4-056 | Not built (no facility update) |
| HFR-069 | To edit the District | M4-056 | Not built (no facility update) |
| HFR-070 | To edit the Sub-district | M4-056 | Not built (no facility update) |
| HFR-071 | To edit the facility address | M4-056 | Not built (no facility update) |
| HFR-072 | To edit the facility address | M4-056 | Not built (no facility update) |
| HFR-073 | To edit the facility pincode | M4-056 | Not built (no facility update) |
| HFR-074 | To edit the facility working days | M4-056 | Not built (no facility update) |
| HFR-075 | To edit the opening hours of the facility | M4-056 | Not built (no facility update) |
| HFR-076 | To edit the facility operational status | M4-056 | Not built (no facility update) |
| HFR-077 | To eidt the facility landline number for public display | M4-056 | Not built (no facility update) |
| HFR-078 | To edit the facility mobile number for public display | M4-056 | Not built (no facility update) |
| HFR-079 | To edit the email for public display | M4-056 | Not built (no facility update) |
| HFR-080 | To edit the hospital website link | M4-056 | Not built (no facility update) |
| HFR-081 | edit facility file Uploads | M4-056 | Not built (no facility update) |
| HFR-082 | edit facility file Uploads | M4-056 | Not built (no facility update) |
| HFR-083 | edit facility file Uploads | M4-056 | Not built (no facility update) |
| HFR-084 | edit facility file Uploads | M4-056 | Not built (no facility update) |
| HFR-085 | To edit the ownership details | M4-056 | Not built (no facility update) |
| HFR-086 | To edit the ownership details | M4-056 | Not built (no facility update) |
| HFR-087 | To edit the ownership details | M4-056 | Not built (no facility update) |
| HFR-088 | To edit the details of system of medicine | M4-056 | Not built (no facility update) |
| HFR-089 | To edit the type of facility | M4-056 | Not built (no facility update) |
| HFR-090 | To edit the type of facility | M4-056 | Not built (no facility update) |
| HFR-091 | To edit the type of services provided | M4-056 | Not built (no facility update) |
| HFR-092 | To edit the Specialization | M4-056 | Not built (no facility update) |
| HFR-093 | Edit Linked program Id | M4-056 | Not built (no facility update) |
| HFR-094 | Edit Linked program Id | M4-056 | Not built (no facility update) |
| HFR-095 | Edit Linked program Id | M4-056 | Not built (no facility update) |
| HFR-096 | Edit Linked program Id | M4-056 | Not built (no facility update) |
| HFR-097 | Edit Linked program Id | M4-056 | Not built (no facility update) |
| HFR-098 | Edit Linked program Id | M4-056 | Not built (no facility update) |
| HFR-099 | Edit Linked program Id | M4-056 | Not built (no facility update) |
| HFR-100 | Edit Linked program Id | M4-056 | Not built (no facility update) |
| HFR-101 | To edit systemOfMedicine | M4-056 | Not built (no facility update) |
| HFR-102 | to edit if Specialization is Avalaible | M4-056 | Not built (no facility update) |
| HFR-103 | To edit specialities | M4-056 | Not built (no facility update) |
| HFR-104 | To edit countIPDBedsWithoutOxygen | M4-056 | Not built (no facility update) |
| HFR-105 | To edit countIPDBedsWithOxygen | M4-056 | Not built (no facility update) |
| HFR-106 | To edit countICUBedsWithVentilators | M4-056 | Not built (no facility update) |
| HFR-107 | To edit countICUBedsWithoutVentilators | M4-056 | Not built (no facility update) |
| HFR-108 | To edit countHDUBedsWithFunctionalVentilators | M4-056 | Not built (no facility update) |
| HFR-109 | To edit countHDUBedsWithVentilators | M4-056 | Not built (no facility update) |
| HFR-110 | To edit countHDUBedsWithoutVentilators | M4-056 | Not built (no facility update) |
| HFR-111 | To edit totalNumberOfVentilators | M4-056 | Not built (no facility update) |
| HFR-112 | To edit countDayCareBedsWithoutOxygen | M4-056 | Not built (no facility update) |
| HFR-113 | To edit countDayCareBedsWithOxygen | M4-056 | Not built (no facility update) |
| HFR-114 | To edit totalNumberOfBeds | M4-056 | Not built (no facility update) |
| HFR-115 | To edit countDentalChairs | M4-056 | Not built (no facility update) |
| HFR-116 | sourceOfInformation | M4-056 | Not built (no facility update) |
| HFR-117 | sourceUniqueID | M4-056 | Not built (no facility update) |
| HFR-118 | Fill the facility Id | M4-021 | Partial (uses selected ID; no bridge form) |
| HFR-119 | Fill the facility Name | M4-057 | Not built |
| HFR-120 | Fill the bridge Id | M4-057 | Not built |
| HFR-121 | Fill the hip Name | M4-019 | Partial (patient display name only) |
| HFR-122 | Fill the HIP type | M4-021 | Partial (HIP and HIU fixed) |
| HFR-123 | Provide details if the bridge is Active or not | M4-057 | Not built |
| HFR-118 | Fill the facility Id | M4-021 | Partial (uses selected ID; no bridge form) |
| HFR-119 | Fill the facility Name | M4-057 | Not built |
| HFR-120 | Fill the bridge Id | M4-057 | Not built |
| HFR-121 | Fill the hip Name | M4-019 | Partial (patient display name only) |
| HFR-122 | Fill the HIP type | M4-021 | Partial (HIP and HIU fixed) |
| HFR-123 | Provide details if the bridge is Active or not | M4-057 | Not built |
| HPR-002 | Create your Healthcare Professional ID via Aadhaar | M4-070, M4-074 | Frontend behaviour present (mock), not certified |
| No id | Aadhaar collection and Error Message | M4-071 | Partial (message differs from "Aadhaar is not valid") |
| HPR-003 | consent collection | M4-070, M4-071 | Partial (placeholder wording) |
| HPR-004 | Suggestions:- Consent collection should be multilingual | none | Not built (English only) |
| HPR-005 | Aadhaar collection and Error Message | M4-071 | Partial (different message) |
| HPR-006 | Captcha | M4-072 | Partial (captcha not real) |
| HPR-007 | Aadhaar OTP Collection | M4-074, M4-075 | Partial (nothing sent; message differs) |
| HPR-008 | Resend OTP | M4-074 | Not built |
| HPR-010 | Communication Mobile Number verification-I | M4-077 | Not built (no mobile comparison or OTP) |
| HPR-011 | Communication Mobile Number verification-II | M4-077 | Not built (no mobile comparison or OTP) |
| HPR-018 | hprToken | none | Needs sandbox |
| HPR-019 | profilePhoto | M4-089 | Partial (manual file, not from Aadhaar) |
| HPR-020 | Healthcare Professional ID | M4-077 | Frontend behaviour present (mock), not certified |
| HPR-022 | Mobile Number | M4-074 | Partial (only at HPID creation) |
| HPR-024 | Email and Email Status | none | Not built |
| HPR-026 | Salutation * | M4-083 | Frontend behaviour present (mock), not certified |
| HPR-027 | First Name * | M4-082 | Partial (single Full Name, not from KYC) |
| HPR-028 | Middle Name | M4-082 | Partial (single Full Name, not from KYC) |
| HPR-029 | Last Name | M4-082 | Partial (single Full Name, not from KYC) |
| HPR-030 | Father's Name | M4-082 | Frontend behaviour present (mock), not certified |
| HPR-031 | Mother's Name | M4-082 | Frontend behaviour present (mock), not certified |
| HPR-032 | Spouse's Name | none | Not built |
| HPR-033 | Nationality | M4-083 | Frontend behaviour present (mock), not certified |
| HPR-036 | Languages spoken * | M4-083 | Frontend behaviour present (mock), not certified |
| HPR-037 | Address as per KYC : | M4-082 | Partial (fixed string) |
| HPR-038 | Is this communication address same as your address as per KYC ? | none | Not built |
| HPR-039 | Communication Address * | M4-082 | Partial (single free text) |
| HPR-040 | Name * | none | Not built |
| HPR-041 | Country* | none | Not built |
| HPR-042 | State/Union Territory * | none | Not built |
| HPR-043 | District * | none | Not built |
| HPR-044 | Sub District | none | Not built |
| HPR-045 | City/Town/Village | none | Not built |
| HPR-046 | Postal Code(PIN) * | none | Not built |
| HPR-054 | category | M4-084, M4-088 | Partial (mock list) |
| HPR-055 | categoryId | M4-084, M4-088 | Partial (mock list) |
| HPR-056 | registeredWithCouncil | M4-084 | Partial (mock list) |
| HPR-057 | registrationNumber | M4-086 | Partial (reset defect) |
| HPR-058 | registrationDate | M4-084 | Frontend behaviour present (mock), not certified |
| HPR-059 | registrationCertificate | M4-089 | Partial (name only) |
| HPR-060 | isNameDifferentInCertificate | M4-085 | Partial (no size check) |
| HPR-061 | proofOfNameChangeCertificate | M4-085 | Partial (no size check) |
| HPR-062 | nameOfDegreeOrDiplomaObtained | M4-084 | Partial (mock list) |
| HPR-063 | country | none | Not built (no country field) |
| HPR-064 | state | M4-084 | Partial (mock list) |
| HPR-065 | college | M4-084 | Partial (mock list) |
| HPR-066 | university | M4-084 | Partial (mock list) |
| HPR-067 | monthOfAwardingDegreeDiploma | none | Not built |
| HPR-068 | yearOfAwardingDegreeDiploma | M4-084 | Frontend behaviour present (mock), not certified |
| HPR-069 | degreeCertificate | M4-089 | Partial (name only) |
| HPR-070 | isNameDifferentInCertificate | M4-085 | Partial (name only) |
| HPR-071 | proofOfNameChangeCertificate | M4-085 | Partial (name only) |
| HPR-072 | Are you currentlty working (Yes/No) | M4-090 | Frontend behaviour present (mock), not certified |
| HPR-073 | IF No, so please ask the reason for non working | M4-090 | Partial (no free text) |
| HPR-074 | If Yes, So radio button (Govt, Pvt or Both) | M4-093 | Frontend behaviour present (mock), not certified |
| HPR-075 | If Govt /Both, so document attachment is mandatory to upload upto 5 mb | M4-093, M4-094 | Partial (name only; hidden-field defect) |
| HPR-076 | If Govt/Both so facility decalartion is mandatory (Professinal can search the facility via | M4-091, M4-092 | Partial (required whenever working) |
| HPR-077 | Preview Profile & Submit | M4-097, M4-101 | Partial (no SMS or email) |
| HPR-078 | fetchProfessionalsdetails | none | Not built |
| HPR-079 | update-professional | none | Not built |
| HPR-080 | Upload- Document | none | Not built |

## Appendix A: Simulate controls (testing aids)

These are not product features. They were used only to reach states and were hidden before screenshots.

### GEN

| Control | Where | Visible in GEN screens |
|---|---|---|
| "Simulate" scan box, "See what happens for each of the 9 Scan & Share cases. Nothing is saved." (dev builds only) | src/app/components/abdm/ScanSimulator.tsx:877-914, used by AbdmQueue (unrouted) | no |
| CounterScanSimulatorModal in ABDM drawer | src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx:1374-1383 (no opener) | no |
| `mantra_abdm_clock_offset_min` | src/lib/abdm/index.ts:29-34 | no |
| Test Aadhaar/OTP/mobile values | src/lib/abdm/sampleData.ts, src/lib/abdm/mockService.ts:118-130 (M1) | no |

### M1

- OTP inputs: 888888 expired; 000000/999999 wrong; any other six digits accepted (123456 by convention; PROTOTYPE.md's "any other is wrong" is stale).
- Aadhaar: 111111111111 new, ...112 exists, ...113 no mobile, ...114 unavailable, ...115 no ABHA on verify; any other 12 digits starting 1 = generated person.
- Mobile 9000000001 (linked), 9000000099 (no ABHA), 9000000098 (unavailable). Number 91-0000-0000-0009 and address unavailable@abdm (unavailable). Addresses taken@abdm, already.taken@abdm. Sample profiles 91-0000-0000-0001 / asha.test@abdm, -0002 / ravi.demo@abdm.
- localStorage mantra_abdm_clock_offset_min.
- ScanSimulator: "Simulate", "Run simulation", "Re-run", 9 cases (unreachable).
- Prototype labels visible in product: "Aadhaar number (test numbers only)", "Prototype: never enter a real Aadhaar number.", "SAMPLE - PROTOTYPE - NOT A REAL ABHA CARD", "MOCK ABHA QR - not scannable".

### M2

| Control | Where | Effect |
|---|---|---|
| "ABHA Simulation (</dev>)" dropdown: "Link success", "Failure", "No confirmation (Waiting)" | Upload popup, development build only, toggle on | `DocumentsTab.tsx:2085-2135` |
| "ABHA Sim (</dev>):" select, same three options | Generate drawer footer, development build only | `GenerateDocumentDrawer.tsx:1334-1353` |
| `mantra_abdm_m2_sim_mode_v1` | local storage | Sets the same mode (`m2Linking.ts:67`) |

In a production build the controls are hidden, but a stored mode still applies.

### M3

| Control | Where | Effect |
|---|---|---|
| "Simulate" menu: "Grant", "Grant w/ changes", "Deny", "Expire", "Revoke all", "Revoke 1 facility", "Fetch partial", "Fetch empty", "Open fail", "ABDM error" | Activity Timeline footer (`HiuRequestLogsDrawer.tsx:396-441`) | sets outcome; toast 'Simulated "…"' |
| "+1 hour", "+8 days" | same menu | moves `mantra_abdm_clock_offset_min`; toast "Simulated clock moved forward …" |
| "Simulate send error (</dev>)" checkbox | request drawer footer (`HiuRequestModal.tsx:149-157`) | send throws |
| "ABHA Sim (</dev>):" select | footer of the external record viewer (`GenerateDocumentDrawer.tsx:1335-1355`, M2's control) | no effect on M3 |

### M4

Testing aids only, not product features.
- Facility drawer header "Simulate:" select "DEV Simulate M4 HFR" + "Apply simulation" (dev builds only): Default (auto), Facility found, Facility not found, Facility already registered, Registration approved, Registration rejected, HIP/HIU link success, Both HIP & HIU link fail, Only HIP link fails, Only HIU link fails (FacilityLinkDrawer.tsx:504-542).
- HPR tab "Simulate:" select "DEV Simulate M4 HPR" (dev builds only): Default (auto), Wrong OTP, Expired OTP, HPID already exists, HPR profile submitted (same as default), HPR profile verified (MemberHprTab.tsx:302-334).
- Both write one shared key mantra_abdm_m4_sim_v1, so a facility scenario also affects the HPR place-of-work search. The logic reads the key in production builds too.
- Test inputs: captcha "ABDM7" (any text passes); any 12 digits / 6 digits; the simulated rejection and "ABDM Bridge Error (HFR-1042)" texts; sample facility IDs IN0710001234, IN2710005678, IN2910009012.
