/**
 * ABDM M4 (HFR & HPR Registration) mock service & state store.
 * Pure TypeScript + localStorage persistence; Aadhaar and OTP values are NEVER stored or logged.
 */

import { M4_HPR_ELIGIBLE_CATEGORIES } from "./m4MasterData";

export type CenterM4Status =
  | "HFR not linked"
  | "Registration draft"
  | "Submitted"
  | "Rejected"
  | "HIP linked"
  | "HIU linked";

export interface HfrDirectoryFacility {
  facilityId: string;
  name: string;
  ownership: string;
  state: string;
  district: string;
  subDistrict: string;
  address: string;
  pincode: string;
  systemOfMedicine: string;
  facilityType: string;
  facilitySubtype: string;
  operationalStatus: string;
  alreadyRegisteredInMantra?: boolean;
}

export interface FacilityRegistrationDraft {
  location: string;
  step: 1 | 2 | 3;
  // Step 1
  name: string;
  operationalStatus: string;
  addressLine1: string;
  addressLine2?: string;
  state: string;
  district: string;
  subDistrict: string;
  pincode: string;
  latitude: string;
  longitude: string;
  workingDays: string[];
  openingHours: string;
  addressProofType: string;
  addressProofFileName: string;
  publicMobile?: string;
  publicEmail?: string;
  // Step 2
  ownership: string;
  govSubtype?: string;
  centralSubtype?: string;
  systemOfMedicine: string;
  facilityType: string;
  facilitySubtype: string;
  serviceTypes: string[];
  offersSpecialities: boolean;
  specialities: string[];
  programmeIds: string[];
  // Step 3
  totalBeds: number;
  totalVentilators: number;
  icuBeds?: number;
  generalBeds?: number;
  oxygenBeds?: number;
  dentalChairs?: number;
  declarationAgreed: boolean;
  // Lifecycle
  status: "draft" | "submitted" | "approved" | "rejected";
  trackingId?: string;
  facilityId?: string;
  rejectionReason?: string;
  hipLinked?: boolean;
  hiuLinked?: boolean;
  hipLinkError?: string;
  hiuLinkError?: string;
  patientDisplayName?: string;
  updatedAt: string;
}

export interface HprProfessionalProfile {
  step: 1 | 2 | 3;
  // Step 1: Personal
  salutation: string;
  lockedName: string;
  lockedKycAddress: string;
  nationality: string;
  languages: string[];
  fatherName?: string;
  motherName?: string;
  communicationAddress?: string;
  photoDataUrl?: string;
  // Step 2: Registration & Qualification
  category: string;
  categoryType: string;
  council: string;
  registrationNumber: string; // Reused from TeamMember.registrationNumber
  registrationDate: string;
  registrationCertName: string;
  degree: string;
  qualificationCountry: string;
  qualificationState: string;
  college: string;
  university: string;
  qualificationYear: string;
  qualificationCertName: string;
  namesDiffer: boolean;
  nameChangeProofName?: string;
  // Step 3: Work
  currentlyWorking: boolean;
  notWorkingReason?: string;
  employmentSector: "Government" | "Private" | "Both";
  govtProofFileName?: string;
  govtProofSizeBytes?: number;
  placeOfWorkFacilityId?: string;
  placeOfWorkFacilityName?: string;
  declarationAgreed: boolean;
  status: "draft" | "submitted" | "verified";
  hprId?: string;
  submittedAt?: string;
  verifiedAt?: string;
  updatedAt: string;
}

export interface MemberHprRecord {
  memberId: string;
  hpid?: string;
  hpidLinkedAt?: string;
  hprId?: string;
  hprStatus: "not_linked" | "hpid_linked" | "draft" | "submitted" | "verified";
  profile?: HprProfessionalProfile;
  updatedAt: string;
}

export type M4SimScenario =
  | "default"
  | "facility_found"
  | "facility_not_found"
  | "facility_already_registered"
  | "facility_approved"
  | "facility_rejected"
  | "link_success"
  | "link_failure"
  | "link_hip_failure"
  | "link_hiu_failure"
  | "wrong_otp"
  | "expired_otp"
  | "hpid_exists"
  | "hpr_submitted"
  | "hpr_verified";

