# ABDM Milestone 1: implementation

This document describes what is built for ABDM Milestone 1 and the exact user flow, step by step.
Every flow below was run in the app, with the screenshots taken from that run.

**It is a frontend prototype.** Nothing is sent to ABDM. All ABDM calls go to a mock service
(`src/lib/abdm/mockService.ts`) that keeps its data in the browser's local storage under `mantra_abdm_mock_v1`.
Never enter a real Aadhaar number, mobile number or patient.

## Scope of M1

| Capability | Where it is in the app |
| --- | --- |
| Turn ABDM on and set up facilities and counters | Settings > Integrations > Medical Compliances > ABDM |
| Create an ABHA (Aadhaar OTP) | "Add Patient" on Contacts, and the ABHA step in the patient flow |
| Verify an existing ABHA | Same entry point, and "Verify again" on the patient record |
| Show the ABHA on the patient record | ABDM / ABHA Details section on the patient record |
| Scan and Share (patient scans the counter QR) | Counter QR in Integrations, results in the Queue page |
| Review uncertain matches | Queue page, Review button |
| View-only ABHA for the patient | Patient portal, Profile |
| Audit of ABDM actions | ABDM drawer, Audit & Compliance tab |

ABHA is always optional. Every ABHA screen has a way to continue without it.

## Test data used in this run

| Input | Value |
| --- | --- |
| Organization | Demo Mantra Care (country India, locations New Delhi, Mumbai, Bengaluru) |
| OTP | `123456` is accepted. `000000` and `999999` are wrong. `888888` is an expired OTP ("OTP has expired. Please request a new OTP."). Any other six digits is accepted |
| Aadhaar for create | `111111111111` |
| Communication mobile | `9000000001` |
| ABHA address for verify | `ravi.demo@abdm` |

## 1. Set up ABDM (organization admin)

Path: **Settings > Integrations > Medical Compliances > ABDM (Ayushman Bharat Digital Mission) > View > Continue**.

1. The first drawer lists the M1 capabilities. Select **Continue** to open the setup drawer.
2. The setup drawer shows four counters: Status, India Centers, Counters, Linked ABHAs. It has two tabs, **Configuration & Centers** and **Audit & Compliance**.

   ![ABDM setup drawer before any setup](screenshots/01-integration-setup-empty.png)

3. **Applies to Contact Category** chooses which contact category gets the ABHA step. The default is Patient. For contacts in that category, the Add flow opens the ABHA popup before the form, and the record shows the ABDM / ABHA Details section.
4. **Centers & Scan and Share QRs** lists only the organization's locations that are in India (New Delhi, Mumbai, Bengaluru here). A location outside India is not listed.
5. For a location, enter:
   - **HFR Facility ID**: 12 characters starting with `IN` (used here: `IN0110000123`).
   - **Name shown to patients**: up to 15 characters, no symbols.
6. Select **Save changes**, then **Link to MantraAssist (Mock)**. The location badge changes from "Not set up" to **Linked**. Linking the first center switches ABDM on for the organization; the status changes from "Setup needed" to **Ready** and `abdm.on` is written to the audit log.
7. Under the linked location, select **Add counter**:
   - **Counter code** (for example `OPD1`) and **Desk name** (for example `Front Desk`).
   - **Queue workflows & stages**: pick a workflow, then a stage, then the **+** button. Here: Patient Encounter, stage Client Checked In.
   - Select **Add counter**.
8. The counter appears with its Scan and Share QR code and **Print** and **Download** buttons.

   ![Facility linked, counter OPD1 with its QR](screenshots/02-facility-linked-counter-qr.png)

Mumbai and Bengaluru stay "Not set up" until they are given their own HFR Facility ID and linked.

## 2. Create an ABHA while adding a patient

Path: **Contact**, choose the **Patients** category, select **Add Patient**.

1. The **Add patient** popup opens. It says "ABHA is optional. Care is never refused without it." It has the patient name field and three choices: **Create new ABHA**, **Verify existing ABHA**, **Continue without ABHA**.

   ![Add patient popup](screenshots/03-add-patient-start.png)

