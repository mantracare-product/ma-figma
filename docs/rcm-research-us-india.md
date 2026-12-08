# RCM for MantraAssist: research and recommendation for the US and India

_Researched 2026-12-07. Sources:_
- _web research, with each claim checked by three independent votes_
- _Athelas's own product docs, saved on the `rcm` branch_
- _a review of the `rcm`, `rcm-2` and `rcm-3` branches_

_Most vendor performance numbers are the vendors' own claims._

---

## 1. Recommendation in brief

1. **One canonical claim model, with country adapters on top.** Model claims on the shape of FHIR R4: `Coverage`, `ChargeItem`, `Claim` (`use` = preauthorization | claim), `ClaimResponse`, plus a payment or remittance record. Put each country's transport behind a `ClaimsGateway` interface:
   - **US:** Stedi, a clearinghouse API. We send JSON and Stedi produces the X12 files (837P/I, 270/271, 277CA, 276/277, 835).
   - **India:** NHCX, which already speaks FHIR R4, so the adapter mostly has to meet its profiles and transport rules.
   - **Both countries:** a "manual / document pack" adapter for flows no exchange covers (India reimbursement claims, paper claims, TPA portals).
2. **Run the revenue cycle ourselves through a clearinghouse.** The alternative is a full RCM partner such as Candid, which would own the back office. Being an RCM means we own scrubbing, denials and posting, and the clearinghouse is only the pipe. This choice is hard to reverse.
3. **Use the pipeline engine we already have.** `rcm-3` already has a 25-stage "Insurance claim" pipeline, rule sets and a scrubber. Two things are missing:
   - stages that advance on events coming back from the gateway (callbacks)
   - country packs that replace the US-only assumptions
4. **India is a different product shape from the US.** About 80% of Indian claims are inpatient, cashless, and go through TPAs. Only about 2% of outpatient spending is insured.
   - For clinics, India RCM mostly means patient billing and collections, plus helping patients file reimbursement claims.
   - NHCX and PM-JAY matter when we serve hospitals, nursing homes and day-care centres.
5. **Prerequisite: a real backend.** Today everything lives in browser `localStorage`. Real claims need:
   - a server to store protected health information (PHI), with encryption, audit logs and a BAA in the US
   - webhook and callback receivers
   - scheduled jobs
   - secret handling for clearinghouse keys

   This is step 0. Nothing in the integration work can ship without it.

---

## 2. How others do it

### Athelas (Commure), from their documentation, mid-2026
- **Claim lifecycle:**
  1. The provider signs the note in the EHR.
  2. The encounter becomes a claim.
  3. A billing-rules preview runs: a dry run that reports how many rules were applied.
  4. The claim is submitted through a clearinghouse (Waystar, Change Healthcare, Availity).
  5. Errors, rejections, denials and remittances are attached back onto the claim.
- **Four separate work queues:**
  - **Import Errors:** EHR to RCM sync problems.
  - **Submission Errors:** our own rules blocked the claim.
  - **Rejections:** the clearinghouse or payer refused it before review.
  - **Denials:** the payer reviewed and refused it.
- **Responsibility on every claim:** each claim is either *Athelas Responsibility* or *Site Action Required*, and moving it between the two needs a note.
  - Site sub-statuses are Not Started, Updated in EHR and Blocked.
  - Denials that can't be worked are split into Unavoidable and Regrettable.
- **Automated:**
  - nightly eligibility checks about 7 days before each visit
  - a rules engine with ID prefixes CLM-, PCL- and ADJ-
  - AI-suggested field changes marked ✨, which the biller accepts or rejects ("good billers reject 5–10%")
  - automatic remittance posting within 6 hours
  - bank deposit matching through Plaid and Stripe, about 98% matched
  - an assistant that never takes a financial action without explicit approval
