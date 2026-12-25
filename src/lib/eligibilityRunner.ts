import { addActivityEntry } from "./activityLog";
import { spendCredits } from "./claimCredits";
import { getStoredClaims, saveClaim, type ClaimActivityItem } from "./claimsStore";
import { statusForStage } from "./claimStatus";
import { getClaimWorkflows, workflowOfClaim } from "./claimWorkflows";
import { getPolicy, saveClientInsurance, type ClientInsurance } from "./clientInsuranceStore";
import { getStoredClients, saveStoredClients } from "./clientsStore";
import {
  addEligibilityLog,
  type EligibilityLog,
  type EligibilityMethod,
  type EligibilityResultStatus,
} from "./eligibilityLogStore";
import { getStoredTeamMembers, saveStoredTeamMembers } from "./teamStore";

export interface DemoEligibilityRequest {
  region: "US" | "IN";
  covers?: "medical" | "vision" | "dental";
  memberId?: string;
  policyNo?: string;
  serviceDate: string;
  effectiveDate?: string;
  expiryDate?: string;
}

export interface DemoEligibilityResponse {
  status: EligibilityResultStatus;
  errorCode?: string;
  result: Record<string, unknown>;
}

/**
 * Deterministic demo payer response. Replace this single function when wiring a real clearinghouse/TPA API.
 */
export function requestEligibility(req: DemoEligibilityRequest): DemoEligibilityResponse {
  const idVal = (req.region === "IN" ? req.policyNo || req.memberId : req.memberId || req.policyNo || "").trim();
  const coverStart = req.effectiveDate || "";
  const coverEnd = req.expiryDate || "";

  if (idVal.endsWith("0000")) {
    return {
      status: "not_found",
      errorCode: "75",
      result: {
        result_status: "not_found",
        failure_reason: "The payer did not find this member. Check the ID, name and date of birth against the card.",
      },
    };
  }

  if (idVal.endsWith("1111")) {
    return {
      status: "not_found",
      errorCode: "71",
      result: {
        result_status: "not_found",
        failure_reason: "Date of birth does not match the payer's records.",
      },
    };
  }

  if (idVal.endsWith("4242")) {
    return {
      status: "could_not_check",
      errorCode: "42",
      result: {
        result_status: "could_not_check",
        failure_reason: "The payer is not responding. Try again later.",
      },
    };
  }

  const outsideDates =
    Boolean(req.serviceDate) &&
    ((Boolean(req.effectiveDate) && req.serviceDate < req.effectiveDate!) ||
      (Boolean(req.expiryDate) && req.serviceDate > req.expiryDate!));

  if (idVal.endsWith("9999") || outsideDates) {
    return {
      status: "inactive",
      result: {
        result_status: "inactive",
        cover_start: coverStart || undefined,
        cover_end: coverEnd || undefined,
      },
    };
  }

  if (req.region === "IN") {
    return {
      status: "active",
      result: {
        result_status: "active",
        cover_start: coverStart || undefined,
        cover_end: coverEnd || undefined,
        cashless_available: "Yes",
        sum_insured: 500000,
        cover_remaining: 320000,
        policy_copay_percent: 10,
        room_limit: "1% of sum insured per day",
        waiting_period: "Completed",
      },
    };
  }

  if (req.covers === "vision") {
    return {
      status: "active",
      result: {
        result_status: "active",
        cover_start: coverStart || undefined,
        cover_end: coverEnd || undefined,
        copay_amount: 25,
        exam_available_from: req.serviceDate,
        frames_allowance: 150,
        frames_available_from: req.serviceDate,
      },
    };
  }

  return {
    status: "active",
    result: {
      result_status: "active",
      cover_start: coverStart || undefined,
      cover_end: coverEnd || undefined,
      prior_auth_needed: "Not stated",
      network_status: "Not stated",
      copay_amount: 30,
      coinsurance_percent: 20,
      deductible_total: 1500,
      deductible_remaining: 400,
      oop_max: 5000,
      oop_left: 2900,
    },
  };
}

