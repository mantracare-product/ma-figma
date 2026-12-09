/**
 * WorkspaceBillingPlansTab.tsx
 * Path: src/app/components/billing/WorkspaceBillingPlansTab.tsx
 *
 * Customer-facing Plans & Subscriptions view matching reference UI:
 * - Header: "Configure your organization", "Select your billing frequency and seat count."
 * - Monthly / Yearly (20%) toggle
 * - Plan cards in 4-column grid with:
 *     - Title and description
 *     - Price and TOTAL FOR X USER
 *     - RESOURCE ALLOCATION box with Credits and Team Members
 *     - WHAT'S INCLUDED feature list
 *     - Get Started / Current Plan CTA button
 * - Below plans in a two-column layout:
 *     - Column 1: "Buy More Credits" card (collapsible, preset pills, custom input, monthly add-on summary, Buy Now)
 *     - Column 2: "Add More Team Members" card (collapsible, preset pills, custom input, monthly add-on summary, Add Now)
 */

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "react-router";
import { CheckCircle2, Lock } from "lucide-react";
import {
  CreditCard,
  Coins,
  Check,
  ShoppingCart,
  ShoppingBag,
  Users,
  ChevronDown,
  Globe,
  Sparkles,
  Trash2,
  X,
  Layers,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import PlanCancelModal from "./PlanCancelModal";
import { useAuth } from "../../context/AuthContext";
import {
  getLifecycleStatus,
  canCancel as canCancelLifecycle,
} from "../../../lib/planLifecycle";
import {
  IndustryPlan,
  CreditPackage,
  TeamMemberPack,
  GlobalBillingSettings,
  WorkspaceSubscription,
  CartItem,
  PLAN_CATEGORIES,
  PlanCategory,
  getPlanCategoriesForScope,
  DEFAULT_COUNTRY_PRICING,
  isCategoryMatch,
  getStoredPlans,
  getStoredCreditPackages,
  getStoredTeamMemberPacks,
  getStoredGlobalBillingSettings,
  getWorkspaceSubscription,
  assignPlanToWorkspace,
  purchaseCustomCreditsForWorkspace,
  purchaseCustomTeamMembersForWorkspace,
  getAvailablePlansForWorkspace,
  resumeWorkspacePlan,
  reactivateWorkspacePlan,
  processWorkspaceLifecycle,
  isFreeTrialTier as isFreeTierFn,
  getAvailableCreditPackagesForWorkspace,
  getStoredCart,
  addToCart,
  removeFromCart,
  clearCart,
  checkoutCart,
  isFreeTrialTier,
  isEnterpriseTier,
  PLANS_BILLING_CHANGED_EVENT,
  CART_CHANGED_EVENT,
} from "../../../lib/plansBillingStore";
import {
  getWorkspacePaymentMethods,
  addWorkspacePaymentMethod,
  getWorkspaceBillingAddress,
  saveWorkspaceBillingAddress,
  recordWorkspaceTransaction,
  SavedPaymentMethod,
  WorkspaceBillingAddress,
} from "../../../lib/workspaceBillingDetailsStore";
import {
  normalizeCategoryToTabName,
  isPlanMatchingRecommendedTier,
} from "../../../lib/planRecommendation";
import { useOrganization } from "../../context/OrganizationContext";

export default function WorkspaceBillingPlansTab({ hideHeader = true }: { hideHeader?: boolean } = {}) {
  const { activeOrganization, organizations, setActiveOrganization } = useOrganization();
  const { role: authRole } = useAuth();
  const canManageBilling = ["SystemAdmin", "Admin", "Manager"].includes(String(authRole));
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [searchParams] = useSearchParams();

  const [plans, setPlans] = useState<IndustryPlan[]>([]);
  const [creditPackages, setCreditPackages] = useState<CreditPackage[]>([]);
  const [teamPacks, setTeamPacks] = useState<TeamMemberPack[]>([]);
  const [globalSettings, setGlobalSettings] = useState<GlobalBillingSettings>(getStoredGlobalBillingSettings());
  const [subscription, setSubscription] = useState<WorkspaceSubscription | null>(null);

  // Scope-filtered categories for this workspace
  const availableCategories = useMemo(() => {
    const fallbackInd = activeOrganization?.industryCategory || "Healthcare";
    const scopeRules = [
      {
        id: "org-scope",
        industryCategory: fallbackInd,
        industries: activeOrganization?.industry ? [activeOrganization.industry] : [],
        locations: activeOrganization?.location ? [activeOrganization.location] : [],
      },
    ];
    const matching = getPlanCategoriesForScope(scopeRules, fallbackInd);
    const names = Array.from(
      new Set(
        matching
          .filter((c) => c.name !== "Internal" && c.name !== "Onboarding")
          .map((c) => c.name)
      )
    );
    return names.length > 0 ? names : Array.from(PLAN_CATEGORIES);
  }, [activeOrganization?.industryCategory, activeOrganization?.industry, activeOrganization?.location]);

  // Category filter state (strictly category-wise: "AI Receptionist", "AI Scribe", "EHR", "RCM")
  // Preselect category tab that matches default_category on first open.
  // Existing organizations with no saved answers open Plans on the first tab as it does today.
  const [selectedCategory, setSelectedCategory] = useState<string>(() => {
    const qCat = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "").get("category");
    if (qCat) return normalizeCategoryToTabName(qCat);
    if (activeOrganization?.default_category) {
      return normalizeCategoryToTabName(activeOrganization.default_category);
    }
    return PLAN_CATEGORIES[0];
  });

  useEffect(() => {
    const qCat = searchParams.get("category");
    if (qCat) {
      const matched = availableCategories.find((c) => isCategoryMatch(qCat, c));
      setSelectedCategory(matched || normalizeCategoryToTabName(qCat));
      return;
    }
    if (activeOrganization?.default_category) {
      setSelectedCategory(normalizeCategoryToTabName(activeOrganization.default_category));
    } else if (availableCategories.length > 0 && !availableCategories.some((c) => isCategoryMatch(selectedCategory, c))) {
      setSelectedCategory(availableCategories[0]);
    }
  }, [activeOrganization?.id, activeOrganization?.default_category, availableCategories, searchParams]);

  // Cart modal/slide-over state
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  // Billing interval toggle
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");

  // Buy More Credits State
  const [isCreditSectionOpen, setIsCreditSectionOpen] = useState(true);
  const [selectedCreditAmount, setSelectedCreditAmount] = useState<number>(10000);
  const [customCreditAmount, setCustomCreditAmount] = useState<number>(10000);

  // Add More Team Members State
  const [isMemberSectionOpen, setIsMemberSectionOpen] = useState(true);
  const [selectedMemberAmount, setSelectedMemberAmount] = useState<number>(1);
  const [customMemberAmount, setCustomMemberAmount] = useState<number>(1);

  // Load data from single source of truth
  const loadData = () => {
    setPlans(getStoredPlans());
    setCreditPackages(getStoredCreditPackages());
    setTeamPacks(getStoredTeamMemberPacks());
    setGlobalSettings(getStoredGlobalBillingSettings());
    if (activeOrganization?.id) {
      processWorkspaceLifecycle(activeOrganization.id); // idempotent: auto-resume / end cancelled plans
      setSubscription(getWorkspaceSubscription(activeOrganization.id));
      setCartItems(getStoredCart(activeOrganization.id));
    }
  };

  useEffect(() => {
    loadData();
    const handleSync = () => loadData();
    window.addEventListener(PLANS_BILLING_CHANGED_EVENT, handleSync);
    window.addEventListener(CART_CHANGED_EVENT, handleSync);
    window.addEventListener("organizationChanged", handleSync);
    window.addEventListener("storage", handleSync);
    window.addEventListener("focus", handleSync);
    return () => {
      window.removeEventListener(PLANS_BILLING_CHANGED_EVENT, handleSync);
      window.removeEventListener(CART_CHANGED_EVENT, handleSync);
      window.removeEventListener("organizationChanged", handleSync);
      window.removeEventListener("storage", handleSync);
      window.removeEventListener("focus", handleSync);
    };
  }, [activeOrganization?.id]);

  // Tier positioning order: Starter (1) > Professional (2) > Custom (3)
  const TIER_ORDER: Record<string, number> = {
    starter: 1,
    professional: 2,
    custom: 3,
  };

  // Apply Scope-based visibility filtering & Tier positioning
  const scopedPlanItems = useMemo(() => {
    const available = getAvailablePlansForWorkspace(plans, {
      workspaceId: activeOrganization?.id,
      id: activeOrganization?.id,
      industryCategory: activeOrganization?.industryCategory,
      industry: activeOrganization?.industry,
      locations: activeOrganization?.locations || (activeOrganization?.location ? [activeOrganization.location] : []),
      location: activeOrganization?.location,
      country: activeOrganization?.country || activeOrganization?.location || "United States",
      currency: activeOrganization?.currency || "USD",
    });

    // 1. Free plan is an onboarding plan and is NOT shown on the plans page
    let visiblePlans = available.filter(
      ({ plan }) => !isFreeTrialTier(plan.tier) && !plan.isHiddenFromPublicPricing
    );

    // Filter strictly by selected category ("AI Receptionist", "CRM", "EHR", "RCM")
    if (selectedCategory) {
      visiblePlans = visiblePlans.filter(
        ({ plan }) => isCategoryMatch(plan.category, selectedCategory)
      );
    }

    // Fallback: If strict scoping yielded 0 plans but active plans exist in the selected category,
    // display all active plans for that category so the tenant workspace is never locked out
    if (visiblePlans.length === 0 && plans.length > 0) {
      const fallbackActive = plans
        .filter((p) => p.isActive && !p.isInternalStaffOnly && !isFreeTrialTier(p.tier) && !p.isHiddenFromPublicPricing)
        .filter((p) => !(isEnterpriseTier(p.tier) && p.organizationId && p.organizationId !== activeOrganization?.id))
        .filter((p) => !selectedCategory || isCategoryMatch(p.category, selectedCategory));

      if (fallbackActive.length > 0) {
        const targetCountry = (activeOrganization?.country || activeOrganization?.location || "United States").trim().toLowerCase();
        visiblePlans = fallbackActive.map((plan) => {
          let pricing = plan.countryPricing.find((cp) => cp.country.trim().toLowerCase() === targetCountry) ||
            plan.countryPricing.find((cp) => cp.country.toLowerCase().includes("united states") || cp.currency === "USD") ||
            plan.countryPricing[0] ||
            DEFAULT_COUNTRY_PRICING[0];
          return {
            plan,
            pricing,
            isIndustrySpecific: (plan.targetCategory || "Global").trim().toLowerCase() !== "global",
          };
        });
      }
    }

    // Always include an Enterprise card in every category
    const hasEnterprise = visiblePlans.some(({ plan }) => isEnterpriseTier(plan.tier));
    if (!hasEnterprise) {
      const targetCurrency = activeOrganization?.currency || "INR";
      const fallbackPricing =
        DEFAULT_COUNTRY_PRICING.find((c) => c.currency === targetCurrency) || DEFAULT_COUNTRY_PRICING[0];
      visiblePlans.push({
        plan: {
          id: `enterprise-contact-${(selectedCategory || "general").toLowerCase().replace(/\s+/g, "-")}`,
          name: `${selectedCategory || "MantraAssist"} Enterprise`,
          category: selectedCategory || "AI Receptionist",
          tier: "Enterprise",
          industryCategory: activeOrganization?.industryCategory || "Healthcare",
          targetCategory: activeOrganization?.industryCategory || "Global",
          description: "Custom pricing, dedicated SLA, and tailored multi-location AI workflows.",
          includedSeats: 25,
          monthlyCredits: 25000,
          yearlyCredits: 300000,
          isActive: true,
          isPopular: false,
          isInternalStaffOnly: false,
          features: [
            "Custom team seats & roles",
            "Custom monthly & annual credit volume",
            "Dedicated account manager & SLA",
            "Custom integrations & security review",
          ],
          modules: ["clients", "appointments", "telephony", "messaging", "workflows", "documents", "billing", "scribe"],
          linkedProcessTemplates: [],
          countryPricing: [fallbackPricing],
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
        pricing: fallbackPricing,
        isIndustrySpecific: false,
      });
    }

    // 2. Tier decides the positioning of the cards: Starter > Growth > Enterprise
    return visiblePlans.sort((a, b) => {
      const tierA = (a.plan.tier || "").toLowerCase();
      const tierB = (b.plan.tier || "").toLowerCase();
      const orderA = TIER_ORDER[tierA] ?? 99;
      const orderB = TIER_ORDER[tierB] ?? 99;
      return orderA - orderB;
    });
  }, [plans, activeOrganization, selectedCategory]);

  // Subscribe & Payment Drawer State
  const [subscribeTarget, setSubscribeTarget] = useState<{
    plan: IndustryPlan;
    pricing: typeof DEFAULT_COUNTRY_PRICING[number];
  } | null>(null);
  const [drawerPhase, setDrawerPhase] = useState<"form" | "processing" | "verified">("form");
  const processingTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const clearPaymentTimers = () => {
    if (processingTimerRef.current !== null) {
      window.clearTimeout(processingTimerRef.current);
      processingTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearPaymentTimers();
  }, []);

  // Safety watchdog so payment drawer can never stay stuck on "processing"
  useEffect(() => {
    if (drawerPhase !== "processing") return;
    const watchdog = window.setTimeout(() => {
      setDrawerPhase((prev) => (prev === "processing" ? "form" : prev));
      toast.error("Payment verification timed out. Please try again.");
    }, 5000);
    return () => window.clearTimeout(watchdog);
  }, [drawerPhase]);
  const [savedCards, setSavedCards] = useState<SavedPaymentMethod[]>([]);
  const [selectedCardId, setSelectedCardId] = useState<string>("");
  const [attachNewCard, setAttachNewCard] = useState(false);
  const [newCard, setNewCard] = useState({ cardholderName: "", cardNumber: "", expiry: "", cvc: "" });
  const [savedAddress, setSavedAddress] = useState<WorkspaceBillingAddress | null>(null);
  const [editingBillingInDrawer, setEditingBillingInDrawer] = useState(false);
  const [drawerBillingForm, setDrawerBillingForm] = useState<WorkspaceBillingAddress>({
    street: "",
    city: "",
    state: "",
    postalCode: "",
    country: activeOrganization?.country || "India",
  });

  // Handle plan selection / upgrade -> opens Subscribe Payment Drawer
  const handleSelectPlan = (plan: IndustryPlan, pricingOverride?: typeof DEFAULT_COUNTRY_PRICING[number]) => {
    if (!activeOrganization?.id) return;
    if (plan.id.startsWith("enterprise-contact-")) {
      toast.success(`Enterprise request noted for ${plan.name}. Our team will contact you with custom pricing.`);
      return;
    }
    const cards = getWorkspacePaymentMethods(activeOrganization.id);
    const addr = getWorkspaceBillingAddress(activeOrganization.id);
    const hasAddr = Boolean(addr && (addr.street || addr.city || addr.billingName));
    setSavedCards(cards);
    setSelectedCardId(cards.find((c) => c.isDefault)?.id || cards[0]?.id || "");
    setAttachNewCard(cards.length === 0);
    setNewCard({ cardholderName: "", cardNumber: "", expiry: "", cvc: "" });
    setSavedAddress(hasAddr ? addr : null);
    setEditingBillingInDrawer(!hasAddr);
    setDrawerBillingForm(
      addr || {
        street: "",
        city: "",
        state: "",
        postalCode: "",
        country: activeOrganization.country || "India",
      }
    );
    setDrawerPhase("form");
    setSubscribeTarget({
      plan,
      pricing: pricingOverride || plan.countryPricing?.[0] || DEFAULT_COUNTRY_PRICING[0],
    });
  };

  const handleConfirmSubscribePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (drawerPhase !== "form") return;
    if (!activeOrganization?.id || !subscribeTarget) return;
    const orgId = activeOrganization.id;

    if (attachNewCard || savedCards.length === 0) {
      const digits = newCard.cardNumber.replace(/\D/g, "");
      if (digits.length < 12) {
        toast.error("Please enter a valid card number");
        return;
      }
      if (!newCard.expiry.trim()) {
        toast.error("Please enter card expiry (MM/YY)");
        return;
      }
      if (newCard.cvc.trim().length < 3) {
        toast.error("Please enter a valid CVC");
        return;
      }
      if (!newCard.cardholderName.trim()) {
        toast.error("Please enter the cardholder name");
        return;
      }
    }

    if (editingBillingInDrawer && !drawerBillingForm.street.trim() && !drawerBillingForm.city.trim()) {
      toast.error("Please add your billing address details");
      return;
    }

    clearPaymentTimers();
    setDrawerPhase("processing");

    const { plan, pricing } = subscribeTarget;
    const currentCycle = billingCycle;
    processingTimerRef.current = window.setTimeout(() => {
      processingTimerRef.current = null;
      try {
        if (attachNewCard || savedCards.length === 0) {
          try {
            const digits = newCard.cardNumber.replace(/\D/g, "");
            addWorkspacePaymentMethod(orgId, {
              provider: digits.startsWith("5") ? "Mastercard" : "Visa",
              last4: digits.slice(-4) || "4242",
              expiryDate: newCard.expiry.trim(),
              cardholderName: newCard.cardholderName.trim(),
              isDefault: true,
            });
          } catch (pmErr) {
            console.warn("Could not save payment method", pmErr);
          }
        }
        if (editingBillingInDrawer) {
          try {
            saveWorkspaceBillingAddress(orgId, drawerBillingForm);
          } catch (addrErr) {
            console.warn("Could not save billing address", addrErr);
          }
        }

        try {
          const amount = currentCycle === "yearly" ? pricing.yearlyPrice : pricing.monthlyPrice;
          recordWorkspaceTransaction(orgId, {
            category: "Plan",
            description: `${plan.name} (${currentCycle === "yearly" ? "Yearly" : "Monthly"})`,
            amount: `${pricing.currencySymbol}${(amount ?? 0).toLocaleString()}`,
            status: "Paid",
          });
        } catch (txErr) {
          console.warn("Could not record transaction", txErr);
        }

        const updated = assignPlanToWorkspace(orgId, plan.id, currentCycle, pricing.currency);
        if (updated) setSubscription(updated);
        setDrawerPhase("verified");
      } catch (err) {
        console.error("Plan upgrade failed", err);
        setDrawerPhase("form");
        toast.error("Payment couldn't be completed. Please try again.");
        return;
      }

      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        setSubscribeTarget(null);
        setDrawerPhase("form");
        toast.success(`Payment verified · Plan upgraded to ${plan.name}!`);
      }, 1200);
    }, 900);
  };

  // Credit calculation
  const pricePerCredit = globalSettings?.defaultPricePerCredit || 0.04;
  const creditCost = parseFloat((customCreditAmount * pricePerCredit).toFixed(2));

  const handleBuyCredits = () => {
    if (!activeOrganization?.id) return;
    if (!subscription || subscription.status !== "Active" || !subscription.planId) {
      toast.error("Please assign an active plan first before purchasing add-on credits.");
      return;
    }
    if (customCreditAmount <= 0) {
      toast.error("Please enter a valid credit amount");
      return;
    }
    const updated = purchaseCustomCreditsForWorkspace(activeOrganization.id, customCreditAmount);
    setSubscription(updated);
    toast.success(`Purchased +${customCreditAmount.toLocaleString()} Credits! ✓`);
  };

  // Team Member calculation
  const pricePerMember = globalSettings?.defaultPricePerExtraMember || 20;
  const memberCost = parseFloat((customMemberAmount * pricePerMember).toFixed(2));

  const handleAddMembers = () => {
    if (!activeOrganization?.id) return;
    if (!subscription || subscription.status !== "Active" || !subscription.planId) {
      toast.error("Please assign an active plan first before adding extra team members.");
      return;
    }
    if (customMemberAmount <= 0) {
      toast.error("Please enter at least 1 member");
      return;
    }
    const updated = purchaseCustomTeamMembersForWorkspace(activeOrganization.id, customMemberAmount);
    setSubscription(updated);
    toast.success(`Added +${customMemberAmount} extra team seats! ✓`);
  };

  const currencySymbol = scopedPlanItems[0]?.pricing.currencySymbol || "$";
  const userCountry = activeOrganization.country || "United States";
  const userCategory = activeOrganization.industryCategory || "Healthcare";

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* ── Control Bar: Categories Filter (before Monthly/Yearly) + Cadence Toggle + Cart ── */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-3 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Categories selector pills placed BEFORE monthly / yearly (matching Monthly/Yearly segmented toggle) */}
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-full border border-slate-200/80 overflow-x-auto max-w-full scrollbar-none">
          {availableCategories.map((cat) => {
            const isSelected = isCategoryMatch(selectedCategory, cat);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? "bg-white text-slate-900 shadow-2xs border border-slate-200/70"
                    : "text-slate-600 hover:text-slate-900"
                }`}
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Right side: Billing Interval Toggle and Cart Button */}
        <div className="flex items-center gap-2.5 self-end md:self-auto shrink-0">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-full border border-slate-200/80">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                billingCycle === "monthly"
                  ? "bg-white text-slate-900 shadow-2xs border border-slate-200/70"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("yearly")}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                billingCycle === "yearly"
                  ? "bg-white text-slate-900 shadow-2xs border border-slate-200/70"
                  : "text-slate-600 hover:text-slate-900"
              }`}
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              <span>Yearly</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-slate-200 text-[#1E293B]">
                20%
              </span>
            </button>
          </div>

          {/* Cart Drawer Trigger */}
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-slate-200/90 hover:border-slate-300 text-slate-700 hover:text-slate-900 shadow-2xs text-xs font-bold transition-all cursor-pointer"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <ShoppingCart className="w-4 h-4 text-[#1E293B]" />
            <span>Cart</span>
            {cartItems.length > 0 && (
              <span className="w-5 h-5 rounded-full bg-[#1E293B] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                {cartItems.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ── Plan Cards Grid (3 Columns: 3 in One Row on Desktop) ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch pt-3">
        {scopedPlanItems.map(({ plan, pricing }) => {
          const isYearly = billingCycle === "yearly";
          const isCurrentPlan =
            (subscription?.status === "Active" || subscription?.status === "Trial" || subscription?.status === "Paused") &&
            (subscription?.planId === plan.id ||
              (subscription?.planName && subscription.planName.toLowerCase() === plan.name.toLowerCase()));
          const inCartItem = cartItems.find((ci) => ci.type === "plan" && ci.planId === plan.id);
          const displayPrice = isYearly ? pricing.yearlyPrice : pricing.monthlyPrice;
          const credits = isYearly ? plan.yearlyCredits : plan.monthlyCredits;
          const includedSeats = plan.includedSeats || (plan.tier === "Starter" ? 1 : plan.tier === "Professional" ? 5 : 20);
          const isPopular = plan.isPopular === true || (plan.isPopular as any) === "true";
          const planCategory = plan.category || "AI Receptionist";

          return (
            <div
              key={plan.id}
              className={`bg-white rounded-[28px] border-2 transition-all duration-200 p-7 flex flex-col justify-between relative shadow-2xs hover:shadow-md ${
                isCurrentPlan
                  ? "border-[#1E293B] shadow-[0_6px_24px_rgba(30,41,59,0.14)] ring-1 ring-[#1E293B]/10"
                  : isPopular
                  ? "border-[#1E293B] shadow-[0_6px_24px_rgba(30,41,59,0.10)]"
                  : "border-slate-200/85 hover:border-slate-300"
              }`}
            >
              {/* Highlight as Popular - Ribbon on Pricing Card (No Recommended badge) */}
              {isPopular && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-10">
                  <span
                    className="inline-flex items-center gap-1.5 px-4 py-1 rounded-full text-[11px] font-bold bg-[#1E293B] text-white shadow-md border border-slate-700 tracking-wider uppercase whitespace-nowrap"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    Popular
                  </span>
                </div>
              )}

              <div className="space-y-4">
                {/* Plan Title & Description */}
                <div>
                  <h3
                    className="text-2xl font-bold text-slate-900 tracking-tight"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    {plan.name}
                  </h3>
                  <p
                    className="text-sm text-slate-500 mt-1 min-h-[36px] leading-relaxed"
                    style={{ fontFamily: "DM Sans, sans-serif" }}
                  >
                    {plan.description}
                  </p>
                </div>

                {/* Price Block */}
                <div>
                  {isEnterpriseTier(plan.tier) ? (
                    <div>
                      <div className="flex items-baseline gap-1">
                        <span
                          className="text-4xl font-extrabold text-slate-900 tracking-tight"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          Custom
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-bold text-slate-900">{pricing.currencySymbol}</span>
                        <span
                          className="text-4xl font-extrabold text-slate-900 tracking-tight"
                          style={{ fontFamily: "Outfit, sans-serif" }}
                        >
                          {displayPrice.toLocaleString()}
                        </span>
                        <span className="text-sm text-slate-500 font-medium ml-1">
                          /{isYearly ? "yr" : "mo"}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Resource Allocation Box with Icons */}
                <div className="bg-[#f8fafc] border border-slate-100 rounded-2xl p-4.5 space-y-2.5 mt-5">
                  <div className="flex items-center gap-2.5">
                    <Coins className="w-4 h-4 text-amber-500 shrink-0" />
                    <span
                      className="text-base font-bold text-slate-900"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      {credits.toLocaleString()} credits
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Users className="w-4 h-4 text-slate-500 shrink-0" />
                    <span className="text-sm font-semibold text-slate-600">
                      {includedSeats} team member{includedSeats > 1 ? "s" : ""}
                    </span>
                  </div>
                </div>

                {/* WHAT'S INCLUDED Feature List */}
                <div className="space-y-3 pt-2">
                  <p
                    className="text-[11px] font-bold text-slate-400 uppercase tracking-wider"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    WHAT&apos;S INCLUDED
                  </p>
                  <ul className="space-y-2.5">
                    {plan.features.map((feature, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-[#1E293B] shrink-0 mt-0.5 stroke-[2.5]" />
                        <span
                          className="text-sm text-slate-700 font-medium leading-relaxed"
                          style={{ fontFamily: "DM Sans, sans-serif" }}
                        >
                          {feature}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Bottom CTA Button */}
              <div className="pt-6 mt-6 border-t border-slate-100">
                {isCurrentPlan ? (
                  (() => {
                    const lc = subscription ? getLifecycleStatus(subscription) : "active";
                    const fmtD = (iso?: string) =>
                      iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";
                    const pill = (cls: string, label: string) => (
                      <span
                        className={`flex-1 py-3 rounded-full text-xs font-bold border cursor-default text-center flex items-center justify-center gap-1.5 shadow-2xs ${cls}`}
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        {label}
                      </span>
                    );
                    const act = "flex-1 py-3 rounded-full text-xs font-bold cursor-pointer transition-all text-center";
                    if (lc === "paused") {
                      return (
                        <div className="flex items-center gap-2">
                          {pill("bg-amber-50 text-amber-800 border-amber-200", `Paused until ${fmtD(subscription?.lifecycle?.pause?.resumeAt)}`)}
                          {canManageBilling && (
                            <button
                              type="button"
                              onClick={() => {
                                if (!activeOrganization?.id) return;
                                try {
                                  resumeWorkspacePlan(activeOrganization.id);
                                  toast.success("Plan resumed");
                                } catch (e: any) {
                                  toast.error(e?.message || "Could not resume the plan");
                                }
                              }}
                              className={`${act} bg-[#1E293B] hover:bg-slate-900 text-white`}
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              Resume plan
                            </button>
                          )}
                        </div>
                      );
                    }
                    if (lc === "cancel_at_period_end") {
                      return (
                        <div className="flex items-center gap-2">
                          {pill("bg-slate-50 text-slate-700 border-slate-200", `Ends on ${fmtD(subscription?.lifecycle?.cancel?.endsAt)}`)}
                          {canManageBilling && (
                            <button
                              type="button"
                              onClick={() => {
                                if (!activeOrganization?.id) return;
                                try {
                                  reactivateWorkspacePlan(activeOrganization.id);
                                  toast.success("Plan reactivated");
                                } catch (e: any) {
                                  toast.error(e?.message || "Could not reactivate the plan");
                                }
                              }}
                              className={`${act} bg-[#1E293B] hover:bg-slate-900 text-white`}
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              Reactivate plan
                            </button>
                          )}
                        </div>
                      );
                    }
                    const showCancel =
                      canManageBilling && subscription && !isFreeTierFn(subscription.tier) && canCancelLifecycle(subscription);
                    return (
                      <div className="flex items-center gap-2">
                        {pill("bg-emerald-50 text-emerald-700 border-emerald-200", "✓ Active Plan")}
                        {showCancel && (
                          <button
                            type="button"
                            onClick={() => setCancelModalOpen(true)}
                            className={`${act} bg-white text-slate-700 border border-slate-300 hover:border-red-300 hover:text-[#b91c1c] hover:bg-red-50/40`}
                            style={{ fontFamily: "Outfit, sans-serif" }}
                          >
                            {lc === "trialing" ? "Cancel trial" : "Cancel plan"}
                          </button>
                        )}
                      </div>
                    );
                  })()
                ) : inCartItem ? (
                  <button
                    type="button"
                    onClick={() => setIsCartOpen(true)}
                    className="w-full py-3.5 rounded-full text-xs font-bold bg-[#1E293B] hover:bg-slate-900 text-white cursor-pointer text-center flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <ShoppingCart className="w-4 h-4 text-white" />
                    <span>In Cart (Review &amp; Pay)</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!activeOrganization?.id) return;
                        addToCart(activeOrganization.id, {
                          type: "plan",
                          title: plan.name,
                          price: displayPrice,
                          currency: pricing.currency,
                          currencySymbol: pricing.currencySymbol,
                          billingCycle,
                          category: planCategory,
                          planId: plan.id,
                          planTier: plan.tier,
                          credits,
                          members: includedSeats,
                        });
                        toast.success(`Added ${plan.name} (${planCategory}) to cart! ✓`);
                      }}
                      className="flex-1 py-3 rounded-full text-xs font-bold bg-white hover:bg-slate-50 text-[#1E293B] border border-slate-300 hover:border-slate-400 cursor-pointer transition-all shadow-2xs flex items-center justify-center gap-1.5"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      <span>Add to Cart</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectPlan(plan, pricing)}
                      className="flex-1 py-3 rounded-full text-xs font-bold bg-[#1E293B] hover:bg-slate-900 text-white cursor-pointer transition-all shadow-xs text-center"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      {plan.id.startsWith("enterprise-contact-")
                        ? "Contact Sales"
                        : (plan.tier || "").toLowerCase() === "custom"
                          ? "Contact Us"
                          : "Subscribe"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {scopedPlanItems.length === 0 && (
        <div className="bg-white rounded-[28px] border border-slate-200 p-10 text-center space-y-3 shadow-2xs">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-[#1E293B] flex items-center justify-center mx-auto">
            <CreditCard className="w-6 h-6" />
          </div>
          <h4 className="text-base font-bold text-slate-900" style={{ fontFamily: "Outfit, sans-serif" }}>
            No Plans Configured Yet
          </h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            All plans have been cleared. New plans can be created in Admin Console (Plans &amp; Credits &gt; Create Industry Plan).
          </p>
        </div>
      )}

      {/* ── Two Column Add-ons Layout (Sidebar Highlighter #1E293B Theme with Lever) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 items-start">
        {/* Column 1: Buy More Credits */}
        <div className={`bg-white rounded-[28px] border border-slate-200/90 p-6 sm:p-7 shadow-2xs transition-all duration-200 ${isCreditSectionOpen ? "space-y-6 sm:space-y-7" : ""}`}>
          {/* Header with Cart icon and Chevron toggle (entire row clickable) */}
          <button
            type="button"
            onClick={() => setIsCreditSectionOpen(!isCreditSectionOpen)}
            className="w-full flex items-center justify-between text-left cursor-pointer transition-colors group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-slate-100 text-[#1E293B] flex items-center justify-center shrink-0 group-hover:bg-slate-200 transition-colors">
                <ShoppingCart className="w-5 h-5 text-[#1E293B]" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 group-hover:text-black transition-colors" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Buy More Credits
                </h3>
                <p className="text-xs text-slate-500">Add voice and AI credits directly to your organization</p>
              </div>
            </div>
            <div className="p-2 text-slate-400 group-hover:text-slate-700 rounded-xl group-hover:bg-slate-100 transition-colors shrink-0">
              <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isCreditSectionOpen ? "rotate-180" : ""}`} />
            </div>
          </button>

          {isCreditSectionOpen && (
            <div className="space-y-4 animate-in fade-in duration-150 pt-1">
              {/* Preset options */}
              <div className="space-y-3">
                <label className="block text-xs font-bold text-slate-700 leading-none" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Quick Select Credits
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-0.5">
                  {[10000, 25000, 50000, 100000, 250000, 500000].map((amt) => {
                    const isSelected = selectedCreditAmount === amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => {
                          setSelectedCreditAmount(amt);
                          setCustomCreditAmount(amt);
                        }}
                        className={`py-2 rounded-full text-xs font-bold transition-all cursor-pointer border text-center ${
                          isSelected
                            ? "border-[#1E293B] bg-[#1E293B] text-white shadow-2xs"
                            : "border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        {amt >= 1000 ? `${amt / 1000}K` : amt}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Value with Lever (Range Slider) */}
              <div className="bg-[#f8fafc] rounded-2xl p-4.5 border border-slate-100 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-slate-800" style={{ fontFamily: "Outfit, sans-serif" }}>
                      Custom Amount
                    </span>
                    <p className="text-[11px] text-slate-400">Drag lever or type value below</p>
                  </div>
                  <div className="flex items-center border border-slate-200 rounded-xl px-3 py-1.5 bg-white shadow-2xs">
                    <input
                      type="number"
                      min={1000}
                      max={500000}
                      step={1000}
                      value={customCreditAmount}
                      onChange={(e) => {
                        const val = Math.max(0, parseInt(e.target.value) || 0);
                        setCustomCreditAmount(val);
                        setSelectedCreditAmount(val);
                      }}
                      className="w-24 text-xs font-bold text-slate-900 outline-none text-right pr-1"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    />
                    <span className="text-[11px] text-slate-400 font-semibold">credits</span>
                  </div>
                </div>

                {/* Lever Slider */}
                <div className="pt-1">
                  <input
                    type="range"
                    min={1000}
                    max={500000}
                    step={1000}
                    value={customCreditAmount}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setCustomCreditAmount(val);
                      setSelectedCreditAmount(val);
                    }}
                    className="w-full h-2.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#1E293B]"
                  />
                </div>
              </div>

              {/* Summary Box */}
              <div className="bg-[#f8fafc] rounded-2xl p-4.5 border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs text-slate-400 font-medium block">Add-on</span>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-3xl font-extrabold text-slate-900" style={{ fontFamily: "Outfit, sans-serif" }}>
                      ${creditCost.toFixed(2)}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    {customCreditAmount.toLocaleString()} credits · billed monthly · cancel anytime
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (!activeOrganization?.id) return;
                      addToCart(activeOrganization.id, {
                        type: "custom_credits",
                        title: `${customCreditAmount.toLocaleString()} Voice & AI Credits`,
                        price: creditCost,
                        currency: activeOrganization.currency || "USD",
                        currencySymbol: currencySymbol,
                        credits: customCreditAmount,
                      });
                      toast.success(`Added ${customCreditAmount.toLocaleString()} Credits to Cart! ✓`);
                    }}
                    className="px-5 py-3 rounded-full bg-white hover:bg-slate-50 text-[#1E293B] border border-slate-300 text-xs font-bold cursor-pointer transition-colors shadow-2xs text-center flex items-center gap-1.5"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>Add to Cart</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBuyCredits}
                    className="px-6 py-3 rounded-full bg-[#1E293B] hover:bg-slate-900 text-white text-xs font-bold cursor-pointer transition-colors shadow-xs shrink-0 text-center"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    Buy Now
                  </button>
                </div>
              </div>

              {/* Footer note */}
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Credits are added to your org wallet immediately after purchase and never expire. Charged to your default payment method on file.
              </p>
            </div>
          )}
        </div>

        {/* Column 2: Add More Team Members (Sidebar Highlighter #1E293B Theme with Lever) */}
        <div className={`bg-white rounded-[28px] border border-slate-200/90 p-6 sm:p-7 shadow-2xs transition-all duration-200 ${isMemberSectionOpen ? "space-y-6 sm:space-y-7" : ""}`}>
          {/* Header with Users icon and Chevron toggle (entire row clickable) */}
          <button
            type="button"
            onClick={() => setIsMemberSectionOpen(!isMemberSectionOpen)}
            className="w-full flex items-center justify-between text-left cursor-pointer transition-colors group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-slate-100 text-[#1E293B] flex items-center justify-center shrink-0 group-hover:bg-slate-200 transition-colors">
                <Users className="w-5 h-5 text-[#1E293B]" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 group-hover:text-black transition-colors" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Add More Team Members
                </h3>
                <p className="text-xs text-slate-500">Expand team seats with instant access</p>
              </div>
            </div>
            <div className="p-2 text-slate-400 group-hover:text-slate-700 rounded-xl group-hover:bg-slate-100 transition-colors shrink-0">
              <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${isMemberSectionOpen ? "rotate-180" : ""}`} />
            </div>
          </button>

          {isMemberSectionOpen && (
            <div className="space-y-4 animate-in fade-in duration-150 pt-1">
              {/* Preset options */}
              <div className="space-y-3">
                <label className="block text-xs font-bold text-slate-700 leading-none" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Quick Select Team Seats
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-0.5">
                  {[1, 3, 5, 10].map((amt) => {
                    const isSelected = selectedMemberAmount === amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => {
                          setSelectedMemberAmount(amt);
                          setCustomMemberAmount(amt);
                        }}
                        className={`py-2 rounded-full text-xs font-bold transition-all cursor-pointer border text-center ${
                          isSelected
                            ? "border-[#1E293B] bg-[#1E293B] text-white shadow-2xs"
                            : "border-slate-200/90 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        +{amt} {amt === 1 ? "Member" : "Members"}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Value with Lever (Range Slider) */}
              <div className="bg-[#f8fafc] rounded-2xl p-4.5 border border-slate-100 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-slate-800" style={{ fontFamily: "Outfit, sans-serif" }}>
                      Custom Seats
                    </span>
                    <p className="text-[11px] text-slate-400">Drag lever or type value below</p>
                  </div>
                  <div className="flex items-center border border-slate-200 rounded-xl px-3 py-1.5 bg-white shadow-2xs">
                    <input
                      type="number"
                      min={1}
                      max={50}
                      step={1}
                      value={customMemberAmount}
                      onChange={(e) => {
                        const val = Math.max(1, parseInt(e.target.value) || 1);
                        setCustomMemberAmount(val);
                        setSelectedMemberAmount(val);
                      }}
                      className="w-16 text-xs font-bold text-slate-900 outline-none text-right pr-1"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    />
                    <span className="text-[11px] text-slate-400 font-semibold">seats</span>
                  </div>
                </div>

                {/* Lever Slider */}
                <div className="pt-1">
                  <input
                    type="range"
                    min={1}
                    max={50}
                    step={1}
                    value={customMemberAmount}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setCustomMemberAmount(val);
                      setSelectedMemberAmount(val);
                    }}
                    className="w-full h-2.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#1E293B]"
                  />
                </div>
              </div>

              {/* Summary Box */}
              <div className="bg-[#f8fafc] rounded-2xl p-4.5 border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs text-slate-400 font-medium block">Add-on</span>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    <span className="text-3xl font-extrabold text-slate-900" style={{ fontFamily: "Outfit, sans-serif" }}>
                      ${memberCost.toFixed(2)}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    +{customMemberAmount} extra team seats · billed monthly · cancel anytime
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (!activeOrganization?.id) return;
                      addToCart(activeOrganization.id, {
                        type: "custom_seats",
                        title: `+${customMemberAmount} Extra Team Seats`,
                        price: memberCost,
                        currency: "USD",
                        currencySymbol: "$",
                        members: customMemberAmount,
                      });
                      toast.success(`Added +${customMemberAmount} Team Seats to Cart! ✓`);
                    }}
                    className="px-5 py-3 rounded-full bg-white hover:bg-slate-50 text-[#1E293B] border border-slate-300 text-xs font-bold cursor-pointer transition-colors shadow-2xs text-center flex items-center gap-1.5"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>Add to Cart</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddMembers}
                    className="px-6 py-3 rounded-full bg-[#1E293B] hover:bg-slate-900 text-white text-xs font-bold cursor-pointer transition-colors shadow-xs text-center"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    Add Now
                  </button>
                </div>
              </div>

              {/* Footer note */}
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Team seats are allocated immediately and allow new user invites to this workspace. Charged to your default payment method on file.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── Cart Drawer / Slide-Over Modal ── */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
            onClick={() => setIsCartOpen(false)}
          />

          {/* Drawer panel */}
          <div className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-right duration-250">
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#1E293B] flex items-center justify-center">
                  <ShoppingCart className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900" style={{ fontFamily: "Outfit, sans-serif" }}>
                    Your Billing Cart
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {cartItems.length} {cartItems.length === 1 ? "item" : "items"} selected for checkout
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body: Items List */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {cartItems.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3">
                  <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                    <ShoppingBag className="w-8 h-8" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800" style={{ fontFamily: "Outfit, sans-serif" }}>
                    Your cart is empty
                  </h4>
                  <p className="text-xs text-slate-500 max-w-xs">
                    Add plans across categories (AI Scribe, AI Receptionist, EHR, RCM) or top-up credits to pay together in a single checkout.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsCartOpen(false)}
                    className="mt-2 px-5 py-2 rounded-full bg-[#1E293B] hover:bg-slate-900 text-white text-xs font-bold cursor-pointer transition-colors"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    Browse Plans
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="bg-slate-100/90 border border-slate-200/80 rounded-xl p-3 flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-[#1E293B] shrink-0 mt-0.5" />
                    <p className="text-[11px] text-slate-700 leading-relaxed">
                      <strong>Single Active Plan:</strong> Any plan in your cart will become your active organization plan upon checkout. Credit packs and team seats will be added immediately.
                    </p>
                  </div>

                  {cartItems.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs hover:border-slate-300 transition-all flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              item.type === "plan"
                                ? "bg-slate-100 text-[#1E293B] border border-slate-300"
                                : item.type === "custom_credits" || item.type === "credit_pack"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-purple-50 text-purple-700 border border-purple-200"
                            }`}
                          >
                            {item.type === "plan" ? item.category || "Plan" : item.type.replace("_", " ")}
                          </span>
                          {item.billingCycle && (
                            <span className="text-[10px] text-slate-400 font-semibold capitalize">
                              {item.billingCycle}
                            </span>
                          )}
                        </div>

                        <h5 className="text-sm font-bold text-slate-900 truncate" style={{ fontFamily: "Outfit, sans-serif" }}>
                          {item.title}
                        </h5>

                        <div className="text-[11px] text-slate-500 space-y-0.5">
                          {item.credits && (
                            <p className="flex items-center gap-1">
                              <Coins className="w-3 h-3 text-amber-500" />
                              <span>{item.credits.toLocaleString()} Credits</span>
                            </p>
                          )}
                          {item.members && (
                            <p className="flex items-center gap-1">
                              <Users className="w-3 h-3 text-slate-500" />
                              <span>{item.members} Team {item.members === 1 ? "Member" : "Members"}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col items-end justify-between self-stretch shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            if (!activeOrganization?.id) return;
                            const next = removeFromCart(activeOrganization.id, item.id);
                            setCartItems(next);
                            toast.info(`Removed ${item.title} from cart.`);
                          }}
                          className="p-1 rounded-md text-slate-300 hover:text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>

                        <div className="text-right">
                          <span className="text-sm font-extrabold text-slate-900" style={{ fontFamily: "Outfit, sans-serif" }}>
                            {item.currencySymbol || "$"}{item.price.toFixed(2)}
                          </span>
                          {item.billingCycle && (
                            <span className="text-[10px] text-slate-400 block font-medium">
                              /{item.billingCycle === "yearly" ? "yr" : "mo"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            {cartItems.length > 0 && (
              <div className="p-6 border-t border-slate-100 bg-slate-50/70 space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Subtotal ({cartItems.length} items)</span>
                    <span className="font-semibold text-slate-800">
                      {cartItems[0]?.currencySymbol || "$"}
                      {cartItems.reduce((sum, item) => sum + (item.price || 0), 0).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Estimated Tax</span>
                    <span className="font-semibold text-slate-800">$0.00</span>
                  </div>
                  <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-slate-400 block uppercase tracking-wider">Total Due Today</span>
                      <span className="text-xl font-extrabold text-slate-900" style={{ fontFamily: "Outfit, sans-serif" }}>
                        {cartItems[0]?.currencySymbol || "$"}
                        {cartItems.reduce((sum, item) => sum + (item.price || 0), 0).toFixed(2)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!activeOrganization?.id) return;
                        clearCart(activeOrganization.id);
                        setCartItems([]);
                        toast.info("Cleared all items from cart.");
                      }}
                      className="text-xs text-slate-400 hover:text-rose-600 font-semibold cursor-pointer transition-colors"
                    >
                      Clear Cart
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!activeOrganization?.id) return;
                    const count = cartItems.length;
                    const total = cartItems.reduce((sum, item) => sum + (item.price || 0), 0);
                    const updatedSub = checkoutCart(activeOrganization.id);
                    setSubscription(updatedSub);
                    setCartItems([]);
                    setIsCartOpen(false);
                    toast.success(`Payment successful ($${total.toFixed(2)})! All ${count} items have been activated. ✓`);
                  }}
                  className="w-full py-3.5 rounded-full bg-[#1E293B] hover:bg-slate-900 text-white text-xs font-bold cursor-pointer transition-all shadow-md flex items-center justify-center gap-2"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <CreditCard className="w-4 h-4 text-slate-300" />
                  <span>Pay &amp; Activate All (${cartItems.reduce((sum, item) => sum + (item.price || 0), 0).toFixed(2)})</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {cancelModalOpen && activeOrganization?.id && subscription && (
        <PlanCancelModal
          workspaceId={activeOrganization.id}
          subscription={subscription}
          isTrial={getLifecycleStatus(subscription) === "trialing"}
          onClose={() => {
            setCancelModalOpen(false);
            setSubscription(getWorkspaceSubscription(activeOrganization.id));
          }}
        />
      )}

      {/* ── Subscribe & Payment Drawer ── */}
      {subscribeTarget && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs"
          onClick={() => drawerPhase === "form" && setSubscribeTarget(null)}
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70 shrink-0">
              <div>
                <h3 className="text-base font-bold text-slate-900" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Subscribe to {subscribeTarget.plan.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {subscribeTarget.pricing.currencySymbol}
                  {(billingCycle === "yearly"
                    ? subscribeTarget.pricing.yearlyPrice
                    : subscribeTarget.pricing.monthlyPrice
                  ).toLocaleString()}{" "}
                  / {billingCycle === "yearly" ? "year" : "month"}
                </p>
              </div>
              {drawerPhase === "form" && (
                <button
                  type="button"
                  onClick={() => setSubscribeTarget(null)}
                  className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {drawerPhase === "processing" ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
                <div className="w-10 h-10 rounded-full border-[3px] border-slate-200 border-t-[#0F172A] animate-spin" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">Processing payment...</p>
                  <p className="text-xs text-slate-500 mt-1">Verifying card and upgrading your workspace plan.</p>
                </div>
              </div>
            ) : drawerPhase === "verified" ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4 animate-in fade-in duration-200">
                <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div>
                  <p className="text-base font-semibold text-slate-900">Payment verified</p>
                  <p className="text-xs text-slate-500 mt-1">Plan upgraded to {subscribeTarget.plan.name}</p>
                </div>
              </div>
            ) : (
              <form id="subscribe-payment-form" onSubmit={handleConfirmSubscribePayment} className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Payment Method Section */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      Payment Method
                    </span>
                    {savedCards.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setAttachNewCard(!attachNewCard)}
                        className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                      >
                        {attachNewCard ? "Use saved card" : "+ Attach new card"}
                      </button>
                    )}
                  </div>

                  {!attachNewCard && savedCards.length > 0 ? (
                    <div className="space-y-2">
                      {savedCards.map((pm) => (
                        <label
                          key={pm.id}
                          className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-colors ${
                            selectedCardId === pm.id
                              ? "border-[#0F172A] bg-slate-50"
                              : "border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <input
                              type="radio"
                              name="selectedCard"
                              checked={selectedCardId === pm.id}
                              onChange={() => setSelectedCardId(pm.id)}
                              className="accent-[#0F172A]"
                            />
                            <div>
                              <div className="text-xs font-semibold text-slate-900">
                                {pm.provider} ending in {pm.last4}
                              </div>
                              <div className="text-[11px] text-slate-500">Expires {pm.expiryDate}</div>
                            </div>
                          </div>
                          {pm.isDefault && (
                            <span className="text-[10px] font-semibold text-slate-500">Default</span>
                          )}
                        </label>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-3 p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Cardholder name *</label>
                        <input
                          type="text"
                          value={newCard.cardholderName}
                          onChange={(e) => setNewCard({ ...newCard, cardholderName: e.target.value })}
                          placeholder="Name on card"
                          className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Card number *</label>
                        <input
                          type="text"
                          value={newCard.cardNumber}
                          onChange={(e) => {
                            const v = e.target.value.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
                            setNewCard({ ...newCard, cardNumber: v });
                          }}
                          placeholder="1234 1234 1234 1234"
                          maxLength={19}
                          className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Expiry *</label>
                          <input
                            type="text"
                            value={newCard.expiry}
                            onChange={(e) => {
                              let v = e.target.value.replace(/\D/g, "").slice(0, 4);
                              if (v.length > 2) v = `${v.slice(0, 2)}/${v.slice(2)}`;
                              setNewCard({ ...newCard, expiry: v });
                            }}
                            placeholder="MM/YY"
                            maxLength={5}
                            className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">CVC *</label>
                          <input
                            type="password"
                            value={newCard.cvc}
                            onChange={(e) => setNewCard({ ...newCard, cvc: e.target.value.replace(/\D/g, "").slice(0, 4) })}
                            placeholder="123"
                            maxLength={4}
                            className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Billing Details Section */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      Billing Details
                    </span>
                    {savedAddress && (
                      <button
                        type="button"
                        onClick={() => setEditingBillingInDrawer(!editingBillingInDrawer)}
                        className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                      >
                        {editingBillingInDrawer ? "Done" : "Edit"}
                      </button>
                    )}
                  </div>

                  {!editingBillingInDrawer && savedAddress ? (
                    <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-700 space-y-0.5">
                      {savedAddress.billingName && <div className="font-semibold text-slate-900">{savedAddress.billingName}</div>}
                      <div>{[savedAddress.street, savedAddress.city, savedAddress.state, savedAddress.postalCode].filter(Boolean).join(", ") || savedAddress.country}</div>
                      {savedAddress.country && <div className="text-slate-500">{savedAddress.country}</div>}
                    </div>
                  ) : (
                    <div className="space-y-3 p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Street address *</label>
                        <input
                          type="text"
                          value={drawerBillingForm.street}
                          onChange={(e) => setDrawerBillingForm({ ...drawerBillingForm, street: e.target.value })}
                          placeholder="123 Main St, Suite 100"
                          className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">City *</label>
                          <input
                            type="text"
                            value={drawerBillingForm.city}
                            onChange={(e) => setDrawerBillingForm({ ...drawerBillingForm, city: e.target.value })}
                            placeholder="City"
                            className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">State / Province</label>
                          <input
                            type="text"
                            value={drawerBillingForm.state}
                            onChange={(e) => setDrawerBillingForm({ ...drawerBillingForm, state: e.target.value })}
                            placeholder="State"
                            className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Postal code</label>
                          <input
                            type="text"
                            value={drawerBillingForm.postalCode}
                            onChange={(e) => setDrawerBillingForm({ ...drawerBillingForm, postalCode: e.target.value })}
                            placeholder="Postal code"
                            className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Country</label>
                          <input
                            type="text"
                            value={drawerBillingForm.country}
                            onChange={(e) => setDrawerBillingForm({ ...drawerBillingForm, country: e.target.value })}
                            placeholder="Country"
                            className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </form>
            )}

            {drawerPhase === "form" && (
              <div className="p-5 border-t border-slate-200 bg-white flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setSubscribeTarget(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="subscribe-payment-form"
                  className="flex-1 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 text-slate-300" />
                  <span>
                    Pay {subscribeTarget.pricing.currencySymbol}
                    {(billingCycle === "yearly"
                      ? subscribeTarget.pricing.yearlyPrice
                      : subscribeTarget.pricing.monthlyPrice
                    ).toLocaleString()}{" "}
                    &amp; Upgrade
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
