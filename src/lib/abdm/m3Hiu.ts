/**
 * ABDM Milestone 3 (HIU: view records from other providers) mock service & pure helpers.
 * Frontend-only localStorage persistence, completely isolated from clientDocumentsStore,
 * EHR fields, and the patient portal.
 */

import { ABDM_RECORD_TYPES, type AbdmRecordType } from "./recordTypesMapping";

export type HiuConsentStatus =
  | "Requested"
  | "Granted"
  | "Denied"
  | "Expired"
  | "Revoked";

export type HiuFetchState =
  | "idle"
  | "fetching"
  | "done"
  | "partial"
  | "empty"
  | "error";

export type HiuPurpose =
  | "Care Management"
  | "Break the Glass"
  | "Public Health"
  | "Healthcare Payment"
  | "Disease Specific Healthcare Research"
  | "Self Requested";

export const HIU_PURPOSES: HiuPurpose[] = [
  "Care Management",
  "Break the Glass",
  "Public Health",
  "Healthcare Payment",
  "Disease Specific Healthcare Research",
  "Self Requested",
];

export interface HiuFacilityConsent {
  id: string;
  facilityId: string;
  facilityName: string;
  status: HiuConsentStatus;
  grantedRecordTypes: AbdmRecordType[];
  grantedFrom: string;
  grantedTo: string;
  fetchState: HiuFetchState;
  fetchError?: string;
  recordCount: number;
}

export interface HiuTimelineEntry {
  at: string;
  event: string;
  detail?: string;
}

export interface HiuConsentRequest {
  id: string;
  orgId: string;
  patientId: string;
  patientName: string;
  abhaNumber: string;
  abhaAddress: string;
  purpose: HiuPurpose;
  recordTypes: AbdmRecordType[];
  fromDate: string;
  toDate: string;
  answerBy: string;
  accessEnds: string;
  requesterName: string;
  requesterRegNo: string;
  requestedAt: string;
  status: HiuConsentStatus;
  statusUpdatedAt: string;
  allowedRecordTypes?: AbdmRecordType[];
  allowedFromDate?: string;
  allowedToDate?: string;
  facilities: HiuFacilityConsent[];
  timeline: HiuTimelineEntry[];
}

export interface HiuExternalRecord {
  id: string;
  orgId: string;
  consentRequestId: string;
  facilityConsentId: string;
  facilityId: string;
  facilityName: string;
  patientId: string;
  title: string;
  category: AbdmRecordType;
  author: string;
  recordDate: string;
  accessUntil: string;
  sizeLabel: string;
  structuredFields: Record<string, string>;
  attachments?: Array<{ name: string; type: "pdf" | "image"; url?: string }>;
  corrupted?: boolean;
}

export interface HiuOpenAuditEntry {
  id: string;
  orgId: string;
  recordId: string;
  recordTitle: string;
  patientId: string;
  openedBy: string;
  openedAt: string;
}

export type HiuGateReason = "no_abha" | "no_hiu_role" | "no_registration" | "not_authorized";

export interface HiuRequestGateResult {
  allowed: boolean;
  reason?: HiuGateReason;
  message?: string;
}

export type HiuSimAction =
  | "grant"
  | "grant_with_changes"
  | "deny"
  | "expire"
  | "revoke_all"
  | "revoke_one_facility"
  | "fetch_partial"
  | "fetch_empty"
  | "fetch_open_failure"
  | "fetch_abdm_error";

export const M3_REQUESTS_KEY = "mantra_abdm_m3_requests_v1";
export const M3_RECORDS_KEY = "mantra_abdm_m3_records_v1";
export const M3_OPEN_AUDIT_KEY = "mantra_abdm_m3_open_audit_v1";
export const M3_REQUESTERS_KEY = "mantra_abdm_m3_requesters_v1";
export const M3_EVENT = "mantra_abdm_m3_updated";

const mem = new Map<string, string>();
const store =
  typeof window !== "undefined" && window.localStorage
    ? window.localStorage
    : {
        getItem: (k: string) => mem.get(k) ?? null,
        setItem: (k: string, v: string) => void mem.set(k, v),
      };

function emitM3() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(M3_EVENT));
  }
}

