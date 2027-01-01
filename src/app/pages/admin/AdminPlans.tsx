/**
 * AdminPlans.tsx
 * Path: src/app/pages/admin/AdminPlans.tsx
 *
 * Dedicated Admin Console for Plans, Credits, Team Member Pricing, Credit Actions, and Plan Assignment.
 * Implements PRD: MantraAssist Billing: Plans, Packs and Credit Deduction.
 * Admin owns Plan and Credit Package creation/editing (FR-1 through FR-15).
 * Changes here are the single source of truth for customer-facing MantraAssist workspaces.
 */

import React, { useState, useEffect, useMemo } from "react";
import {
  COUPONS_CHANGED_EVENT,
  getAdminCoupons,
  getCouponStatus,
  toggleCouponStatus,
  type Coupon,
} from "../../../lib/couponsStore";
import { canAdminRoleAction } from "../../../lib/adminRolesStore";
import { useAuth } from "../../context/AuthContext";
import CouponDrawer from "../../components/coupons/CouponDrawer";
import {
  CreditCard,
  Coins,
  Plus,
  Edit2,
  Trash2,
  Copy,
  Check,
  X,
  Globe,
  Sparkles,
  Shield,
  Eye,
  EyeOff,
  Tag,
  Search,
  Filter,
  AlertTriangle,
  Building2,
  ArrowUpRight,
  SlidersHorizontal,
  ChevronDown,
  Layers,
  Lock,
  Users,
  Activity,
  Workflow,
  FileText,
  FormInput,
  PhoneCall,
  MessageSquare,
  Mail,
  Zap,
  Save,
  CheckSquare,
  Square,
  Star,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import PlanModuleTreeEditor from "../../components/billing/PlanModuleTreeEditor";
import { buildModuleTree, fromLegacy, type ModuleAccessMap } from "../../../lib/planModuleTree";
import {
  DEFAULT_TRIAL,
  TRIAL_MAX_DAYS,
  TRIAL_MIN_DAYS,
  getPricingMode,
  normalizeTier,
  normalizeTrial,
  tierSupportsTrial,
  validatePlanRules,
} from "../../../lib/planRules";
import {
  IndustryPlan,
  CreditPackage,
  TeamMemberPack,
  GlobalBillingSettings,
  CreditAction,
  PlanLinkedTemplate,
  PlanTier,
  PLAN_CATEGORIES,
  PlanCategory,
  AdminPlanCategory,
  getStoredPlanCategories,
  savePlanCategory,
  deletePlanCategory,
  isCategoryMatchingScope,
  getPlanCategoriesForScope,
  getPlanCategoriesForIndustry,
  isFreeTrialTier,
  isEnterpriseTier,
  isCustomTier,
  isCategoryMatch,
  CountryPricing,
  CountryPackagePrice,
  getDefaultPackageCountryPricing,
  getStoredPlans,
  savePlan,
  deriveLegacyModules,
  deletePlan,
  getStoredCreditPackages,
  saveCreditPackage,
  deleteCreditPackage,
  getStoredTeamMemberPacks,
  saveTeamMemberPack,
  deleteTeamMemberPack,
  getStoredGlobalBillingSettings,
  saveGlobalBillingSettings,
  getStoredCreditActions,
  saveCreditAction,
  deleteCreditAction,
  getStoredSubscriptions,
  AVAILABLE_PLAN_MODULES,
  PLAN_AVAILABLE_TEMPLATES,
  SUPPORTED_COUNTRIES,
  DEFAULT_COUNTRY_PRICING,
  PLANS_BILLING_CHANGED_EVENT,
} from "../../../lib/plansBillingStore";
function getStoredOrgOptions(): Array<{ id: string; name: string }> {
  try {
    const raw = localStorage.getItem("mantra_organizations_v1");
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.map((o: any) => ({ id: o.id, name: o.name || o.id }));
  } catch {
    return [];
  }
}

import {
  INITIAL_CATEGORIES,
  INITIAL_INDUSTRIES,
  STANDARD_LOCATIONS,
  getIndustriesForCategory,
} from "../../../data/industryReferenceData";
import { TableComponent, TableColumn, TableRowAction } from "../../components/ui/TableComponent";
import PageHeader from "../../components/layout/PageHeader";
import PageTopBar from "../../components/layout/PageTopBar";
import DrawerShell from "../../components/ui/DrawerShell";
import PremiumSelect from "../../components/ui/PremiumSelect";
import { InfoTooltip } from "../../components/help/InfoTooltip";
import type { PlanTemplateType } from "../../../lib/plansBillingStore";
import { AdminControlAccordion } from "./components/AdminControlAccordion";
import { AdminScopingRulesEditor } from "./components/AdminScopingRulesEditor";
import { AdminMultiSelectDropdown } from "./components/AdminMultiSelectDropdown";
import type { ScopingRule } from "../../context/FieldRegistryContext";

function getScopingSummary(scopingRules?: ScopingRule[], fallbackCategory?: string, fallbackIndustry?: string): string {
  const rules = scopingRules || [];
  if (rules.length === 0) {
    if (fallbackCategory && fallbackCategory !== "Global / Cross-Domain" && fallbackCategory !== "Global" && fallbackCategory !== "All") {
      return `${fallbackCategory} (All industries, All countries)`;
    }
    return "All industries, All countries";
  }

  const categories = new Set<string>();
  const industries = new Set<string>();
  const locations = new Set<string>();

  for (const r of rules) {
    if (r.industryCategory && r.industryCategory !== "All" && r.industryCategory !== "Global") {
      categories.add(r.industryCategory);
    }
    if (r.industries && r.industries.length > 0) {
      for (const ind of r.industries) {
        if (ind && ind !== "All") industries.add(ind);
      }
    }
    if (r.locations && r.locations.length > 0) {
      for (const loc of r.locations) {
        if (loc && loc !== "All") locations.add(loc);
      }
    }
  }

  const isAllCats = categories.size === 0;
  const isAllInds = industries.size === 0;
  const isAllLocs = locations.size === 0;

  if (isAllCats && isAllInds && isAllLocs) {
    return "All industries, All countries";
  }

  const catPrefix = categories.size === 1 ? Array.from(categories)[0] : `${categories.size} categories`;

  let indCount = industries.size;
  if (isAllInds) {
    if (!isAllCats) {
      let total = 0;
      for (const cat of categories) {
        total += getIndustriesForCategory(cat).length;
      }
      indCount = total > 0 ? total : INITIAL_INDUSTRIES.length;
    } else {
      indCount = INITIAL_INDUSTRIES.length;
    }
  }

  let locCount = locations.size;
  if (isAllLocs) {
    locCount = STANDARD_LOCATIONS.length;
  }

  if (categories.size === 1) {
    return `${catPrefix} (${isAllInds ? "All industries" : `${indCount} ${indCount === 1 ? "industry" : "industries"}`}, ${isAllLocs ? "All countries" : `${locCount} ${locCount === 1 ? "country" : "countries"}`})`;
  }

  return `${catPrefix}, ${indCount} ${indCount === 1 ? "industry" : "industries"}, ${locCount} ${locCount === 1 ? "country" : "countries"}`;
}

type AdminBillingTab = "plans" | "plan-categories" | "packed-pricing" | "credit-actions" | "credit-pricing" | "team-pricing" | "coupons";
type PackedPricingMode = "team" | "credits";

export default function AdminPlans() {
  const [activeTab, setActiveTab] = useState<AdminBillingTab>("plans");
  const [packedPricingMode, setPackedPricingMode] = useState<PackedPricingMode>("team");

  // Stores
  const [plans, setPlans] = useState<IndustryPlan[]>([]);
  const [creditPackages, setCreditPackages] = useState<CreditPackage[]>([]);
  const [teamPacks, setTeamPacks] = useState<TeamMemberPack[]>([]);
  const [globalSettings, setGlobalSettings] = useState<GlobalBillingSettings>(getStoredGlobalBillingSettings());
  const [creditActions, setCreditActions] = useState<CreditAction[]>([]);
  const [subscriptions, setSubscriptions] = useState(getStoredSubscriptions());

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [tierFilter, setTierFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState<"All" | "Active" | "Inactive">("All");

  // Plan Drawer State
  const [isPlanDrawerOpen, setIsPlanDrawerOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<IndustryPlan | null>(null);
  const [duplicatingFromTier, setDuplicatingFromTier] = useState<PlanTier | null>(null);
  const [planDrawerTab, setPlanDrawerTab] = useState<"general" | "features" | "templates" | "pricing">("general");
  const [maxVisitedStep, setMaxVisitedStep] = useState(0);
  const [trialUnit, setTrialUnit] = useState<"days" | "weeks">("days");
  const moduleTree = useMemo(() => buildModuleTree(AVAILABLE_PLAN_MODULES), []);
  const [expandedModuleIds, setExpandedModuleIds] = useState<string[]>([]);

  // Plan Form State (FR-1, FR-2, FR-3, FR-4)
  const [planForm, setPlanForm] = useState<Omit<IndustryPlan, "id" | "createdAt" | "updatedAt">>({
    name: "",
    category: "AI Receptionist",
    tier: "Starter",
    industry: "All",
    industries: [],
    targetCategory: "Global",
    scopingRules: [],
    description: "",
    includedSeats: 2, // FR-1
    monthlyCredits: 1000,
    yearlyCredits: 12000,
    isActive: true,
    isPopular: false,
    isInternalStaffOnly: false,
    features: ["2 team members included", "1,000 voice & workflow credits", "AI Voice Receptionist"],
    modules: ["telephony", "clients", "appointments"],
    moduleFeatures: {
      telephony: ["24/7 AI Voice Answering Agent", "Inbound & Outbound Calling"],
      clients: ["Contact Management & History"],
      appointments: ["Online Booking Widget"],
    },
    linkedTemplates: [],
    linkedProcessTemplates: [],
    countryPricing: [...DEFAULT_COUNTRY_PRICING],
    trial: { ...DEFAULT_TRIAL },
    moduleAccess: {},
    featureCountryScope: {},
  });
  const [rawFeaturesText, setRawFeaturesText] = useState("");

  // Template Tab Filter state inside Plan Drawer
  const [templateTypeFilter, setTemplateTypeFilter] = useState<"all" | PlanTemplateType>("all");
  const [templateIndustryFilter, setTemplateIndustryFilter] = useState<string>("all");
  const [templateSearchQuery, setTemplateSearchQuery] = useState("");
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<Set<any>>(new Set());

  // Inline Plan Category creation inside Plan Drawer
  const [showInlineCategoryInput, setShowInlineCategoryInput] = useState(false);
  const [newInlineCategoryName, setNewInlineCategoryName] = useState("");

  // Credit Package Drawer State
  const [isCreditDrawerOpen, setIsCreditDrawerOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<CreditPackage | null>(null);
  const [packageForm, setPackageForm] = useState<Omit<CreditPackage, "id" | "createdAt">>({
    name: "",
    credits: 1000,
    pricePerCredit: 0.045,
    totalPrice: 45,
    country: "United States",
    currency: "USD",
    currencySymbol: "$",
    isActive: true,
    isInternalStaffOnly: false,
    badge: "",
    countryPricing: getDefaultPackageCountryPricing(45),
  });

  // Team Member Pack Drawer State
  const [isTeamPackDrawerOpen, setIsTeamPackDrawerOpen] = useState(false);
  const [editingTeamPack, setEditingTeamPack] = useState<TeamMemberPack | null>(null);
  const [teamPackForm, setTeamPackForm] = useState<Omit<TeamMemberPack, "id" | "createdAt">>({
    name: "",
    members: 5,
    totalPrice: 90,
    currencySymbol: "$",
    badge: "",
    isActive: true,
    countryPricing: getDefaultPackageCountryPricing(90),
  });

  // Credit Action Edit Modal State
  const [isActionModalOpen, setIsActionModalOpen] = useState(false);
  const [editingAction, setEditingAction] = useState<CreditAction | null>(null);
  const [actionForm, setActionForm] = useState<CreditAction>({
    id: "",
    name: "",
    unitLabel: "per unit",
    creditsDeducted: 1,
    linkedFeature: "Calls",
    description: "",
  });

  // Plan Categories Store & Drawer State
  const [planCategories, setPlanCategories] = useState<AdminPlanCategory[]>([]);
  const [isCategoryDrawerOpen, setIsCategoryDrawerOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<AdminPlanCategory | null>(null);
  const [categoryForm, setCategoryForm] = useState<{
    name: string;
    description: string;
    industryCategory: string;
    isActive: boolean;
  }>({
    name: "",
    description: "",
    industryCategory: "Healthcare",
    isActive: true,
  });

  const orgOptions = useMemo(() => getStoredOrgOptions(), [plans, isPlanDrawerOpen]);

  // Dynamically compute available categories based on selected Industry Category
  const availablePlanCategories = useMemo(() => {
    return getPlanCategoriesForIndustry(planForm.industryCategory || planForm.targetCategory);
  }, [planCategories, planForm.industryCategory, planForm.targetCategory]);

  const loadData = () => {
    setPlans(getStoredPlans());
    setPlanCategories(getStoredPlanCategories());
    setCreditPackages(getStoredCreditPackages());
    setTeamPacks(getStoredTeamMemberPacks());
    setGlobalSettings(getStoredGlobalBillingSettings());
    setCreditActions(getStoredCreditActions());
    setSubscriptions(getStoredSubscriptions());
  };

  useEffect(() => {
    loadData();
    const handleSync = () => loadData();
    window.addEventListener(PLANS_BILLING_CHANGED_EVENT, handleSync);
    return () => window.removeEventListener(PLANS_BILLING_CHANGED_EVENT, handleSync);
  }, []);

  // Filtered Plans
  const filteredPlans = useMemo(() => {
    return plans.filter((p) => {
      const matchQuery =
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.targetCategory.toLowerCase().includes(searchQuery.toLowerCase());

      const matchCategory =
        categoryFilter === "All" ||
        (categoryFilter === "Global" &&
          (!p.scopingRules || p.scopingRules.length === 0 || p.targetCategory === "Global")) ||
        Boolean(p.scopingRules && p.scopingRules.some((r) => r.industryCategory?.toLowerCase() === categoryFilter.toLowerCase())) ||
        p.targetCategory.toLowerCase() === categoryFilter.toLowerCase();

      const matchTier = tierFilter === "All" || normalizeTier(p.tier) === tierFilter;

      let matchStatus = true;
      if (statusFilter === "Active") matchStatus = p.isActive;
      if (statusFilter === "Inactive") matchStatus = !p.isActive;

      return matchQuery && matchCategory && matchTier && matchStatus;
    });
  }, [plans, searchQuery, categoryFilter, tierFilter, statusFilter]);

  // Filtered Credit Packages
  const filteredPackages = useMemo(() => {
    return creditPackages.filter((pkg) => {
      const matchQuery =
        pkg.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pkg.country.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pkg.currency.toLowerCase().includes(searchQuery.toLowerCase());

      let matchStatus = true;
      if (statusFilter === "Active") matchStatus = pkg.isActive;
      if (statusFilter === "Inactive") matchStatus = !pkg.isActive;

      return matchQuery && matchStatus;
    });
  }, [creditPackages, searchQuery, statusFilter]);

  // Filtered Team Member Packs
  const filteredTeamPacks = useMemo(() => {
    if (!searchQuery.trim()) return teamPacks;
    const q = searchQuery.toLowerCase();
    return teamPacks.filter((p) => p.name.toLowerCase().includes(q) || String(p.members).includes(q));
  }, [teamPacks, searchQuery]);

  const { role } = useAuth();
  const canEditCoupons = canAdminRoleAction(role, "plans_billing", "write");

  // ── COUPONS STATE ──
  const [adminCoupons, setAdminCoupons] = useState<Coupon[]>(() => getAdminCoupons());
  const [couponTypeFilter, setCouponTypeFilter] = useState<"all" | "flat" | "percent">("all");
  const [couponStatusFilter, setCouponStatusFilter] = useState<"all" | "active" | "scheduled" | "expired" | "inactive">("all");
  const [isCouponDrawerOpen, setIsCouponDrawerOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);

  useEffect(() => {
    const syncCoupons = () => setAdminCoupons(getAdminCoupons());
    window.addEventListener(COUPONS_CHANGED_EVENT, syncCoupons);
    return () => window.removeEventListener(COUPONS_CHANGED_EVENT, syncCoupons);
  }, []);

  const filteredAdminCoupons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return adminCoupons.filter((c) => {
      if (q && !c.code.toLowerCase().includes(q)) return false;
      if (couponTypeFilter !== "all" && c.type !== couponTypeFilter) return false;
      if (couponStatusFilter !== "all" && getCouponStatus(c) !== couponStatusFilter) return false;
      return true;
    });
  }, [adminCoupons, searchQuery, couponTypeFilter, couponStatusFilter]);

  const couponColumns: TableColumn<Coupon>[] = useMemo(() => [
    {
      id: "code",
      header: "Code",
      render: (c) => (
        <span className="font-mono font-semibold text-xs text-fg">{c.code}</span>
      ),
    },
    {
      id: "type",
      header: "Type",
      render: (c) => <span className="text-xs capitalize text-fg-secondary">{c.type}</span>,
    },
    {
      id: "value",
      header: "Value",
      render: (c) => (
        <span className="text-xs font-semibold text-fg">
          {c.type === "percent" ? `${c.value}%` : `${c.currency || "USD"} ${c.value}`}
        </span>
      ),
    },
    {
      id: "duration",
      header: "Duration",
      render: (c) => <span className="text-xs capitalize text-fg-secondary">{c.duration}</span>,
    },
    {
      id: "effectiveFrom",
      header: "Effective From",
      render: (c) => <span className="text-xs text-fg-muted">{c.effectiveFrom || "—"}</span>,
    },
    {
      id: "effectiveTo",
      header: "Effective To",
      render: (c) => <span className="text-xs text-fg-muted">{c.effectiveTo || "No expiry"}</span>,
    },
    {
      id: "plans",
      header: "Plans",
      render: (c) => (
        <span className="text-xs text-fg-secondary">
          {c.planIds && c.planIds.length > 0 ? `${c.planIds.length} selected` : "All plans"}
        </span>
      ),
    },
    {
      id: "countries",
      header: "Countries",
      render: (c) => (
        <span className="text-xs text-fg-secondary">
          {c.countries && c.countries.length > 0 ? c.countries.join(", ") : "All countries"}
        </span>
      ),
    },
    {
      id: "isPublic",
      header: "Public",
      render: (c) => (
        <span className="text-xs text-fg-secondary">{c.isPublic ? "Yes" : "No"}</span>
      ),
    },
    {
      id: "status",
      header: "Active",
      render: (c) => {
        const st = getCouponStatus(c);
        const isExpired = st === "expired";
        const isOn = !isExpired && c.isActive;
        const canToggle = canEditCoupons && !isExpired;
        return (
          <div
            className="flex items-center gap-2"
            onClick={(e) => e.stopPropagation()}
            title={isExpired ? `Expired on ${c.effectiveTo}` : undefined}
          >
            <button
              type="button"
              role="switch"
              aria-checked={isOn}
              disabled={!canToggle}
              onClick={() => {
                if (!canToggle) return;
                toggleCouponStatus(c.id);
                setAdminCoupons(getAdminCoupons());
              }}
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                !canToggle ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
              } ${isOn ? "bg-primary-600" : "bg-surface-strong-alt"}`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                  isOn ? "translate-x-4.5" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        );
      },
    },
  ], [canEditCoupons]);

  // Filtered Credit Actions
  const filteredCreditActions = useMemo(() => {
    if (!searchQuery.trim()) return creditActions;
    const q = searchQuery.toLowerCase();
    return creditActions.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.linkedFeature.toLowerCase().includes(q) ||
        (a.description && a.description.toLowerCase().includes(q))
    );
  }, [creditActions, searchQuery]);

  // Filtered Templates in Plan Drawer
  const drawerIndustryOptions = useMemo(() => {
    const indCat = planForm.industryCategory || "Healthcare";
    return getIndustriesForCategory(indCat === "All" ? "" : indCat);
  }, [planForm.industryCategory]);

  const filteredDrawerTemplates = useMemo(() => {
    const planInds = (planForm.industries || []).map((i) => i.toLowerCase());
    return PLAN_AVAILABLE_TEMPLATES.filter((tpl) => {
      const matchType = templateTypeFilter === "all" || tpl.type === templateTypeFilter;
      const tplIndLower = tpl.industry.toLowerCase();
      const matchIndustry =
        templateIndustryFilter !== "all"
          ? tpl.industry === "All" || tplIndLower === templateIndustryFilter.toLowerCase()
          : planInds.length > 0
          ? tpl.industry === "All" || planInds.includes(tplIndLower)
          : true;
      const matchQuery =
        !templateSearchQuery.trim() ||
        tpl.name.toLowerCase().includes(templateSearchQuery.toLowerCase()) ||
        tpl.industry.toLowerCase().includes(templateSearchQuery.toLowerCase());
      return matchType && matchIndustry && matchQuery;
    });
  }, [templateTypeFilter, templateIndustryFilter, templateSearchQuery, planForm.industries]);

  // Filtered Plan Categories
  const filteredPlanCategories = useMemo(() => {
    return planCategories.filter((cat) => {
      const matchQuery =
        cat.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (cat.description || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (cat.scopingRules &&
          cat.scopingRules.some(
            (r) =>
              (r.industryCategory || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
              (r.industries || []).some((i) => i.toLowerCase().includes(searchQuery.toLowerCase()))
          ));
      return matchQuery;
    });
  }, [planCategories, searchQuery]);

  // ── PLAN CATEGORY HANDLERS ──
  const handleOpenCreateCategory = () => {
    setEditingCategory(null);
    setCategoryForm({
      name: "",
      description: "",
      industryCategory: "Healthcare",
      isActive: true,
    });
    setIsCategoryDrawerOpen(true);
  };

  const handleOpenEditCategory = (cat: AdminPlanCategory) => {
    setEditingCategory(cat);
    setCategoryForm({
      name: cat.name,
      description: cat.description || "",
      industryCategory: cat.industryCategory || cat.scopingRules?.[0]?.industryCategory || "Healthcare",
      isActive: cat.isActive !== false,
    });
    setIsCategoryDrawerOpen(true);
  };

  const handleSaveCategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryForm.name.trim()) {
      toast.error("Category name is required");
      return;
    }
    const item: AdminPlanCategory = {
      id: editingCategory ? editingCategory.id : `pcat-${Date.now()}`,
      name: categoryForm.name.trim(),
      description: categoryForm.description.trim(),
      industryCategory: categoryForm.industryCategory || "Healthcare",
      isActive: categoryForm.isActive,
      createdAt: editingCategory?.createdAt,
    };
    savePlanCategory(item);
    loadData();
    setIsCategoryDrawerOpen(false);
    toast.success(editingCategory ? `Updated category "${item.name}"` : `Created plan category "${item.name}"`);
  };

  const handleDeleteCategoryConfirm = (id: string, name: string) => {
    const plansUsing = plans.filter((p) => isCategoryMatch(p.category, name));
    if (plansUsing.length > 0) {
      toast.error(`Cannot delete category "${name}" because it is currently used by ${plansUsing.length} plan(s).`);
      return;
    }
    if (window.confirm(`Are you sure you want to delete the plan category "${name}"?`)) {
      deletePlanCategory(id);
      loadData();
      toast.success(`Category "${name}" deleted`);
    }
  };

  const handleToggleCategoryActive = (cat: AdminPlanCategory) => {
    const updated = { ...cat, isActive: !cat.isActive };
    savePlanCategory(updated);
    loadData();
    toast.success(`Category "${cat.name}" is now ${updated.isActive ? "active" : "inactive"}`);
  };

  // ── PLAN HANDLERS ──
  const handleOpenCreatePlan = () => {
    setEditingPlan(null);
    setDuplicatingFromTier(null);
    const initialFeats = [
      "2 team members included",
      "1,000 Included Voice & Chat Credits / mo",
      "AI Voice Receptionist agent",
      "Multi-channel Chat & Call logs",
      "Automated Scheduling & Confirmations",
    ];
    setPlanForm({
      name: "",
      category: "AI Receptionist",
      tier: "Starter",
      industryCategory: "Healthcare",
      industry: "All",
      industries: [],
      targetCategory: "Healthcare",
      trialDurationDays: 14,
      organizationId: "",
      organizationName: "",
      isHiddenFromPublicPricing: false,
      scopingRules: [],
      description: "",
      includedSeats: 2,
      monthlyCredits: 1000,
      yearlyCredits: 12000,
      isActive: true,
      isPopular: false,
      isInternalStaffOnly: false,
      features: initialFeats,
      modules: ["telephony", "clients", "appointments"],
      moduleFeatures: {
        telephony: ["24/7 AI Voice Answering Agent", "Inbound & Outbound Calling"],
        clients: ["Contact Management & History"],
        appointments: ["Online Booking Widget"],
      },
      linkedTemplates: [PLAN_AVAILABLE_TEMPLATES[0], PLAN_AVAILABLE_TEMPLATES[1]],
      linkedProcessTemplates: ["proc-1", "proc-2"],
      countryPricing: JSON.parse(JSON.stringify(DEFAULT_COUNTRY_PRICING)),
      trial: { ...DEFAULT_TRIAL },
      moduleAccess: fromLegacy(
        buildModuleTree(AVAILABLE_PLAN_MODULES),
        ["telephony", "clients", "appointments"],
        {
          telephony: ["24/7 AI Voice Answering Agent", "Inbound & Outbound Calling"],
          clients: ["Contact Management & History"],
          appointments: ["Online Booking Widget"],
        }
      ),
      featureCountryScope: {},
    });
    setRawFeaturesText(initialFeats.join(", "));
    setMaxVisitedStep(0);
    setPlanDrawerTab("general");
    setExpandedModuleIds([]);
    setIsPlanDrawerOpen(true);
  };

  const handleOpenEditPlan = (plan: IndustryPlan) => {
    setEditingPlan(plan);
    setDuplicatingFromTier(null);
    setPlanForm({
      name: plan.name,
      category: plan.category || "",
      tier: normalizeTier(plan.tier) as PlanTier,
      industryCategory: plan.industryCategory || plan.targetCategory || "Healthcare",
      industry: plan.industry || "All",
      industries:
        plan.industries && plan.industries.length > 0
          ? [...plan.industries]
          : plan.industry && plan.industry !== "All"
          ? [plan.industry]
          : [],
      targetCategory: plan.targetCategory || plan.industryCategory || "Healthcare",
      trialDurationDays: plan.trialDurationDays || 14,
      organizationId: plan.organizationId || "",
      organizationName: plan.organizationName || "",
      isHiddenFromPublicPricing: Boolean(plan.isHiddenFromPublicPricing),
      scopingRules: plan.scopingRules ? [...plan.scopingRules] : [],
      description: plan.description,
      includedSeats: plan.includedSeats || 2,
      monthlyCredits: plan.monthlyCredits,
      yearlyCredits: plan.yearlyCredits,
      isActive: plan.isActive,
      isPopular: plan.isPopular,
      isInternalStaffOnly: plan.isInternalStaffOnly,
      features: [...plan.features],
      modules: plan.modules ? [...plan.modules] : ["telephony", "clients"],
      moduleFeatures: plan.moduleFeatures ? JSON.parse(JSON.stringify(plan.moduleFeatures)) : {},
      linkedTemplates: plan.linkedTemplates ? [...plan.linkedTemplates] : [],
      linkedProcessTemplates: [...plan.linkedProcessTemplates],
      countryPricing: JSON.parse(JSON.stringify(plan.countryPricing)),
      trial: normalizeTrial(plan.trial, plan.tier),
      moduleAccess:
        plan.moduleAccess || fromLegacy(buildModuleTree(AVAILABLE_PLAN_MODULES), plan.modules, plan.moduleFeatures),
      featureCountryScope: plan.featureCountryScope ? JSON.parse(JSON.stringify(plan.featureCountryScope)) : {},
    });
    setRawFeaturesText(plan.features.join(", "));
    setMaxVisitedStep(3);
    setPlanDrawerTab("general");
    setExpandedModuleIds([]);
    setIsPlanDrawerOpen(true);
  };

  const handleDuplicatePlan = (plan: IndustryPlan) => {
    const sourceTier = normalizeTier(plan.tier) as PlanTier;
    setEditingPlan(null);
    setDuplicatingFromTier(sourceTier);
    setPlanForm({
      name: `${plan.name} (Copy)`,
      category: plan.category || "",
      tier: sourceTier,
      industryCategory: plan.industryCategory || plan.targetCategory || "Healthcare",
      industry: plan.industry || "All",
      industries:
        plan.industries && plan.industries.length > 0
          ? [...plan.industries]
          : plan.industry && plan.industry !== "All"
          ? [plan.industry]
          : [],
      targetCategory: plan.targetCategory || plan.industryCategory || "Healthcare",
      trialDurationDays: plan.trialDurationDays || 14,
      organizationId: plan.organizationId || "",
      organizationName: plan.organizationName || "",
      isHiddenFromPublicPricing: Boolean(plan.isHiddenFromPublicPricing),
      scopingRules: plan.scopingRules ? [...plan.scopingRules] : [],
      description: plan.description,
      includedSeats: plan.includedSeats || 2,
      monthlyCredits: plan.monthlyCredits,
      yearlyCredits: plan.yearlyCredits,
      isActive: plan.isActive,
      isPopular: false,
      isInternalStaffOnly: plan.isInternalStaffOnly,
      features: [...plan.features],
      modules: plan.modules ? [...plan.modules] : ["telephony", "clients"],
      moduleFeatures: plan.moduleFeatures ? JSON.parse(JSON.stringify(plan.moduleFeatures)) : {},
      linkedTemplates: plan.linkedTemplates ? [...plan.linkedTemplates] : [],
      linkedProcessTemplates: [...plan.linkedProcessTemplates],
      countryPricing: JSON.parse(JSON.stringify(plan.countryPricing)),
      trial: normalizeTrial(plan.trial, plan.tier),
      moduleAccess:
        plan.moduleAccess || fromLegacy(buildModuleTree(AVAILABLE_PLAN_MODULES), plan.modules, plan.moduleFeatures),
      featureCountryScope: plan.featureCountryScope ? JSON.parse(JSON.stringify(plan.featureCountryScope)) : {},
    });
    setRawFeaturesText(plan.features.join(", "));
    setMaxVisitedStep(3);
    setPlanDrawerTab("general");
    setExpandedModuleIds([]);
    setIsPlanDrawerOpen(true);
    toast.info(`Change the plan tier from "${sourceTier}" before saving the duplicated plan.`);
  };

  const pricingMode = getPricingMode(planForm.tier);
  const isEnterpriseShowcase = isEnterpriseTier(planForm.tier);
  const visibleTabs = useMemo(
    () =>
      (isEnterpriseShowcase
        ? [{ id: "general", label: "1. General & Marketing Content" }]
        : [
            { id: "general", label: "1. General & Quotas" },
            { id: "features", label: "2. Modules & Features" },
            { id: "templates", label: "3. Templates" },
            ...(pricingMode === "fixed"
              ? [{ id: "pricing", label: "4. Country Pricing" }]
              : pricingMode === "custom"
                ? [{ id: "pricing", label: "4. Custom pricing" }]
                : []),
          ]) as Array<{ id: "general" | "features" | "templates" | "pricing"; label: string }>,
    [pricingMode, isEnterpriseShowcase]
  );
  const currentStepIndex = Math.max(0, visibleTabs.findIndex((t) => t.id === planDrawerTab));
  const isLastStep = currentStepIndex === visibleTabs.length - 1;

  // If the Tier changes and the active tab no longer applies, land on the last visible tab.
  useEffect(() => {
    if (!visibleTabs.some((t) => t.id === planDrawerTab)) {
      setPlanDrawerTab(visibleTabs[visibleTabs.length - 1].id);
    }
  }, [visibleTabs, planDrawerTab]);

  /** Returns the first validation error for a tab, or null. */
  const validateTab = (tab: string): string | null => {
    if (tab === "general") {
      if (!planForm.name.trim()) return "Please enter a plan name";
      if (duplicatingFromTier && normalizeTier(planForm.tier) === duplicatingFromTier) {
        return `Please change the Tier from "${duplicatingFromTier}". Two plans cannot share the same tier.`;
      }
      if (isCustomTier(planForm.tier) && !planForm.organizationId) {
        return "Please select a target organization for the Custom plan";
      }
      const trialErrors = validatePlanRules({
        tier: planForm.tier,
        countryPricing:
          pricingMode === "fixed"
            ? [{ monthlyPrice: 1, yearlyPrice: 1, isDefault: true }]
            : [],
        trial: normalizeTrial(planForm.trial, planForm.tier),
      });
      if (trialErrors.length) return trialErrors[0];
    }
    if (tab === "features") {
      const hasModuleAccess = Object.values(planForm.moduleAccess || {}).some((v) => v === "yes");
      if (!hasModuleAccess && planForm.features.map((f) => f.trim()).filter(Boolean).length === 0) {
        return "Please enable at least one module or provide one feature item";
      }
    }
    if (tab === "pricing" && pricingMode === "fixed") {
      const errs = validatePlanRules({ tier: planForm.tier, countryPricing: planForm.countryPricing });
      if (errs.length) return errs[0];
    }
    return null;
  };

  const handleGoNext = () => {
    const err = validateTab(planDrawerTab);
    if (err) {
      toast.error(err);
      return;
    }
    const nextIdx = Math.min(visibleTabs.length - 1, currentStepIndex + 1);
    setMaxVisitedStep((m) => Math.max(m, nextIdx));
    setPlanDrawerTab(visibleTabs[nextIdx].id);
  };

  const handleGoBack = () => {
    setPlanDrawerTab(visibleTabs[Math.max(0, currentStepIndex - 1)].id);
  };

  const persistCurrentPlan = () => {
    for (const t of visibleTabs) {
      const err = validateTab(t.id);
      if (err) {
        toast.error(err);
        setPlanDrawerTab(t.id);
        return;
      }
    }

    const moduleAccess: ModuleAccessMap = planForm.moduleAccess || {};
    const legacy = deriveLegacyModules(moduleAccess);
    let cleanedFeatures = planForm.features.map((f) => f.trim()).filter(Boolean);
    if (cleanedFeatures.length === 0) {
      const fromMods = Object.values(legacy.moduleFeatures).flat();
      cleanedFeatures = fromMods.length > 0 ? fromMods : legacy.modules;
    }
    const isFree = pricingMode === "free";
    const isEntShowcase = isEnterpriseTier(planForm.tier);
    const isCustom = isCustomTier(planForm.tier);
    const indCat = isFree ? (planForm.industryCategory || "All") : (planForm.industryCategory || "Healthcare");
    const countryPricing =
      isCustom || isEntShowcase
        ? []
        : isFree
        ? planForm.countryPricing.map((cp) => ({ ...cp, monthlyPrice: 0, yearlyPrice: 0 }))
        : planForm.countryPricing;
    const planToSave: IndustryPlan = {
      ...planForm,
      pricingMode,
      trial: normalizeTrial(planForm.trial, planForm.tier),
      moduleAccess,
      modules: isEntShowcase ? AVAILABLE_PLAN_MODULES.map((m) => m.id) : legacy.modules,
      moduleFeatures: legacy.moduleFeatures,
      category: isFree ? "" : isCustom ? (planForm.category || "Custom") : (planForm.category || "AI Receptionist"),
      industryCategory: indCat,
      targetCategory: indCat === "All" ? "Global" : indCat,
      trialDurationDays: isFree ? Math.max(1, planForm.trialDurationDays || 14) : undefined,
      organizationId: isCustom ? planForm.organizationId : undefined,
      organizationName: isCustom ? planForm.organizationName : undefined,
      isHiddenFromPublicPricing: false,
      yearlyCredits: isFree || isEntShowcase ? 0 : planForm.yearlyCredits,
      countryPricing,
      scopingRules: [],
      features: cleanedFeatures,
      id: editingPlan ? editingPlan.id : `plan-${Date.now()}`,
      createdAt: editingPlan ? editingPlan.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const ruleErrors = validatePlanRules(planToSave);
    if (ruleErrors.length) {
      toast.error(ruleErrors[0]);
      return;
    }

    savePlan(planToSave);
    setDuplicatingFromTier(null);
    setIsPlanDrawerOpen(false);
    toast.success(editingPlan ? `Plan "${planToSave.name}" updated ✓` : `Plan "${planToSave.name}" created ✓`);
  };

  const handleSavePlanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Enter key on an early step behaves like "Next"; only the last step saves.
    if (!isLastStep) {
      handleGoNext();
      return;
    }
    persistCurrentPlan();
  };

  const handleDeletePlanConfirm = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete the plan "${name}"?`)) {
      deletePlan(id);
      toast.success(`Plan "${name}" removed`);
    }
  };

  const handleTogglePlanActive = (plan: IndustryPlan) => {
    const updated = { ...plan, isActive: !plan.isActive };
    savePlan(updated);
    toast.success(`Plan "${plan.name}" is now ${updated.isActive ? "Active" : "Inactive"}`);
  };

  // Sync features raw text and list (FR-3)
  const handleRawFeaturesChange = (raw: string) => {
    setRawFeaturesText(raw);
    const parsed = raw.split(",").map((s) => s.trim()).filter(Boolean);
    setPlanForm((prev) => ({ ...prev, features: parsed.length ? parsed : [""] }));
  };

  const handleFeatureItemChange = (index: number, val: string) => {
    const next = [...planForm.features];
    next[index] = val;
    setPlanForm((prev) => ({ ...prev, features: next }));
    setRawFeaturesText(next.filter(Boolean).join(", "));
  };

  const handleAddFeatureItem = () => {
    const next = [...planForm.features, ""];
    setPlanForm((prev) => ({ ...prev, features: next }));
  };

  const handleRemoveFeatureItem = (index: number) => {
    const next = planForm.features.filter((_, i) => i !== index);
    setPlanForm((prev) => ({ ...prev, features: next.length ? next : [""] }));
    setRawFeaturesText(next.filter(Boolean).join(", "));
  };

  // Module toggle (FR-2)
  const handleToggleModule = (moduleId: string) => {
    setPlanForm((prev) => {
      const currentModules = prev.modules || [];
      const hasModule = currentModules.includes(moduleId);
      const nextModules = hasModule ? currentModules.filter((m) => m !== moduleId) : [...currentModules, moduleId];

      const nextModuleFeatures = { ...(prev.moduleFeatures || {}) };
      if (hasModule) {
        delete nextModuleFeatures[moduleId];
      } else {
        const found = AVAILABLE_PLAN_MODULES.find((m) => m.id === moduleId);
        if (found) {
          nextModuleFeatures[moduleId] = [...found.features];
        }
      }
      return { ...prev, modules: nextModules, moduleFeatures: nextModuleFeatures };
    });
  };

  const handleToggleModuleFeature = (moduleId: string, featureName: string) => {
    setPlanForm((prev) => {
      const currentFeats = prev.moduleFeatures?.[moduleId] || [];
      const hasFeat = currentFeats.includes(featureName);
      const nextFeats = hasFeat ? currentFeats.filter((f) => f !== featureName) : [...currentFeats, featureName];
      return {
        ...prev,
        moduleFeatures: {
          ...(prev.moduleFeatures || {}),
          [moduleId]: nextFeats,
        },
      };
    });
  };

  // Template toggle (FR-4)
  const handleToggleTemplate = (template: PlanLinkedTemplate) => {
    setPlanForm((prev) => {
      const current = prev.linkedTemplates || [];
      const exists = current.some((t) => t.id === template.id);
      const next = exists ? current.filter((t) => t.id !== template.id) : [...current, template];
      return { ...prev, linkedTemplates: next };
    });
  };

  const handleSelectAllMatchingTemplates = () => {
    setPlanForm((prev) => {
      const current = prev.linkedTemplates || [];
      const newItems = filteredDrawerTemplates.filter((ft) => !current.some((c) => c.id === ft.id));
      return { ...prev, linkedTemplates: [...current, ...newItems] };
    });
    toast.success(`Attached ${filteredDrawerTemplates.length} matching templates`);
  };

  // Country pricing helper
  const handleUpdateCountryPrice = (index: number, field: "monthlyPrice" | "yearlyPrice", value: number) => {
    setPlanForm((prev) => {
      const nextPricing = [...prev.countryPricing];
      nextPricing[index] = { ...nextPricing[index], [field]: value };
      return { ...prev, countryPricing: nextPricing };
    });
  };

  const handleAddCountryPrice = (countryName: string) => {
    const found = SUPPORTED_COUNTRIES.find((c) => c.country === countryName);
    if (!found) return;
    if (planForm.countryPricing.some((cp) => cp.country === countryName)) {
      toast.info(`${countryName} is already in the pricing table`);
      return;
    }
    const newEntry: CountryPricing = {
      country: found.country,
      currency: found.currency,
      currencySymbol: found.symbol,
      monthlyPrice: 99,
      yearlyPrice: 950,
      isDefault: planForm.countryPricing.length === 0,
    };
    setPlanForm((prev) => ({
      ...prev,
      countryPricing: [...prev.countryPricing, newEntry],
    }));
  };

  const handleSetDefaultCountryPrice = (countryName: string) => {
    setPlanForm((prev) => ({
      ...prev,
      countryPricing: prev.countryPricing.map((cp) => ({
        ...cp,
        isDefault: cp.country === countryName,
      })),
    }));
  };

  const handleRemoveCountryPrice = (countryName: string) => {
    if (planForm.countryPricing.length <= 1) {
      toast.error("Must maintain at least one country price");
      return;
    }
    const target = planForm.countryPricing.find((cp) => cp.country === countryName);
    if (target?.isDefault) {
      toast.error("Cannot delete the Default fallback row. Mark another country as Default first.");
      return;
    }
    setPlanForm((prev) => ({
      ...prev,
      countryPricing: prev.countryPricing.filter((cp) => cp.country !== countryName),
    }));
  };

  // ── CREDIT PACKAGE HANDLERS (FR-6) ──
  const handleOpenCreatePackage = () => {
    setEditingPackage(null);
    setPackageForm({
      name: "",
      credits: 1000,
      pricePerCredit: globalSettings.defaultPricePerCredit,
      totalPrice: 45,
      country: "United States",
      currency: "USD",
      currencySymbol: "$",
      isActive: true,
      isInternalStaffOnly: false,
      badge: "Popular",
      countryPricing: getDefaultPackageCountryPricing(45),
    });
    setIsCreditDrawerOpen(true);
  };

  const handleOpenEditPackage = (pkg: CreditPackage) => {
    setEditingPackage(pkg);
    setPackageForm({
      name: pkg.name,
      credits: pkg.credits,
      pricePerCredit: pkg.pricePerCredit,
      totalPrice: pkg.totalPrice,
      country: pkg.country,
      currency: pkg.currency,
      currencySymbol: pkg.currencySymbol,
      isActive: pkg.isActive,
      isInternalStaffOnly: pkg.isInternalStaffOnly,
      badge: pkg.badge || "",
      countryPricing:
        pkg.countryPricing && pkg.countryPricing.length > 0
          ? [...pkg.countryPricing]
          : getDefaultPackageCountryPricing(pkg.totalPrice),
    });
    setIsCreditDrawerOpen(true);
  };

  const handleUpdateCreditPackageCountryPrice = (index: number, price: number) => {
    setPackageForm((prev) => {
      const nextPricing = [...(prev.countryPricing || [])];
      nextPricing[index] = { ...nextPricing[index], price };
      return { ...prev, countryPricing: nextPricing };
    });
  };

  const handleAddCreditPackageCountryPrice = (countryName: string) => {
    const found = SUPPORTED_COUNTRIES.find((c) => c.country === countryName);
    if (!found) return;
    if ((packageForm.countryPricing || []).some((cp) => cp.country === countryName)) {
      toast.info(`${countryName} is already in the pricing table`);
      return;
    }
    const newEntry: CountryPackagePrice = {
      country: found.country,
      currency: found.currency,
      currencySymbol: found.symbol,
      price: Math.round(packageForm.totalPrice * 1.0),
    };
    setPackageForm((prev) => ({
      ...prev,
      countryPricing: [...(prev.countryPricing || []), newEntry],
    }));
  };

  const handleRemoveCreditPackageCountryPrice = (countryName: string) => {
    if ((packageForm.countryPricing || []).length <= 1) {
      toast.error("Must maintain at least one country price");
      return;
    }
    setPackageForm((prev) => ({
      ...prev,
      countryPricing: (prev.countryPricing || []).filter((cp) => cp.country !== countryName),
    }));
  };

  const handleSavePackageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!packageForm.name.trim()) {
      toast.error("Please enter a package name");
      return;
    }

    const pkgToSave: CreditPackage = {
      ...packageForm,
      id: editingPackage ? editingPackage.id : `cred-pkg-${Date.now()}`,
      createdAt: editingPackage ? editingPackage.createdAt : new Date().toISOString(),
    };

    saveCreditPackage(pkgToSave);
    setIsCreditDrawerOpen(false);
    toast.success(editingPackage ? `Package "${pkgToSave.name}" updated ✓` : `Package "${pkgToSave.name}" created ✓`);
  };

  const handleDeletePackageConfirm = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete package "${name}"?`)) {
      deleteCreditPackage(id);
      toast.success(`Package "${name}" deleted`);
    }
  };

  // ── TEAM MEMBER PACK HANDLERS (FR-8) ──
  const handleOpenCreateTeamPack = () => {
    setEditingTeamPack(null);
    setTeamPackForm({
      name: "",
      members: 5,
      totalPrice: 90,
      currencySymbol: "$",
      badge: "Most Popular",
      isActive: true,
      countryPricing: getDefaultPackageCountryPricing(90),
    });
    setIsTeamPackDrawerOpen(true);
  };

  const handleOpenEditTeamPack = (pack: TeamMemberPack) => {
    setEditingTeamPack(pack);
    setTeamPackForm({
      name: pack.name,
      members: pack.members,
      totalPrice: pack.totalPrice,
      currencySymbol: pack.currencySymbol,
      badge: pack.badge || "",
      isActive: pack.isActive,
      countryPricing:
        pack.countryPricing && pack.countryPricing.length > 0
          ? [...pack.countryPricing]
          : getDefaultPackageCountryPricing(pack.totalPrice),
    });
    setIsTeamPackDrawerOpen(true);
  };

  const handleUpdateTeamPackCountryPrice = (index: number, price: number) => {
    setTeamPackForm((prev) => {
      const nextPricing = [...(prev.countryPricing || [])];
      nextPricing[index] = { ...nextPricing[index], price };
      return { ...prev, countryPricing: nextPricing };
    });
  };

  const handleAddTeamPackCountryPrice = (countryName: string) => {
    const found = SUPPORTED_COUNTRIES.find((c) => c.country === countryName);
    if (!found) return;
    if ((teamPackForm.countryPricing || []).some((cp) => cp.country === countryName)) {
      toast.info(`${countryName} is already in the pricing table`);
      return;
    }
    const newEntry: CountryPackagePrice = {
      country: found.country,
      currency: found.currency,
      currencySymbol: found.symbol,
      price: Math.round(teamPackForm.totalPrice * 1.0),
    };
    setTeamPackForm((prev) => ({
      ...prev,
      countryPricing: [...(prev.countryPricing || []), newEntry],
    }));
  };

  const handleRemoveTeamPackCountryPrice = (countryName: string) => {
    if ((teamPackForm.countryPricing || []).length <= 1) {
      toast.error("Must maintain at least one country price");
      return;
    }
    setTeamPackForm((prev) => ({
      ...prev,
      countryPricing: (prev.countryPricing || []).filter((cp) => cp.country !== countryName),
    }));
  };

  const handleSaveTeamPackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamPackForm.name.trim()) {
      toast.error("Please enter a pack name");
      return;
    }

    const packToSave: TeamMemberPack = {
      ...teamPackForm,
      id: editingTeamPack ? editingTeamPack.id : `team-pack-${Date.now()}`,
      createdAt: editingTeamPack ? editingTeamPack.createdAt : new Date().toISOString(),
    };

    saveTeamMemberPack(packToSave);
    setIsTeamPackDrawerOpen(false);
    toast.success(editingTeamPack ? `Team Pack "${packToSave.name}" updated ✓` : `Team Pack "${packToSave.name}" created ✓`);
  };

  const handleDeleteTeamPackConfirm = (id: string, name: string) => {
    if (confirm(`Delete team member pack "${name}"?`)) {
      deleteTeamMemberPack(id);
      toast.success(`Pack "${name}" deleted`);
    }
  };

  // ── CREDIT ACTIONS HANDLERS (FR-13) ──
  const handleOpenEditAction = (action: CreditAction) => {
    setEditingAction(action);
    setActionForm({ ...action });
    setIsActionModalOpen(true);
  };

  const handleSaveActionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionForm.name.trim()) {
      toast.error("Action name is required");
      return;
    }
    saveCreditAction(actionForm);
    setIsActionModalOpen(false);
    toast.success(`Credit rate for "${actionForm.name}" updated ✓`);
  };

  const handleToggleTeamPackActive = (pack: TeamMemberPack) => {
    const updated: TeamMemberPack = { ...pack, isActive: !pack.isActive };
    saveTeamMemberPack(updated);
    loadData();
    toast.success(`Team Pack "${pack.name}" is now ${updated.isActive ? "active" : "inactive"}`);
  };

  const handleTogglePackageActive = (pkg: CreditPackage) => {
    const updated: CreditPackage = { ...pkg, isActive: !pkg.isActive };
    saveCreditPackage(updated);
    loadData();
    toast.success(`Credit Package "${pkg.name}" is now ${updated.isActive ? "active" : "inactive"}`);
  };

  // ── GLOBAL SETTINGS UPDATE (FR-5, FR-8) ──
  const handleSaveGlobalPricing = (newPricePerCredit: number, newPricePerMember: number) => {
    const updated: GlobalBillingSettings = {
      ...globalSettings,
      defaultPricePerCredit: newPricePerCredit,
      defaultPricePerExtraMember: newPricePerMember,
    };
    saveGlobalBillingSettings(updated);
    setGlobalSettings(updated);
    toast.success("Global billing unit prices updated ✓");
  };

  // ── TABLE COLUMNS: PLANS ──
  const planColumns: TableColumn<IndustryPlan>[] = useMemo(
    () => [
      {
        id: "name",
        header: "PLAN NAME",
        align: "left",
        width: "22%",
        render: (plan) => (
          <span
            onClick={() => handleOpenEditPlan(plan)}
            className="font-semibold text-fg-alt text-xs sm:text-[13px] hover:text-primary-fg-600 transition-colors cursor-pointer"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {plan.name}
          </span>
        ),
      },
      {
        id: "planCategory",
        header: "CATEGORY",
        align: "left",
        width: "12%",
        render: (plan) => (
          <span className="text-xs font-medium text-fg-secondary">
            {isFreeTrialTier(plan.tier) ? "—" : plan.category || "—"}
          </span>
        ),
      },
      {
        id: "tier",
        header: "TIER",
        align: "left",
        width: "10%",
        render: (plan) => (
          <span className="text-xs font-semibold text-fg-soft">
            {normalizeTier(plan.tier)}
          </span>
        ),
      },
      {
        id: "pricing",
        header: "PRICING",
        align: "left",
        width: "10%",
        render: (plan) => {
          const mode = getPricingMode(plan.tier);
          if (mode === "free") return <span className="text-xs font-semibold text-success-fg-700">Free</span>;
          if (mode === "custom") return <span className="text-xs font-semibold text-warning-fg-700">Custom</span>;
          const cp = plan.countryPricing?.find((c) => c.currency === "INR") || plan.countryPricing?.[0];
          return (
            <span className="text-xs font-medium text-fg-soft tabular-nums">
              {cp ? `${cp.currencySymbol}${cp.monthlyPrice.toLocaleString()} / mo` : "—"}
            </span>
          );
        },
      },
      {
        id: "category",
        header: "INDUSTRY CATEGORY",
        align: "left",
        width: "14%",
        render: (plan) => (
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-medium text-fg-secondary">
              {plan.industryCategory || plan.targetCategory || "All"}
            </span>
            {isCustomTier(plan.tier) && plan.organizationName && (
              <span className="text-[11px] font-medium text-warning-fg-700">
                Org: {plan.organizationName}
              </span>
            )}
          </div>
        ),
      },
      {
        id: "trial",
        header: "FREE TRIAL",
        align: "left",
        width: "10%",
        render: (plan) =>
          plan.trial?.enabled ? (
            <span className="text-xs font-medium text-success-fg-700">
              {plan.trial.durationDays}-day trial
            </span>
          ) : (
            <span className="text-xs text-fg-subtle">—</span>
          ),
      },
      {
        id: "popular",
        header: "POPULAR",
        align: "center",
        width: "8%",
        render: (plan) => {
          const isPop = plan.isPopular === true || (plan.isPopular as any) === "true";
          return isPop ? (
            <span className="inline-flex items-center justify-center" title="Popular plan">
              <Star className="w-4 h-4 fill-warning-fg-400 text-warning-fg-500" />
            </span>
          ) : (
            <span className="inline-flex items-center justify-center text-fg-faint" title="Standard">
              <Star className="w-4 h-4" />
            </span>
          );
        },
      },
      {
        id: "seats",
        header: "INCLUDED SEATS",
        align: "left",
        width: "14%",
        render: (plan) => (
          <span className="text-xs text-fg-soft font-bold">
            {plan.includedSeats || 2} Seats
          </span>
        ),
      },
      {
        id: "includedCredits",
        header: "INCLUDED CREDITS",
        align: "left",
        width: "14%",
        render: (plan) =>
          isFreeTrialTier(plan.tier) ? (
            <div className="flex flex-col text-xs leading-snug">
              <span className="font-bold text-fg-alt">
                {(plan.monthlyCredits || 0).toLocaleString()} credits
              </span>
              <span className="text-[11px] text-fg-subtle-alt">₹0 / $0</span>
            </div>
          ) : (
            <div className="flex flex-col text-xs leading-snug">
              <span className="font-bold text-fg-alt">
                {(plan.monthlyCredits || 0).toLocaleString()} / mo
              </span>
              <span className="text-[11px] text-fg-subtle-alt">
                {(plan.yearlyCredits || 0).toLocaleString()} / yr
              </span>
            </div>
          ),
      },
      {
        id: "status",
        header: "STATUS",
        align: "left",
        width: "8%",
        render: (plan) => (
          <button
            type="button"
            role="switch"
            aria-checked={plan.isActive}
            aria-label={`Toggle ${plan.name} status`}
            onClick={(e) => {
              e.stopPropagation();
              handleTogglePlanActive(plan);
            }}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              plan.isActive ? "bg-emphasis-soft-alt3" : "bg-surface-strong"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-surface shadow transition ${
                plan.isActive ? "translate-x-4" : "translate-x-0"
              }`}
            />
          </button>
        ),
      },
    ],
    []
  );

  const planRowActions: TableRowAction<IndustryPlan>[] = useMemo(
    () => [
      {
        label: "Edit Plan",
        icon: <Edit2 className="w-3.5 h-3.5 text-primary-fg-600" />,
        onClick: (plan) => handleOpenEditPlan(plan),
      },
      {
        label: "Duplicate Plan",
        icon: <Copy className="w-3.5 h-3.5 text-fg-tertiary-alt" />,
        onClick: (plan) => handleDuplicatePlan(plan),
      },
      {
        label: "Toggle Active",
        icon: <Eye className="w-3.5 h-3.5 text-fg-tertiary-alt" />,
        onClick: (plan) => handleTogglePlanActive(plan),
      },
      {
        label: "Delete Plan",
        icon: <Trash2 className="w-3.5 h-3.5 text-danger-fg-600" />,
        isDanger: true,
        onClick: (plan) => handleDeletePlanConfirm(plan.id, plan.name),
      },
    ],
    []
  );

  // ── TABLE COLUMNS: PLAN CATEGORIES ──
  const categoryColumns: TableColumn<AdminPlanCategory>[] = useMemo(
    () => [
      {
        id: "name",
        header: "CATEGORY NAME",
        align: "left",
        width: "30%",
        render: (cat) => (
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <span
                onClick={() => handleOpenEditCategory(cat)}
                className="font-bold text-fg-alt text-xs sm:text-[13px] hover:text-primary-fg-600 transition-colors cursor-pointer"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {cat.name}
              </span>
            </div>
            {cat.description && (
              <span className="text-[11px] text-fg-muted-alt line-clamp-1">
                {cat.description}
              </span>
            )}
          </div>
        ),
      },
      {
        id: "adminScope",
        header: "ADMIN SCOPE",
        align: "left",
        width: "35%",
        render: (cat) => (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-surface-subtle text-fg-secondary border border-line/80">
            <Globe className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
            <span>{getScopingSummary(cat.scopingRules)}</span>
          </span>
        ),
      },
      {
        id: "plansCount",
        header: "PLANS USING",
        align: "center",
        width: "15%",
        render: (cat) => {
          const count = plans.filter((p) => isCategoryMatch(p.category, cat.name)).length;
          return (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary-50 text-primary-fg-700 border border-primary-200">
              {count} {count === 1 ? "plan" : "plans"}
            </span>
          );
        },
      },
      {
        id: "status",
        header: "STATUS",
        align: "center",
        width: "10%",
        render: (cat) => (
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
              cat.isActive !== false
                ? "bg-success-50 text-success-fg-700 border border-success-200"
                : "bg-surface-muted-alt text-fg-tertiary-alt border border-line-alt"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                cat.isActive !== false ? "bg-success-500" : "bg-neutral-solid-muted-alt"
              }`}
            />
            {cat.isActive !== false ? "Active" : "Inactive"}
          </span>
        ),
      },
    ],
    [plans]
  );

  const categoryRowActions: TableRowAction<AdminPlanCategory>[] = useMemo(
    () => [
      {
        label: "Edit Category",
        icon: <Edit2 className="w-3.5 h-3.5 text-primary-fg-600" />,
        onClick: (cat) => handleOpenEditCategory(cat),
      },
      {
        label: "Toggle Active",
        icon: <Eye className="w-3.5 h-3.5 text-fg-tertiary-alt" />,
        onClick: (cat) => handleToggleCategoryActive(cat),
      },
      {
        label: "Delete Category",
        icon: <Trash2 className="w-3.5 h-3.5 text-danger-fg-600" />,
        isDanger: true,
        onClick: (cat) => handleDeleteCategoryConfirm(cat.id, cat.name),
      },
    ],
    [plans]
  );

  // ── TABLE COLUMNS: CREDIT PACKS ──
  const packageColumns: TableColumn<CreditPackage>[] = useMemo(
    () => [
      {
        id: "name",
        header: "PACKAGE NAME",
        align: "left",
        width: "26%",
        render: (pkg) => (
          <span
            onClick={() => handleOpenEditPackage(pkg)}
            className="font-semibold text-fg-alt text-xs sm:text-[13px] hover:text-primary-fg-600 transition-colors cursor-pointer"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {pkg.name}
          </span>
        ),
      },
      {
        id: "credits",
        header: "INCLUDED CREDITS",
        align: "left",
        width: "18%",
        render: (pkg) => (
          <span className="font-semibold text-fg-alt text-xs">
            +{pkg.credits.toLocaleString()} credits
          </span>
        ),
      },
      {
        id: "totalPrice",
        header: "PACK COST (USD)",
        align: "left",
        width: "18%",
        render: (pkg) => (
          <span className="font-bold text-fg-alt text-xs font-mono">
            {pkg.currencySymbol}{pkg.totalPrice.toLocaleString()}
          </span>
        ),
      },
      {
        id: "countryPricing",
        header: "COUNTRY RATES",
        align: "left",
        width: "24%",
        render: (pkg) => {
          const count = pkg.countryPricing?.length || 0;
          return (
            <span className="text-xs text-fg-tertiary-alt font-medium">
              {count > 0 ? `${count} countries (US, IN, UK...)` : "Standard USD"}
            </span>
          );
        },
      },
      {
        id: "status",
        header: "STATUS",
        align: "left",
        width: "14%",
        render: (pkg) => (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
              pkg.isActive
                ? "bg-success-50 text-success-fg-700 border border-success-200"
                : "bg-surface-muted-alt text-fg-muted-alt border border-line-alt"
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${pkg.isActive ? "bg-success-500" : "bg-neutral-solid-muted-alt"}`} />
            {pkg.isActive ? "Active" : "Inactive"}
          </span>
        ),
      },
    ],
    []
  );

  const packageRowActions: TableRowAction<CreditPackage>[] = useMemo(
    () => [
      {
        label: "Edit Package",
        icon: <Edit2 className="w-3.5 h-3.5 text-primary-fg-600" />,
        onClick: (pkg) => handleOpenEditPackage(pkg),
      },
      {
        label: "Delete Package",
        icon: <Trash2 className="w-3.5 h-3.5 text-danger-fg-600" />,
        isDanger: true,
        onClick: (pkg) => handleDeletePackageConfirm(pkg.id, pkg.name),
      },
    ],
    []
  );

  // ── TABLE COLUMNS: TEAM MEMBER PACKS ──
  const teamPackColumns: TableColumn<TeamMemberPack>[] = useMemo(
    () => [
      {
        id: "name",
        header: "PACK NAME",
        align: "left",
        width: "28%",
        render: (pack) => (
          <span
            onClick={() => handleOpenEditTeamPack(pack)}
            className="font-semibold text-fg-alt text-xs sm:text-[13px] hover:text-primary-fg-600 transition-colors cursor-pointer"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {pack.name}
          </span>
        ),
      },
      {
        id: "members",
        header: "EXTRA SEATS",
        align: "left",
        width: "18%",
        render: (pack) => (
          <span className="font-semibold text-fg-alt text-xs">
            +{pack.members} Seats
          </span>
        ),
      },
      {
        id: "price",
        header: "PACK COST (USD)",
        align: "left",
        width: "18%",
        render: (pack) => (
          <span className="font-bold text-fg-alt text-xs font-mono">
            {pack.currencySymbol}{pack.totalPrice.toLocaleString()} / mo
          </span>
        ),
      },
      {
        id: "countryPricing",
        header: "COUNTRY RATES",
        align: "left",
        width: "22%",
        render: (pack) => {
          const count = pack.countryPricing?.length || 0;
          return (
            <span className="text-xs text-fg-tertiary-alt font-medium">
              {count > 0 ? `${count} countries (US, IN, UK...)` : "Standard USD"}
            </span>
          );
        },
      },
      {
        id: "status",
        header: "STATUS",
        align: "left",
        width: "14%",
        render: (pack) => (
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
              pack.isActive
                ? "bg-success-50 text-success-fg-700 border border-success-200"
                : "bg-surface-muted-alt text-fg-muted-alt border border-line-alt"
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${pack.isActive ? "bg-success-500" : "bg-neutral-solid-muted-alt"}`} />
            {pack.isActive ? "Active" : "Inactive"}
          </span>
        ),
      },
    ],
    []
  );

  const teamPackRowActions: TableRowAction<TeamMemberPack>[] = useMemo(
    () => [
      {
        label: "Edit Pack",
        icon: <Edit2 className="w-3.5 h-3.5 text-primary-fg-600" />,
        onClick: (p) => handleOpenEditTeamPack(p),
      },
      {
        label: "Delete Pack",
        icon: <Trash2 className="w-3.5 h-3.5 text-danger-fg-600" />,
        isDanger: true,
        onClick: (p) => handleDeleteTeamPackConfirm(p.id, p.name),
      },
    ],
    []
  );

  // ── TABLE COLUMNS: CREDIT ACTIONS (FR-13) ──
  const actionColumns: TableColumn<CreditAction>[] = useMemo(
    () => [
      {
        id: "name",
        header: "ACTION EVENT",
        align: "left",
        width: "40%",
        render: (act) => (
          <span
            onClick={() => handleOpenEditAction(act)}
            className="font-semibold text-fg-alt text-xs sm:text-[13px] hover:text-primary-fg-600 transition-colors cursor-pointer"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {act.name}
          </span>
        ),
      },
      {
        id: "linkedFeature",
        header: "LINKED FEATURE",
        align: "left",
        width: "22%",
        render: (act) => (
          <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-surface-muted-alt text-fg-secondary-alt border border-line-alt">
            {act.linkedFeature}
          </span>
        ),
      },
      {
        id: "unitLabel",
        header: "UNIT BASIS",
        align: "left",
        width: "20%",
        render: (act) => <span className="text-xs text-fg-tertiary-alt font-medium">{act.unitLabel}</span>,
      },
      {
        id: "creditsDeducted",
        header: "CREDITS DEDUCTED",
        align: "left",
        width: "18%",
        render: (act) => (
          <span className="text-xs font-bold text-fg font-mono">
            {act.creditsDeducted} {act.creditsDeducted === 1 ? "credit" : "credits"}
          </span>
        ),
      },
    ],
    []
  );

  const actionRowActions: TableRowAction<CreditAction>[] = useMemo(
    () => [
      {
        label: "Edit Rate",
        icon: <Edit2 className="w-3.5 h-3.5 text-primary-fg-600" />,
        onClick: (act) => handleOpenEditAction(act),
      },
    ],
    []
  );

  return (
    <div className="min-h-screen bg-canvas">
      <div className="px-10 sm:px-12 py-7.5 sm:py-8 max-md:px-3.5 max-md:pt-2.5 w-full space-y-7 animate-in fade-in duration-200">
        {/* Top Header - Portals directly into the topbar */}
        <PageHeader
          title="Plans & Credits"
          subtitle="Admin control console for subscription tiers, plan categories, add-on packs, and modular credit action rates."
        />

        {/* Action Bar powered by PageTopBar with dropdown modes, search, and quick actions */}
        <PageTopBar
          leftElement={
            <div className="flex items-center gap-2">
              <div className="relative">
                <select
                  value={
                    activeTab === "credit-pricing" || activeTab === "team-pricing"
                      ? "packed-pricing"
                      : activeTab
                  }
                  onChange={(e) => {
                    setActiveTab(e.target.value as AdminBillingTab);
                    setSearchQuery("");
                  }}
                  className="h-[36px] pl-3 pr-8 bg-surface border border-line-alt rounded-xl text-xs font-semibold text-fg-soft-alt2 outline-none cursor-pointer shadow-2xs hover:border-line-strong-alt appearance-none"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <option value="plans">Industry Plans</option>
                  <option value="packed-pricing">Packed Pricing</option>
                  <option value="credit-actions">Credit Actions</option>
                  <option value="coupons">Coupon Codes</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-fg-subtle-alt absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {(activeTab === "packed-pricing" || activeTab === "credit-pricing" || activeTab === "team-pricing") && (
                <div className="inline-flex items-center p-0.5 bg-surface-muted-alt border border-line-alt rounded-xl gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setPackedPricingMode("team");
                      setSearchQuery("");
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                      packedPricingMode === "team"
                        ? "bg-surface text-fg-alt shadow-2xs font-bold"
                        : "text-fg-muted-alt hover:text-fg-alt hover:bg-surface/50"
                    }`}
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Team Member</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                        packedPricingMode === "team"
                          ? "bg-accent-purple-100 text-accent-purple-fg-700"
                          : "bg-surface-strong-alt/80 text-fg-tertiary-alt"
                      }`}
                    >
                      {filteredTeamPacks.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPackedPricingMode("credits");
                      setSearchQuery("");
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                      packedPricingMode === "credits"
                        ? "bg-surface text-fg-alt shadow-2xs font-bold"
                        : "text-fg-muted-alt hover:text-fg-alt hover:bg-surface/50"
                    }`}
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <Coins className="w-3.5 h-3.5" />
                    <span>Credits</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                        packedPricingMode === "credits"
                          ? "bg-primary-100 text-primary-fg-700"
                          : "bg-surface-strong-alt/80 text-fg-tertiary-alt"
                      }`}
                    >
                      {filteredPackages.length}
                    </span>
                  </button>
                </div>
              )}
            </div>
          }
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder={
            activeTab === "plans"
              ? "Search plans by name or admin scope..."
              : activeTab === "plan-categories"
              ? "Search plan categories by name or admin scope..."
              : activeTab === "packed-pricing" || activeTab === "credit-pricing" || activeTab === "team-pricing"
              ? packedPricingMode === "credits"
                ? "Search credit packs..."
                : "Search team member packs..."
              : "Search credit action items..."
          }
          secondaryActions={
            activeTab === "plans" ? (
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative">
                  <select
                    value={tierFilter}
                    onChange={(e) => setTierFilter(e.target.value)}
                    className="h-[36px] pl-3 pr-7 bg-surface border border-line-alt rounded-xl text-xs font-semibold text-fg-secondary-alt outline-none cursor-pointer shadow-2xs hover:border-line-strong-alt appearance-none"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <option value="All">All Tiers</option>
                    <option value="Free">Free</option>
                    <option value="Starter">Starter</option>
                    <option value="Growth">Growth</option>
                    <option value="Enterprise">Enterprise</option>
                    <option value="Custom">Custom</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-fg-subtle-alt absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <div className="relative">
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="h-[36px] pl-3 pr-7 bg-surface border border-line-alt rounded-xl text-xs font-semibold text-fg-secondary-alt outline-none cursor-pointer shadow-2xs hover:border-line-strong-alt appearance-none"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <option value="All">All Scopes</option>
                    <option value="Global">Global</option>
                    {INITIAL_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-fg-subtle-alt absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

              </div>
            ) : activeTab === "coupons" ? (
              <div className="flex items-center gap-2">
                <div className="relative">
                  <select
                    value={couponTypeFilter}
                    onChange={(e) => setCouponTypeFilter(e.target.value as any)}
                    className="h-[36px] pl-3 pr-7 bg-surface border border-line-alt rounded-xl text-xs font-semibold text-fg-secondary-alt outline-none cursor-pointer shadow-2xs hover:border-line-strong-alt appearance-none"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <option value="all">All Types</option>
                    <option value="percent">Percent</option>
                    <option value="flat">Flat</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-fg-subtle-alt absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <div className="relative">
                  <select
                    value={couponStatusFilter}
                    onChange={(e) => setCouponStatusFilter(e.target.value as any)}
                    className="h-[36px] pl-3 pr-7 bg-surface border border-line-alt rounded-xl text-xs font-semibold text-fg-secondary-alt outline-none cursor-pointer shadow-2xs hover:border-line-strong-alt appearance-none"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    <option value="all">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="expired">Expired</option>
                    <option value="inactive">Inactive</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-fg-subtle-alt absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            ) : undefined
          }
          primaryAction={
            activeTab === "plans"
              ? {
                  label: "Create Industry Plan",
                  icon: <Plus className="w-3.5 h-3.5 stroke-[2.5]" />,
                  onClick: handleOpenCreatePlan,
                }
              : activeTab === "coupons" && canEditCoupons
              ? {
                  label: "Create Coupon",
                  icon: <Plus className="w-3.5 h-3.5 stroke-[2.5]" />,
                  onClick: () => {
                    setEditingCoupon(null);
                    setIsCouponDrawerOpen(true);
                  },
                }
              : activeTab === "plan-categories"
              ? {
                  label: "Create Plan Category",
                  icon: <Plus className="w-3.5 h-3.5 stroke-[2.5]" />,
                  onClick: handleOpenCreateCategory,
                }
              : activeTab === "packed-pricing" || activeTab === "credit-pricing" || activeTab === "team-pricing"
              ? packedPricingMode === "credits"
                ? {
                    label: "Create Credit Pack",
                    icon: <Plus className="w-3.5 h-3.5 stroke-[2.5]" />,
                    onClick: handleOpenCreatePackage,
                  }
                : {
                    label: "Create Team Pack",
                    icon: <Plus className="w-3.5 h-3.5 stroke-[2.5]" />,
                    onClick: handleOpenCreateTeamPack,
                  }
              : undefined
          }
        />

        {/* ── TAB 1: INDUSTRY PLANS ── */}
        {activeTab === "plans" && (
          <div className="space-y-4">
            {/* Plans Table */}
            <TableComponent<IndustryPlan>
              data={filteredPlans}
              columns={planColumns}
              getRowId={(p) => p.id}
              rowActions={planRowActions}
              actionIcon="menu"
              enableSelection={false}
              enableColumnCustomization={true}
              defaultRowsPerPage={20}
              pageSizeOptions={[20, 50, 100]}
              emptyMessage="No industry plans found matching criteria."
              tableId="admin-industry-plans-table"
            />
          </div>
        )}

        {/* ── TAB: PLAN CATEGORIES (Category Cards) ── */}
        {activeTab === "plan-categories" && (
          <div className="space-y-4">
            {filteredPlanCategories.length === 0 ? (
              <div className="bg-surface border border-line-alt rounded-2xl p-10 text-center text-sm text-fg-muted-alt">
                No plan categories found. Click &apos;Create Plan Category&apos; to add one.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredPlanCategories.map((cat) => {
                  const plansCount = plans.filter(
                    (p) =>
                      isCategoryMatch(p.category, cat.name) &&
                      (!cat.industryCategory ||
                        (p.industryCategory || p.targetCategory || "").toLowerCase() === cat.industryCategory.toLowerCase())
                  ).length;
                  return (
                    <div
                      key={cat.id}
                      className="bg-surface border border-line-alt/90 rounded-2xl p-5 shadow-2xs hover:border-line-strong transition-all flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-[15px] font-bold text-fg">{cat.name}</h3>
                            <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-primary-50 text-primary-fg-700 border border-primary-200/70">
                              {cat.industryCategory || "All Industries"}
                            </span>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              cat.isActive !== false
                                ? "bg-success-50 text-success-fg-700 border-success-200"
                                : "bg-surface-muted text-fg-muted border-line"
                            }`}
                          >
                            {cat.isActive !== false ? "Active" : "Inactive"}
                          </span>
                        </div>
                        <p className="text-xs text-fg-tertiary leading-relaxed">
                          {cat.description || "No description provided."}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-line-subtle flex items-center justify-between">
                        <span className="text-xs font-semibold text-fg-muted">
                          {plansCount} {plansCount === 1 ? "plan" : "plans"}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEditCategory(cat)}
                            className="px-2.5 py-1 text-xs font-semibold text-fg-secondary bg-surface-muted hover:bg-surface-strong rounded-lg transition-colors cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategoryConfirm(cat.id, cat.name)}
                            className="px-2.5 py-1 text-xs font-semibold text-accent-rose-fg-600 hover:bg-accent-rose-50 rounded-lg transition-colors cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 2: PACKED PRICING (MODES: TEAM MEMBER & CREDITS) ── */}
        {(activeTab === "packed-pricing" || activeTab === "credit-pricing" || activeTab === "team-pricing") && (
          <div className="space-y-6">
            {packedPricingMode === "team" && (
              <div className="space-y-6 animate-in fade-in duration-150">
                {/* Global Per-Member Rate Card (FR-8) */}
                <div className="bg-surface border border-line-alt rounded-2xl p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary-fg-700 bg-primary-50 px-2 py-0.5 rounded border border-primary-200">
                        Base Rate
                      </span>
                      <h3 className="text-sm font-bold text-fg-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Cost Per Extra Team Member
                      </h3>
                    </div>
                    <p className="text-xs text-fg-muted-alt max-w-xl">
                      Monthly price charged per additional seat beyond included plan members.
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5 bg-surface-subtle border border-line-alt rounded-xl px-3 py-1.5">
                      <span className="text-sm font-bold text-fg-secondary-alt">{globalSettings.currencySymbol}</span>
                      <input
                        type="number"
                        step={1}
                        min={1}
                        value={globalSettings.defaultPricePerExtraMember}
                        onChange={(e) =>
                          handleSaveGlobalPricing(globalSettings.defaultPricePerCredit, parseFloat(e.target.value) || 20)
                        }
                        className="w-20 bg-transparent text-sm font-bold text-fg-alt outline-none font-mono"
                      />
                      <span className="text-xs text-fg-subtle-alt">/ member / mo</span>
                    </div>
                  </div>
                </div>

                {/* Team Member Packs Cards */}
                {filteredTeamPacks.length === 0 ? (
                  <div className="bg-surface border border-dashed border-line-alt rounded-2xl p-12 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-accent-purple-50 text-accent-purple-fg-600 flex items-center justify-center mx-auto">
                      <Users className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-fg-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                        No team member packs found
                      </h4>
                      <p className="text-xs text-fg-muted-alt max-w-sm mx-auto mt-1">
                        Create team seat bundles so client organizations can add seats in bulk at discounted rates.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenCreateTeamPack}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-emphasis hover:bg-emphasis-soft text-fg-on-emphasis text-xs font-semibold rounded-xl transition-colors cursor-pointer shadow-2xs"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Create Team Pack</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredTeamPacks.map((pack) => {
                      const perMember = pack.members > 0 ? (pack.totalPrice / pack.members).toFixed(2) : "0.00";
                      return (
                        <div
                          key={pack.id}
                          className={`bg-surface rounded-2xl border transition-all duration-200 p-5.5 flex flex-col justify-between hover:shadow-md relative group ${
                            pack.isActive ? "border-line/90 shadow-2xs" : "border-line/60 opacity-75 bg-surface-subtle/50"
                          }`}
                        >
                          {/* Card Top: Badges & Status */}
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-accent-purple-50 text-accent-purple-fg-700 border border-accent-purple-200/60">
                                  <Users className="w-3 h-3" />
                                  <span>+{pack.members} {pack.members === 1 ? "Member" : "Members"}</span>
                                </span>
                                {pack.badge && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-warning-50 text-warning-fg-700 border border-warning-200">
                                    {pack.badge}
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleToggleTeamPackActive(pack)}
                                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
                                  pack.isActive
                                    ? "bg-success-50 text-success-fg-700 border border-success-200 hover:bg-success-100"
                                    : "bg-surface-muted-alt text-fg-muted-alt border border-line-alt hover:bg-surface-strong-alt"
                                }`}
                                title="Click to toggle active status"
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${pack.isActive ? "bg-success-500" : "bg-neutral-solid-muted-alt"}`} />
                                <span>{pack.isActive ? "Active" : "Inactive"}</span>
                              </button>
                            </div>

                            {/* Pack Title & Meta */}
                            <h4
                              className="text-base font-bold text-fg group-hover:text-primary-fg-600 transition-colors cursor-pointer"
                              style={{ fontFamily: "Outfit, sans-serif" }}
                              onClick={() => handleOpenEditTeamPack(pack)}
                            >
                              {pack.name}
                            </h4>
                            <p className="text-xs text-fg-muted mt-1">
                              Bundle of {pack.members} additional team member {pack.members === 1 ? "seat" : "seats"} with priority provisioning.
                            </p>

                            {/* Price section */}
                            <div className="mt-4 pt-3.5 border-t border-line-subtle flex items-baseline justify-between">
                              <div>
                                <span className="text-2xl font-black text-fg font-mono" style={{ fontFamily: "Outfit, sans-serif" }}>
                                  {pack.currencySymbol || "$"}{pack.totalPrice.toLocaleString()}
                                </span>
                                <span className="text-xs text-fg-muted font-medium ml-1">/ pack / mo</span>
                              </div>
                              <div className="text-right">
                                <span className="text-xs font-semibold text-fg-tertiary font-mono">
                                  {pack.currencySymbol || "$"}{perMember}
                                </span>
                                <span className="text-[11px] text-fg-subtle block">/ member / mo</span>
                              </div>
                            </div>

                            {/* Country localized pricing pill */}
                            {(pack.countryPricing?.length || 0) > 1 && (
                              <div className="mt-3 flex items-center gap-1.5 text-[11px] text-fg-muted">
                                <Globe className="w-3 h-3 text-fg-subtle" />
                                <span>Available in {pack.countryPricing?.length} currencies</span>
                              </div>
                            )}
                          </div>

                          {/* Card Bottom: Quick Actions */}
                          <div className="mt-5 pt-3 border-t border-line-subtle flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenEditTeamPack(pack)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-fg-secondary bg-surface-muted hover:bg-surface-strong rounded-xl transition-colors cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5 text-fg-muted" />
                              <span>Edit Pack</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTeamPackConfirm(pack.id, pack.name)}
                              className="p-1.5 text-fg-subtle hover:text-danger-fg-600 hover:bg-danger-50 rounded-lg transition-colors cursor-pointer"
                              title="Delete pack"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {packedPricingMode === "credits" && (
              <div className="space-y-6 animate-in fade-in duration-150">
                {/* Global Per-Credit Price Card (FR-5) */}
                <div className="bg-surface border border-line-alt rounded-2xl p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary-fg-700 bg-primary-50 px-2 py-0.5 rounded border border-primary-200">
                        Base Rate
                      </span>
                      <h3 className="text-sm font-bold text-fg-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Price Per Custom Credit
                      </h3>
                    </div>
                    <p className="text-xs text-fg-muted-alt max-w-xl">
                      Base price charged per credit for custom credit purchases.
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5 bg-surface-subtle border border-line-alt rounded-xl px-3 py-1.5">
                      <span className="text-sm font-bold text-fg-secondary-alt">{globalSettings.currencySymbol}</span>
                      <input
                        type="number"
                        step={0.005}
                        min={0.001}
                        value={globalSettings.defaultPricePerCredit}
                        onChange={(e) =>
                          handleSaveGlobalPricing(parseFloat(e.target.value) || 0.05, globalSettings.defaultPricePerExtraMember)
                        }
                        className="w-20 bg-transparent text-sm font-bold text-fg-alt outline-none font-mono"
                      />
                      <span className="text-xs text-fg-subtle-alt">/ credit</span>
                    </div>
                  </div>
                </div>

                {/* Credit Packs Cards (FR-6) */}
                {filteredPackages.length === 0 ? (
                  <div className="bg-surface border border-dashed border-line-alt rounded-2xl p-12 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-warning-50 text-warning-fg-600 flex items-center justify-center mx-auto">
                      <Coins className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-fg-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                        No credit packs found
                      </h4>
                      <p className="text-xs text-fg-muted-alt max-w-sm mx-auto mt-1">
                        Create pre-packaged credit bundles for AI voice minutes, transcription, and workflow automation.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenCreatePackage}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-emphasis hover:bg-emphasis-soft text-fg-on-emphasis text-xs font-semibold rounded-xl transition-colors cursor-pointer shadow-2xs"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>Create Credit Pack</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filteredPackages.map((pkg) => {
                      const perCredit = pkg.credits > 0 ? (pkg.totalPrice / pkg.credits).toFixed(4) : "0.0000";
                      return (
                        <div
                          key={pkg.id}
                          className={`bg-surface rounded-2xl border transition-all duration-200 p-5.5 flex flex-col justify-between hover:shadow-md relative group ${
                            pkg.isActive ? "border-line/90 shadow-2xs" : "border-line/60 opacity-75 bg-surface-subtle/50"
                          }`}
                        >
                          {/* Card Top: Badges & Status */}
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-warning-50 text-warning-fg-700 border border-warning-200/60">
                                  <Coins className="w-3 h-3 text-warning-fg-500" />
                                  <span>{pkg.credits.toLocaleString()} Credits</span>
                                </span>
                                {pkg.badge && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-primary-50 text-primary-fg-700 border border-primary-200">
                                    {pkg.badge}
                                  </span>
                                )}
                                {pkg.isInternalStaffOnly && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-surface-muted text-fg-secondary border border-line">
                                    Internal Only
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleTogglePackageActive(pkg)}
                                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
                                  pkg.isActive
                                    ? "bg-success-50 text-success-fg-700 border border-success-200 hover:bg-success-100"
                                    : "bg-surface-muted-alt text-fg-muted-alt border border-line-alt hover:bg-surface-strong-alt"
                                }`}
                                title="Click to toggle active status"
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${pkg.isActive ? "bg-success-500" : "bg-neutral-solid-muted-alt"}`} />
                                <span>{pkg.isActive ? "Active" : "Inactive"}</span>
                              </button>
                            </div>

                            {/* Pack Title & Meta */}
                            <h4
                              className="text-base font-bold text-fg group-hover:text-primary-fg-600 transition-colors cursor-pointer"
                              style={{ fontFamily: "Outfit, sans-serif" }}
                              onClick={() => handleOpenEditPackage(pkg)}
                            >
                              {pkg.name}
                            </h4>
                            <p className="text-xs text-fg-muted mt-1">
                              Top-up package of {pkg.credits.toLocaleString()} modular workspace credits with instant provisioning.
                            </p>

                            {/* Price Section */}
                            <div className="mt-4 pt-3.5 border-t border-line-subtle flex items-baseline justify-between">
                              <div>
                                <span className="text-2xl font-black text-fg font-mono" style={{ fontFamily: "Outfit, sans-serif" }}>
                                  {pkg.currencySymbol || "$"}{pkg.totalPrice.toLocaleString()}
                                </span>
                                <span className="text-xs text-fg-muted font-medium ml-1">/ one-time</span>
                              </div>
                              <div className="text-right">
                                <span className="text-xs font-semibold text-fg-tertiary font-mono">
                                  {pkg.currencySymbol || "$"}{perCredit}
                                </span>
                                <span className="text-[11px] text-fg-subtle block">/ credit</span>
                              </div>
                            </div>

                            {/* Country localized pricing pill */}
                            {(pkg.countryPricing?.length || 0) > 1 && (
                              <div className="mt-3 flex items-center gap-1.5 text-[11px] text-fg-muted">
                                <Globe className="w-3 h-3 text-fg-subtle" />
                                <span>Available in {pkg.countryPricing?.length} currencies</span>
                              </div>
                            )}
                          </div>

                          {/* Card Bottom: Quick Actions */}
                          <div className="mt-5 pt-3 border-t border-line-subtle flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenEditPackage(pkg)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-fg-secondary bg-surface-muted hover:bg-surface-strong rounded-xl transition-colors cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5 text-fg-muted" />
                              <span>Edit Pack</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePackageConfirm(pkg.id, pkg.name)}
                              className="p-1.5 text-fg-subtle hover:text-danger-fg-600 hover:bg-danger-50 rounded-lg transition-colors cursor-pointer"
                              title="Delete pack"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── TAB 4: CREDIT ACTIONS (FR-13) ── */}
        {activeTab === "credit-actions" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-fg-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Credit Deduction Actions &amp; Unit Rates
                </h3>
                <p className="text-xs text-fg-muted-alt">
                  Credit deduction rates for voice calls, SMS, workflows, and AI services.
                </p>
              </div>
            </div>

            <TableComponent<CreditAction>
              data={filteredCreditActions}
              columns={actionColumns}
              getRowId={(act) => act.id}
              rowActions={actionRowActions}
              actionIcon="menu"
              enableSelection={false}
              defaultRowsPerPage={20}
              emptyMessage="No credit actions found."
              tableId="admin-credit-actions-table"
            />
          </div>
        )}

        {/* ── TAB 5: COUPON CODES ── */}
        {activeTab === "coupons" && (
          <div className="space-y-4">
            <TableComponent<Coupon>
              data={filteredAdminCoupons}
              columns={couponColumns}
              getRowId={(c) => c.id}
              enableSelection={false}
              defaultRowsPerPage={20}
              onRowClick={(c) => {
                setEditingCoupon(c);
                setIsCouponDrawerOpen(true);
              }}
              emptyMessage="No coupon codes found."
              tableId="admin-coupons-table"
            />
          </div>
        )}
      </div>

      <CouponDrawer
        isOpen={isCouponDrawerOpen}
        onClose={() => {
          setIsCouponDrawerOpen(false);
          setEditingCoupon(null);
        }}
        scope="admin_plan"
        editingCoupon={editingCoupon}
        canEdit={canEditCoupons}
        onSaved={() => setAdminCoupons(getAdminCoupons())}
      />

      {/* ── CREATE / EDIT PLAN DRAWER (DrawerShell matching Task / Client Detail Drawers) ── */}
      <DrawerShell
        isOpen={isPlanDrawerOpen}
        onClose={() => setIsPlanDrawerOpen(false)}
        title={editingPlan ? `Edit Plan: ${editingPlan.name}` : "Create Industry Plan"}
        icon={<CreditCard className="w-4 h-4" />}
        width="max-w-3xl"
        bodyClassName="pt-4 px-6 pb-6 overflow-y-auto overflow-x-hidden"
        tabs={
          <div className="flex items-center gap-6 overflow-x-auto no-scrollbar">
            {visibleTabs.map((t, idx) => {
              const reachable = idx <= Math.max(maxVisitedStep, currentStepIndex);
              const isActive = planDrawerTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={!reachable}
                  onClick={() => reachable && setPlanDrawerTab(t.id)}
                  className={`pb-2.5 pt-1 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    isActive
                      ? "border-brand text-brand-fg cursor-pointer"
                      : reachable
                      ? "border-transparent text-fg-muted hover:text-fg cursor-pointer"
                      : "border-transparent text-fg-faint cursor-not-allowed"
                  }`}
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        }
        footer={
          <div className="flex items-center justify-between gap-3 w-full">
            <span className="text-[11px] text-fg-muted font-medium">
              Included Seats: <strong className="text-fg">{planForm.includedSeats || 2}</strong> · Credits:{" "}
              <strong className="text-fg">{(planForm.monthlyCredits || 0).toLocaleString()}</strong>
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlanDrawerOpen(false)}
                className="px-4 py-2 border border-line text-fg-secondary rounded-xl text-xs font-semibold hover:bg-surface-muted cursor-pointer"
              >
                Cancel
              </button>
              {currentStepIndex > 0 && (
                <button
                  type="button"
                  onClick={handleGoBack}
                  className="px-4 py-2 border border-line text-fg-secondary rounded-xl text-xs font-semibold hover:bg-surface-muted cursor-pointer"
                >
                  Back
                </button>
              )}
              {isLastStep ? (
                <button
                  key="plan-submit"
                  type="submit"
                  form="plan-form"
                  className="px-5 py-2 bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis rounded-xl text-xs font-bold shadow-xs cursor-pointer"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {editingPlan ? "Save changes" : "Create Industry Plan"}
                </button>
              ) : (
                <>
                  {editingPlan && (
                    <button
                      key="plan-save-quick"
                      type="button"
                      onClick={persistCurrentPlan}
                      className="px-4 py-2 border border-line-strong bg-surface hover:bg-surface-subtle text-fg rounded-xl text-xs font-bold shadow-2xs cursor-pointer"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      Save changes
                    </button>
                  )}
                  <button
                    key="plan-next"
                    type="button"
                    onClick={handleGoNext}
                    className="px-5 py-2 bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis rounded-xl text-xs font-bold shadow-xs cursor-pointer"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    Next →
                  </button>
                </>
              )}
            </div>
          </div>
        }
      >
        <form id="plan-form" onSubmit={handleSavePlanSubmit} className="space-y-4">
              {/* TAB 1: General & Quotas */}
              {planDrawerTab === "general" && (
                <div className="space-y-4">
                  {duplicatingFromTier && (
                    <div className="p-3.5 rounded-xl border border-warning-border-alt bg-warning-bg-alt text-warning-fg-800 text-xs flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-warning-fg-600" />
                      <div>
                        <p className="font-bold">Duplicating plan — change Tier required</p>
                        <p className="text-[11px] mt-0.5">
                          Two plans cannot share the same tier (<span className="font-semibold">{duplicatingFromTier}</span>). Select a different Tier below before saving.
                        </p>
                      </div>
                    </div>
                  )}
                  {/* Plan Identity & Category (Vertically Stacked) */}
                  <div className="border border-line rounded-xl bg-surface p-4 space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-fg-secondary-alt mb-1.5">Plan Name *</label>
                      <input
                        type="text"
                        required
                        value={planForm.name}
                        onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                        placeholder="e.g. Starter Health Suite"
                        className="w-full h-10 px-3.5 bg-surface border border-line rounded-lg text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-fg-secondary-alt mb-1.5">Tier *</label>
                      <PremiumSelect
                        ariaLabel="Tier"
                        value={planForm.tier}
                        options={[
                          { value: "Free", label: "Free" },
                          { value: "Starter", label: "Starter" },
                          { value: "Growth", label: "Growth" },
                          { value: "Enterprise", label: "Enterprise" },
                          { value: "Custom", label: "Custom" },
                        ]}
                        onChange={(val) => {
                          const nextTier = val as PlanTier;
                          const isFree = isFreeTrialTier(nextTier);
                          const isCustom = isCustomTier(nextTier);
                          setPlanForm((prev) => ({
                            ...prev,
                            tier: nextTier,
                            trial: normalizeTrial(prev.trial, nextTier),
                            isHiddenFromPublicPricing: isCustom,
                            category: isFree
                              ? ""
                              : isCustom
                              ? "Custom"
                              : prev.category === "Custom" || !prev.category
                              ? availablePlanCategories[0]?.name || "AI Receptionist"
                              : prev.category,
                          }));
                        }}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-fg-secondary-alt mb-1.5">Industry Category *</label>
                      <PremiumSelect
                        ariaLabel="Industry Category"
                        value={planForm.industryCategory || "Healthcare"}
                        options={[
                          ...(isFreeTrialTier(planForm.tier) ? [{ value: "All", label: "All Industries" }] : []),
                          ...INITIAL_CATEGORIES.map((ind) => ({ value: ind.name, label: ind.name })),
                        ]}
                        onChange={(nextInd) => {
                          const nextCats = getPlanCategoriesForIndustry(nextInd);
                          setPlanForm((prev) => ({
                            ...prev,
                            industryCategory: nextInd,
                            industry: "All",
                            industries: [],
                            targetCategory: nextInd === "All" ? "Global" : nextInd,
                            category: isFreeTrialTier(prev.tier) ? "" : (nextCats[0]?.name || prev.category || "AI Receptionist"),
                          }));
                        }}
                      />
                    </div>

                    <div>
                      <AdminMultiSelectDropdown
                        label="Industries"
                        tooltipText="Assign this plan to one or more specific industries. Leave empty for all industries in the category. When an organization launches, only templates matching its industry and service are provisioned."
                        options={drawerIndustryOptions}
                        selected={planForm.industries || []}
                        placeholder="All Industries in category"
                        onChange={(nextIndustries) => {
                          setPlanForm((prev) => ({
                            ...prev,
                            industries: nextIndustries,
                            industry: nextIndustries.length === 1 ? nextIndustries[0] : "All",
                          }));
                          setTemplateIndustryFilter(nextIndustries.length === 1 ? nextIndustries[0] : "all");
                        }}
                      />
                    </div>

                    {!isFreeTrialTier(planForm.tier) ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="block text-xs font-bold text-fg-secondary-alt">Plan Category *</label>
                          <button
                            type="button"
                            onClick={() => setShowInlineCategoryInput((v) => !v)}
                            className="text-[11px] font-semibold text-fg-secondary hover:text-fg cursor-pointer"
                          >
                            {showInlineCategoryInput ? "Cancel" : "+ Add category"}
                          </button>
                        </div>

                        {showInlineCategoryInput && (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={newInlineCategoryName}
                              onChange={(e) => setNewInlineCategoryName(e.target.value)}
                              placeholder={`New category for ${planForm.industryCategory || "Healthcare"}...`}
                              className="flex-1 h-9 px-3 bg-surface border border-line rounded-lg text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const trimmed = newInlineCategoryName.trim();
                                if (!trimmed) return;
                                const indCat = planForm.industryCategory || "Healthcare";
                                savePlanCategory({
                                  id: `cat-${Date.now()}`,
                                  name: trimmed,
                                  description: `${trimmed} plans for ${indCat}`,
                                  industryCategory: indCat,
                                  isActive: true,
                                  createdAt: new Date().toISOString(),
                                });
                                setPlanCategories(getStoredPlanCategories());
                                setPlanForm((prev) => ({ ...prev, category: trimmed }));
                                setNewInlineCategoryName("");
                                setShowInlineCategoryInput(false);
                                toast.success(`Added "${trimmed}" to ${indCat}`);
                              }}
                              className="h-9 px-3 bg-emphasis-soft-alt3 hover:bg-emphasis text-fg-on-emphasis rounded-lg text-xs font-semibold cursor-pointer"
                            >
                              Add
                            </button>
                          </div>
                        )}

                        <PremiumSelect
                          ariaLabel="Plan Category"
                          value={
                            isCustomTier(planForm.tier)
                              ? planForm.category || "Custom"
                              : planForm.category || (availablePlanCategories[0]?.name ?? "")
                          }
                          options={[
                            ...(isCustomTier(planForm.tier) ? [{ value: "Custom", label: "Custom (Org-specific)" }] : []),
                            ...availablePlanCategories.map((cat) => ({
                              value: cat.name,
                              label: cat.name,
                            })),
                          ]}
                          onChange={(val) => setPlanForm({ ...planForm, category: val })}
                        />
                      </div>
                    ) : (
                      <div className="p-3.5 bg-surface-subtle border border-line rounded-xl">
                        <div className="text-xs font-bold text-fg">Free plan — priced at ₹0 / $0</div>
                        <div className="text-[11px] text-fg-tertiary">
                          Price is 0 in every country. No Country Pricing step and no free-trial settings apply.
                        </div>
                      </div>
                    )}

                    {isCustomTier(planForm.tier) && (
                      <div className="p-3.5 bg-surface-subtle border border-line rounded-xl space-y-2">
                        <label className="block text-xs font-bold text-fg-soft">
                          Target Organization (Custom Plan) *
                        </label>
                        <PremiumSelect
                          ariaLabel="Target Organization"
                          value={planForm.organizationId || ""}
                          placeholder="Select organization..."
                          options={[
                            { value: "", label: "Select organization..." },
                            ...orgOptions.map((org) => ({ value: org.id, label: org.name })),
                          ]}
                          onChange={(orgId) => {
                            const found = orgOptions.find((o) => o.id === orgId);
                            setPlanForm((prev) => ({
                              ...prev,
                              organizationId: orgId,
                              organizationName: found?.name || "",
                            }));
                          }}
                        />
                        <p className="text-[11px] text-fg-muted">
                          Custom pricing, features, and the Custom category apply only to the selected organization.
                        </p>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold text-fg-secondary-alt mb-1.5">Description</label>
                      <textarea
                        rows={2}
                        value={planForm.description}
                        onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                        placeholder="Short summary of this tier's target audience and benefits..."
                        className="w-full px-3 py-2 bg-surface border border-line rounded-lg text-sm"
                      />
                    </div>
                  </div>

                  {isEnterpriseShowcase ? (
                    <div className="p-4 bg-surface rounded-xl border border-line space-y-4">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-fg flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-fg-secondary" />
                          <span>Enterprise Showcase Content (Contact Sales)</span>
                        </h4>
                        <p className="text-[11px] text-fg-muted mt-0.5">
                          Enterprise plans show marketing highlights and Contact Sales on /pricing. Credits and pricing are custom, and all features appear ticked on the comparison grid.
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-fg-secondary-alt mb-1.5">
                          Marketing Highlights (comma-separated)
                        </label>
                        <textarea
                          rows={3}
                          value={rawFeaturesText}
                          onChange={(e) => handleRawFeaturesChange(e.target.value)}
                          placeholder="e.g. Custom SLA & Dedicated Account Manager, Multi-location & Custom Integrations, Enterprise Security & SSO"
                          className="w-full px-3 py-2 bg-surface border border-line rounded-lg text-xs"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-fg-secondary-alt mb-1.5">
                            Price Display Text
                          </label>
                          <input
                            type="text"
                            value={planForm.customPricing?.displayText || "Custom pricing"}
                            onChange={(e) =>
                              setPlanForm((prev) => ({
                                ...prev,
                                customPricing: {
                                  displayText: e.target.value,
                                  ctaLabel: prev.customPricing?.ctaLabel || "Contact sales",
                                  ctaDestination:
                                    prev.customPricing?.ctaDestination ||
                                    "mailto:sales@mantraassist.com?subject=Enterprise%20Plan%20Inquiry",
                                },
                              }))
                            }
                            className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-fg-secondary-alt mb-1.5">
                            CTA Button Label
                          </label>
                          <input
                            type="text"
                            value={planForm.customPricing?.ctaLabel || "Contact sales"}
                            onChange={(e) =>
                              setPlanForm((prev) => ({
                                ...prev,
                                customPricing: {
                                  displayText: prev.customPricing?.displayText || "Custom pricing",
                                  ctaLabel: e.target.value,
                                  ctaDestination:
                                    prev.customPricing?.ctaDestination ||
                                    "mailto:sales@mantraassist.com?subject=Enterprise%20Plan%20Inquiry",
                                },
                              }))
                            }
                            className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                  /* Quotas Section: Included Seats + Credits (White Rectangular Card) */
                  <div className="p-4 bg-surface rounded-xl border border-line space-y-4">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-fg flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-fg-secondary" />
                      <span>Included Quotas &amp; Capacity</span>
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-fg-secondary-alt mb-1.5">
                          Included Seats (Team Members) *
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={planForm.includedSeats || 2}
                          onChange={(e) =>
                            setPlanForm({ ...planForm, includedSeats: parseInt(e.target.value) || 1 })
                          }
                          className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm font-semibold text-fg"
                        />
                        <p className="text-[11px] text-fg-muted mt-1">Allowed with plan at no extra charge</p>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-fg-secondary-alt mb-1.5">Monthly Credits *</label>
                        <input
                          type="number"
                          min={0}
                          value={planForm.monthlyCredits}
                          onChange={(e) => {
                            const m = parseInt(e.target.value) || 0;
                            setPlanForm({
                              ...planForm,
                              monthlyCredits: m,
                              yearlyCredits: m * 12,
                            });
                          }}
                          className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm font-semibold text-fg"
                        />
                        {!isFreeTrialTier(planForm.tier) ? (
                          <p className="text-[11px] text-fg-muted-alt2 mt-1 tabular-nums">
                            {((planForm.monthlyCredits || 0) * 12).toLocaleString()} credits / year, calculated automatically
                          </p>
                        ) : (
                          <p className="text-[11px] text-fg-muted-alt2 mt-1">Renewed every month</p>
                        )}
                      </div>
                    </div>
                  </div>
                  )}

                  {/* Visibility & Status Flags */}
                  <div className="p-4 bg-surface rounded-xl border border-line space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-fg">Visibility &amp; Highlight</h4>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={planForm.isActive}
                        onChange={(e) => setPlanForm({ ...planForm, isActive: e.target.checked })}
                        className="w-4 h-4 accent-emphasis-soft-alt3 rounded border-line-strong"
                      />
                      <span className="text-xs font-semibold text-fg">Active (Visible to organizations)</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={planForm.isPopular}
                        onChange={(e) => setPlanForm({ ...planForm, isPopular: e.target.checked })}
                        className="w-4 h-4 accent-emphasis-soft-alt3 rounded border-line-strong"
                      />
                      <span className="text-xs font-semibold text-fg">Highlight as Popular (Ribbon on pricing card)</span>
                    </label>
                  </div>

                  {tierSupportsTrial(planForm.tier) && (
                    <div className="p-4 bg-surface border border-line rounded-xl space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <span className="block text-xs font-bold text-fg">Free trial</span>
                          <span className="block text-[11px] text-fg-muted">Allow organizations to try this plan before paying.</span>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={Boolean(planForm.trial?.enabled)}
                          aria-label="Allow free trial"
                          onClick={() =>
                            setPlanForm({
                              ...planForm,
                              trial: { ...(planForm.trial || DEFAULT_TRIAL), enabled: !planForm.trial?.enabled },
                            })
                          }
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                            planForm.trial?.enabled ? "bg-emphasis-soft-alt3" : "bg-surface-strong"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-surface shadow transition ${
                              planForm.trial?.enabled ? "translate-x-4" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      {planForm.trial?.enabled && (
                        <div className="space-y-4 pt-3 border-t border-line-subtle">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
                            <div>
                              <label className="block text-xs font-bold text-fg-secondary-alt mb-1.5">Trial duration *</label>
                              <div className="flex items-center h-10 bg-surface border border-line rounded-lg overflow-hidden">
                                <input
                                  type="number"
                                  min={TRIAL_MIN_DAYS}
                                  max={TRIAL_MAX_DAYS}
                                  value={planForm.trial.durationDays}
                                  onChange={(e) => {
                                    const n = Math.max(1, parseInt(e.target.value) || 1);
                                    setPlanForm({
                                      ...planForm,
                                      trial: { ...planForm.trial!, durationDays: Math.min(TRIAL_MAX_DAYS, n) },
                                    });
                                  }}
                                  className="flex-1 min-w-0 h-full px-3 text-sm font-semibold text-fg outline-none"
                                />
                                <span className="px-3 h-full flex items-center bg-surface-subtle border-l border-line text-xs font-semibold text-fg-tertiary shrink-0">
                                  Days
                                </span>
                              </div>
                            </div>

                            <div>
                              <label className="flex items-center gap-1 text-xs font-bold text-fg-secondary-alt mb-1.5">
                                <span>Trial credits *</span>
                                <InfoTooltip
                                  text="Credits granted for the duration of the trial"
                                  placement="top"
                                  size="sm"
                                />
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={planForm.trial.trialCredits ?? 500}
                                onChange={(e) =>
                                  setPlanForm({
                                    ...planForm,
                                    trial: {
                                      ...planForm.trial!,
                                      trialCredits: Math.max(0, parseInt(e.target.value) || 0),
                                    },
                                  })
                                }
                                className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm font-semibold text-fg"
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-bold text-fg-secondary-alt mb-1.5">Trial seats *</label>
                              <input
                                type="number"
                                min={1}
                                value={planForm.trial.trialSeats ?? planForm.includedSeats ?? 2}
                                onChange={(e) =>
                                  setPlanForm({
                                    ...planForm,
                                    trial: {
                                      ...planForm.trial!,
                                      trialSeats: Math.max(1, parseInt(e.target.value) || 1),
                                    },
                                  })
                                }
                                className="w-full h-10 px-3 bg-surface border border-line rounded-lg text-sm font-semibold text-fg"
                              />
                            </div>
                          </div>

                          <div className="border border-line rounded-lg bg-surface-subtle/40 p-3 space-y-3">
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-xs font-semibold text-fg-soft">
                                Ask for a payment method to start the trial
                              </span>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={Boolean(planForm.trial.requirePaymentMethod)}
                                onClick={() => {
                                  const next = !planForm.trial?.requirePaymentMethod;
                                  setPlanForm({
                                    ...planForm,
                                    trial: {
                                      ...planForm.trial!,
                                      requirePaymentMethod: next,
                                      autoChargeOnEnd: next,
                                    },
                                  });
                                }}
                                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                                  planForm.trial.requirePaymentMethod ? "bg-emphasis-soft-alt3" : "bg-surface-strong"
                                }`}
                              >
                                <span
                                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-surface shadow transition ${
                                    planForm.trial.requirePaymentMethod ? "translate-x-4" : "translate-x-0"
                                  }`}
                                />
                              </button>
                            </div>

                            {planForm.trial.requirePaymentMethod && (
                              <div className="pt-3 border-t border-line/80 space-y-1">
                                <div className="flex items-center justify-between gap-3">
                                  <span className="text-xs font-semibold text-fg-soft">Auto-charge when the trial ends</span>
                                  <button
                                    type="button"
                                    role="switch"
                                    aria-checked={Boolean(planForm.trial.autoChargeOnEnd)}
                                    onClick={() =>
                                      setPlanForm({
                                        ...planForm,
                                        trial: { ...planForm.trial!, autoChargeOnEnd: !planForm.trial?.autoChargeOnEnd },
                                      })
                                    }
                                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                                      planForm.trial.autoChargeOnEnd ? "bg-emphasis-soft-alt3" : "bg-surface-strong"
                                    }`}
                                  >
                                    <span
                                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-surface shadow transition ${
                                        planForm.trial.autoChargeOnEnd ? "translate-x-4" : "translate-x-0"
                                      }`}
                                    />
                                  </button>
                                </div>
                                <p className="text-[11px] text-fg-muted">
                                  The saved payment method is charged the plan price when the trial ends, unless the user cancels first.
                                </p>
                              </div>
                            )}
                          </div>

                          <p className="text-[11px] text-fg-muted italic">
                            Note: Users can cancel their trial any time before it ends.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: Modules & Features (FR-2 & FR-3) */}
              {planDrawerTab === "features" && (
                <div className="space-y-4">
                  <div className="border border-line rounded-xl bg-surface p-4 space-y-3">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-fg flex items-center gap-1.5">
                        <Layers className="w-4 h-4 text-fg-secondary" />
                        <span>Assign Modules &amp; Module Features</span>
                      </h4>
                      <p className="text-[11px] text-fg-muted mt-0.5">
                        Controls functional system access. An organisation with this plan only gets access to enabled modules and features.
                      </p>
                    </div>

                    <PlanModuleTreeEditor
                      tree={moduleTree}
                      access={planForm.moduleAccess || {}}
                      industryCategory={planForm.industryCategory || planForm.targetCategory || "All"}
                      countryScope={planForm.featureCountryScope || {}}
                      onCountryScopeChange={(nextScope) =>
                        setPlanForm((prev) => ({ ...prev, featureCountryScope: nextScope }))
                      }
                      onChange={(next) => {
                        const legacy = deriveLegacyModules(next);
                        setPlanForm((prev) => ({
                          ...prev,
                          moduleAccess: next,
                          modules: legacy.modules,
                          moduleFeatures: legacy.moduleFeatures,
                        }));
                      }}
                    />
                  </div>

                  {/* FR-3: Plan Display Text */}
                  <div className="border border-line rounded-xl bg-surface p-4 space-y-3">
                    <div className="flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-fg-secondary" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-fg">
                        Plan Display Content
                      </h4>
                      <InfoTooltip
                        text="Comma-separated marketing highlights shown on the client pricing card. Editing the comma-separated list updates the checklist items automatically."
                        placement="top"
                        size="sm"
                      />
                    </div>

                    <div>
                      <textarea
                        rows={2}
                        value={rawFeaturesText}
                        onChange={(e) => handleRawFeaturesChange(e.target.value)}
                        placeholder="e.g. 2 team members, 1,000 credits/mo, 24/7 AI Receptionist"
                        className="w-full px-3 py-2 bg-surface border border-line rounded-lg text-xs font-mono"
                      />
                    </div>

                    {planForm.features.length > 0 && (
                      <div className="space-y-1.5">
                        {planForm.features.map((feat, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={feat}
                              onChange={(e) => handleFeatureItemChange(idx, e.target.value)}
                              placeholder={`Feature #${idx + 1}`}
                              className="flex-1 px-3 py-1.5 bg-surface border border-line rounded-lg text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveFeatureItem(idx)}
                              className="p-1 text-fg-subtle hover:text-accent-rose-fg-600 cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 3: Templates (FR-4) */}
              {planDrawerTab === "templates" && (
                <div className="border border-line rounded-xl bg-surface p-4 space-y-4">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-fg flex items-center gap-1.5">
                      <Workflow className="w-4 h-4 text-fg-secondary" />
                      <span>Provisioned Industry Templates</span>
                    </h4>
                    <p className="text-[11px] text-fg-muted mt-0.5">
                      Attach templates across all categories provisioned automatically with this plan.
                    </p>
                  </div>

                  <PageTopBar
                    leftElement={
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="w-[170px]">
                          <PremiumSelect
                            ariaLabel="Template Category"
                            value={templateTypeFilter}
                            options={[
                              { value: "all", label: "All Categories" },
                              { value: "process", label: "Processes" },
                              { value: "workflow", label: "Workflows" },
                              { value: "automation", label: "Automations" },
                              { value: "chat_agent", label: "Chat Agents" },
                              { value: "webform", label: "Forms" },
                              { value: "document", label: "Document Templates" },
                              { value: "product_service", label: "Product / Services" },
                              { value: "task", label: "Task Templates" },
                              { value: "resource", label: "Resources" },
                              { value: "knowledge_base", label: "Knowledge Base" },
                              { value: "sections_fields", label: "Sections/Fields" },
                              { value: "roles_permissions", label: "Roles & Permissions" },
                            ]}
                            onChange={(val) => setTemplateTypeFilter(val as any)}
                          />
                        </div>

                        <div className="w-[180px]">
                          <PremiumSelect
                            ariaLabel="Template Industry"
                            value={templateIndustryFilter}
                            options={[
                              { value: "all", label: "All Industries" },
                              ...drawerIndustryOptions.map((indName) => ({
                                value: indName,
                                label: indName,
                              })),
                            ]}
                            onChange={(val) => setTemplateIndustryFilter(val)}
                          />
                        </div>
                      </div>
                    }
                      showSearch={true}
                      searchQuery={templateSearchQuery}
                      onSearchChange={setTemplateSearchQuery}
                      searchPlaceholder="Search template name..."
                    />

                  <div className="border border-line rounded-none overflow-hidden">
                    <TableComponent
                      data={filteredDrawerTemplates}
                      getRowId={(row) => row.id}
                      enableSelection={true}
                      selectedIds={selectedTemplateIds}
                      onSelectionChange={setSelectedTemplateIds}
                      bulkActions={[
                        {
                          label: "Add all",
                          icon: <Plus className="w-3.5 h-3.5" />,
                          onClick: (ids) => {
                            const toAdd = filteredDrawerTemplates.filter((t) => ids.has(t.id));
                            setPlanForm((prev) => {
                              const current = prev.linkedTemplates || [];
                              const next = [
                                ...current,
                                ...toAdd.filter((t) => !current.some((c) => c.id === t.id)),
                              ];
                              return { ...prev, linkedTemplates: next };
                            });
                            setSelectedTemplateIds(new Set());
                            toast.success(`Added ${toAdd.length} template(s) to plan`);
                          },
                        },
                      ]}
                      enableColumnCustomization={false}
                      pagination={false}
                      emptyMessage="No templates match your filter."
                      columns={[
                        {
                          key: "name",
                          header: "Template Name",
                          render: (tpl) => (
                            <span className="text-xs font-semibold text-fg">{tpl.name}</span>
                          ),
                        },
                        {
                          key: "type",
                          header: "Category",
                          width: "150px",
                          render: (tpl) => (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase bg-surface-muted text-fg-secondary">
                              {tpl.type.replace("_", " ")}
                            </span>
                          ),
                        },
                        {
                          key: "industry",
                          header: "Industry",
                          width: "150px",
                          render: (tpl) => (
                            <span className="text-xs text-fg-tertiary">{tpl.industry}</span>
                          ),
                        },
                        {
                          key: "include",
                          header: "Include",
                          width: "84px",
                          align: "center",
                          render: (tpl) => {
                            const isSelected = (planForm.linkedTemplates || []).some((t) => t.id === tpl.id);
                            return (
                              <button
                                type="button"
                                role="switch"
                                aria-checked={isSelected}
                                aria-label={`Include ${tpl.name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleTemplate(tpl);
                                }}
                                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                                  isSelected ? "bg-emphasis-soft-alt3" : "bg-surface-strong"
                                }`}
                              >
                                <span
                                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-surface shadow transition ${
                                    isSelected ? "translate-x-4" : "translate-x-0"
                                  }`}
                                />
                              </button>
                            );
                          },
                        },
                      ]}
                    />
                  </div>
                </div>
              )}

              {/* TAB 4: Country Pricing or Enterprise Custom Pricing */}
              {planDrawerTab === "pricing" && (
                isFreeTrialTier(planForm.tier) ? (
                  <div className="p-6 bg-success-50/60 border border-success-200 rounded-2xl text-center space-y-1.5">
                    <div className="text-sm font-bold text-success-fg-900">Free Trial — Priced at ₹0 / $0</div>
                    <p className="text-xs text-success-fg-700">
                      Free Trial plans have no monthly or yearly quotes and are allocated one-time for {planForm.trialDurationDays || 14} days on signup.
                    </p>
                  </div>
                ) : pricingMode === "custom" ? (
                  (() => {
                    const selectedOrg = orgOptions.find((o) => o.id === planForm.organizationId);
                    const activeCountryCode = planForm.customPricing?.country || planForm.countryPricing?.[0]?.country || "United States";
                    const countryMeta =
                      SUPPORTED_COUNTRIES.find((c) => c.country === activeCountryCode) || SUPPORTED_COUNTRIES[0];
                    const currentMonthly =
                      planForm.customPricing?.monthlyPrice ?? planForm.countryPricing?.[0]?.monthlyPrice ?? 0;
                    const currentYearly =
                      planForm.customPricing?.yearlyPrice ?? planForm.countryPricing?.[0]?.yearlyPrice ?? 0;

                    const updateEnterprisePrice = (patch: {
                      country?: string;
                      monthlyPrice?: number;
                      yearlyPrice?: number;
                    }) => {
                      const nextCountryName = patch.country ?? activeCountryCode;
                      const nextMeta =
                        SUPPORTED_COUNTRIES.find((c) => c.country === nextCountryName) || SUPPORTED_COUNTRIES[0];
                      const nextMonthly = patch.monthlyPrice ?? currentMonthly;
                      const nextYearly = patch.yearlyPrice ?? currentYearly;

                      setPlanForm((prev) => ({
                        ...prev,
                        customPricing: {
                          displayText: prev.customPricing?.displayText || "Custom pricing",
                          startingFromNote: prev.customPricing?.startingFromNote || "",
                          ctaLabel: prev.customPricing?.ctaLabel || "Contact sales",
                          ctaDestination: prev.customPricing?.ctaDestination || "/contact",
                          whatsIncludedBlurb: prev.customPricing?.whatsIncludedBlurb || "",
                          country: nextMeta.country,
                          currency: nextMeta.currency,
                          currencySymbol: nextMeta.symbol,
                          monthlyPrice: nextMonthly,
                          yearlyPrice: nextYearly,
                        },
                        countryPricing: [
                          {
                            country: nextMeta.country,
                            currency: nextMeta.currency,
                            currencySymbol: nextMeta.symbol,
                            monthlyPrice: nextMonthly,
                            yearlyPrice: nextYearly,
                            isDefault: true,
                          },
                        ],
                      }));
                    };

                    return (
                      <div className="p-5 bg-surface border border-line-alt3 rounded-2xl space-y-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-fg-alt">
                              Custom Organization Pricing
                            </h4>
                            <p className="text-xs text-fg-muted-alt2 mt-0.5">
                              Set the custom country and billing price for{" "}
                              <strong className="text-fg">
                                {selectedOrg ? selectedOrg.name : "this organization"}
                              </strong>
                              .
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-xs font-semibold text-fg-secondary-alt mb-1.5">
                              Country / Currency
                            </label>
                            <PremiumSelect
                              ariaLabel="Enterprise Country"
                              value={countryMeta.country}
                              options={SUPPORTED_COUNTRIES.map((c) => ({
                                value: c.country,
                                label: `${c.country} (${c.currency})`,
                              }))}
                              onChange={(val) => updateEnterprisePrice({ country: val })}
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-fg-secondary-alt mb-1.5">
                              Monthly Price ({countryMeta.symbol})
                            </label>
                            <div className="relative flex items-center">
                              <span className="absolute left-3 text-xs font-bold text-fg-muted">
                                {countryMeta.symbol}
                              </span>
                              <input
                                type="number"
                                min={0}
                                value={currentMonthly}
                                onChange={(e) =>
                                  updateEnterprisePrice({
                                    monthlyPrice: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-full h-11 pl-8 pr-3 bg-surface border border-line-alt3 rounded-md text-xs font-semibold text-fg outline-none focus:border-brand"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-fg-secondary-alt mb-1.5">
                              Yearly Price ({countryMeta.symbol})
                            </label>
                            <div className="relative flex items-center">
                              <span className="absolute left-3 text-xs font-bold text-fg-muted">
                                {countryMeta.symbol}
                              </span>
                              <input
                                type="number"
                                min={0}
                                value={currentYearly}
                                onChange={(e) =>
                                  updateEnterprisePrice({
                                    yearlyPrice: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-full h-11 pl-8 pr-3 bg-surface border border-line-alt3 rounded-md text-xs font-semibold text-fg outline-none focus:border-brand"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()
                ) : (
                <div className="border border-line rounded-xl bg-surface p-4 space-y-4">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-fg flex items-center gap-1.5">
                      <Globe className="w-4 h-4 text-fg-secondary" />
                      <span>Country Pricing Matrix</span>
                    </h4>
                    <p className="text-xs text-fg-muted-alt2 mt-0.5">
                      Configure pricing in each supported country. Mark one row as Default (fallback) for unlisted regions.
                    </p>
                  </div>

                  <PageTopBar
                    secondaryActions={
                      <div className="w-[180px]">
                        <PremiumSelect
                          variant="dark"
                          ariaLabel="Add Country Rate"
                          value=""
                          placeholder="+ Add Country Rate"
                          menuMinWidth={210}
                          options={SUPPORTED_COUNTRIES.map((c) => ({
                            value: c.country,
                            label: `${c.country} (${c.currency})`,
                          }))}
                          onChange={(val) => {
                            if (val) handleAddCountryPrice(val);
                          }}
                        />
                      </div>
                    }
                  />

                  <div className="border border-line rounded-none overflow-hidden">
                    <TableComponent
                      data={planForm.countryPricing}
                      getRowId={(row) => row.country}
                      enableSelection={false}
                      enableColumnCustomization={false}
                      pagination={false}
                      emptyMessage="No country rates configured."
                      columns={[
                        {
                          key: "country",
                          header: "Country",
                          render: (cp) => (
                            <span className="text-xs font-semibold text-fg-soft">{cp.country}</span>
                          ),
                        },
                        {
                          key: "currency",
                          header: "Currency",
                          width: "96px",
                          render: (cp) => (
                            <span className="text-xs font-medium text-fg-tertiary">
                              {cp.currency} ({cp.currencySymbol})
                            </span>
                          ),
                        },
                        {
                          key: "monthly",
                          header: "Monthly",
                          width: "105px",
                          render: (cp, idx) => (
                            <input
                              type="number"
                              min={0}
                              value={cp.monthlyPrice}
                              onChange={(e) =>
                                handleUpdateCountryPrice(idx, "monthlyPrice", parseFloat(e.target.value) || 0)
                              }
                              className="w-20 h-8 px-2 bg-surface border border-line rounded-md text-xs font-semibold"
                            />
                          ),
                        },
                        {
                          key: "yearly",
                          header: "Yearly",
                          width: "105px",
                          render: (cp, idx) => (
                            <input
                              type="number"
                              min={0}
                              value={cp.yearlyPrice}
                              onChange={(e) =>
                                handleUpdateCountryPrice(idx, "yearlyPrice", parseFloat(e.target.value) || 0)
                              }
                              className="w-20 h-8 px-2 bg-surface border border-line rounded-md text-xs font-semibold"
                            />
                          ),
                        },
                        {
                          key: "default",
                          header: "Default",
                          width: "105px",
                          render: (cp) => (
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="radio"
                                name="defaultCountryPricing"
                                checked={Boolean(cp.isDefault)}
                                onChange={() => handleSetDefaultCountryPrice(cp.country)}
                                className="accent-emphasis-soft-alt3 cursor-pointer"
                              />
                              <span className="text-[11px] font-medium text-fg-secondary">
                                {cp.isDefault ? "Default" : "Set default"}
                              </span>
                            </label>
                          ),
                        },
                        {
                          key: "remove",
                          header: "",
                          width: "44px",
                          align: "center",
                          render: (cp) => (
                            <button
                              type="button"
                              onClick={() => handleRemoveCountryPrice(cp.country)}
                              className="text-fg-subtle hover:text-accent-rose-fg-600 cursor-pointer"
                              title="Delete country rate"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ),
                        },
                      ]}
                    />
                  </div>
                </div>
                )
              )}
        </form>
      </DrawerShell>

      {/* ── CREATE / EDIT CREDIT PACKAGE DRAWER ── */}
      {isCreditDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-scrim/40 backdrop-blur-xs">
          <div data-drawer-panel className="w-full max-w-xl bg-surface h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-200">
            <div className="p-5 border-b border-line-alt flex items-center justify-between shrink-0 bg-surface-subtle/50">
              <div>
                <h2 className="text-lg font-bold text-fg-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                  {editingPackage ? `Edit Credit Pack: ${editingPackage.name}` : "Create Credit Pack"}
                </h2>
                <p className="text-xs text-fg-muted-alt">Configure fixed credit bundle, costs, and country rates</p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreditDrawerOpen(false)}
                className="p-2 text-fg-subtle-alt hover:text-fg-secondary-alt hover:bg-surface-muted-alt rounded-xl cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form id="pkg-form" onSubmit={handleSavePackageSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-fg-secondary-alt mb-1">Package Name *</label>
                <input
                  type="text"
                  required
                  value={packageForm.name}
                  onChange={(e) => setPackageForm({ ...packageForm, name: e.target.value })}
                  placeholder="e.g. 10,000 Credits Pack"
                  className="w-full px-3 py-2 bg-surface border border-line-alt rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-fg-secondary-alt mb-1">Credits Included *</label>
                  <input
                    type="number"
                    min={100}
                    step={100}
                    value={packageForm.credits}
                    onChange={(e) => setPackageForm({ ...packageForm, credits: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 bg-surface border border-line-alt rounded-xl text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-fg-secondary-alt mb-1">Base Cost (USD $) *</label>
                  <div className="flex items-center gap-1.5">
                    <span className="text-fg-muted-alt font-bold">$</span>
                    <input
                      type="number"
                      step={0.01}
                      value={packageForm.totalPrice}
                      onChange={(e) => setPackageForm({ ...packageForm, totalPrice: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 bg-surface border border-line-alt rounded-xl text-sm font-bold font-mono"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-fg-secondary-alt mb-1">Badge (Optional)</label>
                <input
                  type="text"
                  value={packageForm.badge || ""}
                  onChange={(e) => setPackageForm({ ...packageForm, badge: e.target.value })}
                  placeholder="e.g. Most Popular, Save 15%"
                  className="w-full px-3 py-2 bg-surface border border-line-alt rounded-xl text-sm"
                />
              </div>

              {/* Country-wise Pricing Table */}
              <div className="pt-3 border-t border-line-alt space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-fg-alt flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-primary-fg-600" />
                      <span>Country-wise Pricing</span>
                    </h4>
                    <p className="text-[11px] text-fg-muted-alt">
                      Workspaces automatically see pricing in their localized currency
                    </p>
                  </div>

                  <select
                    onChange={(e) => {
                      if (e.target.value) {
                        handleAddCreditPackageCountryPrice(e.target.value);
                        e.target.value = "";
                      }
                    }}
                    className="px-2 py-1 text-xs font-bold border border-primary-300 text-primary-fg-700 rounded-lg bg-primary-50 cursor-pointer"
                  >
                    <option value="">+ Add Country</option>
                    {SUPPORTED_COUNTRIES.map((c) => (
                      <option key={c.country} value={c.country}>
                        {c.country} ({c.currency})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="border border-line-alt rounded-xl overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-surface-subtle text-fg-tertiary-alt font-semibold border-b border-line-alt">
                      <tr>
                        <th className="p-2.5">Country / Currency</th>
                        <th className="p-2.5">Pack Cost</th>
                        <th className="p-2.5 w-8"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle-alt">
                      {(packageForm.countryPricing || []).map((cp, idx) => (
                        <tr key={cp.country}>
                          <td className="p-2.5 font-semibold text-fg-soft-alt2">
                            {cp.country} ({cp.currency} {cp.currencySymbol})
                          </td>
                          <td className="p-2.5">
                            <div className="flex items-center gap-1">
                              <span className="text-fg-muted-alt font-bold">{cp.currencySymbol}</span>
                              <input
                                type="number"
                                min={0}
                                value={cp.price}
                                onChange={(e) =>
                                  handleUpdateCreditPackageCountryPrice(idx, parseFloat(e.target.value) || 0)
                                }
                                className="w-24 px-2 py-1 bg-surface border border-line-alt rounded text-xs font-semibold font-mono"
                              />
                            </div>
                          </td>
                          <td className="p-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveCreditPackageCountryPrice(cp.country)}
                              className="text-fg-subtle-alt hover:text-danger-fg-600 p-1 rounded cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={packageForm.isActive}
                    onChange={(e) => setPackageForm({ ...packageForm, isActive: e.target.checked })}
                    className="w-4 h-4 text-primary-fg-600 rounded border-line-strong-alt"
                  />
                  <span className="text-xs font-bold text-fg-alt">Active (Visible in client top-up modal)</span>
                </label>
              </div>
            </form>

            <div className="p-4 bg-surface-subtle border-t border-line-alt flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setIsCreditDrawerOpen(false)}
                className="px-4 py-2 border border-line-strong-alt text-fg-secondary-alt rounded-xl text-xs font-semibold hover:bg-surface-muted-alt cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="pkg-form"
                className="px-5 py-2 bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis rounded-xl text-xs font-bold shadow-xs cursor-pointer"
              >
                {editingPackage ? "Save Pack" : "Create Credit Pack"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── CREATE / EDIT TEAM MEMBER PACK DRAWER ── */}
      {isTeamPackDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-scrim/40 backdrop-blur-xs">
          <div data-drawer-panel className="w-full max-w-xl bg-surface h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-200">
            <div className="p-5 border-b border-line-alt flex items-center justify-between shrink-0 bg-surface-subtle/50">
              <div>
                <h2 className="text-lg font-bold text-fg-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                  {editingTeamPack ? `Edit Team Pack: ${editingTeamPack.name}` : "Create Team Member Pack"}
                </h2>
                <p className="text-xs text-fg-muted-alt">Configure seat bundle, monthly cost, and country rates</p>
              </div>
              <button
                type="button"
                onClick={() => setIsTeamPackDrawerOpen(false)}
                className="p-2 text-fg-subtle-alt hover:text-fg-secondary-alt hover:bg-surface-muted-alt rounded-xl cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form id="team-form" onSubmit={handleSaveTeamPackSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-fg-secondary-alt mb-1">Pack Name *</label>
                <input
                  type="text"
                  required
                  value={teamPackForm.name}
                  onChange={(e) => setTeamPackForm({ ...teamPackForm, name: e.target.value })}
                  placeholder="e.g. 5 Team Members Pack"
                  className="w-full px-3 py-2 bg-surface border border-line-alt rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-fg-secondary-alt mb-1">Extra Members (Seats) *</label>
                  <input
                    type="number"
                    min={1}
                    value={teamPackForm.members}
                    onChange={(e) => setTeamPackForm({ ...teamPackForm, members: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 bg-surface border border-line-alt rounded-xl text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-fg-secondary-alt mb-1">Base Monthly Cost (USD $) *</label>
                  <div className="flex items-center gap-1.5">
                    <span className="text-fg-muted-alt font-bold">$</span>
                    <input
                      type="number"
                      step={1}
                      value={teamPackForm.totalPrice}
                      onChange={(e) => setTeamPackForm({ ...teamPackForm, totalPrice: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 bg-surface border border-line-alt rounded-xl text-sm font-bold font-mono"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-fg-secondary-alt mb-1">Badge (Optional)</label>
                <input
                  type="text"
                  value={teamPackForm.badge || ""}
                  onChange={(e) => setTeamPackForm({ ...teamPackForm, badge: e.target.value })}
                  placeholder="e.g. Most Popular (Save 10%)"
                  className="w-full px-3 py-2 bg-surface border border-line-alt rounded-xl text-sm"
                />
              </div>

              {/* Country-wise Pricing Table */}
              <div className="pt-3 border-t border-line-alt space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-fg-alt flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-primary-fg-600" />
                      <span>Country-wise Pricing</span>
                    </h4>
                    <p className="text-[11px] text-fg-muted-alt">
                      Workspaces automatically see pricing in their localized currency
                    </p>
                  </div>

                  <select
                    onChange={(e) => {
                      if (e.target.value) {
                        handleAddTeamPackCountryPrice(e.target.value);
                        e.target.value = "";
                      }
                    }}
                    className="px-2 py-1 text-xs font-bold border border-primary-300 text-primary-fg-700 rounded-lg bg-primary-50 cursor-pointer"
                  >
                    <option value="">+ Add Country</option>
                    {SUPPORTED_COUNTRIES.map((c) => (
                      <option key={c.country} value={c.country}>
                        {c.country} ({c.currency})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="border border-line-alt rounded-xl overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-surface-subtle text-fg-tertiary-alt font-semibold border-b border-line-alt">
                      <tr>
                        <th className="p-2.5">Country / Currency</th>
                        <th className="p-2.5">Pack Cost / mo</th>
                        <th className="p-2.5 w-8"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-subtle-alt">
                      {(teamPackForm.countryPricing || []).map((cp, idx) => (
                        <tr key={cp.country}>
                          <td className="p-2.5 font-semibold text-fg-soft-alt2">
                            {cp.country} ({cp.currency} {cp.currencySymbol})
                          </td>
                          <td className="p-2.5">
                            <div className="flex items-center gap-1">
                              <span className="text-fg-muted-alt font-bold">{cp.currencySymbol}</span>
                              <input
                                type="number"
                                min={0}
                                value={cp.price}
                                onChange={(e) =>
                                  handleUpdateTeamPackCountryPrice(idx, parseFloat(e.target.value) || 0)
                                }
                                className="w-24 px-2 py-1 bg-surface border border-line-alt rounded text-xs font-semibold font-mono"
                              />
                            </div>
                          </td>
                          <td className="p-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveTeamPackCountryPrice(cp.country)}
                              className="text-fg-subtle-alt hover:text-danger-fg-600 p-1 rounded cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={teamPackForm.isActive}
                    onChange={(e) => setTeamPackForm({ ...teamPackForm, isActive: e.target.checked })}
                    className="w-4 h-4 text-primary-fg-600 rounded border-line-strong-alt"
                  />
                  <span className="text-xs font-bold text-fg-alt">Active (Visible in client add seats drawer)</span>
                </label>
              </div>
            </form>

            <div className="p-4 bg-surface-subtle border-t border-line-alt flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setIsTeamPackDrawerOpen(false)}
                className="px-4 py-2 border border-line-strong-alt text-fg-secondary-alt rounded-xl text-xs font-semibold hover:bg-surface-muted-alt cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="team-form"
                className="px-5 py-2 bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis rounded-xl text-xs font-bold shadow-xs cursor-pointer"
              >
                {editingTeamPack ? "Save Pack" : "Create Team Pack"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── EDIT CREDIT ACTION MODAL (FR-13) ── */}
      {isActionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim/40 backdrop-blur-xs p-4">
          <div className="bg-surface rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-line-subtle-alt pb-3">
              <div>
                <h3 className="text-base font-bold text-fg-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                  Edit Credit Rate for Action
                </h3>
                <p className="text-xs text-fg-muted-alt">Configure credits deducted per unit event</p>
              </div>
              <button
                type="button"
                onClick={() => setIsActionModalOpen(false)}
                className="p-1.5 text-fg-subtle-alt hover:text-fg-secondary-alt rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveActionSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-fg-secondary-alt mb-1">Action Name</label>
                <input
                  type="text"
                  required
                  value={actionForm.name}
                  onChange={(e) => setActionForm({ ...actionForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-surface border border-line-alt rounded-xl text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-fg-secondary-alt mb-1">Credits Deducted</label>
                  <input
                    type="number"
                    min={1}
                    value={actionForm.creditsDeducted}
                    onChange={(e) => setActionForm({ ...actionForm, creditsDeducted: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 bg-surface border border-line-alt rounded-xl text-sm font-bold text-fg-alt font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-fg-secondary-alt mb-1">Unit Basis</label>
                  <input
                    type="text"
                    value={actionForm.unitLabel}
                    onChange={(e) => setActionForm({ ...actionForm, unitLabel: e.target.value })}
                    className="w-full px-3 py-2 bg-surface border border-line-alt rounded-xl text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-fg-secondary-alt mb-1">Linked Feature Category</label>
                <select
                  value={actionForm.linkedFeature}
                  onChange={(e) => setActionForm({ ...actionForm, linkedFeature: e.target.value as any })}
                  className="w-full px-3 py-2 bg-surface border border-line-alt rounded-xl text-sm font-semibold"
                >
                  <option value="Calls">Calls (Voice & Telephony)</option>
                  <option value="SMS">SMS (Two-Way Messaging)</option>
                  <option value="Email">Email (Notifications & Campaigns)</option>
                  <option value="Workflows">Workflows (Automations)</option>
                  <option value="AI Scribe">AI Scribe (Clinical Transcription)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-line-subtle-alt">
                <button
                  type="button"
                  onClick={() => setIsActionModalOpen(false)}
                  className="px-4 py-2 border border-line-strong-alt text-fg-secondary-alt rounded-xl text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis rounded-xl text-xs font-bold"
                >
                  Save Rate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── CREATE / EDIT PLAN CATEGORY DRAWER ── */}
      {isCategoryDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-scrim/40 backdrop-blur-xs">
          <div data-drawer-panel className="w-full max-w-xl bg-surface h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="p-5 border-b border-line-alt shrink-0 bg-surface-subtle/70">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-fg-alt" style={{ fontFamily: "Outfit, sans-serif" }}>
                    {editingCategory ? `Edit Category: ${editingCategory.name}` : "Create Plan Category"}
                  </h2>
                  <p className="text-xs text-fg-muted-alt">
                    Configure the plan category name, description, and assign its Admin Scope.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCategoryDrawerOpen(false)}
                  className="p-2 text-fg-subtle-alt hover:text-fg-secondary-alt hover:bg-surface-muted-alt rounded-xl cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Drawer Body */}
            <form id="category-form" onSubmit={handleSaveCategorySubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-fg-secondary-alt mb-1">Category Name *</label>
                  <input
                    type="text"
                    required
                    value={categoryForm.name}
                    onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                    placeholder="e.g. AI Scribe, EHR, Fleet Telematics..."
                    className="w-full px-3.5 py-2 bg-surface border border-line-alt rounded-xl text-sm font-semibold outline-none focus:border-primary-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-fg-secondary-alt mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={categoryForm.description}
                    onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })}
                    placeholder="Summary of this category and what plans under it represent..."
                    className="w-full px-3.5 py-2 bg-surface border border-line-alt rounded-xl text-sm outline-none focus:border-primary-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-fg-secondary-alt mb-1">Industry Category *</label>
                  <select
                    value={categoryForm.industryCategory || "Healthcare"}
                    onChange={(e) => setCategoryForm({ ...categoryForm, industryCategory: e.target.value })}
                    className="w-full px-3.5 py-2 bg-surface border border-line-alt rounded-xl text-sm font-semibold outline-none focus:border-primary-500"
                  >
                    {INITIAL_CATEGORIES.map((ind) => (
                      <option key={ind.id} value={ind.name}>
                        {ind.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Active Toggle */}
                <div className="pt-2 flex items-center justify-between p-3.5 bg-surface-subtle border border-line/80 rounded-xl">
                  <div>
                    <span className="text-xs font-bold text-fg-soft block">Active Status</span>
                    <span className="text-[11px] text-fg-muted">Allow plans to use this category</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={categoryForm.isActive}
                    onChange={(e) => setCategoryForm({ ...categoryForm, isActive: e.target.checked })}
                    className="w-4 h-4 rounded text-primary-fg-600 border-line-strong-alt cursor-pointer"
                  />
                </div>
              </div>
            </form>

            {/* Drawer Footer */}
            <div className="p-4 border-t border-line-alt shrink-0 bg-surface flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsCategoryDrawerOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-fg-secondary-alt hover:bg-surface-muted-alt rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="category-form"
                className="px-5 py-2 text-xs font-semibold text-fg-on-emphasis bg-emphasis hover:bg-emphasis-soft rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Category</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
