/**
 * ABDM Milestone 2 (ABHA Linking) pure logic & mock state.
 * Frontend-only, persisted in localStorage via the existing ABDM storage pattern.
 */

import {
  ABDM_RECORD_TYPES,
  getAbdmAppointmentWorkflows,
  resolveMappedAbdmRecordType,
  type AbdmRecordType,
} from "./recordTypesMapping";
import { getStoredProcesses } from "../useProcessStore";

export type AbdmLinkStatus =
  | "linked"
  | "waiting"
  | "sms_sent"
  | "failed"
  | "not_eligible";

export type AbdmM2IneligibleReason =
  | "no_appointment"
  | "workflow_not_selected"
  | "template_not_mapped"
  | "no_abha_or_mobile";

export type AbdmLinkSimMode = "success" | "failure" | "no_confirmation";

export interface AbhaVisitRecord {
  id: string;
  appointmentId: string;
  patientId: string;
  name: string; // "OPD visit, <date>, <time>" — no clinical detail
  linkedAt: string;
  linkedRecordIds: string[];
}

export interface ScanAppointmentCandidate {
  id: string;
  clientId: string;
  date: string; // YYYY-MM-DD
  time?: string;
  location?: string;
  department?: string;
  doctorName?: string;
  processId?: string;
  status?: string;
}

export type ScanAppointmentResolution =
  | { action: "attach"; appointmentId: string }
  | { action: "create_walk_in" }
  | { action: "ambiguous"; candidateIds: string[] };

const VISITS_KEY = "mantra_abdm_m2_visits_v1";
const SIM_MODE_KEY = "mantra_abdm_m2_sim_mode_v1";

const memStore = new Map<string, string>();
const store =
  typeof window !== "undefined" && window.localStorage
    ? window.localStorage
    : {
        getItem: (k: string) => memStore.get(k) ?? null,
        setItem: (k: string, v: string) => void memStore.set(k, v),
      };

export function getAbdmLinkSimMode(): AbdmLinkSimMode {
  const raw = store.getItem(SIM_MODE_KEY);
  if (raw === "failure" || raw === "no_confirmation") return raw;
  return "success";
}

export function setAbdmLinkSimMode(mode: AbdmLinkSimMode): void {
  store.setItem(SIM_MODE_KEY, mode);
}