export interface RunEligibilityCheckInput {
  clientId: string;
  clientInsuranceId: string;
  claimId?: string;
  region: "US" | "IN";
  method: EligibilityMethod;
  serviceDate: string;
  providerId?: string;
  checkedBy: string;
  request: Record<string, unknown>;
  /** Staff-entered result values when method is "portal" or "phone". */
  manualResult?: Record<string, unknown>;
  /** Optional callback to persist organization NPI when no doctor is picked. */
  saveOrgNpi?: (npi: string) => void;
  orgNpi?: string;
}

export type RunEligibilityCheckResult =
  | { ok: true; log: EligibilityLog; creditsUsed: number; balance?: number }
  | { ok: false; error: string };

const STATUS_LABELS: Record<EligibilityResultStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  not_found: "Not found",
  could_not_check: "Could not check",
};

const numOrUndef = (v: unknown): number | undefined => {
  if (v === undefined || v === null || v === "") return undefined;
  const n = Number(v);
  return Number.isNaN(n) ? undefined : n;
};

/**
 * Single entry point for every eligibility check (Mantra demo, Portal, Phone).
 * Validates, writes missing source fields, logs the check, spends credits if applicable,
 * updates payer & claim, and records Activity entries.
 */
export function runEligibilityCheck(input: RunEligibilityCheckInput): RunEligibilityCheckResult {
  const policy = getPolicy(input.clientInsuranceId);
  if (!policy) return { ok: false, error: "Payer not found" };

  // 1. Save newly typed details to empty source records (never overwrite existing values)
  const req = input.request;
  const clients = getStoredClients();
  const cIdx = clients.findIndex((c) => String(c.id) === String(input.clientId));
  if (cIdx >= 0) {
    const c = clients[cIdx];
    const nextClient: any = { ...c };
    let changed = false;
    if (!c.name && req.elg_patient_name) {
      nextClient.name = String(req.elg_patient_name);
      changed = true;
    }
    const existingDob = c.dob || (c as any).dateOfBirth || (c as any).date_of_birth;
    if (!existingDob && req.elg_patient_dob) {
      nextClient.dob = String(req.elg_patient_dob);
      nextClient.dateOfBirth = String(req.elg_patient_dob);
      changed = true;
    }
    if (!(c as any).gender && req.elg_patient_sex) {
      nextClient.gender = String(req.elg_patient_sex);
      changed = true;
    }
    if (!c.phone && req.elg_patient_phone) {
      nextClient.phone = String(req.elg_patient_phone);
      changed = true;
    }
    if (changed) {
      const copy = [...clients];
      copy[cIdx] = nextClient;
      saveStoredClients(copy);
    }
  }

  // Save missing fields back to patient payer
  let updatedPolicy: ClientInsurance = { ...policy };
  let policyChanged = false;
  if (!policy.memberId && !policy.policyNo && (req.elg_member_id || req.elg_card_id)) {
    const val = String(req.elg_member_id || req.elg_card_id);
    updatedPolicy.memberId = val;
    if (!updatedPolicy.policyNo) updatedPolicy.policyNo = val;
    policyChanged = true;
  }
  if (!policy.policyNo && req.elg_policy_no) {
    updatedPolicy.policyNo = String(req.elg_policy_no);
    policyChanged = true;
  }
  if (!policy.groupNo && req.elg_group_number) {
    updatedPolicy.groupNo = String(req.elg_group_number);
    policyChanged = true;
  }
  if (!policy.planType && req.elg_plan_type) {
    updatedPolicy.planType = String(req.elg_plan_type);
    policyChanged = true;
  }
  if (!policy.tpaName && req.elg_tpa_name) {
    updatedPolicy.tpaName = String(req.elg_tpa_name);
    policyChanged = true;
  }
  if (!policy.corporateName && req.elg_corporate_name) {
    updatedPolicy.corporateName = String(req.elg_corporate_name);
    policyChanged = true;
  }
  if (!policy.employeeId && req.elg_employee_id) {
    updatedPolicy.employeeId = String(req.elg_employee_id);
    policyChanged = true;
  }
  if (!policy.validTill && req.elg_valid_till) {
    updatedPolicy.validTill = String(req.elg_valid_till);
    policyChanged = true;
  }
  if (!policy.relation && req.elg_relationship) {
    updatedPolicy.relation = String(req.elg_relationship);
    policyChanged = true;
  }
  if (!policy.holderName && req.elg_subscriber_name) {
    updatedPolicy.holderName = String(req.elg_subscriber_name);
    policyChanged = true;
  }
  if (!policy.subscriberDob && req.elg_subscriber_dob) {
    updatedPolicy.subscriberDob = String(req.elg_subscriber_dob);
    policyChanged = true;
  }
  if (policyChanged) {
    saveClientInsurance(updatedPolicy);
  }

  // Save typed NPI to picked doctor, or to organization if no doctor picked
  const typedNpi = typeof req.provider_npi === "string" ? req.provider_npi.trim() : "";
  if (typedNpi) {
    if (input.providerId) {
      const members = getStoredTeamMembers();
      const mIdx = members.findIndex((m) => String(m.id) === String(input.providerId));
      if (mIdx >= 0 && !(members[mIdx] as any).npi) {
        const nextMembers = [...members];
        nextMembers[mIdx] = { ...members[mIdx], npi: typedNpi } as any;
        saveStoredTeamMembers(nextMembers);
      }
    } else if (!input.orgNpi && input.saveOrgNpi) {
      input.saveOrgNpi(typedNpi);
    }
  }

  // 2. Get result (Mantra demo vs staff-entered Portal/Phone)
  let resultStatus: EligibilityResultStatus;
  let errorCode: string | undefined;
  let resultPayload: Record<string, unknown>;

  if (input.method === "mantra") {
    const demo = requestEligibility({
      region: input.region,
      covers: (req.elg_covers as any) || updatedPolicy.covers || "medical",
      memberId: String(req.elg_member_id || updatedPolicy.memberId || ""),
      policyNo: String(req.elg_policy_no || updatedPolicy.policyNo || ""),
      serviceDate: input.serviceDate,
      effectiveDate: updatedPolicy.effectiveDate,
      expiryDate: updatedPolicy.validTill,
    });
    resultStatus = demo.status;
    errorCode = demo.errorCode;
    resultPayload = demo.result;
  } else {
    const manual = input.manualResult || {};
    resultStatus = (manual.result_status as EligibilityResultStatus) || "active";
    resultPayload = { ...manual, result_status: resultStatus };
  }

  // 3. Credits: 5 for Mantra when Active, Inactive, or Not found; 0 for Could not check or manual methods
  let creditsUsed = 0;
  let balance: number | undefined;
  if (input.method === "mantra" && resultStatus !== "could_not_check") {
    const spent = spendCredits("eligibility", input.claimId || updatedPolicy.id);
    if (spent.ok === false) {
      return {
        ok: false,
        error: `Not enough credits: Verify eligibility needs ${spent.needed}, you have ${spent.balance}`,
      };
    }
    creditsUsed = 5;
    balance = spent.balance;
  }

  // 4. Add the log (never skipped, even for failed checks)
  const log = addEligibilityLog({
    clientId: input.clientId,
    clientInsuranceId: updatedPolicy.id,
    insurerId: updatedPolicy.insurerId || undefined,
    insurerName: updatedPolicy.insurerName,
    claimId: input.claimId,
    region: input.region,
    method: input.method,
    source: input.method === "mantra" ? "demo" : "staff",
    status: resultStatus,
    serviceDate: input.serviceDate,
    request: { ...req },
    result: resultPayload,
    errorCode,
    creditsUsed,
    checkedBy: input.checkedBy,
  });

  // 5. Update payer (only for Active or Inactive; past service date does not replace a check for today or later)
  const todayStr = new Date().toISOString().slice(0, 10);
  const existingServiceDate = updatedPolicy.eligibility?.serviceDate;
  const isOlderCheckThanCurrent =
    Boolean(input.serviceDate && input.serviceDate < todayStr) &&
    Boolean(existingServiceDate && existingServiceDate >= todayStr);

  if (!isOlderCheckThanCurrent) {
    if (resultStatus === "active") {
      updatedPolicy = {
        ...updatedPolicy,
        eligibility: {
          status: "verified",
          checkedAt: log.checkedAt,
          serviceDate: input.serviceDate,
          logId: log.id,
          copay: numOrUndef(resultPayload.copay_amount),
          coinsurancePercent: numOrUndef(resultPayload.coinsurance_percent),
          deductibleLeft: numOrUndef(resultPayload.deductible_remaining),
          coverLeft: numOrUndef(resultPayload.cover_remaining),
          copayPercent: numOrUndef(resultPayload.policy_copay_percent),
          roomRentLimit:
            typeof resultPayload.room_limit === "string" && resultPayload.room_limit
              ? resultPayload.room_limit
              : undefined,
        },
      };
      saveClientInsurance(updatedPolicy);
    } else if (resultStatus === "inactive") {
      updatedPolicy = {
        ...updatedPolicy,
        eligibility: {
          status: "inactive",
          checkedAt: log.checkedAt,
          serviceDate: input.serviceDate,
          logId: log.id,
        },
      };
      saveClientInsurance(updatedPolicy);
    }
  }

  // 5b. Update claim if started from a claim
  if (input.claimId) {
    const claim = getStoredClaims().find((c) => c.id === input.claimId);
    if (claim) {
      const wf = workflowOfClaim(claim, getClaimWorkflows());
      const alreadySent = Boolean(claim.submittedAt || claim.raisedAt);
      const actEntry: ClaimActivityItem = {
        id: `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        text: `Eligibility checked with ${updatedPolicy.insurerName}: ${STATUS_LABELS[resultStatus]} (${log.id})`,
        at: log.checkedAt,
      };
      let nextClaim = {
        ...claim,
        updatedAt: log.checkedAt,
        claimActivity: [actEntry, ...(claim.claimActivity || [])],
      };

      if (resultStatus === "active") {
        const target = !alreadySent ? wf.stages.find((s) => s.systemCategory === "verified_coverage") : undefined;
        const curIdx = wf.stages.findIndex((s) => s.id === claim.currentStageId);
        const tgtIdx = target ? wf.stages.findIndex((s) => s.id === target.id) : -1;
        const canMoveForward = Boolean(target && tgtIdx > curIdx);
        nextClaim = {
          ...nextClaim,
          eligibility: { verified: true, at: log.checkedAt, logId: log.id } as any,
          ...(canMoveForward && target
            ? {
                status: statusForStage(target, claim.status),
                currentStageId: target.id,
                statusLabel: target.name,
              }
            : {}),
        };
      } else if (resultStatus === "inactive") {
        nextClaim = {
          ...nextClaim,
          eligibility: { verified: false, at: log.checkedAt, logId: log.id } as any,
        };
      }

      saveClaim(nextClaim);
    }
  }

  // 6. Add one line to Contact Activity
  addActivityEntry({
    clientId: String(input.clientId),
    processId: "insurance",
    processName: "Insurance",
    type: "field_update",
    refId: log.id,
    status: resultStatus === "active" ? "success" : "failed",
    details: {
      primary: `Eligibility checked with ${updatedPolicy.insurerName}: ${STATUS_LABELS[resultStatus]}`,
      secondary: `${log.id} · Service date ${input.serviceDate}`,
    },
  });

  return { ok: true, log, creditsUsed, balance };
}
