# Handover: Insurance & Claims (MA) and RCM.MA

Paste this into a new chat as the first message so it has full context.

## 1. Projects and where they live

| | MA (MantraAssist) | RCM.MA |
|---|---|---|
| What | Clinic app. Insurance & Claims page lives here. | Separate prototype for Mantra's claims team |
| Path | `C:\MantraAssist\MantraAssist` | `C:\MantraAssist\rcm-ma` |
| Repo | `mantracare-product/ma-figma` | `https://github.com/abhishek-mantra/rcm.ma.git` |
| Deploy | Vercel (user deploys) | `https://rcmma.vercel.app` |
| Dev port | 5173 (launch.json name `ma`) | 5174 (launch.json name `rcm-ma`) |
| State | Claims work pushed to main as `0288ce5` | Rebuilt earlier, pushed to main (`055d413`). **Not yet updated for the new MA model.** |

Stack: React, Vite, TypeScript, localStorage stores, no backend, no login. India first, US as config. Patients never see claims.

## 2. Standing rules from the user

- Everything on **main only**. No feature branches.
- Commits are authored as the user (Abhishek, abhishek.madaan@mantra.care) with **no Claude co-author or attribution lines**.
- **Do not commit or push until the user says so.**
- Work step by step: MA first (done), now RCM.MA.
- UI copy must be short. The user said claims screens were too text-heavy. Prefer short labels with no subtext.
- Region-specific coding: India uses India terms and codes, US uses US ones (see section 4).

## 3. The product model (the journey)

A clinic chooses one of two **submission modes** per claim. Mode is a property of the **workflow** (`Process.mode`: `"self"` or `"mantra"`).

**Mantra-managed**
- Clinic raises the claim; Mantra's team (RCM.MA) works it end to end.
- Billing is by subscription or a percentage of recovered amount (not built, just noted in the UI).
- The clinic sees all stages but cannot move the claim ("Mantra moves this claim.").

**Self-managed**
- Clinic uses MA as a tool and moves stages itself.
- Four paid one-click steps spend credits through a (mocked) Mantra integration:
  - Check eligibility, 5 credits, moves to the verified stage
  - Submit pre-auth, 10 credits (not in reimbursement)
  - Submit claim, 10 credits
  - Fetch remittance, 5 credits, moves to Paid
- Starting balance 250. Demo top-ups +100 / +500.

Workflows appear in a dropdown at the top left of Insurance & Claims only (same pattern as the Appointment Flow dropdown). Mantra defines **system workflows**, which are read-only in the editor ("Managed by Mantra"). Clinics can add their own self-managed workflows in Workflows.

Four system workflows (ids in `src/lib/claimWorkflows.ts`):
`wf-claims-cashless-self`, `wf-claims-reimbursement-self`, `wf-claims-cashless-mantra`, `wf-claims-reimbursement-mantra`.

**Deferred by the user:** switching mode mid-claim. Also later: denials, appeals, ERA, line-level coding.

## 4. What was built in MA (all pushed)

Key files, all under `src/`:

- `lib/claimWorkflows.ts`: system workflows, `getClaimWorkflows`, `workflowOfClaim`, `defaultWorkflowFor(claimType, all, mode)`, `isMantraWorkflow`, `migrateLegacyRaisedClaims`.
- `lib/claimsStore.ts`: `Claim` now has `workflowId` and `settledAt`.
- `lib/useProcessStore.ts`: `Process.mode`.
- `lib/claimRaise.ts`: `raiseClaim`, `applyTeamSync` (the RCM.MA to MA mapping), readiness checklist.
- `lib/claimCredits.ts`: balance, log, per-step on/off switches, `spendCredits`. Storage key `mantra_claim_credits_v1`.
- `lib/claimActions.ts`: `runClaimAction` runs a paid step: blocks Mantra workflows, spends credits, moves stage, adds a short activity line.
- `lib/claimAccess.ts`: role rules (reception cannot export; only admin/manager top up or switch steps; admin/manager/agent spend credits). These rules were invented for the prototype.
- `lib/cms1500Pdf.ts`, `lib/indiaClaimPdf.ts`: PDF exports. The US CMS-1500 is a faithful layout; the India one is a plain claim summary, not any insurer's form.
- `lib/icdCodes.ts`, `lib/indiaProcedures.ts`: India uses WHO ICD-10 (about 45 common codes) and package/procedure names (no CPT). US uses ICD-10-CM and CPT. These lists are common examples, not full code sets or any insurer's tariff.
- `app/pages/Claims.tsx`: workflow dropdown, credits chip, stage-based tabs and filters per workflow (All, Needs you, one option per stage).
- `app/components/claims/`:
  - `CreateClaimDrawer.tsx`: "Handled by" choice (Mantra or Me), service-to-workflow routing, region-aware coding inputs.
  - `ClaimDetailDrawer.tsx`: Overview and Documents tabs only.
  - `ClaimCodingCard.tsx`: inline-editable diagnosis and charges (replaced the old "CPT & Diagnoses" tab). Read-only for Mantra-managed claims.
  - `ClaimSelfPanel.tsx`: the four paid steps.
  - `ClaimTeamPanel.tsx`: Mantra-managed status.
  - `ClaimCreditsDrawer.tsx`: balance, top-up, switches, history.
  - `ClaimsBridge.tsx`: listens to RCM.MA and posts an insurer payment to the linked invoice when a claim becomes Paid.
  - `CMS1500Modal.tsx`: opens directly from "submit it yourself" (the intermediate Pre-Flight screen was removed).

