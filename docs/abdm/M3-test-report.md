# ABDM M3 (HIU: View Records from Other Providers) Frontend Test Report

**Scope:** Frontend-only mock implementation for MantraAssist M3 (ABHA HIU consent requests, logs, external record fetching, and read-only record viewing).

## Automated Test & Build Runs

- **Vitest (`npx vitest run src/lib/abdm/__tests__/ src/app/components/abdm/__tests__/`)**: **Pass** — `8` test files passed, `53` tests passed:
  - `src/lib/abdm/__tests__/m3Hiu.test.ts` (5 tests)
  - `src/lib/abdm/__tests__/m2Linking.test.ts` (6 tests)
  - `src/lib/abdm/__tests__/shareProcessor.test.ts` (10 tests)
  - `src/lib/abdm/__tests__/m1Fixes.test.ts` (5 tests)
  - `src/lib/abdm/__tests__/recordTypesMapping.test.ts` (7 tests)
  - `src/app/components/abdm/__tests__/AbhaModal.test.ts` (6 tests)
  - `src/lib/abdm/__tests__/mockService.test.ts` (9 tests)
  - `src/lib/abdm/__tests__/abdmOff.test.tsx` (5 tests)
- **Vite Production Build (`npm run build`)**: Vite transformed 2252 modules; Rollup failed on pre-existing missing dependency `"simli-client"` imported by `src/reception/avatar/components/SimliAvatar.tsx`.

---

## HIU Flow Coverage Matrix

| Flow ID | Description | Status | Evidence |
|---|---|---|---|
| **HIU_FLOW_102** | HIU consent request creation, validation (`From <= To`, `To` not in future, `answerBy` & `accessEnds` in future, >= 1 record type), and single-submit / failure handling | **Pass** | Verified in `src/lib/abdm/__tests__/m3Hiu.test.ts` (`validates request form dates and record types` & `handles request failure without saving a request...`) and implemented in `src/app/components/abdm/HiuRequestModal.tsx` + `src/lib/abdm/m3Hiu.ts` (`createHiuConsentRequest`, `validateHiuRequestForm`). |
| **HIU_FLOW_103** | Patient consent approval / modification / denial in the patient's ABHA app | **Needs sandbox** | Happens externally in the patient's ABHA app; simulated in dev mode via `simulateHiuOutcome` (`grant`, `grant_with_changes`, `deny`) in `src/app/components/abdm/HiuRequestLogsDrawer.tsx`. |
| **HIU_FLOW_104** | Multi-facility consent handling & scope enforcement (only allowed types and dates shown; `grant_with_changes` diff displayed) | **Pass** | Verified in `src/lib/abdm/__tests__/m3Hiu.test.ts` (`applies grant_with_changes...`); UI diff banner rendered in `src/app/components/abdm/HiuRequestLogsDrawer.tsx`. |
| **HIU_FLOW_105** | Refresh consent status for `Requested` consents & Request again prefill for `Denied` / `Expired` / `Revoked` | **Pass** | Implemented in `src/app/components/abdm/HiuRequestLogsDrawer.tsx` (`handleRefreshStatus`, `onRequestAgain` -> `HiuRequestModal` `prefillFrom`) and `checkAndExpireConsents` in `src/lib/abdm/m3Hiu.ts`. |
| **HIU_FLOW_106** | Gating (`ABDM` on, India org, patient ABHA address with Link ABHA CTA, center HIU role, staff professional registration number) | **Pass** | Verified in `src/lib/abdm/__tests__/m3Hiu.test.ts` (`gates Request documents by ABDM on, India org, ABHA address, HIU role, and registration number`) and wired in `src/app/components/profile/DocumentsTab.tsx` + `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx` (`HIU linked` / `Not set up`). |
| **HIU_FLOW_107–114** | Read-only viewer for all 8 ABDM record types (structured fields + PDF/image preview; Invoice structured only), corrupted record hiding, partial fetch retry, empty/error states, and isolation from `clientDocumentsStore` | **Pass** | Verified in `src/lib/abdm/__tests__/m3Hiu.test.ts` (`handles request failure...`, `applies grant_with_changes, partial retry...`) and implemented in `src/app/components/abdm/HiuRecordViewerModal.tsx` + `src/app/components/profile/DocumentsTab.tsx`. |
| **HIU_FLOW_201** | Patient consent revocation from the patient's ABHA app / consent manager | **Needs sandbox** | Originates from the patient's ABHA app / ABDM sandbox; simulated in dev mode via `revoke_all` and `revoke_one_facility` in `simulateHiuOutcome`. |
| **HIU_FLOW_202** | Revocation & expiry enforcement: immediate removal of affected external records while preserving log entry and other facilities' active consents | **Pass** | Verified in `src/lib/abdm/__tests__/m3Hiu.test.ts` (`revoke one facility, revoke all` & `expires consents when clock advances past accessEnds`). |
| **HIU_FLOW_301** | Audit logging of external record opens (who opened what and when) | **Pass** | Verified in `src/lib/abdm/__tests__/m3Hiu.test.ts` (`logs external record opens...`) via `logExternalRecordOpen` & `getHiuOpenAuditLogs`, triggered on row click in `src/app/components/profile/DocumentsTab.tsx`. |
