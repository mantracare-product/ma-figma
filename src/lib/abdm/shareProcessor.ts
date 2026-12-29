/**
 * Pure matching, visit, workflow-stage, and queue-token processor for ABDM Scan & Share.
 * Called by both the dev-only Scan Simulator (in-memory, no writes) and
 * mockService.receiveScan / the future /api/v3/hip/patient/share handler.
 */

import { TOKEN_VALID_MINUTES } from "./types";
import type {
  AbdmAuditEvent,
  AbdmGender,
  AbdmWorkflowRule,
  AbhaLink,
  AbhaProfile,
  QueueToken,
} from "./types";

export const tokenExpiry = (nowIso: string): string =>
  new Date(new Date(nowIso).getTime() + TOKEN_VALID_MINUTES * 60_000).toISOString();

export interface SharePatientRecord {
  id: string;
  orgId?: string;
  name: string;
  phone?: string;
  gender?: string;
  dateOfBirth?: string;
  address?: string;
  /** Open process IDs or names currently active on the patient. */
  openProcesses?: string[];
}

export interface ShareVisitRecord {
  id: string;
  orgId: string;
  patientId: string;
  patientName: string;
  location: string;
  counterCode: string;
  date: string;
  status: "open" | "closed";
  processId?: string;
  stageId?: string;
  createdAt: string;
}

export interface ShareInputState {
  orgId: string;
  patients: SharePatientRecord[];
  links: Array<AbhaLink & { orgId?: string }>;
  queue: QueueToken[];
  visits: ShareVisitRecord[];
}

export interface ShareCounterConfig {
  location: string;
  counterCode: string;
  counterName?: string;
  workflowRules?: AbdmWorkflowRule[];
  /** Optional mapping from processId -> processName for matching "Patient Encounter" or open processes. */
  processNamesById?: Record<string, string>;
}

export interface ShareEventInput {
  requestId: string;
  location: string;
  counterCode: string;
  profile?: AbhaProfile;
  /** Case 8: patient declined consent in the ABHA app. */
  consentDeclined?: boolean;
  /** Case 9: ABDM share failed or timed out (~30s). */
  shareError?: {
    code: string;
    message: string;
    timedOutAfterSec?: number;
  };
}

export interface ShareProcessorIds {
  nowIso: string;
  tokenId: string;
  patientId: string;
  visitId: string;
  auditId: string;
}

export type MatchConfidence = "certain" | "unsure" | "none";
export type PatientAction = "create" | "reuse" | "update_abha_address" | "review" | "none";
export type ShareOutcome =
  | "token_created"
  | "existing_token"
  | "review_required"
  | "consent_declined"
  | "share_failed";

export interface ShareProcessResult {
  outcome: ShareOutcome;
  match: MatchConfidence;
  patientAction: PatientAction;
  patientId?: string;
  possiblePatientIds: string[];
  updatedAbhaAddress?: string;
  existingTokenNumber?: number;
  token: QueueToken | null;
  visit: ShareVisitRecord | null;
  workflowRule: AbdmWorkflowRule | null;
  workflowRules: AbdmWorkflowRule[];
  auditEvent: AbdmAuditEvent | null;
  /** Safe error message without PII (for Case 9). */
  safeErrorMessage?: string;
}

export const normName = (v?: string): string =>
  (v || "").toLowerCase().trim().replace(/\s+/g, " ");

export const last10 = (v?: string): string =>
  (v || "").replace(/\D/g, "").slice(-10);

export const knownGender = (v?: string): AbdmGender | "" => {
  if (!v) return "";
  const m = /^(male|female|other|m|f|o)$/i.exec(v.trim());
  return m ? (m[1][0].toUpperCase() as AbdmGender) : "";
};

function resolveWorkflowRules(
  patientOpenProcesses: string[] | undefined,
  counterRules: AbdmWorkflowRule[] | undefined,
  processNamesById?: Record<string, string>
): AbdmWorkflowRule[] {
  const rules = (counterRules ?? []).filter((r) => Boolean(r.processId));
  if (rules.length === 0) return [];

  const openSet = new Set((patientOpenProcesses ?? []).map((p) => normName(p)));
  const isOpenMatch = (r: AbdmWorkflowRule) => {
    const pName = processNamesById?.[r.processId];
    return openSet.has(normName(r.processId)) || (pName ? openSet.has(normName(pName)) : false);
  };
  const isEncounter = (r: AbdmWorkflowRule) => {
    const pName = processNamesById?.[r.processId] ?? r.processId;
    return normName(pName) === "patient encounter";
  };

  // Order: matching open processes first, then Patient Encounter, then all remaining configured rules.
  const openMatches = openSet.size > 0 ? rules.filter(isOpenMatch) : [];
  const encounterMatches = rules.filter((r) => !openMatches.includes(r) && isEncounter(r));
  const rest = rules.filter((r) => !openMatches.includes(r) && !encounterMatches.includes(r));
  return [...openMatches, ...encounterMatches, ...rest];
}