const M4_HFR_KEY = "mantra_abdm_m4_hfr_v1";
const M4_HPR_KEY = "mantra_abdm_m4_hpr_v1";
const M4_SIM_KEY = "mantra_abdm_m4_sim_v1";
export const M4_STORE_EVENT = "mantra-abdm-m4-changed";

const MOCK_HFR_DIRECTORY: HfrDirectoryFacility[] = [
  {
    facilityId: "IN0710001234",
    name: "Mantra Care Eye & Multi-Specialty Clinic",
    ownership: "Private",
    state: "Delhi",
    district: "New Delhi",
    subDistrict: "Connaught Place",
    address: "14 Tolstoy Marg, Connaught Place",
    pincode: "110001",
    systemOfMedicine: "Modern Medicine (Allopathy)",
    facilityType: "Clinic",
    facilitySubtype: "Specialist Clinic",
    operationalStatus: "Functional",
  },
  {
    facilityId: "IN2710005678",
    name: "Mantra Care Mumbai Heart Center",
    ownership: "Private",
    state: "Maharashtra",
    district: "Mumbai",
    subDistrict: "Bandra",
    address: "42 Hill Road, Bandra West",
    pincode: "400050",
    systemOfMedicine: "Modern Medicine (Allopathy)",
    facilityType: "Hospital",
    facilitySubtype: "Multi-Specialty Hospital",
    operationalStatus: "Functional",
  },
  {
    facilityId: "IN2910009012",
    name: "Bengaluru Community Health Clinic",
    ownership: "Government",
    state: "Karnataka",
    district: "Bengaluru Urban",
    subDistrict: "Bengaluru South",
    address: "100 Feet Road, Indiranagar",
    pincode: "560038",
    systemOfMedicine: "Modern Medicine (Allopathy)",
    facilityType: "Clinic",
    facilitySubtype: "General Practice / Polyclinic",
    operationalStatus: "Functional",
  },
];

const memoryStore = new Map<string, string>();

function emitM4Changed() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(M4_STORE_EVENT));
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw =
      typeof localStorage !== "undefined" ? localStorage.getItem(key) : (memoryStore.get(key) ?? null);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T) {
  try {
    const serialized = JSON.stringify(value);
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(key, serialized);
    } else {
      memoryStore.set(key, serialized);
    }
    emitM4Changed();
  } catch {
    // ignore quota errors
  }
}

export function resetM4StoreForTests(): void {
  memoryStore.clear();
  if (typeof localStorage !== "undefined") {
    localStorage.removeItem(M4_HFR_KEY);
    localStorage.removeItem(M4_HPR_KEY);
    localStorage.removeItem(M4_SIM_KEY);
  }
}

export function getM4SimScenario(): M4SimScenario {
  return readJson<M4SimScenario>(M4_SIM_KEY, "default");
}

export function setM4SimScenario(scenario: M4SimScenario): void {
  writeJson(M4_SIM_KEY, scenario);
}

export function isValidPatientDisplayName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length >= 1 && trimmed.length <= 15 && /^[A-Za-z0-9 ]+$/.test(trimmed);
}

export function getAllFacilityRegistrations(orgId: string): Record<string, FacilityRegistrationDraft> {
  const all = readJson<Record<string, Record<string, FacilityRegistrationDraft>>>(M4_HFR_KEY, {});
  return all[orgId] || {};
}

export function getFacilityRegistration(orgId: string, location: string): FacilityRegistrationDraft | null {
  return getAllFacilityRegistrations(orgId)[location] || null;
}

export function saveFacilityRegistrationDraft(
  orgId: string,
  draft: FacilityRegistrationDraft
): FacilityRegistrationDraft {
  const all = readJson<Record<string, Record<string, FacilityRegistrationDraft>>>(M4_HFR_KEY, {});
  const orgMap = { ...(all[orgId] || {}) };
  const next: FacilityRegistrationDraft = {
    ...draft,
    updatedAt: new Date().toISOString(),
  };
  orgMap[draft.location] = next;
  writeJson(M4_HFR_KEY, { ...all, [orgId]: orgMap });
  return next;
}

