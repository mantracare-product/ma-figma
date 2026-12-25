/**
 * Pricing.tsx
 * Path: src/app/pages/Pricing.tsx
 *
 * Public SaaS Pricing Page for MantraAssist (/pricing).
 * - Public route: no login, no sidebar, no app shell.
 * - Dynamic data from admin (GET /api/public/pricing with direct store fallback).
 * - Monthly/Yearly cadence toggle with 20% discount badge.
 * - Product tab row: AI Receptionist, AI Scribe, AI EHR, AI RCM.
 * - Plan cards: Starter, Growth, Scale (and Custom if defined).
 * - Feature comparison table with dark section headers.
 * - Credit system: "How credits work" & "Top-up credit packs" (display-only).
 * - FAQ accordion with 6 questions.
 * - Closing CTA band scrolling back to plans.
 * - "Get started" button hands off selection to /signup?category=...&tier=...&cycle=...
 */

import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router";
import UpgradeFeatureDrawer from "../components/billing/UpgradeFeatureDrawer";
import { getFeatureUpgradeContent } from "../../lib/featureUpgradeCmsStore";
import {
  Check,
  Minus,
  Sparkles,
  ChevronDown,
  ArrowRight,
  ShieldCheck,
  Zap,
  Users,
  Coins,
  PhoneCall,
  MessageSquare,
  HelpCircle,
  RefreshCw,
  Clock,
  Layers,
} from "lucide-react";
import logo from "@/imports/ma_logo-1.png";
import {
  PublicPricingData,
  PublicPricingProduct,
  PublicPricingPlan,
  PublicComparisonGroup,
  SUPPORTED_COUNTRIES,
  getPublicPricingData,
} from "../../lib/plansBillingStore";
import { INITIAL_CATEGORIES, getIndustriesForCategory } from "../../data/industryReferenceData";

const FAQ_ITEMS = [
  {
    question: "What counts as a credit?",
    answer:
      "Credits power your practice's AI operations across telephony, messaging, and automations. For example: 1 outbound call minute = 1 credit, 1 inbound call minute = 2 credits, a missed call callback = 3 credits, 1 SMS or email = 1 credit, and 1 workflow execution = 1 credit. Audio transcription for AI Scribe is also covered by your monthly credit quota.",
  },
  {
    question: "Can I change plans later?",
    answer:
      "Yes, you can upgrade, downgrade, or switch products at any time directly from Billing > Plans. Upgrades take effect immediately with prorated billing, while downgrades take effect at the start of your next billing cycle.",
  },
  {
    question: "Is there a setup fee?",
    answer:
      "No, there are zero setup fees or hidden activation charges on any of our plans. You can sign up, configure your AI receptionist and workflows, and start using MantraAssist right away.",
  },
  {
    question: "Do unused credits roll over?",
    answer:
      "Monthly plan credits refresh at the start of each billing cycle and do not roll over. However, any credits purchased through Top-up Credit Packs are permanent add-on credits that never expire and remain in your balance until used.",
  },
  {
    question: "Is there a free trial?",
    answer:
      "Yes! Every new practice gets started with our free exploration workspace with complimentary trial credits so you can test calls, review clinical templates, and explore all AI capabilities before choosing a paid tier.",
  },
  {
    question: "How does the yearly discount work?",
    answer:
      "When you choose yearly billing, you receive an immediate 20% discount on the entire year compared to paying monthly. You are billed once annually for 12 months, saving significant costs for your practice while enjoying uninterrupted service.",
  },
];

const AUDIENCE_BY_TIER: Record<string, string> = {
  starter: "For solo clinics & emerging practices",
  growth: "For busy growing healthcare clinics",
  scale: "For multi-specialty & hospital networks",
  custom: "For large hospital health systems",
  enterprise: "For large organizations & multi-site networks",
};

