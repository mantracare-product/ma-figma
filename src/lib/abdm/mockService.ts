/**
 * Mock ABDM. Settings, links, consents, audit and the queue persist in the
 * given storage. OTP transactions live in memory only, and keep neither the
 * Aadhaar number nor the OTP.
 */
import type { AbdmGateway } from "./gateway";
import * as m4 from "./m4Registry";
import { createEncounter } from "../encountersStore";
import { appointmentService } from "../appointmentService";
import { getStoredClients, saveStoredClients } from "../clientsStore";
import { addProcessCallLog } from "../processLogsStore";
import { getStoredProcesses } from "../useProcessStore";
import { resolveAppointmentForScan } from "./m2Linking";
import {
  processPatientShare,
  resolveShareMatch,
  type ShareVisitRecord,
} from "./shareProcessor";
import {
  AbdmError,
  type AbdmAuditEvent,
  type AbdmConsent,
  type AbdmCounter,
  type AbdmErrorKind,
  type AbdmFacilityStatus,
  type AbdmOrgSettings,
  type AbdmWorkflowRule,
  type AbhaLink,
  type AbhaMethod,
  type AbhaProfile,
  type OtpChallenge,
  type PatientDirectory,
  type QueueToken,
  type VerifyMethod,
} from "./types";
import {
  SAMPLE_PROFILES,
  TEST_AADHAAR,
  TEST_AADHAAR_MOBILE,
  TEST_ADDRESS_TAKEN,
  TEST_ADDRESS_UNAVAILABLE,
  TEST_MOBILE_NO_ABHA,
  TEST_MOBILE_UNAVAILABLE,
  TEST_NUMBER_UNAVAILABLE,
  TEST_OTP,
} from "./sampleData";

export const ABDM_STORAGE_KEY = "mantra_abdm_mock_v1";

interface OrgData {
  settings: AbdmOrgSettings;
  hipIds: Record<string, string>;
  facilityMeta?: Record<
    string,
    {
      displayName?: string;
      workflowId?: string;
      workflowRules?: AbdmWorkflowRule[];
      status?: AbdmFacilityStatus;
      locationId?: string;
      locationAliases?: string[];
    }
  >;
  counters: AbdmCounter[];
  links: AbhaLink[];
  consents: AbdmConsent[];
  audit: AbdmAuditEvent[];
  unlinkRequests: { patientId: string; reason: string; actor: string; at: string }[];
  queue: QueueToken[];
  visits?: ShareVisitRecord[];
}

interface Transaction {
  orgId: string;
  kind: "enrol" | "verify";
  stage: "aadhaar_otp" | "mobile_otp" | "verified" | "login_otp" | "update_otp";
  patientId?: string;
  pendingMobile?: string;
  resends: number;
  maskedMobile: string;
  isNew: boolean;
  profiles: AbhaProfile[];
}

export interface MockStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface MockOptions {
  storage: MockStorage;
  patients: PatientDirectory;
  now?: () => Date;
}

const emptyOrg = (): OrgData => ({
  settings: { allowedByPlatform: false, enabled: false, environment: "sandbox" },
  hipIds: {},
  counters: [],
  links: [],
  consents: [],
  audit: [],
  unlinkRequests: [],
  queue: [],
  visits: [],
});

const digits = (v: string) => (v || "").replace(/\D/g, "");
const last10 = (v: string) => digits(v).slice(-10);
const normName = (v: string) => (v || "").toLowerCase().replace(/\s+/g, " ").trim();
const mask = (mobile: string) => `*******${last10(mobile).slice(-3)}`;
const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