export function renameFacilityLocationInM4(
  orgId: string,
  oldLocation: string,
  newLocation: string
): void {
  const cleanOld = oldLocation.trim();
  const cleanNew = newLocation.trim();
  if (!cleanOld || !cleanNew || cleanOld === cleanNew) return;
  const all = readJson<Record<string, Record<string, FacilityRegistrationDraft>>>(M4_HFR_KEY, {});
  const orgMap = { ...(all[orgId] || {}) };
  const existing = orgMap[cleanOld];
  if (!existing) return;
  delete orgMap[cleanOld];
  orgMap[cleanNew] = {
    ...existing,
    location: cleanNew,
    updatedAt: new Date().toISOString(),
  };
  writeJson(M4_HFR_KEY, { ...all, [orgId]: orgMap });
}

export function searchHfrFacilities(
  orgId: string,
  query: { facilityId?: string; name?: string; ownership?: string; state?: string; district?: string }
): HfrDirectoryFacility[] {
  const sim = getM4SimScenario();
  if (sim === "facility_not_found") return [];

  const existingRegs = getAllFacilityRegistrations(orgId);
  const existingIds = new Set(
    Object.values(existingRegs)
      .map((r) => r.facilityId)
      .filter(Boolean)
  );

  const fid = (query.facilityId || "").trim().toUpperCase();
  if (fid) {
    if (sim === "facility_already_registered") {
      return [
        {
          ...MOCK_HFR_DIRECTORY[0],
          facilityId: fid,
          alreadyRegisteredInMantra: true,
        },
      ];
    }
    const matched = MOCK_HFR_DIRECTORY.filter((f) => f.facilityId.toUpperCase() === fid);
    if (matched.length > 0) {
      return matched.map((f) => ({ ...f, alreadyRegisteredInMantra: existingIds.has(f.facilityId) }));
    }
    if (sim === "facility_found" && /^IN[A-Z0-9]{10}$/.test(fid)) {
      return [
        {
          ...MOCK_HFR_DIRECTORY[0],
          facilityId: fid,
          alreadyRegisteredInMantra: existingIds.has(fid),
        },
      ];
    }
    return [];
  }

  const nameQ = (query.name || "").trim().toLowerCase();
  const ownQ = (query.ownership || "").trim().toLowerCase();
  const stateQ = (query.state || "").trim().toLowerCase();
  const distQ = (query.district || "").trim().toLowerCase();

  return MOCK_HFR_DIRECTORY.filter((f) => {
    if (nameQ && !f.name.toLowerCase().includes(nameQ)) return false;
    if (ownQ && f.ownership.toLowerCase() !== ownQ) return false;
    if (stateQ && f.state.toLowerCase() !== stateQ) return false;
    if (distQ && f.district.toLowerCase() !== distQ) return false;
    return true;
  }).map((f) => ({
    ...f,
    alreadyRegisteredInMantra: sim === "facility_already_registered" ? true : existingIds.has(f.facilityId),
  }));
}

