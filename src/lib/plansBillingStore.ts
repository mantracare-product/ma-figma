/**
 * plansBillingStore.ts
 * Path: src/lib/plansBillingStore.ts
 *
 * Single Source of Truth for Plans, Credit Packages, and Workspace Subscriptions.
 * Admin manages creation, editing, and activation.
 * MantraAssist reads from here and applies Scope-Based Visibility rules.
 */

import type { ScopingRule } from "../app/context/FieldRegistryContext";
import { formatCategoryWithPrefix } from "./planRecommendation";
import { recordWorkspaceBillingFromPlan } from "./ordersBillingStore";
import {
  DEFAULT_TRIAL,
  computeYearlyCredits,
  getPricingMode,
  normalizeTier,
  normalizeTrial,
  type PlanTrial,
  type PricingMode,
} from "./planRules";
import { buildModuleTree, computeEffective, fromLegacy, toLegacyOutput, type ModuleAccessMap } from "./planModuleTree";
import { getStoredFeatureCategories, getStoredCatalogNodes } from "./featureUpgradeCmsStore";
import {
  cancelLifecycle,
  decideLifecycleDue,
  markProcessed,
  pauseLifecycle,
  reactivateLifecycle,
  resumeLifecycle,
  shouldSendResumeReminder,
  type PlanLifecycle,
} from "./planLifecycle";
import { recordAuditLog } from "./auditLogsStore";
import {
  applyTrialEnd,
  buildTrialState,
  canStartTrial,
  decideTrialEnd,
  shouldSendReminder,
  type TrialState,
} from "./planTrialLifecycle";

export type PlanTier =
  | "Free Trial"
  | "Starter"
  | "Growth"
  | "Enterprise"
  | "Free"
  | "Scale"
  | "Professional"
  | "Custom";

export const PLAN_TIER_ORDER: PlanTier[] = [
  "Free",
  "Starter",
  "Growth",
  "Enterprise",
];

export function isFreeTrialTier(tier?: string | null): boolean {
  const t = (tier || "").trim().toLowerCase();
  return t === "free trial" || t === "free";
}

export function isEnterpriseTier(tier?: string | null): boolean {
  const t = (tier || "").trim().toLowerCase();
  return t === "enterprise" || t === "custom";
}

export interface CountryPricing {
  country: string;
  currency: string;
  currencySymbol: string;
  monthlyPrice: number;
  yearlyPrice: number;
  isDefault?: boolean;
}

export interface EnterpriseCustomPricing {
  displayText: string;
  startingFromNote?: string;
  ctaLabel: string;
  ctaDestination: string;
  whatsIncludedBlurb?: string;
  country?: string;
  currency?: string;
  currencySymbol?: string;
  monthlyPrice?: number;
  yearlyPrice?: number;
}

export function ensureDefaultCountryRow(rows: CountryPricing[]): {
  rows: CountryPricing[];
  chosenCountry?: string;
} {
  if (!rows || rows.length === 0) return { rows: [] };
  const existingDefaultIdx = rows.findIndex((r) => Boolean(r.isDefault));
  if (existingDefaultIdx >= 0) {
    return {
      rows: rows.map((r, i) => ({ ...r, isDefault: i === existingDefaultIdx })),
    };
  }
  const usIdx = rows.findIndex((r) => r.country.toLowerCase().includes("united states") || r.currency === "USD");
  const inIdx = rows.findIndex((r) => r.country.toLowerCase().includes("india") || r.currency === "INR");
  const chosenIdx = usIdx >= 0 ? usIdx : inIdx >= 0 ? inIdx : 0;
  return {
    rows: rows.map((r, i) => ({ ...r, isDefault: i === chosenIdx })),
    chosenCountry: rows[chosenIdx]?.country,
  };
}

export function resolveCountryPricing(
  countryPricing: CountryPricing[] | undefined,
  targetCountry?: string,
  targetCurrency?: string
): CountryPricing {
  const rows = countryPricing && countryPricing.length > 0 ? countryPricing : DEFAULT_COUNTRY_PRICING;
  if (targetCountry) {
    const normCountry = targetCountry.trim().toLowerCase();
    const byCountry = rows.find((cp) => cp.country.trim().toLowerCase() === normCountry);
    if (byCountry) return byCountry;
  }
  if (targetCurrency) {
    const normCurr = targetCurrency.trim().toUpperCase();
    const byCurr = rows.find((cp) => cp.currency.trim().toUpperCase() === normCurr);
    if (byCurr) return byCurr;
  }
  return rows.find((cp) => Boolean(cp.isDefault)) || rows[0] || DEFAULT_COUNTRY_PRICING[0];
}

export type PlanTemplateType =
  | "process"
  | "workflow"
  | "automation"
  | "chat_agent"
  | "webform"
  | "document"
  | "product_service"
  | "task"
  | "resource"
  | "knowledge_base"
  | "sections_fields"
  | "roles_permissions";

export interface PlanLinkedTemplate {
  id: string;
  type: PlanTemplateType;
  name: string;
  industry: string;
  category?: string;
  service?: string;
}

export const PLAN_CATEGORIES = [
  "AI Receptionist",
  "CRM",
  "EHR",
  "RCM",
  "AI Scribe",
] as const;

export type PlanCategory = (typeof PLAN_CATEGORIES)[number] | "AI EHR" | "AI RCM" | string;

