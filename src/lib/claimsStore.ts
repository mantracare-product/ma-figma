import { isDemoMantraActive, isFreshWorkspace } from "./onboardingWorkspace";
import { statusForStage } from "./claimStatus";
import { regionOf } from "./regionMoney";
import { NAVODYA_CLAIMS } from "./navodyaData";

export type ClaimStatus =
  | "Draft"
  | "Ready to Submit"
  | "Submitted"
  | "Accepted"
  | "Under Review"
  | "Paid"
  | "Denied"
  | "Rejected"
  | "Cancelled";


export interface ClaimPayer {
  id: string;
  name: string;
  payerId: string; // EDI Payer ID (5-digit or alphanumeric)
  type: "Commercial" | "Medicare" | "Medicaid" | "Private";
  address?: string;
  contactPhone?: string;
  contactEmail?: string;
  /** Where preauth requests go. */
  preauthEmail?: string;
  hardCopyRequired?: boolean;
}

export interface ClaimServiceLine {
  id: string;
  serviceDate: string;
  cptCode: string;
  description: string;
  modifier?: string;
  diagnosisPointer: string; // e.g. "A" or "A, B"
  units: number;
  chargeAmount: number; // rate per unit * units
  /** Set on claims built from encounters. Old lines have none of these. */
  encounterId?: string;
  encounterLineId?: string;
  /** Up to 4. `modifier` (comma string) is filled too so old readers and the CMS-1500 keep working. */
  modifiers?: string[];
  /** Letters A-L. `diagnosisPointer` is filled too. */
  diagnosisPointers?: string[];
  renderingProvider?: string;
  rate?: number;
  chargeHead?: string;
  codeSystem?: string;
  revenueCode?: string;
  toothNumber?: string;
  toothSurface?: string;
  oralArea?: string;
}

export interface ClaimDiagnosisCode {
  /** A to L (up to 12 per claim, up to 4 per line). */
  pointer: "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J" | "K" | "L";
  code: string;
  description: string;
  type?: "primary" | "additional" | "comorbidity";
}

export interface Claim {
  id: string;
  claimNumber: string; // e.g. CLM-84920
  patientId: string;
  patientName: string;
  patientDob: string;
  patientGender: "Male" | "Female" | "Other";
  patientAddress: string;
  patientPhone: string;
  patientEmail?: string;
  insuredId: string; // Member / Policy ID
  groupNumber?: string;
  payer: ClaimPayer;
  
  // Linkages to existing Mantra modules
  appointmentId?: string;
  appointmentTitle?: string;
  invoiceId?: string;
  invoiceNumber?: string;
  scribeSessionId?: string;
  serviceId?: string;

  // Clinical & Billing Provider Info (CMS-1500 Box 24J, 31, 32, 33)
  renderingProviderName: string;
  renderingProviderNpi: string;
  billingProviderName: string;
  billingProviderNpi: string;
  billingProviderTaxId?: string; // EIN/SSN
  billingProviderAddress?: string;
  placeOfService: string; // e.g. "11 - Office", "02 - Telehealth"

  // Medical coding
  serviceDate: string;
  diagnosisCodes: ClaimDiagnosisCode[];
  lines: ClaimServiceLine[];

  // Financials
  totalCharge: number;
  amountPaid: number;
  patientResponsibility?: number;
  contractualAdjustment?: number;

  // Lifecycle
  status: ClaimStatus;
  currentStageId?: string;
  statusLabel?: string;
  submissionMethod?: "clearinghouse" | "manual_cms1500";
  clearinghouseTrackingId?: string;
  clearinghouseBatchId?: string;
  clearinghouseResponseDate?: string;
  clearinghouseNotes?: string;
  rejectionReason?: string;
  ediControlNumber?: string;