export function resetM3MockStoreForTests(): void {
  mem.clear();
  if (typeof window !== "undefined" && window.localStorage) {
    window.localStorage.removeItem(M3_REQUESTS_KEY);
    window.localStorage.removeItem(M3_RECORDS_KEY);
    window.localStorage.removeItem(M3_OPEN_AUDIT_KEY);
    window.localStorage.removeItem(M3_REQUESTERS_KEY);
    window.localStorage.removeItem("mantra_abdm_clock_offset_min");
  }
}

export function getM3NowMs(): number {
  const offsetMin = Number(store.getItem("mantra_abdm_clock_offset_min") || 0);
  return Date.now() + (Number.isFinite(offsetMin) ? offsetMin : 0) * 60_000;
}

export function getM3NowIso(): string {
  return new Date(getM3NowMs()).toISOString();
}

export function advanceM3ClockMinutes(minutes: number): void {
  const current = Number(store.getItem("mantra_abdm_clock_offset_min") || 0);
  const next = (Number.isFinite(current) ? current : 0) + minutes;
  store.setItem("mantra_abdm_clock_offset_min", String(next));
  emitM3();
}

export function getHiuAllowedRequesterIds(orgId: string): string[] {
  const map = readJson<Record<string, string[]>>(M3_REQUESTERS_KEY, {});
  return Array.isArray(map[orgId]) ? map[orgId] : [];
}

export function setHiuAllowedRequesterIds(orgId: string, memberIds: string[]): void {
  const map = readJson<Record<string, string[]>>(M3_REQUESTERS_KEY, {});
  map[orgId] = Array.from(new Set(memberIds.map(String)));
  writeJson(M3_REQUESTERS_KEY, map);
  emitM3();
}

export function canMemberRequestHiu(input: {
  orgId: string;
  member: { id: string | number; status?: boolean; registrationNumber?: string } | null | undefined;
}): HiuRequestGateResult {
  if (!input.member || input.member.status === false) {
    return {
      allowed: false,
      reason: "not_authorized",
      message: "Removed or deactivated team members cannot request or open external ABHA records.",
    };
  }
  if (!input.member.registrationNumber || !input.member.registrationNumber.trim()) {
    return {
      allowed: false,
      reason: "no_registration",
      message: "Your profile has no professional registration number.",
    };
  }
  const allowedIds = getHiuAllowedRequesterIds(input.orgId);
  if (!allowedIds.includes(String(input.member.id))) {
    return {
      allowed: false,
      reason: "not_authorized",
      message: 'Enable your user under "Who can request records" in ABDM settings.',
    };
  }
  return { allowed: true };
}

export function evaluateHiuViewAccess(input: {
  userRegistrationNumber?: string;
  userCanRequest: boolean;
}): { allowed: boolean; message?: string } {
  if (!input.userRegistrationNumber || !input.userRegistrationNumber.trim()) {
    return {
      allowed: false,
      message: "Users without a professional registration number cannot open external ABHA records.",
    };
  }
  if (!input.userCanRequest) {
    return {
      allowed: false,
      message: 'Users not enabled under "Who can request records" cannot open external ABHA records.',
    };
  }
  return { allowed: true };
}

export function evaluateHiuRequestGate(input: {
  abdmOn: boolean;
  isIndiaOrg: boolean;
  patientAbhaAddress?: string;
  centerHasHiuRole: boolean;
  userRegistrationNumber?: string;
  userCanRequest: boolean;
}): HiuRequestGateResult {
  if (!input.abdmOn || !input.isIndiaOrg) {
    return { allowed: false, message: "ABDM is not enabled for this organization." };
  }
  if (!input.patientAbhaAddress || !input.patientAbhaAddress.trim()) {
    return {
      allowed: false,
      reason: "no_abha",
      message: "Patient has no ABHA address linked. Link ABHA first.",
    };
  }
  if (!input.centerHasHiuRole) {
    return {
      allowed: false,
      reason: "no_hiu_role",
      message: "No center has an HIU role linked in ABDM settings.",
    };
  }
  if (!input.userRegistrationNumber || !input.userRegistrationNumber.trim()) {
    return {
      allowed: false,
      reason: "no_registration",
      message: "Your profile has no professional registration number.",
    };
  }
  if (!input.userCanRequest) {
    return {
      allowed: false,
      reason: "not_authorized",
      message: 'You are not enabled under "Who can request records" in ABDM settings.',
    };
  }
  return { allowed: true };
}

