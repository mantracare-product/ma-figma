import React, { useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router";
import { toast } from "sonner";
import { useOrganization } from "../../context/OrganizationContext";
import { useHowItWorks } from "../../context/HowItWorksContext";
import { useAuth } from "../../context/AuthContext";
import {
  Building2,
  Building,
  MapPin,
  Clock,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  Check,
  X,
  Plus,
  Trash2,
  FileText,
  FileUp,
  Search,
  Headphones,
  Calendar,
  Layers,
  FileCheck2,
  Globe,
  CreditCard,
  ShieldCheck,
  Coins,
  Users,
  AlertCircle,
  Eye,
} from "lucide-react";
import AuthShell, { getAuthFlowSteps } from "./AuthShell";
import { getMiraLine, MiraScreenKey } from "./miraCopy";
import { UploadedDoc, formatBytes } from "./onboardingHelpers";
import {
  getStoredProcesses,
  saveStoredProcesses,
  PROCESS_STORE_EVENT,
} from "../../../lib/useProcessStore";
import { initializeFreshSignupWorkspace } from "../../../lib/onboardingWorkspace";
import {
  INITIAL_CATEGORIES,
  getIndustriesForCategory,
} from "../../../data/industryReferenceData";
import {
  ALL_REQUIREMENT_NAMES,
  computeDefaultCategory,
  computeRecommendedTier,
  REQUIREMENT_OPTIONS_BY_CATEGORY,
  formatCategoryWithPrefix,
  PlanCategoryType,
  RecommendedTierType,
  TIER_RANK,
} from "../../../lib/planRecommendation";
import {
  assignFreePlanForCategory,
  assignPlanToWorkspace,
  startPlanTrial,
  getStoredPlans,
  IndustryPlan,
} from "../../../lib/plansBillingStore";

export const COUNTRIES = [
  "United States",
  "United Kingdom",
  "Canada",
  "Australia",
  "India",
  "Germany",
  "France",
  "United Arab Emirates",
  "Singapore",
  "Spain",
  "Italy",
  "Brazil",
  "Mexico",
  "Japan",
  "South Africa",
  "New Zealand",
  "Ireland",
  "Switzerland",
  "Netherlands",
  "Other",
];

export const INDUSTRY_OPTIONS = INITIAL_CATEGORIES.filter((c) => c.isActive).map((c) => c.name);

export const CATEGORY_SPECIALTIES: Record<string, string[]> = Object.fromEntries(
  INITIAL_CATEGORIES.map((c) => [c.name, c.industries])
);

const ALL_DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

export const PRACTICE_BUILD_STATUSES = [
  "your organization",
  "Workspace",
  "Knowledge",
  "Schedule",
  "AI Reception",
];

// ─────────────────────────────────────────────────────────────
// TYPEWRITER ANIMATION COMPONENT ("Setting up " is fixed)
// ─────────────────────────────────────────────────────────────
function TypewriterStatus({
  onWordChange,
}: {
  onWordChange?: (wordIndex: number) => void;
}) {
  const [wordIdx, setWordIdx] = useState(0);
  const [text, setText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    onWordChange?.(wordIdx);
  }, [wordIdx, onWordChange]);

  useEffect(() => {
    const currentWord = PRACTICE_BUILD_STATUSES[wordIdx];
    const isLastWord = wordIdx === PRACTICE_BUILD_STATUSES.length - 1;

    let timeout: any;

    if (!isDeleting) {
      if (text.length < currentWord.length) {
        timeout = setTimeout(() => {
          setText(currentWord.slice(0, text.length + 1));
        }, 36);
      } else if (!isLastWord) {
        timeout = setTimeout(() => {
          setIsDeleting(true);
        }, 620);
      }
    } else {
      if (text.length > 0) {
        timeout = setTimeout(() => {
          setText(currentWord.slice(0, text.length - 1));
        }, 20);
      } else {
        setIsDeleting(false);
        setWordIdx((prev) => Math.min(prev + 1, PRACTICE_BUILD_STATUSES.length - 1));
      }
    }

    return () => clearTimeout(timeout);
  }, [text, isDeleting, wordIdx]);

  return (
    <div className="flex items-center justify-center text-sm sm:text-base font-medium text-fg-tertiary mt-9 tracking-tight select-none">
      <span>Setting up&nbsp;</span>
      <span className="font-semibold text-fg inline-flex items-center">
        {text}
        <span className="inline-block w-[2px] h-4.5 bg-emphasis ml-1 animate-pulse" />
      </span>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// CIRCULAR PROGRESS RING (Top-Right Corner on Each Step)
// ─────────────────────────────────────────────────────────────
function ProgressRing({ currentStep, totalSteps = 5 }: { currentStep: number; totalSteps?: number }) {
  const size = 46;
  const strokeWidth = 3.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = currentStep / totalSteps;
  const strokeDashoffset = circumference - progress * circumference;

  return (
    <div className="flex items-center gap-2 shrink-0">
      <div
        className="relative flex items-center justify-center shrink-0"
        style={{ width: size, height: size }}
        title={`Step ${currentStep} of ${totalSteps}`}
      >
        <svg className="w-full h-full -rotate-90 transform" viewBox={`0 0 ${size} ${size}`}>
          {/* Background circle track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="#F1F5F9"
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          {/* Progress circle stroke in slate-900 / dark primary brand color */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="#182230"
            strokeWidth={strokeWidth}
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span
            className="text-[12px] font-bold text-fg-soft leading-none"
            style={{ fontFamily: "Inter, sans-serif" }}
          >
            {currentStep}/{totalSteps}
          </span>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// SHARED WEBSITE DETECTED CAPSULE (Brand Blue, Above Card)
// ─────────────────────────────────────────────────────────────
export function WebsiteDetectedCapsule({
  label = "Fetched from",
  websiteDisplay,
}: {
  label?: string;
  websiteDisplay: string;
}) {
  return (
    <div
      className="inline-flex items-center h-7 px-3 rounded-full text-[12px] bg-info-50 border border-line-alt7 shadow-2xs max-w-[calc(100vw-32px)] select-none whitespace-nowrap shrink-0"
      style={{ height: "28px" }}
    >
      {/* Sparkle icon (14px) + label in brand blue, medium weight, 6px gap */}
      <div className="flex items-center gap-1.5 shrink-0">
        <Sparkles className="w-3.5 h-3.5 text-brand-fg shrink-0" />
        <span className="font-medium text-brand-fg">{label}</span>
      </div>

      {/* Thin 1px vertical divider with equal spacing on both sides */}
      <span className="w-px h-3 bg-surface-strong-alt2 mx-2.5 shrink-0" aria-hidden="true" />

      {/* Globe icon (14px) + URL in muted slate gray, regular weight, 6px gap, truncated at ~280px */}
      <div className="flex items-center gap-1.5 min-w-0">
        <Globe className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
        <span className="text-fg-muted font-normal truncate max-w-[140px] xs:max-w-[200px] sm:max-w-[280px]">
          {websiteDisplay}
        </span>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// REUSABLE STEP HEADER (Card Heading & Progress Ring)
// ─────────────────────────────────────────────────────────────
function StepHeader({
  title: _title,
  subtitle: _subtitle,
  currentStep: _currentStep,
  totalSteps: _totalSteps = 5,
}: {
  title: string;
  subtitle: string;
  currentStep: number;
  totalSteps?: number;
}) {
  return null;
}

// ─────────────────────────────────────────────────────────────
// REUSABLE PREMIUM CUSTOM DROPDOWN (Single & Multi-Select)
// ─────────────────────────────────────────────────────────────
interface CustomDropdownProps {
  label?: string;
  helperText?: string;
  placeholder?: string;
  options: string[];
  groupedOptions?: Record<string, string[]>;
  value: string | string[];
  onChange: (val: any) => void;
  isMulti?: boolean;
  required?: boolean;
}

const CustomDropdown: React.FC<CustomDropdownProps> = ({
  label,
  helperText,
  placeholder = "Select an option",
  options,
  groupedOptions,
  value,
  onChange,
  isMulti = false,
  required = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    width: number;
    showAbove: boolean;
  }>({
    top: 0,
    left: 0,
    width: 0,
    showAbove: false,
  });

  const updatePosition = () => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const showAbove = spaceBelow < 250 && rect.top > 250;
      setCoords({
        top: showAbove ? rect.top - 6 : rect.bottom + 6,
        left: rect.left,
        width: rect.width,
        showAbove,
      });
    }
  };

  useEffect(() => {
    if (isOpen) {
      updatePosition();
      const handleScrollOrResize = () => updatePosition();
      window.addEventListener("scroll", handleScrollOrResize, true);
      window.addEventListener("resize", handleScrollOrResize);
      return () => {
        window.removeEventListener("scroll", handleScrollOrResize, true);
        window.removeEventListener("resize", handleScrollOrResize);
      };
    }
  }, [isOpen]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setIsOpen(false);
        setSearchQuery("");
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isOpen]);

  const filteredOptions = options.filter((opt) =>
    opt.toLowerCase().includes(searchQuery.toLowerCase().trim())
  );

  const filteredGroupedOptions = useMemo(() => {
    if (!groupedOptions) return null;
    const query = searchQuery.toLowerCase().trim();
    const result: Record<string, string[]> = {};
    for (const [groupTitle, groupItems] of Object.entries(groupedOptions)) {
      const matched = groupItems.filter((opt) => opt.toLowerCase().includes(query));
      if (matched.length > 0) {
        result[groupTitle] = matched;
      }
    }
    return result;
  }, [groupedOptions, searchQuery]);

  const isSelected = (opt: string) => {
    if (isMulti && Array.isArray(value)) {
      return value.includes(opt);
    }
    return value === opt;
  };

  const handleSelectOption = (opt: string) => {
    if (isMulti && Array.isArray(value)) {
      if (value.includes(opt)) {
        onChange(value.filter((item) => item !== opt));
      } else {
        onChange([...value, opt]);
      }
    } else {
      onChange(opt);
      setIsOpen(false);
      setSearchQuery("");
    }
  };

  const handleRemoveChip = (e: React.MouseEvent, opt: string) => {
    e.stopPropagation();
    if (isMulti && Array.isArray(value)) {
      onChange(value.filter((item) => item !== opt));
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {label && (
        <label
          className="block text-[13px] font-semibold text-fg-soft mb-1.5"
          style={{ fontFamily: "Inter, sans-serif" }}
        >
          {label}
          {required && <span className="text-fg-subtle font-normal ml-0.5">*</span>}
        </label>
      )}

      {helperText && (
        <p className="text-[12px] text-fg-muted mb-2 leading-relaxed">
          {helperText}
        </p>
      )}

      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          updatePosition();
          setIsOpen(!isOpen);
        }}
        className={`w-full min-h-[56px] px-4 py-2 bg-surface border rounded-[14px] text-left text-[16px] flex items-center justify-between gap-2 transition-all cursor-pointer ${isOpen
            ? "border-emphasis ring-2 ring-emphasis"
            : "border-line-strong-alt2 hover:border-line-stronger"
          }`}
        style={{ fontFamily: "Inter, sans-serif" }}
      >
        <div className="flex-1 min-w-0">
          {isMulti && Array.isArray(value) ? (
            value.length === 0 ? (
              <span className="text-fg-subtle text-sm">{placeholder}</span>
            ) : (
              <div className="flex flex-wrap gap-1.5 py-0.5">
                {value.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[12px] bg-emphasis text-fg-on-emphasis text-xs font-medium"
                  >
                    <span>{item}</span>
                    <span
                      onClick={(e) => handleRemoveChip(e, item)}
                      className="p-0.5 hover:text-accent-rose-fg-600 rounded cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </span>
                  </span>
                ))}
              </div>
            )
          ) : typeof value === "string" && value ? (
            <span className="text-sm font-medium text-fg truncate block">
              {value}
            </span>
          ) : (
            <span className="text-fg-subtle text-sm">{placeholder}</span>
          )}
        </div>

        <ChevronDown
          className={`w-4 h-4 text-fg-subtle shrink-0 transform transition-transform duration-200 ${isOpen ? "rotate-180 text-fg-soft" : ""
            }`}
        />
      </button>

      {/* Dropdown Menu Portaled to Document Body */}
      {isOpen &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[9998] sm:hidden bg-emphasis/30"
              onClick={() => setIsOpen(false)}
            />
            <div
              ref={menuRef}
              style={{
                position: "fixed",
                top:
                  typeof window !== "undefined" && window.innerWidth < 640
                    ? undefined
                    : coords.showAbove
                      ? undefined
                      : `${coords.top}px`,
                bottom:
                  typeof window !== "undefined" && window.innerWidth < 640
                    ? 0
                    : coords.showAbove
                      ? `${Math.max(10, window.innerHeight - coords.top)}px`
                      : undefined,
                left:
                  typeof window !== "undefined" && window.innerWidth < 640
                    ? 0
                    : `${coords.left}px`,
                width:
                  typeof window !== "undefined" && window.innerWidth < 640
                    ? "100%"
                    : `${coords.width}px`,
                zIndex: 9999,
                fontFamily: "Inter, sans-serif",
              }}
              className="bg-surface rounded-t-2xl sm:rounded-xl border border-line shadow-2xl overflow-hidden py-1 max-h-[70vh] sm:max-h-64 flex flex-col"
            >
              {options.length > 7 && (
                <div className="p-2 border-b border-line-subtle shrink-0">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search..."
                    className="w-full px-3 py-1.5 bg-surface-subtle border border-line rounded-lg text-xs text-fg focus:outline-none focus:ring-1 focus:ring-emphasis"
                    autoFocus
                  />
                </div>
              )}

              <div className="overflow-y-auto flex-1 divide-y divide-line-faint">
                {filteredGroupedOptions ? (
                  Object.keys(filteredGroupedOptions).length === 0 ? (
                    <div className="px-3.5 py-3 text-xs text-fg-subtle text-center">
                      No matching options
                    </div>
                  ) : (
                    Object.entries(filteredGroupedOptions).map(([groupTitle, groupItems]) => (
                      <div key={groupTitle} className="border-b border-line-subtle last:border-b-0">
                        <div className="px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-fg-muted bg-surface-subtle/90 sticky top-0 select-none border-b border-line-subtle">
                          {groupTitle}
                        </div>
                        {groupItems.map((opt) => {
                          const selected = isSelected(opt);
                          return (
                            <div
                              key={opt}
                              onClick={() => handleSelectOption(opt)}
                              className={`px-3.5 py-2.5 flex items-center justify-between text-xs sm:text-sm cursor-pointer transition-colors ${selected
                                  ? "bg-surface-muted text-fg font-semibold"
                                  : "text-fg-secondary hover:bg-surface-subtle"
                                }`}
                            >
                              <span className="truncate pr-2">{opt}</span>
                              {selected && (
                                <Check className="w-4 h-4 text-fg shrink-0 stroke-[2.5]" />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ))
                  )
                ) : filteredOptions.length === 0 ? (
                  <div className="px-3.5 py-3 text-xs text-fg-subtle text-center">
                    No matching options
                  </div>
                ) : (
                  filteredOptions.map((opt) => {
                    const selected = isSelected(opt);
                    return (
                      <div
                        key={opt}
                        onClick={() => handleSelectOption(opt)}
                        className={`px-3.5 py-2.5 flex items-center justify-between text-xs sm:text-sm cursor-pointer transition-colors ${selected
                            ? "bg-surface-muted text-fg font-semibold"
                            : "text-fg-secondary hover:bg-surface-subtle"
                          }`}
                      >
                        <span className="truncate pr-2">{opt}</span>
                        {selected && (
                          <Check className="w-4 h-4 text-fg shrink-0 stroke-[2.5]" />
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </>,
          document.body
        )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────
// DATA INTERFACES FOR LOCATIONS & SERVICES
// ─────────────────────────────────────────────────────────────
export interface LocationEntry {
  id: string;
  name: string;
  address: string;
  operatingDays: string[];
  opensAt: string;
  closesAt: string;
  isExpanded: boolean;
}

export interface ServiceEntry {
  id: string;
  name: string;
  description: string;
  isExpanded: boolean;
}

export interface PricingFlowSelection {
  category: string;
  tier: string;
  cycle: "monthly" | "yearly";
  planId: string;
  planName?: string;
  trial?: boolean; // user chose "Start free trial" on /pricing
}

export function getPreselectedTeamSize(includedSeats: number): string {
  if (includedSeats >= 50) return "25+";
  if (includedSeats >= 25) return "11–25";
  if (includedSeats >= 10) return "6–10";
  if (includedSeats >= 5) return "2–5";
  return "Just me (1)";
}

export function getPrefilledRequirementsForTier(category: string, tier: string, planFeatures?: string[]): string[] {
  const normCat = formatCategoryWithPrefix(category) as PlanCategoryType;
  const catOptions = REQUIREMENT_OPTIONS_BY_CATEGORY[normCat] || [];
  const tierRank = TIER_RANK[tier as RecommendedTierType] || 1;

  const matched = catOptions
    .filter((opt) => (TIER_RANK[opt.minTier] || 1) <= tierRank)
    .map((opt) => opt.name);

  if (matched.length > 0) return matched;
  if (planFeatures && planFeatures.length > 0) {
    const fromPlan = planFeatures.filter((f) => ALL_REQUIREMENT_NAMES.includes(f));
    if (fromPlan.length > 0) return fromPlan;
  }
  return catOptions.map((o) => o.name);
}

export default function Onboarding() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const { addOrganization, updateOrganization, activeOrganization } = useOrganization();
  const { triggerAutoOpen } = useHowItWorks();

  const userEmail =
    (location.state as any)?.email ||
    localStorage.getItem("login_email") ||
    "";

  // Organization Website detected from Signup
  const signupWebsite = (() => {
    const fromState = (location.state as any)?.website;
    if (fromState && typeof fromState === "string" && fromState.trim()) return fromState.trim();
    const fromStorage = localStorage.getItem("signup_website");
    if (fromStorage && fromStorage.trim()) return fromStorage.trim();
    return "https://www.eyemantra.com";
  })();

  const cleanWebsiteDisplay =
    signupWebsite.startsWith("http://") || signupWebsite.startsWith("https://")
      ? signupWebsite
      : `https://${signupWebsite}`;

  // Check if user came from an Admin Invite link (Part 2, Item 4)
  const inviteSession = useMemo(() => {
    try {
      const raw = localStorage.getItem("active_invite_session");
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }, []);

  // Check if user came from /pricing flow (Item 7 & 8)
  const pricingSelection = useMemo<PricingFlowSelection | null>(() => {
    try {
      const raw = localStorage.getItem("pricing_flow_selection");
      if (!raw) return null;
      // If user came via pricing flow, clean stale invite session
      localStorage.removeItem("active_invite_session");
      const parsed = JSON.parse(raw);
      if (!parsed?.category || !parsed?.tier) return null;
      const plans = getStoredPlans();
      let activeMatch = plans.find((p) => p.id === parsed.planId && p.isActive !== false);
      if (!activeMatch) {
        activeMatch = plans.find((p) => p.tier === parsed.tier && p.isActive !== false) || plans[0];
      }
      if (!activeMatch) return null;
      return {
        ...parsed,
        planId: activeMatch.id,
        planName: activeMatch.name,
      };
    } catch (err) {
      return null;
    }
  }, []);

  const isPricingFlow = Boolean(pricingSelection);
  const trialWithoutCard = useMemo(() => {
    if (!pricingSelection?.trial) return false;
    const plan = getStoredPlans().find((p) => p.id === pricingSelection.planId);
    return Boolean(plan?.trial?.enabled && !plan.trial.requirePaymentMethod);
  }, [pricingSelection]);
  const totalSteps = isPricingFlow ? 6 : 5;

  // Step state: 1 to 5
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(() => {
    const requestedStep = (location.state as any)?.step;
    if (requestedStep === 5) return 5;
    return 1;
  });

  // ── Crazy SaaS Loader State (Setting up your practice) ──
  const [isBuildingPractice, setIsBuildingPractice] = useState(false);
  const [buildProgress, setBuildProgress] = useState(0);
  const [activeBuildStage, setActiveBuildStage] = useState(0);

  // ── Step 1: About your organization (All details pre-filled from website or invite) ──
  const [orgName, setOrgName] = useState(() => {
    if (inviteSession?.confirmedData?.name) {
      return inviteSession.confirmedData.name;
    }
    try {
      const prefillRaw = localStorage.getItem("signup_prefill_data");
      if (prefillRaw) {
        const parsed = JSON.parse(prefillRaw);
        if (parsed?.orgName && String(parsed.orgName).trim()) {
          return String(parsed.orgName).trim();
        }
      }
    } catch { }
    const saved = localStorage.getItem("active_organization_name");
    if (
      saved &&
      saved.trim() &&
      saved !== "Demo Mantra" &&
      saved !== "Demo Mantra Care" &&
      saved !== "Acme Health Clinic"
    ) {
      return saved;
    }

    const email =
      (location.state as any)?.email ||
      localStorage.getItem("login_email") ||
      "";
    if (email && email.includes("@")) {
      const domain = email.split("@")[1].split(".")[0];
      if (
        domain &&
        !["gmail", "yahoo", "hotmail", "outlook", "icloud"].includes(
          domain.toLowerCase()
        )
      ) {
        return domain.charAt(0).toUpperCase() + domain.slice(1);
      }
    }
    return "Eye Mantra";
  });
  const [country, setCountry] = useState(() => {
    return inviteSession?.confirmedData?.country || "India";
  });
  const [selectedIndustry, setSelectedIndustry] = useState(() => {
    const raw = inviteSession?.confirmedData?.industry || "Healthcare";
    if (raw === "Healthcare & Clinic") return "Healthcare";
    return INDUSTRY_OPTIONS.includes(raw) ? raw : INITIAL_CATEGORIES[0]?.name || "Healthcare";
  });
  const [selectedServiceCategory, setSelectedServiceCategory] = useState(() => {
    return (
      inviteSession?.confirmedData?.specialty ||
      inviteSession?.confirmedData?.serviceCategory ||
      "Ophthalmologist"
    );
  });

  // Keep industry in sync when industry category changes
  useEffect(() => {
    const specs = getIndustriesForCategory(selectedIndustry);
    if (specs.length > 0 && !specs.includes(selectedServiceCategory)) {
      setSelectedServiceCategory(specs[0]);
    }
  }, [selectedIndustry]);

  // ── Step 2: About your location (Card dropdowns pre-filled) ──
  const [locations, setLocations] = useState<LocationEntry[]>(() => {
    if (inviteSession?.confirmedData?.location) {
      return [
        {
          id: "loc-1",
          name: inviteSession.confirmedData.location,
          address: inviteSession.confirmedData.locations?.[0] || "Main Clinic Address",
          operatingDays: ["MON", "TUE", "WED", "THU", "FRI", "SAT"],
          opensAt: "09:00",
          closesAt: "19:00",
          isExpanded: true,
        },
      ];
    }
    return [
      {
        id: "loc-1",
        name: "Eye Mantra Super Specialty Clinic",
        address: "A-10, Paschim Vihar, New Delhi, 110063",
        operatingDays: ["MON", "TUE", "WED", "THU", "FRI", "SAT"],
        opensAt: "09:00",
        closesAt: "19:00",
        isExpanded: true,
      },
    ];
  });

  // ── Step 3: Product and service (Card dropdowns pre-filled) ──
  const [servicesList, setServicesList] = useState<ServiceEntry[]>(() => {
    if (
      inviteSession?.confirmedData?.services &&
      Array.isArray(inviteSession.confirmedData.services) &&
      inviteSession.confirmedData.services.length > 0
    ) {
      return inviteSession.confirmedData.services.map((s: any, idx: number) => ({
        id: String(s.id || `srv-${idx + 1}`),
        name: s.name || `Service ${idx + 1}`,
        description: s.description || "",
        isExpanded: false,
      }));
    }
    return [
      {
        id: "srv-1",
        name: "Comprehensive Eye Examination",
        description: "Complete visual acuity assessment, refraction, and dilated retina evaluation (30 mins)",
        isExpanded: false,
      },
      {
        id: "srv-2",
        name: "Cataract Surgery Consultation",
        description: "Pre-operative evaluation, advanced IOL lens selection, and surgeon consultation (45 mins)",
        isExpanded: false,
      },
      {
        id: "srv-3",
        name: "LASIK & Refractive Evaluation",
        description: "Corneal topography, pachymetry, and customized laser vision correction suitability (30 mins)",
        isExpanded: false,
      },
      {
        id: "srv-4",
        name: "Glaucoma & Retina Screening",
        description: "Intraocular pressure (IOP) measurement, optic disc tomography, and visual field testing (40 mins)",
        isExpanded: false,
      },
    ];
  });

  // ── Step 4: About your team (Pre-filled from plan or invite, Item 8 & Part 2 Item 4) ──
  const [selectedTeamSize, setSelectedTeamSize] = useState(() => {
    if (inviteSession?.confirmedData?.teamSize) {
      return inviteSession.confirmedData.teamSize;
    }
    if (pricingSelection) {
      const plan = getStoredPlans().find((p) => p.id === pricingSelection.planId);
      return getPreselectedTeamSize(plan?.includedSeats || 8);
    }
    return "2–5";
  });
  const [selectedCallVolume, setSelectedCallVolume] = useState(() => {
    if (inviteSession?.confirmedData?.callVolume) {
      return inviteSession.confirmedData.callVolume;
    }
    return pricingSelection ? "" : "25–100 a day";
  });
  const [selectedRequirements, setSelectedRequirements] = useState<string[]>(() => {
    if (
      inviteSession?.confirmedData?.primaryRequirements &&
      Array.isArray(inviteSession.confirmedData.primaryRequirements) &&
      inviteSession.confirmedData.primaryRequirements.length > 0
    ) {
      return inviteSession.confirmedData.primaryRequirements;
    }
    if (pricingSelection) {
      const plan = getStoredPlans().find((p) => p.id === pricingSelection.planId);
      return getPrefilledRequirementsForTier(
        pricingSelection.category,
        pricingSelection.tier,
        plan?.features
      );
    }
    return [
      "24/7 AI Receptionist",
      "Appointment Scheduling & Reminders",
    ];
  });
  const [operatingCountries, setOperatingCountries] = useState<string[]>(() => {
    if (
      inviteSession?.confirmedData?.operatingCountries &&
      Array.isArray(inviteSession.confirmedData.operatingCountries) &&
      inviteSession.confirmedData.operatingCountries.length > 0
    ) {
      return inviteSession.confirmedData.operatingCountries;
    }
    const initialCountry = inviteSession?.confirmedData?.country || "India";
    return [initialCountry];
  });

  const prevCountryRef = useRef(country);
  useEffect(() => {
    if (prevCountryRef.current !== country) {
      const oldVal = prevCountryRef.current;
      prevCountryRef.current = country;
      setOperatingCountries((prev) => {
        if (prev.length === 0 || (prev.length === 1 && prev[0] === oldVal)) {
          return [country];
        }
        if (!prev.includes(country)) {
          return [country, ...prev.filter((c) => c !== oldVal)];
        }
        return prev;
      });
    }
  }, [country]);

  // ── Step 6: Payment Screen State (Pricing Flow Only, Item 10 & 11) ──
  const [paymentMethod, setPaymentMethod] = useState<"card" | "upi">("card");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [cardName, setCardName] = useState("");
  const [upiId, setUpiId] = useState("");
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  const livePlan = useMemo(() => {
    if (!pricingSelection) return null;
    const plans = getStoredPlans();
    return plans.find((p) => p.id === pricingSelection.planId) || null;
  }, [pricingSelection]);

  const inrPricing = useMemo(() => {
    if (!livePlan) return null;
    return (
      livePlan.countryPricing?.find((cp) => cp.currency === "INR") ||
      livePlan.countryPricing?.[0]
    );
  }, [livePlan]);

  const amountDue = useMemo(() => {
    if (!livePlan || !inrPricing) return 0;
    return pricingSelection?.cycle === "yearly"
      ? inrPricing.yearlyPrice
      : inrPricing.monthlyPrice;
  }, [livePlan, inrPricing, pricingSelection?.cycle]);

  const handleQuickFillCard = () => {
    setPaymentMethod("card");
    setCardNumber("4532 8901 2345 6789");
    setCardExpiry("12/28");
    setCardCvv("888");
    setCardName("Dr. Sarah Patel");
    setPaymentError(null);
  };

  // ── Step 5: Knowledge base (Pre-created organization & services policy documents) ──
  const [previewDoc, setPreviewDoc] = useState<UploadedDoc | null>(null);
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDoc[]>([
    {
      id: "kb-1",
      name: "Eye_Mantra_Clinical_Overview_&_Hours.pdf",
      sizeLabel: "1.8 MB",
    },
    {
      id: "kb-2",
      name: "Eye_Care_Services_Pricing_&_Treatment_Guide.pdf",
      sizeLabel: "2.4 MB",
    },
    {
      id: "kb-3",
      name: "Patient_Eye_Care_Preparation_&_Insurance_Policy.pdf",
      sizeLabel: "1.2 MB",
    },
  ]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ─────────────────────────────────────────────────────────────
  // STEP 2: LOCATION HANDLERS
  // ─────────────────────────────────────────────────────────────
  const handleAddLocation = () => {
    const newLoc: LocationEntry = {
      id: `loc-${Date.now()}`,
      name: `Location ${locations.length + 1}`,
      address: "",
      operatingDays: ["MON", "TUE", "WED", "THU", "FRI"],
      opensAt: "09:00",
      closesAt: "17:00",
      isExpanded: true,
    };
    // Collapse others and expand new one
    setLocations((prev) => [
      ...prev.map((l) => ({ ...l, isExpanded: false })),
      newLoc,
    ]);
  };

  const handleToggleLocationExpand = (id: string) => {
    setLocations((prev) =>
      prev.map((l) => (l.id === id ? { ...l, isExpanded: !l.isExpanded } : l))
    );
  };

  const handleUpdateLocation = (id: string, updates: Partial<LocationEntry>) => {
    setLocations((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...updates } : l))
    );
  };

  const handleRemoveLocation = (id: string) => {
    if (locations.length <= 1) {
      toast.info("At least one location is required.");
      return;
    }
    setLocations((prev) => prev.filter((l) => l.id !== id));
  };

  const handleToggleDay = (locId: string, day: string) => {
    setLocations((prev) =>
      prev.map((l) => {
        if (l.id !== locId) return l;
        const exists = l.operatingDays.includes(day);
        const nextDays = exists
          ? l.operatingDays.filter((d) => d !== day)
          : [...l.operatingDays, day];
        return { ...l, operatingDays: nextDays };
      })
    );
  };

  // ─────────────────────────────────────────────────────────────
  // STEP 3: SERVICES HANDLERS
  // ─────────────────────────────────────────────────────────────
  const handleAddServiceCard = () => {
    const newSrv: ServiceEntry = {
      id: `srv-${Date.now()}`,
      name: `Service ${servicesList.length + 1}`,
      description: "",
      isExpanded: true,
    };
    setServicesList((prev) => [
      ...prev.map((s) => ({ ...s, isExpanded: false })),
      newSrv,
    ]);
  };

  const handleToggleServiceExpand = (id: string) => {
    setServicesList((prev) =>
      prev.map((s) => (s.id === id ? { ...s, isExpanded: !s.isExpanded } : s))
    );
  };

  const handleUpdateService = (id: string, updates: Partial<ServiceEntry>) => {
    setServicesList((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...updates } : s))
    );
  };

  const handleRemoveServiceCard = (id: string) => {
    if (servicesList.length <= 1) {
      toast.info("At least one service is required.");
      return;
    }
    setServicesList((prev) => prev.filter((s) => s.id !== id));
  };

  // ─────────────────────────────────────────────────────────────
  // STEP 5: DOCUMENT UPLOAD HANDLERS
  // ─────────────────────────────────────────────────────────────
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newDocs: UploadedDoc[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      newDocs.push({
        id: `doc-${Date.now()}-${i}`,
        name: file.name,
        sizeLabel: formatBytes(file.size),
      });
    }

    setUploadedDocs((prev) => [...prev, ...newDocs]);
    toast.success(`Uploaded ${newDocs.length} document(s)`);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleRemoveDoc = (id: string) => {
    setUploadedDocs((prev) => prev.filter((d) => d.id !== id));
    toast.info("Document removed");
  };

  // ─────────────────────────────────────────────────────────────
  // COMPLETION & CRAZY SAAS LOADER TRIGGER
  // ─────────────────────────────────────────────────────────────
  const handleLaunchPracticeBuilding = () => {
    setIsBuildingPractice(true);
    setBuildProgress(5);
    setActiveBuildStage(0);

    const startTime = Date.now();
    const duration = 6500; // Increased animation duration: 6.5s

    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(100, Math.round((elapsed / duration) * 100));
      setBuildProgress(pct);

      if (pct >= 84) {
        setActiveBuildStage(4);
      } else if (pct >= 64) {
        setActiveBuildStage(3);
      } else if (pct >= 42) {
        setActiveBuildStage(2);
      } else if (pct >= 20) {
        setActiveBuildStage(1);
      }

      if (pct >= 100) {
        clearInterval(interval);
        finalizePracticeSetup();
      }
    }, 40);
  };

  const finalizePracticeSetup = () => {
    const cleanOrgName = orgName.trim() || "My Organization";
    const primaryLoc = locations[0] || {
      name: "Main Location",
      address: "",
      operatingDays: ["MON", "TUE", "WED", "THU", "FRI"],
      opensAt: "09:00",
      closesAt: "17:00",
    };

    const formattedLocations = locations.map((loc) =>
      loc.address.trim()
        ? `${loc.name}: ${loc.address.trim()} (${loc.operatingDays.join(", ")}, ${loc.opensAt}–${loc.closesAt})`
        : `${loc.name} (${loc.operatingDays.join(", ")}, ${loc.opensAt}–${loc.closesAt})`
    );

    const formattedServices = servicesList
      .map((s) => (s.description ? `${s.name} (${s.description})` : s.name))
      .filter((s) => s.trim().length > 0);

    const savedWebsite = localStorage.getItem("signup_website") || "";

    const resolvedCategory =
      selectedIndustry.toLowerCase().includes("health") ||
        selectedIndustry.toLowerCase().includes("clinic") ||
        selectedIndustry.toLowerCase().includes("dental")
        ? "Healthcare"
        : selectedIndustry;

    const matchedCategory = inviteSession
      ? (inviteSession.confirmedData?.assignedPlanCategory as PlanCategoryType) || "AI Receptionist"
      : isPricingFlow && pricingSelection
        ? (pricingSelection.category as PlanCategoryType)
        : computeDefaultCategory(selectedRequirements);
    const matchedTier = inviteSession
      ? "Starter"
      : isPricingFlow && pricingSelection
        ? (pricingSelection.tier as RecommendedTierType)
        : computeRecommendedTier(
          matchedCategory,
          selectedRequirements,
          selectedTeamSize,
          selectedCallVolume
        );

    const newOrgData = {
      name: cleanOrgName,
      industry: selectedServiceCategory || selectedIndustry,
      industryCategory: resolvedCategory,
      locations: formattedLocations,
      primaryLocation: primaryLoc.name,
      operatingHours: `${primaryLoc.operatingDays.join(", ")}: ${primaryLoc.opensAt}–${primaryLoc.closesAt}`,
      country: country.trim() || (isPricingFlow ? "India" : "United States"),
      currency: isPricingFlow ? "INR" : "USD",
      email: userEmail || "contact@mantraassist.com",
      phone: "+1 (555) 123-4567",
      status: "Active" as const,
      website: savedWebsite || undefined,
      services: formattedServices,
      callVolume: selectedCallVolume,
      operatingCountries,
      internationalCalls: operatingCountries.length > 1 || (operatingCountries[0] !== country),
      teamSize: selectedTeamSize,
      primaryRequirements: selectedRequirements,
      telephonyChoice: "default",
      uploadedDocuments: uploadedDocs,
      default_category: matchedCategory,
      recommended_tier: matchedTier,
    };

    try {
      initializeFreshSignupWorkspace({
        orgData: {
          ...newOrgData,
          skipFreePlan: isPricingFlow || Boolean(inviteSession),
        },
        locations,
        services: servicesList,
        uploadedDocs,
        website: savedWebsite,
        skipFreePlan: isPricingFlow || Boolean(inviteSession),
      });
      const currentOrgId =
        inviteSession?.orgId ||
        localStorage.getItem("mantra_active_org_id_v1") ||
        localStorage.getItem("signup_org_id") ||
        "demo";
      if (inviteSession) {
        assignPlanToWorkspace(currentOrgId, inviteSession.planId, "monthly", "INR");
        try {
          const rawOrgs = localStorage.getItem("mantra_organizations_v1");
          if (rawOrgs) {
            const orgs = JSON.parse(rawOrgs);
            const updated = orgs.map((o: any) =>
              o.id === currentOrgId ||
                o.inviteToken === inviteSession.token ||
                (o.email && o.email.toLowerCase() === userEmail?.toLowerCase())
                ? { ...o, status: "Active" }
                : o
            );
            localStorage.setItem("mantra_organizations_v1", JSON.stringify(updated));
            window.dispatchEvent(new CustomEvent("mantra_organization_changed"));
          }
        } catch { }
        localStorage.removeItem("active_invite_session");
      } else if (!isPricingFlow) {
        assignFreePlanForCategory(currentOrgId, matchedCategory);
      } else if (pricingSelection && livePlan) {
        if (pricingSelection.trial && livePlan.trial?.enabled && !livePlan.trial.requirePaymentMethod) {
          // No payment method needed: create the trial subscription directly.
          const res = startPlanTrial(currentOrgId, livePlan.id, { paymentMethodOnFile: false, currency: "INR" });
          if (!res.ok) {
            toast.error(res.reason || "Could not start the free trial.");
            assignFreePlanForCategory(currentOrgId, matchedCategory);
          }
        } else {
          assignPlanToWorkspace(currentOrgId, livePlan.id, pricingSelection.cycle, "INR");
        }
      }
    } catch (err) {
      console.warn("Could not initialize fresh workspace directly", err);
      try {
        addOrganization(newOrgData);
      } catch { }
    }

    localStorage.setItem("user_organization", JSON.stringify(newOrgData));
    localStorage.setItem("active_organization_name", cleanOrgName);
    localStorage.setItem("onboarding_complete", "true");
    localStorage.removeItem("verify_origin");
    sessionStorage.setItem("mantra_just_signed_up", "1");
    Object.keys(sessionStorage).forEach((k) => {
      if (k.startsWith("mantra_nurture_session_")) {
        sessionStorage.removeItem(k);
      }
    });
    if (isPricingFlow) {
      localStorage.removeItem("pricing_flow_selection");
      localStorage.removeItem("pending_onboarding_payment");
    }
    login();

    setTimeout(() => {
      toast.success("Practice setup complete! Welcome to MantraAssist.");
      navigate("/", { replace: true });
      setTimeout(() => {
        triggerAutoOpen();
      }, 500);
    }, 600);
  };

  // If user was invited from admin, setup is ALREADY done! Skip questions, show loader, and go to "/"
  useEffect(() => {
    const isCompleted = localStorage.getItem("onboarding_complete") === "true";
    const isFromAdmin = Boolean(inviteSession) || Boolean((location.state as any)?.fromInvite);
    if (isCompleted || isFromAdmin) {
      handleLaunchPracticeBuilding();
    }
  }, [inviteSession, location.state]);

  const firstName = useMemo(() => {
    const stateName = (location.state as any)?.name;
    if (stateName && String(stateName).trim()) {
      return String(stateName).trim().split(/\s+/)[0];
    }
    try {
      const prefillRaw = localStorage.getItem("signup_prefill_data");
      if (prefillRaw) {
        const parsed = JSON.parse(prefillRaw);
        if (parsed?.name && String(parsed.name).trim()) {
          return String(parsed.name).trim().split(/\s+/)[0];
        }
      }
      const userRaw = localStorage.getItem("user_data");
      if (userRaw) {
        const parsed = JSON.parse(userRaw);
        if (parsed?.name && String(parsed.name).trim()) {
          return String(parsed.name).trim().split(/\s+/)[0];
        }
      }
    } catch { }
    return "";
  }, [location.state]);

  const miraStepKey = (`onboarding_${step}` as MiraScreenKey);
  const guideLine = getMiraLine(miraStepKey, {
    firstName,
    orgName,
    website: signupWebsite,
  });

  const displayStep = step === 5 ? 4 : step;

  const handleContinueToPayment = () => {
    const cleanOrgName = orgName.trim() || "My Organization";
    const savedWebsite = localStorage.getItem("signup_website") || "";
    const matchedCategory = (pricingSelection?.category || "AI Receptionist") as PlanCategoryType;
    const matchedTier = (pricingSelection?.tier || "Starter") as RecommendedTierType;
    const resolvedCategory =
      selectedIndustry.toLowerCase().includes("health") ||
      selectedIndustry.toLowerCase().includes("clinic") ||
      selectedIndustry.toLowerCase().includes("dental")
        ? "Healthcare"
        : selectedIndustry || "Healthcare";
    const currentOrgId =
      localStorage.getItem("mantra_active_org_id_v1") ||
      localStorage.getItem("signup_org_id") ||
      "demo";
    try {
      initializeFreshSignupWorkspace({
        orgData: {
          id: currentOrgId,
          name: cleanOrgName,
          industry: selectedServiceCategory || selectedIndustry,
          industryCategory: resolvedCategory,
          country: country.trim() || "India",
          currency: "INR",
          email: userEmail || "contact@mantraassist.com",
          status: "Active" as const,
          website: savedWebsite || undefined,
          services: servicesList
            .filter((s) => s.name.trim())
            .map((s) => ({
              name: s.name.trim(),
              description: s.description.trim(),
            })),
          operating_hours:
            locations[0]?.operatingDays.map((d) => `${d} ${locations[0]?.opensAt}-${locations[0]?.closesAt}`).join(", ") || "",
          default_category: matchedCategory,
          recommended_tier: matchedTier,
          skipFreePlan: true,
        },
        locations,
        services: servicesList,
        uploadedDocs,
        website: savedWebsite,
        skipFreePlan: true,
      });
    } catch { }
    localStorage.setItem("pending_onboarding_payment", "true");
    localStorage.setItem("active_organization_name", cleanOrgName);
    navigate("/payment");
  };

  const handleStepperClick = (stepId: string) => {
    if (stepId === "organization") setStep(1);
    else if (stepId === "location") setStep(2);
    else if (stepId === "services") setStep(3);
    else if (stepId === "knowledge_base") setStep(5);
  };

  const onboardingFooter = !isBuildingPractice ? (
    step === 1 ? (
      <button type="submit" form="ma-onboarding-step1-form" className="ma-auth-btn-primary">
        <span>Next</span>
      </button>
    ) : step === 2 ? (
      <>
        <button type="submit" form="ma-onboarding-step2-form" className="ma-auth-btn-primary">
          <span>Next</span>
        </button>
        <div className="ma-auth-back-wrap">
          <button type="button" onClick={() => setStep(1)} className="ma-auth-back-link">
            Back
          </button>
        </div>
      </>
    ) : step === 3 ? (
      <>
        <button type="submit" form="ma-onboarding-step3-form" className="ma-auth-btn-primary">
          <span>Next</span>
        </button>
        <div className="ma-auth-back-wrap">
          <button type="button" onClick={() => setStep(2)} className="ma-auth-back-link">
            Back
          </button>
        </div>
      </>
    ) : step === 5 ? (
      <>
        {isPricingFlow && trialWithoutCard ? (
          <button type="button" onClick={handleLaunchPracticeBuilding} className="ma-auth-btn-primary">
            <span>Start free trial</span>
          </button>
        ) : isPricingFlow ? (
          <button type="button" onClick={handleContinueToPayment} className="ma-auth-btn-primary">
            <span>{pricingSelection?.trial ? "Continue" : "Continue to payment"}</span>
          </button>
        ) : (
          <button type="button" onClick={handleLaunchPracticeBuilding} className="ma-auth-btn-primary">
            <span>Complete and launch</span>
          </button>
        )}
        <div className="ma-auth-back-wrap">
          <button type="button" onClick={() => setStep(3)} className="ma-auth-back-link">
            Back
          </button>
        </div>
      </>
    ) : undefined
  ) : undefined;

  return (
    <AuthShell
      title={guideLine}
      showMiraAndHeading={!isBuildingPractice}
      showLogo={!isBuildingPractice}
      showFooter={!isBuildingPractice}
      showCard={!isBuildingPractice}
      steps={!isBuildingPractice ? getAuthFlowSteps() : undefined}
      currentStepIndex={!isBuildingPractice ? displayStep - 1 : undefined}
      onStepClick={handleStepperClick}
      cardFooter={onboardingFooter}
    >
      <div className={isBuildingPractice ? "w-full flex flex-col items-center justify-center min-h-[50vh]" : "w-full"}>
        {/* ─────────────────────────────────────────────────────────────
            CLEAN LIGHT-MODE SAAS CREATION LOADER (SCALED UP & TYPEWRITER)
            ───────────────────────────────────────────────────────────── */}
        {isBuildingPractice ? (
          <div className="select-none animate-fadeIn flex flex-col items-center justify-center my-auto">
            {/* The Loader: Scaled-up, crisp, minimal, light-mode executive SaaS styling */}
            <div className="relative w-[340px] h-[340px] sm:w-[420px] sm:h-[420px] md:w-[460px] md:h-[460px] flex items-center justify-center select-none">
              {/* Dynamic SVG Connection Beams */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none">
                {/* Center to Top (Workspace) */}
                <line
                  x1="50%"
                  y1="50%"
                  x2="50%"
                  y2="15%"
                  stroke={activeBuildStage >= 1 ? "#64748B" : "#E2E8F0"}
                  strokeWidth={activeBuildStage >= 1 ? "1.5" : "1"}
                  strokeDasharray="3 3"
                  className="transition-colors duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                />
                {/* Center to Left (Knowledge) */}
                <line
                  x1="50%"
                  y1="50%"
                  x2="14%"
                  y2="50%"
                  stroke={activeBuildStage >= 2 ? "#64748B" : "#E2E8F0"}
                  strokeWidth={activeBuildStage >= 2 ? "1.5" : "1"}
                  strokeDasharray="3 3"
                  className="transition-colors duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                />
                {/* Center to Right (Schedule) */}
                <line
                  x1="50%"
                  y1="50%"
                  x2="86%"
                  y2="50%"
                  stroke={activeBuildStage >= 3 ? "#64748B" : "#E2E8F0"}
                  strokeWidth={activeBuildStage >= 3 ? "1.5" : "1"}
                  strokeDasharray="3 3"
                  className="transition-colors duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                />
                {/* Center to Bottom (AI Reception) */}
                <line
                  x1="50%"
                  y1="50%"
                  x2="50%"
                  y2="85%"
                  stroke={activeBuildStage >= 4 ? "#64748B" : "#E2E8F0"}
                  strokeWidth={activeBuildStage >= 4 ? "1.5" : "1"}
                  strokeDasharray="3 3"
                  className="transition-colors duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                />
              </svg>

              {/* Concentric Rotating Precision Rings (Light mode, scaled up) */}
              <div className="relative w-56 h-56 sm:w-68 sm:h-68 md:w-76 md:h-76 flex items-center justify-center">
                {/* Outer rotating dashed ring */}
                <div className="absolute inset-0 border border-dashed border-line-strong rounded-full animate-[spin_24s_linear_infinite]" />
                {/* Middle counter-rotating dashed ring */}
                <div className="absolute inset-6 border border-dashed border-line rounded-full animate-[spin_32s_linear_infinite_reverse]" />
                {/* Inner subtle guideline circle */}
                <div className="absolute inset-13 border border-line/60 rounded-full" />

                {/* Center core icon: clean, crisp, executive slate */}
                <div
                  className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-[22px] bg-emphasis-soft-alt5 text-fg-on-emphasis flex items-center justify-center shadow-[0_8px_24px_rgba(24,34,48,0.16)] animate-bounce"
                  style={{ animationDuration: "2.6s" }}
                >
                  <Building2 className="w-8 h-8 sm:w-9 sm:h-9 text-fg-on-emphasis stroke-[1.8]" />
                </div>

                {/* 4 Orbiting Satellite Nodes: Light mode, crisp SaaS pill styling */}
                {/* Top: Workspace */}
                <div
                  className={`absolute -top-5 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-semibold border transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] flex items-center gap-2 shadow-xs ${activeBuildStage >= 1
                      ? "bg-surface border-line-strong text-fg shadow-sm"
                      : "bg-surface/70 border-line/80 text-fg-subtle"
                    }`}
                >
                  <Layers className={`w-4 h-4 transition-colors duration-500 ${activeBuildStage >= 1 ? "text-primary-fg-600" : "text-fg-subtle"}`} />
                  <span>Workspace</span>
                </div>

                {/* Left: Knowledge */}
                <div
                  className={`absolute -left-16 sm:-left-20 md:-left-22 top-1/2 -translate-y-1/2 px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-semibold border transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] flex items-center gap-2 shadow-xs ${activeBuildStage >= 2
                      ? "bg-surface border-line-strong text-fg shadow-sm"
                      : "bg-surface/70 border-line/80 text-fg-subtle"
                    }`}
                >
                  <FileCheck2 className={`w-4 h-4 transition-colors duration-500 ${activeBuildStage >= 2 ? "text-success-fg-600" : "text-fg-subtle"}`} />
                  <span>Knowledge</span>
                </div>

                {/* Right: Schedule */}
                <div
                  className={`absolute -right-14 sm:-right-18 md:-right-20 top-1/2 -translate-y-1/2 px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-semibold border transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] flex items-center gap-2 shadow-xs ${activeBuildStage >= 3
                      ? "bg-surface border-line-strong text-fg shadow-sm"
                      : "bg-surface/70 border-line/80 text-fg-subtle"
                    }`}
                >
                  <Calendar className={`w-4 h-4 transition-colors duration-500 ${activeBuildStage >= 3 ? "text-accent-indigo-fg-600" : "text-fg-subtle"}`} />
                  <span>Schedule</span>
                </div>

                {/* Bottom: AI Reception */}
                <div
                  className={`absolute -bottom-5 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-semibold border transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] flex items-center gap-2 shadow-xs ${activeBuildStage >= 4
                      ? "bg-surface border-line-strong text-fg shadow-sm"
                      : "bg-surface/70 border-line/80 text-fg-subtle"
                    }`}
                >
                  <Headphones className={`w-4 h-4 transition-colors duration-500 ${activeBuildStage >= 4 ? "text-info-fg-600" : "text-fg-subtle"}`} />
                  <span>AI Reception</span>
                </div>
              </div>
            </div>

            {/* Status line with "Setting up " fixed + typewriter animation on the component */}
            <TypewriterStatus onWordChange={(idx) => setActiveBuildStage(idx)} />
          </div>
        ) : (
          <>
            {/* ─────────────────────────────────────────────────────────────
                STEP 1: ABOUT YOUR ORGANIZATION (Pre-filled)
                ───────────────────────────────────────────────────────────── */}
            {step === 1 && (
              <form
                id="ma-onboarding-step1-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!orgName.trim()) {
                    toast.error("Please enter your organization name");
                    return;
                  }
                  setStep(2);
                }}
                className="space-y-4 sm:space-y-4.5"
              >
                <StepHeader
                  title="About your organization"
                  subtitle="We'll tailor your AI workflows to your business."
                  currentStep={1}
                  totalSteps={totalSteps}
                />

                {/* 1. Organization name (Pre-filled) */}
                <div>
                  <label
                    className="block text-[13px] font-semibold mb-1.5 text-fg-soft"
                    style={{ fontFamily: "Inter, sans-serif" }}
                  >
                    Organization name *
                  </label>
                  <input
                    type="text"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="e.g. Acme Health Clinic"
                    className="ma-auth-input"
                    autoFocus
                  />
                </div>

                {/* 2. Country (Pre-filled) */}
                <CustomDropdown
                  label="Country"
                  options={COUNTRIES}
                  value={country}
                  onChange={(val) => setCountry(val)}
                  required
                />

                {/* 3. Industry Category (from Admin catalog) */}
                <CustomDropdown
                  label="Industry category"
                  options={INDUSTRY_OPTIONS}
                  value={selectedIndustry}
                  onChange={(val) => setSelectedIndustry(val)}
                  required
                />

                {/* 4. Industry (from Admin catalog) */}
                <CustomDropdown
                  label="Industry"
                  options={getIndustriesForCategory(selectedIndustry)}
                  value={selectedServiceCategory}
                  onChange={(val) => setSelectedServiceCategory(val)}
                  required
                />
              </form>
            )}

            {/* ─────────────────────────────────────────────────────────────
                STEP 2: ABOUT YOUR LOCATION (Card Dropdowns + Image 2 Operating Hours)
                ───────────────────────────────────────────────────────────── */}
            {step === 2 && (
              <form
                id="ma-onboarding-step2-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (locations.length === 0 || !locations[0].name.trim()) {
                    toast.error("Please provide at least one location name");
                    return;
                  }
                  setStep(3);
                }}
                className="space-y-4 sm:space-y-4.5"
              >
                <StepHeader
                  title="About your location"
                  subtitle="Manage clinic locations, addresses, and operating hours."
                  currentStep={2}
                  totalSteps={totalSteps}
                />

                {/* Location Card Dropdowns List */}
                <div className="space-y-3">
                  {locations.map((loc, idx) => (
                    <div
                      key={loc.id}
                      className="rounded-2xl border border-line bg-surface overflow-hidden shadow-2xs transition-all"
                    >
                      {/* Card Header (Click to toggle dropdown) */}
                      <div
                        onClick={() => handleToggleLocationExpand(loc.id)}
                        className="p-3.5 sm:p-4 flex items-center justify-between gap-3 bg-surface hover:bg-surface-subtle/60 transition-colors cursor-pointer select-none"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-surface-muted flex items-center justify-center shrink-0 text-fg-secondary">
                            <Building className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-fg truncate">
                              {loc.name || `Location ${idx + 1}`}
                            </div>
                            <div className="text-xs text-fg-subtle truncate">
                              {loc.address ? `${loc.address} · ` : ""}
                              {loc.operatingDays.length > 0
                                ? `${loc.operatingDays.length} days (${loc.opensAt}–${loc.closesAt})`
                                : "Hours not set"}
                            </div>
                          </div>
                        </div>

                        <div
                          className="flex items-center gap-1.5 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {/* Small Gray Delete Button */}
                          {locations.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveLocation(loc.id)}
                              className="p-1.5 text-fg-subtle hover:text-accent-rose-fg-600 rounded-lg hover:bg-accent-rose-50 transition-colors cursor-pointer"
                              title="Delete location"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleToggleLocationExpand(loc.id)}
                            className="p-1 text-fg-subtle hover:text-fg-secondary rounded-lg transition-colors cursor-pointer"
                          >
                            <ChevronDown
                              className={`w-4 h-4 transform transition-transform duration-200 ${loc.isExpanded ? "rotate-180 text-fg-soft" : ""
                                }`}
                            />
                          </button>
                        </div>
                      </div>

                      {/* Card Body (When Dropdown is Expanded) */}
                      {loc.isExpanded && (
                        <div className="p-4 sm:p-5 border-t border-line-subtle space-y-4 bg-surface-subtle/30 animate-fadeIn">
                          {/* Location Name (Pre-filled) */}
                          <div>
                            <label
                              className="block text-[13px] font-semibold text-fg-soft mb-1.5"
                              style={{ fontFamily: "Inter, sans-serif" }}
                            >
                              Location name *
                            </label>
                            <input
                              type="text"
                              value={loc.name}
                              onChange={(e) =>
                                handleUpdateLocation(loc.id, { name: e.target.value })
                              }
                              placeholder="e.g. Main Clinic, Downtown Branch"
                              className="w-full h-10 px-3.5 bg-surface border border-line rounded-xl text-sm text-fg focus:outline-none focus:ring-2 focus:ring-emphasis/10 focus:border-emphasis-soft"
                            />
                          </div>

                          {/* Address / City & State (Empty for user to enter) */}
                          <div>
                            <label
                              className="block text-[13px] font-semibold text-fg-soft mb-1.5"
                              style={{ fontFamily: "Inter, sans-serif" }}
                            >
                              Address / City & State
                            </label>
                            <input
                              type="text"
                              value={loc.address}
                              onChange={(e) =>
                                handleUpdateLocation(loc.id, { address: e.target.value })
                              }
                              placeholder="e.g. 100 Medical Center Blvd, Suite 250, San Francisco, CA"
                              className="w-full h-10 px-3.5 bg-surface border border-line rounded-xl text-sm text-fg focus:outline-none focus:ring-2 focus:ring-emphasis/10 focus:border-emphasis-soft"
                            />
                          </div>

                          {/* ── IMAGE 2 EXACT OPERATING HOURS COMPONENT (Pre-filled) ── */}
                          <div className="rounded-2xl border border-line/90 bg-surface p-4 sm:p-4.5 shadow-2xs space-y-3.5">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-fg-subtle">
                              OPERATING HOURS
                            </div>

                            {/* Operating Days: 7 Circular Buttons (Pre-filled MON-FRI) */}
                            <div>
                              <div className="text-xs font-semibold text-fg-secondary mb-2">
                                Operating Days
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {ALL_DAYS.map((day) => {
                                  const isSelected = loc.operatingDays.includes(day);
                                  return (
                                    <button
                                      key={day}
                                      type="button"
                                      onClick={() => handleToggleDay(loc.id, day)}
                                      className={`w-10 h-10 rounded-[12px] text-xs font-bold transition-all cursor-pointer flex items-center justify-center shrink-0 ${isSelected
                                          ? "bg-emphasis text-fg-on-emphasis"
                                          : "bg-surface border border-line-strong-alt2 text-fg-tertiary-alt2 hover:border-line-stronger"
                                        }`}
                                    >
                                      {day}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Opens At & Closes At (Pre-filled 09:00 - 17:00) */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                              <div>
                                <label className="block text-xs font-semibold text-fg-secondary mb-1">
                                  Opens At
                                </label>
                                <div className="relative">
                                  <input
                                    type="time"
                                    value={loc.opensAt}
                                    onChange={(e) =>
                                      handleUpdateLocation(loc.id, { opensAt: e.target.value })
                                    }
                                    className="w-full h-10 px-3.5 bg-surface border border-line rounded-xl text-sm font-medium text-fg-soft focus:outline-none focus:ring-2 focus:ring-emphasis/10 focus:border-emphasis-soft pr-10"
                                  />
                                  <Clock className="w-4 h-4 text-fg-subtle absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                </div>
                              </div>

                              <div>
                                <label className="block text-xs font-semibold text-fg-secondary mb-1">
                                  Closes At
                                </label>
                                <div className="relative">
                                  <input
                                    type="time"
                                    value={loc.closesAt}
                                    onChange={(e) =>
                                      handleUpdateLocation(loc.id, { closesAt: e.target.value })
                                    }
                                    className="w-full h-10 px-3.5 bg-surface border border-line rounded-xl text-sm font-medium text-fg-soft focus:outline-none focus:ring-2 focus:ring-emphasis/10 focus:border-emphasis-soft pr-10"
                                  />
                                  <Clock className="w-4 h-4 text-fg-subtle absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}

                  {/* + Add Location Button */}
                  <button
                    type="button"
                    onClick={handleAddLocation}
                    className="w-full py-2.5 px-4 border border-dashed border-line-strong hover:border-line-stronger bg-surface-subtle/50 hover:bg-surface-muted rounded-xl text-fg-secondary text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-fg-muted" />
                    <span>Add location</span>
                  </button>
                </div>
              </form>
            )}

            {/* ─────────────────────────────────────────────────────────────
                STEP 3: PRODUCT AND SERVICE (Card Dropdowns Pre-filled)
                ───────────────────────────────────────────────────────────── */}
            {step === 3 && (
              <form
                id="ma-onboarding-step3-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (servicesList.length === 0 || !servicesList[0].name.trim()) {
                    toast.error("Please add at least one service name");
                    return;
                  }
                  setStep(5);
                }}
                className="space-y-4 sm:space-y-4.5"
              >
                <StepHeader
                  title="Product and service"
                  subtitle="Add the services and treatments your team provides."
                  currentStep={3}
                  totalSteps={totalSteps}
                />

                {/* Services Card Dropdowns List (Pre-filled) */}
                <div className="space-y-3">
                  {servicesList.map((srv, idx) => (
                    <div
                      key={srv.id}
                      className="rounded-2xl border border-line bg-surface overflow-hidden shadow-2xs transition-all"
                    >
                      {/* Card Header (Click to toggle dropdown) */}
                      <div
                        onClick={() => handleToggleServiceExpand(srv.id)}
                        className="p-3.5 sm:p-4 flex items-center justify-between gap-3 bg-surface hover:bg-surface-subtle/60 transition-colors cursor-pointer select-none"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-xl bg-surface-muted flex items-center justify-center shrink-0 text-fg-secondary">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-fg truncate">
                              {srv.name || `Service ${idx + 1}`}
                            </div>
                            {srv.description && (
                              <div className="text-xs text-fg-subtle truncate">
                                {srv.description}
                              </div>
                            )}
                          </div>
                        </div>

                        <div
                          className="flex items-center gap-1.5 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {/* Small Gray Delete Button */}
                          {servicesList.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveServiceCard(srv.id)}
                              className="p-1.5 text-fg-subtle hover:text-accent-rose-fg-600 rounded-lg hover:bg-accent-rose-50 transition-colors cursor-pointer"
                              title="Delete service"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleToggleServiceExpand(srv.id)}
                            className="p-1 text-fg-subtle hover:text-fg-secondary rounded-lg transition-colors cursor-pointer"
                          >
                            <ChevronDown
                              className={`w-4 h-4 transform transition-transform duration-200 ${srv.isExpanded ? "rotate-180 text-fg-soft" : ""
                                }`}
                            />
                          </button>
                        </div>
                      </div>

                      {/* Card Body (When Dropdown is Expanded) */}
                      {srv.isExpanded && (
                        <div className="p-4 sm:p-5 border-t border-line-subtle space-y-3.5 bg-surface-subtle/30 animate-fadeIn">
                          <div>
                            <label
                              className="block text-[13px] font-semibold text-fg-soft mb-1.5"
                              style={{ fontFamily: "Inter, sans-serif" }}
                            >
                              Service name *
                            </label>
                            <input
                              type="text"
                              value={srv.name}
                              onChange={(e) =>
                                handleUpdateService(srv.id, { name: e.target.value })
                              }
                              placeholder="e.g. General Consultation, Follow-up Visit"
                              className="w-full h-10 px-3.5 bg-surface border border-line rounded-xl text-sm text-fg focus:outline-none focus:ring-2 focus:ring-emphasis/10 focus:border-emphasis-soft"
                            />
                          </div>

                          <div>
                            <label
                              className="block text-[13px] font-semibold text-fg-soft mb-1.5"
                              style={{ fontFamily: "Inter, sans-serif" }}
                            >
                              Description / Duration (optional)
                            </label>
                            <input
                              type="text"
                              value={srv.description}
                              onChange={(e) =>
                                handleUpdateService(srv.id, { description: e.target.value })
                              }
                              placeholder="e.g. 30 mins, initial diagnostic assessment"
                              className="w-full h-10 px-3.5 bg-surface border border-line rounded-xl text-sm text-fg focus:outline-none focus:ring-2 focus:ring-emphasis/10 focus:border-emphasis-soft"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  ))}

                  {/* + Add Service Button */}
                  <button
                    type="button"
                    onClick={handleAddServiceCard}
                    className="w-full py-2.5 px-4 border border-dashed border-line-strong hover:border-line-stronger bg-surface-subtle/50 hover:bg-surface-muted rounded-xl text-fg-secondary text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-fg-muted" />
                    <span>Add service</span>
                  </button>
                </div>
              </form>
            )}

            {/* ─────────────────────────────────────────────────────────────
                STEP 5: KNOWLEDGE BASE (Documents Only, Clean & Focused)
                ───────────────────────────────────────────────────────────── */}
            {step === 5 && (
              <div className="space-y-4 sm:space-y-4.5">
                <StepHeader
                  title="Knowledge base"
                  subtitle="Add your practice documents so your AI knows how you work."
                  currentStep={5}
                  totalSteps={totalSteps}
                />

                {/* Document Upload Area */}
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.docx,.txt,.doc,.csv"
                    onChange={handleFileUpload}
                    className="hidden"
                  />

                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="p-7 sm:p-8 border-2 border-dashed border-line hover:border-line-stronger bg-surface-subtle/50 hover:bg-surface-subtle rounded-2xl transition-all cursor-pointer flex flex-col items-center justify-center text-center group"
                  >
                    <div className="w-10 h-10 rounded-[12px] bg-surface-muted text-fg-secondary flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform">
                      <FileUp className="w-5 h-5" />
                    </div>
                    <div className="text-[13px] sm:text-sm font-semibold text-fg-soft">
                      Click to upload or drag and drop documents
                    </div>
                    <div className="text-xs text-fg-subtle mt-1">
                      PDF, DOCX, or TXT up to 25 MB
                    </div>
                  </div>

                  {/* Pre-created & Uploaded Documents List */}
                  {uploadedDocs.length > 0 && (
                    <div className="mt-4 space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-fg-secondary px-0.5">
                        <span>Practice documents ({uploadedDocs.length})</span>
                        <span className="text-[11px] font-normal text-fg-subtle">
                          From your website
                        </span>
                      </div>
                      {uploadedDocs.map((doc) => (
                        <div
                          key={doc.id}
                          className="p-3 bg-surface border border-line-strong-alt2 rounded-[14px] flex items-center justify-between gap-3 text-xs hover:border-line-strong transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-[10px] bg-accent-indigo-50-alt border border-line-alt2 flex items-center justify-center text-primary-fg-950-alt shrink-0">
                              <FileText className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-fg truncate">
                                {doc.name}
                              </div>
                              <div className="text-[11px] text-fg-tertiary-alt2 mt-0.5">
                                {doc.sizeLabel}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="p-2 text-fg-muted hover:text-fg rounded-lg hover:bg-surface-muted transition-colors cursor-pointer"
                              title="Preview document"
                              aria-label={`Preview ${doc.name}`}
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveDoc(doc.id)}
                              className="p-2 text-fg-subtle hover:text-accent-rose-fg-600 rounded-lg hover:bg-accent-rose-50 transition-colors cursor-pointer"
                              title="Remove document"
                              aria-label={`Remove ${doc.name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {previewDoc &&
              createPortal(
                <div
                  className="fixed inset-0 z-50 bg-emphasis/40 backdrop-blur-[2px] flex items-center justify-center p-4"
                  onClick={() => setPreviewDoc(null)}
                >
                  <div
                    className="w-full max-w-lg rounded-[16px] bg-surface border border-line-strong-alt2 shadow-xl p-6 space-y-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-[10px] bg-accent-indigo-50-alt border border-line-alt2 flex items-center justify-center text-primary-fg-950-alt shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[15px] font-semibold text-fg truncate">
                            {previewDoc.name}
                          </h3>
                          <p className="text-xs text-fg-tertiary-alt2 mt-0.5">
                            {previewDoc.sizeLabel} · Ready for AI Knowledge Base
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(null)}
                        className="p-1.5 rounded-lg text-fg-subtle hover:text-fg-secondary hover:bg-surface-muted cursor-pointer"
                        aria-label="Close preview"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="rounded-[12px] bg-surface-subtle border border-line-strong-alt2 p-4 text-[13px] leading-relaxed text-fg-secondary-alt4 space-y-2 max-h-64 overflow-y-auto">
                      <p className="font-medium text-fg">Document summary</p>
                      <p>
                        This document ({previewDoc.name}) will be indexed into your workspace Knowledge Base so Mira and your AI Receptionist can answer patient questions accurately.
                      </p>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(null)}
                        className="h-10 px-5 rounded-[12px] bg-emphasis text-fg-on-emphasis text-[13px] font-semibold hover:bg-emphasis-soft-alt3 cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </div>,
                document.body
              )}
          </>
        )}
      </div>
    </AuthShell>
  );
}
