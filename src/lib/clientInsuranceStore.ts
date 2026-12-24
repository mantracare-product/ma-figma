import { INDIA_PAYERS, POPULAR_PAYERS } from "./claimsStore";
import { isFreshWorkspace } from "./onboardingWorkspace";

/**
 * Insurance policies saved on the client. Claims and invoices pick from these.
 * Replaces the per-appointment insurance entry (`mantra_appt_insurance_v1`).
 */
export interface ClientInsurance {
  id: string;
  clientId: string;
  insurerId: string;
  insurerName: string;
  tpaName?: string;
  policyNo: string;
  memberId?: string;
  groupNo?: string;
  holderName?: string;
  relation?: string;
  validTill?: string;
  priority: "primary" | "secondary";
  /** EDI payer id. Empty for payers without one (do not invent ids). */
  payerId?: string;
  /** Which kind of care this policy pays for. Records without it read as "medical". */
  covers?: InsuranceCovers;
  planType?: string;
  effectiveDate?: string;
  subscriberDob?: string;
  cardFront?: string;
  cardBack?: string;
  corporateName?: string;
  employeeId?: string;
  /** Records without it read as "active". */
  status?: "active" | "archived";
  eligibility?: {
    status: "verified" | "not_checked" | "inactive";
    checkedAt?: string;
    serviceDate?: string;
    logId?: string;
    copay?: number;
    coinsurancePercent?: number;
    deductibleLeft?: number;
    coverLeft?: number;
    copayPercent?: number;
    roomRentLimit?: string;
  };
}

export type InsuranceCovers = "medical" | "vision" | "dental";

export const coversOf = (p: Pick<ClientInsurance, "covers">): InsuranceCovers => p.covers ?? "medical";
export const statusOf = (p: Pick<ClientInsurance, "status">): "active" | "archived" => p.status ?? "active";

export const CLIENT_INSURANCE_KEY = "mantra_client_insurance_v1";
export const CLIENT_INSURANCE_CHANGED_EVENT = "mantra_client_insurance_changed";
const APPT_INS_KEY = "mantra_appt_insurance_v1";

const storageKey = () =>
  isFreshWorkspace() ? `client_insurance_${localStorage.getItem("signup_org_id") || "signup"}` : CLIENT_INSURANCE_KEY;

export function getClientInsurance(): ClientInsurance[] {
  try {
    const raw = localStorage.getItem(storageKey());
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((p) => p && p.id && p.clientId) : [];
  } catch {
    return [];
  }
}

/** Active payers only unless `includeArchived`. Sorted primary first. */
export function getPoliciesForClient(clientId: string, includeArchived = true): ClientInsurance[] {
  return getClientInsurance()
    .filter((p) => String(p.clientId) === String(clientId) && (includeArchived || statusOf(p) === "active"))
    .sort((a, b) => (a.priority === b.priority ? 0 : a.priority === "primary" ? -1 : 1));
}

export function getPolicy(id?: string): ClientInsurance | undefined {
  return id ? getClientInsurance().find((p) => p.id === id) : undefined;
}

function write(list: ClientInsurance[]) {
  localStorage.setItem(storageKey(), JSON.stringify(list));
  window.dispatchEvent(new Event(CLIENT_INSURANCE_CHANGED_EVENT));
}

