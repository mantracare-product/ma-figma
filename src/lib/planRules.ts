/** Pure plan rules: tiers, pricing mode, free-trial config and validation. */

export type CanonicalTier = "Free" | "Starter" | "Growth" | "Enterprise";
export type PricingMode = "fixed" | "free" | "custom";

export const CANONICAL_TIERS: CanonicalTier[] = ["Free", "Starter", "Growth", "Enterprise"];

/** Maps legacy tier values onto the four canonical tiers. */
export function normalizeTier(tier?: string | null): CanonicalTier {
  const t = (tier || "").trim().toLowerCase();
  if (t === "free" || t === "free trial") return "Free";
  if (t === "enterprise" || t === "custom") return "Enterprise";
  if (t === "growth" || t === "scale" || t === "professional") return "Growth";
  return "Starter";
}

export function getPricingMode(tier?: string | null): PricingMode {
  const t = normalizeTier(tier);
  if (t === "Free") return "free";
  if (t === "Enterprise") return "custom";
  return "fixed";
}

export function tierSupportsTrial(tier?: string | null): boolean {
  return getPricingMode(tier) === "fixed";
}

export interface PlanTrial {
  enabled: boolean;
  durationDays: number;
  requirePaymentMethod: boolean;
  autoChargeOnEnd: boolean;
}

export const DEFAULT_TRIAL: PlanTrial = {
  enabled: false,
  durationDays: 14,
  requirePaymentMethod: false,
  autoChargeOnEnd: true,
};

export const TRIAL_MIN_DAYS = 1;
export const TRIAL_MAX_DAYS = 90;

export function normalizeTrial(trial: Partial<PlanTrial> | undefined, tier?: string | null): PlanTrial {
  if (!tierSupportsTrial(tier) || !trial?.enabled) return { ...DEFAULT_TRIAL };
  const requirePaymentMethod = Boolean(trial.requirePaymentMethod);
  return {
    enabled: true,
    durationDays: Math.min(TRIAL_MAX_DAYS, Math.max(TRIAL_MIN_DAYS, Math.round(Number(trial.durationDays) || DEFAULT_TRIAL.durationDays))),
    requirePaymentMethod,
    autoChargeOnEnd: requirePaymentMethod ? trial.autoChargeOnEnd !== false : false,
  };
}

export interface PlanRuleInput {
  tier?: string | null;
  countryPricing?: unknown[];
  trial?: Partial<PlanTrial>;
}

/** Returns a list of validation errors (empty = valid). */
export function validatePlanRules(plan: PlanRuleInput): string[] {
  const errors: string[] = [];
  const mode = getPricingMode(plan.tier);
  const hasPricing = Array.isArray(plan.countryPricing) && plan.countryPricing.length > 0;
  const priced = (plan.countryPricing || []).some((c: any) => (Number(c?.monthlyPrice) || 0) > 0 || (Number(c?.yearlyPrice) || 0) > 0);

  if (mode === "fixed" && !hasPricing) errors.push("Country pricing is required for Starter and Growth plans.");
  if (mode === "custom" && hasPricing) errors.push("Enterprise plans cannot have country pricing (custom pricing).");
  if (mode === "free" && priced) errors.push("Free plans must be priced at 0 in every country.");

  const trial = plan.trial;
  if (trial?.enabled) {
    if (mode !== "fixed") errors.push("Free trial is only available on Starter and Growth plans.");
    const d = Number(trial.durationDays);
    if (!Number.isFinite(d) || d < TRIAL_MIN_DAYS || d > TRIAL_MAX_DAYS) {
      errors.push(`Trial duration is required (${TRIAL_MIN_DAYS}–${TRIAL_MAX_DAYS} days).`);
    }
  }
  if (trial?.autoChargeOnEnd && !trial?.requirePaymentMethod && trial?.enabled) {
    errors.push("Auto-charge requires a payment method to be collected.");
  }
  return errors;
}
