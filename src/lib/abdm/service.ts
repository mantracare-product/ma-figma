import type {
  AbdmAuditEvent,
  AbdmConsent,
  AbdmConsentInput,
  AbdmCounter,
  AbdmFacility,
  AbdmOrgSettings,
  AbhaLink,
  AbhaMethod,
  AbhaProfile,
  EnrolResult,
  OtpChallenge,
  OtpChannel,
  QueueToken,
  ScanShare,
  TokenStatus,
  VerifyMethod,
} from "./types";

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
  saveFacility(orgId: string, location: string, hipId: string): Promise<void>;
  listCounters(orgId: string): Promise<AbdmCounter[]>;
  addCounter(orgId: string, counter: AbdmCounter): Promise<void>;

  recordConsent(orgId: string, input: AbdmConsentInput): Promise<AbdmConsent>;
  requestEnrolOtp(orgId: string, consentId: string, aadhaar: string): Promise<OtpChallenge>;
  verifyEnrolOtp(orgId: string, txnId: string, otp: string, mobile: string): Promise<EnrolResult>;
  verifyEnrolMobileOtp(orgId: string, txnId: string, otp: string): Promise<EnrolResult>;
  suggestAddresses(orgId: string, txnId: string): Promise<string[]>;
  createAddress(orgId: string, txnId: string, address: string): Promise<AbhaProfile>;

  requestVerifyOtp(orgId: string, method: VerifyMethod, value: string, channel: OtpChannel): Promise<OtpChallenge>;
  /** A mobile search can return several profiles; every other method returns one. */
  verifyOtp(orgId: string, txnId: string, otp: string): Promise<AbhaProfile[]>;

  resendOtp(orgId: string, txnId: string): Promise<OtpChallenge>;

  listLinks(orgId: string): Promise<AbhaLink[]>;
  getLink(orgId: string, patientId: string): Promise<AbhaLink | null>;
  findLinkByNumber(orgId: string, abhaNumber: string): Promise<AbhaLink | null>;
  linkAbha(orgId: string, patientId: string, profile: AbhaProfile, method: AbhaMethod, actor: string): Promise<AbhaLink>;
  requestUnlink(orgId: string, patientId: string, reason: string, actor: string): Promise<void>;
  listAudit(orgId: string): Promise<AbdmAuditEvent[]>;

  listQueue(orgId: string): Promise<QueueToken[]>;
  /** Stands in for the callback ABDM sends when a patient scans a counter QR. */
  receiveScan(orgId: string, share: ScanShare): Promise<QueueToken>;
  setTokenStatus(orgId: string, tokenId: string, status: TokenStatus): Promise<void>;
  resolveMatch(orgId: string, tokenId: string, patientId: string | null, actor: string): Promise<void>;
}
