# ABDM Milestone 1 prototype

Frontend only. Nothing is sent to ABDM. Never enter a real Aadhaar number, mobile or patient.
The plan is in `M1-plan.md`. The design files were not in the repository, so screens follow section 4.2 of the plan.

## Switch it on

1. Open `/admin/organizations`, open an Indian organization (for example Zenith Wellness & Yoga), and turn on **Allow ABDM**.
2. In the app, switch to that organization and open **Settings > ABDM** (System Admin). Turn the switch on.
3. Optional: save an HFR facility ID and add a counter such as `OPD1`.

"Demo Mantra Care" is set to United States in the app, so it cannot use ABDM.

## Where it appears

- Add patient: the **Add Lead / Add Contact** button on `/clients`.
- Patient record: the **ABHA** card on the Overview tab.
- **Queue** in the sidebar (`/queue`). The scan simulator shows only in `npm run dev`.
- Patient portal: `/patient/profile`.

## Test inputs

The OTP is always `123456`. Any other six digits is a wrong OTP.

| Case | How to reproduce |
| --- | --- |
| Create: success | Aadhaar `111111111111` |
| Create: ABHA already exists | Aadhaar `111111111112` |
| No mobile linked to Aadhaar | Aadhaar `111111111113` |
| ABDM unavailable | Aadhaar `111111111114`, number `91-0000-0000-0009`, address `unavailable@abdm`, or mobile `9000000098` |
| Wrong OTP | Any OTP except `123456` |
| Resend limit | Resend twice (60 seconds apart), then wait 60 seconds more |
| Different mobile (second OTP) | On the Mobile step, enter any number except `9000000001` |
| ABHA address taken | Choose your own address `taken@abdm` |
| Verify: success | Number `91-0000-0000-0001` or address `asha.test@abdm` (Asha Testkumar), `ravi.demo@abdm` (Ravi Demosingh) |
| Mobile search, two profiles | Mobile `9000000001` |
| No ABHA for this mobile | Mobile `9000000099` |
| Details differ | Open a patient record with another name, Verify ABHA with `91-0000-0000-0001` |
| Linked to another record | Link `91-0000-0000-0001` to one patient, then verify it again from Add patient or another record |
| Same patient scans twice | On `/queue`, simulate the same person twice at the same counter |
| Uncertain match | On `/queue`, choose "Looks like ... (our record)" and simulate |
| Patient declines | On the consent step, choose **Patient declines** |
| Cancel after creation | Close the Create drawer after the OTP step |

Other test Aadhaar numbers must be 12 digits starting with `1`; they create a generated test person.

## Reset

Delete `mantra_abdm_mock_v1` from the browser's local storage. Patients created by the mock stay in the patient list.

## Replacing the mock

Screens use only `AbdmService` (`src/lib/abdm/service.ts`). Point `abdm` in `src/lib/abdm/index.ts` at a
backend client. The card, the QR images and the patient matching are mock behaviour and move to the backend.