export function validateFacilityStep(draft: FacilityRegistrationDraft, step: 1 | 2 | 3): string | null {
  if (step === 1) {
    if (!draft.name.trim()) return "Facility name is required.";
    if (!draft.operationalStatus) return "Operational status is required.";
    if (!draft.addressLine1.trim()) return "Address line 1 is required.";
    if (!draft.state) return "State is required.";
    if (!draft.district) return "District is required.";
    if (!draft.subDistrict) return "Sub-district is required.";
    if (!/^\d{6}$/.test(draft.pincode.trim())) return "Valid 6-digit pincode is required.";
    if (!draft.latitude.trim() || !draft.longitude.trim()) return "Latitude and longitude are required.";
    if (draft.operationalStatus === "Functional") {
      if (!draft.workingDays || draft.workingDays.length === 0) {
        return "Working days are required when the facility is functional.";
      }
      if (!draft.openingHours.trim()) {
        return "Opening hours are required when the facility is functional.";
      }
    }
    if (!draft.addressProofType) return "Address proof type is required.";
    if (!draft.addressProofFileName) return "Address proof file is required.";
  }
  if (step === 2) {
    if (!draft.ownership) return "Ownership is required.";
    if (draft.ownership === "Government" && !draft.govSubtype) return "Government subtype is required.";
    if (draft.ownership === "Government" && draft.govSubtype === "Central Government" && !draft.centralSubtype) {
      return "Central Government subtype 2 is required.";
    }
    if (!draft.systemOfMedicine) return "System of medicine is required.";
    if (!draft.facilityType) return "Facility type is required.";
    if (!draft.facilitySubtype) return "Facility subtype is required.";
    if (!draft.serviceTypes || draft.serviceTypes.length === 0) return "Select at least one type of service.";
    if (draft.offersSpecialities && (!draft.specialities || draft.specialities.length === 0)) {
      return "Specialities are required when specialities are offered.";
    }
  }
  if (step === 3) {
    if (!Number.isFinite(draft.totalBeds) || draft.totalBeds < 0) return "Total beds must be 0 or more.";
    if (!Number.isFinite(draft.totalVentilators) || draft.totalVentilators < 0) {
      return "Total ventilators must be 0 or more.";
    }
    if (!draft.declarationAgreed) return "Please accept the declaration before submitting.";
  }
  return null;
}

export function submitFacilityRegistration(
  orgId: string,
  draft: FacilityRegistrationDraft,
  hasLoggedInHpid: boolean
): FacilityRegistrationDraft {
  if (!hasLoggedInHpid) {
    throw new Error("A logged-in user with a linked HPID is required to register a facility.");
  }
  for (const s of [1, 2, 3] as const) {
    const err = validateFacilityStep(draft, s);
    if (err) throw new Error(err);
  }
  const sim = getM4SimScenario();
  const trackingId = draft.trackingId || `HFR-TRK-${Math.floor(100000 + Math.random() * 900000)}`;
  const status: FacilityRegistrationDraft["status"] =
    sim === "facility_approved"
      ? "approved"
      : sim === "facility_rejected"
      ? "rejected"
      : "submitted";

  const facilityId =
    status === "approved"
      ? draft.facilityId || `IN07${Math.floor(10000000 + Math.random() * 89999999)}`
      : draft.facilityId;

  return saveFacilityRegistrationDraft(orgId, {
    ...draft,
    step: 3,
    status,
    trackingId,
    facilityId,
    rejectionReason:
      status === "rejected"
        ? "Simulated ABDM rejection: Address proof image unclear. Please update and resubmit."
        : undefined,
  });
}

export function confirmFoundFacility(
  orgId: string,
  location: string,
  facility: HfrDirectoryFacility
): FacilityRegistrationDraft {
  if (facility.alreadyRegisteredInMantra) {
    throw new Error(`Facility ${facility.facilityId} is already registered in this organization.`);
  }
  return saveFacilityRegistrationDraft(orgId, {
    location,
    step: 3,
    name: facility.name,
    operationalStatus: facility.operationalStatus,
    addressLine1: facility.address,
    state: facility.state,
    district: facility.district,
    subDistrict: facility.subDistrict,
    pincode: facility.pincode,
    latitude: "28.6139",
    longitude: "77.2090",
    workingDays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
    openingHours: "09:00 AM - 06:00 PM",
    addressProofType: "Municipal Registration Certificate",
    addressProofFileName: "verified-hfr-record.pdf",
    ownership: facility.ownership,
    systemOfMedicine: facility.systemOfMedicine,
    facilityType: facility.facilityType,
    facilitySubtype: facility.facilitySubtype,
    serviceTypes: ["Outpatient (OPD)"],
    offersSpecialities: false,
    specialities: [],
    programmeIds: [],
    totalBeds: 10,
    totalVentilators: 0,
    declarationAgreed: true,
    status: "approved",
    facilityId: facility.facilityId,
    patientDisplayName: facility.name.replace(/[^A-Za-z0-9 ]/g, "").slice(0, 15).trim(),
    updatedAt: new Date().toISOString(),
  });
}

