/**
 * ABDM Milestone 1 types. A real backend replaces the mock by implementing
 * `AbdmService`; no screen should depend on anything else in the mock.
 */

export type AbdmGender = "M" | "F" | "O";

export interface AbdmOrgSettings {
  allowedByPlatform: boolean;
  enabled: boolean;
  environment: "sandbox";
  enabledBy?: string;
  enabledAt?: string;
}

export type AbdmFacilityStatus = "not_set" | "id_saved" | "linked";

export interface AbdmWorkflowRule {
  processId: string;
  stageId?: string;
}

export interface AbdmFacility {
  location: string;
  locationId?: string;
  locationAliases?: string[];
  hipId: string;
  displayName?: string;
  workflowId?: string;
  workflowRules?: AbdmWorkflowRule[];
  status?: AbdmFacilityStatus;
  registered: boolean;
}

export interface AbdmCounter {
  /** 1 to 20 letters and digits. */
  code: string;
  name: string;
  location: string;
  workflowId?: string;
  workflowRules?: AbdmWorkflowRule[];
}

export interface AbhaProfile {
  abhaNumber: string;
  abhaAddress: string;
  name: string;
  gender: AbdmGender;
  /** YYYY-MM-DD */
  dateOfBirth: string;
  mobile: string;
  address: string;
  district: string;
  state: string;
  pinCode: string;
  /** Photo as returned by ABDM (a data URL), when there is one. */
  photo?: string;
}

export type AbhaMethod = "aadhaar_enrolment" | "number" | "address" | "mobile" | "aadhaar" | "scan";

export interface AbhaLink {
  patientId: string;
  abhaNumber: string;
  addresses: string[];
  preferredAddress: string;
  method: AbhaMethod;
  verifiedAt: string;
  verifiedBy: string;
  profile: AbhaProfile;
}

export interface AbdmConsentInput {
  agreed: boolean;
  patientName: string;
  staffName: string;
  termsAgreed?: boolean;
  otherDocument?: boolean;
  staffConfirmed?: boolean;
  patientAgreed?: boolean;
  /** What the consent covers. Defaults to enrolment. */
  purpose?: "enrolment" | "verification";
}

export interface PatientPrefill {
  name: string;
  phone?: string;
  gender?: AbdmGender;
  dateOfBirth?: string;
  address?: string;
  district?: string;
  state?: string;
  pinCode?: string;
  photo?: string;
  abhaChoice?: { profile: AbhaProfile; method: AbhaMethod };
  abhaVerifyLater?: boolean;
  consentId?: string;
}

export interface AbdmConsent extends AbdmConsentInput {
  id: string;
  code: "abha-enrollment";
  version: "1.4";
  language: "en";
  at: string;
  /** Set when the patient record is saved. */
  patientId?: string;
}

export interface AbdmAuditEvent {
  id: string;
  actor: string;
  action: string;
  patientId?: string;
  at: string;
  result: "ok" | "failed" | "declined";
  replaced?: Record<string, string>;
}

export interface OtpChallenge {
  txnId: string;
  maskedMobile: string;
  resendsUsed: number;
}

export interface EnrolledAccount {
  profile: AbhaProfile;
  /** False when the person already had an ABHA. That is not an error. */
  isNew: boolean;
}

export type EnrolMobileResult =
  | { status: "mobile_otp_required"; challenge: OtpChallenge }
  | { status: "done"; profile: AbhaProfile };

export type VerifyMethod = "number" | "address" | "mobile" | "aadhaar";
export type OtpChannel = "aadhaar" | "abha";

export type TokenStatus = "waiting" | "called" | "done" | "expired";

/** A Scan and Share token is valid for this long after it is issued. */
export const TOKEN_VALID_MINUTES = 60;
export type TokenMatch = "existing" | "new" | "check";

export interface QueueToken {
  id: string;
  location: string;
  counterCode: string;
  date: string;
  number: number;
  status: TokenStatus;
  match: TokenMatch;
  /** Empty while staff still have to decide ("check"). */
  patientId?: string;
  possiblePatientIds: string[];
  profile: AbhaProfile;
  requestIds: string[];
  sentToPatientApp: boolean;
  /** ISO time the token stops being valid. */
  expiresAt?: string;
}

export interface ScanShare {
  requestId: string;
  location: string;
  counterCode: string;
  profile: AbhaProfile;
}

export type AbdmErrorKind =
  | "invalid_input"
  | "wrong_otp"
  | "otp_expired"
  | "resend_limit"
  | "unavailable"
  | "no_mobile"
  | "no_abha"
  | "address_taken"
  | "already_linked"
  | "not_enabled";

export class AbdmError extends Error {
  constructor(
    public kind: AbdmErrorKind,
    message: string,
    public requestId: string,
    public linkedPatientId?: string
  ) {
    super(message);
    this.name = "AbdmError";
  }
}

/** The little the ABDM module needs to know about a patient record. */
export interface DirectoryPatient {
  id: string;
  name: string;
  phone: string;
  gender?: string;
}

export interface PatientDirectory {
  list(orgId: string): DirectoryPatient[];
  createFromAbha(orgId: string, profile: AbhaProfile): string;
}
