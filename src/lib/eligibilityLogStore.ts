import { getClientInsurance, statusOf } from "./clientInsuranceStore";
import { getStoredClaims, INDIA_PAYERS, POPULAR_PAYERS } from "./claimsStore";
import { isFreshWorkspace } from "./onboardingWorkspace";

export const ELIGIBILITY_LOGS_KEY = "mantra_eligibility_logs_v1";
export const ELIGIBILITY_LOGS_CHANGED_EVENT = "mantra_eligibility_logs_changed";
const MIGRATION_FLAG_KEY = "mantra_eligibility_logs_migrated_v1";

export type EligibilityMethod = "mantra" | "portal" | "phone";
export type EligibilitySource = "demo" | "staff" | "imported";
export type EligibilityResultStatus = "active" | "inactive" | "not_found" | "could_not_check";

export interface EligibilityLog {
  id: string; // ELG-2026-0001
  clientId: string;
  clientInsuranceId: string;
  insurerId?: string;
  insurerName: string;
  claimId?: string;
  region: "US" | "IN";
  method?: EligibilityMethod;
  source: EligibilitySource;
  status: EligibilityResultStatus;
  serviceDate: string;
  request: Record<string, unknown>;
  result: Record<string, unknown>;
  errorCode?: string;
  creditsUsed: number;
  checkedBy: string;
  checkedAt: string;
  npiToSend?: "organization" | "provider";
  npiSent?: string;
  providerName?: string;
}

const storageKey = () =>
  isFreshWorkspace()
    ? `eligibility_logs_${localStorage.getItem("signup_org_id") || "signup"}`
    : ELIGIBILITY_LOGS_KEY;

function readRaw(): EligibilityLog[] {
  try {
    const raw = localStorage.getItem(storageKey());
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => x && x.id && x.clientId) : [];
  } catch {
    return [];
  }
}

function writeRaw(list: EligibilityLog[]): void {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(list));
  } catch {
    /* ignore storage quota errors */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(ELIGIBILITY_LOGS_CHANGED_EVENT));
  }
}

