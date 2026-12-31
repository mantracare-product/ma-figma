import type {
  AbhaMethod,
  AbhaProfile,
  OtpChallenge,
  OtpChannel,
  VerifyMethod,
} from "../../../../lib/abdm/types";

export type AbhaStepId =
  | "start"
  | "create_terms"
  | "create_consent"
  | "create_aadhaar"
  | "create_otp"
  | "create_mobile"
  | "create_mobile_otp"
  | "create_address"
  | "create_done"
  | "verify_method"
  | "verify_number"
  | "verify_address"
  | "verify_mobile"
  | "verify_consent"
  | "verify_aadhaar"
  | "verify_otp"
  | "verify_confirm"
  | "already_linked"
  | "match_review"
  | "mobile_update_otp";

export type SlideDirection = "forward" | "back";

export interface AbhaModalErrorState {
  kind:
    | "wrong_aadhaar"
    | "wrong_mobile"
    | "wrong_otp"
    | "otp_expired"
    | "resend_limit"
    | "no_abha_mobile"
    | "no_abha_aadhaar"
    | "address_taken"
    | "aadhaar_exists"
    | "unavailable"
    | "generic";
  message: string;
  requestId?: string;
}

export const CREATE_PROGRESS_STEPS = [
  "Consent",
  "Aadhaar",
  "OTP",
  "Mobile",
  "ABHA address",
] as const;

export const VERIFY_PROGRESS_STEPS = [
  "Method",
  "Details",
  "OTP",
  "Confirm",
] as const;

export function getCreateProgressIndex(step: AbhaStepId): number | null {
  switch (step) {
    case "create_terms":
    case "create_consent":
      return 0;
    case "create_aadhaar":
      return 1;
    case "create_otp":
      return 2;
    case "create_mobile":
    case "create_mobile_otp":
      return 3;
    case "create_address":
      return 4;
    default:
      return null;
  }
}

export function getVerifyProgressIndex(step: AbhaStepId): number | null {
  switch (step) {
    case "verify_method":
      return 0;
    case "verify_number":
    case "verify_address":
    case "verify_mobile":
    case "verify_consent":
    case "verify_aadhaar":
      return 1;
    case "verify_otp":
      return 2;
    case "verify_confirm":
      return 3;
    default:
      return null;
  }
}

export function isMidwayStep(step: AbhaStepId): boolean {
  return step !== "start" && step !== "create_done" && step !== "already_linked";
}

export interface AbhaModalState {
  step: AbhaStepId;
  direction: SlideDirection;
  patientName: string;
  termsAgreed: boolean;
  consentDeclAadhaar: boolean;
  consentDeclOtherDoc: boolean;
  consentDeclLegacy: boolean;
  consentDeclShare: boolean;
  consentDeclAnon: boolean;
  consentStaffConfirmed: boolean;
  consentPatientConfirmed: boolean;
  consentId: string | null;
  aadhaarInput: string;
  challenge: OtpChallenge | null;
  otpDigits: string[];
  cooldownSec: number;
  isNewAccount: boolean;
  commMobile: string;
  createdProfile: AbhaProfile | null;
  suggestions: string[];
  chosenAddress: string;
  cardImage: { fileName: string; dataUrl: string } | null;
  verifyMethod: VerifyMethod | null;
  verifyValue: string;
  verifyChannel: OtpChannel;
  addressMethods: OtpChannel[] | null;
  mobileProfiles: AbhaProfile[];
  selectedMobileProfile: AbhaProfile | null;
  verifiedProfile: AbhaProfile | null;
  verifiedMethod: AbhaMethod | null;
  linkedPatientRecord: {
    id: string;
    name: string;
    dateOfBirth?: string;
    phone?: string;
  } | null;
  error: AbhaModalErrorState | null;
}

export function createInitialAbhaState(initialPatientName = ""): AbhaModalState {
  return {
    step: "start",
    direction: "forward",
    patientName: initialPatientName,
    termsAgreed: false,
    consentDeclAadhaar: true,
    consentDeclOtherDoc: false,
    consentDeclLegacy: true,
    consentDeclShare: true,
    consentDeclAnon: true,
    consentStaffConfirmed: false,
    consentPatientConfirmed: false,
    consentId: null,
    aadhaarInput: "",
    challenge: null,
    otpDigits: ["", "", "", "", "", ""],
    cooldownSec: 60,
    isNewAccount: true,
    commMobile: "",
    createdProfile: null,
    suggestions: [],
    chosenAddress: "",
    cardImage: null,
    verifyMethod: null,
    verifyValue: "",
    verifyChannel: "aadhaar",
    addressMethods: null,
    mobileProfiles: [],
    selectedMobileProfile: null,
    verifiedProfile: null,
    verifiedMethod: null,
    linkedPatientRecord: null,
    error: null,
  };
}