let sequence = 0;
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(sequence++).toString(36)}`;

function fail(kind: AbdmErrorKind, message: string, linkedPatientId?: string): never {
  throw new AbdmError(kind, message, newId("mock-req"), linkedPatientId);
}

const unavailable = () =>
  fail("unavailable", "No reply from ABDM yet. You can retry, or register the patient without ABHA.");

/** Mock OTPs: 888888 is expired, 000000 and 999999 are wrong, any other six digits are right. */
export const EXPIRED_TEST_OTP = "888888";

const requireOtp = (otp: string) => {
  const clean = String(otp || "").trim();
  if (clean === EXPIRED_TEST_OTP) {
    fail("otp_expired", "OTP has expired. Please request a new OTP.");
  }
  if (!/^\d{6}$/.test(clean) || clean === "999999" || clean === "000000") {
    fail("wrong_otp", "Invalid OTP. Please enter the correct OTP.");
  }
};

/** ABHA address rules: 8 to 18 characters, letters and digits, at most one dot and one underscore, not first or last. */
export const isValidAbhaAddress = (value: string): boolean => {
  const v = value.trim().toLowerCase();
  if (!v.endsWith("@abdm")) return false;
  const local = v.slice(0, -5);
  return (
    local.length >= 8 &&
    local.length <= 18 &&
    /^[a-z0-9._]+$/.test(local) &&
    (local.match(/\./g) || []).length <= 1 &&
    (local.match(/_/g) || []).length <= 1 &&
    !/^[._]/.test(local) &&
    !/[._]$/.test(local)
  );
};

/** A profile for any other test input, stable for the same seed. */
function generatedProfile(seed: string, mobile = TEST_AADHAAR_MOBILE): AbhaProfile {
  const tail = seed.padStart(4, "0").slice(-4);
  return {
    ...SAMPLE_PROFILES[0],
    abhaNumber: `91-1111-1111-${tail}`,
    abhaAddress: `test.${tail}@abdm`,
    name: `Test Person ${tail}`,
    mobile,
  };
}

export function createMockAbdmService({ storage, patients, now = () => new Date() }: MockOptions): AbdmGateway {
  const listeners = new Set<() => void>();
  const transactions = new Map<string, Transaction>();

  const readAll = (): Record<string, OrgData> => {
    try {
      return JSON.parse(storage.getItem(ABDM_STORAGE_KEY) || "{}");
    } catch {
      return {};
    }
  };
  const read = (orgId: string): OrgData => ({ ...emptyOrg(), ...readAll()[orgId] });
  const write = <T>(orgId: string, change: (data: OrgData) => T): T => {
    const all = readAll();
    const data = { ...emptyOrg(), ...all[orgId] };
    const result = change(data);
    all[orgId] = data;
    storage.setItem(ABDM_STORAGE_KEY, JSON.stringify(all));
    listeners.forEach((listener) => listener());
    return result;
  };

  const audit = (data: OrgData, actor: string, action: string, patientId?: string, result: AbdmAuditEvent["result"] = "ok") => {
    data.audit.push({ id: newId("aud"), actor, action, patientId, at: now().toISOString(), result });
  };

  const requireOn = (orgId: string) => {
    const { settings } = read(orgId);
    if (!settings.enabled) fail("not_enabled", "ABDM is not switched on for this organization.");
  };

  const txn = (orgId: string, txnId: string, stage: Transaction["stage"]): Transaction => {
    const found = transactions.get(txnId);
    if (!found || found.orgId !== orgId || found.stage !== stage) {
      fail("invalid_input", "This request has expired. Start again.");
    }
    return found;
  };

  const challenge = (txnId: string, t: Transaction): OtpChallenge => ({
    txnId,
    maskedMobile: t.maskedMobile,
    resendsUsed: t.resends,
  });

  const open = (t: Omit<Transaction, "resends">): OtpChallenge => {
    const txnId = newId("txn");
    const full = { ...t, resends: 0 };
    transactions.set(txnId, full);
    return challenge(txnId, full);
  };

  /** Checks a test Aadhaar and returns only what it means, never the number. */
  const aadhaarOutcome = (aadhaar: string, forVerify = false): { profile: AbhaProfile; isNew: boolean } => {
    const value = digits(aadhaar);
    if (value.length !== 12 || !value.startsWith("1")) {
      fail("invalid_input", "Aadhaar Number is not valid");
    }
    if (value === TEST_AADHAAR.unavailable) unavailable();
    if (value === TEST_AADHAAR.noMobile) {
      fail("no_mobile", "No mobile number is linked to this Aadhaar. Update it at an Aadhaar centre.");
    }
    if (forVerify && value === TEST_AADHAAR.verifyNoAbha) {
      fail("no_abha", "NO ABHA user registered with this Aadhaar Number");
    }
    if (value === TEST_AADHAAR.newAccount) return { profile: { ...SAMPLE_PROFILES[0] }, isNew: true };
    if (value === TEST_AADHAAR.alreadyExists) return { profile: { ...SAMPLE_PROFILES[1] }, isNew: false };
    return { profile: generatedProfile(value.slice(-4)), isNew: true };
  };

  const profilesFor = (method: VerifyMethod, value: string): AbhaProfile[] => {
    if (method === "aadhaar") return [aadhaarOutcome(value, true).profile];
    if (method === "number") {
      const d = digits(value);
      if (d.length !== 14) fail("invalid_input", "Enter the 14 digit ABHA number.");
      if (d === digits(TEST_NUMBER_UNAVAILABLE)) unavailable();
      const known = SAMPLE_PROFILES.find((p) => digits(p.abhaNumber) === d);
      const formatted = `${d.slice(0, 2)}-${d.slice(2, 6)}-${d.slice(6, 10)}-${d.slice(10)}`;
      return [known ? { ...known } : { ...generatedProfile(d.length ? d.slice(-4) : "0001"), abhaNumber: formatted }];
    }
    if (method === "address") {
      const a = value.trim().toLowerCase();
      if (!/^[a-z0-9._]+@[a-z]+$/.test(a)) fail("invalid_input", "Enter an ABHA address such as name@abdm.");
      if (a === TEST_ADDRESS_UNAVAILABLE) unavailable();
      const known = SAMPLE_PROFILES.find((p) => p.abhaAddress === a);
      return [known ? { ...known } : { ...generatedProfile(a.length.toString()), abhaAddress: a }];
    }
    const mobile = last10(value);
    if (mobile.length !== 10 || !/^[6-9]\d{9}$/.test(mobile)) {
      fail("invalid_input", "Please enter a valid mobile number.");
    }
    if (mobile === TEST_MOBILE_UNAVAILABLE) unavailable();
    if (mobile === TEST_MOBILE_NO_ABHA) {
      fail("no_abha", "ABHA details not found. We did not find any ABHA number linked to this mobile number. Please use an ABHA-linked mobile number.");
    }
    return SAMPLE_PROFILES.map((p) => ({ ...p, mobile }));
  };

  const linkIn = (
    data: OrgData,
    patientId: string,
    profile: AbhaProfile,
    method: AbhaMethod,
    actor: string,
    replaced?: Record<string, string>
  ): AbhaLink => {
    const taken = data.links.find((l) => l.abhaNumber === profile.abhaNumber && l.patientId !== patientId);
    if (taken) {
      fail("already_linked", `This ABHA profile is already linked to HMIS Beneficiary ID ${taken.patientId}`, taken.patientId);
    }
    const existing = data.links.find((l) => l.patientId === patientId);
    if (existing && existing.abhaNumber !== profile.abhaNumber) {
      fail("already_linked", "This patient already has a different ABHA linked.", patientId);
    }
    const link: AbhaLink = {
      patientId,
      abhaNumber: profile.abhaNumber,
      addresses: Array.from(new Set([...(existing?.addresses ?? []), profile.abhaAddress])),
      preferredAddress: profile.abhaAddress,
      method,
      verifiedAt: now().toISOString(),
      verifiedBy: actor,
      profile,
    };
    data.links = [...data.links.filter((l) => l.patientId !== patientId), link];
    audit(data, actor, `abha.link.${method}`, patientId);
    if (replaced && Object.keys(replaced).length) data.audit[data.audit.length - 1].replaced = replaced;
    return link;
  };

  const service: AbdmGateway = {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    async getSettings(orgId) {
      return read(orgId).settings;
    },

    async setPlatformAllowed(orgId, allowed) {
      write(orgId, (data) => {
        data.settings.allowedByPlatform = allowed;
        if (!allowed) data.settings.enabled = false;
        audit(data, "platform-admin", allowed ? "abdm.allow" : "abdm.disallow");
      });
    },

    async setEnabled(orgId, enabled, actor) {
      write(orgId, (data) => {
        data.settings = {
          ...data.settings,
          allowedByPlatform: enabled ? true : data.settings.allowedByPlatform,
          enabled,
          enabledBy: enabled ? actor : undefined,
          enabledAt: enabled ? now().toISOString() : undefined,
        };
        audit(data, actor, enabled ? "abdm.on" : "abdm.off");
      });
    },

    async checkConnection(orgId) {
      requireOn(orgId);
      return { ok: true, message: "Mock connection succeeded. No call was made to ABDM." };
    },

    async listFacilities(orgId) {
      const data = read(orgId);
      const meta = data.facilityMeta ?? {};
      const locations = Array.from(new Set([...Object.keys(data.hipIds), ...Object.keys(meta)]));
      return locations.map((location) => {
        const hipId = data.hipIds[location] ?? "";
        const m = meta[location];
        const status: AbdmFacilityStatus = m?.status ?? (hipId ? "id_saved" : "not_set");
        const wfId = m?.workflowId ?? "";
        const wfRules = m?.workflowRules ?? (wfId ? [{ processId: wfId, stageId: "" }] : []);
        return {
          location,
          locationId: m?.locationId,
          locationAliases: m?.locationAliases,
          hipId,
          displayName: m?.displayName ?? "",
          workflowId: wfId,
          workflowRules: wfRules,
          status,
          registered: !!hipId,
        };
      });
    },

    async saveFacility(orgId, location, hipId, displayName, status, workflowId, workflowRules, locationId) {
      const value = hipId.trim();
      if (value && !/^[A-Za-z0-9_-]{3,32}$/.test(value)) {
        fail("invalid_input", "HFR facility ID uses 3 to 32 letters and digits.");
      }
      const cleanDisplay = (displayName ?? "").trim();
      if (cleanDisplay && !/^[A-Za-z0-9 ]{1,15}$/.test(cleanDisplay)) {
        fail("invalid_input", "Name shown to patients must be at most 15 characters with no special characters.");
      }
      write(orgId, (data) => {
        data.hipIds[location] = value;
        data.facilityMeta = data.facilityMeta ?? {};
        const prev = data.facilityMeta[location] ?? {};
        const nextStatus: AbdmFacilityStatus =
          status ?? (value ? (prev.status === "linked" ? "linked" : "id_saved") : "not_set");
        const resolvedRules = workflowRules !== undefined ? workflowRules : prev.workflowRules;
        const resolvedWfId =
          workflowId !== undefined
            ? workflowId
            : resolvedRules?.[0]?.processId ?? prev.workflowId ?? "";
        data.facilityMeta[location] = {
          displayName: displayName !== undefined ? cleanDisplay : prev.displayName ?? "",
          workflowId: resolvedWfId,
          workflowRules: resolvedRules,
          status: nextStatus,
          locationId: locationId ?? prev.locationId,
          locationAliases: prev.locationAliases,
        };
      });
    },

    async renameLocation(orgId, oldName, newName) {
      const from = oldName.trim();
      const to = newName.trim();
      if (!from || !to || from === to) return;

      write(orgId, (data) => {
        if (from in data.hipIds) {
          data.hipIds[to] = data.hipIds[from];
          delete data.hipIds[from];
        }
        data.facilityMeta = data.facilityMeta ?? {};
        if (data.facilityMeta[from]) {
          const prev = data.facilityMeta[from];
          const aliases = Array.from(new Set([...(prev.locationAliases ?? []), from])).filter(
            (a) => a !== to
          );
          data.facilityMeta[to] = { ...prev, locationAliases: aliases };
          delete data.facilityMeta[from];
        }
        data.counters = data.counters.map((c) =>
          c.location === from ? { ...c, location: to } : c
        );
        data.queue = data.queue.map((t) =>
          t.location === from ? { ...t, location: to } : t
        );
        if (data.visits) {
          data.visits = data.visits.map((v) =>
            v.location === from ? { ...v, location: to } : v
          );
        }
      });

      m4.renameFacilityLocationInM4(orgId, from, to);

      if (typeof window !== "undefined") {
        try {
          const appts = appointmentService.getAppointments();
          for (const a of appts) {
            if (a.location === from) {
              appointmentService.updateAppointment(String(a.id), { location: to } as any);
            }
          }
        } catch {
          // best-effort sync
        }
      }
    },

    async listCounters(orgId) {
      return read(orgId).counters;
    },

    async addCounter(orgId, counter) {
      if (!/^[A-Za-z0-9]{1,20}$/.test(counter.code)) fail("invalid_input", "Counter ID uses 1 to 20 letters and digits.");
      const existingIdx = read(orgId).counters.findIndex(
        (c) => c.location === counter.location && c.code === counter.code
      );
      if (existingIdx >= 0) {
        if (counter.workflowId !== undefined) {
          write(orgId, (data) => {
            data.counters[existingIdx] = {
              ...data.counters[existingIdx],
              name: counter.name.trim() || counter.code,
              workflowId: counter.workflowId,
            };
          });
          return;
        }
        fail("invalid_input", "That counter ID is already used at this location.");
      }
      write(orgId, (data) => {
        data.counters.push({
          code: counter.code,
          name: counter.name.trim() || counter.code,
          location: counter.location,
          ...(counter.workflowId ? { workflowId: counter.workflowId } : {}),
          ...(counter.workflowRules?.length ? { workflowRules: counter.workflowRules } : {}),
        });
      });
    },

    async updateCounter(orgId, location, previousCode, counter) {
      if (!/^[A-Za-z0-9]{1,20}$/.test(counter.code)) {
        fail("invalid_input", "Counter ID uses 1 to 20 letters and digits.");
      }
      write(orgId, (data) => {
        const duplicate = data.counters.some(
          (c) =>
            c.location === location &&
            c.code.toLowerCase() === counter.code.toLowerCase() &&
            c.code !== previousCode
        );
        if (duplicate) fail("invalid_input", "That counter ID is already used at this location.");
        data.counters = data.counters.map((c) =>
          c.location === location && c.code === previousCode
            ? {
                code: counter.code,
                name: counter.name.trim() || counter.code,
                location,
                ...(counter.workflowId ? { workflowId: counter.workflowId } : {}),
                ...(counter.workflowRules?.length ? { workflowRules: counter.workflowRules } : {}),
              }
            : c
        );
      });
    },

    async deleteCounter(orgId, location, code) {
      write(orgId, (data) => {
        data.counters = data.counters.filter(
          (c) => !(c.location === location && c.code === code)
        );
      });
    },

    async recordConsent(orgId, input) {
      requireOn(orgId);
      const consent: AbdmConsent = {
        purpose: "enrolment",
        ...input,
        id: newId("con"),
        code: "abha-enrollment",
        version: "1.4",
        language: "en",
        at: now().toISOString(),
      };
      write(orgId, (data) => {
        data.consents.push(consent);
        audit(data, input.staffName, "abha.consent", undefined, input.agreed ? "ok" : "declined");
      });
      return consent;
    },

    async linkConsent(orgId, consentId, patientId) {
      write(orgId, (data) => {
        const consent = data.consents.find((c) => c.id === consentId);
        if (!consent || consent.patientId) return;
        consent.patientId = patientId;
        const entry = data.audit.find(
          (a) => a.action === "abha.consent" && !a.patientId && a.at === consent.at
        );
        if (entry) entry.patientId = patientId;
      });
    },

    async requestEnrolOtp(orgId, consentId, aadhaar) {
      requireOn(orgId);
      if (!read(orgId).consents.some((c) => c.id === consentId && c.agreed)) {
        fail("invalid_input", "Record the patient's consent first.");
      }
      const { profile, isNew } = aadhaarOutcome(aadhaar);
      return open({ orgId, kind: "enrol", stage: "aadhaar_otp", maskedMobile: mask(profile.mobile), isNew, profiles: [profile] });
    },

    async verifyEnrolOtp(orgId, txnId, otp) {
      const t = txn(orgId, txnId, "aadhaar_otp");
      requireOtp(otp);
      t.stage = "verified";
      return { profile: t.profiles[0], isNew: t.isNew };
    },

    async setEnrolMobile(orgId, txnId, mobile) {
      const t = transactions.get(txnId);
      if (!t || t.orgId !== orgId || (t.stage !== "verified" && t.stage !== "mobile_otp")) {
        fail("invalid_input", "This request has expired. Start again.");
      }
      const chosen = last10(mobile);
      if (chosen.length !== 10) fail("invalid_input", "Enter a 10 digit mobile number.");
      if (chosen !== last10(t.profiles[0].mobile)) {
        t.stage = "mobile_otp";
        t.resends = 0;
        t.pendingMobile = chosen;
        t.maskedMobile = mask(chosen);
        return { status: "mobile_otp_required", challenge: challenge(txnId, t) };
      }
      t.stage = "verified";
      return { status: "done", profile: t.profiles[0] };
    },

    async verifyEnrolMobileOtp(orgId, txnId, otp) {
      const t = txn(orgId, txnId, "mobile_otp");
      requireOtp(otp);
      t.stage = "verified";
      t.profiles = [{ ...t.profiles[0], mobile: t.pendingMobile ?? t.profiles[0].mobile }];
      return t.profiles[0];
    },

    async getCard(orgId, profile) {
      requireOn(orgId);
      const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const lines = [
        "SAMPLE - PROTOTYPE - NOT A REAL ABHA CARD",
        profile.name,
        `ABHA number: ${profile.abhaNumber}`,
        `ABHA address: ${profile.abhaAddress}`,
        `Date of birth: ${profile.dateOfBirth}`,
      ];
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="220" font-family="sans-serif">' +
        '<rect width="418" height="218" x="1" y="1" rx="14" fill="white" stroke="black"/>' +
        lines.map((l, i) => `<text x="20" y="${40 + i * 36}" font-size="${i ? 16 : 13}">${esc(l)}</text>`).join("") +
        "</svg>";
      return { fileName: "abha-card-sample.svg", dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` };
    },

    async requestMobileUpdateOtp(orgId, patientId, mobile) {
      requireOn(orgId);
      const link = read(orgId).links.find((l) => l.patientId === patientId);
      if (!link) fail("invalid_input", "No ABHA is linked to this record.");
      if (link.method === "address") {
        fail("invalid_input", "The ABHA mobile can be updated only after verification by ABHA number.");
      }
      const chosen = last10(mobile);
      if (chosen.length !== 10) fail("invalid_input", "Enter a 10 digit mobile number.");
      return open({
        orgId,
        kind: "verify",
        stage: "update_otp",
        maskedMobile: mask(chosen),
        isNew: false,
        patientId,
        profiles: [{ ...link.profile, mobile: chosen }],
      });
    },

    async confirmMobileUpdate(orgId, txnId, otp, actor) {
      const t = txn(orgId, txnId, "update_otp");
      requireOtp(otp);
      t.stage = "verified";
      write(orgId, (data) => {
        const link = data.links.find((l) => l.patientId === t.patientId);
        if (link) link.profile = t.profiles[0];
        audit(data, actor, "abha.mobile_updated", t.patientId);
      });
    },

    async suggestAddresses(orgId, txnId) {
      const profile = txn(orgId, txnId, "verified").profiles[0];
      const clean = (v: string) => v.replace(/[^a-z0-9]/g, "");
      const [first = "abha", second = "user"] = normName(profile.name).split(" ").map(clean);
      const year = profile.dateOfBirth.slice(0, 4);
      const yy = year.slice(2);
      const candidates = [
        `${first}.${second}`,
        `${first}${year}`,
        `${second}.${first}`,
        `${first}${second}${yy}`,
        `${first}.${second}${yy}`,
        `${first}${year}${second}`,
      ].map((c) => `${c}@abdm`);
      const valid = Array.from(new Set(candidates.filter(isValidAbhaAddress)));
      // Very short names: pad with the year so there are always three valid choices.
      for (let i = 0; valid.length < 3 && i < 20; i++) {
        const padded = `${first}${second}${year}${i || ""}`.slice(0, 18) + "@abdm";
        if (isValidAbhaAddress(padded) && !valid.includes(padded)) valid.push(padded);
      }
      return valid.slice(0, 3);
    },

    async createAddress(orgId, txnId, address) {
      const t = txn(orgId, txnId, "verified");
      const value = address.trim().toLowerCase();
      // Reserved test addresses: `taken@abdm` (for direct calls) and `already.taken@abdm` (long enough to type in the screen).
      if (value === TEST_ADDRESS_TAKEN || value === "already.taken@abdm") {
        fail("address_taken", "ABHA address already exists.");
      }
      if (!isValidAbhaAddress(value)) {
        fail("invalid_input", "Use 8 to 18 letters or digits before @abdm, with at most one dot and one underscore, not at the start or end.");
      }
      t.profiles = [{ ...t.profiles[0], abhaAddress: value }];
      return t.profiles[0];
    },

    async searchByAddress(orgId, address) {
      requireOn(orgId);
      const a = address.trim().toLowerCase();
      if (!/^[a-z0-9._]+@[a-z]+$/.test(a)) {
        fail("invalid_input", "Enter an ABHA address such as name@abdm.");
      }
      if (a === TEST_ADDRESS_UNAVAILABLE) unavailable();
      return { address: a, authMethods: ["aadhaar", "abha"] };
    },

    async searchByMobile(orgId, mobile) {
      requireOn(orgId);
      return profilesFor("mobile", mobile);
    },

    async requestMobileProfileOtp(orgId, profile, _channel) {
      requireOn(orgId);
      return open({
        orgId,
        kind: "verify",
        stage: "login_otp",
        maskedMobile: mask(profile.mobile),
        isNew: false,
        profiles: [profile],
      });
    },

    async requestVerifyOtp(orgId, method, value, _channel, consentId) {
      requireOn(orgId);
      if (consentId && !read(orgId).consents.some((c) => c.id === consentId && c.agreed)) {
        fail("invalid_input", "Record the patient's consent first.");
      }
      const profiles = profilesFor(method, value);
      return open({ orgId, kind: "verify", stage: "login_otp", maskedMobile: mask(profiles[0].mobile), isNew: false, profiles });
    },

    async verifyOtp(orgId, txnId, otp) {
      const t = txn(orgId, txnId, "login_otp");
      requireOtp(otp);
      t.stage = "verified";
      return t.profiles;
    },

    async resendOtp(orgId, txnId) {
      const t = transactions.get(txnId);
      if (!t || t.orgId !== orgId || t.stage === "verified") fail("invalid_input", "This request has expired. Start again.");
      if (t.resends >= 2) fail("resend_limit", "Maximum OTP resend attempts reached. Please try again after 30 mins");
      t.resends += 1;
      return challenge(txnId, t);
    },

    async listLinks(orgId) {
      return read(orgId).links;
    },

    async getLink(orgId, patientId) {
      return read(orgId).links.find((l) => l.patientId === patientId) ?? null;
    },

    async findLinkByNumber(orgId, abhaNumber) {
      return read(orgId).links.find((l) => l.abhaNumber === abhaNumber) ?? null;
    },

    async linkAbha(orgId, patientId, profile, method, actor, replaced) {
      requireOn(orgId);
      return write(orgId, (data) => linkIn(data, patientId, profile, method, actor, replaced));
    },

    async requestUnlink(orgId, patientId, reason, actor) {
      requireOn(orgId);
      if (!reason.trim()) fail("invalid_input", "Give a reason for the unlink request.");
      write(orgId, (data) => {
        data.unlinkRequests.push({ patientId, reason: reason.trim(), actor, at: now().toISOString() });
        audit(data, actor, "abha.unlink_requested", patientId);
      });
    },

    async listAudit(orgId) {
      return read(orgId).audit;
    },

    async listQueue(orgId) {
      const today = dayKey(now());
      const at = now().toISOString();
      return read(orgId)
        .queue.filter((t) => t.date === today)
        .map((t) => (t.status !== "done" && t.expiresAt && t.expiresAt <= at ? { ...t, status: "expired" as const } : t));
    },

    async receiveScan(orgId, share) {
      requireOn(orgId);
      const current = read(orgId);
      // Resolve old printed QR location names via locationAliases
      let resolvedLocation = share.location;
      const metaEntries = Object.entries(current.facilityMeta ?? {});
      if (!current.facilityMeta?.[resolvedLocation] && !current.hipIds[resolvedLocation]) {
        const aliasMatch = metaEntries.find(([, m]) =>
          (m.locationAliases ?? []).some(
            (a) => a.toLowerCase() === share.location.trim().toLowerCase()
          )
        );
        if (aliasMatch) {
          resolvedLocation = aliasMatch[0];
        }
      }
      const effectiveShare = resolvedLocation === share.location ? share : { ...share, location: resolvedLocation };
      const counterCfg = current.counters.find(
        (c) => c.location === effectiveShare.location && c.code === effectiveShare.counterCode
      );
      const facilityRules = current.facilityMeta?.[effectiveShare.location]?.workflowRules;
      const nowIso = now().toISOString();
      const orgPatients = patients.list(orgId).map((p) => ({
        id: p.id,
        orgId,
        name: p.name,
        phone: p.phone,
        gender: p.gender,
        dateOfBirth: (p as { dateOfBirth?: string }).dateOfBirth,
        openProcesses: (p as { processes?: string[] }).processes,
      }));

      const result = processPatientShare(
        {
          orgId,
          patients: orgPatients,
          links: current.links.map((l) => ({ ...l, orgId })),
          queue: current.queue,
          visits: current.visits ?? [],
        },
        effectiveShare,
        {
          location: effectiveShare.location,
          counterCode: effectiveShare.counterCode,
          counterName: counterCfg?.name,
          workflowRules: counterCfg?.workflowRules ?? facilityRules,
        },
        {
          nowIso,
          tokenId: newId("tok"),
          patientId: "", // filled by patients.createFromAbha when creating
          visitId: newId("vis"),
          auditId: newId("aud"),
        }
      );

      if (!result.token) {
        if (result.auditEvent) {
          write(orgId, (data) => {
            data.audit.push(result.auditEvent!);
          });
        }
        throw new AbdmError(
          "unavailable",
          result.safeErrorMessage ?? "Scan & Share did not complete.",
          share.requestId
        );
      }

      // Atomic commit: if patient creation or any step throws, nothing is persisted to ABDM storage.
      return write(orgId, (data) => {
        if (result.outcome === "existing_token") {
          const existingIdx = data.queue.findIndex((t) => t.id === result.token!.id);
          if (existingIdx >= 0) {
            data.queue[existingIdx] = result.token!;
            return data.queue[existingIdx];
          }
          return result.token!;
        }

        const token = { ...result.token! };
        const visit = result.visit ? { ...result.visit } : null;

        if (result.patientAction === "create") {
          const createdId = patients.createFromAbha(orgId, share.profile);
          token.patientId = createdId;
          if (visit) visit.patientId = createdId;
          linkIn(data, createdId, share.profile, "scan", "scan-and-share");
        } else if (result.patientAction === "update_abha_address" && result.patientId) {
          const link = data.links.find((l) => l.patientId === result.patientId);
          if (link && !link.addresses.includes(share.profile.abhaAddress)) {
            link.addresses.push(share.profile.abhaAddress);
          }
        }

        if (visit) {
          data.visits = [...(data.visits ?? []), visit];
          if (typeof window !== "undefined") {
            try {
              const procs = getStoredProcesses();
              const rules = result.workflowRules?.length
                ? result.workflowRules
                : result.workflowRule
                ? [result.workflowRule]
                : [];
              const resolvedProcs = rules
                .map((rule) => {
                  const proc = procs.find((p) => p.id === rule.processId);
                  if (!proc) return null;
                  const stage = proc.stages.find((s) => s.id === rule.stageId) ?? proc.stages[0];
                  return { proc, stage };
                })
                .filter(Boolean) as Array<{ proc: ReturnType<typeof getStoredProcesses>[number]; stage: ReturnType<typeof getStoredProcesses>[number]["stages"][number] | undefined }>;

              if (resolvedProcs.length > 0) {
                const clients = getStoredClients();
                const assignedNames = resolvedProcs.map((rp) => rp.proc.name);
                saveStoredClients(
                  clients.map((c) =>
                    c.id === visit.patientId
                      ? {
                          ...c,
                          processes: Array.from(new Set([...(c.processes ?? []), ...assignedNames])),
                          stage: resolvedProcs[0].stage?.name ?? c.stage,
                          lastContact: visit.date,
                        }
                      : c
                  )
                );
                for (const { proc, stage } of resolvedProcs) {
                  addProcessCallLog({
                    clientId: visit.patientId,
                    clientName: visit.patientName,
                    processName: proc.name,
                    stageName: stage?.name ?? proc.stages[0]?.name ?? "Initial Contact",
                  });
                }
              }
              const appts = appointmentService.getAppointments();
              const apptRes = resolveAppointmentForScan({
                patientId: visit.patientId,
                date: visit.date,
                location: effectiveShare.location,
                counterDepartment: counterCfg?.name,
                appointments: appts.map((a) => ({
                  id: String(a.id),
                  clientId: String(a.clientId ?? ""),
                  date: a.date,
                  time: a.time,
                  location: a.location,
                  department: (a as { department?: string; specialty?: string }).department || (a as { specialty?: string }).specialty,
                  doctorName: (a as { provider?: string; staffName?: string }).provider || (a as { staffName?: string }).staffName,
                  processId: a.processId,
                  status: a.status,
                })),
              });
              let resolvedAppointmentId: string | undefined;
              let needsSelection = false;
              let candidateIds: string[] | undefined;
              if (apptRes.action === "attach") {
                resolvedAppointmentId = apptRes.appointmentId;
              } else if (apptRes.action === "create_walk_in") {
                const walkIn = appointmentService.createAppointment({
                  clientId: visit.patientId,
                  clientName: visit.patientName,
                  title: "Walk-in OPD Visit",
                  date: visit.date,
                  time: visit.createdAt.slice(11, 16) || "09:00",
                  location: effectiveShare.location,
                  provider: counterCfg?.name || effectiveShare.counterCode,
                  channel: "Walk-in (ABHA)",
                  status: "checked_in",
                } as any);
                if (walkIn?.appointment) resolvedAppointmentId = String(walkIn.appointment.id);
              } else {
                needsSelection = true;
                candidateIds = apptRes.candidateIds;
              }

              createEncounter({
                clientId: visit.patientId,
                clientName: visit.patientName,
                appointmentId: resolvedAppointmentId,
                needsAppointmentSelection: needsSelection,
                candidateAppointmentIds: candidateIds,
                type: "ABHA Scan & Share",
                providerName: counterCfg?.name || effectiveShare.counterCode,
                placeOfService: effectiveShare.location,
                startedAt: visit.createdAt,
              });
            } catch {
              // Best-effort browser store sync; ABDM queue/visit already persisted
            }
          }
        }
        data.queue.push(token);
        return token;
      });
    },

    async setTokenStatus(orgId, tokenId, status) {
      const at = now().toISOString();
      write(orgId, (data) => {
        const token = data.queue.find((t) => t.id === tokenId);
        if (!token) return;
        if (token.status !== "done" && token.expiresAt && token.expiresAt <= at) {
          fail("invalid_input", "This token has expired. Ask the patient to scan the QR again.");
        }
        token.status = status;
      });
    },

    async resolveMatch(orgId, tokenId, patientId, actor) {
      requireOn(orgId);
      write(orgId, (data) => {
        const tokenIdx = data.queue.findIndex((t) => t.id === tokenId);
        if (tokenIdx < 0) return;
        const token = data.queue[tokenIdx];
        if (token.match !== "check") return;
        if (token.expiresAt && token.expiresAt <= now().toISOString()) {
          fail("invalid_input", "This token has expired. Ask the patient to scan the QR again.");
        }

        const counterCfg = data.counters.find(
          (c) => c.location === token.location && c.code === token.counterCode
        );
        const facilityRules = data.facilityMeta?.[token.location]?.workflowRules;
        const existingPatient = patientId
          ? patients.list(orgId).find((p) => p.id === patientId)
          : undefined;
        const chosenId = patientId ?? patients.createFromAbha(orgId, token.profile);

        const { resolvedToken, visit, workflowRules: resolvedRules } = resolveShareMatch(
          token,
          existingPatient
            ? {
                id: existingPatient.id,
                orgId,
                name: existingPatient.name,
                phone: existingPatient.phone,
                gender: existingPatient.gender,
                openProcesses: (existingPatient as { processes?: string[] }).processes,
              }
            : null,
          {
            location: token.location,
            counterCode: token.counterCode,
            counterName: counterCfg?.name,
            workflowRules: counterCfg?.workflowRules ?? facilityRules,
          },
          {
            orgId,
            nowIso: now().toISOString(),
            patientId: chosenId,
            visitId: newId("vis"),
          }
        );

        linkIn(data, chosenId, token.profile, "scan", actor);
        data.queue[tokenIdx] = resolvedToken;
        data.visits = [...(data.visits ?? []), visit];

        if (typeof window !== "undefined") {
          try {
            const procs = getStoredProcesses();
            const resolvedProcs = resolvedRules
              .map((rule) => {
                const proc = procs.find((p) => p.id === rule.processId);
                if (!proc) return null;
                const stage = proc.stages.find((s) => s.id === rule.stageId) ?? proc.stages[0];
                return { proc, stage };
              })
              .filter(Boolean) as Array<{ proc: ReturnType<typeof getStoredProcesses>[number]; stage: ReturnType<typeof getStoredProcesses>[number]["stages"][number] | undefined }>;

            const clients = getStoredClients();
            const assignedNames = resolvedProcs.map((rp) => rp.proc.name);
            saveStoredClients(
              clients.map((c) =>
                c.id === visit.patientId
                  ? {
                      ...c,
                      abhaNumber: token.profile.abhaNumber,
                      abhaAddress: token.profile.abhaAddress,
                      abhaStatus: "Linked",
                      processes: assignedNames.length > 0
                        ? Array.from(new Set([...(c.processes ?? []), ...assignedNames]))
                        : c.processes,
                      stage: resolvedProcs[0]?.stage?.name ?? c.stage,
                      lastContact: visit.date,
                    }
                  : c
              )
            );
            for (const { proc, stage } of resolvedProcs) {
              addProcessCallLog({
                clientId: visit.patientId,
                clientName: visit.patientName,
                processName: proc.name,
                stageName: stage?.name ?? proc.stages[0]?.name ?? "Initial Contact",
              });
            }
            const appts = appointmentService.getAppointments();
            const apptRes = resolveAppointmentForScan({
              patientId: visit.patientId,
              date: visit.date,
              location: token.location,
              counterDepartment: counterCfg?.name,
              appointments: appts.map((a) => ({
                id: String(a.id),
                clientId: String(a.clientId ?? ""),
                date: a.date,
                time: a.time,
                location: a.location,
                department: (a as { department?: string; specialty?: string }).department || (a as { specialty?: string }).specialty,
                doctorName: (a as { provider?: string; staffName?: string }).provider || (a as { staffName?: string }).staffName,
                processId: a.processId,
                status: a.status,
              })),
            });
            let resolvedAppointmentId: string | undefined;
            let needsSelection = false;
            let candidateIds: string[] | undefined;
            if (apptRes.action === "attach") {
              resolvedAppointmentId = apptRes.appointmentId;
            } else if (apptRes.action === "create_walk_in") {
              const walkIn = appointmentService.createAppointment({
                clientId: visit.patientId,
                clientName: visit.patientName,
                title: "Walk-in OPD Visit",
                date: visit.date,
                time: visit.createdAt.slice(11, 16) || "09:00",
                location: token.location,
                provider: counterCfg?.name || token.counterCode,
                channel: "Walk-in (ABHA)",
                status: "checked_in",
              } as any);
              if (walkIn?.appointment) resolvedAppointmentId = String(walkIn.appointment.id);
            } else {
              needsSelection = true;
              candidateIds = apptRes.candidateIds;
            }

            createEncounter({
              clientId: visit.patientId,
              clientName: visit.patientName,
              appointmentId: resolvedAppointmentId,
              needsAppointmentSelection: needsSelection,
              candidateAppointmentIds: candidateIds,
              type: "ABHA Scan & Share",
              providerName: counterCfg?.name || token.counterCode,
              placeOfService: token.location,
              startedAt: visit.createdAt,
            });
          } catch {
            // Best-effort browser store sync
          }
        }
      });
    },

    async searchHfrFacilities(orgId, query) {
      try {
        return { ok: true, results: m4.searchHfrFacilities(orgId, query) };
      } catch (e: any) {
        return { ok: false, message: e?.message || "HFR search failed." };
      }
    },

    async submitFacilityRegistration(orgId, draft, hasLoggedInHpid) {
      requireOn(orgId);
      try {
        return { ok: true, draft: m4.submitFacilityRegistration(orgId, draft, hasLoggedInHpid) };
      } catch (e: any) {
        return { ok: false, message: e?.message || "Facility registration failed." };
      }
    },

    async linkFacilityRole(orgId, locationName, role, patientDisplayName) {
      requireOn(orgId);
      try {
        return { ok: true, draft: m4.linkFacilityRole(orgId, locationName, role, patientDisplayName) };
      } catch (e: any) {
        return { ok: false, message: e?.message || "Facility link failed." };
      }
    },

    async linkBothFacilityRoles(orgId, locationName, patientDisplayName) {
      requireOn(orgId);
      return m4.linkBothFacilityRoles(orgId, locationName, patientDisplayName);
    },

    getCenterStatuses(reg) {
      return m4.getCenterStatuses(reg);
    },

    async requestHpidOtp(aadhaar, captcha, consent) {
      try {
        const res = m4.requestHpidOtp(aadhaar, captcha, consent);
        return { ok: true, txnId: res.txnId };
      } catch (e: any) {
        return { ok: false, message: e?.message || "OTP request failed." };
      }
    },

    async verifyHpidOtpAndCreate(orgId, memberId, txnId, otp, mobile, memberName) {
      try {
        return { ok: true, record: m4.verifyHpidOtpAndCreate(orgId, memberId, txnId, otp, mobile, memberName) };
      } catch (e: any) {
        return { ok: false, message: e?.message || "OTP verification failed." };
      }
    },

    async linkExistingHpid(orgId, memberId, hpid, memberName) {
      try {
        return { ok: true, record: m4.linkExistingHpid(orgId, memberId, hpid, memberName) };
      } catch (e: any) {
        return { ok: false, message: e?.message || "HPID link failed." };
      }
    },

    async submitHprProfessionalProfile(orgId, memberId, profile, isSelf) {
      try {
        return { ok: true, record: m4.submitHprProfessionalProfile(orgId, memberId, profile, isSelf) };
      } catch (e: any) {
        return { ok: false, message: e?.message || "HPR submission failed." };
      }
    },

    async recordHprAudit(orgId, actor, action, targetMember) {
      write(orgId, (data) => {
        audit(data, actor, action, targetMember);
      });
    },
  };

  return service;
}