function nextLogId(existing: EligibilityLog[], checkedAt: string): string {
  const year = (checkedAt || new Date().toISOString()).slice(0, 4) || String(new Date().getFullYear());
  const prefix = `ELG-${year}-`;
  let maxSeq = 0;
  for (const item of existing) {
    if (typeof item.id === "string" && item.id.startsWith(prefix)) {
      const n = parseInt(item.id.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

/**
 * One-time import of pre-existing eligibility results on patient payers and claims.
 * Safe to call repeatedly; guarded by a version flag.
 */
export function migrateLegacyEligibilityLogs(): void {
  if (typeof window === "undefined") return;
  try {
    if (localStorage.getItem(MIGRATION_FLAG_KEY) === "1") return;
    const existing = readRaw();
    const policies = getClientInsurance();
    const claims = getStoredClaims();
    const toAdd: EligibilityLog[] = [];
    const seenPolicyKey = new Set<string>();

    const inferRegion = (insurerId?: string, insurerName?: string): "US" | "IN" => {
      if (insurerId && INDIA_PAYERS.some((p) => p.id === insurerId)) return "IN";
      if (insurerName && INDIA_PAYERS.some((p) => p.name.toLowerCase() === insurerName.toLowerCase())) return "IN";
      if (insurerId && POPULAR_PAYERS.some((p) => p.id === insurerId)) return "US";
      return "US";
    };

    for (const pol of policies) {
      const st = pol.eligibility?.status;
      if (st !== "verified" && st !== "inactive") continue;
      const checkedAt = pol.eligibility?.checkedAt || new Date().toISOString();
      const linkedClaim = claims.find(
        (c) =>
          c.insuranceId === pol.id &&
          c.eligibility?.verified &&
          (!pol.eligibility?.checkedAt || !c.eligibility?.at || c.eligibility.at.slice(0, 16) === pol.eligibility.checkedAt.slice(0, 16))
      );
      const region = linkedClaim?.region || inferRegion(pol.insurerId, pol.insurerName);
      const status: EligibilityResultStatus = st === "verified" ? "active" : "inactive";
      const serviceDate = pol.eligibility?.serviceDate || linkedClaim?.serviceDate || checkedAt.slice(0, 10);

      const id = nextLogId([...existing, ...toAdd], checkedAt);
      const log: EligibilityLog = {
        id,
        clientId: pol.clientId,
        clientInsuranceId: pol.id,
        insurerId: pol.insurerId || undefined,
        insurerName: pol.insurerName,
        claimId: linkedClaim?.id,
        region,
        method: undefined,
        source: "imported",
        status,
        serviceDate,
        request: {
          elg_payer_name: pol.insurerName,
          elg_member_id: pol.memberId || pol.policyNo,
          elg_policy_no: pol.policyNo,
          elg_covers: pol.covers || "medical",
          service_date: region === "US" ? serviceDate : undefined,
          admission_date: region === "IN" ? serviceDate : undefined,
        },
        result: {
          result_status: status,
          copay_amount: pol.eligibility?.copay,
          coinsurance_percent: pol.eligibility?.coinsurancePercent,
          deductible_remaining: pol.eligibility?.deductibleLeft,
          cover_remaining: pol.eligibility?.coverLeft,
          policy_copay_percent: pol.eligibility?.copayPercent,
          room_limit: pol.eligibility?.roomRentLimit,
        },
        creditsUsed: 0,
        checkedBy: "—",
        checkedAt,
      };
      toAdd.push(log);
      seenPolicyKey.add(`${pol.id}:${checkedAt.slice(0, 16)}`);
    }

    for (const c of claims) {
      if (!c.eligibility?.verified || !c.insuranceId) continue;
      const pol = policies.find((p) => p.id === c.insuranceId);
      if (!pol) continue;
      const checkedAt = c.eligibility.at || c.updatedAt || new Date().toISOString();
      const key = `${pol.id}:${checkedAt.slice(0, 16)}`;
      if (seenPolicyKey.has(key)) continue;
      // Avoid duplicate if an imported log for this claim already exists
      if (toAdd.some((l) => l.claimId === c.id) || existing.some((l) => l.claimId === c.id)) continue;

      const region = c.region || inferRegion(pol.insurerId, pol.insurerName);
      const serviceDate = c.serviceDate || checkedAt.slice(0, 10);
      const id = nextLogId([...existing, ...toAdd], checkedAt);
      toAdd.push({
        id,
        clientId: pol.clientId,
        clientInsuranceId: pol.id,
        insurerId: pol.insurerId || undefined,
        insurerName: pol.insurerName,
        claimId: c.id,
        region,
        method: undefined,
        source: "imported",
        status: "active",
        serviceDate,
        request: {
          elg_payer_name: pol.insurerName,
          elg_member_id: pol.memberId || pol.policyNo,
          elg_policy_no: pol.policyNo,
          elg_covers: pol.covers || "medical",
          service_date: region === "US" ? serviceDate : undefined,
          admission_date: region === "IN" ? serviceDate : undefined,
        },
        result: {
          result_status: "active",
          copay_amount: pol.eligibility?.copay,
          coinsurance_percent: pol.eligibility?.coinsurancePercent,
          deductible_remaining: pol.eligibility?.deductibleLeft,
        },
        creditsUsed: 0,
        checkedBy: "—",
        checkedAt,
      });
      seenPolicyKey.add(key);
    }

    if (toAdd.length > 0) {
      writeRaw([...toAdd.reverse(), ...existing]);
    }
    localStorage.setItem(MIGRATION_FLAG_KEY, "1");
  } catch (e) {
    console.warn("Failed to migrate legacy eligibility logs", e);
  }
}

export function getEligibilityLogs(): EligibilityLog[] {
  migrateLegacyEligibilityLogs();
  return readRaw().sort((a, b) => (b.checkedAt || "").localeCompare(a.checkedAt || ""));
}

export function getEligibilityLog(id: string): EligibilityLog | undefined {
  return getEligibilityLogs().find((l) => l.id === id);
}

/**
 * Logs for a given client and insurance company (matches insurerId, or insurerName if insurerId is missing).
 * Includes older policies with the same insurance company, excludes other companies.
 */
export function getLogsFor(
  clientId: string,
  insurer: { insurerId?: string; insurerName?: string }
): EligibilityLog[] {
  const targetId = (insurer.insurerId || "").trim();
  const targetName = (insurer.insurerName || "").trim().toLowerCase();
  return getEligibilityLogs().filter((l) => {
    if (String(l.clientId) !== String(clientId)) return false;
    if (targetId && l.insurerId) return l.insurerId === targetId;
    if (targetName) return (l.insurerName || "").trim().toLowerCase() === targetName;
    return false;
  });
}

export function addEligibilityLog(
  input: Omit<EligibilityLog, "id" | "checkedAt"> & { checkedAt?: string }
): EligibilityLog {
  migrateLegacyEligibilityLogs();
  const existing = readRaw();
  const checkedAt = input.checkedAt || new Date().toISOString();
  const log: EligibilityLog = {
    ...input,
    id: nextLogId(existing, checkedAt),
    checkedAt,
  };
  writeRaw([log, ...existing]);
  return log;
}

export function isPolicyActive(p: { status?: "active" | "archived" }): boolean {
  return statusOf(p) === "active";
}