  /** IN: India (rupees, TPA, packages). US: dollars, CPT/ICD, NPI. */
  region?: "IN" | "US";
  /** India: pre-authorisation reference and the package the claim is under. */
  preauthRef?: string;
  packageName?: string;
  claimType?: "Cashless" | "Reimbursement";
  /** The claim workflow this claim follows (decides stages and who works it). See claimWorkflows.ts. */
  workflowId?: string;
  /** When the insurer's payment was posted to the linked invoice. */
  settledAt?: string;

  // Insurance (India: insurer + optional TPA). `insuredId` stays the policy / card number.
  /** Policy chosen from the client's saved policies (clientInsuranceStore). */
  insuranceId?: string;
  tpaName?: string;
  secondaryInsuranceId?: string;
  /** Eligibility is a badge, not a stage. */
  eligibility?: { verified: boolean; at: string };
  /** Who the claim is for. Always set on new claims. Older claims match by `patientId`. */
  clientId?: string;
  /** Encounters this claim bills. Claims made from encounters are posted to by `postInsurancePayment`, not by ClaimsBridge. */
  encounterIds?: string[];
  /** Values of the claim form fields that have no claim property of their own: extra[key] or extra[groupKey][childKey]. */
  extra?: Record<string, any>;
  /** Copy of every visible value when a packet was sent, keyed by the lock field ("submitted_at", "preauth_sent_at", "final_sent_at"). */
  sentCopies?: Record<string, Record<string, any>>;
  /** The CMS form family. Not `claimType`, which means Cashless / Reimbursement (India). */
  formType?: "Professional" | "Institutional" | "Dental";

  // Visit
  facility?: string;
  supervisingProviderName?: string;
  referringProviderName?: string;
  admissionDate?: string;
  dischargeDate?: string;

  // Amounts. Claimed = totalCharge. Received is the sum of this claim's payments, not stored here.
  initialApprovedAmount?: number;
  finalBillAmount?: number;
  finalApprovedAmount?: number;
  insurerClaimNo?: string;
  /** Signed preauth form, uploaded after it is generated. */
  signedPreauth?: ClaimDocument;
  initialApprovalLetter?: ClaimDocument;
  finalApprovalLetter?: ClaimDocument;

  preauthDetails?: PreauthDetails;
  preauthNeeded?: boolean;
  priorAuthNumber?: string;
  renderingProviderId?: string;
  preauthHistory?: Array<{
    id: string;
    sentAt: string;
    sentBy: string;
    requestType: string;
    result?: string;
    reason?: string;
    decisionDate?: string;
  }>;
  submissionHistory?: Array<{
    id: string;
    date: string;
    type: "original" | "corrected";
    payerClaimNumber?: string;
    result: string;
    reason?: string;
  }>;
  usedAuthId?: string;
  appointmentCancelled?: boolean;
  queries?: ClaimQuery[];
  courier?: { date?: string; trackingNo?: string };
  closure?: { reason: ClaimClosureReason; note?: string };

  // Raised to Mantra's claims team (RCM.MA)
  raisedAt?: string;
  teamRequests?: ClaimTeamRequest[];
  claimMessages?: ClaimMessage[];
  claimActivity?: ClaimActivityItem[];
  /** Documents sent to the claims team. Old entries may lack kind/mime/size and have `at` as an ISO string. */
  claimDocuments?: ClaimDocument[];

  createdAt: string;
  submittedAt?: string;
  updatedAt: string;
}

export type ClaimClosureReason =
  | "Cancelled by patient" | "Not covered by policy" | "Denied by insurer" | "Raised by mistake" | "Other";

export interface ClaimQuery {
  id: string;
  round: "preauth" | "final";
  askedOn: string;
  asked: string;
  reply?: string;
  repliedOn?: string;
  attachments?: ClaimDocument[];
}

export type ChronicIllness =
  | "diabetes" | "heart_disease" | "hypertension" | "hyperlipidaemia" | "osteoarthritis"
  | "asthma_copd" | "cancer" | "alcohol_drug_use" | "hiv_std" | "other";

