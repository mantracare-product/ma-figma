/**
 * Mock ABDM. Settings, links, consents, audit and the queue persist in the
 * given storage. OTP transactions live in memory only, and keep neither the
 * Aadhaar number nor the OTP.
 */
import type { AbdmGateway } from "./gateway";
import {
  AbdmError,
  type AbdmAuditEvent,
  type AbdmConsent,
  type AbdmCounter,
  type AbdmErrorKind,
  type AbdmFacilityStatus,
  type AbdmOrgSettings,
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
  facilityMeta?: Record<string, { displayName?: string; status?: AbdmFacilityStatus }>;
  counters: AbdmCounter[];
  links: AbhaLink[];
  consents: AbdmConsent[];
  audit: AbdmAuditEvent[];
  unlinkRequests: { patientId: string; reason: string; actor: string; at: string }[];
  queue: QueueToken[];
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

const requireOtp = (otp: string) => {
  const clean = String(otp || "").trim();
  if (!/^\d{6}$/.test(clean) || clean === "999999" || clean === "000000") {
    fail("wrong_otp", "Invalid OTP. Please enter the correct OTP.");
  }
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
        return {
          location,
          hipId,
          displayName: m?.displayName ?? "",
          status,
          registered: !!hipId,
        };
      });
    },

    async saveFacility(orgId, location, hipId, displayName, status) {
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
        data.facilityMeta[location] = {
          displayName: displayName !== undefined ? cleanDisplay : prev.displayName ?? "",
          status: nextStatus,
        };
      });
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
        });
      });
    },

    async recordConsent(orgId, input) {
      requireOn(orgId);
      const consent: AbdmConsent = {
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
      const [first = "abha", second = "user"] = normName(profile.name).split(" ");
      const year = profile.dateOfBirth.slice(0, 4);
      return [`${first}.${second}@abdm`, `${first}${year}@abdm`, `${second}.${first}@abdm`];
    },

    async createAddress(orgId, txnId, address) {
      const t = txn(orgId, txnId, "verified");
      const value = address.trim().toLowerCase();
      if (!/^[a-z0-9._]{4,32}@abdm$/.test(value)) fail("invalid_input", "Use 4 to 32 letters, digits, dots or underscores before @abdm.");
      if (value === TEST_ADDRESS_TAKEN) fail("address_taken", "ABHA address already exists.");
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

    async requestVerifyOtp(orgId, method, value, _channel) {
      requireOn(orgId);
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
      return read(orgId).queue.filter((t) => t.date === today);
    },

    async receiveScan(orgId, share) {
      requireOn(orgId);
      return write(orgId, (data) => {
        const repeat = data.queue.find((t) => t.requestIds.includes(share.requestId));
        if (repeat) return repeat;

        const today = dayKey(now());
        const sameCounter = data.queue.filter(
          (t) => t.date === today && t.location === share.location && t.counterCode === share.counterCode
        );
        const { profile } = share;
        const active = sameCounter.find(
          (t) =>
            t.status !== "done" &&
            (t.profile.abhaNumber === profile.abhaNumber || t.profile.abhaAddress === profile.abhaAddress)
        );
        if (active) {
          active.requestIds.push(share.requestId);
          return active;
        }

        const linked = data.links.find(
          (l) => l.abhaNumber === profile.abhaNumber || l.addresses.includes(profile.abhaAddress)
        );
        const token: QueueToken = {
          id: newId("tok"),
          location: share.location,
          counterCode: share.counterCode,
          date: today,
          number: sameCounter.reduce((max, t) => Math.max(max, t.number), 0) + 1,
          status: "waiting",
          match: "new",
          possiblePatientIds: [],
          profile,
          requestIds: [share.requestId],
          sentToPatientApp: true,
        };

        if (linked) {
          token.match = "existing";
          token.patientId = linked.patientId;
          if (!linked.addresses.includes(profile.abhaAddress)) linked.addresses.push(profile.abhaAddress);
        } else {
          // A record with no gender does not rule the match out: staff decide.
          const possible = patients.list(orgId).filter(
            (p) =>
              normName(p.name) === normName(profile.name) &&
              last10(p.phone) === last10(profile.mobile) &&
              (!p.gender || !/^[mfo]/i.test(p.gender) || p.gender[0].toUpperCase() === profile.gender) &&
              !data.links.some((l) => l.patientId === p.id)
          );
          if (possible.length) {
            token.match = "check";
            token.possiblePatientIds = possible.map((p) => p.id);
          } else {
            token.patientId = patients.createFromAbha(orgId, profile);
            linkIn(data, token.patientId, profile, "scan", "scan-and-share");
          }
        }

        data.queue.push(token);
        return token;
      });
    },

    async setTokenStatus(orgId, tokenId, status) {
      write(orgId, (data) => {
        const token = data.queue.find((t) => t.id === tokenId);
        if (token) token.status = status;
      });
    },

    async resolveMatch(orgId, tokenId, patientId, actor) {
      requireOn(orgId);
      write(orgId, (data) => {
        const token = data.queue.find((t) => t.id === tokenId);
        if (!token || token.match !== "check") return;
        const id = patientId ?? patients.createFromAbha(orgId, token.profile);
        linkIn(data, id, token.profile, "scan", actor);
        token.patientId = id;
        token.match = patientId ? "existing" : "new";
        token.possiblePatientIds = [];
      });
    },
  };

  return service;
}