export function getAbhaVisits(): AbhaVisitRecord[] {
  try {
    const raw = store.getItem(VISITS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAbhaVisits(visits: AbhaVisitRecord[]): void {
  try {
    store.setItem(VISITS_KEY, JSON.stringify(visits));
  } catch {
    // ignore storage errors
  }
}

export function getAbhaVisitForAppointment(appointmentId: string): AbhaVisitRecord | undefined {
  return getAbhaVisits().find((v) => String(v.appointmentId) === String(appointmentId));
}

/** Strict non-clinical ABHA visit name: "OPD visit, <date>, <time>". */
export function formatOpdVisitName(date: string, time?: string): string {
  const cleanDate = (date || "").trim() || new Date().toISOString().slice(0, 10);
  const cleanTime = (time || "").trim() || "09:00";
  return `OPD visit, ${cleanDate}, ${cleanTime}`;
}

/**
 * Pure Scan -> Appointment matcher:
 * - Filters to same patient, same day, same center (if set), not cancelled.
 * - 1 match -> attach it.
 * - >1 matches -> narrow by counter department or doctor; if 1 remains -> attach; else ambiguous.
 * - 0 matches -> create walk-in appointment.
 */
export function resolveAppointmentForScan(input: {
  patientId: string;
  date: string;
  location: string;
  counterDepartment?: string;
  counterDoctor?: string;
  appointments: ScanAppointmentCandidate[];
}): ScanAppointmentResolution {
  const norm = (v?: string) => (v || "").trim().toLowerCase();
  const sameDay = input.appointments.filter(
    (a) =>
      String(a.clientId) === String(input.patientId) &&
      a.date === input.date &&
      (!a.location || !input.location || norm(a.location) === norm(input.location)) &&
      norm(a.status) !== "cancelled"
  );

  if (sameDay.length === 0) {
    return { action: "create_walk_in" };
  }
  if (sameDay.length === 1) {
    return { action: "attach", appointmentId: String(sameDay[0].id) };
  }

  const dept = norm(input.counterDepartment);
  const doc = norm(input.counterDoctor);
  let narrowed = sameDay;
  if (dept || doc) {
    const byDeptOrDoc = sameDay.filter(
      (a) =>
        (dept && norm(a.department) === dept) ||
        (doc && norm(a.doctorName) === doc)
    );
    if (byDeptOrDoc.length > 0) narrowed = byDeptOrDoc;
  }

  if (narrowed.length === 1) {
    return { action: "attach", appointmentId: String(narrowed[0].id) };
  }
  return { action: "ambiguous", candidateIds: narrowed.map((a) => String(a.id)) };
}

/**
 * Staff can change an encounter's appointment ONLY if:
 * 1. Both have the same patient (`clientId`), AND
 * 2. Neither the encounter's current appointment nor the encounter is already linked to ABHA.
 */
export function canChangeEncounterAppointment(input: {
  encounterClientId: string;
  currentAppointmentId?: string;
  targetAppointmentClientId: string;
  isCurrentAppointmentLinkedToAbha?: boolean;
}): { allowed: boolean; reason?: string } {
  if (String(input.encounterClientId) !== String(input.targetAppointmentClientId)) {
    return { allowed: false, reason: "Encounter and appointment must belong to the same patient." };
  }
  if (input.currentAppointmentId && input.isCurrentAppointmentLinkedToAbha) {
    return { allowed: false, reason: "Cannot change appointment after it is linked to ABHA." };
  }
  return { allowed: true };
}

export interface DocumentLinkInput {
  orgId: string;
  documentId: string;
  patientId: string;
  hasAppointment: boolean;
  appointmentId?: string;
  appointmentDate?: string;
  appointmentTime?: string;
  /** Must be the APPOINTMENT's workflow ID, never the encounter's. */
  appointmentProcessId?: string;
  appointmentProcessName?: string;
  /** For generated docs / staff forms: `doc:<id>` or `form:<id>`. */
  templateKey?: string;
  /** True for manual uploads when "Link with ABHA" is ON, or false when OFF. */
  isUpload?: boolean;
  uploadLinkWithAbha?: boolean;
  uploadAbhaCategory?: AbdmRecordType;
  /** Patient-filled forms are never linked. */
  isPatientFilledForm?: boolean;
  patientAbhaAddress?: string;
  patientMobile?: string;
  simMode?: AbdmLinkSimMode;
  nowIso?: string;
}

export interface DocumentLinkOutcome {
  abdmLinkStatus: AbdmLinkStatus;
  abdmRecordType?: AbdmRecordType;
  abdmEligible: boolean;
  abdmIneligibleReason?: AbdmM2IneligibleReason;
  abdmLinkError?: string;
  abdmVisitId?: string;
  abdmVisitName?: string;
  abdmRecordUpdate?: boolean;
}

export function linkDocumentToAbha(input: DocumentLinkInput): DocumentLinkOutcome {
  // Patient-filled forms are never linked
  if (input.isPatientFilledForm) {
    return {
      abdmLinkStatus: "not_eligible",
      abdmEligible: false,
      abdmIneligibleReason: "template_not_mapped",
    };
  }

  // 1. Appointment check
  if (!input.hasAppointment || !input.appointmentId) {
    return {
      abdmLinkStatus: "not_eligible",
      abdmEligible: false,
      abdmIneligibleReason: "no_appointment",
    };
  }

  // 2. Appointment's workflow check (never encounter's)
  const allowedWorkflows = getAbdmAppointmentWorkflows(input.orgId);
  const procs = typeof window !== "undefined" ? getStoredProcesses() : [];
  const allowedNames = new Set(
    allowedWorkflows
      .map((id) => procs.find((p) => p.id === id)?.name?.trim().toLowerCase())
      .filter((n): n is string => Boolean(n))
  );
  const apptProcName = (
    input.appointmentProcessName ||
    procs.find((p) => p.id === input.appointmentProcessId)?.name ||
    ""
  )
    .trim()
    .toLowerCase();
  const isWorkflowSelected =
    (Boolean(input.appointmentProcessId) && allowedWorkflows.includes(input.appointmentProcessId!)) ||
    (Boolean(apptProcName) && allowedNames.has(apptProcName));
  if (!isWorkflowSelected) {
    return {
      abdmLinkStatus: "not_eligible",
      abdmEligible: false,
      abdmIneligibleReason: "workflow_not_selected",
    };
  }

  // 3. Template mapped (docs/staff forms) OR Link with ABHA ON (uploads)
  let recordType: AbdmRecordType | undefined;
  if (input.isUpload) {
    if (
      input.uploadLinkWithAbha &&
      input.uploadAbhaCategory &&
      ABDM_RECORD_TYPES.includes(input.uploadAbhaCategory)
    ) {
      recordType = input.uploadAbhaCategory;
    }
  } else if (input.templateKey) {
    recordType = resolveMappedAbdmRecordType(input.orgId, input.templateKey);
  }

  if (!recordType) {
    return {
      abdmLinkStatus: "not_eligible",
      abdmEligible: false,
      abdmIneligibleReason: "template_not_mapped",
    };
  }

  // 4. Patient ABHA address / mobile check
  const hasAbha = Boolean(input.patientAbhaAddress && input.patientAbhaAddress.trim());
  const hasMobile = Boolean(input.patientMobile && input.patientMobile.replace(/\D/g, "").length >= 10);

  if (!hasAbha) {
    if (hasMobile) {
      return {
        abdmLinkStatus: "sms_sent",
        abdmRecordType: recordType,
        abdmEligible: true,
      };
    }
    return {
      abdmLinkStatus: "not_eligible",
      abdmEligible: false,
      abdmIneligibleReason: "no_abha_or_mobile",
    };
  }

  // 5. Dev simulation mode (success / failure / no_confirmation)
  const mode = input.simMode ?? getAbdmLinkSimMode();
  if (mode === "failure") {
    return {
      abdmLinkStatus: "failed",
      abdmRecordType: recordType,
      abdmEligible: true,
      abdmLinkError: "ABDM gateway rejected care-context link (simulated failure).",
    };
  }
  if (mode === "no_confirmation") {
    return {
      abdmLinkStatus: "waiting",
      abdmRecordType: recordType,
      abdmEligible: true,
    };
  }

  // 6. One appointment = one ABHA visit; first eligible doc links, later ones send record update
  const visits = getAbhaVisits();
  const existingIdx = visits.findIndex(
    (v) => String(v.appointmentId) === String(input.appointmentId)
  );
  const nowIso = input.nowIso ?? new Date().toISOString();

  if (existingIdx >= 0) {
    const existing = visits[existingIdx];
    const updated: AbhaVisitRecord = {
      ...existing,
      linkedRecordIds: Array.from(new Set([...existing.linkedRecordIds, input.documentId])),
    };
    visits[existingIdx] = updated;
    saveAbhaVisits(visits);
    return {
      abdmLinkStatus: "linked",
      abdmRecordType: recordType,
      abdmEligible: true,
      abdmVisitId: updated.id,
      abdmVisitName: updated.name,
      abdmRecordUpdate: true,
    };
  }

  const visit: AbhaVisitRecord = {
    id: `abha-visit-${input.appointmentId}`,
    appointmentId: String(input.appointmentId),
    patientId: input.patientId,
    name: formatOpdVisitName(input.appointmentDate || nowIso.slice(0, 10), input.appointmentTime),
    linkedAt: nowIso,
    linkedRecordIds: [input.documentId],
  };
  saveAbhaVisits([visit, ...visits]);
  return {
    abdmLinkStatus: "linked",
    abdmRecordType: recordType,
    abdmEligible: true,
    abdmVisitId: visit.id,
    abdmVisitName: visit.name,
    abdmRecordUpdate: false,
  };
}