/** What the preauth request form (IRDAI Part C) needs, beyond the rest of the claim. All optional. */
export interface PreauthDetails {
  complaintAndFindings?: string;
  durationDays?: number;
  firstConsultationDate?: string;
  pastHistory?: string;
  chronicIllness?: Partial<Record<ChronicIllness, { present: boolean; since?: string }>>;
  lineOfTreatment?: Array<"medical" | "surgical" | "intensive_care" | "investigation" | "non_allopathic">;
  surgeryName?: string;
  procedureCode?: string;
  doctorPhone?: string;
  doctorQualification?: string;
  doctorRegistrationNo?: string;
  admissionType?: "planned" | "emergency";
  admissionTime?: string;
  roomType?: string;
  expectedDays?: number;
  icuDays?: number;
  estimate?: {
    roomPerDay?: number; investigations?: number; icu?: number; ot?: number;
    professionalFees?: number; medicines?: number; other?: number; package?: number;
  };
  attendantPhone?: string;
  occupation?: string;
  employeeIdOrCorporate?: string;
  otherHealthInsurance?: boolean;
  familyPhysician?: string;
  accident?: { dateOfInjury?: string; reportedToPolice?: boolean; firNo?: string; alcoholOrSubstance?: boolean };
  maternity?: { g?: number; p?: number; l?: number; a?: number; expectedDeliveryDate?: string };
}

export type DocKind =
  | "card" | "kyc" | "prescription" | "reports" | "discharge" | "bill" | "preauth_form" | "claim_form"
  | "consent" | "cheque" | "implant" | "referral" | "eob" | "pan" | "other";

/** Shared with RCM.MA. */
export interface BridgeDoc {
  id: string;
  name: string;
  kind: DocKind;
  mime: string;
  size: number;
  dataUrl?: string;
  at: number;
}

/** Stored form: BridgeDoc-compatible, but tolerant of entries saved before documents were real. */
export interface ClaimDocument {
  id: string;
  name: string;
  kind?: DocKind;
  mime?: string;
  size?: number;
  dataUrl?: string;
  at: number | string;
}

export interface ClaimTeamRequest {
  id: string;
  title: string;
  detail: string;
  docKind?: DocKind;
  status: "open" | "done";
  createdAt: string;
  resolvedAt?: string;
  response?: string;
}

export interface ClaimMessage {
  id: string;
  from: "clinic" | "team";
  text: string;
  at: string;
}

export interface ClaimActivityItem {
  id: string;
  text: string;
  at: string;
}

export const POPULAR_PAYERS: ClaimPayer[] = [
  { id: "payer-bcbs", name: "Blue Cross Blue Shield", payerId: "00060", type: "Commercial", address: "PO Box 2624, Chicago, IL 60690", contactPhone: "1-800-262-2583" , contactEmail: "claims@bcbs.example.com" },
  { id: "payer-aetna", name: "Aetna Health Plans", payerId: "60054", type: "Commercial", address: "PO Box 14079, Lexington, KY 40512", contactPhone: "1-800-872-3862" , contactEmail: "claims@aetna.example.com" },
  { id: "payer-uhc", name: "UnitedHealthcare (Optum)", payerId: "87726", type: "Commercial", address: "PO Box 30555, Salt Lake City, UT 84130", contactPhone: "1-877-842-3210" , contactEmail: "claims@uhc.example.com" },
  { id: "payer-cigna", name: "Cigna Healthcare", payerId: "62308", type: "Commercial", address: "PO Box 182223, Chattanooga, TN 37422", contactPhone: "1-800-882-4462" , contactEmail: "claims@cigna.example.com" },
  { id: "payer-medicare", name: "Medicare Part B (Noridian/Novitas)", payerId: "00400", type: "Medicare", address: "PO Box 6740, Fargo, ND 58108", contactPhone: "1-800-633-4227" , contactEmail: "claims@medicare.example.gov" },
  { id: "payer-medicaid", name: "State Medicaid Direct", payerId: "MCD01", type: "Medicaid", address: "PO Box 8800, Capital City, NY 12201", contactPhone: "1-800-541-2831" , contactEmail: "claims@medicaid.example.gov" },
  { id: "payer-humana", name: "Humana Choice", payerId: "61101", type: "Commercial", address: "PO Box 14601, Lexington, KY 40512", contactPhone: "1-800-448-6262" , contactEmail: "claims@humana.example.com" },
  // Vision plan. The EDI payer id is left empty on purpose until a biller supplies the real one.
  { id: "payer-vsp", name: "VSP Vision Care", payerId: "", type: "Commercial", address: "PO Box 997105, Sacramento, CA 95899", contactPhone: "1-800-615-1883", contactEmail: "claims@vsp.example.com" },
];

