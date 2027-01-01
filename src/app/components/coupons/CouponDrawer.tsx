import React, { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, Search, Tag, X } from "lucide-react";
import DrawerShell from "../ui/DrawerShell";
import { Switch } from "../ui/switch";
import { InfoTooltip } from "../help/InfoTooltip";
import {
  getStoredPlans,
  isFreeTrialTier,
  PLAN_TIER_ORDER,
  SUPPORTED_COUNTRIES,
  type IndustryPlan,
} from "../../../lib/plansBillingStore";
import { getCurrencySymbol, getStoredServices, type Service } from "../../../lib/servicesStore";
import {
  isCouponCodeDuplicate,
  upsertCoupon,
  type Coupon,
  type CouponDuration,
  type CouponScope,
  type CouponType,
} from "../../../lib/couponsStore";
import { toast } from "sonner";

export interface CouponDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  scope: CouponScope;
  organizationId?: string;
  editingCoupon?: Coupon | null;
  onSaved?: (coupon: Coupon) => void;
  canEdit?: boolean;
}

const CURRENCY_CODES = Array.from(
  new Set(["INR", "USD", ...SUPPORTED_COUNTRIES.map((c) => c.currency)])
);
const todayIso = () => new Date().toISOString().slice(0, 10);

const cardCls = "bg-white border border-[#e5e9f0] rounded-[18px] p-[18px]";
const labelCls = "text-[13px] font-semibold text-fg-secondary";
const inputCls =
  "w-full h-[42px] px-3.5 rounded-[14px] border border-[#e5e9f0] bg-white text-xs text-fg outline-none transition-all focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20";
const filterInputCls =
  "w-full h-9 px-3 rounded-[10px] border border-[#e5e9f0] bg-white text-xs text-fg outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20";

