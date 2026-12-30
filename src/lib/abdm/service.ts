import type {
  AbdmAuditEvent,
  AbdmConsent,
  AbdmConsentInput,
  AbdmCounter,
  AbdmFacility,
  AbdmFacilityStatus,
  AbdmOrgSettings,
  AbdmWorkflowRule,
  AbhaLink,
  AbhaMethod,
  AbhaProfile,
  EnrolledAccount,
  EnrolMobileResult,
  OtpChallenge,
  OtpChannel,
  QueueToken,
  ScanShare,
  TokenStatus,
  VerifyMethod,
} from "./types";
import type {
  CenterM4Status,
  FacilityRegistrationDraft,
  HfrDirectoryFacility,
  MemberHprRecord,
} from "./m4Registry";

/**
 * Everything ABDM, behind one interface. Aadhaar numbers and OTPs are only ever
 * passed in as arguments; implementations must not store or log them.
 */
export interface AbdmService {
  subscribe(listener: () => void): () => void;

  getSettings(orgId: string): Promise<AbdmOrgSettings>;
  setPlatformAllowed(orgId: string, allowed: boolean): Promise<void>;
  setEnabled(orgId: string, enabled: boolean, actor: string): Promise<void>;
  checkConnection(orgId: string): Promise<{ ok: boolean; message: string }>;

  listFacilities(orgId: string): Promise<AbdmFacility[]>;
  saveFacility(
    orgId: string,
    location: string,
    hipId: string,
    displayName?: string,
    status?: AbdmFacilityStatus,
    workflowId?: string,
    workflowRules?: AbdmWorkflowRule[],
    locationId?: string
  ): Promise<void>;
  renameLocation(orgId: string, oldName: string, newName: string): Promise<void>;
  listCounters(orgId: string): Promise<AbdmCounter[]>;
  addCounter(orgId: string, counter: AbdmCounter): Promise<void>;
  updateCounter(
    orgId: string,
    location: string,
    previousCode: string,
    counter: AbdmCounter
  ): Promise<void>;
  deleteCounter(orgId: string, location: string, code: string): Promise<void>;

  recordConsent(orgId: string, input: AbdmConsentInput): Promise<AbdmConsent>;
  /** Ties a consent, and its audit entry, to the patient record once it exists. */
  linkConsent(orgId: string, consentId: string, patientId: string): Promise<void>;
  requestEnrolOtp(orgId: string, consentId: string, aadhaar: string): Promise<OtpChallenge>;
  verifyEnrolOtp(orgId: string, txnId: string, otp: string): Promise<EnrolledAccount>;
  /** A mobile other than the Aadhaar one needs its own OTP. */
  setEnrolMobile(orgId: string, txnId: string, mobile: string): Promise<EnrolMobileResult>;
  verifyEnrolMobileOtp(orgId: string, txnId: string, otp: string): Promise<AbhaProfile>;
  getCard(orgId: string, profile: AbhaProfile): Promise<{ fileName: string; dataUrl: string }>;
  suggestAddresses(orgId: string, txnId: string): Promise<string[]>;
  createAddress(orgId: string, txnId: string, address: string): Promise<AbhaProfile>;

  requestVerifyOtp(
    orgId: string,
    method: VerifyMethod,
    value: string,
    channel: OtpChannel,
    /** Required by the screens for Aadhaar verification. */
    consentId?: string
  ): Promise<OtpChallenge>;
  /** A mobile search can return several profiles; every other method returns one. */
  verifyOtp(orgId: string, txnId: string, otp: string): Promise<AbhaProfile[]>;

  resendOtp(orgId: string, txnId: string): Promise<OtpChallenge>;

  requestMobileUpdateOtp(orgId: string, patientId: string, mobile: string): Promise<OtpChallenge>;
  confirmMobileUpdate(orgId: string, txnId: string, otp: string, actor: string): Promise<void>;

  listLinks(orgId: string): Promise<AbhaLink[]>;
  getLink(orgId: string, patientId: string): Promise<AbhaLink | null>;
  findLinkByNumber(orgId: string, abhaNumber: string): Promise<AbhaLink | null>;
  /** `replaced` keeps the record values that ABHA overwrote, for the audit trail. */
  linkAbha(
    orgId: string,
    patientId: string,
    profile: AbhaProfile,
    method: AbhaMethod,
    actor: string,
    replaced?: Record<string, string>
  ): Promise<AbhaLink>;
  requestUnlink(orgId: string, patientId: string, reason: string, actor: string): Promise<void>;
  listAudit(orgId: string): Promise<AbdmAuditEvent[]>;

  listQueue(orgId: string): Promise<QueueToken[]>;
  /** Stands in for the callback ABDM sends when a patient scans a counter QR. */
  receiveScan(orgId: string, share: ScanShare): Promise<QueueToken>;
  setTokenStatus(orgId: string, tokenId: string, status: TokenStatus): Promise<void>;
  resolveMatch(orgId: string, tokenId: string, patientId: string | null, actor: string): Promise<void>;

  // M4: HFR & HPR registration
  searchHfrFacilities(
    orgId: string,
    query: {
      facilityId?: string;
      name?: string;
      ownership?: string;
      state?: string;
      district?: string;
    }
  ): Promise<{ ok: true; results: HfrDirectoryFacility[] } | { ok: false; message: string }>;
  submitFacilityRegistration(
    orgId: string,
    draft: FacilityRegistrationDraft,
    hasLoggedInHpid: boolean
  ): Promise<{ ok: true; draft: FacilityRegistrationDraft } | { ok: false; message: string }>;
  linkFacilityRole(
    orgId: string,
    locationName: string,
    role: "HIP" | "HIU",
    patientDisplayName: string
  ): Promise<{ ok: true; draft: FacilityRegistrationDraft } | { ok: false; message: string }>;
  linkBothFacilityRoles(
    orgId: string,
    locationName: string,
    patientDisplayName: string
  ): Promise<{ draft: FacilityRegistrationDraft; hipError?: string; hiuError?: string }>;
  getCenterStatuses(reg: FacilityRegistrationDraft | null): CenterM4Status[];
  requestHpidOtp(
    aadhaar: string,
    captcha: string,
    consent: boolean
  ): Promise<{ ok: true; txnId: string } | { ok: false; message: string }>;
  verifyHpidOtpAndCreate(
    orgId: string,
    memberId: string,
    txnId: string,
    otp: string,
    mobile: string,
    memberName: string
  ): Promise<{ ok: true; record: MemberHprRecord } | { ok: false; message: string }>;
  linkExistingHpid(
    orgId: string,
    memberId: string,
    hpid: string,
    memberName: string
  ): Promise<{ ok: true; record: MemberHprRecord } | { ok: false; message: string }>;
  submitHprProfessionalProfile(
    orgId: string,
    memberId: string,
    profile: import("./m4Registry").HprProfessionalProfile,
    isSelf: boolean
  ): Promise<{ ok: true; record: MemberHprRecord } | { ok: false; message: string }>;
  recordHprAudit(
    orgId: string,
    actor: string,
    action: string,
    targetMember: string
  ): Promise<void>;
}