export const INDIA_PAYERS: ClaimPayer[] = [
  { id: "in-star", name: "Star Health", payerId: "STAR", type: "Private" , address: "Star Health and Allied Insurance, Chennai, Tamil Nadu 600034", contactPhone: "1800-425-2255", contactEmail: "claims@star.example.in" },
  { id: "in-hdfc", name: "HDFC Ergo", payerId: "HDFC", type: "Private" , address: "HDFC ERGO General Insurance, Mumbai, Maharashtra 400001", contactPhone: "1800-266-0700", contactEmail: "claims@hdfcergo.example.in" },
  { id: "in-medi", name: "Medi Assist (TPA)", payerId: "MEDI", type: "Private" , address: "Medi Assist TPA, Bengaluru, Karnataka 560100", contactPhone: "1800-419-0000", contactEmail: "claims@mediassist.example.in" },
  { id: "in-icici", name: "ICICI Lombard", payerId: "ICICI", type: "Private" , address: "ICICI Lombard General Insurance, Mumbai, Maharashtra 400025", contactPhone: "1800-266-9725", contactEmail: "claims@icici.example.in" },
  { id: "in-niva", name: "Niva Bupa", payerId: "NIVA", type: "Private" , address: "Niva Bupa Health Insurance, New Delhi 110001", contactPhone: "1800-102-4488", contactEmail: "claims@niva.example.in" },
  { id: "in-care", name: "Care Health", payerId: "CARE", type: "Private" , address: "Care Health Insurance, Gurugram, Haryana 122002", contactPhone: "1800-102-4477", contactEmail: "claims@care.example.in" },
  { id: "in-paramount", name: "Paramount (TPA)", payerId: "PARA", type: "Private" , address: "Paramount Health Services TPA, Mumbai, Maharashtra 400070", contactPhone: "1800-22-8888", contactEmail: "claims@paramount.example.in" },
  { id: "in-pmjay", name: "Ayushman Bharat (PM-JAY)", payerId: "PMJAY", type: "Medicaid" , address: "National Health Authority, New Delhi 110001", contactPhone: "14555", contactEmail: "claims@pmjay.example.in" },
];

export const CLAIMS_STORAGE_KEY = "mantra_claims_v1";
export const CLAIMS_CHANGED_EVENT = "mantra_claims_changed";

/** Demo claims (India, dummy data). Status always agrees with the stage. */
const seedClaim = (o: Partial<Claim> & Pick<Claim, "id" | "claimNumber" | "patientId" | "patientName" | "payer" | "status" | "currentStageId" | "workflowId" | "totalCharge" | "serviceDate">, desc: string, created: string): Claim => ({
  patientDob: "1985-06-12",
  patientGender: "Female",
  patientAddress: "Mumbai, Maharashtra",
  patientPhone: "9800000000",
  insuredId: "POL-" + o.claimNumber.slice(-4),
  renderingProviderName: "Dr. Anil Mehta",
  renderingProviderNpi: "",
  billingProviderName: "MantraCare Eye & Surgical Centre",
  billingProviderNpi: "",
  placeOfService: "",
  facility: "MantraCare Eye & Surgical Centre",
  region: "IN",
  claimType: "Cashless",
  diagnosisCodes: [],
  lines: [{ id: o.id + "-l1", serviceDate: o.serviceDate, cptCode: "", description: desc, diagnosisPointer: "A", units: 1, chargeAmount: o.totalCharge }],
  amountPaid: 0,
  createdAt: created,
  updatedAt: created,
  ...o,
});

