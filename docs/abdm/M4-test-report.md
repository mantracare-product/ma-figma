# ABDM M4 (HFR & HPR Registration) — Test Report

**Scope:** Frontend-only mock implementation for ABDM Milestone 4 (Health Facility Registry & Healthcare Professionals Registry). No backend, no secrets, no live NHA sandbox calls.

## 1. Files Changed / Added
- `src/lib/abdm/m4MasterData.ts` (new): Mock master data dropdowns (states, districts, sub-districts, ownerships, government/central subtypes, systems of medicine, facility types/subtypes, services, specialities, programme IDs, HPR categories/councils/degrees/colleges/universities, not-working reasons) and NHA placeholder consent/declaration wordings.
- `src/lib/abdm/m4Registry.ts` (new): M4 types, `localStorage` + in-memory fallback stores (`mantra_abdm_m4_hfr_v1`, `mantra_abdm_m4_hpr_v1`, `mantra_abdm_m4_sim_v1`), HFR search, 3-step facility validation & submission, confirm found facility, HIP/HIU role linking, center status computation, HPID Aadhaar OTP/link flows (zero Aadhaar/OTP persistence), 3-step HPR profile validation & submission, and dev simulation controls.
- `src/lib/abdm/service.ts`, `src/lib/abdm/mockService.ts`, `src/lib/abdm/index.ts`: Wired M4 methods onto `AbdmService` / `abdm` gateway and re-exported M4 types/helpers.
- `src/app/components/abdm/FacilityLinkDrawer.tsx` (new): Second drawer (`zIndex={700}`) for HFR Search, 3-step Register Facility (HPID gate + "Open Team", conditional fields, Save draft, Tracking ID/status), Link as HIP / HIU (`Name shown to patients` max 15 alphanumeric+spaces), and DEV Simulate selector.
- `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx`: Gated on `on` (ABDM enabled); replaced free-text Facility ID saving with "Link facility" / "Manage HFR link" opening `FacilityLinkDrawer`, and rendered M4 center status pills (`HFR not linked`, `Registration draft`, `Submitted`, `Rejected`, `HIP linked`, `HIU linked`).
- `src/app/components/abdm/MemberHprTab.tsx` (new): Team Member "HPR" tab with HPID link/create (consent, Aadhaar, captcha, OTP, mobile; never stores Aadhaar/OTP), 3-step Professional Profile for Doctors/Nurses/Pharmacists (locked KYC name/address, reused `registrationNumber`, 5 MB govt proof cap, HFR place-of-work search, Preview & Submit), HPID-only mode for other staff, read-only admin view when `!isSelf`, and DEV Simulate selector.
- `src/app/components/TeamMemberDrawer.tsx`: Added `"hpr"` tab gated on `isAbdmOn(activeOrganization?.country, abdmSettings)` and bound `personalInfo.registrationNumber`.
- `src/lib/abdm/__tests__/m4HfrHpr.test.ts` (new): Unit tests for M4 rules.

## 2. Codebase Mismatches Noted
- `docs/abdm/screens-m4/` was not present in the repository; UI was built using existing `DrawerShell`, `Button`, `AbdmNotice`, and `TeamMemberDrawer` tab conventions.
- `TeamMemberDrawer` uses `Drawer` (not `DrawerShell`) and `AbdmConfigDrawer` uses `DrawerShell` (`zIndex={600}`). `FacilityLinkDrawer` uses `DrawerShell` at `zIndex={700}`.

## 3. Our Rule Verification Results (Observed)

| Rule / Check | Method | Result |
|---|---|---|
| M4 gating (`isAbdmOn`) | `m4HfrHpr.test.ts` | **Pass** |
| HFR search by Facility ID & `name + ownership + state + district` | `m4HfrHpr.test.ts` | **Pass** |
| HFR simulation: `facility_not_found`, `facility_already_registered`, `facility_approved`, `facility_rejected` | `m4HfrHpr.test.ts` | **Pass** |
| HPID gate blocking facility registration without HPID | `m4HfrHpr.test.ts` | **Pass** |
| Facility Step 1–3 conditional fields (working days/hours only if Functional; gov/central subtypes; specialities if offered; declaration) | `m4HfrHpr.test.ts` | **Pass** |
| `Name shown to patients` max 15 chars, no special chars + HIP/HIU linking & `link_failure` simulation | `m4HfrHpr.test.ts` | **Pass** |
| All 6 center statuses (`HFR not linked`, `Registration draft`, `Submitted`, `Rejected`, `HIP linked`, `HIU linked`) | `m4HfrHpr.test.ts` | **Pass** |
| HPID creation via Aadhaar OTP with zero Aadhaar/OTP persisted + `wrong_otp`, `expired_otp`, `hpid_exists` simulations | `m4HfrHpr.test.ts` | **Pass** |
| HPR eligibility (Doctors/Nurses/Pharmacists vs other staff), reused `registrationNumber`, 5 MB govt proof cap, `isSelf`-only submit, `hpr_verified` simulation | `m4HfrHpr.test.ts` | **Pass** |
| Live browser walkthrough of `FacilityLinkDrawer`, `AbdmConfigDrawer`, and `TeamMemberDrawer` HPR tab | Not run in browser | **Not tested in UI** |

## 4. Automated Test & Build Results (Observed)
- **M4 unit tests (`npx vitest run src/lib/abdm/__tests__/m4HfrHpr.test.ts`):** **8 / 8 passed**.
- **ABDM test suite (`npx vitest run src/lib/abdm/__tests__`):** **7 / 8 files passed (55 / 56 tests passed)**. 1 pre-existing failure in `m3Hiu.test.ts` (`"Patient must answer by" must be in the future.`).
- **Full Vitest suite (`npx vitest run`):** **43 / 57 files passed (496 / 532 tests passed)**; 14 files / 36 tests failed (pre-existing failures outside M4, including `m3Hiu.test.ts`, `planBilling.test.ts`, `marketplaceBillingUpdates.test.ts`, `resourcesAudience.test.ts`, `claims` / `reception` tests).
- **Production build (`npm run build`):** **Pass** (`vite build` succeeded, `built in 1m 19s`).

## 5. NHA M4 Case Groups Coverage

| NHA M4 Case Group | Status | Notes |
|---|---|---|
| **HFR: Search & Link Existing Facility** | **Partly covered** | Mock HFR search by ID / attributes, already-registered detection, confirm, and HIP/HIU bridge linking work in mock store; real NHA HFR search/link APIs **need the sandbox**. |
| **HFR: Register New Facility (3-step)** | **Partly covered** | HPID gate, 3-step form, draft save, conditional fields, tracking ID, approved/rejected simulation, and placeholder declaration implemented; real HFR submission, document upload, and NHA approval callbacks **need the sandbox**. |
| **HPR: Create / Link HPID (Aadhaar OTP)** | **Partly covered** | Consent, Aadhaar, captcha, OTP, mobile UI and zero-storage rule implemented with `wrong_otp` / `expired_otp` / `hpid_exists` simulations; real Aadhaar eKYC / NHA OTP gateway & captcha **need the sandbox**. |
| **HPR: Professional Profile (Doctors, Nurses, Pharmacists)** | **Partly covered** | 3-step profile (Personal with locked KYC, Registration reusing existing registration number, Work with HFR search & 5 MB proof cap), Preview, Submit, `isSelf` enforcement, and HPID-only staff mode implemented; real council/NMC verification & HPR approval callbacks **need the sandbox**. |
| **Bridge / Gateway Signatures, Secrets & Webhooks** | **Needs the sandbox** | Frontend-only prototype has no backend, no clientId/clientSecret, and no webhook receiver. |