export function classifyAbhaMatch(
  orgId: string,
  profile: AbhaProfile,
  patients: SharePatientRecord[],
  links: Array<AbhaLink & { orgId?: string }>
): {
  match: MatchConfidence;
  matchedPatientId?: string;
  possiblePatientIds: string[];
  needsAddressUpdate: boolean;
} {
  const orgPatients = patients.filter((p) => !p.orgId || p.orgId === orgId);
  const orgLinks = links.filter((l) => !l.orgId || l.orgId === orgId);
  const linkedPatientIds = new Set(orgLinks.map((l) => l.patientId));

  const abhaMatchingLinks = orgLinks.filter(
    (l) =>
      (profile.abhaNumber && l.abhaNumber === profile.abhaNumber) ||
      (profile.abhaAddress && l.addresses.includes(profile.abhaAddress))
  );

  if (abhaMatchingLinks.length === 1) {
    const link = abhaMatchingLinks[0];
    const patient = orgPatients.find((p) => p.id === link.patientId);
    if (patient) {
      const sameName = normName(patient.name) === normName(profile.name);
      const pg = knownGender(patient.gender);
      const sameGender = pg !== "" && pg === profile.gender;
      const sameDob = !patient.dateOfBirth || patient.dateOfBirth === profile.dateOfBirth;

      if (sameName && sameGender && sameDob) {
        return {
          match: "certain",
          matchedPatientId: patient.id,
          possiblePatientIds: [],
          needsAddressUpdate: Boolean(
            profile.abhaAddress && !link.addresses.includes(profile.abhaAddress)
          ),
        };
      }
      // ABHA matched, but name / gender / DOB differs -> Unsure
      return {
        match: "unsure",
        possiblePatientIds: [patient.id],
        needsAddressUpdate: false,
      };
    }
  } else if (abhaMatchingLinks.length > 1) {
    return {
      match: "unsure",
      possiblePatientIds: Array.from(new Set(abhaMatchingLinks.map((l) => l.patientId))),
      needsAddressUpdate: false,
    };
  }

  // No certain ABHA link match: check name or mobile among org patients.
  // Note:
  // - Name, mobile and gender matching a patient with NO ABHA linked is UNSURE.
  // - Only name or only mobile matching is UNSURE (mobile alone never merges).
  // - More than one patient matching is UNSURE.
  const profName = normName(profile.name);
  const profMobile = last10(profile.mobile);

  const candidates = orgPatients.filter((p) => {
    const nameHit = Boolean(profName && normName(p.name) === profName);
    const mobileHit = Boolean(profMobile && last10(p.phone) === profMobile);
    if (!nameHit && !mobileHit) return false;
    // If patient already has a DIFFERENT ABHA linked and neither name+mobile both match, still allow review if mobile/name hits
    void linkedPatientIds;
    return true;
  });

  if (candidates.length > 0) {
    return {
      match: "unsure",
      possiblePatientIds: candidates.map((c) => c.id),
      needsAddressUpdate: false,
    };
  }

  return {
    match: "none",
    possiblePatientIds: [],
    needsAddressUpdate: false,
  };
}