const SELF_CASHLESS_ID = "wf-claims-cashless-self";
const SELF_REIMB_ID = "wf-claims-reimbursement-self";

const SEED_CLAIMS: Claim[] = [
  seedClaim({
    id: "clm-101", claimNumber: "CLM-2026-0041", patientId: "CL-013", patientName: "Priya Sharma", payer: INDIA_PAYERS[0], tpaName: "Medi Assist",
    status: "Accepted", currentStageId: "initial_approval", statusLabel: "Approved", workflowId: SELF_CASHLESS_ID, totalCharge: 40000, serviceDate: "2026-12-05",
    packageName: "Cataract surgery (phaco + IOL)", initialApprovedAmount: 25000, insurerClaimNo: "SH-CLM-77120", eligibility: { verified: true, at: "2026-12-02T09:00:00.000Z" },
    diagnosisCodes: [{ pointer: "A", code: "H25.1", description: "Age-related nuclear cataract" }], invoiceId: "", appointmentId: "",
  }, "Cataract surgery (phaco + IOL)", "2026-12-01T09:00:00.000Z"),
  seedClaim({
    id: "clm-102", claimNumber: "CLM-2026-0042", patientId: "CL-017", patientName: "Sneha Gupta", payer: INDIA_PAYERS[1],
    status: "Under Review", currentStageId: "query", statusLabel: "Query", workflowId: SELF_CASHLESS_ID, totalCharge: 240000, serviceDate: "2026-12-12",
    packageName: "Total knee replacement", patientGender: "Female",
    queries: [{ id: "q-1", round: "preauth", askedOn: "2026-12-08", asked: "Please share the knee X-ray and the surgeon's recommendation note." }],
  }, "Total knee replacement", "2026-12-03T10:30:00.000Z"),
  seedClaim({
    id: "clm-103", claimNumber: "CLM-2026-0043", patientId: "CL-020", patientName: "Rohan Kumar", payer: INDIA_PAYERS[3], patientGender: "Male",
    status: "Submitted", currentStageId: "final_approval", statusLabel: "Final OK", workflowId: SELF_CASHLESS_ID, totalCharge: 95000, serviceDate: "2026-11-28",
    packageName: "Inguinal hernia repair", initialApprovedAmount: 85000, finalBillAmount: 95000, finalApprovedAmount: 90000, dischargeDate: "2026-11-30",
    insurerClaimNo: "IL-CLM-5521", courier: { date: "2026-12-06", trackingNo: "DTDC-889201" },
  }, "Inguinal hernia repair", "2026-11-25T11:00:00.000Z"),
  seedClaim({
    id: "clm-104", claimNumber: "CLM-2026-0044", patientId: "CL-021", patientName: "Deepika Nair", payer: INDIA_PAYERS[4],
    status: "Draft", currentStageId: "draft", statusLabel: "New", workflowId: SELF_CASHLESS_ID, totalCharge: 38000, serviceDate: "2026-12-15",
    packageName: "Cataract surgery (phaco + IOL)",
  }, "Cataract surgery (phaco + IOL)", "2026-12-09T08:15:00.000Z"),
  seedClaim({
    id: "clm-105", claimNumber: "CLM-2026-0045", patientId: "CL-014", patientName: "Rahul Patel", payer: INDIA_PAYERS[5], patientGender: "Male", claimType: "Reimbursement",
    status: "Accepted", currentStageId: "final_approval", statusLabel: "Approved", workflowId: SELF_REIMB_ID, totalCharge: 70000, serviceDate: "2026-11-20",
    packageName: "Appendectomy", finalBillAmount: 70000, finalApprovedAmount: 62000, dischargeDate: "2026-11-23", insurerClaimNo: "CH-RB-3310",
  }, "Appendectomy", "2026-11-24T14:00:00.000Z"),
  seedClaim({
    id: "clm-106", claimNumber: "CLM-2026-0046", patientId: "CL-031", patientName: "Sunita Rao", payer: INDIA_PAYERS[0],
    status: "Paid", currentStageId: "paid", statusLabel: "Payment received", workflowId: SELF_CASHLESS_ID, totalCharge: 180000, serviceDate: "2026-11-05",
    packageName: "Coronary angioplasty", initialApprovedAmount: 160000, finalBillAmount: 180000, finalApprovedAmount: 160000, dischargeDate: "2026-11-08",
    insurerClaimNo: "SH-CLM-66004", amountPaid: 160000, settledAt: "2026-12-04T10:00:00.000Z",
  }, "Coronary angioplasty", "2026-11-02T09:30:00.000Z"),
  ...NAVODYA_CLAIMS,
];