export function linkFacilityRole(
  orgId: string,
  location: string,
  role: "HIP" | "HIU",
  patientDisplayName: string
): FacilityRegistrationDraft {
  const existing = getFacilityRegistration(orgId, location);
  if (!existing || existing.status !== "approved" || !existing.facilityId) {
    throw new Error("A verified / approved Facility ID is required before linking.");
  }
  if (!isValidPatientDisplayName(patientDisplayName)) {
    throw new Error("Name shown to patients must be 1–15 characters with letters, numbers, and spaces only.");
  }
  const sim = getM4SimScenario();
  const shouldFail =
    sim === "link_failure" ||
    (sim === "link_hip_failure" && role === "HIP") ||
    (sim === "link_hiu_failure" && role === "HIU");
  if (shouldFail) {
    const errMsg = `ABDM Bridge Error (HFR-1042): Unable to link ${existing.facilityId} as ${role}. Please retry.`;
    saveFacilityRegistrationDraft(orgId, {
      ...existing,
      patientDisplayName: patientDisplayName.trim(),
      hipLinked: role === "HIP" ? false : existing.hipLinked,
      hiuLinked: role === "HIU" ? false : existing.hiuLinked,
      hipLinkError: role === "HIP" ? errMsg : existing.hipLinkError,
      hiuLinkError: role === "HIU" ? errMsg : existing.hiuLinkError,
    });
    throw new Error(errMsg);
  }
  return saveFacilityRegistrationDraft(orgId, {
    ...existing,
    patientDisplayName: patientDisplayName.trim(),
    hipLinked: role === "HIP" ? true : existing.hipLinked,
    hiuLinked: role === "HIU" ? true : existing.hiuLinked,
    hipLinkError: role === "HIP" ? undefined : existing.hipLinkError,
    hiuLinkError: role === "HIU" ? undefined : existing.hiuLinkError,
  });
}

export function linkBothFacilityRoles(
  orgId: string,
  location: string,
  patientDisplayName: string
): { draft: FacilityRegistrationDraft; hipError?: string; hiuError?: string } {
  let hipError: string | undefined;
  let hiuError: string | undefined;
  try {
    linkFacilityRole(orgId, location, "HIP", patientDisplayName);
  } catch (e: any) {
    hipError = e?.message || "Failed to link as HIP.";
  }
  try {
    linkFacilityRole(orgId, location, "HIU", patientDisplayName);
  } catch (e: any) {
    hiuError = e?.message || "Failed to link as HIU.";
  }
  const latest = getFacilityRegistration(orgId, location)!;
  return { draft: latest, hipError, hiuError };
}

export function getCenterStatuses(reg: FacilityRegistrationDraft | null): CenterM4Status[] {
  if (!reg) return ["HFR not linked"];
  const list: CenterM4Status[] = [];
  if (reg.hipLinked) list.push("HIP linked");
  if (reg.hiuLinked) list.push("HIU linked");
  if (list.length > 0) return list;
  if (reg.status === "draft") return ["Registration draft"];
  if (reg.status === "submitted") return ["Submitted"];
  if (reg.status === "rejected") return ["Rejected"];
  if (reg.status === "approved" && reg.facilityId) return ["HFR not linked"];
  return ["HFR not linked"];
}

// ── HPR (Healthcare Professionals Registry) ──

export function getMemberHprRecord(orgId: string, memberId: string): MemberHprRecord | null {
  const all = readJson<Record<string, Record<string, MemberHprRecord>>>(M4_HPR_KEY, {});
  return all[orgId]?.[memberId] || null;
}

export function getAllMemberHprRecords(orgId: string): Record<string, MemberHprRecord> {
  const all = readJson<Record<string, Record<string, MemberHprRecord>>>(M4_HPR_KEY, {});
  return all[orgId] || {};
}

/** Single feature flag controlling admin-assisted HPR flow for another team member. */
export const ENABLE_ADMIN_ASSISTED_HPR = true;

export function isAdminAssistedHprEnabled(): boolean {
  try {
    const override =
      typeof window !== "undefined"
        ? window.localStorage?.getItem("mantra_abdm_admin_assisted_hpr")
        : null;
    if (override === "false") return false;
    if (override === "true") return true;
  } catch {
    // ignore
  }
  return ENABLE_ADMIN_ASSISTED_HPR;
}

