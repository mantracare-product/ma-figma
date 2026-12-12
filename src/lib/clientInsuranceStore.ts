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
}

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

export function getPoliciesForClient(clientId: string): ClientInsurance[] {
  return getClientInsurance()
    .filter((p) => String(p.clientId) === String(clientId))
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

/** Add or update one policy. Only one primary per client: saving a primary demotes the old one. */
export function saveClientInsurance(policy: ClientInsurance): ClientInsurance {
  let list = getClientInsurance();
  if (policy.priority === "primary") {
    list = list.map((p) =>
      String(p.clientId) === String(policy.clientId) && p.id !== policy.id && p.priority === "primary"
        ? { ...p, priority: "secondary" as const }
        : p,
    );
  }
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