/** The one payment that goes with the seeded paid claim, so Received agrees with the Payments tab. */
function seedPayments() {
  try {
    const key = "mantra_payments_v1";
    const list = JSON.parse(localStorage.getItem(key) || "[]");
    if (Array.isArray(list) && list.some((p: any) => p.id === "pmt-seed-clm-106")) return;
    list.unshift({
      id: "pmt-seed-clm-106", invoiceId: "UNLINKED", clientId: "CL-031", claimId: "clm-106", amount: 160000, method: "bank_transfer",
      paymentType: "insurance", payerType: "insurer", insurerName: "Star Health", insurancePayer: "Star Health", utr: "UTR202612040001",
      paymentDate: "2026-12-04", bankName: "HDFC Bank", createdAt: "2026-12-04T10:00:00.000Z",
    });
    localStorage.setItem(key, JSON.stringify(list));
  } catch { }
}

export function getStoredClaims(): Claim[] {
  try {
    if (isFreshWorkspace()) {
      const signupOrgId = localStorage.getItem("signup_org_id") || "signup";
      const raw = typeof window !== "undefined" ? localStorage.getItem(`claims_${signupOrgId}`) : null;
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }

    const raw = typeof window !== "undefined" ? localStorage.getItem(CLAIMS_STORAGE_KEY) : null;
    if (!raw) {
      localStorage.setItem(CLAIMS_STORAGE_KEY, JSON.stringify(SEED_CLAIMS));
      seedPayments();
      return SEED_CLAIMS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : SEED_CLAIMS;
  } catch (e) {
    console.warn("Failed to load claims from localStorage:", e);
    return [];
  }
}

/** Returns false when storage was full and file contents had to be dropped (names are kept). */
export function saveClaim(claim: Claim): boolean {
  const current = getStoredClaims();
  const index = current.findIndex((c) => c.id === claim.id);
  let updated: Claim[];
  if (index >= 0) {
    updated = [...current];
    updated[index] = { ...claim, updatedAt: new Date().toISOString() };
  } else {
    updated = [claim, ...current];
  }
  const key = isFreshWorkspace()
    ? `claims_${localStorage.getItem("signup_org_id") || "signup"}`
    : CLAIMS_STORAGE_KEY;
  try {
    localStorage.setItem(key, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent(CLAIMS_CHANGED_EVENT, { detail: claim }));
    // Every stage change, from any screen, raises one in-app alert
    if (index >= 0 && current[index].currentStageId !== claim.currentStageId) notifyStageChange(claim);
    return true;
  } catch (e) {
    console.error("Failed to persist claim (storage full?), retrying without file contents:", e);
    try {
      const stripped = updated.map((c) =>
        c.claimDocuments?.some((d) => d.dataUrl)
          ? { ...c, claimDocuments: c.claimDocuments.map(({ dataUrl, ...d }) => d) }
          : c,
      );
      localStorage.setItem(key, JSON.stringify(stripped));
      window.dispatchEvent(new CustomEvent(CLAIMS_CHANGED_EVENT, { detail: claim }));
    } catch (e2) {
      console.error("Failed to persist claim:", e2);
    }
    return false;
  }
}

export function deleteClaim(claimId: string): void {
  const current = getStoredClaims();
  const updated = current.filter((c) => c.id !== claimId);
  try {
    localStorage.setItem(CLAIMS_STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent(CLAIMS_CHANGED_EVENT, { detail: { id: claimId, deleted: true } }));
  } catch (e) {
    console.error("Failed to delete claim:", e);
  }
}

export function generateClaimNumber(): string {
  const year = new Date().getFullYear();
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `CLM-${year}-${randomSuffix}`;
}

export function submitClaimElectronically(claimId: string): Promise<Claim> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const current = getStoredClaims();
      const claim = current.find((c) => c.id === claimId);
      if (!claim) {
        reject(new Error("Claim not found"));
        return;
      }

      const trackingId = `MTR-837P-${Math.floor(100000 + Math.random() * 900000)}-OK`;
      const batchId = `BATCH-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-01`;
      const ediControl = `0000${Math.floor(10000 + Math.random() * 90000)}`;

      const updated: Claim = {
        ...claim,
        status: "Submitted",
        submissionMethod: "clearinghouse",
        clearinghouseTrackingId: trackingId,
        clearinghouseBatchId: batchId,
        ediControlNumber: ediControl,
        submittedAt: new Date().toISOString(),
        clearinghouseResponseDate: new Date().toISOString(),
        clearinghouseNotes: "Claim accepted by Mantra Clearinghouse Gateway (EDI 837P ANSI ASC X12). 999 Functional Ack generated.",
        updatedAt: new Date().toISOString(),
      };

      saveClaim(updated);
      resolve(updated);
    }, 1200);
  });
}

