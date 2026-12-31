import {
  AVAILABLE_PLAN_MODULES,
  DEMO_ENTERPRISE_PLAN_ID,
  getStoredPlans,
  getWorkspaceSubscription,
  isFreeTrialTier,
  isModuleOfferedForIndustry,
} from "./plansBillingStore";

export interface FeatureGateResult {
  allowed: boolean;
  hidden?: boolean;
  moduleId?: string;
  moduleName?: string;
  targetCategory?: string;
  targetTier?: string;
  targetPlanName?: string;
}

const ROUTE_TO_MODULE: Array<{ prefix: string; moduleId: string }> = [
  { prefix: "/calls", moduleId: "telephony" },
  { prefix: "/call-logs", moduleId: "telephony" },
  { prefix: "/chats", moduleId: "messaging" },
  { prefix: "/process", moduleId: "workflows" },
  { prefix: "/workflows", moduleId: "workflows" },
  { prefix: "/ai-scribe", moduleId: "scribe" },
  { prefix: "/scribe", moduleId: "scribe" },
  { prefix: "/payments", moduleId: "billing" },
  { prefix: "/invoices", moduleId: "billing" },
  { prefix: "/claims", moduleId: "billing" },
  { prefix: "/web-forms", moduleId: "documents" },
  { prefix: "/documents", moduleId: "documents" },
];

export function getRequiredModuleForPath(path: string): string | null {
  const clean = (path || "").toLowerCase().split("?")[0];
  if (!clean || clean === "/" || clean.startsWith("/settings")) return null;
  const match = ROUTE_TO_MODULE.find((r) => clean === r.prefix || clean.startsWith(`${r.prefix}/`));
  return match ? match.moduleId : null;
}

export function getWorkspaceFeatureGate(
  workspaceId: string | undefined,
  path: string,
  industryCategory?: string
): FeatureGateResult {
  const moduleId = getRequiredModuleForPath(path);
  if (!moduleId) return { allowed: true };

  if (!isModuleOfferedForIndustry(moduleId, industryCategory)) {
    return { allowed: false, hidden: true, moduleId };
  }

  const effectiveWorkspaceId = workspaceId || "demo";
  const sub = getWorkspaceSubscription(effectiveWorkspaceId);
  if (sub.planId === DEMO_ENTERPRISE_PLAN_ID) {
    return { allowed: true };
  }
  const plans = getStoredPlans();

  const activePlan =
    plans.find((p) => p.id === sub.planId) ||
    (sub.activePlans?.[0]?.planId
      ? plans.find((p) => p.id === sub.activePlans![0].planId)
      : undefined);

  // If subscription is active & paid (not Free Trial) and has no explicit module list, allow;
  // if it has modules configured, enforce them strictly.
  const allowedModules = activePlan?.modules;
  const isTrial = isFreeTrialTier(sub.tier) || (activePlan ? isFreeTrialTier(activePlan.tier) : false);

  if (allowedModules && Array.isArray(allowedModules)) {
    if (allowedModules.includes(moduleId)) {
      return { allowed: true };
    }
  } else if (!isTrial) {
    return { allowed: true };
  }

  // Feature is blocked — find the lowest-tier paid plan in the workspace's industry that includes it
  const modMeta = AVAILABLE_PLAN_MODULES.find((m) => m.id === moduleId);
  const normInd = (industryCategory || "Healthcare").trim().toLowerCase();

  const candidatePlans = plans.filter(
    (p) =>
      p.isActive !== false &&
      !p.isInternalStaffOnly &&
      !p.isHiddenFromPublicPricing &&
      !isFreeTrialTier(p.tier) &&
      (p.modules || []).includes(moduleId)
  );

  const industryMatches = candidatePlans.filter(
    (p) => (p.industryCategory || p.targetCategory || "").trim().toLowerCase() === normInd
  );
  const pool = industryMatches.length > 0 ? industryMatches : candidatePlans;

  const tierRank = (t?: string) => {
    const l = (t || "").toLowerCase();
    if (l === "starter") return 1;
    if (l === "growth" || l === "professional") return 2;
    return 3;
  };
  pool.sort((a, b) => tierRank(a.tier) - tierRank(b.tier));

  const recommended = pool[0];

  return {
    allowed: false,
    moduleId,
    moduleName: modMeta?.name || "This feature",
    targetCategory: recommended?.category || "AI Receptionist",
    targetTier: recommended?.tier || "Starter",
    targetPlanName: recommended?.name || "Starter Plan",
  };
}