export function validateHiuRequestForm(input: {
  recordTypes: AbdmRecordType[];
  fromDate: string;
  toDate: string;
  answerBy: string;
  accessEnds: string;
  todayDate?: string;
}): string | null {
  if (!input.recordTypes || input.recordTypes.length === 0) {
    return "Select at least one ABDM record type.";
  }
  const today = input.todayDate ?? new Date(getM3NowMs()).toISOString().slice(0, 10);
  if (!input.fromDate || !input.toDate) {
    return "From and To dates are required.";
  }
  if (input.fromDate > input.toDate) {
    return "From date must be on or before To date.";
  }
  if (input.toDate > today) {
    return "To date cannot be in the future.";
  }
  if (!input.answerBy || input.answerBy <= today) {
    return '"Patient must answer by" must be in the future.';
  }
  if (!input.accessEnds || input.accessEnds <= today) {
    return '"Access ends" must be in the future.';
  }
  return null;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = store.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

export function getHiuRequests(orgId: string, patientId?: string): HiuConsentRequest[] {
  const all = readJson<HiuConsentRequest[]>(M3_REQUESTS_KEY, []);
  return all.filter(
    (r) => r.orgId === orgId && (!patientId || String(r.patientId) === String(patientId))
  );
}

export function getHiuRecords(orgId: string, patientId?: string): HiuExternalRecord[] {
  const all = readJson<HiuExternalRecord[]>(M3_RECORDS_KEY, []);
  return all.filter(
    (r) =>
      r.orgId === orgId &&
      !r.corrupted &&
      (!patientId || String(r.patientId) === String(patientId))
  );
}

export function getHiuOpenAuditLogs(orgId: string, patientId?: string): HiuOpenAuditEntry[] {
  const all = readJson<HiuOpenAuditEntry[]>(M3_OPEN_AUDIT_KEY, []);
  return all.filter(
    (a) => a.orgId === orgId && (!patientId || String(a.patientId) === String(patientId))
  );
}

export function logExternalRecordOpen(
  orgId: string,
  record: Pick<HiuExternalRecord, "id" | "title" | "patientId">,
  openedBy: string,
  nowIso = getM3NowIso()
): HiuOpenAuditEntry {
  const entry: HiuOpenAuditEntry = {
    id: `m3-aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    orgId,
    recordId: record.id,
    recordTitle: record.title,
    patientId: record.patientId,
    openedBy,
    openedAt: nowIso,
  };
  const all = readJson<HiuOpenAuditEntry[]>(M3_OPEN_AUDIT_KEY, []);
  writeJson(M3_OPEN_AUDIT_KEY, [entry, ...all]);
  emitM3();
  return entry;
}

export function createHiuConsentRequest(input: {
  orgId: string;
  patientId: string;
  patientName: string;
  abhaNumber: string;
  abhaAddress: string;
  purpose: HiuPurpose;
  recordTypes: AbdmRecordType[];
  fromDate: string;
  toDate: string;
  answerBy: string;
  accessEnds: string;
  requesterName: string;
  requesterRegNo: string;
  simulateSendFailure?: boolean;
  nowIso?: string;
}): HiuConsentRequest {
  if (input.simulateSendFailure) {
    throw new Error("ABDM Gateway: Unable to reach HIU consent-request endpoint (simulated).");
  }
  const err = validateHiuRequestForm({
    recordTypes: input.recordTypes,
    fromDate: input.fromDate,
    toDate: input.toDate,
    answerBy: input.answerBy,
    accessEnds: input.accessEnds,
    todayDate: input.nowIso ? input.nowIso.slice(0, 10) : undefined,
  });
  if (err) throw new Error(err);

  const nowIso = input.nowIso ?? getM3NowIso();
  const req: HiuConsentRequest = {
    id: `hiu-req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    orgId: input.orgId,
    patientId: input.patientId,
    patientName: input.patientName,
    abhaNumber: input.abhaNumber,
    abhaAddress: input.abhaAddress,
    purpose: input.purpose,
    recordTypes: [...input.recordTypes],
    fromDate: input.fromDate,
    toDate: input.toDate,
    answerBy: input.answerBy,
    accessEnds: input.accessEnds,
    requesterName: input.requesterName,
    requesterRegNo: input.requesterRegNo,
    requestedAt: nowIso,
    status: "Requested",
    statusUpdatedAt: nowIso,
    facilities: [],
    timeline: [
      {
        at: nowIso,
        event: "Consent requested",
        detail: `${input.recordTypes.length} record type(s) requested by ${input.requesterName}`,
      },
    ],
  };

  const all = readJson<HiuConsentRequest[]>(M3_REQUESTS_KEY, []);
  writeJson(M3_REQUESTS_KEY, [req, ...all]);
  emitM3();
  return req;
}

function buildSampleExternalRecords(
  req: HiuConsentRequest,
  fac: HiuFacilityConsent,
  options?: { includeCorrupted?: boolean }
): HiuExternalRecord[] {
  const types = fac.grantedRecordTypes;
  const recordDate = fac.grantedTo || req.toDate;
  const out: HiuExternalRecord[] = [];

  types.forEach((cat, idx) => {
    const isInvoice = cat === "Invoice";
    const baseFields: Record<string, string> =
      cat === "Prescription"
        ? {
            Medication: "Timolol 0.5% Eye Drops",
            Dosage: "1 drop twice daily",
            Duration: "30 days",
            Facility: fac.facilityName,
          }
        : cat === "OP consultation"
        ? {
            ChiefComplaint: "Blurred near vision",
            Assessment: "Refractive error — advised spectacles",
            Plan: "Follow-up in 3 months",
          }
        : cat === "Diagnostic report"
        ? {
            TestName: "OCT Macula & RNFL",
            Result: "Normal foveal contour, no edema",
            VerifiedBy: "Dr. R. Menon (MD)",
          }
        : cat === "Discharge summary"
        ? {
            Procedure: "Phacoemulsification + IOL (OD)",
            ConditionAtDischarge: "Stable, vision improving",
            DischargeAdvice: "Use prescribed drops for 4 weeks",
          }
        : cat === "Immunization record"
        ? {
            Vaccine: "Tetanus Toxoid (TT)",
            Dose: "0.5 mL IM",
            BatchNumber: "TT-2026-441",
          }
        : cat === "Wellness record"
        ? {
            BloodPressure: "118/76 mmHg",
            BMI: "22.4 kg/m2",
            FastingGlucose: "92 mg/dL",
          }
        : cat === "Invoice"
        ? {
            InvoiceNumber: `EXT-INV-${100 + idx}`,
            TotalAmount: "INR 1,850.00",
            PaymentStatus: "Paid",
          }
        : {
            DocumentSummary: "External clinical summary note",
            Department: "Ophthalmology",
          };

    out.push({
      id: `ext-rec-${fac.id}-${cat.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      orgId: req.orgId,
      consentRequestId: req.id,
      facilityConsentId: fac.id,
      facilityId: fac.facilityId,
      facilityName: fac.facilityName,
      patientId: req.patientId,
      title: `${cat} — ${fac.facilityName}`,
      category: cat,
      author: idx % 2 === 0 ? "Dr. Ananya Rao" : "Dr. Vikram Sethi",
      recordDate,
      accessUntil: req.accessEnds,
      sizeLabel: isInvoice ? "42 KB" : "215 KB",
      structuredFields: baseFields,
      attachments: isInvoice
        ? undefined
        : [{ name: `${cat.replace(/\s+/g, "_")}.pdf`, type: "pdf" }],
      corrupted: Boolean(options?.includeCorrupted && idx === 0),
    });
  });

  return out;
}

/** Check and expire any consents whose answerBy or accessEnds has passed; remove their records at once. */
export function checkAndExpireConsents(orgId: string, nowIso = getM3NowIso()): void {
  const today = nowIso.slice(0, 10);
  const allReqs = readJson<HiuConsentRequest[]>(M3_REQUESTS_KEY, []);
  const expiredIds = new Set<string>();
  let changed = false;

  const nextReqs = allReqs.map((r) => {
    if (r.orgId !== orgId) return r;
    const shouldExpireRequested = r.status === "Requested" && r.answerBy < today;
    const shouldExpireGranted = r.status === "Granted" && r.accessEnds < today;
    if (!shouldExpireRequested && !shouldExpireGranted) return r;

    changed = true;
    expiredIds.add(r.id);
    return {
      ...r,
      status: "Expired" as const,
      statusUpdatedAt: nowIso,
      facilities: r.facilities.map((f) => ({ ...f, status: "Expired" as const })),
      timeline: [
        ...r.timeline,
        { at: nowIso, event: "Consent expired", detail: "Access ended; external records removed." },
      ],
    };
  });

  if (changed) {
    writeJson(M3_REQUESTS_KEY, nextReqs);
    const allRecs = readJson<HiuExternalRecord[]>(M3_RECORDS_KEY, []);
    writeJson(
      M3_RECORDS_KEY,
      allRecs.filter((rec) => !expiredIds.has(rec.consentRequestId))
    );
    emitM3();
  }
}

export function simulateHiuOutcome(
  orgId: string,
  requestId: string,
  action: HiuSimAction,
  nowIso = getM3NowIso()
): HiuConsentRequest | null {
  const allReqs = readJson<HiuConsentRequest[]>(M3_REQUESTS_KEY, []);
  const idx = allReqs.findIndex((r) => r.id === requestId && r.orgId === orgId);
  if (idx < 0) return null;

  let req = { ...allReqs[idx] };
  let allRecs = readJson<HiuExternalRecord[]>(M3_RECORDS_KEY, []);

  const removeRecordsForConsent = () => {
    allRecs = allRecs.filter((rec) => rec.consentRequestId !== req.id);
  };

  if (action === "deny") {
    removeRecordsForConsent();
    req = {
      ...req,
      status: "Denied",
      statusUpdatedAt: nowIso,
      timeline: [...req.timeline, { at: nowIso, event: "Consent denied by patient" }],
    };
  } else if (action === "expire") {
    removeRecordsForConsent();
    req = {
      ...req,
      status: "Expired",
      statusUpdatedAt: nowIso,
      facilities: req.facilities.map((f) => ({ ...f, status: "Expired" })),
      timeline: [
        ...req.timeline,
        { at: nowIso, event: "Consent expired", detail: "All linked records removed." },
      ],
    };
  } else if (action === "revoke_all") {
    removeRecordsForConsent();
    req = {
      ...req,
      status: "Revoked",
      statusUpdatedAt: nowIso,
      facilities: req.facilities.map((f) => ({ ...f, status: "Revoked" })),
      timeline: [
        ...req.timeline,
        { at: nowIso, event: "Consent revoked by patient", detail: "All records removed immediately." },
      ],
    };
  } else if (action === "revoke_one_facility") {
    const targetFac = req.facilities.find((f) => f.status === "Granted");
    if (targetFac) {
      allRecs = allRecs.filter((rec) => rec.facilityConsentId !== targetFac.id);
      const nextFacs = req.facilities.map((f) =>
        f.id === targetFac.id ? { ...f, status: "Revoked" as const, recordCount: 0 } : f
      );
      const anyGranted = nextFacs.some((f) => f.status === "Granted");
      req = {
        ...req,
        status: anyGranted ? "Granted" : "Revoked",
        statusUpdatedAt: nowIso,
        facilities: nextFacs,
        timeline: [
          ...req.timeline,
          {
            at: nowIso,
            event: `Consent revoked for ${targetFac.facilityName}`,
            detail: "Removed records from that facility; other facilities kept.",
          },
        ],
      };
    }
  } else {
    // Grant / Grant with changes / Fetch variants
    const allowedTypes =
      action === "grant_with_changes"
        ? req.recordTypes.slice(0, Math.max(1, Math.min(2, req.recordTypes.length)))
        : req.recordTypes;
    const allowedFrom = req.fromDate;
    const allowedTo =
      action === "grant_with_changes" ? req.fromDate : req.toDate;

    const fac1: HiuFacilityConsent = {
      id: `${req.id}-fac-1`,
      facilityId: "IN-FAC-APOLLO-01",
      facilityName: "Apollo Diagnostics Center",
      status: "Granted",
      grantedRecordTypes: allowedTypes,
      grantedFrom: allowedFrom,
      grantedTo: allowedTo,
      fetchState:
        action === "fetch_empty"
          ? "empty"
          : action === "fetch_abdm_error"
          ? "error"
          : "done",
      fetchError:
        action === "fetch_abdm_error"
          ? "ABDM HIU Data Transfer error (502 gateway timeout)."
          : undefined,
      recordCount: 0,
    };

    const fac2: HiuFacilityConsent = {
      id: `${req.id}-fac-2`,
      facilityId: "IN-FAC-CITY-02",
      facilityName: "City General Hospital",
      status: "Granted",
      grantedRecordTypes: allowedTypes,
      grantedFrom: allowedFrom,
      grantedTo: allowedTo,
      fetchState:
        action === "fetch_partial"
          ? "partial"
          : action === "fetch_empty"
          ? "empty"
          : action === "fetch_abdm_error"
          ? "error"
          : "done",
      fetchError:
        action === "fetch_partial"
          ? "Timed out fetching from City General Hospital. Retry this facility."
          : action === "fetch_abdm_error"
          ? "ABDM HIU Data Transfer error (502 gateway timeout)."
          : undefined,
      recordCount: 0,
    };

    removeRecordsForConsent();
    const newRecs: HiuExternalRecord[] = [];
    if (action !== "fetch_empty" && action !== "fetch_abdm_error") {
      const r1 = buildSampleExternalRecords(req, fac1, {
        includeCorrupted: action === "fetch_open_failure",
      });
      fac1.recordCount = r1.filter((x) => !x.corrupted).length;
      newRecs.push(...r1);

      if (action !== "fetch_partial") {
        const r2 = buildSampleExternalRecords(req, fac2);
        fac2.recordCount = r2.length;
        newRecs.push(...r2);
      }
    }

    allRecs = [...newRecs, ...allRecs];
    req = {
      ...req,
      status: "Granted",
      statusUpdatedAt: nowIso,
      allowedRecordTypes: allowedTypes,
      allowedFromDate: allowedFrom,
      allowedToDate: allowedTo,
      facilities: [fac1, fac2],
      timeline: [
        ...req.timeline,
        {
          at: nowIso,
          event:
            action === "grant_with_changes"
              ? "Consent granted with changes"
              : "Consent granted & fetched",
          detail:
            action === "fetch_partial"
              ? "Apollo Diagnostics fetched; City General Hospital partial (retry available)."
              : action === "fetch_empty"
              ? "Granted, but 0 records found in date range."
              : action === "fetch_open_failure"
              ? "Fetched, but 1 corrupted record could not be opened."
              : action === "fetch_abdm_error"
              ? "Granted, but ABDM data fetch failed."
              : `Fetched ${newRecs.length} record(s) across 2 facilities.`,
        },
      ],
    };
  }

  allReqs[idx] = req;
  writeJson(M3_REQUESTS_KEY, allReqs);
  writeJson(M3_RECORDS_KEY, allRecs);
  emitM3();
  return req;
}

export function retryFacilityFetch(
  orgId: string,
  requestId: string,
  facilityConsentId: string,
  nowIso = getM3NowIso()
): HiuConsentRequest | null {
  const allReqs = readJson<HiuConsentRequest[]>(M3_REQUESTS_KEY, []);
  const idx = allReqs.findIndex((r) => r.id === requestId && r.orgId === orgId);
  if (idx < 0) return null;

  const req = { ...allReqs[idx] };
  const fac = req.facilities.find((f) => f.id === facilityConsentId);
  if (!fac || fac.status !== "Granted") return req;

  const fetched = buildSampleExternalRecords(req, fac);
  const nextFac: HiuFacilityConsent = {
    ...fac,
    fetchState: "done",
    fetchError: undefined,
    recordCount: fetched.length,
  };

  const allRecs = readJson<HiuExternalRecord[]>(M3_RECORDS_KEY, []).filter(
    (r) => r.facilityConsentId !== facilityConsentId
  );
  writeJson(M3_RECORDS_KEY, [...fetched, ...allRecs]);

  req.facilities = req.facilities.map((f) => (f.id === facilityConsentId ? nextFac : f));
  req.timeline = [
    ...req.timeline,
    { at: nowIso, event: `Retried fetch for ${fac.facilityName}`, detail: `Received ${fetched.length} record(s).` },
  ];
  allReqs[idx] = req;
  writeJson(M3_REQUESTS_KEY, allReqs);
  emitM3();
  return req;
}

export { ABDM_RECORD_TYPES };