2. Enter the patient name (`Asha Testkumar`) and select **Create new ABHA**.
3. **Terms and Conditions**: the staff member reads the terms with the patient and ticks the agreement box, then **Next**.
4. **Patient consent**: the progress bar shows Consent, Aadhaar, OTP, Mobile, ABHA address.
   - Three declarations are ticked by default (legacy health record linking, sharing records with providers, anonymized use for public health); the Aadhaar declaration is ticked by default too.
   - "Create using a document other than Aadhaar" is a separate, unticked box.
   - Two confirmations must be ticked before **I agree** is enabled: the staff member (named from the logged-in user) and the patient (named from the name entered).
   - **Patient declines** ends the flow without creating anything.

   ![Patient consent](screenshots/04-create-consent.png)

5. **Enter Aadhaar number**: 12 digits, masked after entry. The note says it is used only for this request and is not saved. Select **Send OTP**.
6. **Enter OTP**: shows the masked Aadhaar-linked mobile, six OTP boxes, a 60 second resend countdown and "Resends used 0 of 2". Select **Verify**.

   ![OTP step](screenshots/05-create-otp.png)

   A wrong OTP shows an inline error on the same screen and the patient enters it again.

   ![Wrong OTP](screenshots/06-create-wrong-otp.png)

7. **Mobile for ABHA**: enter the communication mobile (10 digits). If it is not the Aadhaar-linked number, one more OTP is requested to verify it; that screen reads "OTP sent to the mobile number ending with ...", not "Aadhaar linked". Select **Continue**.
8. **Choose ABHA address**: three suggestions are offered (for example `asha.testkumar@abdm`), or the patient types their own. The rules shown are 8 to 18 characters ending in `@abdm`, letters and numbers, at most one dot and one underscore, not at the start or end. Select **Create ABHA address**. Each rule shows a green tick when met and a red cross when not, and the button stays disabled until the address is 8 to 18 characters and every rule is met. `already.taken@abdm` returns "ABHA address already exists." with **Use existing** and **Choose another** (which clears the field and stays on this step).

   ![ABHA address step](screenshots/07-create-address.png)

9. **ABHA created** shows the card (name, ABHA number, ABHA address, date of birth) with **Download ABHA card** and **Continue to patient form**. The card is a labelled sample image, not a real ABHA card.

   ![ABHA created](screenshots/08-create-card.png)

10. **Continue to patient form** opens the new-patient drawer with the ABHA details already in the ABDM / ABHA Details section (ABHA number, ABHA address, status Verified). The footer reads "ABHA verified · number · address". Name, gender and date of birth come from ABHA and are locked.

    ![Patient form prefilled from ABHA](screenshots/09-patient-form-prefilled.png)

11. Select **Save Patient**. A "Client created successfully" message appears and the patient gets an id (here `CL-101`). The consent and the ABHA creation are written to the audit log.

## 3. Verify an existing ABHA

Path: **Add Patient > Verify existing ABHA**.

1. **How would the patient like to verify?** Four methods: **ABHA number**, **ABHA address**, **Mobile number**, **Aadhaar number**. The progress bar is Method, Details, OTP, Confirm. **Aadhaar number** first shows **Patient consent** (patient and staff tick one box each, then **Agree and continue**); the consent is recorded before any Aadhaar OTP is requested.

   ![Verify method](screenshots/11-verify-method.png)

2. For **ABHA address**: type the address and select **Search**. Only the OTP methods that ABDM returns for that address are shown: "OTP to Aadhaar linked mobile" and "OTP to ABHA linked mobile". Choose one and select **Send OTP**.
3. Enter the OTP and select **Verify**.
4. **ABHA verified** ("Check that this is the person at the desk") shows the photo (or a placeholder box when ABDM returns none), name, ABHA number, ABHA address, date of birth, gender, masked mobile and, when returned, address, district, state and pin code, with **Download ABHA card** and **Use these details**.

   ![ABHA verified](screenshots/12-verify-confirm.png)