export interface AdminPlanCategory {
  id: string;
  name: string;
  description?: string;
  industryCategory: string;
  scopingRules?: ScopingRule[];
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export const PLAN_CATEGORIES_STORAGE_KEY = "mantra_admin_plan_categories_v2";

export const INITIAL_PLAN_CATEGORIES: AdminPlanCategory[] = [
  // Healthcare: AI Receptionist, CRM, EHR, RCM
  {
    id: "pcat-hc-receptionist",
    name: "AI Receptionist",
    description: "24/7 AI-powered voice receptionist, patient triage, and appointment scheduling.",
    industryCategory: "Healthcare",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "pcat-hc-crm",
    name: "CRM",
    description: "Patient relationship management, smart intake lists, and multi-channel follow-ups.",
    industryCategory: "Healthcare",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "pcat-hc-ehr",
    name: "EHR",
    description: "Electronic Health Records, patient charting, AI Scribe, and clinical documentation.",
    industryCategory: "Healthcare",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "pcat-hc-rcm",
    name: "RCM",
    description: "Revenue Cycle Management, electronic claims submission, and billing automation.",
    industryCategory: "Healthcare",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  // Automobile
  {
    id: "pcat-auto-receptionist",
    name: "AI Receptionist",
    description: "24/7 service bay call answering, test-drive booking, and customer updates.",
    industryCategory: "Automobile",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "pcat-auto-crm",
    name: "CRM",
    description: "Vehicle owner CRM, service reminders, and dealership deal pipelines.",
    industryCategory: "Automobile",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  // Coaching & Advisory
  {
    id: "pcat-coach-receptionist",
    name: "AI Receptionist",
    description: "Automated client inquiry handling and discovery call scheduling.",
    industryCategory: "Coaching & Advisory",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "pcat-coach-crm",
    name: "CRM",
    description: "Client engagement, session tracking, and advisory pipelines.",
    industryCategory: "Coaching & Advisory",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  // Household Care
  {
    id: "pcat-home-receptionist",
    name: "AI Receptionist",
    description: "24/7 dispatch call answering, instant quotes, and home visit booking.",
    industryCategory: "Household Care",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "pcat-home-crm",
    name: "CRM",
    description: "Homeowner CRM, recurring service scheduling, and follow-up automation.",
    industryCategory: "Household Care",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  // IT/Tech
  {
    id: "pcat-tech-receptionist",
    name: "AI Receptionist",
    description: "Inbound prospect qualification, support triage, and demo booking.",
    industryCategory: "IT/Tech",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "pcat-tech-crm",
    name: "CRM",
    description: "B2B sales pipeline, client onboarding, and account management.",
    industryCategory: "IT/Tech",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  // Real Estate
  {
    id: "pcat-re-receptionist",
    name: "AI Receptionist",
    description: "24/7 property inquiry answering, tour booking, and lead capture.",
    industryCategory: "Real Estate",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "pcat-re-crm",
    name: "CRM",
    description: "Buyer & seller CRM, property deal pipelines, and automated follow-ups.",
    industryCategory: "Real Estate",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  // Wellness & Lifestyle
  {
    id: "pcat-well-receptionist",
    name: "AI Receptionist",
    description: "24/7 studio call answering, class booking, and client inquiries.",
    industryCategory: "Wellness & Lifestyle",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "pcat-well-crm",
    name: "CRM",
    description: "Member CRM, retention workflows, and session reminders.",
    industryCategory: "Wellness & Lifestyle",
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

export function isCategoryMatch(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  const la = a.trim().toLowerCase();
  const lb = b.trim().toLowerCase();
  if (la === lb) return true;
  if ((la.includes("ehr") || la === "ai ehr") && (lb.includes("ehr") || lb === "ai ehr")) return true;
  if ((la.includes("rcm") || la === "ai rcm") && (lb.includes("rcm") || lb === "ai rcm")) return true;
  if ((la.includes("scribe") || la === "ai scribe") && (lb.includes("scribe") || lb === "ai scribe")) return true;
  if ((la.includes("reception") || la === "ai receptionist") && (lb.includes("reception") || lb === "ai receptionist")) return true;
  return false;
}

export interface IndustryPlan {
  id: string;
  name: string;
  category?: PlanCategory | string;
  tier: PlanTier;
  industryCategory?: string; // Selected Admin Industry Category (e.g. "Healthcare", "Automobile", "All")
  industry?: string; // Primary/legacy industry (e.g. "Ophthalmologist", "All")
  industries?: string[]; // Multiple assigned industries (e.g. ["Ophthalmologist", "Cardiologist"])
  targetCategory: string; // Kept for compatibility with existing callers
  service?: string; // Optional service filter/association within the industry
  trialDurationDays?: number; // Legacy: duration in days for the old Free Trial tier
  pricingMode?: PricingMode; // Derived from tier: fixed | free | custom
  trial?: PlanTrial; // Free-trial configuration (Starter/Growth only)
  moduleAccess?: ModuleAccessMap; // Raw tri-state (yes/no/inherit) per module-tree node
  featureCountryScope?: Record<string, string[]>; // Per-module/feature country scope (empty or ["All"] = All countries)
  organizationId?: string; // Assigned organization ID for Enterprise plans
  organizationName?: string; // Assigned organization name for Enterprise plans
  isHiddenFromPublicPricing?: boolean; // True for Free Trial (one-time allocation, hidden from public plans)
  scopingRules?: ScopingRule[];
  description: string;
  includedSeats?: number;
  monthlyCredits: number;
  yearlyCredits: number;
  isActive: boolean;
  isPopular: boolean;
  isInternalStaffOnly: boolean;
  features: string[];
  modules?: string[];
  moduleFeatures?: Record<string, string[]>;
  linkedTemplates?: PlanLinkedTemplate[];
  linkedProcessTemplates: string[];
  countryPricing: CountryPricing[];
  customPricing?: EnterpriseCustomPricing;
  createdAt: string;
  updatedAt: string;
}

export interface CountryPackagePrice {
  country: string;
  currency: string;
  currencySymbol: string;
  price: number;
}

export interface CreditPackage {
  id: string;
  name: string;
  credits: number;
  pricePerCredit: number;
  totalPrice: number;
  country: string;
  currency: string;
  currencySymbol: string;
  isActive: boolean;
  isInternalStaffOnly: boolean;
  targetCategory?: string; // Optional: "Global" or industry
  badge?: string; // e.g. "Popular", "Best Value"
  countryPricing?: CountryPackagePrice[]; // Multi-currency localized pricing
  createdAt: string;
}

export interface TeamMemberPack {
  id: string;
  name: string;
  members: number;
  totalPrice: number;
  currencySymbol: string;
  country?: string;
  badge?: string;
  isActive: boolean;
  countryPricing?: CountryPackagePrice[]; // Multi-currency localized pricing
  createdAt: string;
}

export interface GlobalBillingSettings {
  defaultPricePerCredit: number; // FR-5: Base price per credit for custom credit amounts
  defaultPricePerExtraMember: number; // FR-8: Base price per extra team member
  currencySymbol: string;
}

export interface CreditAction {
  id: string;
  name: string;
  unitLabel: string; // e.g. "per minute", "per message", "per execution"
  creditsDeducted: number;
  linkedFeature:
    | "Calls"
    | "Outbound Calls"
    | "Inbound Calls"
    | "SMS"
    | "AI SMS"
    | "Email"
    | "Email AI Replies"
    | "WhatsApp AI Replies"
    | "Website AI Replies"
    | "Workflows"
    | "Workflow Automations"
    | "AI Scribe"
    | "Phone Numbers";
  description?: string;
}

export interface CreditDeductionLog {
  id: string;
  workspaceId: string;
  actionId: string;
  actionName: string;
  linkedFeature:
    | "Calls"
    | "Outbound Calls"
    | "Inbound Calls"
    | "SMS"
    | "AI SMS"
    | "Email"
    | "Email AI Replies"
    | "WhatsApp AI Replies"
    | "Website AI Replies"
    | "Workflows"
    | "Workflow Automations"
    | "AI Scribe"
    | "Phone Numbers";
  units: number;
  creditsDeducted: number;
  timestamp: string;
  teamMember?: string;
  details?: string;
}

export interface ActivePlanItem {
  planId: string;
  planName: string;
  category: PlanCategory | string;
  tier: PlanTier;
  billingCycle: "monthly" | "yearly";
  amount: number;
  currency: string;
  currencySymbol: string;
  includedSeats?: number;
  monthlyCredits?: number;
  yearlyCredits?: number;
}

export interface WorkspaceSubscription {
  workspaceId: string;
  planId: string;
  planName: string;
  tier: PlanTier;
  billingCycle: "monthly" | "yearly";
  amount: number;
  currency: string;
  currencySymbol: string;
  status: "Active" | "Past Due" | "Canceled" | "Trial" | "Inactive" | "Unassigned" | "Paused";
  nextRenewalDate: string;
  startDate: string;
  trialDurationDays?: number;
  trialEndsDate?: string;
  lifecycle?: PlanLifecycle & { resumeReminderSentAt?: string }; // pause / cancel-at-period-end state
  trialState?: TrialState; // Plan free-trial lifecycle (status stays "Trial" while trialing)
  trialsUsed?: string[]; // Plan ids this org has already trialed (one trial per plan)
  userCount: number; // Total active users
  activePlans?: ActivePlanItem[]; // Multi-category subscription: 1 active plan per category (AI Receptionist, AI Scribe, EHR, RCM)
  includedSeats?: number; // FR-1, FR-11: Seats from plan
  extraSeatsPurchased?: number; // FR-9: Additional seats purchased via packs or custom
  planCredits?: number; // Renewed monthly with plan
  addonCredits?: number; // Permanent add-on credits from topups/packs
  totalCredits: number; // planCredits + addonCredits
  creditsUsed: number; // Total consumed in cycle
  creditsRemaining: number;
  lastCreditTopupDate?: string;
  recentPackages?: Array<{
    packageId: string;
    packageName: string;
    credits: number;
    amount: number;
    currencySymbol: string;
    purchasedAt: string;
  }>;
  recentMemberPacks?: Array<{
    packId: string;
    packName: string;
    members: number;
    amount: number;
    currencySymbol: string;
    purchasedAt: string;
  }>;
}

export interface CartItem {
  id: string;
  type: "plan" | "credit_pack" | "custom_credits" | "team_pack" | "custom_seats";
  title: string;
  subtitle?: string;
  category?: PlanCategory | string;
  planId?: string;
  planTier?: PlanTier;
  billingCycle?: "monthly" | "yearly";
  credits?: number;
  members?: number;
  price: number;
  currencySymbol: string;
  currency: string;
}

export const CART_STORAGE_KEY = "mantra_billing_cart_v2";
export const CART_CHANGED_EVENT = "mantra_cart_changed";
export const PLANS_STORAGE_KEY = "mantra_admin_industry_plans_v8";
export const CREDIT_PACKAGES_STORAGE_KEY = "mantra_admin_credit_packages_v2";
export const TEAM_MEMBER_PACKS_STORAGE_KEY = "mantra_admin_team_member_packs_v1";
export const GLOBAL_BILLING_SETTINGS_KEY = "mantra_global_billing_settings_v1";
export const CREDIT_ACTIONS_STORAGE_KEY = "mantra_admin_credit_actions_v1";
export const CREDIT_DEDUCTION_LOGS_KEY = "mantra_credit_deduction_logs_v3";
export const SUBSCRIPTIONS_STORAGE_KEY = "mantra_workspace_subscriptions_v2";
export const PLANS_BILLING_CHANGED_EVENT = "mantra_plans_billing_changed";

export const SUPPORTED_COUNTRIES = [
  { country: "United States", currency: "USD", symbol: "$" },
  { country: "India", currency: "INR", symbol: "₹" },
  { country: "United Kingdom", currency: "GBP", symbol: "£" },
  { country: "Canada", currency: "CAD", symbol: "C$" },
  { country: "Australia", currency: "AUD", symbol: "A$" },
  { country: "Germany", currency: "EUR", symbol: "€" },
  { country: "France", currency: "EUR", symbol: "€" },
  { country: "United Arab Emirates", currency: "AED", symbol: "AED " },
  { country: "Singapore", currency: "SGD", symbol: "S$" },
];

export const DEFAULT_COUNTRY_PRICING: CountryPricing[] = [
  { country: "United States", currency: "USD", currencySymbol: "$", monthlyPrice: 49, yearlyPrice: 470, isDefault: true },
  { country: "India", currency: "INR", currencySymbol: "₹", monthlyPrice: 3999, yearlyPrice: 38390 },
  { country: "United Kingdom", currency: "GBP", currencySymbol: "£", monthlyPrice: 39, yearlyPrice: 375 },
  { country: "Canada", currency: "CAD", currencySymbol: "C$", monthlyPrice: 65, yearlyPrice: 624 },
  { country: "Australia", currency: "AUD", currencySymbol: "A$", monthlyPrice: 75, yearlyPrice: 720 },
  { country: "Germany", currency: "EUR", currencySymbol: "€", monthlyPrice: 45, yearlyPrice: 432 },
];

export function getDefaultPackageCountryPricing(baseUSDPrice: number): CountryPackagePrice[] {
  const roundedUSD = Math.round(baseUSDPrice);
  return [
    { country: "United States", currency: "USD", currencySymbol: "$", price: roundedUSD },
    { country: "India", currency: "INR", currencySymbol: "₹", price: Math.round(baseUSDPrice * 80) },
    { country: "United Kingdom", currency: "GBP", currencySymbol: "£", price: Math.max(1, Math.round(baseUSDPrice * 0.8)) },
    { country: "Canada", currency: "CAD", currencySymbol: "C$", price: Math.round(baseUSDPrice * 1.35) },
    { country: "Australia", currency: "AUD", currencySymbol: "A$", price: Math.round(baseUSDPrice * 1.5) },
    { country: "Germany", currency: "EUR", currencySymbol: "€", price: Math.max(1, Math.round(baseUSDPrice * 0.92)) },
  ];
}

export function getPackageLocalizedPrice(
  pkg: { totalPrice: number; currencySymbol?: string; countryPricing?: CountryPackagePrice[] },
  targetCountry?: string,
  targetCurrency?: string
): { price: number; currencySymbol: string; currency: string } {
  if (pkg.countryPricing && pkg.countryPricing.length > 0) {
    if (targetCountry) {
      const match = pkg.countryPricing.find((cp) => cp.country.toLowerCase() === targetCountry.toLowerCase());
      if (match) {
        return { price: match.price, currencySymbol: match.currencySymbol, currency: match.currency };
      }
    }
    if (targetCurrency) {
      const matchCurr = pkg.countryPricing.find((cp) => cp.currency.toLowerCase() === targetCurrency.toLowerCase());
      if (matchCurr) {
        return { price: matchCurr.price, currencySymbol: matchCurr.currencySymbol, currency: matchCurr.currency };
      }
    }
    const defaultCP = pkg.countryPricing[0];
    return { price: defaultCP.price, currencySymbol: defaultCP.currencySymbol, currency: defaultCP.currency };
  }
  return { price: pkg.totalPrice, currencySymbol: pkg.currencySymbol || "$", currency: "USD" };
}

function makeCountryPricing(usdMonthly: number, inrMonthly: number): CountryPricing[] {
  return [
    { country: "United States", currency: "USD", currencySymbol: "$", monthlyPrice: usdMonthly, yearlyPrice: Math.round(usdMonthly * 12 * 0.8), isDefault: true },
    { country: "India", currency: "INR", currencySymbol: "₹", monthlyPrice: inrMonthly, yearlyPrice: Math.round(inrMonthly * 12 * 0.8) },
    { country: "United Kingdom", currency: "GBP", currencySymbol: "£", monthlyPrice: Math.round(usdMonthly * 0.8), yearlyPrice: Math.round(usdMonthly * 0.8 * 12 * 0.8) },
    { country: "Canada", currency: "CAD", currencySymbol: "C$", monthlyPrice: Math.round(usdMonthly * 1.35), yearlyPrice: Math.round(usdMonthly * 1.35 * 12 * 0.8) },
    { country: "Australia", currency: "AUD", currencySymbol: "A$", monthlyPrice: Math.round(usdMonthly * 1.5), yearlyPrice: Math.round(usdMonthly * 1.5 * 12 * 0.8) },
    { country: "Germany", currency: "EUR", currencySymbol: "€", monthlyPrice: Math.round(usdMonthly * 0.92), yearlyPrice: Math.round(usdMonthly * 0.92 * 12 * 0.8) },
  ];
}

function buildInitialIndustryPlans(): IndustryPlan[] {
  const plans: IndustryPlan[] = [
    {
      id: "plan-free-trial",
      name: "Free Plan",
      category: "",
      tier: "Free",
      industryCategory: "All",
      targetCategory: "Global",
      trialDurationDays: 14,
      isHiddenFromPublicPricing: false,
      description: "Get started for free with core contacts and appointments.",
      includedSeats: 2,
      monthlyCredits: 500,
      yearlyCredits: 0,
      isActive: true,
      isPopular: false,
      isInternalStaffOnly: false,
      features: [
        "14-day trial duration",
        "2 team members included",
        "500 Trial Credits",
        "Contacts & CRM basics",
        "Appointments & Booking",
      ],
      modules: ["clients", "appointments"],
      moduleFeatures: {
        clients: ["Contact Management & History"],
        appointments: ["Online Booking Widget"],
      },
      linkedTemplates: [],
      linkedProcessTemplates: [],
      countryPricing: makeCountryPricing(0, 0),
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
  ];

  const CATEGORY_MODULES: Record<string, { starter: string[]; growth: string[]; starterFeatures: string[]; growthFeatures: string[] }> = {
    "AI Receptionist": {
      starter: ["clients", "appointments", "telephony"],
      growth: ["clients", "appointments", "telephony", "messaging", "workflows"],
      starterFeatures: ["24/7 AI Voice Answering Agent", "Appointment Booking & Triage", "Calls & Recordings"],
      growthFeatures: ["24/7 AI Voice Answering Agent", "Inbound & Outbound Calling", "Multi-Channel Messaging", "Workflows & Automations", "Priority Escalation Routing"],
    },
    "CRM": {
      starter: ["clients", "appointments", "messaging"],
      growth: ["clients", "appointments", "messaging", "workflows", "documents"],
      starterFeatures: ["Contact Management & History", "Two-Way SMS & Email Inbox", "Appointment Reminders"],
      growthFeatures: ["Contact Management & Smart Lists", "WhatsApp & Multi-Channel Inbox", "Visual Workflow Builder", "Fillable Documents & Web Forms"],
    },
    "EHR": {
      starter: ["clients", "appointments", "documents", "scribe"],
      growth: ["clients", "appointments", "documents", "scribe", "messaging", "workflows"],
      starterFeatures: ["Electronic Health Records", "AI Scribe SOAP Notes", "Patient Registration Web Forms"],
      growthFeatures: ["Full Clinical EHR Suite", "AI Scribe & ICD-10 Coding", "E-Signature & Document Vault", "Automated Patient Follow-ups"],
    },
    "RCM": {
      starter: ["clients", "appointments", "billing"],
      growth: ["clients", "appointments", "billing", "documents", "workflows"],
      starterFeatures: ["Digital Invoicing & Receipts", "Payment Links", "Financial Transaction Logs"],
      growthFeatures: ["Full Revenue Cycle Suite", "Insurance Claim Filing (CMS 1500)", "Automated Payment Reminders", "Billing Workflows & Reports"],
    },
  };

  for (const cat of INITIAL_PLAN_CATEGORIES) {
    const indSlug = cat.industryCategory.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const catSlug = cat.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const cfg = CATEGORY_MODULES[cat.name] || CATEGORY_MODULES["CRM"];

    plans.push(
      {
        id: `plan-${indSlug}-${catSlug}-starter`,
        name: `${cat.industryCategory} ${cat.name} Starter`,
        category: cat.name,
        tier: "Starter",
        industryCategory: cat.industryCategory,
        targetCategory: cat.industryCategory,
        description: `Essential ${cat.name} tools tailored for ${cat.industryCategory} teams.`,
        includedSeats: 3,
        monthlyCredits: 1200,
        yearlyCredits: 14400,
        isActive: true,
        isPopular: false,
        isInternalStaffOnly: false,
        features: ["Up to 3 team members", "1,200 credits / mo", ...cfg.starterFeatures],
        modules: cfg.starter,
        moduleFeatures: {},
        linkedTemplates: [],
        linkedProcessTemplates: [],
        countryPricing: makeCountryPricing(49, 3999),
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
      {
        id: `plan-${indSlug}-${catSlug}-growth`,
        name: `${cat.industryCategory} ${cat.name} Growth`,
        category: cat.name,
        tier: "Growth",
        industryCategory: cat.industryCategory,
        targetCategory: cat.industryCategory,
        description: `Advanced ${cat.name} automation and multi-channel workflows for growing ${cat.industryCategory} organizations.`,
        includedSeats: 8,
        monthlyCredits: 4000,
        yearlyCredits: 48000,
        isActive: true,
        isPopular: cat.name === "AI Receptionist" || cat.name === "EHR",
        isInternalStaffOnly: false,
        features: ["Up to 8 team members", "4,000 credits / mo", ...cfg.growthFeatures],
        modules: cfg.growth,
        moduleFeatures: {},
        linkedTemplates: [],
        linkedProcessTemplates: [],
        countryPricing: makeCountryPricing(99, 7999),
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      }
    );
  }

  return plans;
}

export const INITIAL_INDUSTRY_PLANS: IndustryPlan[] = buildInitialIndustryPlans();

export const INITIAL_CREDIT_PACKAGES: CreditPackage[] = [
  // ── India Top-up Packs (Item 6) ──
  {
    id: "cred-pkg-500-in",
    name: "500 Credits Booster",
    credits: 500,
    pricePerCredit: 6.0,
    totalPrice: 2999,
    country: "India",
    currency: "INR",
    currencySymbol: "₹",
    isActive: true,
    isInternalStaffOnly: false,
    badge: "Quick Top-up",
    countryPricing: [
      { country: "India", currency: "INR", currencySymbol: "₹", price: 2999 },
      { country: "United States", currency: "USD", currencySymbol: "$", price: 36 },
    ],
    createdAt: "2026-01-15T10:00:00Z",
  },
  {
    id: "cred-pkg-1000-in",
    name: "1,000 Credits Pack",
    credits: 1000,
    pricePerCredit: 5.0,
    totalPrice: 4999,
    country: "India",
    currency: "INR",
    currencySymbol: "₹",
    isActive: true,
    isInternalStaffOnly: false,
    badge: "Most Popular",
    countryPricing: [
      { country: "India", currency: "INR", currencySymbol: "₹", price: 4999 },
      { country: "United States", currency: "USD", currencySymbol: "$", price: 60 },
    ],
    createdAt: "2026-01-15T10:00:00Z",
  },
  {
    id: "cred-pkg-3000-in",
    name: "3,000 Credits Value",
    credits: 3000,
    pricePerCredit: 4.0,
    totalPrice: 11999,
    country: "India",
    currency: "INR",
    currencySymbol: "₹",
    isActive: true,
    isInternalStaffOnly: false,
    badge: "Great Value",
    countryPricing: [
      { country: "India", currency: "INR", currencySymbol: "₹", price: 11999 },
      { country: "United States", currency: "USD", currencySymbol: "$", price: 145 },
    ],
    createdAt: "2026-01-15T10:00:00Z",
  },
  {
    id: "cred-pkg-5000-in",
    name: "5,000 Credits Scale",
    credits: 5000,
    pricePerCredit: 3.6,
    totalPrice: 17999,
    country: "India",
    currency: "INR",
    currencySymbol: "₹",
    isActive: true,
    isInternalStaffOnly: false,
    badge: "Scale Pack",
    countryPricing: [
      { country: "India", currency: "INR", currencySymbol: "₹", price: 17999 },
      { country: "United States", currency: "USD", currencySymbol: "$", price: 215 },
    ],
    createdAt: "2026-01-15T10:00:00Z",
  },
  {
    id: "cred-pkg-10000-in",
    name: "10,000 Credits Enterprise",
    credits: 10000,
    pricePerCredit: 3.0,
    totalPrice: 29999,
    country: "India",
    currency: "INR",
    currencySymbol: "₹",
    isActive: true,
    isInternalStaffOnly: false,
    badge: "Best Value (Save 50%)",
    countryPricing: [
      { country: "India", currency: "INR", currencySymbol: "₹", price: 29999 },
      { country: "United States", currency: "USD", currencySymbol: "$", price: 360 },
    ],
    createdAt: "2026-01-15T10:00:00Z",
  },

  // ── Internal Package ──
  {
    id: "cred-pkg-internal-qa",
    name: "Staff QA 20,000 Free Credits",
    credits: 20000,
    pricePerCredit: 0,
    totalPrice: 0,
    country: "United States",
    currency: "USD",
    currencySymbol: "$",
    isActive: true,
    isInternalStaffOnly: true, // Hidden from customer app
    badge: "Staff Only",
    createdAt: "2026-01-01T00:00:00Z",
  },
];

export interface PlanModuleDefinition {
  id: string;
  name: string;
  industries: string[] | "all";
  features: string[];
}

export function isModuleOfferedForIndustry(
  moduleId: string,
  industry?: string | null
): boolean {
  const mod = AVAILABLE_PLAN_MODULES.find((m) => m.id === moduleId);
  if (!mod || mod.industries === "all") return true;
  if (!industry || industry.trim().toLowerCase() === "all") return true;
  const norm = industry.trim().toLowerCase();
  return mod.industries.some((ind) => ind.toLowerCase() === norm);
}

export const AVAILABLE_PLAN_MODULES: PlanModuleDefinition[] = [
  {
    id: "overview",
    name: "Overview",
    industries: "all",
    features: [],
  },
  {
    id: "clients",
    name: "Contacts",
    industries: "all",
    features: ["Import via CSV", "Import via webhook"],
  },
  {
    id: "telephony",
    name: "Call",
    industries: "all",
    features: ["Schedule call", "Import via CSV", "Add number", "Buy number"],
  },
  {
    id: "messaging",
    name: "Chats",
    industries: "all",
    features: ["Agent", "Templates", "Channels", "Settings", "New Group"],
  },
  {
    id: "process",
    name: "Process",
    industries: "all",
    features: ["Import"],
  },
  {
    id: "tasks",
    name: "Task",
    industries: "all",
    features: ["Create task"],
  },
  {
    id: "appointments",
    name: "Appointment",
    industries: "all",
    features: [],
  },
  {
    id: "scribe",
    name: "AI Scribe",
    industries: ["Healthcare", "Wellness & Lifestyle"],
    features: ["Notes Templates"],
  },
  {
    id: "services",
    name: "Product Service",
    industries: "all",
    features: [],
  },
  {
    id: "billing",
    name: "Invoice",
    industries: "all",
    features: [],
  },
  {
    id: "claims",
    name: "Insurance & Claims",
    industries: ["Healthcare", "Wellness & Lifestyle"],
    features: [],
  },
  {
    id: "reports",
    name: "Reports",
    industries: "all",
    features: [],
  },
  {
    id: "workflows",
    name: "Workflow",
    industries: "all",
    features: [],
  },
  {
    id: "automations",
    name: "Automation",
    industries: "all",
    features: [],
  },
  {
    id: "knowledge",
    name: "Knowledge Base",
    industries: "all",
    features: [],
  },
  {
    id: "documents",
    name: "Webforms",
    industries: "all",
    features: [],
  },
  {
    id: "settings",
    name: "Settings",
    industries: "all",
    features: [
      "Cliniko",
      "Healthie",
      "MantraCare",
      "Epic",
      "Athena Health",
      "Phorest",
      "Bitrix 24",
      "HubSpot",
      "Salesforce",
      "Custom API",
      "Custom Webhook",
      "Twilio",
      "Plivo",
      "VoiceLink",
      "Tata Tele",
      "Exotel",
      "Zadarma",
      "Other Provider",
      "Gmail",
      "Outlook",
      "Other (IMAP/SMTP)",
      "Twilio SMS",
      "Meta Lead Ads",
      "WhatsApp Business",
      "Add number",
      "Buy number",
    ],
  },
  {
    id: "ai-assistant",
    name: "AI Assistant",
    industries: "all",
    features: [],
  },
];

export const PLAN_AVAILABLE_TEMPLATES: PlanLinkedTemplate[] = [
  // Process Templates
  { id: "proc-1", type: "process", name: "New Leads & Intake Pipeline", industry: "All", category: "Global", service: "Lead & Intake" },
  { id: "proc-2", type: "process", name: "Standard Client Onboarding", industry: "All", category: "Global", service: "Onboarding" },
  { id: "proc-hc-claims", type: "process", name: "Treatment & Insurance Claim Journey", industry: "Ophthalmologist", category: "Healthcare", service: "Insurance & Claims" },
  { id: "proc-re-1", type: "process", name: "Property Tour & Offer Pipeline", industry: "Real Estate", category: "Real Estate", service: "Property Showing" },
  { id: "proc-it-1", type: "process", name: "Incident Triage & Engineer Dispatch", industry: "IT/Tech", category: "IT/Tech", service: "Technical Service" },
  { id: "proc-wellness-1", type: "process", name: "Class Booking & Nutrition Check-in", industry: "Wellness & Lifestyle", category: "Wellness & Lifestyle", service: "Consultation" },

  // Workflow Templates
  { id: "wf-callback", type: "workflow", name: "Instant Missed Call Auto-Callback", industry: "All", category: "Global", service: "All" },
  { id: "wf-reminder", type: "workflow", name: "24-Hour Appointment SMS Reminder", industry: "All", category: "Global", service: "Consultation" },
  { id: "wf-hc-triage", type: "workflow", name: "Emergency Patient Triage & Doctor Escalation", industry: "Cardiologist", category: "Healthcare", service: "Diagnostics" },
  { id: "wf-re-lead", type: "workflow", name: "MLS Buyer Pre-Qualification Alert", industry: "Real Estate", category: "Real Estate", service: "Property Showing" },
  { id: "wf-dunning", type: "workflow", name: "Overdue Invoice Dunning Escalation", industry: "All", category: "Global", service: "Billing & Follow-up" },

  // Document Templates
  { id: "doc-rx", type: "document", name: "Prescription & Medication Order", industry: "Ophthalmologist", category: "Healthcare", service: "Consultation" },
  { id: "doc-hipaa", type: "document", name: "HIPAA Patient Intake & Consent Form", industry: "Dental", category: "Healthcare", service: "Dental" },
  { id: "doc-broker", type: "document", name: "Residential Buyer Broker Agreement", industry: "Real Estate", category: "Real Estate", service: "Property Showing" },
  { id: "doc-nda", type: "document", name: "General Services Agreement & Mutual NDA", industry: "All", category: "Global", service: "All" },

  // Web Form Templates
  { id: "form-patient-reg", type: "webform", name: "New Patient Online Registration Form", industry: "Mental Health & Therapy", category: "Healthcare", service: "Therapy & Counseling" },
  { id: "form-showing", type: "webform", name: "Property Showing Schedule Request", industry: "Real Estate", category: "Real Estate", service: "Property Showing" },
  { id: "form-intake", type: "webform", name: "General Client Intake Questionnaire", industry: "All", category: "Global", service: "Lead & Intake" },
  { id: "form-it-ticket", type: "webform", name: "IT Support Incident Ticket Form", industry: "IT/Tech", category: "IT/Tech", service: "Technical Service" },

  // Automation Templates
  { id: "auto-followup", type: "automation", name: "No-Show Appointment Follow-up Sequence", industry: "Dental", category: "Healthcare", service: "Dental" },
  { id: "auto-welcome", type: "automation", name: "New Client Welcome & Onboarding Drip", industry: "All", category: "Global", service: "Onboarding" },

  // Chat Agent Templates
  { id: "chat-receptionist", type: "chat_agent", name: "24/7 AI Front Desk & Booking Concierge", industry: "All", category: "Global", service: "All" },
  { id: "chat-triage", type: "chat_agent", name: "Patient Symptom Intake & Triage Assistant", industry: "Mental Health & Therapy", category: "Healthcare", service: "Therapy & Counseling" },

  // Product / Services Templates
  { id: "prod-consult", type: "product_service", name: "Initial Consultation & Follow-up Catalog", industry: "Ophthalmologist", category: "Healthcare", service: "Consultation" },
  { id: "prod-packages", type: "product_service", name: "Standard Service Packages & Retainers", industry: "All", category: "Global", service: "All" },

  // Task Templates
  { id: "task-intake", type: "task", name: "New Client Verification Checklist", industry: "All", category: "Global", service: "Onboarding" },
  { id: "task-discharge", type: "task", name: "Post-Visit Discharge & Billing Review", industry: "Cardiologist", category: "Healthcare", service: "Diagnostics" },

  // Resource Templates
  { id: "res-rooms", type: "resource", name: "Consultation Rooms & Practitioner Schedules", industry: "Dental", category: "Healthcare", service: "Dental" },
  { id: "res-equipment", type: "resource", name: "Shared Equipment & Facility Calendar", industry: "All", category: "Global", service: "All" },

  // Knowledge Base Templates
  { id: "kb-faq", type: "knowledge_base", name: "Clinic Hours, Insurance & Policy FAQs", industry: "Ophthalmologist", category: "Healthcare", service: "Insurance & Claims" },
  { id: "kb-sop", type: "knowledge_base", name: "Standard Operating Procedures Handbook", industry: "All", category: "Global", service: "All" },

  // Sections/Fields Templates
  { id: "sf-clinical", type: "sections_fields", name: "Patient Demographics & Insurance Fields", industry: "Mental Health & Therapy", category: "Healthcare", service: "Insurance & Claims" },
  { id: "sf-crm", type: "sections_fields", name: "Lead Source & Deal Qualification Fields", industry: "All", category: "Global", service: "Lead & Intake" },

  // Roles & Permissions Templates
  { id: "rp-clinic", type: "roles_permissions", name: "Clinic Admin, Practitioner & Front Desk Roles", industry: "Dental", category: "Healthcare", service: "Dental" },
  { id: "rp-standard", type: "roles_permissions", name: "Owner, Manager & Staff Permission Matrix", industry: "All", category: "Global", service: "All" },
];

export const INITIAL_TEAM_MEMBER_PACKS: TeamMemberPack[] = [
  {
    id: "team-pack-2",
    name: "2 Team Members Pack",
    members: 2,
    totalPrice: 36,
    currencySymbol: "$",
    badge: "Starter Booster",
    isActive: true,
    createdAt: "2026-01-15T10:00:00Z",
  },
  {
    id: "team-pack-5",
    name: "5 Team Members Pack",
    members: 5,
    totalPrice: 90,
    currencySymbol: "$",
    badge: "Most Popular (Save 10%)",
    isActive: true,
    createdAt: "2026-01-15T10:00:00Z",
  },
  {
    id: "team-pack-10",
    name: "10 Team Members Scale",
    members: 10,
    totalPrice: 160,
    currencySymbol: "$",
    badge: "Best Value (Save 20%)",
    isActive: true,
    createdAt: "2026-01-15T10:00:00Z",
  },
  {
    id: "team-pack-25",
    name: "25 Enterprise Seats",
    members: 25,
    totalPrice: 375,
    currencySymbol: "$",
    badge: "Enterprise (Save 25%)",
    isActive: true,
    createdAt: "2026-01-15T10:00:00Z",
  },
];

export const INITIAL_GLOBAL_BILLING_SETTINGS: GlobalBillingSettings = {
  defaultPricePerCredit: 0.05, // FR-5: $0.05 per credit
  defaultPricePerExtraMember: 20, // FR-8: $20 per member per month
  currencySymbol: "$",
};

export const INITIAL_CREDIT_ACTIONS: CreditAction[] = [
  {
    id: "act-call-out",
    name: "Outbound Calls Made (per minute)",
    unitLabel: "per minute",
    creditsDeducted: 1,
    linkedFeature: "Calls",
    description: "Deducted per minute of active outbound call by AI receptionist or staff",
  },
  {
    id: "act-call-in",
    name: "Calls received (per minute)",
    unitLabel: "per minute",
    creditsDeducted: 2,
    linkedFeature: "Calls",
    description: "Deducted per minute of inbound AI voice answering and triage",
  },
  {
    id: "act-call-callback",
    name: "Missed Call Callback",
    unitLabel: "per callback",
    creditsDeducted: 3,
    linkedFeature: "Calls",
    description: "Automated instant voice dial out to recover lost missed caller",
  },
  {
    id: "act-sms-sent",
    name: "SMS Sent",
    unitLabel: "per message",
    creditsDeducted: 1,
    linkedFeature: "SMS",
    description: "Standard outgoing transactional or reminder SMS message",
  },
  {
    id: "act-email-sent",
    name: "Email Sent",
    unitLabel: "per email",
    creditsDeducted: 1,
    linkedFeature: "Email",
    description: "Appointment confirmation or document notification email",
  },
  {
    id: "act-workflow-exec",
    name: "Workflow Execution",
    unitLabel: "per execution",
    creditsDeducted: 1,
    linkedFeature: "Workflows",
    description: "Execution of an automated stage entry action or pipeline rule",
  },
  {
    id: "act-scribe-min",
    name: "AI Scribe Transcription",
    unitLabel: "per minute",
    creditsDeducted: 2,
    linkedFeature: "AI Scribe",
    description: "Real-time clinical audio transcription and SOAP note synthesis",
  },
];

export const INITIAL_CREDIT_DEDUCTION_LOGS: CreditDeductionLog[] = [
  {
    id: "deduct-1",
    workspaceId: "demo",
    actionId: "act-call-in",
    actionName: "Calls received (per minute)",
    linkedFeature: "Calls",
    units: 4,
    creditsDeducted: 8,
    timestamp: "2026-03-20T14:30:00Z",
    teamMember: "Dr. Sarah Jenkins",
    details: "4-minute inbound patient consultation intake call",
  },
  {
    id: "deduct-2",
    workspaceId: "demo",
    actionId: "act-call-out",
    actionName: "Outbound Calls Made (per minute)",
    linkedFeature: "Calls",
    units: 3,
    creditsDeducted: 3,
    timestamp: "2026-03-20T15:10:00Z",
    teamMember: "Alex Rivera",
    details: "3-minute outbound treatment plan review call",
  },
  {
    id: "deduct-3",
    workspaceId: "demo",
    actionId: "act-call-callback",
    actionName: "Missed Call Callback",
    linkedFeature: "Calls",
    units: 1,
    creditsDeducted: 3,
    timestamp: "2026-03-20T16:45:00Z",
    teamMember: "Org Admin",
    details: "Automated missed call recovery for caller +1 (415) 892-1200",
  },
  {
    id: "deduct-4",
    workspaceId: "demo",
    actionId: "act-sms-sent",
    actionName: "SMS Sent",
    linkedFeature: "SMS",
    units: 5,
    creditsDeducted: 5,
    timestamp: "2026-03-21T09:00:00Z",
    teamMember: "Elena Rostova",
    details: "5 appointment confirmation SMS notifications",
  },
  {
    id: "deduct-5",
    workspaceId: "demo",
    actionId: "act-workflow-exec",
    actionName: "Workflow Execution",
    linkedFeature: "Workflows",
    units: 2,
    creditsDeducted: 2,
    timestamp: "2026-03-21T11:20:00Z",
    teamMember: "Org Admin",
    details: "2 automated stage-entry pipeline movements",
  },
  {
    id: "deduct-6",
    workspaceId: "demo",
    actionId: "act-call-in",
    actionName: "Calls received (per minute)",
    linkedFeature: "Calls",
    units: 400,
    creditsDeducted: 800,
    timestamp: "2026-03-15T12:00:00Z",
    teamMember: "Org Admin",
    details: "Monthly cumulative AI receptionist answering (400 minutes)",
  },
  {
    id: "deduct-7",
    workspaceId: "demo",
    actionId: "act-sms-sent",
    actionName: "SMS Sent",
    linkedFeature: "SMS",
    units: 250,
    creditsDeducted: 250,
    timestamp: "2026-03-16T12:00:00Z",
    teamMember: "Elena Rostova",
    details: "Monthly cumulative two-way patient chat & reminder SMS",
  },
  {
    id: "deduct-8",
    workspaceId: "demo",
    actionId: "act-email-sent",
    actionName: "Email Sent",
    linkedFeature: "Email",
    units: 100,
    creditsDeducted: 100,
    timestamp: "2026-03-17T12:00:00Z",
    teamMember: "Dr. David Miller",
    details: "Monthly cumulative intake packet & bill emails",
  },
  {
    id: "deduct-9",
    workspaceId: "demo",
    actionId: "act-workflow-exec",
    actionName: "Workflow Execution",
    linkedFeature: "Workflows",
    units: 69,
    creditsDeducted: 69,
    timestamp: "2026-03-18T12:00:00Z",
    teamMember: "Org Admin",
    details: "Monthly cumulative automated lifecycle actions",
  },
  {
    id: "deduct-10",
    workspaceId: "demo",
    actionId: "act-inbound-ai",
    actionName: "Inbound AI Call Answering",
    linkedFeature: "Inbound Calls",
    units: 320,
    creditsDeducted: 320,
    timestamp: "2026-03-22T10:15:00Z",
    teamMember: "Org Admin",
    details: "320 minutes of inbound AI receptionist call handling",
  },
  {
    id: "deduct-11",
    workspaceId: "demo",
    actionId: "act-wa-ai-reply",
    actionName: "WhatsApp AI Agent Reply",
    linkedFeature: "WhatsApp AI Replies",
    units: 145,
    creditsDeducted: 145,
    timestamp: "2026-03-22T11:40:00Z",
    teamMember: "Alex Rivera",
    details: "145 automated WhatsApp AI & stage chatbot responses",
  },
  {
    id: "deduct-12",
    workspaceId: "demo",
    actionId: "act-web-ai-reply",
    actionName: "Website Widget AI Reply",
    linkedFeature: "Website AI Replies",
    units: 90,
    creditsDeducted: 90,
    timestamp: "2026-03-22T13:05:00Z",
    teamMember: "Org Admin",
    details: "90 website widget AI assistant patient inquiries answered",
  },
  {
    id: "deduct-13",
    workspaceId: "demo",
    actionId: "act-ai-scribe",
    actionName: "AI Scribe Transcription",
    linkedFeature: "AI Scribe",
    units: 90,
    creditsDeducted: 180,
    timestamp: "2026-03-22T15:25:00Z",
    teamMember: "Dr. Sarah Jenkins",
    details: "90 minutes of clinical consultation audio transcription",
  },
  {
    id: "deduct-14",
    workspaceId: "demo",
    actionId: "act-phone-number",
    actionName: "Phone Number Monthly Rental",
    linkedFeature: "Phone Numbers",
    units: 3,
    creditsDeducted: 45,
    timestamp: "2026-03-22T16:00:00Z",
    teamMember: "Dr. David Miller",
    details: "3 active workspace telephony numbers renewed",
  },
];

export const INITIAL_WORKSPACE_SUBSCRIPTIONS: Record<string, WorkspaceSubscription> = {};

// ── GETTERS & SETTERS ──

// ── DEMO WORKSPACE: permanent Enterprise plan with every module unlocked ──
export const DEMO_WORKSPACE_ID = "demo";
export const DEMO_ENTERPRISE_PLAN_ID = "plan-demo-enterprise-all-access";

function buildDemoEnterprisePlan(): IndustryPlan {
  const modules = AVAILABLE_PLAN_MODULES.map((m) => m.id);
  const moduleFeatures: Record<string, string[]> = {};
  AVAILABLE_PLAN_MODULES.forEach((m) => {
    moduleFeatures[m.id] = [...m.features];
  });
  return {
    id: DEMO_ENTERPRISE_PLAN_ID,
    name: "Demo Enterprise (All Access)",
    category: "AI Receptionist",
    tier: "Enterprise",
    industryCategory: "Healthcare",
    targetCategory: "Healthcare",
    organizationId: DEMO_WORKSPACE_ID,
    organizationName: "Demo Mantra Care",
    isHiddenFromPublicPricing: true,
    description: "Internal demo plan: every module and feature unlocked with generous limits.",
    includedSeats: 100,
    monthlyCredits: 1000000,
    yearlyCredits: 12000000,
    isActive: true,
    isPopular: false,
    isInternalStaffOnly: false,
    features: AVAILABLE_PLAN_MODULES.flatMap((m) => m.features),
    modules,
    moduleFeatures,
    linkedProcessTemplates: [],
    countryPricing: [
      { country: "United States", currency: "USD", currencySymbol: "$", monthlyPrice: 9999, yearlyPrice: 99990 } as any,
      { country: "India", currency: "INR", currencySymbol: "₹", monthlyPrice: 799999, yearlyPrice: 7999990 } as any,
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

function withDemoEnterprisePlan(plans: IndustryPlan[]): IndustryPlan[] {
  const fresh = buildDemoEnterprisePlan();
  const idx = plans.findIndex((p) => p.id === DEMO_ENTERPRISE_PLAN_ID);
  // Always keep it in sync with the current module list so new modules are unlocked automatically
  if (idx === -1) return [...plans, fresh];
  const existing = plans[idx];
  if (JSON.stringify(existing.modules) === JSON.stringify(fresh.modules) && existing.isActive) return plans;
  const next = [...plans];
  next[idx] = fresh;
  return next;
}

export function getStoredPlans(): IndustryPlan[] {
  return withDemoEnterprisePlan(readStoredPlans());
}

function readStoredPlans(): IndustryPlan[] {
  try {
    if (typeof window !== "undefined") {
      localStorage.removeItem("mantra_admin_industry_plans_v1");
      localStorage.removeItem("mantra_admin_industry_plans_v2");
      localStorage.removeItem("mantra_admin_industry_plans_v3");
      localStorage.removeItem("mantra_admin_industry_plans_v4");
      localStorage.removeItem("mantra_admin_industry_plans_v5");
      localStorage.removeItem("mantra_admin_industry_plans_v6");
    }
    const raw = typeof window !== "undefined" ? localStorage.getItem(PLANS_STORAGE_KEY) : null;
    if (!raw) {
      if (typeof window !== "undefined") {
        localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(INITIAL_INDUSTRY_PLANS));
      }
      return INITIAL_INDUSTRY_PLANS.map(migratePlan);
    }
    const parsed: IndustryPlan[] = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      if (typeof window !== "undefined") {
        localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(INITIAL_INDUSTRY_PLANS));
      }
      return INITIAL_INDUSTRY_PLANS.map(migratePlan);
    }
    return seedSampleTrialPlan(parsed).map(migratePlan);
  } catch (err) {
    console.error("Error reading plans:", err);
    return INITIAL_INDUSTRY_PLANS;
  }
}

const SAMPLE_TRIAL_PLAN_ID = "plan-healthcare-sample-trial";
const SAMPLE_TRIAL_SEEDED_KEY = "mantra_sample_trial_plan_seeded_v1";
const SAMPLE_INDUSTRY_SEEDED_KEY = "mantra_sample_industry_plans_seeded_v1";

/** One-time seed of a Healthcare sample plan (14-day trial, card required, auto-charge) + industry-level sample plans. */
function seedSampleTrialPlan(plans: IndustryPlan[]): IndustryPlan[] {
  try {
    if (typeof window === "undefined") return plans;
    let next = [...plans];
    let changed = false;

    if (!localStorage.getItem(SAMPLE_TRIAL_SEEDED_KEY)) {
      localStorage.setItem(SAMPLE_TRIAL_SEEDED_KEY, "1");
      if (!next.some((p) => p.id === SAMPLE_TRIAL_PLAN_ID)) {
        const now = new Date().toISOString();
        next = [
          {
            id: SAMPLE_TRIAL_PLAN_ID,
            name: "Healthcare AI Receptionist Starter (Free Trial Sample)",
            category: "AI Receptionist",
            tier: "Starter",
            industryCategory: "Healthcare",
            industry: "All",
            targetCategory: "Healthcare",
            description: "Sample plan: 14-day free trial, payment method required, auto-charged when the trial ends.",
            includedSeats: 3,
            monthlyCredits: 1200,
            yearlyCredits: 14400,
            isActive: true,
            isPopular: false,
            isInternalStaffOnly: false,
            features: ["Up to 3 team members", "1,200 credits / mo", "24/7 AI Voice Answering Agent", "Appointment Booking & Triage"],
            modules: ["clients", "appointments", "telephony", "messaging", "billing"],
            moduleFeatures: {},
            featureCountryScope: {
              "messaging.whatsapp": ["India", "United Kingdom", "UAE"],
              billing: ["United States"],
            },
            linkedTemplates: [],
            linkedProcessTemplates: [],
            countryPricing: makeCountryPricing(49, 3999),
            trial: { enabled: true, durationDays: 14, requirePaymentMethod: true, autoChargeOnEnd: true },
            createdAt: now,
            updatedAt: now,
          },
          ...next,
        ];
        changed = true;
      }
    }

    if (!localStorage.getItem(SAMPLE_INDUSTRY_SEEDED_KEY)) {
      localStorage.setItem(SAMPLE_INDUSTRY_SEEDED_KEY, "1");
      const now = new Date().toISOString();
      const industrySamples: IndustryPlan[] = [
        {
          id: "plan-ophtho-growth-sample",
          name: "Ophthalmology Growth Suite",
          category: "AI Receptionist",
          tier: "Growth",
          industryCategory: "Healthcare",
          industry: "Ophthalmologist",
          service: "Consultation",
          targetCategory: "Healthcare",
          description: "Tailored for ophthalmology clinics with pre-op intake, vision recall, and optical scheduling.",
          includedSeats: 8,
          monthlyCredits: 4500,
          yearlyCredits: 54000,
          isActive: true,
          isPopular: true,
          isInternalStaffOnly: false,
          features: [
            "Up to 8 team members",
            "4,500 credits / mo",
            "Cataract & LASIK Pre-Op Triage",
            "Automated Post-Op Follow-up Calls",
            "WhatsApp & SMS Appointment Reminders",
          ],
          modules: ["clients", "appointments", "telephony", "messaging", "workflows", "scribe"],
          moduleFeatures: {},
          featureCountryScope: {
            "messaging.whatsapp": ["India", "United Kingdom", "UAE"],
            scribe: ["United States", "Canada"],
          },
          linkedTemplates: [],
          linkedProcessTemplates: [],
          countryPricing: makeCountryPricing(119, 8999),
          trial: { enabled: true, durationDays: 14, requirePaymentMethod: true, autoChargeOnEnd: true },
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "plan-cardio-starter-sample",
          name: "Cardiology Clinic Starter",
          category: "AI Receptionist",
          tier: "Starter",
          industryCategory: "Healthcare",
          industry: "Cardiologist",
          service: "Diagnostics",
          targetCategory: "Healthcare",
          description: "Built for cardiology practices handling ECG scheduling, urgent triage, and follow-up calls.",
          includedSeats: 4,
          monthlyCredits: 1800,
          yearlyCredits: 21600,
          isActive: true,
          isPopular: false,
          isInternalStaffOnly: false,
          features: [
            "Up to 4 team members",
            "1,800 credits / mo",
            "Urgent Symptom Escalation",
            "Diagnostic Lab & ECG Scheduling",
          ],
          modules: ["clients", "appointments", "telephony", "messaging"],
          moduleFeatures: {},
          featureCountryScope: {
            "messaging.sms": ["United States", "Canada", "United Kingdom"],
          },
          linkedTemplates: [],
          linkedProcessTemplates: [],
          countryPricing: makeCountryPricing(69, 4999),
          trial: { enabled: true, durationDays: 14, requirePaymentMethod: true, autoChargeOnEnd: true },
          createdAt: now,
          updatedAt: now,
        },
      ];
      for (const s of industrySamples) {
        if (!next.some((p) => p.id === s.id)) {
          next.push(s);
          changed = true;
        }
      }
    }

    if (changed) {
      localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(next));
    }
    return next;
  } catch {
    return plans;
  }
}

/** Idempotent plan migration: canonical tier, pricingMode, trial defaults, module tri-state, internal-flag retirement, default country fallback, yearlyCredits auto-calc. */
export function migratePlan(plan: IndustryPlan): IndustryPlan {
  const tier = normalizeTier(plan.tier) as PlanTier;
  const pricingMode = getPricingMode(tier);
  let trial = plan.trial;
  if (!trial) {
    // Legacy Starter/Growth plans have no trial; legacy "Free Trial" tier duration lives in trialDurationDays.
    trial = { ...DEFAULT_TRIAL };
  }
  trial = normalizeTrial(trial, tier);
  let countryPricing = plan.countryPricing;
  if (pricingMode === "custom") {
    countryPricing = [];
  } else if (pricingMode === "free") {
    const base = (countryPricing && countryPricing.length ? countryPricing : DEFAULT_COUNTRY_PRICING).map((c) => ({
      ...c,
      monthlyPrice: 0,
      yearlyPrice: 0,
    }));
    countryPricing = ensureDefaultCountryRow(base).rows;
  } else {
    const base = countryPricing && countryPricing.length ? countryPricing : DEFAULT_COUNTRY_PRICING;
    countryPricing = ensureDefaultCountryRow(base).rows;
  }
  const tree = buildModuleTree(AVAILABLE_PLAN_MODULES);
  const moduleAccess = plan.moduleAccess || fromLegacy(tree, plan.modules, plan.moduleFeatures);
  const name = plan.name === "Free Trial Plan" ? "Free Plan" : plan.name;
  const isHiddenFromPublicPricing = pricingMode === "free" ? false : plan.isHiddenFromPublicPricing;
  const isActive = plan.isInternalStaffOnly ? false : plan.isActive;
  const yearlyCredits = computeYearlyCredits(plan.monthlyCredits);
  const customPricing =
    pricingMode === "custom"
      ? plan.customPricing || {
          displayText: "Custom pricing",
          ctaLabel: "Contact sales",
          ctaDestination: "/contact",
          whatsIncludedBlurb: plan.description || "",
        }
      : plan.customPricing;
  return {
    ...plan,
    name,
    tier,
    pricingMode,
    trial,
    isActive,
    isInternalStaffOnly: false,
    yearlyCredits,
    isHiddenFromPublicPricing,
    countryPricing: countryPricing || [],
    customPricing,
    moduleAccess,
  };
}

/** Recompute the legacy modules/moduleFeatures output from the tri-state access map. */
export function deriveLegacyModules(access: ModuleAccessMap) {
  return toLegacyOutput(buildModuleTree(AVAILABLE_PLAN_MODULES), access);
}

export function clearAllStoredPlans(): void {
  try {
    localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify([]));
    window.dispatchEvent(new CustomEvent(PLANS_BILLING_CHANGED_EVENT, { detail: { type: "plans_cleared" } }));
  } catch (err) {
    console.error("Error clearing plans:", err);
  }
}

export function savePlan(plan: IndustryPlan): void {
  try {
    const normalizedPlan: IndustryPlan = {
      ...plan,
      isInternalStaffOnly: false,
      yearlyCredits: computeYearlyCredits(plan.monthlyCredits),
      countryPricing:
        getPricingMode(plan.tier) === "custom"
          ? []
          : ensureDefaultCountryRow(plan.countryPricing || []).rows,
    };
    const plans = getStoredPlans();
    const idx = plans.findIndex((p) => p.id === normalizedPlan.id);
    let next: IndustryPlan[];
    if (idx >= 0) {
      next = [...plans];
      next[idx] = { ...normalizedPlan, updatedAt: new Date().toISOString() };
    } else {
      next = [normalizedPlan, ...plans];
    }
    localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(PLANS_BILLING_CHANGED_EVENT, { detail: { type: "plan_saved", plan: normalizedPlan } }));
  } catch (err) {
    console.error("Error saving plan:", err);
  }
}

export function deletePlan(id: string): void {
  try {
    const plans = getStoredPlans();
    const next = plans.filter((p) => p.id !== id);
    localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(PLANS_BILLING_CHANGED_EVENT, { detail: { type: "plan_deleted", id } }));
  } catch (err) {
    console.error("Error deleting plan:", err);
  }
}

// ── PLAN CATEGORIES CRUD & SCOPE MATCHING ──

export function getStoredPlanCategories(): AdminPlanCategory[] {
  try {
    const raw = typeof window !== "undefined" ? localStorage.getItem(PLAN_CATEGORIES_STORAGE_KEY) : null;
    if (!raw) {
      if (typeof window !== "undefined") {
        localStorage.setItem(PLAN_CATEGORIES_STORAGE_KEY, JSON.stringify(INITIAL_PLAN_CATEGORIES));
      }
      return INITIAL_PLAN_CATEGORIES;
    }
    const parsed: AdminPlanCategory[] = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      if (typeof window !== "undefined") {
        localStorage.setItem(PLAN_CATEGORIES_STORAGE_KEY, JSON.stringify(INITIAL_PLAN_CATEGORIES));
      }
      return INITIAL_PLAN_CATEGORIES;
    }
    return parsed;
  } catch (err) {
    console.error("Error loading stored plan categories:", err);
    return INITIAL_PLAN_CATEGORIES;
  }
}

export function savePlanCategory(category: AdminPlanCategory): void {
  try {
    const current = getStoredPlanCategories();
    const existingIndex = current.findIndex((c) => c.id === category.id);
    let next: AdminPlanCategory[];
    if (existingIndex >= 0) {
      next = [...current];
      next[existingIndex] = { ...category, updatedAt: new Date().toISOString() };
    } else {
      next = [{ ...category, createdAt: category.createdAt || new Date().toISOString() }, ...current];
    }
    localStorage.setItem(PLAN_CATEGORIES_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(
      new CustomEvent(PLANS_BILLING_CHANGED_EVENT, { detail: { type: "plan_category_saved", category } })
    );
  } catch (err) {
    console.error("Error saving plan category:", err);
  }
}

export function deletePlanCategory(id: string): void {
  try {
    const current = getStoredPlanCategories();
    const next = current.filter((c) => c.id !== id);
    localStorage.setItem(PLAN_CATEGORIES_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(
      new CustomEvent(PLANS_BILLING_CHANGED_EVENT, { detail: { type: "plan_category_deleted", id } })
    );
  } catch (err) {
    console.error("Error deleting plan category:", err);
  }
}

/**
 * Checks whether a Plan Category matches a given admin scope (or plan scope).
 * - Universal plan categories (no scoping rules, or rule with All / Global) match all scopes.
 * - Categories scoped to a specific industry category (e.g. Healthcare) only match if the target scope is Healthcare (or Universal).
 */
export function isCategoryMatchingScope(
  category: AdminPlanCategory,
  targetRules?: ScopingRule[],
  fallbackCategory?: string
): boolean {
  const catRules = category.scopingRules || [];
  const isCatUniversal =
    catRules.length === 0 ||
    catRules.every(
      (r) =>
        !r.industryCategory ||
        r.industryCategory === "All" ||
        r.industryCategory === "Global" ||
        r.industryCategory === "*"
    );

  const targetActiveRules = (targetRules || []).filter(
    (r) =>
      r.industryCategory &&
      r.industryCategory !== "All" &&
      r.industryCategory !== "Global" &&
      r.industryCategory !== "*"
  );

  const targetCatName =
    targetActiveRules[0]?.industryCategory ||
    (fallbackCategory && fallbackCategory !== "Global" && fallbackCategory !== "All"
      ? fallbackCategory
      : null);

  // If target has no specific scope, universal or any category can match
  if (!targetCatName && targetActiveRules.length === 0) {
    return true;
  }

  // A universal category always matches any target scope (e.g. AI Receptionist, Internal, Onboarding)
  if (isCatUniversal) {
    return true;
  }

  // Check if any rule in the category matches the target scope
  return catRules.some((cRule) => {
    const cCat = (cRule.industryCategory || "").trim().toLowerCase();
    if (!cCat || cCat === "all" || cCat === "global" || cCat === "*") return true;

    if (targetCatName) {
      if (cCat !== targetCatName.trim().toLowerCase()) {
        return false;
      }
    }

    const cInds = (cRule.industries || []).filter((i) => i && i !== "All");
    const targetInds = targetActiveRules.flatMap((r) => r.industries || []).filter((i) => i && i !== "All");

    if (cInds.length > 0 && targetInds.length > 0) {
      const hasOverlap = cInds.some((ci) =>
        targetInds.some((ti) => ti.toLowerCase() === ci.toLowerCase())
      );
      if (!hasOverlap) return false;
    }

    return true;
  });
}

export function getPlanCategoriesForIndustry(industryCategory?: string): AdminPlanCategory[] {
  const categories = getStoredPlanCategories().filter((c) => c.isActive !== false);
  const norm = (industryCategory || "").trim().toLowerCase();
  if (!norm || norm === "all" || norm === "global") return categories;
  return categories.filter((c) => (c.industryCategory || "").trim().toLowerCase() === norm);
}

export function getPlanCategoriesForScope(
  targetRules?: ScopingRule[],
  fallbackCategory?: string
): AdminPlanCategory[] {
  const categories = getStoredPlanCategories().filter((c) => c.isActive !== false);
  const firstInd = targetRules?.[0]?.industryCategory || fallbackCategory;
  if (firstInd && firstInd.toLowerCase() !== "all" && firstInd.toLowerCase() !== "global") {
    return getPlanCategoriesForIndustry(firstInd);
  }
  return categories.filter((cat) => isCategoryMatchingScope(cat, targetRules, fallbackCategory));
}

export function getStoredCreditPackages(): CreditPackage[] {
  try {
    const raw = localStorage.getItem(CREDIT_PACKAGES_STORAGE_KEY);
    let list: CreditPackage[] = raw ? JSON.parse(raw) : INITIAL_CREDIT_PACKAGES;
    list = list.map((pkg) => ({
      ...pkg,
      countryPricing:
        pkg.countryPricing && pkg.countryPricing.length > 0
          ? pkg.countryPricing
          : getDefaultPackageCountryPricing(pkg.totalPrice),
    }));
    return list;
  } catch (err) {
    console.error("Error reading credit packages:", err);
    return INITIAL_CREDIT_PACKAGES;
  }
}

export function saveCreditPackage(pkg: CreditPackage): void {
  try {
    const packages = getStoredCreditPackages();
    const idx = packages.findIndex((p) => p.id === pkg.id);
    let next: CreditPackage[];
    if (idx >= 0) {
      next = [...packages];
      next[idx] = pkg;
    } else {
      next = [pkg, ...packages];
    }
    localStorage.setItem(CREDIT_PACKAGES_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(PLANS_BILLING_CHANGED_EVENT, { detail: { type: "package_saved", pkg } }));
  } catch (err) {
    console.error("Error saving credit package:", err);
  }
}

export function deleteCreditPackage(id: string): void {
  try {
    const packages = getStoredCreditPackages();
    const next = packages.filter((p) => p.id !== id);
    localStorage.setItem(CREDIT_PACKAGES_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(PLANS_BILLING_CHANGED_EVENT, { detail: { type: "package_deleted", id } }));
  } catch (err) {
    console.error("Error deleting credit package:", err);
  }
}

export function getStoredSubscriptions(): Record<string, WorkspaceSubscription> {
  try {
    if (typeof window !== "undefined") {
      localStorage.removeItem("mantra_workspace_subscriptions");
      localStorage.removeItem("mantra_workspace_subscriptions_v1");
    }
    const raw = localStorage.getItem(SUBSCRIPTIONS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(SUBSCRIPTIONS_STORAGE_KEY, JSON.stringify(INITIAL_WORKSPACE_SUBSCRIPTIONS));
      return INITIAL_WORKSPACE_SUBSCRIPTIONS;
    }
    return JSON.parse(raw);
  } catch (err) {
    console.error("Error reading subscriptions:", err);
    return INITIAL_WORKSPACE_SUBSCRIPTIONS;
  }
}

export function clearAllStoredSubscriptions(): void {
  try {
    localStorage.setItem(SUBSCRIPTIONS_STORAGE_KEY, JSON.stringify({}));
    window.dispatchEvent(new CustomEvent(PLANS_BILLING_CHANGED_EVENT, { detail: { type: "subscriptions_cleared" } }));
  } catch (err) {
    console.error("Error clearing subscriptions:", err);
  }
}

export const DEFAULT_FREE_PLAN: IndustryPlan = {
  id: "plan-free-onboarding",
  name: "Free Plan",
  category: "AI Receptionist",
  tier: "Free",
  targetCategory: "Global",
  description: "Complimentary onboarding tier for newly created accounts to explore AI features.",
  includedSeats: 1,
  monthlyCredits: 500,
  yearlyCredits: 6000,
  isActive: true,
  isPopular: false,
  isInternalStaffOnly: false,
  features: [
    "1 team member included",
    "500 included Voice & Chat Credits / mo",
    "AI Voice Receptionist agent (Trial)",
    "Multi-channel Chat & Call logs",
    "Automated Scheduling & Confirmations",
  ],
  linkedProcessTemplates: [],
  countryPricing: [
    { country: "United States", currency: "USD", currencySymbol: "$", monthlyPrice: 0, yearlyPrice: 0 },
    { country: "India", currency: "INR", currencySymbol: "₹", monthlyPrice: 0, yearlyPrice: 0 },
    { country: "United Kingdom", currency: "GBP", currencySymbol: "£", monthlyPrice: 0, yearlyPrice: 0 },
    { country: "Canada", currency: "CAD", currencySymbol: "C$", monthlyPrice: 0, yearlyPrice: 0 },
    { country: "Australia", currency: "AUD", currencySymbol: "A$", monthlyPrice: 0, yearlyPrice: 0 },
    { country: "Germany", currency: "EUR", currencySymbol: "€", monthlyPrice: 0, yearlyPrice: 0 },
  ],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

let ensuringDemoPlan = false;

let reconcilingAssignedPlan = false;

export function getWorkspaceSubscription(workspaceId: string): WorkspaceSubscription {
  const subs = getStoredSubscriptions();
  let existing = subs[workspaceId];

  // Demo workspace always runs on the all-access Enterprise plan
  if (workspaceId === DEMO_WORKSPACE_ID && !ensuringDemoPlan && (!existing || existing.planId !== DEMO_ENTERPRISE_PLAN_ID || existing.status !== "Active")) {
    ensuringDemoPlan = true;
    try {
      return assignPlanToWorkspace(DEMO_WORKSPACE_ID, DEMO_ENTERPRISE_PLAN_ID, "yearly", "USD");
    } finally {
      ensuringDemoPlan = false;
    }
  }

  // Reconcile if organization has an assigned plan from Admin or Signup
  try {
    let assignedPlanId: string | undefined;
    let assignedBillingCycle: "monthly" | "yearly" = "monthly";
    let orgCurrency = "USD";

    if (typeof window !== "undefined") {
      const rawOrgs = localStorage.getItem("mantra_organizations_v1");
      if (rawOrgs) {
        const orgs = JSON.parse(rawOrgs);
        const matchedOrg = orgs.find((o: any) => o.id === workspaceId);
        if (matchedOrg?.assignedPlanId) {
          assignedPlanId = matchedOrg.assignedPlanId;
          assignedBillingCycle = matchedOrg.assignedBillingCycle || "monthly";
          orgCurrency = matchedOrg.currency || "USD";
        }
      }
      const rawUserOrg = localStorage.getItem("user_organization");
      if (rawUserOrg && !assignedPlanId) {
        const userOrg = JSON.parse(rawUserOrg);
        if (userOrg?.id === workspaceId && userOrg?.assignedPlanId) {
          assignedPlanId = userOrg.assignedPlanId;
          assignedBillingCycle = userOrg.assignedBillingCycle || "monthly";
          orgCurrency = userOrg.currency || "USD";
        }
      }
    }

    if (assignedPlanId && !reconcilingAssignedPlan) {
      const plans = getStoredPlans();
      const targetPlan = plans.find(
        (p) => p.id === assignedPlanId || p.name.toLowerCase() === assignedPlanId.toLowerCase()
      );
      if (targetPlan && (!existing || existing.planId !== targetPlan.id || existing.tier === "Free")) {
        reconcilingAssignedPlan = true;
        try {
          return assignPlanToWorkspace(workspaceId, targetPlan.id, assignedBillingCycle, orgCurrency);
        } finally {
          reconcilingAssignedPlan = false;
        }
      }
    }
  } catch (err) {
    console.error("Error checking assignedPlanId in getWorkspaceSubscription:", err);
  }

  if (existing && existing.planId && existing.status === "Active") {
    // Sanitize legacy combined multi-plan names to single active plan
    if (existing.planName && existing.planName.includes(" + ")) {
      const primaryPlanName = existing.activePlans?.[0]?.planName || existing.planName.split(" + ")[0].trim();
      const plans = getStoredPlans();
      const matched = plans.find((p) => p.name.toLowerCase() === primaryPlanName.toLowerCase() || p.id === existing.planId);
      existing.planName = matched?.name || primaryPlanName;
      if (matched) {
        existing.planId = matched.id;
        existing.tier = matched.tier;
        existing.includedSeats = matched.includedSeats || (matched.tier === "Starter" ? 2 : matched.tier === "Professional" ? 5 : 20);
        existing.planCredits = matched.monthlyCredits || 1000;
        existing.totalCredits = existing.planCredits + (existing.addonCredits || 0);
        existing.creditsRemaining = Math.max(0, existing.totalCredits - (existing.creditsUsed || 0));
      }
      existing.activePlans = existing.planId ? [{
        planId: existing.planId,
        planName: existing.planName,
        category: matched?.category || "AI Receptionist",
        tier: existing.tier,
        billingCycle: existing.billingCycle,
        amount: existing.amount,
        currency: existing.currency,
        currencySymbol: existing.currencySymbol,
        includedSeats: existing.includedSeats,
        monthlyCredits: existing.planCredits,
      }] : [];
      subs[workspaceId] = existing;
      try {
        localStorage.setItem(SUBSCRIPTIONS_STORAGE_KEY, JSON.stringify(subs));
      } catch (err) {
        console.error("Error storing sanitized subscription:", err);
      }
    }
    return existing;
  }

  // When a new user / workspace is created, overview shows the values of the Free onboarding plan
  let defaultCategory = "AI Receptionist";
  try {
    const rawOrgs = localStorage.getItem("mantra_organizations_v1");
    if (rawOrgs) {
      const orgs = JSON.parse(rawOrgs);
      const matchedOrg = orgs.find((o: any) => o.id === workspaceId);
      if (matchedOrg?.default_category) {
        defaultCategory = matchedOrg.default_category;
      }
    }
    const userOrgRaw = localStorage.getItem("user_organization");
    if (userOrgRaw) {
      const userOrg = JSON.parse(userOrgRaw);
      if (userOrg?.id === workspaceId && userOrg?.default_category) {
        defaultCategory = userOrg.default_category;
      }
    }
  } catch {}

  const normalizedCategory = formatCategoryWithPrefix(defaultCategory);
  const plans = getStoredPlans();
  const freePlan = plans.find((p) => (p.tier || "").toLowerCase() === "free" && p.isActive) || DEFAULT_FREE_PLAN;

  const defaultFreeSub: WorkspaceSubscription = {
    workspaceId,
    planId: freePlan.id,
    planName: `Free Plan · ${normalizedCategory}`,
    tier: "Free",
    billingCycle: "monthly",
    amount: 0,
    currency: "USD",
    currencySymbol: "$",
    status: "Active",
    nextRenewalDate: "Free (No Expiration)",
    startDate: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    userCount: 1,
    includedSeats: freePlan.includedSeats || 1,
    extraSeatsPurchased: existing?.extraSeatsPurchased || 0,
    planCredits: freePlan.monthlyCredits || 500,
    addonCredits: existing?.addonCredits || 0,
    totalCredits: (freePlan.monthlyCredits || 500) + (existing?.addonCredits || 0),
    creditsUsed: existing?.creditsUsed || 0,
    creditsRemaining: Math.max(0, (freePlan.monthlyCredits || 500) + (existing?.addonCredits || 0) - (existing?.creditsUsed || 0)),
    activePlans: [
      {
        planId: freePlan.id,
        planName: `Free Plan · ${normalizedCategory}`,
        category: normalizedCategory,
        tier: "Free",
        billingCycle: "monthly",
        amount: 0,
        currency: "USD",
        currencySymbol: "$",
        includedSeats: freePlan.includedSeats || 1,
        monthlyCredits: freePlan.monthlyCredits || 500,
      },
    ],
  };

  subs[workspaceId] = defaultFreeSub;
  try {
    localStorage.setItem(SUBSCRIPTIONS_STORAGE_KEY, JSON.stringify(subs));
  } catch (err) {
    console.error("Error storing default free subscription:", err);
  }

  return defaultFreeSub;
}

export function assignFreePlanForCategory(workspaceId: string, category: string): WorkspaceSubscription {
  const subs = getStoredSubscriptions();
  const existing = subs[workspaceId];

  // Do not change a plan the user has already paid for
  if (existing && existing.planId && !isFreeTrialTier(existing.tier) && existing.amount > 0) {
    return existing;
  }

  const normalizedCategory = formatCategoryWithPrefix(category);
  const plans = getStoredPlans();
  const freePlan = plans.find((p) => isFreeTrialTier(p.tier) && p.isActive) || DEFAULT_FREE_PLAN;
  const trialDays = Math.max(1, freePlan.trialDurationDays || 14);
  const trialEndsDate = new Date(Date.now() + trialDays * 86400000).toISOString().slice(0, 10);

  const freeSub: WorkspaceSubscription = {
    workspaceId,
    planId: freePlan.id,
    planName: freePlan.name || "Free Trial Plan",
    tier: "Free Trial",
    billingCycle: "monthly",
    amount: 0,
    currency: "USD",
    currencySymbol: "$",
    status: "Trial",
    trialDurationDays: trialDays,
    trialEndsDate,
    nextRenewalDate: trialEndsDate,
    startDate: existing?.startDate || new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    userCount: 1,
    includedSeats: freePlan.includedSeats || 2,
    extraSeatsPurchased: existing?.extraSeatsPurchased || 0,
    planCredits: freePlan.monthlyCredits || 500,
    addonCredits: existing?.addonCredits || 0,
    totalCredits: (freePlan.monthlyCredits || 500) + (existing?.addonCredits || 0),
    creditsUsed: existing?.creditsUsed || 0,
    creditsRemaining: Math.max(0, (freePlan.monthlyCredits || 500) + (existing?.addonCredits || 0) - (existing?.creditsUsed || 0)),
    activePlans: [
      {
        planId: freePlan.id,
        planName: freePlan.name || "Free Trial Plan",
        category: "",
        tier: "Free Trial",
        billingCycle: "monthly",
        amount: 0,
        currency: "USD",
        currencySymbol: "$",
        includedSeats: freePlan.includedSeats || 2,
        monthlyCredits: freePlan.monthlyCredits || 500,
      },
    ],
  };

  subs[workspaceId] = freeSub;
  try {
    localStorage.setItem(SUBSCRIPTIONS_STORAGE_KEY, JSON.stringify(subs));
    window.dispatchEvent(new Event(PLANS_BILLING_CHANGED_EVENT));
  } catch (err) {
    console.error("Error storing assigned free plan subscription:", err);
  }

  // Create Subscription ONLY (no Order) in admin billing store
  try {
    const orgName =
      (typeof window !== "undefined" && localStorage.getItem("active_organization_name")) ||
      normalizedCategory ||
      "New Organization";
    recordWorkspaceBillingFromPlan({
      orgId: workspaceId,
      orgName,
      planId: freePlan.id,
      planName: freePlan.name || "Free Trial Plan",
      billingCycle: "Monthly",
      amount: 0,
      currency: "USD",
      creditsIncluded: freePlan.monthlyCredits || 500,
      isFreeTrial: true,
      trialDurationDays: trialDays,
    });
  } catch {}

  return freeSub;
}

export function updateWorkspaceSubscription(workspaceId: string, updates: Partial<WorkspaceSubscription>): void {
  try {
    const subs = getStoredSubscriptions();
    const existing = subs[workspaceId] || ({ workspaceId } as WorkspaceSubscription);
    subs[workspaceId] = { ...existing, ...updates };
    localStorage.setItem(SUBSCRIPTIONS_STORAGE_KEY, JSON.stringify(subs));
    window.dispatchEvent(new CustomEvent(PLANS_BILLING_CHANGED_EVENT, { detail: { type: "subscription_updated", workspaceId } }));
  } catch (err) {
    console.error("Error updating subscription:", err);
  }
}

export function purchaseCreditPackageForWorkspace(workspaceId: string, pkg: CreditPackage): WorkspaceSubscription {
  const existing = getWorkspaceSubscription(workspaceId);
  const updatedTotal = (existing.totalCredits || 0) + pkg.credits;
  const updatedRemaining = (existing.creditsRemaining || 0) + pkg.credits;

  const recentPackages = [
    {
      packageId: pkg.id,
      packageName: pkg.name,
      credits: pkg.credits,
      amount: pkg.totalPrice,
      currencySymbol: pkg.currencySymbol,
      purchasedAt: new Date().toISOString(),
    },
    ...(existing.recentPackages || []),
  ];

  const updated: WorkspaceSubscription = {
    ...existing,
    totalCredits: updatedTotal,
    creditsRemaining: updatedRemaining,
    lastCreditTopupDate: new Date().toISOString(),
    recentPackages,
  };

  updateWorkspaceSubscription(workspaceId, updated);
  return updated;
}

// ── SCOPE-BASED FILTERING ENGINE ──

export interface WorkspaceScope {
  id?: string;
  workspaceId?: string;
  industryCategory?: string; // e.g. "Healthcare", "Wellness & Lifestyle", "Real Estate", "IT/Tech"
  industry?: string; // e.g. "Dental Clinic", "Cardiology"
  locations?: string[];
  location?: string;
  country?: string; // e.g. "United States", "India", "United Kingdom", "Canada"
  currency?: string; // e.g. "USD", "INR", "GBP", "EUR"
}

function matchesCategoryOrSpecialty(planCatRaw?: string, targetCatRaw?: string, targetIndRaw?: string): boolean {
  const planCat = (planCatRaw || "Global").trim().toLowerCase();
  if (planCat === "global" || planCat === "all" || planCat === "*") return true;
  if (!targetCatRaw && !targetIndRaw) return true; // Default/unassigned org can view industry plans

  const tCat = (targetCatRaw || "").trim().toLowerCase();
  const tInd = (targetIndRaw || "").trim().toLowerCase();

  // 1. Direct or partial equality (e.g. "Healthcare" and "Healthcare & Clinic")
  if (tCat && (planCat === tCat || planCat.includes(tCat) || tCat.includes(planCat))) return true;
  if (tInd && (planCat === tInd || planCat.includes(tInd) || tInd.includes(planCat))) return true;

  // 2. Specialty mapping (e.g. "ophthalmologist", "general physician", "dentist", "clinic" -> "healthcare")
  const healthcareSpecialties = [
    "ophthalmologist", "dentist", "general physician", "cardiologist", "dermatologist",
    "pediatrician", "therapist", "orthopedic", "gynecologist", "ent specialist",
    "clinic", "hospital", "patient", "medical", "doctor", "health", "dental"
  ];
  if (planCat === "healthcare") {
    if (healthcareSpecialties.some((s) => tCat.includes(s) || tInd.includes(s))) {
      return true;
    }
  }

  return false;
}

/**
 * Filter plans based on the viewing workspace / admin scope:
 * 1. Must be Active (`isActive === true`)
 * 2. Must NOT be Internal / Staff Only (`isInternalStaffOnly === false`)
 * 3. Target Category must be "Global" OR match workspace's industry category
 * 4. Resolves price in workspace's country/currency from the plan's countryPricing matrix
 */
export function getAvailablePlansForWorkspace(
  plans: IndustryPlan[],
  scope: WorkspaceScope
): Array<{
  plan: IndustryPlan;
  pricing: CountryPricing;
  isIndustrySpecific: boolean;
}> {
  const targetCategory = (scope.industryCategory || "").trim().toLowerCase();
  const targetCountry = (scope.country || "United States").trim().toLowerCase();

  return plans
    .filter((plan) => {
      // Rule 1: Must be active
      if (!plan.isActive) return false;

      // Rule 2: Must NOT be internal staff only or hidden Free Trial plan
      if (plan.isInternalStaffOnly || plan.isHiddenFromPublicPricing || isFreeTrialTier(plan.tier)) return false;

      // Rule 2b: Enterprise plans with assigned organization only show for that organization
      if (isEnterpriseTier(plan.tier) && plan.organizationId && scope.workspaceId && plan.organizationId !== scope.workspaceId) {
        return false;
      }

      // Rule 2c: Industry Category match if set directly on plan
      if (plan.industryCategory && plan.industryCategory.toLowerCase() !== "all" && targetCategory) {
        if (!matchesCategoryOrSpecialty(plan.industryCategory, targetCategory, scope.industry)) {
          return false;
        }
      }

      // Rule 3: Admin Scope match (scoping rules take precedence if present)
      if (plan.scopingRules && plan.scopingRules.length > 0) {
        return plan.scopingRules.some((rule) => {
          const ruleCat = (rule.industryCategory || "").trim().toLowerCase();
          const matchCat =
            !ruleCat ||
            ruleCat === "all" ||
            ruleCat === "*" ||
            matchesCategoryOrSpecialty(ruleCat, targetCategory, scope.industry);
          if (!matchCat) return false;

          const inds = (rule.industries || []).filter((i) => i && i !== "All" && i !== "*");
          if (inds.length > 0 && scope.industry) {
            const targetInd = scope.industry.trim().toLowerCase();
            const matchInd = inds.some((ind) => {
              const cleaned = ind.trim().toLowerCase();
              return cleaned === targetInd || cleaned.includes(targetInd) || targetInd.includes(cleaned);
            });
            if (!matchInd) return false;
          }

          const locs = (rule.locations || []).filter((l) => l && l !== "All" && l !== "*");
          if (locs.length > 0) {
            const orgLocs = [
              ...(scope.locations || []),
              scope.location || "",
              targetCountry,
            ].map((l) => l.trim().toLowerCase()).filter(Boolean);

            const matchLoc = locs.some((loc) => {
              const cLoc = loc.trim().toLowerCase();
              return orgLocs.some((ol) => ol === cLoc || ol.includes(cLoc) || cLoc.includes(ol));
            });
            if (!matchLoc) return false;
          }

          return true;
        });
      }

      // Fallback: Category scope match
      return matchesCategoryOrSpecialty(plan.targetCategory, targetCategory, scope.industry);
    })
    .map((plan) => {
      // Find matching country pricing or fallback
      let pricing = plan.countryPricing.find(
        (cp) => cp.country.trim().toLowerCase() === targetCountry
      );

      // If no exact country found, fallback to USD / United States entry, or the first entry
      if (!pricing) {
        pricing =
          plan.countryPricing.find((cp) => cp.country.toLowerCase().includes("united states") || cp.currency === "USD") ||
          plan.countryPricing[0] ||
          DEFAULT_COUNTRY_PRICING[0];
      }

      const isIndustrySpecific = (plan.targetCategory || "Global").trim().toLowerCase() !== "global";

      return {
        plan,
        pricing,
        isIndustrySpecific,
      };
    });
}

/**
 * Filter credit packages based on workspace scope:
 * 1. Must be Active
 * 2. Must NOT be Internal Staff Only
 * 3. Matches workspace country/currency (or fallback to USD / US)
 */
export function getAvailableCreditPackagesForWorkspace(
  packages: CreditPackage[],
  scope: WorkspaceScope
): CreditPackage[] {
  const targetCountry = (scope.country || "United States").trim().toLowerCase();
  const targetCurrency = (scope.currency || "").trim().toUpperCase();

  const activeNonInternal = packages.filter((p) => p.isActive && !p.isInternalStaffOnly);

  // Exact country or currency match
  const matched = activeNonInternal.filter((p) => {
    const pkgCountry = p.country.trim().toLowerCase();
    const pkgCurrency = p.currency.trim().toUpperCase();
    return pkgCountry === targetCountry || (targetCurrency && pkgCurrency === targetCurrency);
  });

  if (matched.length > 0) {
    return matched;
  }

  // Fallback to USD / US credit packages if none specifically defined for this country
  return activeNonInternal.filter(
    (p) => p.country.toLowerCase().includes("united states") || p.currency === "USD"
  );
}

// ── TEAM MEMBER PACKS STORE ──

export function getStoredTeamMemberPacks(): TeamMemberPack[] {
  try {
    const raw = localStorage.getItem(TEAM_MEMBER_PACKS_STORAGE_KEY);
    let list: TeamMemberPack[] = raw ? JSON.parse(raw) : INITIAL_TEAM_MEMBER_PACKS;
    list = list.map((pack) => ({
      ...pack,
      countryPricing:
        pack.countryPricing && pack.countryPricing.length > 0
          ? pack.countryPricing
          : getDefaultPackageCountryPricing(pack.totalPrice),
    }));
    return list;
  } catch (err) {
    console.error("Error reading team member packs:", err);
    return INITIAL_TEAM_MEMBER_PACKS;
  }
}

export function saveTeamMemberPack(pack: TeamMemberPack): void {
  try {
    const packs = getStoredTeamMemberPacks();
    const idx = packs.findIndex((p) => p.id === pack.id);
    let next: TeamMemberPack[];
    if (idx >= 0) {
      next = [...packs];
      next[idx] = pack;
    } else {
      next = [pack, ...packs];
    }
    localStorage.setItem(TEAM_MEMBER_PACKS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(PLANS_BILLING_CHANGED_EVENT, { detail: { type: "team_pack_saved", pack } }));
  } catch (err) {
    console.error("Error saving team member pack:", err);
  }
}

export function deleteTeamMemberPack(id: string): void {
  try {
    const packs = getStoredTeamMemberPacks();
    const next = packs.filter((p) => p.id !== id);
    localStorage.setItem(TEAM_MEMBER_PACKS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(PLANS_BILLING_CHANGED_EVENT, { detail: { type: "team_pack_deleted", id } }));
  } catch (err) {
    console.error("Error deleting team member pack:", err);
  }
}

// ── GLOBAL BILLING SETTINGS (FR-5, FR-8) ──

export function getStoredGlobalBillingSettings(): GlobalBillingSettings {
  try {
    const raw = localStorage.getItem(GLOBAL_BILLING_SETTINGS_KEY);
    if (!raw) {
      localStorage.setItem(GLOBAL_BILLING_SETTINGS_KEY, JSON.stringify(INITIAL_GLOBAL_BILLING_SETTINGS));
      return INITIAL_GLOBAL_BILLING_SETTINGS;
    }
    return JSON.parse(raw);
  } catch (err) {
    console.error("Error reading global billing settings:", err);
    return INITIAL_GLOBAL_BILLING_SETTINGS;
  }
}

export function saveGlobalBillingSettings(settings: GlobalBillingSettings): void {
  try {
    localStorage.setItem(GLOBAL_BILLING_SETTINGS_KEY, JSON.stringify(settings));
    window.dispatchEvent(new CustomEvent(PLANS_BILLING_CHANGED_EVENT, { detail: { type: "global_settings_saved", settings } }));
  } catch (err) {
    console.error("Error saving global billing settings:", err);
  }
}

// ── CREDIT ACTIONS STORE (FR-13, FR-14) ──

export function getStoredCreditActions(): CreditAction[] {
  try {
    const raw = localStorage.getItem(CREDIT_ACTIONS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(CREDIT_ACTIONS_STORAGE_KEY, JSON.stringify(INITIAL_CREDIT_ACTIONS));
      return INITIAL_CREDIT_ACTIONS;
    }
    return JSON.parse(raw);
  } catch (err) {
    console.error("Error reading credit actions:", err);
    return INITIAL_CREDIT_ACTIONS;
  }
}

export function saveCreditAction(action: CreditAction): void {
  try {
    const actions = getStoredCreditActions();
    const idx = actions.findIndex((a) => a.id === action.id);
    let next: CreditAction[];
    if (idx >= 0) {
      next = [...actions];
      next[idx] = action;
    } else {
      next = [action, ...actions];
    }
    localStorage.setItem(CREDIT_ACTIONS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(PLANS_BILLING_CHANGED_EVENT, { detail: { type: "credit_action_saved", action } }));
  } catch (err) {
    console.error("Error saving credit action:", err);
  }
}

export function deleteCreditAction(id: string): void {
  try {
    const actions = getStoredCreditActions();
    const next = actions.filter((a) => a.id !== id);
    localStorage.setItem(CREDIT_ACTIONS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(PLANS_BILLING_CHANGED_EVENT, { detail: { type: "credit_action_deleted", id } }));
  } catch (err) {
    console.error("Error deleting credit action:", err);
  }
}

// ── CREDIT DEDUCTION LOGS & EXECUTION (FR-14, FR-15) ──

export function getStoredCreditDeductionLogs(workspaceId?: string): CreditDeductionLog[] {
  try {
    const raw = localStorage.getItem(CREDIT_DEDUCTION_LOGS_KEY);
    const allLogs: CreditDeductionLog[] = raw ? JSON.parse(raw) : INITIAL_CREDIT_DEDUCTION_LOGS;
    if (!workspaceId) return allLogs;
    return allLogs.filter((l) => l.workspaceId === workspaceId || l.workspaceId === "demo");
  } catch (err) {
    console.error("Error reading deduction logs:", err);
    return INITIAL_CREDIT_DEDUCTION_LOGS;
  }
}

export function recordCreditDeduction(
  workspaceId: string,
  actionId: string,
  units: number = 1
): { deducted: number; remaining: number; log: CreditDeductionLog } {
  const actions = getStoredCreditActions();
  const action = actions.find((a) => a.id === actionId) || {
    id: actionId,
    name: "General Activity",
    creditsDeducted: 1,
    unitLabel: "per unit",
    linkedFeature: "Calls" as const,
  };

  const totalDeducted = Math.max(1, Math.round(action.creditsDeducted * units));
  const sub = getWorkspaceSubscription(workspaceId);
  const newUsed = (sub.creditsUsed || 0) + totalDeducted;
  const newRemaining = Math.max(0, (sub.creditsRemaining || 0) - totalDeducted);

  const newLog: CreditDeductionLog = {
    id: `deduct-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    workspaceId,
    actionId: action.id,
    actionName: action.name,
    linkedFeature: action.linkedFeature,
    units,
    creditsDeducted: totalDeducted,
    timestamp: new Date().toISOString(),
    details: `${units} ${action.unitLabel} (${action.name})`,
  };

  try {
    const allLogs = getStoredCreditDeductionLogs();
    const nextLogs = [newLog, ...allLogs];
    localStorage.setItem(CREDIT_DEDUCTION_LOGS_KEY, JSON.stringify(nextLogs));
  } catch (err) {
    console.error("Error logging deduction:", err);
  }

  updateWorkspaceSubscription(workspaceId, {
    creditsUsed: newUsed,
    creditsRemaining: newRemaining,
  });

  return { deducted: totalDeducted, remaining: newRemaining, log: newLog };
}

// ── PLAN ASSIGNMENT (FR-10) WITH MULTI-CATEGORY SUPPORT ──

export function getSubscriptionDisplayPlanName(sub: WorkspaceSubscription | null | undefined): string {
  if (!sub) return "No Plan Assigned";
  if (sub.planName && sub.planName !== "No Plan Assigned") {
    return sub.planName;
  }
  if ((sub.tier || "").toLowerCase() === "free") {
    const cat = sub.activePlans?.[0]?.category ? formatCategoryWithPrefix(sub.activePlans[0].category) : "AI Receptionist";
    return `Free Plan · ${cat}`;
  }
  return sub.planName || "No Plan Assigned";
}

/**
 * Resolve which templates from a multi-industry plan are provisioned when an organization launches.
 * Filters the plan's linked templates down to those matching the organization's specific industry
 * (or global "All") and the active service (orgService or plan.service).
 */
export function getProvisionedTemplatesForOrg(
  plan: Pick<IndustryPlan, "linkedTemplates" | "service">,
  orgIndustry?: string,
  orgService?: string
): PlanLinkedTemplate[] {
  const templates = plan.linkedTemplates || [];
  const normInd = (orgIndustry || "").trim().toLowerCase();
  const effectiveService = (orgService || plan.service || "All").trim().toLowerCase();

  return templates.filter((tpl) => {
    const tplInd = (tpl.industry || "All").trim().toLowerCase();
    const matchesInd = !normInd || tplInd === "all" || tplInd === normInd;
    if (!matchesInd) return false;

    if (effectiveService && effectiveService !== "all") {
      const tplSrv = (tpl.service || "All").trim().toLowerCase();
      if (tplSrv !== "all" && tplSrv !== effectiveService && !tpl.name.toLowerCase().includes(effectiveService)) {
        return false;
      }
    }
    return true;
  });
}

export function assignPlanToWorkspace(
  workspaceId: string,
  planId: string,
  billingCycle: "monthly" | "yearly" = "monthly",
  currency: string = "USD"
): WorkspaceSubscription {
  const plans = getStoredPlans();
  const existing = getWorkspaceSubscription(workspaceId);
  const targetPlan = plans.find((p) => p.id === planId || p.name.toLowerCase() === planId.toLowerCase());
  if (!targetPlan) {
    return existing;
  }
  const countryPricing = resolveCountryPricing(targetPlan.countryPricing, undefined, currency);

  const isCustomPriced = getPricingMode(targetPlan.tier) === "custom" && !(targetPlan.countryPricing?.length);
  const amount = isCustomPriced ? 0 : billingCycle === "yearly" ? countryPricing.yearlyPrice : countryPricing.monthlyPrice;
  const computedYearlyCredits = computeYearlyCredits(targetPlan.monthlyCredits);
  const hasActiveTrial = Boolean(targetPlan.trial?.enabled && targetPlan.trial?.trialCredits);
  const planCredits = hasActiveTrial
    ? targetPlan.trial!.trialCredits!
    : billingCycle === "yearly"
      ? computedYearlyCredits
      : targetPlan.monthlyCredits;
  const planSeats = targetPlan.includedSeats || (targetPlan.tier === "Starter" ? 2 : targetPlan.tier === "Professional" ? 5 : 20);
  const planCategory = targetPlan.category || "AI Receptionist";

  // Single Active Plan Rule: User can only have one active plan at a time
  const updated: WorkspaceSubscription = {
    ...existing,
    activePlans: [
      {
        planId: targetPlan.id,
        planName: targetPlan.name,
        category: planCategory,
        tier: targetPlan.tier,
        billingCycle,
        amount,
        currency: countryPricing.currency,
        currencySymbol: countryPricing.currencySymbol,
        includedSeats: planSeats,
        monthlyCredits: planCredits,
        yearlyCredits: targetPlan.yearlyCredits,
      },
    ],
    planId: targetPlan.id,
    planName: targetPlan.name,
    tier: targetPlan.tier,
    billingCycle,
    amount,
    currency: countryPricing.currency,
    currencySymbol: countryPricing.currencySymbol,
    status: "Active",
    includedSeats: planSeats,
    planCredits,
    totalCredits: planCredits + (existing.addonCredits || 0),
    creditsRemaining: Math.max(0, planCredits + (existing.addonCredits || 0) - (existing.creditsUsed || 0)),
    nextRenewalDate: new Date(Date.now() + (billingCycle === "yearly" ? 365 : 30) * 86400000).toISOString().slice(0, 10),
  };

  // Sync mantra_organizations_v1 and user_organization BEFORE dispatching subscription update
  // so any PLANS_BILLING_CHANGED_EVENT listener reading getWorkspaceSubscription sees the new assignedPlanId.
  try {
    if (typeof window !== "undefined") {
      const rawOrgs = localStorage.getItem("mantra_organizations_v1");
      if (rawOrgs) {
        const orgs = JSON.parse(rawOrgs);
        const nextOrgs = orgs.map((o: any) =>
          o.id === workspaceId
            ? {
                ...o,
                assignedPlanId: targetPlan.id,
                assignedPlanName: targetPlan.name,
                assignedPlanCategory: targetPlan.category,
                assignedBillingCycle: billingCycle,
                provisionedTemplates: getProvisionedTemplatesForOrg(
                  targetPlan,
                  o.industry,
                  o.service || targetPlan.service
                ),
              }
            : o
        );
        localStorage.setItem("mantra_organizations_v1", JSON.stringify(nextOrgs));
        window.dispatchEvent(new CustomEvent("mantra_organization_changed"));
      }
      const rawUserOrg = localStorage.getItem("user_organization");
      if (rawUserOrg) {
        const userOrg = JSON.parse(rawUserOrg);
        if (userOrg?.id === workspaceId) {
          localStorage.setItem("user_organization", JSON.stringify({
            ...userOrg,
            assignedPlanId: targetPlan.id,
            assignedPlanName: targetPlan.name,
            assignedPlanCategory: targetPlan.category,
            assignedBillingCycle: billingCycle,
          }));
        }
      }
    }
  } catch {}

  updateWorkspaceSubscription(workspaceId, updated);

  // Create both Subscription AND Order in admin billing store for paid plans
  try {
    const orgName =
      (typeof window !== "undefined" && localStorage.getItem("active_organization_name")) ||
      "My Organization";
    recordWorkspaceBillingFromPlan({
      orgId: workspaceId,
      orgName,
      planId: targetPlan.id,
      planName: targetPlan.name,
      billingCycle: billingCycle === "yearly" ? "Yearly" : "Monthly",
      amount,
      currency: countryPricing.currency,
      creditsIncluded: planCredits,
      isFreeTrial: isFreeTrialTier(targetPlan.tier) || amount === 0,
      trialDurationDays: targetPlan.trialDurationDays,
    });
  } catch {}

  return updated;
}

// ── PLAN FREE-TRIAL LIFECYCLE ──
// NOTE: there is no payment gateway in this app (localStorage only). "Payment method on file" is a
// flag set by the trial-mode /payment screen, which performs a save-method/mandate step and never charges.

export function startPlanTrial(
  workspaceId: string,
  planId: string,
  opts: { paymentMethodOnFile: boolean; currency?: string } = { paymentMethodOnFile: false }
): { ok: boolean; reason?: string; subscription?: WorkspaceSubscription } {
  const plan = getStoredPlans().find((p) => p.id === planId);
  if (!plan || !plan.trial?.enabled) return { ok: false, reason: "This plan does not offer a free trial." };
  const existing = getWorkspaceSubscription(workspaceId);
  if (!canStartTrial(existing.trialsUsed, plan.id)) {
    return { ok: false, reason: "Your organization has already used the free trial for this plan." };
  }
  if (plan.trial.requirePaymentMethod && !opts.paymentMethodOnFile) {
    return { ok: false, reason: "A payment method is required to start this trial." };
  }
  const assigned = assignPlanToWorkspace(workspaceId, plan.id, "monthly", opts.currency || "INR");
  const trialState = buildTrialState(plan.id, plan.trial, opts.paymentMethodOnFile);
  const updated: WorkspaceSubscription = {
    ...assigned,
    status: "Trial",
    trialDurationDays: plan.trial.durationDays,
    trialEndsDate: trialState.endsAt,
    nextRenewalDate: trialState.endsAt.slice(0, 10),
    trialState,
    trialsUsed: [...(existing.trialsUsed || []), plan.id],
  };
  updateWorkspaceSubscription(workspaceId, updated);
  return { ok: true, subscription: updated };
}

export function cancelPlanTrial(workspaceId: string): void {
  const sub = getWorkspaceSubscription(workspaceId);
  if (!sub.trialState || sub.trialState.processedAt) return;
  updateWorkspaceSubscription(workspaceId, { trialState: { ...sub.trialState, cancelAtTrialEnd: true } });
}

export function resumePlanTrial(workspaceId: string): void {
  const sub = getWorkspaceSubscription(workspaceId);
  if (!sub.trialState || sub.trialState.processedAt) return;
  if (new Date(sub.trialState.endsAt).getTime() <= Date.now()) return;
  updateWorkspaceSubscription(workspaceId, { trialState: { ...sub.trialState, cancelAtTrialEnd: false } });
}

/**
 * Idempotent trial processor: sends the 3-day reminder and applies end-of-trial transitions.
 * `charge` simulates the gateway charge; replace with a real call when a gateway exists.
 */
export function processWorkspaceTrial(
  workspaceId: string,
  opts: { now?: number; charge?: (sub: WorkspaceSubscription) => boolean } = {}
): void {
  const now = opts.now ?? Date.now();
  const sub = getStoredSubscriptions()[workspaceId];
  const state = sub?.trialState;
  if (!sub || !state) return;

  if (shouldSendReminder(state, now)) {
    try {
      // lazy import avoids a circular dependency at module load
      import("./notificationsStore").then(({ addNotification }) =>
        addNotification({
          type: "billing",
          title: "Your free trial ends soon",
          message: `Your ${sub.planName} trial ends on ${state.endsAt.slice(0, 10)}.`,
          link: "/settings/billing/overview",
          module: "billing",
        })
      );
    } catch {}
    updateWorkspaceSubscription(workspaceId, { trialState: { ...state, reminderSentAt: new Date(now).toISOString() } });
    return;
  }

  const action = decideTrialEnd(state, now);
  if (action === "none") return;
  const ok = action === "charge" ? (opts.charge ? opts.charge(sub) : true) : false;
  const nextState = applyTrialEnd(state, action, ok, now);
  if (nextState === state) return;

  if (nextState.outcome === "converted") {
    updateWorkspaceSubscription(workspaceId, {
      trialState: nextState,
      status: "Active",
      nextRenewalDate: new Date(now + 30 * 86400000).toISOString().slice(0, 10),
    });
  } else if (nextState.outcome === "past_due") {
    updateWorkspaceSubscription(workspaceId, { trialState: nextState, status: "Past Due" });
  } else {
    // lapsed → fall back to Free tier limits / expired-plan behaviour
    const freePlan = getStoredPlans().find((p) => getPricingMode(p.tier) === "free" && p.isActive);
    updateWorkspaceSubscription(workspaceId, {
      trialState: nextState,
      status: "Inactive",
      ...(freePlan ? { planId: freePlan.id, planName: freePlan.name, tier: freePlan.tier, amount: 0 } : {}),
    });
  }
}

// ── PLAN PAUSE / CANCEL LIFECYCLE ──
// NOTE: no payment gateway exists (localStorage only). "Stop billing" = clearing nextRenewalDate and the
// lifecycle flags that the renewal logic reads; a real gateway integration must also suspend the schedule.

function notifyBilling(title: string, message: string) {
  import("./notificationsStore")
    .then(({ addNotification }) =>
      addNotification({ type: "billing", title, message, link: "/settings/billing/plans", module: "billing" })
    )
    .catch(() => {});
}

function auditPlanAction(workspaceId: string, sub: WorkspaceSubscription, summary: string, after: Record<string, any>) {
  try {
    recordAuditLog({
      actorId: "workspace-user",
      actorName: (typeof window !== "undefined" && localStorage.getItem("login_email")) || "Workspace admin",
      actorEmail: (typeof window !== "undefined" && localStorage.getItem("login_email")) || "",
      actorRole: "OrgAdmin",
      action: "updated",
      module: "Subscriptions",
      entityType: "WorkspaceSubscription",
      entityId: workspaceId,
      targetName: sub.planName,
      summary,
      before: { status: sub.status },
      after,
    });
  } catch {}
}

export function pauseWorkspacePlan(workspaceId: string, months: 1 | 2 | 3): WorkspaceSubscription {
  const sub = getWorkspaceSubscription(workspaceId);
  const lifecycle = pauseLifecycle(sub.lifecycle, months);
  const updated: WorkspaceSubscription = {
    ...sub,
    status: "Paused",
    lifecycle,
    nextRenewalDate: lifecycle.pause!.resumeAt.slice(0, 10),
  };
  updateWorkspaceSubscription(workspaceId, updated);
  auditPlanAction(workspaceId, sub, `Paused plan "${sub.planName}" for ${months} month(s)`, { status: "Paused", resumeAt: lifecycle.pause!.resumeAt });
  notifyBilling("Plan paused", `${sub.planName} is paused until ${lifecycle.pause!.resumeAt.slice(0, 10)}. Billing is stopped.`);
  return updated;
}

export function resumeWorkspacePlan(workspaceId: string, auto = false): WorkspaceSubscription {
  const sub = getWorkspaceSubscription(workspaceId);
  resumeLifecycle(sub.lifecycle);
  const updated: WorkspaceSubscription = {
    ...sub,
    status: "Active",
    lifecycle: auto ? markProcessed(sub.lifecycle, "resumed") : {},
    nextRenewalDate: new Date(Date.now() + (sub.billingCycle === "yearly" ? 365 : 30) * 86400000).toISOString().slice(0, 10),
  };
  updateWorkspaceSubscription(workspaceId, updated);
  auditPlanAction(workspaceId, sub, `${auto ? "Auto-resumed" : "Resumed"} plan "${sub.planName}"`, { status: "Active" });
  notifyBilling("Plan resumed", `${sub.planName} is active again and billing has restarted.`);
  return updated;
}

export function cancelWorkspacePlanAtPeriodEnd(workspaceId: string, reason?: string, note?: string): WorkspaceSubscription {
  const sub = getWorkspaceSubscription(workspaceId);
  const endsAt =
    sub.trialState && !sub.trialState.processedAt
      ? sub.trialState.endsAt
      : new Date(sub.nextRenewalDate && sub.nextRenewalDate !== "—" ? sub.nextRenewalDate : Date.now() + 30 * 86400000).toISOString();
  const lifecycle = cancelLifecycle(sub.lifecycle, endsAt, reason, note);
  const updated: WorkspaceSubscription = {
    ...sub,
    lifecycle,
    ...(sub.trialState && !sub.trialState.processedAt ? { trialState: { ...sub.trialState, cancelAtTrialEnd: true } } : {}),
  };
  updateWorkspaceSubscription(workspaceId, updated);
  auditPlanAction(workspaceId, sub, `Scheduled cancellation of "${sub.planName}" at period end`, { cancelReason: reason || null, endsAt });
  notifyBilling("Cancellation scheduled", `${sub.planName} stays active until ${endsAt.slice(0, 10)}. You won't be charged again.`);
  return updated;
}

export function reactivateWorkspacePlan(workspaceId: string): WorkspaceSubscription {
  const sub = getWorkspaceSubscription(workspaceId);
  const lifecycle = reactivateLifecycle(sub.lifecycle);
  const updated: WorkspaceSubscription = {
    ...sub,
    lifecycle,
    ...(sub.trialState && !sub.trialState.processedAt ? { trialState: { ...sub.trialState, cancelAtTrialEnd: false } } : {}),
  };
  updateWorkspaceSubscription(workspaceId, updated);
  auditPlanAction(workspaceId, sub, `Reactivated plan "${sub.planName}"`, { status: sub.status });
  notifyBilling("Plan reactivated", `${sub.planName} will renew as normal.`);
  return updated;
}

/** Idempotent scheduler tick: auto-resume paused plans and end cancelled ones. Safe to call repeatedly. */
export function processWorkspaceLifecycle(workspaceId: string, now = Date.now()): void {
  const sub = getStoredSubscriptions()[workspaceId];
  if (!sub?.lifecycle) return;
  if (shouldSendResumeReminder(sub.lifecycle, now)) {
    updateWorkspaceSubscription(workspaceId, {
      lifecycle: { ...sub.lifecycle, resumeReminderSentAt: new Date(now).toISOString() },
    });
    notifyBilling("Your plan resumes soon", `${sub.planName} resumes on ${sub.lifecycle.pause!.resumeAt.slice(0, 10)}.`);
    return;
  }
  const due = decideLifecycleDue(sub.lifecycle, now);
  if (due === "auto_resume") {
    resumeWorkspacePlan(workspaceId, true);
  } else if (due === "end_plan") {
    const freePlan = getStoredPlans().find((p) => getPricingMode(p.tier) === "free" && p.isActive);
    updateWorkspaceSubscription(workspaceId, {
      lifecycle: markProcessed(sub.lifecycle, "ended", now),
      status: "Inactive",
      amount: 0,
      ...(freePlan ? { planId: freePlan.id, planName: freePlan.name, tier: freePlan.tier } : {}),
    });
    auditPlanAction(workspaceId, sub, `Plan "${sub.planName}" ended and moved to Free`, { status: "Inactive" });
  }
}

// ── BILLING CART STORE & CHECKOUT ENGINE ──

export function getStoredCart(workspaceId: string): CartItem[] {
  try {
    const raw = localStorage.getItem(`${CART_STORAGE_KEY}_${workspaceId}`);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    return [];
  }
}

export function saveStoredCart(workspaceId: string, items: CartItem[]): void {
  try {
    localStorage.setItem(`${CART_STORAGE_KEY}_${workspaceId}`, JSON.stringify(items));
    window.dispatchEvent(
      new CustomEvent(CART_CHANGED_EVENT, { detail: { workspaceId, items } })
    );
    window.dispatchEvent(
      new CustomEvent(PLANS_BILLING_CHANGED_EVENT, { detail: { type: "cart_updated", workspaceId } })
    );
  } catch (err) {
    console.error("Error saving cart:", err);
  }
}

export function addToCart(workspaceId: string, item: Omit<CartItem, "id">): CartItem[] {
  const current = getStoredCart(workspaceId);
  // Single active plan rule: Adding a plan replaces any existing plan in the cart,
  // while preserving credit packs and team member seats
  let next: CartItem[];
  if (item.type === "plan") {
    next = current.filter((ci) => ci.type !== "plan");
  } else {
    next = [...current];
  }

  const newItem: CartItem = {
    ...item,
    id: `cart-item-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
  };
  next.push(newItem);
  saveStoredCart(workspaceId, next);
  return next;
}

export function removeFromCart(workspaceId: string, itemId: string): CartItem[] {
  const current = getStoredCart(workspaceId);
  const next = current.filter((ci) => ci.id !== itemId);
  saveStoredCart(workspaceId, next);
  return next;
}

export function clearCart(workspaceId: string): void {
  saveStoredCart(workspaceId, []);
}

export function checkoutCart(workspaceId: string): WorkspaceSubscription {
  const cart = getStoredCart(workspaceId);
  if (cart.length === 0) {
    return getWorkspaceSubscription(workspaceId);
  }

  const existing = getWorkspaceSubscription(workspaceId);
  const planItem = cart.find((item) => item.type === "plan" && item.planId);

  let additionalAddonCredits = 0;
  let additionalExtraSeats = 0;
  const recentPackages = [...(existing.recentPackages || [])];
  const recentMemberPacks = [...(existing.recentMemberPacks || [])];

  for (const item of cart) {
    if (item.type === "credit_pack" || item.type === "custom_credits") {
      const credits = item.credits || 0;
      additionalAddonCredits += credits;
      recentPackages.unshift({
        packageId: item.id,
        packageName: item.title,
        credits,
        amount: item.price,
        currencySymbol: item.currencySymbol,
        purchasedAt: new Date().toISOString(),
      });
    } else if (item.type === "team_pack" || item.type === "custom_seats") {
      const members = item.members || 0;
      additionalExtraSeats += members;
      recentMemberPacks.unshift({
        packId: item.id,
        packName: item.title,
        members,
        amount: item.price,
        currencySymbol: item.currencySymbol,
        purchasedAt: new Date().toISOString(),
      });
    }
  }

  let updated: WorkspaceSubscription;

  if (planItem && planItem.planId) {
    const plans = getStoredPlans();
    const targetPlan = plans.find((p) => p.id === planItem.planId);
    const planSeats =
      planItem.members ||
      targetPlan?.includedSeats ||
      (planItem.planTier === "Starter" ? 2 : planItem.planTier === "Professional" ? 5 : 20);
    const planCredits =
      planItem.credits ||
      (planItem.billingCycle === "yearly" ? targetPlan?.yearlyCredits : targetPlan?.monthlyCredits) ||
      1000;

    updated = {
      ...existing,
      activePlans: [
        {
          planId: planItem.planId,
          planName: planItem.title,
          category: planItem.category || targetPlan?.category || "AI Receptionist",
          tier: planItem.planTier || targetPlan?.tier || "Starter",
          billingCycle: planItem.billingCycle || "monthly",
          amount: planItem.price,
          currency: planItem.currency,
          currencySymbol: planItem.currencySymbol,
          includedSeats: planSeats,
          monthlyCredits: planCredits,
        },
      ],
      planId: planItem.planId,
      planName: planItem.title,
      tier: planItem.planTier || targetPlan?.tier || "Starter",
      billingCycle: planItem.billingCycle || "monthly",
      amount: planItem.price,
      currency: planItem.currency,
      currencySymbol: planItem.currencySymbol,
      status: "Active",
      includedSeats: planSeats,
      extraSeatsPurchased: (existing.extraSeatsPurchased || 0) + additionalExtraSeats,
      planCredits,
      addonCredits: (existing.addonCredits || 0) + additionalAddonCredits,
      totalCredits: planCredits + (existing.addonCredits || 0) + additionalAddonCredits,
      creditsRemaining: Math.max(
        0,
        planCredits + (existing.addonCredits || 0) + additionalAddonCredits - (existing.creditsUsed || 0)
      ),
      recentPackages,
      recentMemberPacks,
      lastCreditTopupDate: additionalAddonCredits > 0 ? new Date().toISOString() : existing.lastCreditTopupDate,
      nextRenewalDate: new Date(
        Date.now() + (planItem.billingCycle === "yearly" ? 365 : 30) * 86400000
      ).toISOString().slice(0, 10),
    };
  } else {
    // Only credits or seats purchased without a plan
    updated = {
      ...existing,
      extraSeatsPurchased: (existing.extraSeatsPurchased || 0) + additionalExtraSeats,
      addonCredits: (existing.addonCredits || 0) + additionalAddonCredits,
      totalCredits: (existing.planCredits || 0) + (existing.addonCredits || 0) + additionalAddonCredits,
      creditsRemaining: Math.max(
        0,
        (existing.planCredits || 0) + (existing.addonCredits || 0) + additionalAddonCredits - (existing.creditsUsed || 0)
      ),
      recentPackages,
      recentMemberPacks,
      lastCreditTopupDate: additionalAddonCredits > 0 ? new Date().toISOString() : existing.lastCreditTopupDate,
    };
  }

  updateWorkspaceSubscription(workspaceId, updated);
  clearCart(workspaceId);
  return updated;
}

// ── ADD-ON PURCHASES (FR-7, FR-9) ──

export function purchaseCustomCreditsForWorkspace(workspaceId: string, credits: number): WorkspaceSubscription {
  const settings = getStoredGlobalBillingSettings();
  const sub = getWorkspaceSubscription(workspaceId);
  const cost = parseFloat((credits * settings.defaultPricePerCredit).toFixed(2));

  const updatedAddon = (sub.addonCredits || 0) + credits;
  const updatedTotal = (sub.totalCredits || 0) + credits;
  const updatedRemaining = (sub.creditsRemaining || 0) + credits;

  const recentPackages = [
    {
      packageId: `custom-cred-${Date.now()}`,
      packageName: `Custom Top-Up (${credits.toLocaleString()} Credits)`,
      credits,
      amount: cost,
      currencySymbol: settings.currencySymbol,
      purchasedAt: new Date().toISOString(),
    },
    ...(sub.recentPackages || []),
  ];

  const updated: WorkspaceSubscription = {
    ...sub,
    addonCredits: updatedAddon,
    totalCredits: updatedTotal,
    creditsRemaining: updatedRemaining,
    lastCreditTopupDate: new Date().toISOString(),
    recentPackages,
  };

  updateWorkspaceSubscription(workspaceId, updated);
  return updated;
}

export function purchaseTeamMemberPackForWorkspace(workspaceId: string, pack: TeamMemberPack): WorkspaceSubscription {
  const sub = getWorkspaceSubscription(workspaceId);
  const updatedExtraSeats = (sub.extraSeatsPurchased || 0) + pack.members;

  const recentMemberPacks = [
    {
      packId: pack.id,
      packName: pack.name,
      members: pack.members,
      amount: pack.totalPrice,
      currencySymbol: pack.currencySymbol,
      purchasedAt: new Date().toISOString(),
    },
    ...(sub.recentMemberPacks || []),
  ];

  const updated: WorkspaceSubscription = {
    ...sub,
    extraSeatsPurchased: updatedExtraSeats,
    recentMemberPacks,
  };

  updateWorkspaceSubscription(workspaceId, updated);
  return updated;
}

export function purchaseCustomTeamMembersForWorkspace(workspaceId: string, memberCount: number): WorkspaceSubscription {
  const settings = getStoredGlobalBillingSettings();
  const sub = getWorkspaceSubscription(workspaceId);
  const cost = parseFloat((memberCount * settings.defaultPricePerExtraMember).toFixed(2));
  const updatedExtraSeats = (sub.extraSeatsPurchased || 0) + memberCount;

  const recentMemberPacks = [
    {
      packId: `custom-members-${Date.now()}`,
      packName: `Custom Seats (${memberCount} Extra Members)`,
      members: memberCount,
      amount: cost,
      currencySymbol: settings.currencySymbol,
      purchasedAt: new Date().toISOString(),
    },
    ...(sub.recentMemberPacks || []),
  ];

  const updated: WorkspaceSubscription = {
    ...sub,
    extraSeatsPurchased: updatedExtraSeats,
    recentMemberPacks,
  };

  updateWorkspaceSubscription(workspaceId, updated);
  return updated;
}

// ─────────────────────────────────────────────────────────────
// PUBLIC PRICING DATA ENGINE (GET /api/public/pricing)
// ─────────────────────────────────────────────────────────────

export interface PublicPricingPlan {
  id: string;
  name: string;
  tier: PlanTier;
  category: string;
  description: string;
  monthlyPrice: number;
  yearlyPrice: number;
  discountedMonthlyPrice: number;
  currency?: string;
  currencySymbol?: string;
  monthlyCredits: number;
  includedSeats: number;
  teamMembers: string;
  isPopular: boolean;
  features: string[];
  addedFeatures: string[];
  pricingMode?: PricingMode;
  trial?: PlanTrial;
  customPricing?: EnterpriseCustomPricing;
  moduleAccess?: ModuleAccessMap;
  modules?: string[];
  featureCountryScope?: Record<string, string[]>;
  linkedTemplates?: PlanLinkedTemplate[];
}

export interface PublicPricingProduct {
  id: string; // "receptionist" | "scribe" | "ehr" | "rcm"
  name: string; // "AI Receptionist" | "AI Scribe" | "AI EHR" | "AI RCM"
  subtitle?: string;
  plans: PublicPricingPlan[];
}

export interface PublicComparisonFeatureRow {
  name: string;
  tierValues: Record<string, string | boolean>;
}

export interface PublicComparisonGroup {
  groupName: string;
  features: PublicComparisonFeatureRow[];
}

export interface PublicCreditActionItem {
  id: string;
  name: string;
  unitLabel: string;
  creditsDeducted: number;
  description?: string;
}

export interface PublicTopUpPackItem {
  id: string;
  credits: number;
  price: number;
  costPerCredit: number;
  badge?: string;
}

export interface PublicPricingData {
  yearlyDiscountPercent: number;
  products: PublicPricingProduct[];
  comparisonGroups: Record<string, PublicComparisonGroup[]>;
  templateComparisonGroups: Record<string, PublicComparisonGroup[]>;
  creditActions: PublicCreditActionItem[];
  topUpPacks: PublicTopUpPackItem[];
}

function toPublicProductId(categoryName: string): string {
  const c = categoryName.trim().toLowerCase();
  if (c.includes("reception")) return "receptionist";
  if (c === "crm" || c.includes("crm")) return "crm";
  if (c.includes("ehr")) return "ehr";
  if (c.includes("rcm")) return "rcm";
  if (c.includes("scribe")) return "scribe";
  return c.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "plan";
}

const TIER_ORDER: Record<string, number> = {
  free: 0,
  "free trial": 0,
  starter: 1,
  growth: 2,
  professional: 2,
  scale: 3,
  custom: 4,
  enterprise: 4,
};

export function getPublicPricingData(
  industryCategory: string = "Healthcare",
  country: string = "India",
  industry: string = "All"
): PublicPricingData {
  const normInd = (industryCategory || "Healthcare").trim().toLowerCase();
  const normCountry = (country || "India").trim().toLowerCase();
  const normSubIndustry = (industry || "All").trim().toLowerCase();
  const allPlans = getStoredPlans().filter(
    (p) =>
      p.isActive !== false &&
      !p.isInternalStaffOnly &&
      !p.isHiddenFromPublicPricing &&
      !(isEnterpriseTier(p.tier) && p.organizationId) &&
      (() => {
        const ind = (p.industryCategory || p.targetCategory || "").trim().toLowerCase();
        const matchesInd = ind === normInd || (isFreeTrialTier(p.tier) && (ind === "all" || ind === "global"));
        if (!matchesInd) return false;
        if (normSubIndustry && normSubIndustry !== "all") {
          const planIndustries =
            p.industries && p.industries.length > 0
              ? p.industries.map((i) => i.trim().toLowerCase())
              : [(p.industry || "All").trim().toLowerCase()];
          if (!planIndustries.includes("all") && !planIndustries.includes(normSubIndustry)) {
            return false;
          }
        }
        if (!normCountry || normCountry === "all") return true;
        const mode = getPricingMode(p.tier);
        if (mode === "free" || mode === "custom") return true;
        if (!p.countryPricing || p.countryPricing.length === 0) return true;
        return p.countryPricing.some((cp) => cp.country.trim().toLowerCase() === normCountry);
      })()
  );

  const industryPlanCats = getPlanCategoriesForIndustry(industryCategory);
  const effectiveCats =
    industryPlanCats.length > 0
      ? industryPlanCats
      : [
          { id: "fallback-rec", name: "AI Receptionist", description: "24/7 AI voice receptionist & scheduling", industryCategory },
          { id: "fallback-crm", name: "CRM", description: "Client relationship management & workflows", industryCategory },
        ];

  const products: PublicPricingProduct[] = effectiveCats.map((cat) => {
    const prodId = toPublicProductId(cat.name);
    const rawPlans = allPlans.filter((p) => (isFreeTrialTier(p.tier) ? true : isCategoryMatch(p.category, cat.name)));

    rawPlans.sort((a, b) => {
      const rankA = TIER_ORDER[(a.tier || "").toLowerCase()] || 99;
      const rankB = TIER_ORDER[(b.tier || "").toLowerCase()] || 99;
      return rankA - rankB;
    });

    const starterObj = rawPlans.find((p) => (p.tier || "").toLowerCase() === "starter");
    const growthObj = rawPlans.find((p) => (p.tier || "").toLowerCase() === "growth" || (p.tier || "").toLowerCase() === "professional");

    const starterFeatures = starterObj?.features || [];
    const growthFeatures = growthObj?.features || [];

    const plans: PublicPricingPlan[] = rawPlans.map((p) => {
      const localizedPricing = resolveCountryPricing(
        p.countryPricing,
        normCountry === "all" ? "India" : country
      );
      const monthlyPrice = localizedPricing?.monthlyPrice ?? 0;
      const yearlyPrice = localizedPricing?.yearlyPrice ?? Math.round(monthlyPrice * 12 * 0.8);
      const discountedMonthlyPrice = Math.round(monthlyPrice * 0.8);
      const currency = localizedPricing?.currency || "INR";
      const currencySymbol = localizedPricing?.currencySymbol || "₹";

      let addedFeatures: string[] = [];
      const tierLower = (p.tier || "").toLowerCase();
      if (tierLower === "starter") {
        addedFeatures = p.features;
      } else if (tierLower === "growth" || tierLower === "professional") {
        addedFeatures = p.features.filter((f) => !starterFeatures.includes(f));
      } else if (tierLower === "scale" || tierLower === "custom" || tierLower === "enterprise") {
        addedFeatures = p.features.filter((f) => !growthFeatures.includes(f) && !starterFeatures.includes(f));
      } else {
        addedFeatures = p.features;
      }

      return {
        id: p.id,
        name: p.name,
        tier: p.tier,
        category: cat.name,
        description: p.description,
        monthlyPrice,
        yearlyPrice,
        discountedMonthlyPrice,
        currency,
        currencySymbol,
        monthlyCredits: p.monthlyCredits,
        includedSeats: p.includedSeats || (tierLower === "starter" ? 3 : tierLower === "growth" ? 8 : 25),
        teamMembers: `Up to ${p.includedSeats || (tierLower === "starter" ? 3 : tierLower === "growth" ? 8 : 25)}`,
        isPopular: Boolean(p.isPopular),
        features: p.features,
        addedFeatures,
        pricingMode: getPricingMode(p.tier),
        trial: p.trial,
        customPricing: p.customPricing,
        moduleAccess: p.moduleAccess,
        modules: p.modules,
        featureCountryScope: p.featureCountryScope,
        linkedTemplates: p.linkedTemplates,
      };
    });

    if (!plans.some((p) => isEnterpriseTier(p.tier))) {
      const entSeats = 25;
      const entCredits = 25000;
      const entFeatures = [
        `Up to ${entSeats}+ team members`,
        `${entCredits.toLocaleString()} credits / mo`,
        "Custom SLA & Dedicated Account Manager",
        "Multi-location & Custom Integrations",
        "Enterprise Security, SSO & Audit Controls",
        "Custom Workflows & Priority API Access",
      ];
      const entCurrency = resolveCountryPricing(DEFAULT_COUNTRY_PRICING, normCountry === "all" ? "India" : country);
      plans.push({
        id: `public-ent-${normInd.replace(/[^a-z0-9]+/g, "-")}-${prodId}`,
        name: `${industryCategory} ${cat.name} Enterprise`,
        tier: "Enterprise",
        category: cat.name,
        description: `Custom enterprise ${cat.name} solution tailored for large ${industryCategory.toLowerCase()} organizations.`,
        monthlyPrice: 0,
        yearlyPrice: 0,
        discountedMonthlyPrice: 0,
        currency: entCurrency.currency,
        currencySymbol: entCurrency.currencySymbol,
        monthlyCredits: entCredits,
        includedSeats: entSeats,
        teamMembers: `Up to ${entSeats}+`,
        isPopular: false,
        features: [...growthFeatures, ...entFeatures],
        addedFeatures: entFeatures,
        pricingMode: "custom",
        modules: AVAILABLE_PLAN_MODULES.map((m) => m.id),
      });
    }

    return {
      id: prodId,
      name: cat.name,
      subtitle: cat.description || "",
      plans,
    };
  });

  // Build comparison groups per product (Features + Templates)
  const comparisonGroups: Record<string, PublicComparisonGroup[]> = {};
  const templateComparisonGroups: Record<string, PublicComparisonGroup[]> = {};
  products.forEach((prod) => {
    comparisonGroups[prod.id] = buildProductComparisonGroups(prod, country);
    templateComparisonGroups[prod.id] = buildProductTemplateComparisonGroups(prod, industry);
  });

  // Credit actions (Item 6)
  const creditActions: PublicCreditActionItem[] = getStoredCreditActions().map((act) => ({
    id: act.id,
    name: act.name,
    unitLabel: act.unitLabel,
    creditsDeducted: act.creditsDeducted,
    description: act.description,
  }));

  // Top-up credit packs (Item 6)
  const allPacks = getStoredCreditPackages().filter((p) => p.isActive !== false && !p.isInternalStaffOnly);
  const localizedCountry = normCountry === "all" ? "India" : country;
  const localizedPacks = allPacks.filter(
    (p) => p.country.toLowerCase() === localizedCountry.toLowerCase()
  );
  const activePacks = localizedPacks.length > 0 ? localizedPacks : allPacks;
  const refCountryPricing = resolveCountryPricing(DEFAULT_COUNTRY_PRICING, localizedCountry);

  const topUpPacks: PublicTopUpPackItem[] = activePacks.map((pkg) => {
    const localized = getPackageLocalizedPrice(pkg, localizedCountry, refCountryPricing.currency);
    const costPerCredit = pkg.credits > 0 ? parseFloat((localized.price / pkg.credits).toFixed(2)) : 0;
    return {
      id: pkg.id,
      credits: pkg.credits,
      price: localized.price,
      costPerCredit,
      badge: pkg.badge,
    };
  });

  return {
    yearlyDiscountPercent: 20,
    products,
    comparisonGroups,
    templateComparisonGroups,
    creditActions,
    topUpPacks,
  };
}

function buildProductComparisonGroups(
  prod: PublicPricingProduct,
  selectedCountry: string = "India"
): PublicComparisonGroup[] {
  const plans = prod.plans;

  // Group 1: Platform
  const platformFeatures: PublicComparisonFeatureRow[] = [
    {
      name: "Credits / month",
      tierValues: Object.fromEntries(
        plans.map((p) => [p.tier, p.monthlyCredits.toLocaleString()])
      ),
    },
    {
      name: "Team members",
      tierValues: Object.fromEntries(
        plans.map((p) => [p.tier, `Up to ${p.includedSeats}`])
      ),
    },
  ];

  // Build Feature Category groups from Feature Catalog & Feature Categories
  const tree = buildModuleTree(AVAILABLE_PLAN_MODULES);
  const catalogNodes = getStoredCatalogNodes();
  const featureCategories = getStoredFeatureCategories().filter((c) => c.isActive !== false);

  // Flatten tree nodes for lookup
  const nodeMap = new Map<string, { key: string; label: string; isDefault?: boolean }>();
  const walk = (nodes: ReturnType<typeof buildModuleTree>) => {
    for (const n of nodes) {
      nodeMap.set(n.key, { key: n.key, label: n.label, isDefault: n.isDefault });
      if (n.children?.length) walk(n.children);
    }
  };
  walk(tree);

  // Precompute effective module access per plan
  const effectiveByPlanId = new Map<string, Record<string, boolean>>();
  plans.forEach((p) => {
    const accessMap: ModuleAccessMap =
      p.moduleAccess && Object.keys(p.moduleAccess).length > 0
        ? p.moduleAccess
        : fromLegacy(tree, p.modules || [], {});
    effectiveByPlanId.set(p.id, computeEffective(tree, accessMap));
  });

  const isFeatureAvailableInPlanForCountry = (plan: PublicPricingPlan, featureKey: string): boolean => {
    const rootMod = featureKey.split(".")[0];
    const eff = effectiveByPlanId.get(plan.id) || {};
    const nodeInfo = nodeMap.get(featureKey);
    const enabledInPlan =
      Boolean(eff[featureKey]) ||
      Boolean(nodeInfo?.isDefault) ||
      Boolean(plan.modules?.includes(rootMod)) ||
      isEnterpriseTier(plan.tier);

    if (!enabledInPlan) return false;

    if (!selectedCountry || selectedCountry.toLowerCase() === "all") return true;
    const normCountry = selectedCountry.trim().toLowerCase();
    const scopeForKey = plan.featureCountryScope?.[featureKey];
    if (scopeForKey && scopeForKey.length > 0) {
      return scopeForKey.some((c) => c.trim().toLowerCase() === normCountry);
    }
    const scopeForRoot = plan.featureCountryScope?.[rootMod];
    if (scopeForRoot && scopeForRoot.length > 0) {
      return scopeForRoot.some((c) => c.trim().toLowerCase() === normCountry);
    }
    return true;
  };

  // Map each feature key to its category
  const keysByCategoryId = new Map<string, string[]>();
  featureCategories.forEach((cat) => {
    keysByCategoryId.set(cat.id, [...(cat.linkedFeatureKeys || [])]);
  });
  Object.values(catalogNodes).forEach((cn) => {
    if (cn.featureCategoryId && keysByCategoryId.has(cn.featureCategoryId)) {
      const list = keysByCategoryId.get(cn.featureCategoryId)!;
      if (!list.includes(cn.key)) list.push(cn.key);
    }
  });

  const categoryGroups: PublicComparisonGroup[] = [];
  featureCategories.forEach((cat) => {
    const keys = keysByCategoryId.get(cat.id) || [];
    const rows: PublicComparisonFeatureRow[] = [];
    const seenDisplayNames = new Set<string>();

    keys.forEach((featureKey) => {
      const catalogMeta = catalogNodes[featureKey];
      if (catalogMeta && catalogMeta.isActive === false) return;
      const treeNode = nodeMap.get(featureKey);
      if (!catalogMeta && !treeNode) return;

      const displayName =
        catalogMeta?.marketingName?.trim() ||
        catalogMeta?.name?.trim() ||
        treeNode?.label ||
        featureKey;

      if (seenDisplayNames.has(displayName.toLowerCase())) return;
      seenDisplayNames.add(displayName.toLowerCase());

      const tierValues: Record<string, boolean> = {};
      let anyEnabled = false;
      plans.forEach((p) => {
        const available = isFeatureAvailableInPlanForCountry(p, featureKey);
        tierValues[p.tier] = available;
        if (available) anyEnabled = true;
      });

      if (anyEnabled) {
        rows.push({
          name: displayName,
          tierValues,
        });
      }
    });

    if (rows.length > 0) {
      categoryGroups.push({
        groupName: cat.name,
        features: rows,
      });
    }
  });

  return [{ groupName: "Platform", features: platformFeatures }, ...categoryGroups];
}

const TEMPLATE_TYPE_LABELS: Record<PlanTemplateType, string> = {
  process: "Processes",
  workflow: "Workflows",
  automation: "Automations",
  chat_agent: "Chat Agents",
  webform: "Web Forms",
  document: "Document Templates",
  product_service: "Product / Services",
  task: "Task Templates",
  resource: "Resources",
  knowledge_base: "Knowledge Base",
  sections_fields: "Sections & Fields",
  roles_permissions: "Roles & Permissions",
};

function buildProductTemplateComparisonGroups(
  prod: PublicPricingProduct,
  selectedIndustry: string = "All"
): PublicComparisonGroup[] {
  const plans = prod.plans;
  const normInd = (selectedIndustry || "All").trim().toLowerCase();

  // Collect all templates attached to any plan in this product, or fallback to PLAN_AVAILABLE_TEMPLATES matching the industry
  const catalogById = new Map<string, PlanLinkedTemplate>();
  plans.forEach((p) => {
    (p.linkedTemplates || []).forEach((tpl) => {
      const tplInd = (tpl.industry || "All").trim().toLowerCase();
      if (normInd === "all" || tplInd === "all" || tplInd === normInd) {
        catalogById.set(tpl.id, tpl);
      }
    });
  });

  if (catalogById.size === 0) {
    PLAN_AVAILABLE_TEMPLATES.forEach((tpl) => {
      const tplInd = (tpl.industry || "All").trim().toLowerCase();
      if (normInd === "all" || tplInd === "all" || tplInd === normInd) {
        catalogById.set(tpl.id, tpl);
      }
    });
  }

  const byType = new Map<PlanTemplateType, PlanLinkedTemplate[]>();
  catalogById.forEach((tpl) => {
    const list = byType.get(tpl.type) || [];
    list.push(tpl);
    byType.set(tpl.type, list);
  });

  const groups: PublicComparisonGroup[] = [];
  (Object.keys(TEMPLATE_TYPE_LABELS) as PlanTemplateType[]).forEach((tType) => {
    const list = byType.get(tType) || [];
    if (list.length === 0) return;

    const rows: PublicComparisonFeatureRow[] = list.map((tpl) => ({
      name: tpl.service && tpl.service !== "All" ? `${tpl.name} (${tpl.service})` : tpl.name,
      tierValues: Object.fromEntries(
        plans.map((p) => {
          const explicitlyLinked = (p.linkedTemplates || []).some((lt) => lt.id === tpl.id);
          const included =
            explicitlyLinked ||
            isEnterpriseTier(p.tier) ||
            ((p.linkedTemplates || []).length === 0 && tpl.industry === "All");
          return [p.tier, included];
        })
      ),
    }));

    groups.push({
      groupName: TEMPLATE_TYPE_LABELS[tType],
      features: rows,
    });
  });

  return groups;
}

