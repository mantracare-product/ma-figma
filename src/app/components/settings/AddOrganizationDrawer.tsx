import React, { useState, useMemo, useEffect } from "react";
import {
  X,
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  Lock,
  ArrowRight,
  ArrowLeft,
  Coins,
  Users,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { useOrganization } from "../../context/OrganizationContext";
import {
  INITIAL_CATEGORIES,
  STANDARD_LOCATIONS,
  getIndustriesForCategory,
} from "../../../data/industryReferenceData";
import {
  IndustryPlan,
  DEFAULT_COUNTRY_PRICING,
  getStoredPlans,
  assignPlanToWorkspace,
  assignFreePlanForCategory,
  isFreeTrialTier,
  isEnterpriseTier,
} from "../../../lib/plansBillingStore";
import {
  addWorkspacePaymentMethod,
  saveWorkspaceBillingAddress,
  recordWorkspaceTransaction,
} from "../../../lib/workspaceBillingDetailsStore";

interface AddOrganizationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AddOrganizationDrawer({ isOpen, onClose }: AddOrganizationDrawerProps) {
  const { addOrganization } = useOrganization();

  const [step, setStep] = useState<"onboarding" | "payment" | "processing" | "done">("onboarding");
  const [orgName, setOrgName] = useState("");
  const [orgEmail, setOrgEmail] = useState("");
  const [orgPhone, setOrgPhone] = useState("+1 (555) 000-0000");
  const [industryCategory, setIndustryCategory] = useState("Healthcare");
  const [industry, setIndustry] = useState(() => getIndustriesForCategory("Healthcare")[0] || "General Physician");
  const [location, setLocation] = useState("United States");
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");

  // Payment fields
  const [cardholderName, setCardholderName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");

  const availablePlans = useMemo<IndustryPlan[]>(() => {
    const all = getStoredPlans().filter(
      (p) => p.isActive && !p.isInternalStaffOnly && !isEnterpriseTier(p.tier)
    );
    return all;
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setStep("onboarding");
      setOrgName("");
      setOrgEmail("");
      setOrgPhone("+1 (555) 000-0000");
      setIndustryCategory("Healthcare");
      setIndustry(getIndustriesForCategory("Healthcare")[0] || "General Physician");
      setLocation("United States");
      setBillingCycle("monthly");
      setCardholderName("");
      setCardNumber("");
      setExpiry("");
      setCvc("");
      setStreet("");
      setCity("");
      if (availablePlans.length > 0) {
        const starter = availablePlans.find((p) => !isFreeTrialTier(p.tier)) || availablePlans[0];
        setSelectedPlanId(starter.id);
      }
    }
  }, [isOpen, availablePlans]);

  if (!isOpen) return null;

  const selectedPlan = availablePlans.find((p) => p.id === selectedPlanId) || availablePlans[0];
  const isFreePlan = !selectedPlan || isFreeTrialTier(selectedPlan.tier);

  const getPricingForLocation = (plan?: IndustryPlan) => {
    if (!plan) return DEFAULT_COUNTRY_PRICING[0];
    const loc = location.trim().toLowerCase();
    return (
      plan.countryPricing?.find((cp) => cp.country.trim().toLowerCase() === loc) ||
      plan.countryPricing?.find((cp) => cp.currency === (loc.includes("india") ? "INR" : "USD")) ||
      plan.countryPricing?.[0] ||
      DEFAULT_COUNTRY_PRICING[0]
    );
  };

  const pricing = getPricingForLocation(selectedPlan);
  const amountDue = isFreePlan
    ? 0
    : billingCycle === "yearly"
    ? pricing.yearlyPrice
    : pricing.monthlyPrice;

  const handleContinueToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName.trim()) {
      toast.error("Please enter an organization name");
      return;
    }
    if (!orgEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(orgEmail.trim())) {
      toast.error("Please enter a valid work email");
      return;
    }
    if (!cardholderName.trim()) {
      setCardholderName(orgName.trim());
    }
    setStep("payment");
  };

  const handleCompleteOnboarding = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFreePlan) {
      const digits = cardNumber.replace(/\D/g, "");
      if (digits.length < 12) {
        toast.error("Please enter a valid card number");
        return;
      }
      if (!expiry.trim()) {
        toast.error("Please enter card expiry (MM/YY)");
        return;
      }
      if (cvc.trim().length < 3) {
        toast.error("Please enter a valid CVC");
        return;
      }
      if (!cardholderName.trim()) {
        toast.error("Please enter cardholder name");
        return;
      }
    }

    setStep("processing");
    window.setTimeout(() => {
      try {
        const createdOrg = addOrganization({
          name: orgName.trim(),
          email: orgEmail.trim(),
          phone: orgPhone.trim() || "+1 (555) 000-0000",
          industryCategory,
          industry,
          location,
          locations: [location],
          country: location,
          currency: pricing.currency,
          default_category: selectedPlan?.category || "AI Receptionist",
          status: "Active",
        });

        // Assign selected plan
        if (selectedPlan) {
          if (isFreePlan) {
            assignFreePlanForCategory(createdOrg.id, selectedPlan.category || "AI Receptionist");
          } else {
            assignPlanToWorkspace(createdOrg.id, selectedPlan.id, billingCycle, pricing.currency);
          }
        }

        // Persist billing details for paid plans
        if (!isFreePlan) {
          try {
            const digits = cardNumber.replace(/\D/g, "");
            addWorkspacePaymentMethod(createdOrg.id, {
              provider: digits.startsWith("5") ? "Mastercard" : "Visa",
              last4: digits.slice(-4) || "4242",
              expiryDate: expiry.trim(),
              cardholderName: cardholderName.trim(),
              isDefault: true,
            });
            saveWorkspaceBillingAddress(createdOrg.id, {
              street: street.trim(),
              city: city.trim(),
              state: "",
              postalCode: "",
              country: location,
              billingName: orgName.trim(),
              billingEmail: orgEmail.trim(),
            });
            recordWorkspaceTransaction(createdOrg.id, {
              category: "Plan",
              description: `${selectedPlan?.name || "Plan"} (${billingCycle === "yearly" ? "Yearly" : "Monthly"})`,
              amount: `${pricing.currencySymbol}${(amountDue ?? 0).toLocaleString()}`,
              status: "Paid",
            });
          } catch (err) {
            console.warn("Optional billing detail save skipped", err);
          }
        }

        // Sync user_organization so reloads keep the user in the new org
        try {
          localStorage.setItem(
            "user_organization",
            JSON.stringify({
              ...createdOrg,
              assignedPlanId: selectedPlan?.id,
              assignedPlanName: selectedPlan?.name,
              assignedPlanCategory: selectedPlan?.category,
              assignedBillingCycle: billingCycle,
            })
          );
        } catch {}

        setStep("done");
        window.setTimeout(() => {
          toast.success(`Organization "${createdOrg.name}" created & active!`);
          onClose();
        }, 1000);
      } catch (err) {
        console.error("Failed to create organization", err);
        setStep("payment");
        toast.error("Could not create organization. Please try again.");
      }
    }, 800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs"
      onClick={() => step !== "processing" && onClose()}
    >
      <div
        className="relative w-full max-w-[680px] bg-white h-full shadow-2xl flex flex-col justify-between border-l border-slate-200 animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
        style={{ fontFamily: "Outfit, sans-serif" }}
      >
        {/* Outside-Left Close Button */}
        {step !== "processing" && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 -left-10 w-10 h-10 rounded-l-full bg-[#1E293B] hover:bg-slate-900 text-white shadow-lg flex items-center justify-center transition-colors cursor-pointer"
            title="Close"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Add Organization</h3>
              <p className="text-xs text-slate-500">
                Complete onboarding &amp; payment to launch and switch to your new workspace.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] font-semibold shrink-0">
            <span
              className={`px-2.5 py-1 rounded-full ${
                step === "onboarding" ? "bg-slate-900 text-white" : "bg-emerald-50 text-emerald-700"
              }`}
            >
              1. Onboarding
            </span>
            <span className="text-slate-300">→</span>
            <span
              className={`px-2.5 py-1 rounded-full ${
                step === "payment" || step === "processing"
                  ? "bg-slate-900 text-white"
                  : step === "done"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              2. Payment
            </span>
          </div>
        </div>

        {/* Body */}
        {step === "processing" ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <div className="w-10 h-10 rounded-full border-[3px] border-slate-200 border-t-[#0F172A] animate-spin" />
            <div>
              <p className="text-sm font-semibold text-slate-900">Setting up your organization...</p>
              <p className="text-xs text-slate-500 mt-1">
                Activating plan and switching you into {orgName}.
              </p>
            </div>
          </div>
        ) : step === "done" ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4 animate-in fade-in duration-200">
            <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">Organization Created &amp; Active</p>
              <p className="text-xs text-slate-500 mt-1">
                Switched to <strong>{orgName}</strong>. You can switch between organizations anytime from the sidebar.
              </p>
            </div>
          </div>
        ) : step === "onboarding" ? (
          <form id="add-org-onboarding-form" onSubmit={handleContinueToPayment} className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Organization Details */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Organization Details
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Organization Name *</label>
                  <input
                    type="text"
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="e.g. Apex Dental Care"
                    className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs focus:border-[#1456f0] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Work Email *</label>
                  <input
                    type="email"
                    required
                    value={orgEmail}
                    onChange={(e) => setOrgEmail(e.target.value)}
                    placeholder="admin@clinic.com"
                    className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs focus:border-[#1456f0] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Industry Category</label>
                  <select
                    value={industryCategory}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      setIndustryCategory(nextCat);
                      const inds = getIndustriesForCategory(nextCat);
                      if (inds.length > 0) setIndustry(inds[0]);
                    }}
                    className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs outline-none"
                  >
                    {INITIAL_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Specialty / Industry</label>
                  <select
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs outline-none"
                  >
                    {getIndustriesForCategory(industryCategory).map((ind) => (
                      <option key={ind} value={ind}>
                        {ind}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
                  <select
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs outline-none"
                  >
                    {STANDARD_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Plan Selection */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Select Plan
                </h4>
                <div className="inline-flex p-0.5 bg-slate-100 rounded-full border border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setBillingCycle("monthly")}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-all ${
                      billingCycle === "monthly" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-500"
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle("yearly")}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-all ${
                      billingCycle === "yearly" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-500"
                    }`}
                  >
                    Yearly (Save 20%)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {availablePlans.slice(0, 4).map((p) => {
                  const pPricing = getPricingForLocation(p);
                  const isFree = isFreeTrialTier(p.tier);
                  const price = isFree
                    ? 0
                    : billingCycle === "yearly"
                    ? pPricing.yearlyPrice
                    : pPricing.monthlyPrice;
                  const isSelected = selectedPlan?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPlanId(p.id)}
                      className={`text-left p-4 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                        isSelected
                          ? "border-[#1456f0] bg-blue-50/30 ring-2 ring-blue-500/10"
                          : "border-slate-200 hover:border-slate-300 bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900">{p.name}</p>
                          <p className="text-[11px] text-slate-400">{p.category}</p>
                        </div>
                        {isSelected && (
                          <span className="w-5 h-5 rounded-full bg-[#1456f0] text-white flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-lg font-extrabold text-slate-900">
                          {isFree ? "Free" : `${pPricing.currencySymbol}${price.toLocaleString()}`}
                        </span>
                        {!isFree && (
                          <span className="text-[11px] text-slate-500">
                            / {billingCycle === "yearly" ? "year" : "month"}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Coins className="w-3 h-3 text-amber-500" />
                          {(billingCycle === "yearly" ? p.yearlyCredits : p.monthlyCredits).toLocaleString()} credits
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3 h-3 text-slate-400" />
                          {p.includedSeats} seats
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </form>
        ) : (
          <form id="add-org-payment-form" onSubmit={handleCompleteOnboarding} className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Order Summary */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  New Workspace Summary
                </span>
                <p className="text-sm font-bold text-slate-900 mt-0.5">{orgName}</p>
                <p className="text-xs text-slate-500">
                  {selectedPlan?.name} · {billingCycle === "yearly" ? "Yearly" : "Monthly"}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xl font-extrabold text-slate-900">
                  {isFreePlan ? "Free" : `${pricing.currencySymbol}${amountDue.toLocaleString()}`}
                </p>
                <p className="text-[11px] text-slate-500">
                  {isFreePlan ? "No card charge today" : `Due today`}
                </p>
              </div>
            </div>

            {isFreePlan ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-emerald-900">Ready to activate Free Trial</p>
                  <p className="text-xs text-emerald-700 mt-0.5">
                    No payment details are required. Click <strong>Create &amp; Switch Organization</strong> to launch your new workspace.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-3 p-4 rounded-2xl border border-slate-200 bg-slate-50/40">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                    <CreditCard className="w-4 h-4 text-slate-500" />
                    <span>Payment Method</span>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Cardholder name *</label>
                    <input
                      type="text"
                      value={cardholderName}
                      onChange={(e) => setCardholderName(e.target.value)}
                      placeholder="Name on card"
                      className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Card number *</label>
                    <input
                      type="text"
                      value={cardNumber}
                      onChange={(e) => {
                        const v = e.target.value.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
                        setCardNumber(v);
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
                        value={expiry}
                        onChange={(e) => {
                          let v = e.target.value.replace(/\D/g, "").slice(0, 4);
                          if (v.length > 2) v = `${v.slice(0, 2)}/${v.slice(2)}`;
                          setExpiry(v);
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
                        value={cvc}
                        onChange={(e) => setCvc(e.target.value.replace(/\D/g, "").slice(0, 4))}
                        placeholder="123"
                        maxLength={4}
                        className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3 p-4 rounded-2xl border border-slate-200 bg-slate-50/40">
                  <span className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                    Billing Address (Optional)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder="Street address"
                      className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs"
                    />
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="City"
                      className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl text-xs"
                    />
                  </div>
                </div>
              </>
            )}
          </form>
        )}

        {/* Footer */}
        {(step === "onboarding" || step === "payment") && (
          <div className="px-6 py-4 border-t border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
            {step === "onboarding" ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="add-org-onboarding-form"
                  className="px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Continue to Payment</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setStep("onboarding")}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
                <button
                  type="submit"
                  form="add-org-payment-form"
                  className="px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 text-slate-300" />
                  <span>
                    {isFreePlan
                      ? "Create & Switch Organization"
                      : `Pay ${pricing.currencySymbol}${amountDue.toLocaleString()} & Switch Organization`}
                  </span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