5. **Use these details** carries the details into the patient form, the same as in step 10 of section 2. Address, District, State and Pin code appear as editable fields in the ABDM / ABHA details section; edits are saved. Name, gender, date of birth and age stay locked.
6. **Is this an existing patient?** Before a new record is created, the popup searches existing patients without an ABHA by mobile, name, and gender with age. If it finds any, it lists them with the reasons ("Same mobile", "Same name", "Same gender", "Same age"). Staff choose **Attach ABHA to this record** (the ABHA is linked to that record only) or **None of these: new patient**. A record whose gender or date of birth differs shows a red message and cannot be chosen. Nothing is merged automatically.
7. When a record's mobile differs from the ABHA mobile, **Update the ABHA profile mobile?** asks Yes or No. For an ABHA verified by number or Aadhaar, **Yes** links the ABHA, sends an OTP to the new mobile and updates it. For an ABHA verified by address, **Yes** shows **Verify by ABHA number to update mobile**: the popup moves to the ABHA number step (number filled in), then continues as above. The question is not shown when linking is blocked.

For the **Mobile number** method the result can list more than one ABHA profile; the staff member picks one before the OTP. The ABHA number is masked (`XX-XXXX-XXXX-0001`) and no profile is selected until staff pick one; **Send OTP** stays disabled until then. When the OTP goes to the ABHA-linked mobile the OTP screen says "OTP sent to the ABHA linked mobile number ending with ...".

The popup is the same size (560 by 680 pixels) on every step.

## 4. ABHA on the patient record

Path: **Contact > open the patient > Overview**.

- The **ABDM / ABHA DETAILS** section also holds the editable Address, District, State and Pin code fields. It shows ABHA number, ABHA address, ABHA status (Verified), ABHA verified at (the date, also before saving) and ABHA card ("ABHA card available").
- The footer shows the masked ABHA number and address, with **Verify again** and **Update mobile**.
- **Verify again** (and **Verify ABHA** on a record with no ABHA) opens the same popup as above, for this patient. After the profile is verified, **Link ABHA to this patient** links it. If the gender or date of birth in the ABHA profile differs from the record, a red message says "This ABHA cannot be linked to this patient." and the button stays disabled.
- **Update mobile** asks for the new mobile, sends an OTP (resend after 60 seconds, two resends) and confirms. It works only for an ABHA linked by ABHA number or Aadhaar; for one linked by ABHA address it says "The ABHA mobile can be updated only after verification by ABHA number." (Staff can avoid this by choosing Yes at the mobile question while verifying; see section 3.)
- Name, gender, date of birth and age that came from ABHA are shown and locked on the form and the saved record. Locked fields cannot be focused or typed into, by mouse or keyboard.
- Every consent is tied to the patient once the record is saved (or to the existing patient when the ABHA is already registered).

![Patient record with ABHA](screenshots/10-patient-record-abha.png)

## 5. Scan and Share

Scan and Share starts when the patient scans the counter QR (section 1, step 8) in their ABHA app and shares their details. In this prototype that step is replaced by a simulator, because there is no ABDM connection.

**Where staff see it:** the **Queue** page, at `/queue`. It lists today's tokens for a chosen **Location** and **Counter** with the columns Token, Counter, Name, ABHA address, Match, Status, Action. Rows have **Call** and **Done**. The page only opens when ABDM is on; otherwise it redirects away.

**The simulator:** on the Queue page (development builds only) the **Simulate** button opens "Simulate a scan" for the first counter, with nine cases. Running a case works the result out in memory with the same matching code the real share handler will use, from the sample data listed on screen. It saves nothing: no patient, link, token, visit or audit entry.

| Case | Result |
| --- | --- |
| 1. New patient | No match: a patient record is created, a visit (encounter) is opened, a token is issued, and the patient is placed in the counter's workflow stage |
| 2. Returning patient (certain) | Reuses the existing patient |
| 3. Unsure match | A token is issued marked for review; no visit or stage is assigned yet |
| 4. New ABHA address | Reuses the patient and updates their ABHA address |
| 5. Same QR again while waiting | No duplicate token |
| 6. Another counter | New token at that counter |
| 7. Another day, earlier visit | New visit |
| 8. Patient does not agree | No records created |
| 9. Sharing fails or times out | Error, no records created, no personal data in the message |