- **Done by people:** Athelas staff work the queues by default. The practice fixes data in its EHR, after which Athelas resubmits within about 24 hours.
- **What the practice must set up:**
  - a charge master (fee schedule) uploaded as CSV, with codes, payers, modifiers, prices and effective dates
  - a credentialing matrix of provider × payer × facility, which blocks scheduling when a provider isn't credentialed
  - provider NPI, Tax ID and PTAN
  - a bank connection
- **Patient statements:** sent only after the payer's remittance balances the claim. Delivered by text, email or paper on a reminder cadence.
- **UX worth copying:**
  - a "Group by Reason" worklist across errors, rejections and denials
  - one scrolling claim page with status reason, submission history (including the CMS-1500 PDF), remittances and an activity feed with @mentions
  - claim deferral with a reason
  - dashboards: first-pass rate, denial rate, dollars recovered, A/R aging buckets
  - a month-end close checklist
- **Public claims:** "90% of claims need zero human touch." Commure claims "85% autonomous." Pricing is not published.

### Others (US)
| Vendor | What the AI does | What people do | Pricing |
|---|---|---|---|
| Candid Health | API-first rules engine plus AI agents; claims 98% touchless | exceptions | about 3% of collections (unverified) |
| Waystar | AI-drafted appeals (claims 70% time saved, +40% overturn rate); 2026 agents that read payer responses and resubmit | exceptions | enterprise |
| AKASA | autonomous inpatient coding (Oct 2026), prior auth, claim status | expert reviews exceptions | enterprise |
| Infinitus | voice AI that phones payers: benefits checks, prior auth, claim status | — | n/a |
| Tebra | practice-management software with partner billing | billers | SaaS per provider; billing services 3–9% of collections |

**Pattern:** AI handles eligibility, scrubbing, status checks and drafting appeals or denial fixes. People handle exceptions and complex appeals. Coding is AI-suggested and human-confirmed for outpatient work. Full coding autonomy also carries regulatory risk from payers pushing back on upcoding.

**Candid's encounter API is a good reference for our schema and statuses.** Its claim statuses are: `biller_received, coded, submitted_to_payer, missing_information, not_billable, waiting_for_provider, era_received, rejected, denied, paid, paid_incorrectly, finalized_paid, finalized_denied, held_by_customer, era_requires_review`. Its fields are documented against the 837 loops.

### India
- **Care.fi (RevNow):** hospital RCM from pre-auth to settlement. Claims ₹600 crore or more processed across 300 hospitals.
- **ClaimBook, HEMS (Medworld):** software for hospital insurance desks.
- **Medi Assist:** a TPA, so payer-side. About 85% of the claims hospitals send it arrive electronically.
- **Swasth:** built the open-source HCX reference switch and SDKs.
- **Nirmitee:** an NHCX integrator.

Everyone here targets hospitals, not clinics.

---

## 3. US technical path

- **Clearinghouse:** Stedi has a JSON API covering:
  - 270/271 eligibility, real-time and batch, plus coordination-of-benefits checks
  - 837P/I/D claims (use "Create Professional Claim JSON"; the older endpoint is legacy)
  - free 277CA acknowledgments
  - real-time 276/277 claim status
  - 835 remittance reports and PDFs
  - CMS-1500 PDFs and claim attachments

  Test keys return mock eligibility responses.
- **Cost:**

  | Item | Price |
  |---|---|
  | Monthly minimum | none |
  | Per-provider fees | none |
  | BAA | signed |
  | Claims | $0.30 down to $0.10 each (graduated tiers) |
  | Remittances | $0.20 down to $0.08 each |
  | Eligibility and claim status | $0.30 down to $0.08 each |
  | 277CA | free |
  | Some payers | charge their own fees on top |
- **Enrollment:** this has to be a step in our practice onboarding.
  - Remittances (835) always need enrollment.
  - Claims and eligibility need it for some payers.
  - Most enrollments take 24–48 hours; some take up to 30 days.
  - A payer sends remittances to only one clearinghouse at a time, so switching clearinghouses cuts them off.
