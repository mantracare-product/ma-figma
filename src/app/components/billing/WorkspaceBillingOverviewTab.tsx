/**
 * WorkspaceBillingOverviewTab.tsx
 * Path: src/app/components/billing/WorkspaceBillingOverviewTab.tsx
 *
 * Plan Overview tab implementing PRD: MantraAssist Billing (FR-11, Rules 5.1 - 5.3).
 * Displays:
 * - Active Plan with included team members, display features, and "Manage" button.
 * - Billing Summary showing:
 *   - Included Seats vs. Extra Seats purchased
 *   - Current Plan Credits (renewed monthly) vs. Addon Credits (from top-ups)
 *   - Usage Status & Estimated Monthly Total
 * - Add-on purchase actions for:
 *   - Credit Packs or Custom Credit amounts (FR-6, FR-7)
 *   - Team Member Packs or Custom Member amounts (FR-8, FR-9)
 */

import React, { useState, useEffect } from "react";
import {
  Sparkles,
  Check,
  Coins,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  Users,
  Plus,
  X,
  CreditCard,
  Building2,
  Lock,
  AlertCircle,
  Package,
} from "lucide-react";
import { toast } from "sonner";
import {
  WorkspaceSubscription,
  isFreeTrialTier,
  isEnterpriseTier,
  CreditPackage,
  TeamMemberPack,
  GlobalBillingSettings,
  getStoredPlans,
  getStoredCreditPackages,
  getStoredTeamMemberPacks,
  getStoredGlobalBillingSettings,
  purchaseCreditPackageForWorkspace,
  purchaseCustomCreditsForWorkspace,
  purchaseTeamMemberPackForWorkspace,
  purchaseCustomTeamMembersForWorkspace,
  getPackageLocalizedPrice,
  getWorkspaceSubscription,
  getSubscriptionDisplayPlanName,
  PLANS_BILLING_CHANGED_EVENT,
} from "../../../lib/plansBillingStore";
import { formatCategoryWithPrefix } from "../../../lib/planRecommendation";
import { useOrganization } from "../../context/OrganizationContext";
import PlanTrialPanel from "./PlanTrialPanel";

interface WorkspaceBillingOverviewTabProps {
  subscription: WorkspaceSubscription | null;
  onNavigateToPlans: () => void;
  onNavigateToCredits: () => void;
  hideHeader?: boolean;
}