export function formatHprStatusLabel(status?: string): string {
  if (!status || status === "not_linked") return "Not linked";
  if (status === "hpid_linked") return "HPID linked";
  if (status === "draft") return "Draft";
  if (status === "submitted") return "Submitted";
  if (status === "verified") return "Verified";
  return status.replace(/_/g, " ");
}

export const M4_HPR_EVENT = "mantra_abdm_m4_hpr_updated";

function emitM4Hpr() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(M4_HPR_EVENT));
  }
}

export function saveMemberHprRecord(orgId: string, record: MemberHprRecord): MemberHprRecord {
  const all = readJson<Record<string, Record<string, MemberHprRecord>>>(M4_HPR_KEY, {});
  const orgMap = { ...(all[orgId] || {}) };
  const next: MemberHprRecord = {
    ...record,
    updatedAt: new Date().toISOString(),
  };
  orgMap[record.memberId] = next;
  writeJson(M4_HPR_KEY, { ...all, [orgId]: orgMap });
  emitM4Hpr();
  return next;
}

export function deleteMemberHprRecord(orgId: string, memberId: string): void {
  const all = readJson<Record<string, Record<string, MemberHprRecord>>>(M4_HPR_KEY, {});
  const orgMap = { ...(all[orgId] || {}) };
  delete orgMap[memberId];
  writeJson(M4_HPR_KEY, { ...all, [orgId]: orgMap });
  emitM4Hpr();
}

export function isHprProfileEligible(category?: string): boolean {
  return Boolean(category && M4_HPR_ELIGIBLE_CATEGORIES.has(category));
}

export function requestHpidOtp(aadhaar: string, captcha: string, consentAgreed: boolean): { txnId: string } {
  if (!consentAgreed) throw new Error("Consent is required before requesting Aadhaar OTP.");
  if (!/^\d{12}$/.test(aadhaar.replace(/\s+/g, ""))) {
    throw new Error("Enter a valid 12-digit Aadhaar number.");
  }
  if (!captcha.trim()) throw new Error("Please enter the captcha.");
  const sim = getM4SimScenario();
  if (sim === "hpid_exists") {
    throw new Error("An HPID already exists for this Aadhaar. Use 'Link existing HPID' instead.");
  }
  // Aadhaar is intentionally never stored or logged.
  return { txnId: `hpid-txn-${Date.now()}` };
}

export function verifyHpidOtpAndCreate(
  orgId: string,
  memberId: string,
  txnId: string,
  otp: string,
  mobile: string,
  memberName: string
): MemberHprRecord {
  if (!txnId) throw new Error("Invalid OTP session.");
  const sim = getM4SimScenario();
  if (sim === "wrong_otp") throw new Error("Incorrect OTP. Please try again.");
  if (sim === "expired_otp") throw new Error("OTP expired. Please request a new OTP.");
  if (!/^\d{6}$/.test(otp.trim())) throw new Error("Enter a 6-digit OTP.");
  if (!/^\d{10}$/.test(mobile.replace(/\D/g, "").slice(-10))) {
    throw new Error("Enter a valid 10-digit mobile number.");
  }
  // OTP is intentionally never stored or logged.
  const slug = memberName.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) || "provider";
  const hpid = `${slug}.${Math.floor(1000 + Math.random() * 9000)}@hpr.abdm`;
  const existing = getMemberHprRecord(orgId, memberId);
  return saveMemberHprRecord(orgId, {
    memberId,
    hpid,
    hpidLinkedAt: new Date().toISOString(),
    hprId: existing?.hprId,
    hprStatus: existing?.profile?.status === "verified" ? "verified" : existing?.profile?.status === "submitted" ? "submitted" : "hpid_linked",
    profile: existing?.profile
      ? {
          ...existing.profile,
          lockedName: memberName,
          lockedKycAddress: existing.profile.lockedKycAddress || "Verified via Aadhaar eKYC",
        }
      : undefined,
    updatedAt: new Date().toISOString(),
  });
}

