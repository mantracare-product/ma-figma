import { isFreshWorkspace } from "./onboardingWorkspace";

export interface PriorAuthCode {
  code: string;
  units: number;
}

export interface PriorAuth {
  id: string;
  authNumber: string;
  patientId: string;
  payerId: string;
  payerName: string;
  codes: PriorAuthCode[];
  totalUnits: number;
  usedUnits: number;
  /** Map of claimId -> units consumed by that claim so rejection releases them cleanly. */
  consumedByClaim?: Record<string, number>;
  validFrom: string;
  validTo: string;
  createdAt: string;
}

export const PRIOR_AUTHS_KEY = "mantra_prior_auths_v1";
export const PRIOR_AUTHS_CHANGED_EVENT = "mantra_prior_auths_changed";

const storageKey = () =>
  isFreshWorkspace()
    ? `prior_auths_${localStorage.getItem("signup_org_id") || "signup"}`
    : PRIOR_AUTHS_KEY;

export function getPriorAuths(): PriorAuth[] {
  try {
    const raw = localStorage.getItem(storageKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((a) => a && a.id && a.authNumber) : [];
  } catch {
    return [];
  }
}

function write(list: PriorAuth[]) {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(list));
    window.dispatchEvent(new Event(PRIOR_AUTHS_CHANGED_EVENT));
  } catch {
    // ignore in non-browser contexts
  }
}

export function savePriorAuth(auth: PriorAuth): PriorAuth[] {
  const list = getPriorAuths();
  const idx = list.findIndex((a) => a.id === auth.id || (a.authNumber === auth.authNumber && a.patientId === auth.patientId && a.payerId === auth.payerId));
  const next = idx >= 0 ? list.map((a, i) => (i === idx ? auth : a)) : [auth, ...list];
  write(next);
  return next;
}

export const newPriorAuthId = () => `pa-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const normCode = (c?: string) => (c || "").trim().toUpperCase();

/**
 * Finds reusable authorizations for the same patient and payer,
 * matching at least one code, valid on `serviceDate`, with units left.
 */
export function findMatchingAuths(
  patientId: string | undefined,
  payerId: string | undefined,
  codes: string[],
  serviceDate?: string,
  auths: PriorAuth[] = getPriorAuths()
): PriorAuth[] {
  if (!patientId || !payerId) return [];
  const targetCodes = new Set(codes.map(normCode).filter(Boolean));
  const date = (serviceDate || new Date().toISOString().slice(0, 10)).slice(0, 10);

  return auths.filter((a) => {
    if (String(a.patientId) !== String(patientId)) return false;
    if (a.payerId !== payerId) return false;
    if (a.totalUnits - a.usedUnits <= 0) return false;
    if (a.validFrom && date < a.validFrom) return false;
    if (a.validTo && date > a.validTo) return false;
    if (targetCodes.size > 0) {
      return a.codes.some((ac) => targetCodes.has(normCode(ac.code)));
    }
    return true;
  });
}

export function consumeAuthUnits(authId: string, claimId: string, units: number): PriorAuth | undefined {
  const list = getPriorAuths();
  const idx = list.findIndex((a) => a.id === authId);
  if (idx < 0) return undefined;
  const auth = list[idx];
  const prevForClaim = auth.consumedByClaim?.[claimId] || 0;
  if (prevForClaim > 0) return auth; // already counted for this claim
  const nextUnits = Math.max(0, Number(units) || 1);
  const updated: PriorAuth = {
    ...auth,
    usedUnits: auth.usedUnits + nextUnits,
    consumedByClaim: { ...(auth.consumedByClaim || {}), [claimId]: nextUnits },
  };
  write(list.map((a, i) => (i === idx ? updated : a)));
  return updated;
}

export function releaseAuthUnits(authId: string, claimId: string): PriorAuth | undefined {
  const list = getPriorAuths();
  const idx = list.findIndex((a) => a.id === authId);
  if (idx < 0) return undefined;
  const auth = list[idx];
  const prevForClaim = auth.consumedByClaim?.[claimId] || 0;
  if (prevForClaim <= 0) return auth;
  const nextMap = { ...(auth.consumedByClaim || {}) };
  delete nextMap[claimId];
  const updated: PriorAuth = {
    ...auth,
    usedUnits: Math.max(0, auth.usedUnits - prevForClaim),
    consumedByClaim: nextMap,
  };
  write(list.map((a, i) => (i === idx ? updated : a)));
  return updated;
}