### Bridge to RCM.MA (unchanged protocol)
`window.postMessage({ app: "mantra-bridge", v: 1, kind, ... })`
- RCM.MA sends `hello`; MA replies `hello` and sends every raised claim.
- RCM.MA sends `team.sync`; MA runs `applyTeamSync`.
- Helpers in `lib/mantraBridge.ts` (`BRIDGE`, `adoptWindow`, `sendToRcm`).

### Mantra-managed stage ids (RCM.MA must use exactly these)
`new, to_verify, preauth, waiting_clinic, ready_to_submit, with_payer, payer_query, rejected, settlement, patient_balance, closed`
- MA adds a clinic-side `draft` stage before `new`.
- The reimbursement variant has **no `preauth`**.
- `applyTeamSync` maps these directly. Status mapping: closed to Paid or Rejected, rejected to Rejected, with_payer to Submitted, payer_query to Under Review, settlement and patient_balance to Accepted.

## 5. Status of verification

Checked in the browser: workflow dropdown (five entries), stage-based filters, credits drawer, self claim step deducting credits (250 to 245) and persisting, CMS-1500 PDF export, India vs US code search, inline coding edit and save.

**Not browser-tested:** invoice posting on Paid, India claim PDF, read-only gear on system workflows, service-to-workflow routing, a Mantra-managed claim with the new coding card. Treat these as untested.

Typecheck is clean for all claims files. Eight pre-existing or upstream type errors remain in unrelated files (`Appointments.tsx`, `Deals.tsx`, `Settings.tsx`, `AdminFormTemplates.tsx`, `AIScribeConsole.tsx`, `NoteTemplateBuilderDrawer.tsx`).

## 6. Next: RCM.MA work

1. Read the current RCM.MA code (`C:\MantraAssist\rcm-ma`) and compare to section 4.
2. Make its pipeline use the exact stage ids above; drop Pre-auth for reimbursement claims.
3. Accept the new claim payload from MA, including `workflowId`, and keep it on every `team.sync`.
4. Test the round trip: raise a claim in MA (Mantra-managed), see it in RCM.MA, move stages there, confirm MA shows the same stage, and a Paid/closed claim posts to the invoice.
5. Do not commit or push until told.

## 7. Known leftovers and gotchas

- Demo data in localStorage from testing (extra demo claims, credits near 250, claim CLM-2026-0041 has quantity 2 on its first line). Clear localStorage for a clean demo.
- Some seed claims have a status that disagrees with their stage (for example Paid status in a Draft stage). That is seed data.
- `ClaimSubmissionModal`, `ClaimStatusModal` and `setActiveSubmissionClaim` are still present in `Claims.tsx` but no longer used by the main flow.
- tsconfig is non-strict: discriminated unions need `=== true/false` checks or casts to narrow.
- Dev-server console error `ERR_NAME_NOT_RESOLVED` is a pre-existing external resource, not ours.
- First page load shows an onboarding "Q4 HIPAA Checklist" dialog; close it before testing.
- Use a 1440x900 viewport for screenshots and reset to desktop afterwards.
- Charges: `chargeAmount` on a service line is per unit; the line total is `chargeAmount * units`.
- The ICD dropdown is narrow (pre-existing).