export function moveClaimToStage(claimId: string, stageId: string, stageName?: string, systemCategory?: string): Claim | null {
  const current = getStoredClaims();
  const claim = current.find((c) => c.id === claimId);
  if (!claim) return null;

  // Category first (when the caller knows it), then the stage name
  const newStatus = statusForStage(systemCategory ? { name: stageName, systemCategory } : { name: stageName }, claim.status);

  const updated: Claim = {
    ...claim,
    currentStageId: stageId,
    statusLabel: stageName || claim.statusLabel,
    status: newStatus,
    updatedAt: new Date().toISOString(),
  };

  saveClaim(updated);
  return updated;
}

/** In-app alert on every stage change: patient, new stage, amount. Best effort; never blocks the move. */
function notifyStageChange(c: Claim) {
  try {
    void import("./notificationsStore").then(({ addNotification }) =>
      addNotification({
        type: "process",
        title: `Claim ${c.claimNumber}: ${c.statusLabel || c.status}`,
        message: `${c.patientName} · ${claimMoney(c, c.totalCharge)}`,
        link: `/claims?claim=${c.id}`,
        module: "claims",
        meta: { clientId: c.patientId },
      }),
    ).catch(() => {});
  } catch { /* alerts are optional */ }
}


/** The clinic's region. Same function as regionMoney.regionOf (one reader; default US, a stored value wins). */
export const currentRegion = regionOf;

/** Money for a region: India ₹1,25,000, US $1,250.00. */
export const money = (region: "IN" | "US", n: number): string => claimMoney({ region }, n);

/** Format an amount in the claim's own currency (rupees for India, dollars for US). */
export function claimMoney(c: Pick<Claim, "region">, n: number): string {
  const v = Number(n) || 0;
  return c.region === "IN" ? "₹" + v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