export const newPolicyId = () => `pol-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

/**
 * The active primary payer the patient already has for this coverage, other than `policy`.
 * The Payer drawer asks "make the first one secondary?" when this returns a record.
 */
export function conflictingPrimary(policy: ClientInsurance, list: ClientInsurance[] = getClientInsurance()): ClientInsurance | undefined {
  if (policy.priority !== "primary" || statusOf(policy) !== "active") return undefined;
  return list.find(
    (p) =>
      String(p.clientId) === String(policy.clientId) &&
      p.id !== policy.id &&
      p.priority === "primary" &&
      statusOf(p) === "active" &&
      coversOf(p) === coversOf(policy),
  );
}

/**
 * Add or update one policy. One active primary per patient for each `covers` value:
 * saving a second primary makes the first one secondary (callers ask the user first, see `conflictingPrimary`).
 */
export function saveClientInsurance(policy: ClientInsurance): ClientInsurance {
  let list = getClientInsurance();
  const clash = conflictingPrimary(policy, list);
  if (clash) list = list.map((p) => (p.id === clash.id ? { ...p, priority: "secondary" as const } : p));
  const i = list.findIndex((p) => p.id === policy.id);
  if (i >= 0) list[i] = policy;
  else list.push(policy);
  write(list);
  return policy;
}

export function deleteClientInsurance(id: string): void {
  write(getClientInsurance().filter((p) => p.id !== id));
}

type OldApptInsurance = { payerId: string; policyNo: string; region?: "IN" | "US"; status?: string };

/**
 * One-time move of the per-appointment entries into client policies.
 * `clientIdOf` finds the client for an appointment. Entries it cannot resolve stay where they were,
 * so nothing is lost. Entries already moved (same client, insurer and policy no.) are not added twice.
 */
export function migrateApptInsurance(clientIdOf: (appointmentId: string) => string | undefined): number {
  let old: Record<string, OldApptInsurance> = {};
  try {
    old = JSON.parse(localStorage.getItem(APPT_INS_KEY) || "{}") || {};
  } catch {
    return 0;
  }
  const keep: Record<string, OldApptInsurance> = {};
  let moved = 0;
  const list = getClientInsurance();
  for (const [apptId, e] of Object.entries(old)) {
    const clientId = e && clientIdOf(apptId);
    if (!e || !clientId) {
      if (e) keep[apptId] = e;
      continue;
    }
    const dup = list.some((p) => String(p.clientId) === String(clientId) && p.insurerId === e.payerId && p.policyNo === e.policyNo);
    if (!dup) {
      const payer = [...INDIA_PAYERS, ...POPULAR_PAYERS].find((x) => x.id === e.payerId);
      list.push({
        id: newPolicyId(),
        clientId: String(clientId),
        insurerId: e.payerId,
        insurerName: payer?.name ?? e.payerId,
        policyNo: e.policyNo,
        priority: list.some((p) => String(p.clientId) === String(clientId) && p.priority === "primary") ? "secondary" : "primary",
      });
      moved++;
    }
  }
  if (moved) write(list);
  if (Object.keys(keep).length) localStorage.setItem(APPT_INS_KEY, JSON.stringify(keep));
  else localStorage.removeItem(APPT_INS_KEY);
  return moved;
}

// ─── One-time move of the Overview "Insurance Providers" rows ────────────────

const OVERVIEW_MIGRATED_KEY = "mantra_overview_insurance_migrated_v1";

type OverviewRow = Record<string, any>;
const OVERVIEW_GROUPS: Array<[key: string, status: "active" | "archived"]> = [
  ["active_insurances_group", "active"],
  ["archived_insurances_group", "archived"],
];

/** Match a typed provider name to a known payer (exact, then contains). Returns undefined when nothing fits. */
export function matchPayerByName(name: string) {
  const n = (name || "").trim().toLowerCase();
  if (!n) return undefined;
  const all = [...POPULAR_PAYERS, ...INDIA_PAYERS];
  if (n.length < 4) return all.find((p) => p.name.toLowerCase() === n);
  return (
    all.find((p) => p.name.toLowerCase() === n) ||
    all.find((p) => p.name.toLowerCase().startsWith(n) || n.startsWith(p.name.toLowerCase()))
  );
}

/**
 * Copy every contact's Overview insurance rows into this store, once. The old rows stay on the contact
 * (nothing is deleted). Rows already copied (same contact, provider and policy no.) are skipped.
 * `clients` is passed in so the function stays pure and testable.
 */
export function migrateOverviewInsurance(clients: Array<Record<string, any>>, force = false): number {
  try {
    if (!force && localStorage.getItem(OVERVIEW_MIGRATED_KEY)) return 0;
  } catch { return 0; }
  const list = getClientInsurance();
  let moved = 0;
  for (const c of clients || []) {
    const clientId = String(c?.id ?? "");
    if (!clientId) continue;
    for (const [key, status] of OVERVIEW_GROUPS) {
      const rows: OverviewRow[] = Array.isArray(c[key]) ? c[key] : Array.isArray(c.customFields?.[key]) ? c.customFields[key] : [];
      for (const r of rows) {
        const typed = String(r?.insurance_provider ?? "").trim();
        if (!typed) continue;
        const policyNo = String(r?.policy_number ?? "");
        if (list.some((p) => String(p.clientId) === clientId && p.insurerName === (matchPayerByName(typed)?.name ?? typed) && p.policyNo === policyNo)) continue;
        const payer = matchPayerByName(typed);
        const hasPrimary = list.some((p) => String(p.clientId) === clientId && p.priority === "primary" && statusOf(p) === "active");
        list.push({
          id: newPolicyId(),
          clientId,
          insurerId: payer?.id ?? `typed-${typed.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
          insurerName: payer?.name ?? typed,
          payerId: payer?.payerId || undefined,
          policyNo,
          memberId: policyNo || undefined,
          groupNo: r?.group_number ? String(r.group_number) : undefined,
          planType: r?.plan_type ? String(r.plan_type) : undefined,
          effectiveDate: r?.effective_date || undefined,
          validTill: r?.expiry_date || undefined,
          covers: "medical",
          status,
          priority: status === "active" && !hasPrimary ? "primary" : "secondary",
        });
        moved++;
      }
    }
  }
  if (moved) write(list);
  try { localStorage.setItem(OVERVIEW_MIGRATED_KEY, "1"); } catch { /* ignore */ }
  return moved;
}