export function linkExistingHpid(
  orgId: string,
  memberId: string,
  hpid: string,
  memberName: string
): MemberHprRecord {
  const clean = hpid.trim();
  if (!clean || !clean.includes("@")) {
    throw new Error("Enter a valid HPID (e.g., dr.sharma@hpr.abdm).");
  }
  const existing = getMemberHprRecord(orgId, memberId);
  return saveMemberHprRecord(orgId, {
    memberId,
    hpid: clean,
    hpidLinkedAt: new Date().toISOString(),
    hprId: existing?.hprId,
    hprStatus: existing?.profile?.status === "verified" ? "verified" : existing?.profile?.status === "submitted" ? "submitted" : "hpid_linked",
    profile: existing?.profile
      ? {
          ...existing.profile,
          lockedName: memberName,
          lockedKycAddress: existing.profile.lockedKycAddress || "Verified via Aadhaar eKYC",
        }
      : undefined,
    updatedAt: new Date().toISOString(),
  });
}

export function validateHprProfileStep(profile: HprProfessionalProfile, step: 1 | 2 | 3): string | null {
  if (step === 1) {
    if (!profile.salutation) return "Salutation is required.";
    if (!profile.nationality) return "Nationality is required.";
    if (!profile.languages || profile.languages.length === 0) return "Select at least one language.";
  }
  if (step === 2) {
    if (!profile.category) return "Category is required.";
    if (!profile.categoryType) return "Category type is required.";
    if (!profile.council) return "Registration council is required.";
    if (!profile.registrationNumber.trim()) return "Professional registration number is required.";
    if (!profile.registrationDate) return "Registration date is required.";
    if (!profile.registrationCertName) return "Registration certificate is required.";
    if (!profile.degree) return "Qualification degree is required.";
    if (!profile.college) return "College is required.";
    if (!profile.university) return "University is required.";
    if (!profile.qualificationYear) return "Qualification year is required.";
    if (!profile.qualificationCertName) return "Qualification certificate is required.";
    if (profile.namesDiffer && !profile.nameChangeProofName) {
      return "Name-change proof is required when names differ.";
    }
  }
  if (step === 3) {
    if (!profile.currentlyWorking && !profile.notWorkingReason) {
      return "Please provide a reason when not currently working.";
    }
    if (profile.currentlyWorking && !profile.placeOfWorkFacilityId) {
      return "Please search and select a place of work from HFR.";
    }
    if (profile.employmentSector === "Government" || profile.employmentSector === "Both") {
      if (!profile.govtProofFileName) {
        return "Government employment proof is required for Government / Both.";
      }
      if (profile.govtProofSizeBytes && profile.govtProofSizeBytes > 5 * 1024 * 1024) {
        return "Government proof file must be 5 MB or smaller.";
      }
    }
    if (!profile.declarationAgreed) return "Please accept the declaration before submitting.";
  }
  return null;
}

export function submitHprProfessionalProfile(
  orgId: string,
  memberId: string,
  profile: HprProfessionalProfile,
  isSelf: boolean
): MemberHprRecord {
  if (!isSelf) {
    throw new Error("Only the team member can enter or submit their own HPR professional details.");
  }
  const existing = getMemberHprRecord(orgId, memberId);
  if (!existing?.hpid) {
    throw new Error("Link or create an HPID before submitting your HPR profile.");
  }
  for (const s of [1, 2, 3] as const) {
    const err = validateHprProfileStep(profile, s);
    if (err) throw new Error(err);
  }
  const sim = getM4SimScenario();
  const status: HprProfessionalProfile["status"] = sim === "hpr_verified" ? "verified" : "submitted";
  const hprId = status === "verified" ? existing.hprId || `HPR-${Math.floor(10000000 + Math.random() * 89999999)}` : existing.hprId;

  return saveMemberHprRecord(orgId, {
    ...existing,
    memberId,
    hprId,
    hprStatus: status,
    profile: {
      ...profile,
      status,
      hprId,
      submittedAt: profile.submittedAt || new Date().toISOString(),
      verifiedAt: status === "verified" ? new Date().toISOString() : undefined,
      updatedAt: new Date().toISOString(),
    },
    updatedAt: new Date().toISOString(),
  });
}