export default function Pricing() {
  const navigate = useNavigate();
  const plansSectionRef = useRef<HTMLDivElement>(null);

  // Cadence: monthly or yearly
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");

  // Selected industry category
  const [selectedIndustry, setSelectedIndustry] = useState<string>(() => {
    try {
      const ind = new URLSearchParams(window.location.search).get("industry");
      if (ind && INITIAL_CATEGORIES.some((c) => c.name.toLowerCase() === ind.toLowerCase())) {
        return INITIAL_CATEGORIES.find((c) => c.name.toLowerCase() === ind.toLowerCase())!.name;
      }
    } catch {}
    return "Healthcare";
  });

  // Selected industry (e.g. "Cardiologist", "Ophthalmologist")
  const [selectedSubIndustry, setSelectedSubIndustry] = useState<string>(() => {
    try {
      const sub = new URLSearchParams(window.location.search).get("subIndustry");
      if (sub) return sub;
    } catch {}
    return getIndustriesForCategory(selectedIndustry)[0] || "Cardiologist";
  });

  // Selected country filter
  const [selectedCountry, setSelectedCountry] = useState<string>(() => {
    try {
      const c = new URLSearchParams(window.location.search).get("country");
      if (c && SUPPORTED_COUNTRIES.some((sc) => sc.country.toLowerCase() === c.toLowerCase())) {
        return SUPPORTED_COUNTRIES.find((sc) => sc.country.toLowerCase() === c.toLowerCase())!.country;
      }
    } catch {}
    return "India";
  });

  // Selected product tab (supports ?category= query param from UpgradeFeatureModal)
  const [selectedProductId, setSelectedProductId] = useState<string>(() => {
    try {
      const cat = new URLSearchParams(window.location.search).get("category")?.toLowerCase() || "";
      if (cat.includes("ehr")) return "ehr";
      if (cat.includes("rcm")) return "rcm";
      if (cat.includes("scribe")) return "scribe";
      if (cat.includes("crm")) return "crm";
      if (cat.includes("reception")) return "receptionist";
    } catch {}
    return "receptionist";
  });

  // Expanded FAQ items
  const [expandedFaqIndex, setExpandedFaqIndex] = useState<number | null>(null);
  const [comparisonTab, setComparisonTab] = useState<"features" | "templates">("features");
  const [featureDetailDrawer, setFeatureDetailDrawer] = useState<{
    moduleId: string;
    label: string;
  } | null>(null);

  // Data fetching state
  const [pricingData, setPricingData] = useState<PublicPricingData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadData = async (
    industryCat = selectedIndustry,
    country = selectedCountry,
    subIndustry = selectedSubIndustry
  ) => {
    setIsLoading(true);
    setFetchError(null);
    try {
      const data = getPublicPricingData(industryCat, country, subIndustry);
      setPricingData(data);
      if (data.products.length > 0 && !data.products.some((p) => p.id === selectedProductId)) {
        setSelectedProductId(data.products[0].id);
      }
      setIsLoading(false);
    } catch (innerErr) {
      setFetchError("Unable to load pricing plans. Please check your connection and try again.");
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData(selectedIndustry, selectedCountry, selectedSubIndustry);
  }, [selectedIndustry, selectedCountry, selectedSubIndustry]);

  // Keep plan cards (e.g. "Start free trial" CTA) in sync when admins edit plans in another tab/window.
  useEffect(() => {
    const refresh = () => {
      try {
        setPricingData(getPublicPricingData(selectedIndustry, selectedCountry, selectedSubIndustry));
      } catch {}
    };
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("mantra_plans_billing_changed", refresh);
    window.addEventListener("mantra-feature-catalog-nodes-changed", refresh);
    window.addEventListener("mantra-feature-categories-changed", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("mantra_plans_billing_changed", refresh);
      window.removeEventListener("mantra-feature-catalog-nodes-changed", refresh);
      window.removeEventListener("mantra-feature-categories-changed", refresh);
    };
  }, [selectedIndustry, selectedCountry, selectedSubIndustry]);

  const handleScrollToPlans = () => {
    if (plansSectionRef.current) {
      plansSectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleGetStarted = (plan: PublicPricingPlan, product: PublicPricingProduct) => {
    const catSlug = product.name || product.id;
    const tierSlug = plan.tier.toLowerCase(); // "starter", "growth", "scale", "custom", "enterprise"
    const wantsTrial = Boolean(plan.trial?.enabled) && plan.pricingMode !== "free" && plan.pricingMode !== "custom";
    navigate(
      `/signup?category=${encodeURIComponent(catSlug)}&tier=${encodeURIComponent(tierSlug)}&cycle=${billingCycle}&planId=${encodeURIComponent(plan.id)}&industry=${encodeURIComponent(selectedIndustry)}${wantsTrial ? "&trial=1" : ""}`
    );
  };

  // Find currently active product
  const activeProduct = pricingData?.products.find((p) => p.id === selectedProductId) || pricingData?.products[0];
  const featureComparisonGroups =
    activeProduct && pricingData?.comparisonGroups ? pricingData.comparisonGroups[activeProduct.id] || [] : [];
  const templateComparisonGroups =
    activeProduct && pricingData?.templateComparisonGroups
      ? pricingData.templateComparisonGroups[activeProduct.id] || []
      : [];
  const comparisonGroups = comparisonTab === "templates" ? templateComparisonGroups : featureComparisonGroups;
  const discountPercent = pricingData?.yearlyDiscountPercent ?? 20;

  return (
    <div
      className="min-h-screen w-full bg-canvas text-fg-soft-alt4 antialiased select-none"
      style={{ fontFamily: "Inter, 'DM Sans', sans-serif" }}
    >
      {/* ─────────────────────────────────────────────────────────────
          1. TOP NAVIGATION BAR (Clean, Public, Uncolored Logo)
          ───────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 w-full bg-surface/80 backdrop-blur-md border-b border-line/80 transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <img
              src={logo}
              alt="MantraAssist"
              className="h-8 sm:h-9 w-auto"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/login"
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-fg-secondary hover:text-fg transition-colors"
            >
              Sign in
            </Link>
            <Link
              to="/signup"
              className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-semibold bg-emphasis-soft-alt5 hover:bg-scrim text-fg-on-emphasis shadow-xs transition-all"
            >
              Get started free
            </Link>
          </div>
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          LOADING SKELETON & ERROR STATES
          ───────────────────────────────────────────────────────────── */}
      {isLoading ? (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 animate-pulse space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-4">
            <div className="h-6 w-24 bg-surface-strong rounded-full mx-auto" />
            <div className="h-10 w-3/4 bg-surface-strong rounded-2xl mx-auto" />
            <div className="h-4 w-1/2 bg-surface-strong rounded-lg mx-auto" />
          </div>
          <div className="h-12 w-96 bg-surface-strong rounded-full mx-auto" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-96 bg-surface-strong/80 rounded-3xl" />
            ))}
          </div>
        </main>
      ) : fetchError ? (
        <main className="max-w-lg mx-auto px-4 py-24 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-accent-rose-50 text-accent-rose-fg-600 flex items-center justify-center mx-auto">
            <RefreshCw className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-fg">Couldn't load plans</h2>
          <p className="text-sm text-fg-muted">{fetchError}</p>
          <button
            type="button"
            onClick={() => loadData(selectedIndustry)}
            className="px-6 py-2.5 bg-brand hover:bg-primary-600-alt text-fg-on-emphasis text-sm font-semibold rounded-full shadow-sm transition-all cursor-pointer"
          >
            Retry
          </button>
        </main>
      ) : (
        <main className="space-y-16 sm:space-y-24 pb-20">
          {/* ─────────────────────────────────────────────────────────────
              2. HERO SECTION
              ───────────────────────────────────────────────────────────── */}
          <section className="pt-12 sm:pt-16 pb-4 max-w-4xl mx-auto px-4 text-center space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-primary-50 text-brand-fg border border-primary-200/70">
              PRICING
            </div>

            <h1
              className="text-3xl sm:text-5xl font-extrabold tracking-tight text-fg leading-[1.15]"
              style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
            >
              Simple plans that scale with your practice
            </h1>

            <p className="text-base sm:text-lg text-fg-muted max-w-2xl mx-auto leading-relaxed">
              From solo clinics to multi-location healthcare groups. AI that grows with you.
            </p>
          </section>

          {/* ─────────────────────────────────────────────────────────────
              3. CONTROLS: CADENCE TOGGLE & PRODUCT TABS
              ───────────────────────────────────────────────────────────── */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            {/* Monthly / Yearly Cadence Toggle + Industry Selector */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <div className="inline-flex items-center p-1.5 bg-surface-muted rounded-full border border-line/80 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setBillingCycle("monthly")}
                  className={`px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    billingCycle === "monthly"
                      ? "bg-surface text-fg shadow-sm border border-line/60"
                      : "text-fg-tertiary hover:text-fg"
                  }`}
                >
                  Monthly
                </button>

                <button
                  type="button"
                  onClick={() => setBillingCycle("yearly")}
                  className={`px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center gap-2 ${
                    billingCycle === "yearly"
                      ? "bg-surface text-fg shadow-sm border border-line/60"
                      : "text-fg-tertiary hover:text-fg"
                  }`}
                >
                  <span>Yearly</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-brand text-fg-on-emphasis">
                    {discountPercent}% OFF
                  </span>
                </button>
              </div>

              <select
                value={selectedIndustry}
                onChange={(e) => {
                  const nextCat = e.target.value;
                  setSelectedIndustry(nextCat);
                  const firstInd = getIndustriesForCategory(nextCat)[0] || "";
                  setSelectedSubIndustry(firstInd);
                }}
                aria-label="Industry category"
                className="px-4 py-2.5 bg-surface border border-line rounded-full text-xs sm:text-sm font-semibold text-fg-soft shadow-2xs outline-none focus:border-brand cursor-pointer"
              >
                {INITIAL_CATEGORIES.filter((c) => c.isActive).map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedSubIndustry}
                onChange={(e) => setSelectedSubIndustry(e.target.value)}
                aria-label="Industry"
                className="px-4 py-2.5 bg-surface border border-line rounded-full text-xs sm:text-sm font-semibold text-fg-soft shadow-2xs outline-none focus:border-brand cursor-pointer"
              >
                {getIndustriesForCategory(selectedIndustry).map((indName) => (
                  <option key={indName} value={indName}>
                    {indName}
                  </option>
                ))}
              </select>

              <select
                value={selectedCountry}
                onChange={(e) => setSelectedCountry(e.target.value)}
                aria-label="Country"
                className="px-4 py-2.5 bg-surface border border-line rounded-full text-xs sm:text-sm font-semibold text-fg-soft shadow-2xs outline-none focus:border-brand cursor-pointer"
              >
                {SUPPORTED_COUNTRIES.map((c) => (
                  <option key={c.country} value={c.country}>
                    {c.country} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>

            {/* Product Tabs: AI Receptionist, AI Scribe, AI EHR, AI RCM */}
            <div className="flex items-center justify-center overflow-x-auto pb-2 scrollbar-none">
              <div className="inline-flex items-center gap-1.5 p-1 bg-surface border border-line rounded-full shadow-2xs">
                {pricingData?.products.map((prod) => {
                  const isSelected = prod.id === selectedProductId;
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => setSelectedProductId(prod.id)}
                      className={`px-4 sm:px-6 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? "bg-emphasis-soft-alt5 text-fg-on-emphasis shadow-sm"
                          : "text-fg-tertiary hover:text-fg hover:bg-surface-subtle"
                      }`}
                    >
                      {prod.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* ─────────────────────────────────────────────────────────────
              4. PLAN CARDS (Starter, Growth, Scale + Custom)
              ───────────────────────────────────────────────────────────── */}
          <section
            ref={plansSectionRef}
            id="plans"
            className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24"
          >
            {activeProduct && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 items-stretch">
                {activeProduct.plans.map((plan) => {
                  const isPopular = plan.isPopular;
                  const isCustom = plan.tier.toLowerCase() === "custom" || plan.tier.toLowerCase() === "enterprise";
                  const audience = AUDIENCE_BY_TIER[plan.tier.toLowerCase()] || "For scaling medical practices";
                  const displayPrice = billingCycle === "yearly" ? plan.discountedMonthlyPrice : plan.monthlyPrice;

                  return (
                    <div
                      key={plan.id}
                      className={`relative bg-surface rounded-3xl p-7 sm:p-8 flex flex-col justify-between transition-all duration-200 ${
                        isPopular
                          ? "border-2 border-brand shadow-[0_12px_40px_rgba(20,86,240,0.12)] ring-4 ring-brand/5"
                          : "border border-line shadow-[0_4px_20px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_30px_rgba(0,0,0,0.08)]"
                      }`}
                    >
                      {/* Popular Badge */}
                      {isPopular && (
                        <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-10">
                          <span
                            className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-bold bg-brand text-fg-on-emphasis shadow-md tracking-wider uppercase whitespace-nowrap"
                            style={{ fontFamily: "'Outfit', sans-serif" }}
                          >
                            <Sparkles className="w-3.5 h-3.5 text-fg-on-emphasis fill-fg-on-emphasis" />
                            Most Popular
                          </span>
                        </div>
                      )}

                      <div className="space-y-6">
                        {/* Header: Plan Name & Audience Line */}
                        <div>
                          <h3
                            className="text-2xl font-bold text-fg tracking-tight"
                            style={{ fontFamily: "'Outfit', sans-serif" }}
                          >
                            {plan.name}
                          </h3>
                          <p className="text-xs sm:text-[13px] text-fg-muted mt-1 min-h-[34px] leading-relaxed">
                            {audience}
                          </p>
                        </div>

                        {/* Price Block */}
                        <div className="pt-1">
                          {isCustom ? (
                            <div>
                              <div className="flex items-baseline gap-1">
                                <span
                                  className="text-4xl font-extrabold text-fg tracking-tight"
                                  style={{ fontFamily: "'Outfit', sans-serif" }}
                                >
                                  {plan.customPricing?.displayText || "Custom pricing"}
                                </span>
                              </div>
                              {plan.customPricing?.startingFromNote && (
                                <p className="text-xs text-fg-muted mt-1 font-medium">
                                  {plan.customPricing.startingFromNote}
                                </p>
                              )}
                            </div>
                          ) : (
                            <div>
                              <div className="flex items-baseline gap-1">
                                <span className="text-2xl font-bold text-fg">{plan.currencySymbol || "₹"}</span>
                                <span
                                  className="text-4xl sm:text-[42px] font-extrabold text-fg tracking-tight"
                                  style={{ fontFamily: "'Outfit', sans-serif" }}
                                >
                                  {displayPrice.toLocaleString()}
                                </span>
                                <span className="text-sm font-medium text-fg-muted ml-1">/month</span>
                              </div>
                              {billingCycle === "yearly" && (
                                <p className="text-xs text-fg-muted mt-1 font-medium">
                                  billed yearly {plan.currencySymbol || "₹"}{plan.yearlyPrice.toLocaleString()}
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Highlighted Stats Box: Credits / mo & Team members */}
                        <div className="bg-surface-subtle border border-line-subtle rounded-2xl p-4 space-y-2.5">
                          <div className="flex items-center gap-2.5">
                            <Coins className="w-4 h-4 text-warning-fg-500 shrink-0" />
                            <span className="text-xs sm:text-sm font-bold text-fg">
                              {plan.monthlyCredits.toLocaleString()} credits / month
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <Users className="w-4 h-4 text-fg-muted shrink-0" />
                            <span className="text-xs sm:text-sm font-semibold text-fg-tertiary">
                              {plan.teamMembers}
                            </span>
                          </div>
                        </div>

                        {/* Feature List */}
                        <div className="space-y-3 pt-2">
                          {plan.tier.toLowerCase() === "growth" && (
                            <p className="text-xs font-bold text-fg">
                              Everything in Starter, plus:
                            </p>
                          )}
                          {(plan.tier.toLowerCase() === "scale" || isCustom) && (
                            <p className="text-xs font-bold text-fg">
                              Everything in Growth, plus:
                            </p>
                          )}
                          <ul className="space-y-2.5">
                            {plan.addedFeatures.map((feat, idx) => {
                              const linkedCms = getFeatureUpgradeContent(undefined, feat);
                              return (
                                <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-[13px] text-fg-secondary leading-normal">
                                  <Check className="w-4 h-4 text-success-fg-600 shrink-0 mt-0.5" />
                                  {linkedCms ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setFeatureDetailDrawer({
                                          moduleId: linkedCms.moduleId,
                                          label: linkedCms.featureName,
                                        })
                                      }
                                      className="text-left text-fg-soft hover:text-brand-fg underline decoration-fg-faint hover:decoration-brand-fg underline-offset-2 cursor-pointer bg-transparent border-0 p-0 font-medium"
                                    >
                                      {feat}
                                    </button>
                                  ) : (
                                    <span>{feat}</span>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      </div>

                      {/* Card Button */}
                      <div className="pt-8 mt-6 border-t border-line-subtle">
                        {isCustom ? (
                          <a
                            href={
                              plan.customPricing?.ctaDestination ||
                              "mailto:sales@mantraassist.com?subject=Enterprise%20Plan%20Inquiry"
                            }
                            className="w-full py-3 px-4 rounded-full text-xs sm:text-sm font-semibold border border-line-strong hover:border-emphasis-soft text-fg-soft hover:bg-surface-subtle text-center block transition-all"
                          >
                            {plan.customPricing?.ctaLabel || "Contact sales"}
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleGetStarted(plan, activeProduct)}
                            className={`w-full py-3 px-4 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                              isPopular
                                ? "bg-brand hover:bg-primary-600-alt text-fg-on-emphasis shadow-md shadow-primary-500/25 active:scale-[0.99]"
                                : "border border-line-strong hover:border-emphasis-soft text-fg-soft hover:bg-surface-subtle active:scale-[0.99]"
                            }`}
                          >
                            <span>{plan.trial?.enabled && plan.pricingMode === "fixed" ? "Start free trial" : "Get started"}</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        )}
                        {plan.trial?.enabled && plan.pricingMode === "fixed" && (
                          <p className="text-center text-[11px] font-semibold text-success-fg-700 mt-2">
                            {plan.trial.durationDays}-day free trial
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* ─────────────────────────────────────────────────────────────
              5. COMPARISON TABLE ("Compare all features" / "Templates")
              ───────────────────────────────────────────────────────────── */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <h2
                className="text-2xl sm:text-3xl font-extrabold text-fg tracking-tight"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                {comparisonTab === "templates" ? "Compare included templates" : "Compare all features"}
              </h2>
              <p className="text-xs sm:text-sm text-fg-muted">
                {comparisonTab === "templates"
                  ? `Pre-built workflows, forms, and templates included in ${activeProduct?.name} for ${selectedSubIndustry}.`
                  : `Detailed breakdown of every capability included in ${activeProduct?.name}.`}
              </p>

              <div className="inline-flex items-center p-1 bg-surface border border-line rounded-full shadow-2xs">
                <button
                  type="button"
                  onClick={() => setComparisonTab("features")}
                  className={`px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    comparisonTab === "features"
                      ? "bg-emphasis-soft-alt5 text-fg-on-emphasis shadow-sm"
                      : "text-fg-tertiary hover:text-fg"
                  }`}
                >
                  Features
                </button>
                <button
                  type="button"
                  onClick={() => setComparisonTab("templates")}
                  className={`px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    comparisonTab === "templates"
                      ? "bg-emphasis-soft-alt5 text-fg-on-emphasis shadow-sm"
                      : "text-fg-tertiary hover:text-fg"
                  }`}
                >
                  Templates
                </button>
              </div>
            </div>

            {/* Responsive Table Container with internal scroll */}
            <div className="bg-surface rounded-3xl border border-line/90 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[640px]">
                  {/* Sticky Header with Tier names and prices */}
                  <thead className="sticky top-0 bg-surface z-20 border-b border-line">
                    <tr>
                      <th className="py-4 px-6 text-sm font-bold text-fg-soft w-1/3">
                        {comparisonTab === "templates" ? "Templates" : "Features"}
                      </th>
                      {activeProduct?.plans.map((p) => {
                        const isPop = p.isPopular;
                        const price = billingCycle === "yearly" ? p.discountedMonthlyPrice : p.monthlyPrice;
                        return (
                          <th
                            key={p.id}
                            className={`py-4 px-6 text-center ${
                              isPop ? "bg-primary-50/40" : ""
                            }`}
                          >
                            <div className="text-sm font-bold text-fg">{p.tier}</div>
                            <div className="text-xs text-fg-muted mt-0.5">
                              {p.tier.toLowerCase() === "custom" || p.tier.toLowerCase() === "enterprise"
                                ? "Custom"
                                : `${p.currencySymbol || "₹"}${price.toLocaleString()}/mo`}
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>

                  <tbody>
                    {comparisonGroups.map((group, gIdx) => (
                      <React.Fragment key={gIdx}>
                        {/* Dark Section Header Bar */}
                        <tr className="bg-emphasis-soft-alt5 text-fg-on-emphasis">
                          <td
                            colSpan={1 + (activeProduct?.plans.length || 3)}
                            className="py-2.5 px-6 text-xs font-bold uppercase tracking-wider"
                            style={{ fontFamily: "'Outfit', sans-serif" }}
                          >
                            {group.groupName}
                          </td>
                        </tr>

                        {/* Feature Rows */}
                        {group.features.map((feat, fIdx) => (
                          <tr
                            key={fIdx}
                            className="border-b border-line-subtle hover:bg-surface-subtle/60 transition-colors"
                          >
                            <td className="py-3.5 px-6 text-xs sm:text-[13px] text-fg-soft font-medium">
                              {feat.name}
                            </td>
                            {activeProduct?.plans.map((p) => {
                              const val = feat.tierValues[p.tier];
                              const isPop = p.isPopular;
                              return (
                                <td
                                  key={p.id}
                                  className={`py-3.5 px-6 text-center text-xs sm:text-[13px] ${
                                    isPop ? "bg-primary-50/30" : ""
                                  }`}
                                >
                                  {typeof val === "boolean" ? (
                                    val ? (
                                      <div className="flex items-center justify-center">
                                        <div className="w-5 h-5 rounded-full bg-success-50 text-success-fg-600 flex items-center justify-center">
                                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="flex items-center justify-center">
                                        <Minus className="w-4 h-4 text-fg-faint" />
                                      </div>
                                    )
                                  ) : (
                                    <span className="font-semibold text-fg-soft">
                                      {val || "—"}
                                    </span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* ─────────────────────────────────────────────────────────────
              6. CREDIT SYSTEM: "How credits work" & "Top-up credit packs"
              ───────────────────────────────────────────────────────────── */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <h2
                className="text-2xl sm:text-3xl font-extrabold text-fg tracking-tight"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                Simple, transparent credit system
              </h2>
              <p className="text-xs sm:text-sm text-fg-muted">
                Credits are only deducted for actual work performed. Unused top-up credits never expire.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
              {/* Left: How credits work */}
              <div className="bg-surface rounded-3xl p-6 sm:p-8 border border-line/90 shadow-sm space-y-5">
                <div className="flex items-center gap-2.5 pb-2 border-b border-line-subtle">
                  <div className="w-9 h-9 rounded-xl bg-primary-50 text-brand-fg flex items-center justify-center">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-fg">How credits work</h3>
                    <p className="text-xs text-fg-subtle">Fixed rate per operation</p>
                  </div>
                </div>

                <div className="divide-y divide-line-subtle">
                  {pricingData?.creditActions.map((act) => (
                    <div key={act.id} className="py-3 flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-fg-secondary font-medium">{act.name}</span>
                      <span className="font-bold text-fg px-2.5 py-1 bg-surface-muted rounded-lg">
                        {act.creditsDeducted} {act.creditsDeducted === 1 ? "credit" : "credits"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Top-up credit packs (Display only, no buy buttons) */}
              <div className="bg-surface rounded-3xl p-6 sm:p-8 border border-line/90 shadow-sm space-y-5">
                <div className="flex items-center gap-2.5 pb-2 border-b border-line-subtle">
                  <div className="w-9 h-9 rounded-xl bg-warning-50 text-warning-fg-600 flex items-center justify-center">
                    <Coins className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-fg">Top-up credit packs</h3>
                    <p className="text-xs text-fg-subtle">Available in your billing portal anytime</p>
                  </div>
                </div>

                <div className="divide-y divide-line-subtle">
                  {pricingData?.topUpPacks.map((pack) => (
                    <div key={pack.id} className="py-3 flex items-center justify-between text-xs sm:text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-fg">
                          {pack.credits.toLocaleString()} credits
                        </span>
                        {pack.badge && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-warning-50 text-warning-fg-700 border border-warning-200">
                            {pack.badge}
                          </span>
                        )}
                      </div>
                      <div className="text-right">
                        <span className="font-extrabold text-fg">
                          ₹{pack.price.toLocaleString()}
                        </span>
                        <span className="text-[11px] text-fg-subtle ml-1.5">
                          (₹{pack.costPerCredit.toFixed(2)}/credit)
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* ─────────────────────────────────────────────────────────────
              7. FAQ ACCORDION (6 Questions)
              ───────────────────────────────────────────────────────────── */}
          <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="text-center space-y-2">
              <h2
                className="text-2xl sm:text-3xl font-extrabold text-fg tracking-tight"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                Frequently asked questions
              </h2>
              <p className="text-xs sm:text-sm text-fg-muted">
                Everything you need to know about plans, billing and credits.
              </p>
            </div>

            <div className="space-y-3">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = expandedFaqIndex === idx;
                return (
                  <div
                    key={idx}
                    className="bg-surface rounded-2xl border border-line overflow-hidden transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedFaqIndex(isOpen ? null : idx)}
                      className="w-full p-5 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-surface-subtle/50 transition-colors"
                    >
                      <span className="text-sm sm:text-base font-bold text-fg">
                        {item.question}
                      </span>
                      <ChevronDown
                        className={`w-5 h-5 text-fg-subtle transform transition-transform duration-200 shrink-0 ${
                          isOpen ? "rotate-180 text-fg-secondary" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5 text-xs sm:text-sm text-fg-tertiary leading-relaxed border-t border-line-subtle pt-3">
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* ─────────────────────────────────────────────────────────────
              8. CLOSING CTA BAND
              ───────────────────────────────────────────────────────────── */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div
              className="rounded-3xl p-8 sm:p-14 text-center text-fg-on-emphasis relative overflow-hidden shadow-xl"
              style={{
                background: "linear-gradient(135deg, #0F172A 0%, #182230 60%, #1E293B 100%)",
              }}
            >
              <div className="max-w-2xl mx-auto space-y-4 relative z-10">
                <h2
                  className="text-2xl sm:text-4xl font-extrabold tracking-tight"
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                >
                  Ready to transform your practice?
                </h2>
                <p className="text-xs sm:text-sm text-fg-faint leading-relaxed">
                  Join healthcare clinics saving hours every week with automated AI reception, dictation, and workflows.
                </p>
                <div className="pt-4">
                  <button
                    type="button"
                    onClick={handleScrollToPlans}
                    className="px-8 py-3.5 bg-brand hover:bg-primary-600-alt active:scale-[0.98] text-fg-on-emphasis text-xs sm:text-sm font-bold rounded-full shadow-lg shadow-primary-500/25 transition-all cursor-pointer inline-flex items-center gap-2"
                  >
                    <span>Get started</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* ─────────────────────────────────────────────────────────────
          9. FOOTER
          ───────────────────────────────────────────────────────────── */}
      <footer className="border-t border-line bg-surface py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-fg-muted">
          <div className="flex items-center gap-3">
            <img
              src={logo}
              alt="MantraAssist"
              className="h-6 w-auto"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
            <span>© 2026 MantraAssist. All rights reserved.</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hover:text-fg-soft transition-colors">
              Sign in
            </Link>
            <Link to="/signup" className="hover:text-fg-soft transition-colors">
              Sign up
            </Link>
          </div>
        </div>
      </footer>

      <UpgradeFeatureDrawer
        gate={
          featureDetailDrawer
            ? {
                allowed: false,
                moduleId: featureDetailDrawer.moduleId,
                moduleName: featureDetailDrawer.label,
              }
            : null
        }
        featureLabel={featureDetailDrawer?.label}
        showUpgradeBanner={false}
        onClose={() => setFeatureDetailDrawer(null)}
        onExplorePlans={() => {}}
      />
    </div>
  );
}