- **Master data:**
  - NPI (type 1 for individuals, type 2 for organisations), taxonomy, EIN, place-of-service codes
  - payer IDs
  - fee schedule
  - ICD-10-CM
  - CPT/HCPCS; CPT needs an AMA licence, which is still open (see §8)
  - payer-specific edit rules (CMS's NCCI and MUE checks)
- **Compliance:** HIPAA. That means a BAA with every vendor that touches PHI, encryption, audit logging, and access control. Our auth is fake today, so this is real work.

## 4. India technical path

- **What NHCX is:** a FHIR R4 exchange using the NRCeS profiles (ABDM implementation guide v6.5.0).
  - `CoverageEligibilityRequest/Response`.
  - One `ClaimBundle` for pre-auth, enhancement and the final claim, told apart by `Claim.use`.
  - `ClaimResponse`.
  - `Communication`, used when the payer asks for more documents.
  - `PaymentNotice` / `PaymentReconciliation`.
  - `Task`, used for reprocessing.
- **Every call is asynchronous.** Each request has a callback pair: `/coverageeligibility/check` + `on_check`, `/preauth/submit` + `on_submit`, `/claim/submit` + `on_submit`, `/communication/request` + `on_request`, and so on.

  So pipeline stages must advance when a callback arrives, not on a direct reply.
- **Scope:**
  - Live today: cashless claims.
  - Could not confirm in production: OPD or reimbursement claims.
- **Becoming a participant** (as a "provider" integrator, on behalf of a facility):
  - The facility needs an HFR ID.
  - Our software must be live on ABDM M1, and in practice M1 and M2 to leave the sandbox.
  - NHCX roles are attached to an existing ABDM client ID.
  - Steps:
    1. Register in the sandbox.
    2. Build the 13 provider use cases as encrypted FHIR bundles.
    3. Pass NRCeS validation.
    4. Demo to NHA.
    5. Pass the Health Tech Committee review.
    6. NHA assigns the production role.
  - Estimated time: about 8–12 weeks to build plus 4–8 weeks for NHA's gates.
  - These steps come from an integrator's blog, so confidence is low.
- **Adoption:**
  - Dec 2025: all insurers said to be on NHCX, about 1,000 hospitals onboard, more than 6,000 registered.
  - May 2026: volume still described as a "trickle."
  - NHCX is **not mandatory**. IRDAI only "advised" insurers to adopt it.
- **IRDAI cashless rules (Master Circular, May 2024):** pre-authorisation decided within 1 hour, final discharge approval within 3 hours. That makes the speed of our pre-auth and discharge stages something customers will notice.
- **PM-JAY (Ayushman Bharat):**
  - Today hospitals type cases into the TMS 2.0 portal.
  - The new route is hospital software → NHCX → TMS. It is still a pilot, with the first "early integrators" recognised in March 2026.
  - Procedures use HBP package codes, for example BM001.
  - The beneficiary must be authenticated biometrically.
  - The government incentive (Apr–Sep 2026) paid ₹10 per claim to the software vendor and ₹200 per claim to the facility, for PM-JAY claims sent via NHCX.
- **Market shape:**
  - About 80% of claims are inpatient.
  - About 2% of outpatient spending is insured.
  - OPD add-on cover is growing (mid-teens % of retail plans in 2025) and is mostly cashless through insurer apps and networks.

## 5. What we already have (branch review)

| Branch | State | Verdict |
|---|---|---|
| `rcm`, `rcm-2` (Sep) | a separate RCM store in sessionStorage with 17 pages; encounter → claim → remittance → patient balance; denial clustering; fault attribution; documentation lock before billing; EDI enrollment tracked apart from credentialing; prior-auth visit counts; workers' comp | **Can't be merged.** `main` is about 417 commits ahead. Port the ideas, not the code. |
| `rcm-3` (Nov 16–20) | built on our process engine:<br>• one 25-stage "Insurance claim" pipeline in phases: eligibility, prior auth, charge capture, claim, lost<br>• payers, coverage, billing entity and claim defaults<br>• a condition-block scrubber with NPI check digit, duplicate and filing-deadline rules<br>• remittance and A/R records<br>• credentialing<br>• rule sets that create claims on `appointment.booked` when payment mode is insurance<br>• Create Claim from AI Scribe codes<br>• KPIs, report sources, task-based work queues<br>• about 50 vitest files | **Use as the base.** Gaps:<br>• no gateway or adapter interface (the mocks are imported directly)<br>• US-only: NPI, X12, CPT, USD<br>• 55 files overlap with `main` (`Overview.tsx`, `Sidebar.tsx`, `ClientProfile.tsx`, Tasks); normalising CRLF line endings first shrinks the real conflicts<br>• R6 isn't in the page-mapping doc |

## 6. Target architecture for MantraAssist

### 6.1 Canonical entities (shared by every country)
- `Organization`, with country-specific identifiers:
  - US: NPI-2, EIN, taxonomy
  - India: HFR ID, GSTIN, ROHINI ID
- `Practitioner` credentials:
  - US: NPI-1, licence, PTAN
  - India: HPR ID, registration number
- `Payer`:
  - type: commercial, government, TPA, scheme
  - exchange ID: Stedi payer ID or NHCX participant code
  - timely-filing limit
  - enrollment status per transaction type
- `Coverage`: patient, payer, member/policy ID, subscriber, priority, dates, card images, and the patient's ABHA where present.
- `Encounter`: built from the appointment, holding the signed note and a documentation lock.
- `ChargeItem`: one per billable line. Each carries a coded procedure from the country's code system:
  - US: CPT/HCPCS
  - India: HBP package or insurer tariff code
- `Diagnosis`:
  - US: ICD-10-CM
  - India: WHO ICD-10, and ICD-11 later
- `Claim`:
  - `use`: preauth | claim | enhancement
  - links to other claims through `related` / `preAuthRef`
  - lines, totals, currency
  - pipeline: `processId` / `stageId`
  - `responsibility`: site | billing team
- `ClaimEvent`: an append-only history (submitted, acknowledged, rejected, adjudicated, communication requested, voided).
- `ClaimResponse` / `Remittance`: per-line adjustments.
  - US: CARC/RARC codes and group codes
  - India: approved, deducted and disallowed amounts with reasons
- `Denial` / `Appeal`.
- `PatientBalance`: rolls into the existing Invoice.

### 6.2 Country packs (configuration, not forks)
A country pack carries:
- identifier types and validators (NPI check digit; HFR and HPR formats)
- code systems
- currency and tax (USD; INR plus GST)
- printed forms (CMS-1500 / UB-04; India pre-auth form, discharge summary pack)
- default scrub rules
- default pipeline templates
- which gateway adapters are available

The org's country picks its pack. The existing `scopingRules` and industry scoping are the natural hook for this.

### 6.3 `ClaimsGateway` interface
```ts
interface ClaimsGateway {
  checkEligibility(coverage, encounter): Promise<Submitted | EligibilityResult>;
  submitPreauth(claim): Promise<Submitted>;
  submitClaim(claim): Promise<Submitted>;
  getStatus(claim): Promise<Submitted | StatusResult>;
  respondToCommunication(claim, docs): Promise<Submitted>;
  // inbound: webhooks/callbacks/polling normalise into ClaimEvents
}
```
Implementations:
- `MockGateway`: today's rcm-3 mocks, moved behind the interface.
- `StediGateway` (US).
- `NhcxGateway` (India).
- `ManualGateway`: produces a PDF or document pack, and a person records the outcome (India reimbursement, TPA portals, paper claims).

Every inbound response becomes a `ClaimEvent` and is emitted on `eventBus` (`claim.acknowledged`, `claim.rejected`, `claim.adjudicated`, `remit.received`, `claim.info_requested`). The existing `ruleEngine` then moves stages, creates tasks and updates invoices. The engine doesn't need to know the US and India are different.

### 6.4 Pipeline mapping (extends rcm-3's phases)
| Phase | Stages | Advanced by |
|---|---|---|
| Intake | Coverage captured → Eligibility running → Eligible / Needs fix / Inactive / Self-pay | booking or receptionist; eligibility response |
| Pre-auth | Auth required → Submitted → Approved / Queried / Denied → Enhancement (India inpatient) | payer rules; pre-auth callback |
| Charge capture | Awaiting note → Coding → Ready to bill (needs a documentation lock) | note signed; codes accepted |
| Claim | Draft → Scrub failed / Ready → Submitted → Acknowledged / Rejected | scrubber; 277CA or `on_submit` |
| Adjudication | In review → Info requested → Paid / Partially paid / Denied | 277 status; `Communication`; 835 or `ClaimResponse` |
| Post | Remit posted → Patient balance → Closed | auto-posting rules |
| Exceptions (side lanes) | Import error, Submission error, Rejection, Denial → Appeal, each with a responsibility bucket and a reason | any of the above |

### 6.5 Where each piece of data comes from
| Data | Source in MantraAssist |
|---|---|
| Coverage and card | AI receptionist or booking flow, patient portal intake form, card photo read by OCR, kiosk |
| Eligibility and benefits | gateway; Infinitus-style voice-AI fallback later |
| Diagnoses and procedures | AI Scribe suggests codes; the provider accepts or edits them; this sets the documentation lock |
| Prices | Services catalogue now; a proper per-payer fee schedule or tariff later |
| Provider and org IDs | Team member credentials; org billing profile |
| Outcomes | gateway events → `ClaimEvent` → rule engine |

## 7. Phased plan

| Phase | Scope | Exit criteria |
|---|---|---|
| **0. Foundations** | Backend (API, database, auth, audit, encryption), PHI moved off `localStorage`, job runner, webhook receiver, BAA-ready vendors | Real login and tenant isolation; claims stored on the server |
| **1. Rebase rcm-3 and add the interface** | Normalise line endings, merge `main` into rcm-3, extract `ClaimsGateway` with `MockGateway`, add the `ClaimEvent` log and gateway events on the bus | Every existing rcm-3 test passes through the interface |
| **2. US live** | `StediGateway`: eligibility, 837P, 277CA, 276/277, 835; enrollment step in onboarding; one pilot practice | First real claim paid and remittance auto-posted |
| **3. Work queues and AI** | Athelas-style queues with responsibility, Group by Reason, AI-suggested fixes (accept or reject), AI-drafted appeals, denial clustering (ported from rcm-2) | First-pass rate and denial dashboards live |
| **4. India pack** | INR and GST, HFR and HPR IDs, ICD-10 (WHO), HBP and tariff codes, India pre-auth and claim pipeline templates, `ManualGateway` document packs for reimbursement | An Indian clinic can bill and produce a reimbursement pack |
| **5. NHCX** (only if we target hospitals or nursing homes) | ABDM M1/M2 compliance, NHCX sandbox, `NhcxGateway` with the callback pairs, then PM-JAY via NHCX | NHA production role granted |

## 8. Decisions needed
1. **US go-to-market:** run the cycle ourselves through a clearinghouse (recommended), or start with a partner like Candid for the first customers?
2. **India target segment: decided, clinics first** (billing and reimbursement packs only). Phase 5 (NHCX, cashless, PM-JAY) is deferred until we choose to serve hospitals or nursing homes.
3. **Who codes:** the provider through scribe suggestions, our billing team, or the customer's biller? This decides the responsibility model and staffing.
4. **Backend stack and hosting**, including US and India data residency.
5. **CPT licensing** (AMA) and the source for code-set updates.

## 9. Gaps in this research
- **NHCX:** no official 2026 claim volumes; OPD and reimbursement support unconfirmed; no public TMS 2.0 API found; the current HBP version in TMS unconfirmed.
- **Vendors:** no published pricing for Athelas, Commure, AKASA or Infinitus. Nothing found on Vitraya, Remedinova or Kenpath.

## Sources (selected)
- **Clearinghouse and RCM vendors:**
  - Stedi API: https://stedi.com/docs/api-reference
  - Stedi pricing: https://www.stedi.com/pricing
  - Stedi enrollment: https://www.stedi.com/docs/healthcare/transaction-enrollment
  - Candid v4 Encounter: https://docs.joincandidhealth.com/api-reference/encounters/v-4/get
  - Medplum RCM decision guide: https://www.medplum.com/docs/decision-guides/rcm-billing
- **Standards:**
  - HL7 FHIR R4 EOB: https://hl7.org/fhir/R4/explanationofbenefit.html
  - Da Vinci PAS: https://hl7.org/fhir/us/davinci-pas/specification.html
  - NRCeS HCX profiles: https://www.nrces.in/ndhm/fhir/r4/hcx-profile.html
  - NRCeS ClaimBundle: https://nrces.in/ndhm/fhir/r4/StructureDefinition-ClaimBundle.html
  - ABDM/NHCX FHIR guide: https://www.nrces.in/download/files/pdf/Implementation_Guide_for_Adoption_of_FHIR_in_ABDM_and_NHCX.pdf
- **NHCX and PM-JAY:**
  - NHCX onboarding checklist (integrator blog): https://nirmitee.io/blog/nhcx-onboarding-checklist-sandbox-to-production-hims/
  - PM-JAY on NHCX (integrator blog): https://nirmitee.io/blog/pmjay-on-nhcx-hmis-claims-guide/
  - PIB, NHCX status, July 2024: https://abdm.gov.in:8081/uploads/PIB_1976957_1da84d2ad8.pdf
  - IRDAI cashless timelines: https://www.businesstoday.in/personal-finance/insurance/story/health-insurance-irdai-sets-3-hour-time-limit-for-insurers-to-clear-cashless-claims-details-here-431354-2024-05-29
  - HBP 2.2 manual: https://nha.gov.in/img/resources/HBP-2.2-manual.pdf
- **Indian market:**
  - OPD insurance share: https://www.businesstoday.in/industry/pharma/story/just-2-of-everyday-healthcare-is-insured-in-india-heres-why-528300-2026-04-30
  - Care.fi RevNow: https://www.digitalhealthnews.com/care-fi-launches-revnow-to-transform-hospital-revenue-management-in-india
- **US competitors:**
  - Commure funding: https://www.commure.com/press-releases/commure-raises-70m-at-7b-valuation-to-transform-healthcare-operations-using-ai
  - Athelas Practice Manager: https://www.globenewswire.com/news-release/2026/08/05/3339372/0/en/Athelas-Launches-Practice-Manager-the-World-s-First-Agentic-Practice-Management-Suite.html
  - Candid Series D: https://hitconsultant.net/2026/07/23/candid-health-raises-120m-series-d-sixth-street-growth-autonomous-rcm/
  - Waystar agentic AI: https://www.barchart.com/story/news/36994358/waystar-introduces-agentic-ai-to-advance-toward-the-autonomous-revenue-cycle
  - AKASA inpatient coding: https://hitconsultant.net/2026/10/02/akasa-launches-autonomous-ai-mid-cycle-platform-inpatient-coding-cdi/
  - Infinitus benefit verification: https://infinitus.ai/solutions/benefit-verification
  - Tebra billing rates: https://www.tebra.com/blog/how-much-should-i-charge-for-medical-billing-services/
- **Internal:**
  - Athelas docs: `git show rcm:docs/ATHELAS_FULL_DOCS.md`
  - RCM progress log on rcm-3: `git show rcm-3:docs/rcm-progress.md`