**Case 1 end to end:**

![Scan and Share, new patient](screenshots/13-scan-share-new-patient.png)

The panel shows what the patient's phone does, what ABDM sends, what reception sees, and the resulting state: patient record `CL-201` shown as created, token #1 waiting as "New patient" ("valid for 60 minutes"), a visit, and the workflow stage Client Checked In. These are shown only; nothing is saved.

**Resolving an uncertain match (case 3):** the simulator only previews this. A real token needing review comes from a mock scan call for a person whose name, mobile and gender match an unlinked record. In the screenshot below the record `CL-150` (Ravi Sharma, +91 9811223344) exists without ABHA and the scan arrives for the same person.

1. The token appears with Match "Check: 1 possible" and a **Review** button.
2. **Review** opens "Token 1: is this the same person?" with two columns: **From ABHA** and **In our record**, each with name, gender, date of birth and mobile.
3. **Same person** links the token to the existing record (the row then reads "Existing CL-150"). **New patient** creates a new record instead. The visit and workflow stage are assigned at this point.

![Review a possible match](screenshots/14-queue-review-match.png)

Matching rules (from `src/lib/abdm/shareProcessor.ts`): a patient is matched with certainty only through an existing ABHA link whose name, gender and date of birth agree. A match on name or mobile alone, or on several records, is "unsure". A mobile number alone never merges records.

## 6. Patient portal

Path: **/patient/profile** (signed in as the patient).

The Personal Details tab has an **ABHA (view only)** card: masked number, address, verified date, **View card**, and the line "To correct these details, ask the clinic." The patient cannot edit it.

![Portal ABHA view](screenshots/15-portal-abha-view.png)

## 7. Audit

Path: ABDM drawer, **Audit & Compliance** tab.

The tab states that consent version 1.4 is recorded before every Aadhaar OTP enrolment request, and that Aadhaar numbers and OTPs are never stored in storage or audit logs. The table lists each event with actor, contact, timestamp and result. In this run it recorded: `abdm.on`, `abha.consent` (one per consent), `abha.link.aadhaar_enrolment`, and `abha.link.scan` (one per Scan and Share link).

![Audit log](screenshots/16-audit-log.png)

## Error states

The ABDM error kinds the code handles (`src/lib/abdm/types.ts`) are: invalid input, wrong OTP, resend limit reached, ABDM unavailable, no mobile linked to Aadhaar, no ABHA for the mobile, ABHA address taken, ABHA already linked to another patient record, and ABDM not enabled. Each shows a message with a request id inside the popup. Only wrong OTP was captured above.

## Where the code is

| Area | Files |
| --- | --- |
| Mock service, types, share matching | `src/lib/abdm/` (`mockService.ts`, `types.ts`, `shareProcessor.ts`) |
| Create and verify popup | `src/app/components/abdm/AbhaModal.tsx`, `src/app/components/abdm/modal/` |
| Patient record section | `src/app/components/abdm/AbhaSection.tsx` |
| Setup drawer | `src/app/pages/settings/integrations/components/AbdmConfigDrawer.tsx` |
| Queue page | `src/app/pages/AbdmQueue.tsx` |
| Simulator | `src/app/components/abdm/ScanSimulator.tsx` |
| Portal card | `src/app/components/abdm/PortalAbhaSection.tsx` |

## Known issues found while testing

1. **No sidebar link to Queue.** The page works at `/queue` but is not in the sidebar.
2. **The simulator is development-only and no longer creates tokens.** Tokens come only from the mock scan call. A token is valid for 60 minutes and then shows Expired in the queue. To see that in the prototype, set `mantra_abdm_clock_offset_min` to `61` in local storage.
3. **ABDM visibility.** ABDM screens, fields and the Queue page appear only for an India organisation that has switched ABDM on. The integrations list shows the ABDM card only to India organisations (a US organisation does not see it).

## Reset

Delete `mantra_abdm_mock_v1` from the browser's local storage. Patients created by the mock stay in the patient list.