export default function CouponDrawer({
  isOpen,
  onClose,
  scope,
  organizationId,
  editingCoupon,
  onSaved,
  canEdit = true,
}: CouponDrawerProps) {
  const isAdmin = scope === "admin_plan";

  const [code, setCode] = useState("");
  const [type, setType] = useState<CouponType>("percent");
  const [value, setValue] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [duration, setDuration] = useState<CouponDuration>("once");
  const [effectiveFrom, setEffectiveFrom] = useState(todayIso());
  const [effectiveTo, setEffectiveTo] = useState("");

  // Admin fields
  const [planIds, setPlanIds] = useState<string[]>([]);
  const [countries, setCountries] = useState<string[]>([]);
  const [razorpayOfferId, setRazorpayOfferId] = useState("");
  const [isPublic, setIsPublic] = useState(false);

  // Admin picker states
  const [planPickerOpen, setPlanPickerOpen] = useState(false);
  const [planSearch, setPlanSearch] = useState("");
  const [planCategoryFilter, setPlanCategoryFilter] = useState("All");
  const [planTierFilter, setPlanTierFilter] = useState("All");
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");

  // Client service fields
  const [serviceIds, setServiceIds] = useState<number[]>([]);
  const [servicePickerOpen, setServicePickerOpen] = useState(false);
  const [serviceSearch, setServiceSearch] = useState("");
  const [serviceCategoryFilter, setServiceCategoryFilter] = useState("All");

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Data sources
  const paidPlans = useMemo<IndustryPlan[]>(() => {
    if (!isAdmin) return [];
    return getStoredPlans().filter((p) => !isFreeTrialTier(p.tier));
  }, [isAdmin, isOpen]);

  const planCategories = useMemo(() => {
    const base = ["AI Receptionist", "CRM", "EHR", "RCM"];
    const extra = paidPlans.map((p) => p.category).filter(Boolean);
    return Array.from(new Set([...base, ...extra]));
  }, [paidPlans]);

  const planTiers = useMemo(() => {
    const extra = paidPlans.map((p) => p.tier).filter(Boolean);
    return Array.from(
      new Set([...PLAN_TIER_ORDER.filter((t) => !isFreeTrialTier(t)), ...extra])
    );
  }, [paidPlans]);

  const filteredPlans = useMemo(() => {
    const q = planSearch.trim().toLowerCase();
    return paidPlans.filter((p) => {
      if (planCategoryFilter !== "All" && p.category !== planCategoryFilter) return false;
      if (planTierFilter !== "All" && p.tier !== planTierFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.industry || "").toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q) ||
        (p.tier || "").toLowerCase().includes(q)
      );
    });
  }, [paidPlans, planSearch, planCategoryFilter, planTierFilter]);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    return SUPPORTED_COUNTRIES.filter((c) =>
      !q ? true : c.country.toLowerCase().includes(q) || c.currency.toLowerCase().includes(q)
    );
  }, [countrySearch]);

  const services = useMemo<Service[]>(() => {
    if (isAdmin) return [];
    return getStoredServices();
  }, [isAdmin, isOpen]);

  const serviceCategories = useMemo(() => {
    return Array.from(new Set(services.map((s) => s.category || "General").filter(Boolean)));
  }, [services]);

  const filteredServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    return services.filter((s) => {
      const cat = s.category || "General";
      if (serviceCategoryFilter !== "All" && cat !== serviceCategoryFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.cptCode || "").toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q)
      );
    });
  }, [services, serviceSearch, serviceCategoryFilter]);

  useEffect(() => {
    if (!isOpen) return;
    if (editingCoupon) {
      setCode(editingCoupon.code);
      setType(editingCoupon.type);
      setValue(String(editingCoupon.value));
      setCurrency(editingCoupon.currency || "USD");
      setDuration(editingCoupon.duration);
      setEffectiveFrom(editingCoupon.effectiveFrom || todayIso());
      setEffectiveTo(editingCoupon.effectiveTo || "");
      setPlanIds(editingCoupon.planIds || []);
      setCountries(editingCoupon.countries || []);
      setRazorpayOfferId(editingCoupon.razorpayOfferId || "");
      setIsPublic(Boolean(editingCoupon.isPublic));
      setServiceIds(editingCoupon.serviceIds || []);
    } else {
      setCode("");
      setType("percent");
      setValue("");
      setCurrency("USD");
      setDuration("once");
      setEffectiveFrom(todayIso());
      setEffectiveTo("");
      setPlanIds([]);
      setCountries([]);
      setRazorpayOfferId("");
      setIsPublic(false);
      setServiceIds([]);
    }
    setErrors({});
    setPlanPickerOpen(false);
    setCountryPickerOpen(false);
    setServicePickerOpen(false);
    setPlanSearch("");
    setPlanCategoryFilter("All");
    setPlanTierFilter("All");
    setCountrySearch("");
    setServiceSearch("");
    setServiceCategoryFilter("All");
  }, [isOpen, editingCoupon]);

  const planDisplayPrice = (p: IndustryPlan) => {
    const cp = p.countryPricing?.find((c) => c.isDefault) || p.countryPricing?.[0];
    if (!cp) return p.enterpriseCustomPricing?.displayText || "Custom";
    return `${cp.currencySymbol}${cp.monthlyPrice}`;
  };

  const handleSave = () => {
    if (!canEdit) return;
    const nextErrors: Record<string, string> = {};
    const normCode = code.trim().toUpperCase();

    if (!normCode) {
      nextErrors.code = "Code is required.";
    } else if (/\s/.test(normCode)) {
      nextErrors.code = "Code cannot contain spaces.";
    } else if (isCouponCodeDuplicate(normCode, scope, organizationId, editingCoupon?.id)) {
      nextErrors.code = "This coupon code already exists.";
    }

    const numVal = Number(value);
    if (!value || Number.isNaN(numVal) || numVal <= 0) {
      nextErrors.value = "Value must be greater than 0.";
    } else if (type === "percent" && numVal > 100) {
      nextErrors.value = "Percent cannot exceed 100.";
    }

    if (type === "flat" && !currency) {
      nextErrors.currency = "Currency is required.";
    }

    if (!effectiveFrom) {
      nextErrors.effectiveFrom = "Effective from date is required.";
    }

    if (effectiveTo && effectiveFrom && effectiveTo < effectiveFrom) {
      nextErrors.effectiveTo = "Effective to cannot be before Effective from.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const now = new Date().toISOString();
    const saved: Coupon = {
      id: editingCoupon?.id || `CPN-${Date.now()}`,
      scope,
      organizationId: scope === "client_service" ? organizationId : undefined,
      code: normCode,
      type,
      value: numVal,
      currency: type === "flat" ? currency : undefined,
      duration,
      effectiveFrom,
      effectiveTo: effectiveTo || undefined,
      isActive: editingCoupon ? editingCoupon.isActive : true,
      ...(isAdmin
        ? {
            planIds,
            countries,
            razorpayOfferId: razorpayOfferId.trim() || undefined,
            isPublic,
          }
        : {
            serviceIds,
          }),
      createdAt: editingCoupon?.createdAt || now,
      updatedAt: now,
    };

    upsertCoupon(saved);
    toast.success(editingCoupon ? `Coupon "${saved.code}" updated` : `Coupon "${saved.code}" created`);
    onSaved?.(saved);
    onClose();
  };

  const togglePlanId = (id: string) => {
    setPlanIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectAllFilteredPlans = () => {
    const filteredIds = filteredPlans.map((p) => p.id);
    setPlanIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
  };

  const toggleCountry = (country: string) => {
    setCountries((prev) =>
      prev.includes(country) ? prev.filter((c) => c !== country) : [...prev, country]
    );
  };

  const selectAllFilteredCountries = () => {
    const names = filteredCountries.map((c) => c.country);
    setCountries((prev) => Array.from(new Set([...prev, ...names])));
  };

  const toggleServiceId = (id: number) => {
    setServiceIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const selectAllFilteredServices = () => {
    const ids = filteredServices.map((s) => s.id);
    setServiceIds((prev) => Array.from(new Set([...prev, ...ids])));
  };

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title={editingCoupon ? "Edit Coupon" : "Create Coupon"}
      icon={
        <div className="w-9 h-9 rounded-full bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
          <Tag className="w-4 h-4" />
        </div>
      }
      width="max-w-[680px]"
      zIndex={650}
      bodyClassName="p-5 sm:p-6 bg-[#f8fafc] space-y-[14px] overflow-y-auto"
      footer={
        <div className="flex items-center justify-between w-full">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-fg-muted hover:text-fg transition-colors cursor-pointer"
          >
            Cancel
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>{editingCoupon ? "Save Changes" : "Create Coupon"}</span>
            </button>
          )}
        </div>
      }
    >
      {/* CARD 1: COUPON */}
      <div className={`${cardCls} space-y-4`}>
        {/* Code* full width */}
        <div>
          <div className="flex items-center gap-1 mb-1.5">
            <label className={labelCls}>
              Code <span className="text-rose-500">*</span>
            </label>
            <InfoTooltip text="Unique uppercase code without spaces." />
          </div>
          <input
            type="text"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase().replace(/\s+/g, ""));
              if (errors.code) setErrors((prev) => ({ ...prev, code: "" }));
            }}
            placeholder="e.g. WELCOME20"
            className={`${inputCls} font-mono uppercase ${
              errors.code ? "!border-rose-500 !ring-2 !ring-rose-500/20" : ""
            }`}
          />
          {errors.code && <p className="mt-1 text-[11px] text-rose-600">{errors.code}</p>}
        </div>

        {/* Type and Value side by side */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Type* toggle: Percent | Flat */}
          <div>
            <div className="flex items-center gap-1 mb-1.5">
              <label className={labelCls}>
                Type <span className="text-rose-500">*</span>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-1 p-1 h-[42px] rounded-[14px] border border-[#e5e9f0] bg-[#f8fafc]">
              {(["percent", "flat"] as const).map((t) => {
                const active = type === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setType(t);
                      if (errors.value) setErrors((prev) => ({ ...prev, value: "" }));
                    }}
                    className={`rounded-[10px] text-xs font-semibold capitalize transition-all cursor-pointer ${
                      active
                        ? "bg-white text-[#0F172A] shadow-2xs border border-[#e5e9f0]"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Value* (with currency dropdown before amount when Flat) */}
          <div>
            <div className="flex items-center gap-1 mb-1.5">
              <label className={labelCls}>
                Value <span className="text-rose-500">*</span>
              </label>
              <InfoTooltip
                text={
                  type === "percent"
                    ? "Percentage between 1 and 100."
                    : "Fixed discount amount greater than 0."
                }
              />
            </div>
            <div className="flex items-center gap-2">
              {type === "flat" && (
                <select
                  value={currency}
                  onChange={(e) => {
                    setCurrency(e.target.value);
                    if (errors.currency) setErrors((prev) => ({ ...prev, currency: "" }));
                  }}
                  aria-label="Currency"
                  className="h-[42px] px-2.5 rounded-[14px] border border-[#e5e9f0] bg-white text-xs font-semibold text-fg outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 shrink-0"
                >
                  {CURRENCY_CODES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              )}
              <input
                type="number"
                min="0.01"
                step="any"
                max={type === "percent" ? "100" : undefined}
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  if (errors.value) setErrors((prev) => ({ ...prev, value: "" }));
                }}
                placeholder={type === "percent" ? "20" : "10"}
                className={`${inputCls} ${
                  errors.value ? "!border-rose-500 !ring-2 !ring-rose-500/20" : ""
                }`}
              />
            </div>
            {errors.value && <p className="mt-1 text-[11px] text-rose-600">{errors.value}</p>}
          </div>
        </div>
      </div>

      {/* CARD 2: DURATION (one row, three columns) */}
      <div className={cardCls}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Duration toggle: Once | Forever */}
          <div>
            <div className="flex items-center gap-1 mb-1.5">
              <label className={labelCls}>
                Duration <span className="text-rose-500">*</span>
              </label>
              <InfoTooltip
                text={
                  isAdmin
                    ? "Once discounts the first billing cycle only. Forever discounts every renewal."
                    : "Once allows one use per contact. Forever allows unlimited uses."
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-1 p-1 h-[42px] rounded-[14px] border border-[#e5e9f0] bg-[#f8fafc]">
              {(["once", "forever"] as const).map((d) => {
                const active = duration === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDuration(d)}
                    className={`rounded-[10px] text-xs font-semibold capitalize transition-all cursor-pointer ${
                      active
                        ? "bg-white text-[#0F172A] shadow-2xs border border-[#e5e9f0]"
                        : "text-[#64748B] hover:text-[#0F172A]"
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Effective from* */}
          <div>
            <div className="flex items-center gap-1 mb-1.5">
              <label className={labelCls}>
                Effective from <span className="text-rose-500">*</span>
              </label>
              <InfoTooltip text="First date the coupon can be applied (inclusive)." />
            </div>
            <input
              type="date"
              value={effectiveFrom}
              onChange={(e) => {
                setEffectiveFrom(e.target.value);
                if (errors.effectiveFrom || errors.effectiveTo) {
                  setErrors((prev) => ({ ...prev, effectiveFrom: "", effectiveTo: "" }));
                }
              }}
              className={`${inputCls} ${
                errors.effectiveFrom ? "!border-rose-500 !ring-2 !ring-rose-500/20" : ""
              }`}
            />
            {errors.effectiveFrom && (
              <p className="mt-1 text-[11px] text-rose-600">{errors.effectiveFrom}</p>
            )}
          </div>

          {/* Effective to */}
          <div>
            <div className="flex items-center gap-1 mb-1.5">
              <label className={labelCls}>Effective to</label>
              <InfoTooltip text="Last date the coupon can be applied (inclusive). Leave empty for no expiry." />
            </div>
            <input
              type="date"
              value={effectiveTo}
              onChange={(e) => {
                setEffectiveTo(e.target.value);
                if (errors.effectiveTo) setErrors((prev) => ({ ...prev, effectiveTo: "" }));
              }}
              className={`${inputCls} ${
                errors.effectiveTo ? "!border-rose-500 !ring-2 !ring-rose-500/20" : ""
              }`}
            />
            {errors.effectiveTo && (
              <p className="mt-1 text-[11px] text-rose-600">{errors.effectiveTo}</p>
            )}
          </div>
        </div>
      </div>

      {/* PICKER CARDS */}
      {isAdmin ? (
        <>
          {/* Plans collapsible picker card */}
          <div className={cardCls}>
            <button
              type="button"
              onClick={() => setPlanPickerOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                <span className={labelCls}>Plans</span>
                <InfoTooltip text="If no plan is selected, the coupon applies to all plans." />
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#64748B]">
                <span>{planIds.length > 0 ? `${planIds.length} selected` : "All plans"}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${planPickerOpen ? "rotate-180" : ""}`}
                />
              </div>
            </button>

            {planPickerOpen && (
              <div className="mt-3.5 pt-3.5 border-t border-[#e5e9f0] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-fg-subtle absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={planSearch}
                      onChange={(e) => setPlanSearch(e.target.value)}
                      placeholder="Search plans..."
                      className={`${filterInputCls} pl-8`}
                    />
                  </div>
                  <select
                    value={planCategoryFilter}
                    onChange={(e) => setPlanCategoryFilter(e.target.value)}
                    className={filterInputCls}
                  >
                    <option value="All">All Categories</option>
                    {planCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <select
                    value={planTierFilter}
                    onChange={(e) => setPlanTierFilter(e.target.value)}
                    className={filterInputCls}
                  >
                    <option value="All">All Tiers</option>
                    {planTiers.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                  <span>{planIds.length} selected</span>
                  <button
                    type="button"
                    onClick={selectAllFilteredPlans}
                    className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    Select all filtered
                  </button>
                </div>

                <div className="max-h-[212px] overflow-y-auto space-y-1.5 pr-0.5">
                  {filteredPlans.length === 0 ? (
                    <p className="text-xs text-[#64748B] py-4 text-center">No matching plans</p>
                  ) : (
                    filteredPlans.map((p) => {
                      const checked = planIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => togglePlanId(p.id)}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] border text-left transition-colors cursor-pointer ${
                            checked
                              ? "bg-[#EFF6FF] border-[#BFDBFE]"
                              : "bg-white border-[#e5e9f0] hover:bg-[#f8fafc]"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                checked
                                  ? "bg-[#2563EB] border-[#2563EB] text-white"
                                  : "border-[#CBD5E1] bg-white"
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-fg truncate">{p.name}</div>
                              <div className="text-[11px] text-[#64748B] truncate">
                                {[p.category, p.tier].filter(Boolean).join(" · ")}
                              </div>
                            </div>
                          </div>
                          <span className="text-xs font-semibold text-fg shrink-0">
                            {planDisplayPrice(p)}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                {planIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {planIds.map((id) => {
                      const p = paidPlans.find((x) => x.id === id);
                      return (
                        <span
                          key={id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] text-[11px] font-medium"
                        >
                          <span>{p ? p.name : id}</span>
                          <button
                            type="button"
                            onClick={() => togglePlanId(id)}
                            className="hover:text-[#1E3A8A] cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Countries collapsible picker card */}
          <div className={cardCls}>
            <button
              type="button"
              onClick={() => setCountryPickerOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                <span className={labelCls}>Countries</span>
                <InfoTooltip text="If no country is selected, the coupon applies in all countries." />
              </div>
              <div className="flex items-center gap-2 text-xs font-medium text-[#64748B]">
                <span>{countries.length > 0 ? `${countries.length} selected` : "All countries"}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${countryPickerOpen ? "rotate-180" : ""}`}
                />
              </div>
            </button>

            {countryPickerOpen && (
              <div className="mt-3.5 pt-3.5 border-t border-[#e5e9f0] space-y-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-fg-subtle absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={countrySearch}
                    onChange={(e) => setCountrySearch(e.target.value)}
                    placeholder="Search countries..."
                    className={`${filterInputCls} pl-8`}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                  <span>{countries.length} selected</span>
                  <button
                    type="button"
                    onClick={selectAllFilteredCountries}
                    className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    Select all filtered
                  </button>
                </div>

                <div className="max-h-[212px] overflow-y-auto space-y-1.5 pr-0.5">
                  {filteredCountries.length === 0 ? (
                    <p className="text-xs text-[#64748B] py-4 text-center">No matching countries</p>
                  ) : (
                    filteredCountries.map((c) => {
                      const checked = countries.includes(c.country);
                      return (
                        <button
                          key={c.country}
                          type="button"
                          onClick={() => toggleCountry(c.country)}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] border text-left transition-colors cursor-pointer ${
                            checked
                              ? "bg-[#EFF6FF] border-[#BFDBFE]"
                              : "bg-white border-[#e5e9f0] hover:bg-[#f8fafc]"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                checked
                                  ? "bg-[#2563EB] border-[#2563EB] text-white"
                                  : "border-[#CBD5E1] bg-white"
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </span>
                            <span className="text-xs font-semibold text-fg truncate">
                              {c.country}
                            </span>
                          </div>
                          <span className="text-[11px] font-medium text-[#64748B] shrink-0">
                            {c.currency}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                {countries.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {countries.map((c) => (
                      <span
                        key={c}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] text-[11px] font-medium"
                      >
                        <span>{c}</span>
                        <button
                          type="button"
                          onClick={() => toggleCountry(c)}
                          className="hover:text-[#1E3A8A] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* CARD: SETTINGS (admin only) */}
          <div className={cardCls}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <div className="flex items-center gap-1 mb-1.5">
                  <label className={labelCls}>Razorpay offer ID</label>
                  <InfoTooltip text="Create the offer in the Razorpay dashboard, then paste its ID here." />
                </div>
                <input
                  type="text"
                  value={razorpayOfferId}
                  onChange={(e) => setRazorpayOfferId(e.target.value)}
                  placeholder="offer_..."
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div className="flex items-center justify-between h-[42px] px-3.5 rounded-[14px] border border-[#e5e9f0] bg-[#f8fafc]">
                <div className="flex items-center gap-1">
                  <span className={labelCls}>Public</span>
                  <InfoTooltip text="Public coupons are shown to clients at checkout. Others work only when the code is typed." />
                </div>
                <Switch checked={isPublic} onCheckedChange={setIsPublic} />
              </div>
            </div>
          </div>
        </>
      ) : (
        /* Client: Products & Services collapsible picker card */
        <div className={cardCls}>
          <button
            type="button"
            onClick={() => setServicePickerOpen((v) => !v)}
            className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
              <span className={labelCls}>Products &amp; Services</span>
              <InfoTooltip text="If nothing is selected, the coupon applies to all products and services." />
            </div>
            <div className="flex items-center gap-2 text-xs font-medium text-[#64748B]">
              <span>{serviceIds.length > 0 ? `${serviceIds.length} selected` : "All items"}</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${servicePickerOpen ? "rotate-180" : ""}`}
              />
            </div>
          </button>

          {servicePickerOpen && (
            <div className="mt-3.5 pt-3.5 border-t border-[#e5e9f0] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-fg-subtle absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={serviceSearch}
                    onChange={(e) => setServiceSearch(e.target.value)}
                    placeholder="Search products & services..."
                    className={`${filterInputCls} pl-8`}
                  />
                </div>
                <select
                  value={serviceCategoryFilter}
                  onChange={(e) => setServiceCategoryFilter(e.target.value)}
                  className={filterInputCls}
                >
                  <option value="All">All Categories</option>
                  {serviceCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                <span>{serviceIds.length} selected</span>
                <button
                  type="button"
                  onClick={selectAllFilteredServices}
                  className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
                >
                  Select all filtered
                </button>
              </div>

              <div className="max-h-[212px] overflow-y-auto space-y-1.5 pr-0.5">
                {filteredServices.length === 0 ? (
                  <p className="text-xs text-[#64748B] py-4 text-center">No matching items</p>
                ) : (
                  filteredServices.map((s) => {
                    const checked = serviceIds.includes(s.id);
                    const sub = [s.cptCode, s.category || "General"].filter(Boolean).join(" · ");
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => toggleServiceId(s.id)}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] border text-left transition-colors cursor-pointer ${
                          checked
                            ? "bg-[#EFF6FF] border-[#BFDBFE]"
                            : "bg-white border-[#e5e9f0] hover:bg-[#f8fafc]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              checked
                                ? "bg-[#2563EB] border-[#2563EB] text-white"
                                : "border-[#CBD5E1] bg-white"
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" />}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-fg truncate">{s.name}</div>
                            <div className="text-[11px] text-[#64748B] truncate">{sub}</div>
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-fg shrink-0">
                          {getCurrencySymbol(s.currency)}
                          {Number(s.price || 0).toFixed(2)}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {serviceIds.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {serviceIds.map((id) => {
                    const s = services.find((x) => x.id === id);
                    return (
                      <span
                        key={id}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] text-[11px] font-medium"
                      >
                        <span>{s ? s.name : `#${id}`}</span>
                        <button
                          type="button"
                          onClick={() => toggleServiceId(id)}
                          className="hover:text-[#1E3A8A] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </DrawerShell>
  );
}
