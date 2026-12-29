# ABDM M2 (ABHA Linking) Frontend Test Report

**Date:** 2026-12-29  
**Branch:** `abdm-m1-prototype`  
**Scope:** Frontend-only mock M2 implementation (no backend, no secrets).

## Summary

| Area | Status | Evidence |
| --- | --- | --- |
| ABDM Config Drawer & Template Mapping | **Pass** | `src/lib/abdm/__tests__/recordTypesMapping.test.ts` (7/7 tests passed); `AbdmConfigDrawer.tsx` & `AbdmRecordsSharedSection.tsx` compile with 0 TS errors. |
| Scan & Appointment Attachment / Walk-in | **Pass** | `src/lib/abdm/__tests__/m2Linking.test.ts` (6/6 tests passed); `resolveAppointmentForScan` & `canChangeEncounterAppointment` in `src/lib/abdm/m2Linking.ts`, wired into `src/lib/abdm/mockService.ts` and `src/lib/encountersStore.ts`. |
| Eligibility, OPD Visit Naming & Record Updates | **Pass** | `m2Linking.test.ts` verifies `"OPD visit, <date>, <time>"`, first-doc visit link vs subsequent-doc `abdmRecordUpdate: true`, `sms_sent` when mobile-only, and `not_eligible` reasons (`no_appointment`, `workflow_not_selected`, `template_not_mapped`, `no_abha_or_mobile`). Patient-filled forms (`WebFormsTest.tsx`) are never linked. |
| Documents Tab ABHA Column & Upload Popup | **Pass** | `src/app/components/profile/DocumentsTab.tsx` renders `Linked`, `Waiting`, `SMS sent`, `Failed` (hover error), `Not eligible` (with reason), and `—` for legacy docs; Upload Document modal gates ABHA controls behind ABDM enabled + India org + linked ABHA address, clears category on toggle/replace, and resets toggle on replace. |
| Dev Testing Controls | **Pass** | `DocumentsTab.tsx` renders `import.meta.env.DEV` simulation toggles (`Link success`, `Failure`, `No confirmation`) backed by `setAbdmLinkSimMode`. |
| Process Drawer Title (`Navodya_—_—`) | **Pass** | `src/app/components/deals/ProcessDetailDrawer.tsx` strips placeholder `—` segments from fallback titles. |
| Production Build (`npm run build`) | **Fail (pre-existing)** | Vite transformed 2,353 modules cleanly; Rollup failed on pre-existing missing package `"simli-client"` imported by `src/reception/avatar/components/SimliAvatar.tsx`. |

## Automated Test Results
- `npx vitest run src/lib/abdm/__tests__/ src/app/components/abdm/__tests__/`: **7 test files passed, 48 tests passed** (`m2Linking.test.ts`, `shareProcessor.test.ts`, `m1Fixes.test.ts`, `recordTypesMapping.test.ts`, `mockService.test.ts`, `abdmOff.test.tsx`, `AbhaModal.test.ts`).
- `npx tsc --noEmit` (filtered to all M2 files): **0 TypeScript errors**.
