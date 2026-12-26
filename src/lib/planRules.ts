/** Pure plan rules: tiers, pricing mode, free-trial config and validation. */

export type CanonicalTier = "Free" | "Starter" | "Growth" | "Enterprise" | "Custom";
export type PricingMode = "fixed" | "free" | "custom";

export const CANONICAL_TIERS: CanonicalTier[] = ["Free", "Starter", "Growth", "Enterprise", "Custom"];

/** Maps legacy tier values onto the five canonical tiers. */
export function normalizeTier(tier?: string | null): CanonicalTier {
  const t = (tier || "").trim().toLowerCase();
  if (t === "free" || t === "free trial") return "Free";
  if (t === "custom") return "Custom";
  if (t === "enterprise") return "Enterprise";
  if (t === "growth" || t === "scale" || t === "professional") return "Growth";
  return "Starter";
}

export function getPricingMode(tier?: string | null): PricingMode {
  const t = normalizeTier(tier);
  if (t === "Free") return "free";
  if (t === "Enterprise" || t === "Custom") return "custom";
  return "fixed";
}

export function tierSupportsTrial(tier?: string | null): boolean {
  return getPricingMode(tier) === "fixed";
}

export function computeYearlyCredits(monthlyCredits?: number | null): number {
  const m = Number(monthlyCredits);
  if (!Number.isFinite(m) || m <= 0) return 0;
  return Math.round(m) * 12;
}

export interface PlanTrial {
  enabled: boolean;
  durationDays: number;
  trialCredits?: number;
  trialSeats?: number;
  requirePaymentMethod: boolean;
  autoChargeOnEnd: boolean;
}

export const DEFAULT_TRIAL: PlanTrial = {
  enabled: false,
  durationDays: 14,
  trialCredits: 500,
  trialSeats: 2,
  requirePaymentMethod: false,
  autoChargeOnEnd: true,
};

export const TRIAL_MIN_DAYS = 1;
export const TRIAL_MAX_DAYS = 90;

export function normalizeTrial(trial: Partial<PlanTrial> | undefined, tier?: string | null): PlanTrial {
  if (!tierSupportsTrial(tier) || !trial?.enabled) return { ...DEFAULT_TRIAL };
  const requirePaymentMethod = Boolean(trial.requirePaymentMethod);
  const rawCredits = Number(trial.trialCredits);
  const rawSeats = Number(trial.trialSeats);
  return {
    enabled: true,
    durationDays: Math.min(
      TRIAL_MAX_DAYS,
      Math.max(TRIAL_MIN_DAYS, Math.round(Number(trial.durationDays) || DEFAULT_TRIAL.durationDays))
    ),
    trialCredits: Number.isFinite(rawCredits) && rawCredits > 0 ? Math.round(rawCredits) : DEFAULT_TRIAL.trialCredits,
    trialSeats: Number.isFinite(rawSeats) && rawSeats > 0 ? Math.round(rawSeats) : DEFAULT_TRIAL.trialSeats,
    requirePaymentMethod,
    autoChargeOnEnd: requirePaymentMethod ? trial.autoChargeOnEnd !== false : false,
  };
}

export interface PlanRuleInput {
  tier?: string | null;
  countryPricing?: Array<{ monthlyPrice?: number; yearlyPrice?: number; isDefault?: boolean }>;
  trial?: Partial<PlanTrial>;
  customPricing?: {
    displayText?: string;
    ctaLabel?: string;
    ctaDestination?: string;
  };
}

export function isValidCtaDestination(dest?: string): boolean {
  if (!dest || !dest.trim()) return true;
  const v = dest.trim();
  return (
    v.startsWith("/") ||
    v.startsWith("#") ||
    /^https?:\/\/.+/i.test(v) ||
    /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(v)
  );
}

/** Returns a list of validation errors (empty = valid). */
export function validatePlanRules(plan: PlanRuleInput): string[] {
  const errors: string[] = [];
  const mode = getPricingMode(plan.tier);
  const rows = Array.isArray(plan.countryPricing) ? plan.countryPricing : [];
  const hasPricing = rows.length > 0;
  const priced = rows.some((c) => (Number(c?.monthlyPrice) || 0) > 0 || (Number(c?.yearlyPrice) || 0) > 0);

  if (mode === "fixed") {
    if (!hasPricing) {
      errors.push("At least one country pricing row is required for Starter and Growth plans.");
    } else if (rows.some((r) => r?.isDefault !== undefined)) {
      const defaultCount = rows.filter((r) => Boolean(r?.isDefault)).length;
      if (defaultCount !== 1) {
        errors.push("Exactly one country pricing row must be marked as Default (fallback).");
      }
    }
  }
  if (mode === "custom" && hasPricing) {
    errors.push("Enterprise plans cannot have country pricing (custom pricing).");
  }
  if (mode === "custom" && plan.customPricing?.ctaDestination && !isValidCtaDestination(plan.customPricing.ctaDestination)) {
    errors.push("Enterprise CTA destination must be a valid URL (https://...), mailto:, or internal path (/...).");
  }
  if (mode === "free" && priced) {
    errors.push("Free plans must be priced at 0 in every country.");
  }

  const trial = plan.trial;
  if (trial?.enabled) {
    if (mode !== "fixed") errors.push("Free trial is only available on Starter and Growth plans.");
    const d = Number(trial.durationDays);
    if (!Number.isFinite(d) || d < TRIAL_MIN_DAYS || d > TRIAL_MAX_DAYS) {
      errors.push(`Trial duration is required (${TRIAL_MIN_DAYS}–${TRIAL_MAX_DAYS} days).`);
    }
    if (trial.trialCredits !== undefined) {
      const tc = Number(trial.trialCredits);
      if (!Number.isFinite(tc) || tc <= 0) {
        errors.push("Trial credits must be greater than 0 when trials are enabled.");
      }
    }
  }
  if (trial?.autoChargeOnEnd && !trial?.requirePaymentMethod && trial?.enabled) {
    errors.push("Auto-charge requires a payment method to be collected.");
  }
  return errors;
}
