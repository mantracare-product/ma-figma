import { isFreshWorkspace } from "./onboardingWorkspace";

export interface PayerRate {
  id: string;
  payerId: string;
  code: string;
  codeSystem: "CPT" | "HCPCS";
  modifier?: string;
  plan?: string;
  rate: number;
  effectiveFrom: string;
  effectiveTo?: string;
}

export const PAYER_RATES_KEY = "mantra_payer_rates_v1";
export const PAYER_RATES_CHANGED_EVENT = "mantra_payer_rates_changed";

const storageKey = () =>
  isFreshWorkspace()
    ? `payer_rates_${localStorage.getItem("signup_org_id") || "signup"}`
    : PAYER_RATES_KEY;

const SAMPLE_RATES: PayerRate[] = [
  { id: "rate-sample-1", payerId: "payer-bcbs", code: "99204", codeSystem: "CPT", plan: "Gold PPO", rate: 130, effectiveFrom: "2026-01-01", effectiveTo: "2026-12-31" },
  { id: "rate-sample-2", payerId: "payer-bcbs", code: "99213", codeSystem: "CPT", plan: "Gold PPO", rate: 95, effectiveFrom: "2026-01-01", effectiveTo: "2026-12-31" },
  { id: "rate-sample-3", payerId: "payer-bcbs", code: "70450", codeSystem: "CPT", plan: "Gold PPO", rate: 70, effectiveFrom: "2026-01-01", effectiveTo: "2026-12-31" },
  { id: "rate-sample-4", payerId: "payer-bcbs", code: "92134", codeSystem: "CPT", plan: "Gold PPO", rate: 75, effectiveFrom: "2026-01-01", effectiveTo: "2026-12-31" },
  { id: "rate-sample-5", payerId: "payer-bcbs", code: "92015", codeSystem: "CPT", plan: "Gold PPO", rate: 35, effectiveFrom: "2026-01-01", effectiveTo: "2026-12-31" },
  { id: "rate-sample-6", payerId: "payer-bcbs", code: "V2020", codeSystem: "HCPCS", plan: "Gold PPO", rate: 120, effectiveFrom: "2026-01-01", effectiveTo: "2026-12-31" },
  { id: "rate-sample-7", payerId: "payer-bcbs", code: "V2203", codeSystem: "HCPCS", plan: "Gold PPO", rate: 50, effectiveFrom: "2026-01-01", effectiveTo: "2026-12-31" },
  { id: "rate-sample-8", payerId: "payer-bcbs", code: "90834", codeSystem: "CPT", plan: "Gold PPO", rate: 125, effectiveFrom: "2026-01-01", effectiveTo: "2026-12-31" },
  { id: "rate-sample-9", payerId: "payer-bcbs", code: "99214", codeSystem: "CPT", plan: "Gold PPO", rate: 135, effectiveFrom: "2026-01-01", effectiveTo: "2026-12-31" },
];

const seed = (): PayerRate[] => (isFreshWorkspace() ? [] : [...SAMPLE_RATES]);

export function getPayerRates(): PayerRate[] {
  try {
    const raw = localStorage.getItem(storageKey());
    if (!raw) return seed();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return seed();
    return parsed.filter((r) => r && r.id && r.payerId && r.code);
  } catch {
    return seed();
  }
}

export function getRatesForPayer(payerId: string): PayerRate[] {
  if (!payerId) return [];
  return getPayerRates().filter((r) => r.payerId === payerId);
}

function write(list: PayerRate[]) {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(list));
    window.dispatchEvent(new Event(PAYER_RATES_CHANGED_EVENT));
  } catch {
    // ignore storage errors in non-browser contexts
  }
}

export function savePayerRate(rate: PayerRate): PayerRate[] {
  const list = getPayerRates();
  const idx = list.findIndex((r) => r.id === rate.id);
  const normalized: PayerRate = {
    ...rate,
    code: rate.code.trim().toUpperCase(),
    modifier: rate.modifier?.trim().toUpperCase() || undefined,
    plan: rate.plan?.trim() || undefined,
    effectiveTo: rate.effectiveTo?.trim() || undefined,
  };
  const next = idx >= 0 ? list.map((r, i) => (i === idx ? normalized : r)) : [normalized, ...list];
  write(next);
  return next;
}

export function endPayerRate(
  id: string,
  endDate: string = new Date().toISOString().slice(0, 10)
): PayerRate[] {
  const list = getPayerRates();
  const next = list.map((r) => (r.id === id ? { ...r, effectiveTo: endDate } : r));
  write(next);
  return next;
}

export const newPayerRateId = () =>
  `rate-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const norm = (v?: string) => (v || "").trim().toUpperCase();
const normPlan = (v?: string) => (v || "").trim().toLowerCase();

/**
 * Checks whether `candidate` overlaps any existing rate for the same payer, code, modifier, and plan.
 */
export function hasOverlappingRate(
  candidate: Pick<PayerRate, "payerId" | "code" | "modifier" | "plan" | "effectiveFrom" | "effectiveTo"> & {
    id?: string;
  },
  rates: PayerRate[] = getPayerRates()
): boolean {
  const cStart = candidate.effectiveFrom;
  const cEnd = candidate.effectiveTo || "9999-12-31";
  const cCode = norm(candidate.code);
  const cMod = norm(candidate.modifier);
  const cPlan = normPlan(candidate.plan);

  return rates.some((r) => {
    if (candidate.id && r.id === candidate.id) return false;
    if (r.payerId !== candidate.payerId) return false;
    if (norm(r.code) !== cCode) return false;
    if (norm(r.modifier) !== cMod) return false;
    if (normPlan(r.plan) !== cPlan) return false;
    const rStart = r.effectiveFrom;
    const rEnd = r.effectiveTo || "9999-12-31";
    return cStart <= rEnd && rStart <= cEnd;
  });
}

/**
 * Finds the payer rate valid on `serviceDate`.
 * - A plan-specific rate wins over "All plans" (empty plan).
 * - A rate with the same modifier wins.
 * - A rate without a modifier is used only when the line has no modifier.
 * - Returns undefined when nothing matches (never 0).
 */
export function findRate(
  payerId: string | undefined,
  code: string | undefined,
  modifier?: string,
  plan?: string,
  serviceDate?: string,
  rates: PayerRate[] = getPayerRates()
): PayerRate | undefined {
  if (!payerId || !code) return undefined;
  const targetCode = norm(code);
  const targetMod = norm(modifier);
  const targetPlan = normPlan(plan);
  const date = (serviceDate || new Date().toISOString().slice(0, 10)).slice(0, 10);

  const activeForCode = rates.filter((r) => {
    if (r.payerId !== payerId) return false;
    if (norm(r.code) !== targetCode) return false;
    if (r.effectiveFrom > date) return false;
    if (r.effectiveTo && r.effectiveTo < date) return false;
    return true;
  });

  if (activeForCode.length === 0) return undefined;

  // Modifier matching: exact match wins; un-modifiered rate only when line has no modifier.
  const modMatches = activeForCode.filter((r) => norm(r.modifier) === targetMod);
  if (modMatches.length === 0) return undefined;

  // Plan matching: plan-specific wins over "All plans" (empty plan).
  if (targetPlan) {
    const planSpecific = modMatches.filter((r) => normPlan(r.plan) === targetPlan);
    if (planSpecific.length > 0) {
      return planSpecific.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
    }
  }

  const allPlans = modMatches.filter((r) => !normPlan(r.plan));
  if (allPlans.length > 0) {
    return allPlans.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
  }

  return undefined;
}
