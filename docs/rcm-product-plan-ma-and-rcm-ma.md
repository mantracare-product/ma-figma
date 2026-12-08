# Claims on MantraAssist: product plan for MA and RCM.MA

_Prototype for stakeholders. No backend. Written from the product side: who does what, what they see, and how work moves between two surfaces._

**Naming used here**
- **MA** = MantraAssist, the clinic's app (front desk, doctors, managers, patients).
- **RCM.MA** = a separate workspace for the claims team. They sit in it, work claims, and later plug in automations and integrations.
- **Claim case** = one insurance claim file, from "patient has insurance" to "money settled and closed". It is the single object both surfaces look at.

---

## 1. The idea in one page

**The clinic's problem:** insurance money arrives late or never. Staff don't know claims, the paperwork is scattered, nobody chases the insurer, and rejections go unnoticed.

**Our bet:**
1. MA captures everything at the source (booking, intake, scribe note, bill), so the claim file is built right the first time without extra typing.
2. A Mantra claims team works the files in RCM.MA: verify, request pre-auth, submit, chase, post settlement, appeal.
3. The clinic only does what only the clinic can do (sign a note, upload a missing report), and sees plain-language status on everything else.

**Why a manual layer first** (the founder's call, and a good one):
- We can sell and run RCM before any integration exists.
- The team doing it by hand is the "integration" for now. Every manual action they take is a button in RCM.MA that we can automate later.
- We learn which steps eat time, which payers/TPAs are painful, and what actually causes rejections, before we pay for any clearinghouse or exchange.

**The one idea to remember: "ball in whose court".** Every claim case is always waiting on exactly one party: **Clinic, Claims team, Payer/TPA, or Patient.** MA shows the clinic only what is in their court. RCM.MA shows the team what is in theirs, with timers. This is how Athelas does it (Athelas Responsibility vs Site Action Required), and it is what makes managed RCM feel calm instead of chaotic.

---

## 2. Who uses what

| Person | Where | What they care about |
|---|---|---|
| Front desk | MA | Is the patient's insurance valid? Do I need to collect anything today? |
| Doctor | MA (AI Scribe) | Sign the note, confirm codes, nothing else |
| Clinic manager / owner | MA | How much is stuck? What do you need from me? |
| Patient | MA patient portal | Pays their share like any bill. **Does not see claims** (decided) |
| **Claims executive** | RCM.MA | My queue, SLA timers, one screen per claim |
| **TPA / payer coordinator** | RCM.MA | Submitting, chasing, answering payer queries |
| **Team lead** | RCM.MA | Who is overloaded, what is breaching SLA, aging |
| **Clinic account manager** | RCM.MA | Is each clinic healthy, onboarded, and happy |

**Confirmed:** the claims team is **Mantra's own back-office serving many clinics** (a managed service). That is why RCM.MA needs a clinic switcher and clinic-level scorecards. Clinic staff never log into RCM.MA; they only see the simplified view inside MA.

---

## 3. The handoff: what flows between MA and RCM.MA

### MA → RCM.MA (a claim case is created)
**The clinic raises it, explicitly (decided).** After the visit and signed note, the clinic reviews the readiness checklist and clicks **Raise claim**. That click is the clinic's approval and creates the case in RCM.MA. The claims team never submits anything the clinic has not raised. (Eligibility and pre-auth can start earlier, at booking, as their own requests.)

| Data | Where it is captured in MA |
|---|---|
| Patient identity, contact | Client profile |
| Insurance: payer/TPA, policy number, member ID, card photo | Booking, patient portal, receptionist; Client profile > Insurance |
| Visit: date, doctor, service, place | Appointment |
| Diagnosis and procedure codes | AI Scribe suggests, doctor accepts |
| Charges / bill | Services and Invoice |
| Documents: prescription, reports, discharge summary, KYC, consent | Client documents, patient uploads |

### RCM.MA → MA (what comes back)
| Data | What it does in MA |
|---|---|
| Verification result (eligible / issue) | Chip on the appointment and client |
| Pre-auth approved / amount / number | Chip on the appointment; front desk knows cashless is OK |
| **Clinic requests** ("need discharge summary") | A task in MA for the right person, with a deadline |
| Status changes | Plain-language timeline on the claim |
| Settlement: approved, deductions, paid date | Invoice splits into insurer part and patient part |
| Patient balance | Patient portal bill; collection reminders |

### Claim readiness score
A checklist per payer type, shown in both surfaces. Example for a cashless TPA claim:
patient ID and policy ✓ · card photo ✓ · eligibility verified ✓ · pre-auth number ✓ · signed note ✓ · diagnosis and procedure codes ✓ · itemized bill ✓ · discharge summary ✗ · reports ✗ · KYC ✓ → **8 of 10, not ready**.

The clinic sees the score and the missing items. The claims team uses it as a gate. Most rejections come from here, so this one feature does the most work.

---

## 4. Lifecycle and ownership

Two vocabularies, one source of truth: the clinic sees **simple statuses**, the claims team sees **detailed stages**.

| # | Stage (RCM.MA) | What happens | Ball with | Clinic sees in MA |
|---|---|---|---|---|
| 1 | Coverage captured | Patient or front desk enters insurance | Clinic | Getting ready |
| 2 | To verify | Team checks eligibility (portal or call), logs result | Claims team | Getting ready · "Verifying" |
| 3 | Pre-auth | Team requests, tracks, logs reference and approved amount | Claims team / Payer | With insurer |
| 4 | Visit, notes, **Raise claim** | Doctor signs note, accepts codes; clinic reviews the checklist and clicks **Raise claim** | Clinic | Needs you |
| 5 | Ready check | Case now exists in RCM.MA; system scores readiness; team QA | Claims team | With claims team |
| 6 | Waiting on clinic | Missing item requested via templated ask | Clinic | **Needs you** |
| 7 | Submitted | Team submits (portal, email, courier, later API) and logs reference | Payer | With insurer |
| 8 | Payer query | Insurer asks for more; team answers or asks the clinic | Team / Clinic | With insurer or Needs you |
| 9 | Decision | Settled, part-settled, or rejected | — | Settled / Rejected |
| 10 | Payment and patient balance | Team logs settlement; MA invoice updates; patient pays rest | Claims team / Patient | Settled · Patient owes |
| 11 | Appeal (loop) | Team drafts appeal for rejections worth fighting | Claims team | With insurer |
| 12 | Closed | Fully reconciled | — | Closed |

Clinic-facing statuses (seven only): **Getting ready · Needs you · With claims team · With insurer · Settled · Rejected · Closed.**

---

## 5. MA: what changes for the clinic

Principle: **no new complexity.** Claims show up where staff already work, and the clinic only sees what needs them.

1. **Booking and intake.** When payment mode is Insurance, capture the policy and card (photo, or the patient does it in the portal; the AI receptionist can ask). The appointment gets an insurance chip: *Verifying → Verified / Issue*.
2. **Client profile.** The Insurance section exists in `rcm-3`. Add a **Claims** card: each case with its status chip and the ball.
3. **After the visit.** AI Scribe note is signed → codes suggested → doctor accepts → the appointment shows a readiness checklist and a **Raise claim** button. The clinic clicks it when happy (it warns if items are missing but does not block). The status becomes *With claims team*. If the team later needs something, the clinic gets a task.
4. **New simple Claims page** (not a worklist of everything):
   - **Needs you** tab is the default, with a count in the sidebar.
   - Other tabs: With insurer · Settled · Rejected · All.
   - Top tiles: Claimed this month · Settled · Pending · Rejected · Average days to settle.
5. **Claim detail (clinic view).** A plain-language timeline, documents, a message thread with the claims team, and patient balance. No codes, no jargon.
6. **Tasks.** Requests from the claims team arrive as normal MA tasks (existing Tasks module), assigned to the right role, with a deadline.
7. **Invoices and patient portal.** After settlement the invoice shows *insurer paid / deduction / patient owes*. The patient portal shows an ordinary bill for their share only. **No claim status, timeline or claim screens for patients** (decided).
8. **Overview.** One row: *Money waiting on insurers* and *Claims needing you*. (`rcm-3` already has a row like this.)

### Wireframe: MA Claims page (clinic view)
```
Claims                                         [Month v]  [+ New claim]
------------------------------------------------------------------------
 Claimed 4.2L    Settled 2.9L    Pending 1.1L    Rejected 0.2L   Avg 11 days
------------------------------------------------------------------------
 [Needs you (3)]  With insurer (14)  Settled (41)  Rejected (2)  All
------------------------------------------------------------------------
 Patient          Visit      Insurer        Amount   Needs from you           Due
 Ritu Sharma      4 Dec      Star Health    48,000   Discharge summary        Today
 Imran Khan       2 Dec      HDFC Ergo      12,500   Doctor sign-off          Tomorrow
 Asha Verma       1 Dec      Medi Assist    9,800    ID proof mismatch        10 Dec
------------------------------------------------------------------------
 Readiness: 8/10   [Upload discharge summary]  [Message claims team]
```

---

## 6. RCM.MA: the claims team workspace

A separate app shell (its own sidebar and header), like `/admin` is today, with a clinic filter in the header.

### Navigation
**Home** · **My queues** · **All claims** · **Clinics** · **Payers & TPAs** · **Reports** · **Automations** · **Settings**

### 6.1 Home (command center)
- **My day:** cases due today, SLA at risk, new intakes.
- **Money:** submitted · awaiting · settled · rejected, with aging buckets (0–30, 31–60, 61–90, 90+).
- **Team lead view:** workload per executive, SLA breaches, cases stuck in one stage too long.
- **Health:** first-pass acceptance rate, rejection rate, average days to settle.

### 6.2 Queues: named by the action, not the status
Each queue is a saved view with an SLA timer, bulk assign, and "group by reason" (the Athelas pattern). SLAs below are proposals.

| Queue | Action | Proposed SLA |
|---|---|---|
| New cases to check | Confirm the file arrived complete | 4 hours |
| To verify | Check eligibility and benefits | 4 hours |
| Pre-auth to request | Raise pre-auth and track it | **1 hour** for cashless (IRDAI expects an insurer decision in 1 hour, so our team has to be faster) |
| Ready to submit | QA, build the claim pack, submit | 1 day |
| Waiting on clinic | Chase the clinic | Escalate after 2 days |
| Follow-up due | Chase the insurer on their turnaround time | By payer TAT |
| Payer queries | Answer or ask the clinic | 1 day |
| Rejected / denied | Work or appeal | 2 days |
| Settlement to log | Record amounts and deductions | 1 day |
| Patient balance | Collect the patient's share | Per cadence |

### 6.3 Claim workbench (the core screen)
One screen per claim. Three panels.

```
CASE RS-1042 · Ritu Sharma · Star Health · 48,000        Ball: Claims team   SLA 2h
+---------------------+----------------------------------+----------------------+
| SUMMARY             | [Overview][Docs][Codes & bill]   | NEXT BEST ACTION     |
| Clinic: Eye Mantra  | [Payer comms][Timeline]          | Readiness 8/10       |
| Visit: 4 Dec        |                                  | Missing: discharge   |
| Doctor: Dr. Rao     | Documents                        |  summary, reports    |
| Policy: SH-88231    |  Prescription          ✓         |                      |
| Pre-auth: PA-5512   |  Itemized bill         ✓         | [Ask clinic]         |
|   approved 40,000   |  Discharge summary     ✗ missing | [Verify eligibility] |
| Readiness  ####..   |  Reports               ✗ missing | [Request pre-auth]   |
|                     |                                  | [Build claim pack]   |
| Payer playbook >    | Codes: H25.1 · 66984             | [Mark submitted]     |
| (Star Health:       | Bill: 48,000                     | [Log payer query]    |
|  portal, TAT 7d,    |                                  | [Log settlement]     |
|  needs ID + KYC)    |                                  | [Raise appeal]       |
+---------------------+----------------------------------+----------------------+
 Every button: "Do it manually" now, "Automate (coming soon)" badge later.
```

**Manual actions (each one logs who, when, and the reference number):**
- **Verify eligibility:** result (eligible / not covered / needs info), notes, proof upload.
- **Request pre-auth:** pre-filled pack, reference number, approved amount.
- **Build claim pack:** compiles the documents the payer's checklist asks for into one PDF. (US variant previews the CMS-1500.)
- **Mark submitted:** channel (portal / email / courier / API), reference number, acknowledgement upload.
- **Ask clinic:** pick a template (missing document, doctor signature, bill mismatch, KYC, clarify diagnosis for a payer query). It creates a task in MA with a deadline.
- **Log payer query:** what they asked, due date, who owns the answer.
- **Log settlement:** claimed, approved, deductions with reasons, payment date and reference.
- **Raise appeal:** reason, evidence, deadline.
- **Close:** requires reconciliation (settled amount = money received + patient balance).

### 6.4 Payers & TPAs directory (the team's playbook)
For each payer or TPA: how to submit (portal / email / courier / API / exchange), required documents checklist, usual turnaround, contacts, common rejection reasons, notes from the team. It does two jobs now (it makes the team faster, and it drives the readiness checklist) and one job later (the "Submission channel" field is where integrations plug in).

### 6.5 Clinics (accounts)
One row per clinic: onboarding steps (payers enrolled, credentialing, bank), open cases, cases needing the clinic, rejection rate, average days to settle, and health. The account manager opens a clinic to see why it is slow, and usually the answer is "this clinic takes 6 days to upload documents".

### 6.6 Reports
First-pass acceptance · rejection reasons by payer and by clinic · average days to settle · aging · money recovered · executive productivity · SLA compliance.

### 6.7 Automations (the roadmap made visible)
A page that lists every manual action, how often it was done, and how long it took, ranked as **automation opportunities**. Next to it, the integrations as cards with state ("Not connected"): eligibility API, clearinghouse (US), NHCX (India), payer-call voice AI, bank/remittance feed. For the prototype this is static, but for stakeholders it is the story of where this goes.

---

## 7. Manual to automated: the ladder per step

| Step | Day 1: manual (prototype) | Next: assisted | Later: automated |
|---|---|---|---|
| Intake check | Exec reviews the file | Auto readiness score blocks incomplete files | Auto-chase clinic |
| Eligibility | Team checks portal or calls, logs | Eligibility API for common payers | Nightly auto-check; voice AI for the rest |
| Pre-auth | Team fills portal, logs reference | System builds the pack | Submitted via API or NHCX, status tracked |
| Coding | Scribe suggests, doctor accepts, coder reviews | Rule checks on codes | Autonomous for routine cases |
| Submission | Team uploads to the payer portal | Auto-built pack, one-click send | Clearinghouse (US) or NHCX (India) |
| Follow-up | Reminder tasks by payer TAT | Status lookup | Auto status; escalate only exceptions |
| Payer queries | Team reads and answers | AI drafts the reply | Auto-answer from the file |
| Posting | Team keys in settlement | Parse remittance files | Auto-post and reconcile |
| Denials | Team triages and writes appeals | AI drafts appeals, clusters reasons | Auto-resubmit by rule |
| Patient balance | Manual reminders | Auto statements | Payment plans, self-serve pay |

Because every manual action is logged with time spent, RCM.MA tells us **which row to automate first**.

---

## 8. US and India as configuration, not two products

The lifecycle is the same. What changes per country:

| | India (clinics first) | US |
|---|---|---|
| Who pays | Insurer, TPA, or scheme | Payer |
| Flow | Cashless pre-auth + final claim, or reimbursement pack | Eligibility, claim, remittance |
| Identifiers | Policy / TPA card, ABHA, HFR | Member ID, NPI |
| Pack | Discharge summary, bills, reports | CMS-1500 |
| Money | INR, GST | USD |
| Label | "Payer / TPA" | "Payer" |

Per the earlier decision, India clinics are the first target. In the prototype, one setting on the clinic (country) switches labels, currency, checklists and the pack. Demo India as the main story and flip to a US clinic for 30 seconds to show it is global.

---

## 9. What we reuse and what is new

| Source | Reuse |
|---|---|
| `rcm-3` | Insurance section on the client, payers list, claim record, "Insurance claim" pipeline (25 stages with phases), scrubber, KPIs, remittance and A/R records, tasks as work queues, scribe → Create Claim |
| `rcm` / `rcm-2` | Denial clustering, fault attribution, "documentation locked before billable", prior-auth visit counts, deferral with reason |
| Athelas docs | Ball-in-court/responsibility, separate queues for errors / rejections / denials, group by reason, saved views, claim page with activity feed, month-end checklist |
| **New for this plan** | RCM.MA shell, the claim case handoff, readiness score, clinic requests loop into MA tasks, payer/TPA playbooks, claim-pack builder, workbench with manual actions, clinic scorecards, Automations roadmap page |

Note from the branch review: `rcm-3` has 55 files that overlap with `main`, and `rcm` / `rcm-2` can't be merged. Plan to bring `rcm-3`'s pieces onto `main` deliberately, not by merging the branch wholesale.

---

## 10. Stakeholder demo story (about 6 minutes)

1. **Booking.** A patient books with insurance. The card is captured. The chip says *Verifying*.
2. **RCM.MA.** Switch to the claims exec. The case sits in *To verify*. They log "eligible, pre-auth needed". Back in MA, the chip turns *Verified*.
3. **Visit.** Doctor signs the AI Scribe note, accepts codes. Front desk clicks **Raise claim** with readiness at 8/10. The case lands in RCM.MA.
4. **Ask clinic.** In RCM.MA the exec clicks *Ask clinic: discharge summary*. In MA a task pops up for the front desk. They upload it. The score goes to 10/10 on both sides.
5. **Submit.** The exec builds the claim pack and marks it submitted with a reference. In MA the status becomes *With insurer*.
6. **Query and settlement.** The insurer asks a question (logged), the clinic answers, then the settlement is logged with a deduction. The MA invoice splits: insurer paid, patient owes. The patient pays in the portal.
7. **Team lead.** Open Home: money recovered, days to settle, SLA, and the **Automations** page: "Submission is 38% of team time: next to automate."

The headline: *you send us visits, we get you paid, and every manual step we do today is a button we turn into automation.*

---

## 11. Prototype scope and build order

**Decided: RCM.MA is its own standalone app in a new folder (`rcm-ma/`), which the team will deploy somewhere else.** It has its own package, build and seed data, and nothing imports from the MA source.

Consequence: separate deployments are separate browser origins, so they do not share data. How the two surfaces appear connected in a demo:
- **A (build first):** each app ships seeded cases that match each other, and the demo is a scripted switch between the two apps.
- **B (small add-on):** MA's **Raise claim** opens RCM.MA through a link that carries the demo case, so the case appears live. Demo data only, no backend.
- **C (later, only if needed):** a tiny shared mock endpoint.

Each app has a **demo bar** to switch persona (MA: front desk, doctor; RCM.MA: claims exec, team lead) and reset seed data.

| Step | Build | Demo value |
|---|---|---|
| 1 | Seed data: 1 India clinic + 1 US clinic, 3 payers/TPAs, ~25 claim cases in all stages | Everything else looks real |
| 2 | **RCM.MA shell, Home and Queues** | The team's world exists |
| 3 | **Claim workbench with the manual actions** | The core of the pitch |
| 4 | MA side: insurance chip, Claims page (Needs you), claim detail, Tasks link | Clinic experience |
| 5 | The loop: Ask clinic → MA task → upload → readiness updates; settlement → invoice split | The "two surfaces, one case" moment |
| 6 | Payers & TPAs directory, Clinics page | Operations depth |
| 7 | Reports and Automations page | The future story |

Steps 2–5 are the demo. Steps 6–7 can be thinner (static) if time is short.

---

## 12. How we know it works

- **North star:** days from visit to cash; share of claims settled on first submission.
- **Clinic side:** % of claims sent within 2 days of the visit; clinic response time to requests; rejections caused by missing items (should trend to zero).
- **Team side:** cases per executive per day; SLA compliance; time spent per action (this is the automation backlog); aging over 60 days.
- **Business:** money recovered per clinic; fee earned (if percent-of-collections).

---

## 13. Questions for the founder

1. ~~**Who uses RCM.MA?**~~ **Decided: only Mantra's own team (managed service).** Clinics see the simplified statuses in MA, never the detailed stages.
2. **Fee model.** % of collections (market is 3–9%), per claim, or subscription? Shows up on the Clinics page.
3. ~~**Does the clinic approve before submission?**~~ **Decided: yes.** The clinic explicitly clicks **Raise claim** in MA; that creates the case in RCM.MA.
4. **First payers/TPAs.** Which 3–5 do we playbook first? Cashless inpatient or outpatient? Cashless pre-auth has a 1-hour clock, which means staffing the team accordingly.
5. **Who codes?** Doctor confirms scribe codes (the plan's default), or the claims team codes and the doctor only signs.
6. ~~**Do patients see claims?**~~ **Decided: no.** They only see an ordinary bill for their share.
7. ~~**Where does RCM.MA live?**~~ **Decided: a standalone app in its own folder (`rcm-ma/`), deployed elsewhere.**