export default function WorkspaceBillingOverviewTab({
  subscription: initialSub,
  onNavigateToPlans,
  onNavigateToCredits,
  hideHeader = true,
}: WorkspaceBillingOverviewTabProps) {
  const { activeOrganization } = useOrganization();
  const [sub, setSub] = useState<WorkspaceSubscription | null>(initialSub);

  // Add-on Modals state
  const [isCreditAddonOpen, setIsCreditAddonOpen] = useState(false);
  const [isMemberAddonOpen, setIsMemberAddonOpen] = useState(false);

  // Add-on selection states
  const [creditTabMode, setCreditTabMode] = useState<"pack" | "custom">("pack");
  const [selectedCreditPackId, setSelectedCreditPackId] = useState<string>("");
  const [customCreditQuantity, setCustomCreditQuantity] = useState<number>(2500);

  const [memberTabMode, setMemberTabMode] = useState<"pack" | "custom">("pack");
  const [selectedMemberPackId, setSelectedMemberPackId] = useState<string>("");
  const [customMemberQuantity, setCustomMemberQuantity] = useState<number>(3);

  // Loaded configuration stores
  const [creditPackages, setCreditPackages] = useState<CreditPackage[]>([]);
  const [teamPacks, setTeamPacks] = useState<TeamMemberPack[]>([]);
  const [globalSettings, setGlobalSettings] = useState<GlobalBillingSettings>(getStoredGlobalBillingSettings());

  const loadData = () => {
    setCreditPackages(getStoredCreditPackages().filter((p) => p.isActive && !p.isInternalStaffOnly));
    setTeamPacks(getStoredTeamMemberPacks().filter((p) => p.isActive));
    setGlobalSettings(getStoredGlobalBillingSettings());
    if (activeOrganization?.id) {
      setSub(getWorkspaceSubscription(activeOrganization.id));
    }
  };

  useEffect(() => {
    loadData();
    const handleSync = () => loadData();
    window.addEventListener(PLANS_BILLING_CHANGED_EVENT, handleSync);
    window.addEventListener("organizationChanged", handleSync);
    window.addEventListener("storage", handleSync);
    window.addEventListener("focus", handleSync);
    return () => {
      window.removeEventListener(PLANS_BILLING_CHANGED_EVENT, handleSync);
      window.removeEventListener("organizationChanged", handleSync);
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("focus", handleSync);
    };
  }, [activeOrganization?.id]);

  useEffect(() => {
    if (initialSub) setSub(initialSub);
  }, [initialSub]);

  // Derived subscription values according to PRD FR-1, FR-11, Rule 5.3
  const storedPlans = getStoredPlans();
  const currentPlanObj = storedPlans.find(
    (p) => p.id === sub?.planId || (sub?.planName && p.name.toLowerCase() === sub.planName.toLowerCase())
  );

  const isFreePlan = isFreeTrialTier(sub?.tier);
  const trialDays = sub?.trialDurationDays || currentPlanObj?.trialDurationDays || 14;
  const hasPlan = Boolean(
    sub?.status === "Active" ||
      sub?.status === "Trial" ||
      (sub?.planName && sub.planName !== "No Plan Assigned")
  );
  const planName = isFreePlan
    ? "Free"
    : getSubscriptionDisplayPlanName(sub);
  const currencySymbol = sub?.currencySymbol || "$";
  const planRate = isFreePlan
    ? "Free ($0)"
    : (sub?.tier || currentPlanObj?.tier || "").toLowerCase() === "custom"
    ? "Custom"
    : `${currencySymbol}${((sub?.amount ?? currentPlanObj?.countryPricing?.[0]?.monthlyPrice ?? 0)).toLocaleString()}`;
  const isYearly = sub?.billingCycle === "yearly";

  const includedSeats = sub?.includedSeats ?? currentPlanObj?.includedSeats ?? (isFreePlan ? 1 : 2);
  const extraSeats = sub?.extraSeatsPurchased || 0;
  const totalAllowedSeats = includedSeats + extraSeats;

  const planCredits =
    sub?.planCredits && sub.planCredits > 0
      ? sub.planCredits
      : currentPlanObj?.monthlyCredits ?? (isFreePlan ? 500 : 1000);
  const addonCredits = sub?.addonCredits || 0;
  const totalCredits = hasPlan ? (sub?.totalCredits || planCredits + addonCredits) : addonCredits;
  const consumedCredits = sub?.creditsUsed || 0;
  const usagePercentage =
    totalCredits > 0
      ? Math.min(100, Math.max(0.1, (consumedCredits / totalCredits) * 100)).toFixed(1)
      : "0.0";
  const rawFeatures = hasPlan
    ? currentPlanObj?.features || [
        "AI Voice Receptionist agent",
        "Multi-channel Chat & Call logs",
        "Automated Scheduling & Confirmations",
      ]
    : [
        "AI Voice Receptionist agent",
        "Multi-channel Chat & Call logs",
        "Automated Scheduling & Confirmations",
      ];

  // In the image, credits and seats are NOT in the tools row (credits has its own row)
  const toolFeatures = rawFeatures.filter(
    (f) =>
      !f.toLowerCase().includes("team member") &&
      !f.toLowerCase().includes("seat") &&
      !f.toLowerCase().includes("credit")
  );
  const displayFeatures = toolFeatures.length > 0 ? toolFeatures : rawFeatures;

  const isHealthcare =
    !activeOrganization?.industryCategory ||
    activeOrganization?.industryCategory === "Healthcare" ||
    activeOrganization?.industry?.toLowerCase().includes("health") ||
    planName.toLowerCase().includes("health") ||
    planName.toLowerCase().includes("ehr");
  const toolsLabel = isHealthcare ? "EHR tools" : "Included tools";

  // Renewal date display: formatted like "June 1, 2026"
  const renewalDisplay =
    sub?.nextRenewalDate && sub.nextRenewalDate !== "—"
      ? sub.nextRenewalDate
      : new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        });

  // Credit Purchase Handler (FR-6, FR-7, Rule 5.2)
  const handleConfirmCreditPurchase = () => {
    if (!activeOrganization?.id) return;
    if (!hasPlan) {
      toast.error("Please assign a plan first before purchasing add-on credits.");
      return;
    }

    if (creditTabMode === "pack") {
      const pack = creditPackages.find((p) => p.id === selectedCreditPackId) || creditPackages[0];
      if (!pack) {
        toast.error("Please select a credit pack");
        return;
      }
      const updated = purchaseCreditPackageForWorkspace(activeOrganization.id, pack);
      setSub(updated);
      setIsCreditAddonOpen(false);
      toast.success(`Purchased ${pack.name} (+${pack.credits.toLocaleString()} Add-on Credits) ✓`);
    } else {
      if (customCreditQuantity <= 0) {
        toast.error("Please enter a valid credit amount greater than 0");
        return;
      }
      const updated = purchaseCustomCreditsForWorkspace(activeOrganization.id, customCreditQuantity);
      setSub(updated);
      setIsCreditAddonOpen(false);
      toast.success(`Purchased +${customCreditQuantity.toLocaleString()} Custom Add-on Credits ✓`);
    }
  };

  // Team Member Purchase Handler (FR-8, FR-9, Rule 5.2)
  const handleConfirmMemberPurchase = () => {
    if (!activeOrganization?.id) return;
    if (!hasPlan) {
      toast.error("Please assign a plan first before adding extra team members.");
      return;
    }

    if (memberTabMode === "pack") {
      const pack = teamPacks.find((p) => p.id === selectedMemberPackId) || teamPacks[0];
      if (!pack) {
        toast.error("Please select a team member pack");
        return;
      }
      const updated = purchaseTeamMemberPackForWorkspace(activeOrganization.id, pack);
      setSub(updated);
      setIsMemberAddonOpen(false);
      toast.success(`Added ${pack.members} Team Members via ${pack.name} ✓`);
    } else {
      if (customMemberQuantity <= 0) {
        toast.error("Please enter at least 1 member");
        return;
      }
      const updated = purchaseCustomTeamMembersForWorkspace(activeOrganization.id, customMemberQuantity);
      setSub(updated);
      setIsMemberAddonOpen(false);
      toast.success(`Added +${customMemberQuantity} Custom Team Members ✓`);
    }
  };

  const handleOpenMemberAddon = () => {
    if (!hasPlan) {
      toast.error("Please assign an active plan first before purchasing team member add-ons (Rule 5.1).");
      onNavigateToPlans?.();
      return;
    }
    setIsMemberAddonOpen(true);
  };

  const handleOpenCreditAddon = () => {
    if (!hasPlan) {
      toast.error("Please assign an active plan first before purchasing add-on credits (Rule 5.1).");
      onNavigateToPlans?.();
      return;
    }
    setIsCreditAddonOpen(true);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* ── Page Header ── */}
      {!hideHeader && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2
              className="text-2xl font-bold text-fg"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Plan Overview
            </h2>
            <p
              className="text-xs sm:text-sm text-fg-muted mt-0.5"
              style={{ fontFamily: "DM Sans, sans-serif" }}
            >
              Manage included quotas, seats, and top-up add-ons for{" "}
              <strong className="text-fg-soft">{activeOrganization?.name || "your organization"}</strong>.
            </p>
          </div>
        </div>
      )}

      <PlanTrialPanel workspaceId={activeOrganization?.id} />

      {/* ── Warning banner if no plan assigned ── */}
      {!hasPlan && (
        <div className="bg-warning-50 border border-warning-200 rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-warning-fg-600 shrink-0" />
            <div>
              <p className="text-xs font-bold text-warning-fg-900">No active plan assigned</p>
              <p className="text-[11px] text-warning-fg-700">
                Add-on purchases and quotas are locked until a plan is chosen or assigned by an admin.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onNavigateToPlans}
            className="px-3.5 py-1.5 rounded-xl bg-warning-600 hover:bg-warning-700 text-fg-on-emphasis text-xs font-bold cursor-pointer transition-colors"
          >
            Choose a Plan
          </button>
        </div>
      )}

      {/* ── Active Plan Card (Using the Reference Image Layout for all Plan Content) ── */}
      <div className="bg-surface rounded-2xl border border-line/90 shadow-2xs p-6 sm:p-8">
        <div className="divide-y divide-line-subtle">
          {/* Row 1: Plan */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
            <span
              className="text-sm font-medium text-fg-muted pt-0.5"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Plan
            </span>
            <div className="flex flex-col sm:items-end gap-1.5">
              <span
                className="text-sm font-bold text-fg text-left sm:text-right"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {planName}
              </span>
            </div>
          </div>

          {/* Row 2: Team Capacity */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span
              className="text-sm font-medium text-fg-muted"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Team Capacity
            </span>
            <span
              className="text-sm font-semibold text-fg-soft text-left sm:text-right"
              style={{ fontFamily: "DM Sans, sans-serif" }}
            >
              {includedSeats} included
            </span>
          </div>

          {/* Row 3: Add-on Team Members */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span
              className="text-sm font-medium text-fg-muted"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Add-on Team Members
            </span>
            <span
              className="text-sm font-semibold text-fg-soft text-left sm:text-right"
              style={{ fontFamily: "DM Sans, sans-serif" }}
            >
              +{extraSeats} extra
            </span>
          </div>

          {/* Row 4: Plan Credits */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span
              className="text-sm font-medium text-fg-muted"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Plan Credits
            </span>
            <span
              className="text-sm font-semibold text-fg-soft text-left sm:text-right"
              style={{ fontFamily: "DM Sans, sans-serif" }}
            >
              {isFreePlan
                ? `${planCredits.toLocaleString()} trial credits · valid for ${trialDays} days`
                : `${planCredits.toLocaleString()} credits / ${isYearly ? "year" : "month"}`}
            </span>
          </div>

          {/* Row 4b: Billing Cycle */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span
              className="text-sm font-medium text-fg-muted"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Billing Cycle
            </span>
            <span
              className="text-sm font-semibold text-fg-soft text-left sm:text-right"
              style={{ fontFamily: "DM Sans, sans-serif" }}
            >
              {isFreePlan ? `One-time (${trialDays}-day trial)` : isYearly ? "Yearly" : "Monthly"}
            </span>
          </div>

          {/* Row 5: Addon Credits */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span
              className="text-sm font-medium text-fg-muted"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Addon Credits
            </span>
            <span
              className="text-sm font-semibold text-fg-soft text-left sm:text-right"
              style={{ fontFamily: "DM Sans, sans-serif" }}
            >
              +{addonCredits.toLocaleString()} credits · never expire, roll over
            </span>
          </div>

          {/* Row 6: Plan Features */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span
              className="text-sm font-medium text-fg-muted shrink-0"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Plan Features
            </span>
            <span
              className="text-sm font-medium text-fg-soft text-left sm:text-right max-w-2xl leading-relaxed"
              style={{ fontFamily: "DM Sans, sans-serif" }}
            >
              {displayFeatures.join(" · ")}
            </span>
          </div>

          {/* Row 7: Total Price at the bottom */}
          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span
              className="text-sm font-medium text-fg-muted"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Total Price
            </span>
            <span
              className="text-sm font-bold text-fg text-left sm:text-right"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {isEnterpriseTier(sub?.tier || currentPlanObj?.tier)
                ? "Custom"
                : isFreePlan && extraSeats === 0
                ? `Free Trial (${trialDays} days)`
                : `${currencySymbol}${(((sub?.amount ?? currentPlanObj?.countryPricing?.[0]?.monthlyPrice ?? 0)) + extraSeats * (globalSettings.defaultPricePerExtraMember || 20)).toLocaleString()} / ${isYearly ? "year" : "month"}`}
            </span>
          </div>

          {/* Footer Actions Row */}
          <div className="pt-6 flex items-center justify-between">
            <button
              type="button"
              onClick={onNavigateToCredits}
              className="text-xs font-semibold text-fg-muted hover:text-fg transition-colors flex items-center gap-1 cursor-pointer"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <span>View Analytics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onNavigateToPlans}
              className="px-6 py-2.5 rounded-xl bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis text-sm font-semibold shadow-xs cursor-pointer transition-colors"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {isFreePlan ? "Upgrade Plan" : "Manage Plan"}
            </button>
          </div>
        </div>
      </div>

      {/* ── MODAL 1: ADD CREDITS (FR-6, FR-7) ── */}
      {isCreditAddonOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/40 backdrop-blur-xs p-4">
          <div className="bg-surface rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-5 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-line-subtle-alt pb-3">
              <div>
                <h3 className="text-base font-bold text-fg-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Add Extra Credits (Add-on)
                </h3>
                <p className="text-xs text-fg-muted-alt">
                  Choose a predefined pack or specify a custom credit quantity.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreditAddonOpen(false)}
                className="p-1.5 text-fg-subtle-alt hover:text-fg-secondary-alt rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Toggle Mode: Pack vs Custom (FR-6 vs FR-7) */}
            <div className="flex gap-2 p-1 bg-surface-muted-alt rounded-xl">
              <button
                type="button"
                onClick={() => setCreditTabMode("pack")}
                className={`flex-1 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${
                  creditTabMode === "pack" ? "bg-surface text-fg-alt shadow-2xs" : "text-fg-muted-alt"
                }`}
              >
                Choose Credit Pack (FR-6)
              </button>
              <button
                type="button"
                onClick={() => setCreditTabMode("custom")}
                className={`flex-1 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${
                  creditTabMode === "custom" ? "bg-surface text-fg-alt shadow-2xs" : "text-fg-muted-alt"
                }`}
              >
                Custom Credit Amount (FR-7)
              </button>
            </div>

            {/* Mode 1: Predefined Credit Packs */}
            {creditTabMode === "pack" && (
              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {creditPackages.map((pkg) => {
                  const isSelected = selectedCreditPackId === pkg.id;
                  const loc = getPackageLocalizedPrice(pkg, activeOrganization?.country, activeOrganization?.currency);
                  return (
                    <div
                      key={pkg.id}
                      onClick={() => setSelectedCreditPackId(pkg.id)}
                      className={`p-3 border rounded-xl flex items-center justify-between cursor-pointer transition-all ${
                        isSelected
                          ? "border-warning-500 bg-warning-50/40 ring-1 ring-warning-500/20"
                          : "border-line-alt hover:border-line-strong-alt bg-surface"
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-fg-alt">{pkg.name}</span>
                          {pkg.badge && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-warning-100 text-warning-fg-800">
                              {pkg.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-fg-muted-alt font-mono mt-0.5">
                          +{pkg.credits.toLocaleString()} credits ({loc.currencySymbol}{(loc.price / pkg.credits).toFixed(3)}/credit)
                        </p>
                      </div>

                      <span className="text-sm font-extrabold text-fg-alt font-mono">
                        {loc.currencySymbol}{loc.price.toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Mode 2: Custom Credits (FR-7) */}
            {creditTabMode === "custom" && (
              <div className="space-y-4 p-4 bg-surface-subtle rounded-xl border border-line-alt">
                <div>
                  <label className="block text-xs font-bold text-fg-secondary-alt mb-1">Enter Credit Amount</label>
                  <input
                    type="number"
                    min={100}
                    step={100}
                    value={customCreditQuantity}
                    onChange={(e) => setCustomCreditQuantity(parseInt(e.target.value) || 0)}
                    className="w-full px-3 py-2 bg-surface border border-line-alt rounded-xl text-sm font-bold font-mono"
                  />
                  <p className="text-[11px] text-fg-muted-alt mt-1">
                    Rate: {currencySymbol}{globalSettings.defaultPricePerCredit} per credit (set in admin)
                  </p>
                </div>

                <div className="p-3 bg-surface rounded-xl border border-line-alt flex items-center justify-between">
                  <span className="text-xs font-bold text-fg-secondary-alt">Calculated Charge:</span>
                  <span className="text-base font-extrabold text-warning-fg-600 font-mono">
                    {currencySymbol}
                    {(customCreditQuantity * globalSettings.defaultPricePerCredit).toFixed(2)}
                  </span>
                </div>
              </div>
            )}

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-line-subtle-alt">
              <button
                type="button"
                onClick={() => setIsCreditAddonOpen(false)}
                className="px-4 py-2 border border-line-strong-alt text-fg-secondary-alt rounded-xl text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmCreditPurchase}
                className="px-5 py-2 bg-warning-600 hover:bg-warning-700 text-fg-on-emphasis rounded-xl text-xs font-bold shadow-xs cursor-pointer"
              >
                Confirm Add-on Purchase
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 2: ADD TEAM MEMBERS (FR-8, FR-9) ── */}
      {isMemberAddonOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/40 backdrop-blur-xs p-4">
          <div className="bg-surface rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-5 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-line-subtle-alt pb-3">
              <div>
                <h3 className="text-base font-bold text-fg-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Add Extra Team Members (Seats)
                </h3>
                <p className="text-xs text-fg-muted-alt">
                  Expand your organization size beyond the plan&apos;s {includedSeats} included seats.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsMemberAddonOpen(false)}
                className="p-1.5 text-fg-subtle-alt hover:text-fg-secondary-alt rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Toggle Mode: Pack vs Custom (FR-8 vs FR-9) */}
            <div className="flex gap-2 p-1 bg-surface-muted-alt rounded-xl">
              <button
                type="button"
                onClick={() => setMemberTabMode("pack")}
                className={`flex-1 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${
                  memberTabMode === "pack" ? "bg-surface text-fg-alt shadow-2xs" : "text-fg-muted-alt"
                }`}
              >
                Choose Team Member Pack
              </button>
              <button
                type="button"
                onClick={() => setMemberTabMode("custom")}
                className={`flex-1 py-1.5 text-xs font-bold rounded-lg cursor-pointer transition-all ${
                  memberTabMode === "custom" ? "bg-surface text-fg-alt shadow-2xs" : "text-fg-muted-alt"
                }`}
              >
                Custom Member Count
              </button>
            </div>

            {/* Mode 1: Predefined Team Packs */}
            {memberTabMode === "pack" && (
              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {teamPacks.map((pack) => {
                  const isSelected = selectedMemberPackId === pack.id;
                  const loc = getPackageLocalizedPrice(pack, activeOrganization?.country, activeOrganization?.currency);
                  return (
                    <div
                      key={pack.id}
                      onClick={() => setSelectedMemberPackId(pack.id)}
                      className={`p-3 border rounded-xl flex items-center justify-between cursor-pointer transition-all ${
                        isSelected
                          ? "border-accent-purple-500 bg-accent-purple-50/40 ring-1 ring-accent-purple-500/20"
                          : "border-line-alt hover:border-line-strong-alt bg-surface"
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-fg-alt">{pack.name}</span>
                          {pack.badge && (
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-accent-purple-100 text-accent-purple-fg-800">
                              {pack.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-fg-muted-alt font-mono mt-0.5">
                          +{pack.members} extra seats added to workspace
                        </p>
                      </div>

                      <span className="text-sm font-extrabold text-fg-alt font-mono">
                        {loc.currencySymbol}{loc.price.toLocaleString()} / mo
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Mode 2: Custom Members (FR-9) */}
            {memberTabMode === "custom" && (
              <div className="space-y-4 p-4 bg-surface-subtle rounded-xl border border-line-alt">
                <div>
                  <label className="block text-xs font-bold text-fg-secondary-alt mb-1">
                    Number of Extra Team Members
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={customMemberQuantity}
                    onChange={(e) => setCustomMemberQuantity(parseInt(e.target.value) || 1)}
                    className="w-full px-3 py-2 bg-surface border border-line-alt rounded-xl text-sm font-bold font-mono"
                  />
                  <p className="text-[11px] text-fg-muted-alt mt-1">
                    Rate: {currencySymbol}{globalSettings.defaultPricePerExtraMember} per extra member / month
                  </p>
                </div>

                <div className="p-3 bg-surface rounded-xl border border-line-alt flex items-center justify-between">
                  <span className="text-xs font-bold text-fg-secondary-alt">Monthly Add-on Charge:</span>
                  <span className="text-base font-extrabold text-accent-purple-fg-600 font-mono">
                    {currencySymbol}
                    {(customMemberQuantity * globalSettings.defaultPricePerExtraMember).toFixed(2)} / mo
                  </span>
                </div>
              </div>
            )}

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-line-subtle-alt">
              <button
                type="button"
                onClick={() => setIsMemberAddonOpen(false)}
                className="px-4 py-2 border border-line-strong-alt text-fg-secondary-alt rounded-xl text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmMemberPurchase}
                className="px-5 py-2 bg-accent-purple-600 hover:bg-accent-purple-700 text-fg-on-emphasis rounded-xl text-xs font-bold shadow-xs cursor-pointer"
              >
                Confirm Add Extra Seats
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