export function processPatientShare(
  state: ShareInputState,
  share: ShareEventInput,
  counter: ShareCounterConfig,
  ids: ShareProcessorIds
): ShareProcessResult {
  const today = ids.nowIso.slice(0, 10);

  // Case 8: Patient does not agree
  if (share.consentDeclined) {
    return {
      outcome: "consent_declined",
      match: "none",
      patientAction: "none",
      possiblePatientIds: [],
      token: null,
      visit: null,
      workflowRule: null,
      workflowRules: [],
      auditEvent: null,
    };
  }

  // Case 9: Sharing fails or times out (~30s)
  if (share.shareError || !share.profile) {
    const code = share.shareError?.code ?? "ABDM_SHARE_TIMEOUT";
    const msg =
      share.shareError?.message ??
      "ABDM share timed out after 30s. No partial data saved; register manually.";
    return {
      outcome: "share_failed",
      match: "none",
      patientAction: "none",
      possiblePatientIds: [],
      token: null,
      visit: null,
      workflowRule: null,
      workflowRules: [],
      safeErrorMessage: msg,
      auditEvent: {
        id: ids.auditId,
        actor: "abdm-hip",
        action: `hip.share.error:${code}`,
        at: ids.nowIso,
        result: "failed",
      },
    };
  }

  const { profile } = share;
  const sameCounterToday = state.queue.filter(
    (t) =>
      t.date === today &&
      t.location === share.location &&
      t.counterCode === share.counterCode
  );

  // Case 5 / Req #4: Same QR while waiting or called -> match on ABHA identity (or requestId)
  const activeExisting = sameCounterToday.find(
    (t) =>
      t.status !== "done" &&
      !(t.expiresAt && t.expiresAt <= ids.nowIso) &&
      (t.requestIds.includes(share.requestId) ||
        (profile.abhaNumber && t.profile.abhaNumber === profile.abhaNumber) ||
        (profile.abhaAddress && t.profile.abhaAddress === profile.abhaAddress))
  );

  if (activeExisting) {
    const updatedToken: QueueToken = activeExisting.requestIds.includes(share.requestId)
      ? activeExisting
      : { ...activeExisting, requestIds: [...activeExisting.requestIds, share.requestId] };

    return {
      outcome: "existing_token",
      match: activeExisting.match === "check" ? "unsure" : activeExisting.match === "existing" ? "certain" : "none",
      patientAction: "none",
      patientId: activeExisting.patientId,
      possiblePatientIds: activeExisting.possiblePatientIds,
      existingTokenNumber: activeExisting.number,
      token: updatedToken,
      visit: null,
      workflowRule: null,
      workflowRules: [],
      auditEvent: null,
    };
  }

  const classification = classifyAbhaMatch(
    state.orgId,
    profile,
    state.patients,
    state.links
  );

  const nextTokenNumber =
    sameCounterToday.reduce((max, t) => Math.max(max, t.number), 0) + 1;

  // Case 3 / Req #1 & #5: Unsure match -> issue queue token marked "check" (Review),
  // but do NOT create/attach Encounter or assign workflow stage until reception resolves.
  if (classification.match === "unsure") {
    const token: QueueToken = {
      id: ids.tokenId,
      location: share.location,
      counterCode: share.counterCode,
      date: today,
      number: nextTokenNumber,
      status: "waiting",
      match: "check",
      possiblePatientIds: classification.possiblePatientIds,
      profile,
      requestIds: [share.requestId],
      sentToPatientApp: true,
      expiresAt: tokenExpiry(ids.nowIso),
    };

    return {
      outcome: "review_required",
      match: "unsure",
      patientAction: "review",
      possiblePatientIds: classification.possiblePatientIds,
      token,
      visit: null,
      workflowRule: null,
      workflowRules: [],
      auditEvent: null,
    };
  }

  // Case 1 (None -> create patient) or Cases 2, 4, 6, 7 (Certain -> reuse / update ABHA address)
  const isNew = classification.match === "none";
  const patientId = isNew ? ids.patientId : classification.matchedPatientId!;
  const matchedPatient = isNew
    ? undefined
    : state.patients.find((p) => p.id === patientId && (!p.orgId || p.orgId === state.orgId));

  const workflowRules = resolveWorkflowRules(
    matchedPatient?.openProcesses,
    counter.workflowRules,
    counter.processNamesById
  );
  const workflowRule = workflowRules[0] ?? null;

  const token: QueueToken = {
    id: ids.tokenId,
    location: share.location,
    counterCode: share.counterCode,
    date: today,
    number: nextTokenNumber,
    status: "waiting",
    match: isNew ? "new" : "existing",
    patientId,
    possiblePatientIds: [],
    profile,
    requestIds: [share.requestId],
    sentToPatientApp: true,
    expiresAt: tokenExpiry(ids.nowIso),
  };

  const visit: ShareVisitRecord = {
    id: ids.visitId,
    orgId: state.orgId,
    patientId,
    patientName: matchedPatient?.name ?? profile.name,
    location: share.location,
    counterCode: share.counterCode,
    date: today,
    status: "open",
    processId: workflowRule?.processId,
    stageId: workflowRule?.stageId,
    createdAt: ids.nowIso,
  };

  return {
    outcome: "token_created",
    match: classification.match,
    patientAction: isNew
      ? "create"
      : classification.needsAddressUpdate
      ? "update_abha_address"
      : "reuse",
    patientId,
    possiblePatientIds: [],
    updatedAbhaAddress: classification.needsAddressUpdate ? profile.abhaAddress : undefined,
    token,
    visit,
    workflowRule,
    workflowRules,
    auditEvent: null,
  };
}

export function resolveShareMatch(
  token: QueueToken,
  chosenPatient: SharePatientRecord | null,
  counter: ShareCounterConfig,
  ids: Pick<ShareProcessorIds, "nowIso" | "patientId" | "visitId"> & { orgId: string }
): {
  resolvedToken: QueueToken;
  visit: ShareVisitRecord;
  workflowRule: AbdmWorkflowRule | null;
  workflowRules: AbdmWorkflowRule[];
} {
  const patientId = chosenPatient ? chosenPatient.id : ids.patientId;
  const workflowRules = resolveWorkflowRules(
    chosenPatient?.openProcesses,
    counter.workflowRules,
    counter.processNamesById
  );
  const workflowRule = workflowRules[0] ?? null;

  const resolvedToken: QueueToken = {
    ...token,
    patientId,
    match: chosenPatient ? "existing" : "new",
    possiblePatientIds: [],
  };

  const visit: ShareVisitRecord = {
    id: ids.visitId,
    orgId: ids.orgId,
    patientId,
    patientName: chosenPatient?.name ?? token.profile.name,
    location: token.location,
    counterCode: token.counterCode,
    date: token.date,
    status: "open",
    processId: workflowRule?.processId,
    stageId: workflowRule?.stageId,
    createdAt: ids.nowIso,
  };

  return { resolvedToken, visit, workflowRule, workflowRules };
}
