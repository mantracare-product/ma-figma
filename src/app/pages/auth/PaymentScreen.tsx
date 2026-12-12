import React, { useState, useMemo } from "react";
import { useNavigate, useLocation } from "react-router";
import { toast } from "sonner";
import { useAuth } from "../../context/AuthContext";
import { useOrganization } from "../../context/OrganizationContext";
import {
  CreditCard,
  Lock,
  Coins,
  Users,
  ShieldCheck,
  ArrowLeft,
  AlertCircle,
  Info,
  CheckCircle2,
  ChevronDown,
} from "lucide-react";
import AuthShell from "./AuthShell";
import { getMiraLine } from "./miraCopy";
import {
  getStoredPlans,
  assignPlanToWorkspace,
  startPlanTrial,
} from "../../../lib/plansBillingStore";
import {
  addWorkspacePaymentMethod,
  saveWorkspaceBillingAddress,
  recordWorkspaceTransaction,
} from "../../../lib/workspaceBillingDetailsStore";
import { WorkspaceSetupLoader } from "../../components/auth/WorkspaceSetupLoader";

export default function PaymentScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const { updateOrganization } = useOrganization();

  // Load invite session or pricing selection
  const inviteSession = useMemo(() => {
    try {
      const raw = localStorage.getItem("active_invite_session");
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }, []);

  const pricingSelection = useMemo(() => {
    try {
      const raw = localStorage.getItem("pricing_flow_selection");
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }, []);

  // Determine user email
  const userEmail = useMemo(() => {
    return (
      inviteSession?.email ||
      (location.state as any)?.email ||
      localStorage.getItem("login_email") ||
      "admin@healthcare.com"
    );
  }, [inviteSession, location.state]);

  // Determine Organization Name
  const initialOrgName = useMemo(() => {
    if (inviteSession?.confirmedData?.name) return inviteSession.confirmedData.name;
    const fromStorage = localStorage.getItem("active_organization_name");
    if (fromStorage && !fromStorage.includes("localhost") && !fromStorage.startsWith("http")) {
      return fromStorage;
    }
    return "My Organization";
  }, [inviteSession]);

  const [billingOrgName, setBillingOrgName] = useState(initialOrgName);

  // Identify assigned/selected plan
  const planId = inviteSession?.planId || pricingSelection?.planId;
  const plans = useMemo(() => getStoredPlans(), []);
  const selectedPlan = useMemo(() => {
    if (planId) {
      const found = plans.find((p) => p.id === planId);
      if (found) return found;
    }
    // Fallback if none found
    return (
      plans.find((p) => p.isActive !== false && p.category !== "Onboarding" && p.category !== "Internal") ||
      plans[0]
    );
  }, [plans, planId]);

  const billingCycle = pricingSelection?.cycle || "monthly";

  // Calculate pricing in INR
  const inrPricing = useMemo(() => {
    if (!selectedPlan) {
      const fallback = plans.find((p) => p.isActive !== false && p.category !== "Onboarding" && p.category !== "Internal") || plans[0];
      return (
        fallback?.countryPricing?.find((cp) => cp.currency === "INR") ||
        fallback?.countryPricing?.[0] || {
          monthlyPrice: 0,
          yearlyPrice: 0,
        }
      );
    }
    return (
      selectedPlan.countryPricing?.find((cp) => cp.currency === "INR") ||
      selectedPlan.countryPricing?.[0] || {
        monthlyPrice: 0,
        yearlyPrice: 0,
      }
    );
  }, [selectedPlan, plans]);

  const amountDue = useMemo(() => {
    if (!inrPricing) return 0;
    return billingCycle === "yearly" ? inrPricing.yearlyPrice : inrPricing.monthlyPrice;
  }, [inrPricing, billingCycle]);

  // Clean Plan & Tier formatting (e.g. "Cloud EHR Essentials", "Full Revenue Cycle Suite", etc.)
  const planDisplayName = useMemo(() => {
    if (selectedPlan?.name) return selectedPlan.name;
    const category = selectedPlan?.category || "AI Receptionist";
    const tier = selectedPlan?.tier || "Starter";
    return `${category} · ${tier}`;
  }, [selectedPlan]);

  // Trial mode: card is only saved for later (no charge today)
  const isTrialMode = Boolean(
    pricingSelection?.trial && selectedPlan?.trial?.enabled && selectedPlan.trial.requirePaymentMethod
  );
  const trialDays = selectedPlan?.trial?.durationDays || 0;
  const trialAutoCharge = Boolean(selectedPlan?.trial?.autoChargeOnEnd);
  const trialEndDate = useMemo(
    () => new Date(Date.now() + trialDays * 86400000).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
    [trialDays]
  );
  const dueToday = isTrialMode ? 0 : amountDue;

  // Test mode detection for demo card link
  const isTestMode = useMemo(() => {
    try {
      return (
        localStorage.getItem("payment_gateway_test_mode") === "true" ||
        localStorage.getItem("mantra_payment_test_mode") === "true" ||
        localStorage.getItem("demo_mode") === "true"
      );
    } catch {
      return false;
    }
  }, []);

  // Payment form state - all fields start empty
  const [paymentMethod, setPaymentMethod] = useState<"card" | "upi">("card");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [cardName, setCardName] = useState("");
  const [upiId, setUpiId] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentPhase, setPaymentPhase] = useState<"idle" | "processing" | "verified">("idle");
  const [paymentError, setPaymentError] = useState<string | null>(null);

  // Setting up organization loader state
  const [isSettingUp, setIsSettingUp] = useState(false);

  const handleQuickFillCard = () => {
    setPaymentMethod("card");
    setCardNumber("1234 1234 1234 1234");
    setCardExpiry("12 / 28");
    setCardCvv("123");
    setCardName("Jane Doe");
    setFieldErrors({});
    setPaymentError(null);
  };

  const handleProcessPayment = (e: React.FormEvent) => {
    e.preventDefault();

    const errors: Record<string, string> = {};

    if (!billingOrgName.trim()) {
      errors.orgName = "Please enter your organization name";
    }

    if (paymentMethod === "card") {
      const cleanNum = cardNumber.replace(/\s/g, "");
      if (cleanNum.length < 15) {
        errors.cardNumber = "Please enter a valid card number (16 digits)";
      }
      if (!cardExpiry || !cardExpiry.includes("/")) {
        errors.cardExpiry = "Please enter a valid expiry date (MM / YY)";
      }
      if (!cardCvv || cardCvv.length < 3) {
        errors.cardCvv = "Please enter a valid 3 or 4-digit CVC";
      }
      if (!cardName.trim()) {
        errors.cardName = "Please enter the name on the card";
      }
    } else {
      if (!upiId.trim() || !upiId.includes("@")) {
        errors.upiId = "Please enter a valid UPI ID (e.g. yourname@okhdfcbank)";
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setPaymentError("Payment didn't go through. Check your details and try again.");
      return;
    }

    setFieldErrors({});
    setPaymentError(null);
    setIsProcessing(true);
    setPaymentPhase("processing");

    setTimeout(() => {
      try {
        // Apply plan to organization workspace
        const currentOrgId =
          inviteSession?.orgId ||
          localStorage.getItem("mantra_active_org_id_v1") ||
          localStorage.getItem("signup_org_id") ||
          "demo";

        if (selectedPlan) {
          if (isTrialMode) {
            // Save-method only: NO charge is made. (No gateway in this app; a real integration must use
            // a setup-intent / mandate registration here, never a charge.)
            const res = startPlanTrial(currentOrgId, selectedPlan.id, { paymentMethodOnFile: true, currency: "INR" });
            if (!res.ok) {
              setIsProcessing(false);
              setPaymentPhase("idle");
              setPaymentError(res.reason || "Could not start the free trial.");
              return;
            }
          } else {
            assignPlanToWorkspace(currentOrgId, selectedPlan.id, billingCycle, "INR");
          }
          if (paymentMethod === "card") {
            const digits = cardNumber.replace(/\D/g, "");
            const last4 = digits.slice(-4) || "1234";
            const provider = digits.startsWith("5") ? "Mastercard" : "Visa";
            addWorkspacePaymentMethod(currentOrgId, {
              provider,
              last4,
              expiryDate: cardExpiry.replace(/\s+/g, "") || "12/28",
              cardholderName: cardName.trim() || billingOrgName.trim(),
              isDefault: true,
            });
          }
          saveWorkspaceBillingAddress(currentOrgId, {
            street: "",
            city: "",
            state: "",
            postalCode: "",
            country: "India",
            billingName: billingOrgName.trim(),
            billingEmail: userEmail,
          });
          if (!isTrialMode) {
            recordWorkspaceTransaction(currentOrgId, {
              category: "Plan",
              description: `${selectedPlan.name} (${billingCycle === "yearly" ? "Yearly" : "Monthly"})`,
              amount: `₹${amountDue.toLocaleString("en-IN")}`,
              status: "Paid",
            });
          }
        }

        const isFromAdminInvite = Boolean(inviteSession);

        // Update organization in mantra_organizations_v1
        try {
          const rawOrgs = localStorage.getItem("mantra_organizations_v1");
          if (rawOrgs) {
            const orgs = JSON.parse(rawOrgs);
            const updated = orgs.map((o: any) =>
              o.id === currentOrgId || (inviteSession && o.inviteToken === inviteSession.token) || (o.email && o.email.toLowerCase() === userEmail.toLowerCase())
                ? {
                  ...o,
                  name: billingOrgName.trim(),
                  status: "Active",
                  assignedPlanId: selectedPlan?.id,
                  assignedPlanName: selectedPlan?.name,
                  assignedPlanCategory: selectedPlan?.category,
                  assignedBillingCycle: billingCycle,
                }
                : o
            );
            localStorage.setItem("mantra_organizations_v1", JSON.stringify(updated));
            window.dispatchEvent(new CustomEvent("mantra_organization_changed"));

            const targetOrg = updated.find(
              (o: any) => o.id === currentOrgId || (inviteSession && o.inviteToken === inviteSession.token)
            );
            if (targetOrg) {
              localStorage.setItem("user_organization", JSON.stringify(targetOrg));
            }
          }
        } catch { }

        // Clear pending payment flag & pricing flow selection
        localStorage.removeItem("pending_onboarding_payment");
        localStorage.removeItem("pricing_flow_selection");
        localStorage.removeItem("verify_origin");
        localStorage.setItem("active_organization_name", billingOrgName.trim());
        localStorage.setItem("onboarding_complete", "true");
        sessionStorage.setItem("mantra_just_signed_up", "1");
        Object.keys(sessionStorage).forEach((k) => {
          if (k.startsWith("mantra_nurture_session_")) {
            sessionStorage.removeItem(k);
          }
        });

        // Authenticate user
        login();

        setIsProcessing(false);
        setPaymentPhase("verified");

        setTimeout(() => {
          setIsSettingUp(true);
          setTimeout(() => {
            if (isFromAdminInvite) {
              localStorage.removeItem("active_invite_session");
            }
            toast.success(isTrialMode ? "Your free trial has started. Welcome to MantraAssist." : "Payment successful! Welcome to MantraAssist.");
            navigate("/", { replace: true });
          }, 3600);
        }, 1400);
      } catch (err: any) {
        setIsProcessing(false);
        setPaymentPhase("idle");
        setIsSettingUp(false);
        setPaymentError("Payment didn't go through. Check your details and try again.");
      }
    }, 1200);
  };

  const paymentGuideLine = isTrialMode
    ? `Add a payment method to start your ${trialDays}-day free trial.`
    : getMiraLine("payment", {
    orgName: billingOrgName,
    errorMessage: paymentError || undefined,
  });

  const paymentFooter =
    !isSettingUp && paymentPhase === "idle" ? (
      <>
        <button
          type="submit"
          form="ma-payment-form"
          disabled={isProcessing}
          className="ma-auth-btn-primary"
        >
          {isProcessing ? (
            <>
              <div className="w-4 h-4 border-2 border-line-on-emphasis/30 border-t-line-surface rounded-full animate-spin" />
              <span>Processing…</span>
            </>
          ) : (
            <>
              <Lock className="w-4 h-4 text-fg-faint" />
              <span>{isTrialMode ? "Start free trial" : `Pay ₹${amountDue.toLocaleString("en-IN")}`}</span>
            </>
          )}
        </button>
        {isTrialMode && (
          <p className="text-[12px] text-fg-tertiary-alt2 text-center mt-2 px-2">
            You won&apos;t be charged today.{" "}
            {trialAutoCharge && `We'll charge ₹${amountDue.toLocaleString("en-IN")} on ${trialEndDate} unless you cancel before then. `}
            You can cancel anytime.
          </p>
        )}
        <div className="ma-auth-back-wrap">
          <button
            type="button"
            onClick={() => navigate("/onboarding", { state: { step: 5 } })}
            className="ma-auth-back-link"
          >
            Back
          </button>
        </div>
      </>
    ) : undefined;

  return (
    <AuthShell
      title={paymentGuideLine}
      entrySource="mantra_assist"
      showMiraAndHeading={!isSettingUp}
      showLogo={!isSettingUp}
      showFooter={!isSettingUp}
      showCard={!isSettingUp}
      cardFooter={paymentFooter}
    >
      {isSettingUp ? (
        <div className="py-6 px-4 w-full flex justify-center">
          <WorkspaceSetupLoader orgName={billingOrgName} />
        </div>
      ) : paymentPhase === "processing" ? (
        <div className="flex-1 w-full flex flex-col items-center justify-center text-center space-y-4 py-8">
          <div className="w-10 h-10 rounded-full border-[3px] border-line border-t-emphasis animate-spin" />
          <div className="space-y-1">
            <p className="text-[16px] font-semibold text-fg">
              {isTrialMode ? "Attaching your payment method..." : "Processing your payment..."}
            </p>
            <p className="text-[13px] text-fg-tertiary-alt2">
              {isTrialMode
                ? "Please wait while we securely save your card. You won't be charged."
                : "Please wait while we verify your transaction."}
            </p>
          </div>
        </div>
      ) : paymentPhase === "verified" ? (
        <div className="flex-1 w-full flex flex-col items-center justify-center text-center space-y-4 py-8 animate-in fade-in duration-300">
          <div className="w-14 h-14 rounded-full bg-success-50 border border-success-200 flex items-center justify-center text-success-fg-600">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <p className="text-[17px] font-semibold text-fg">
              {isTrialMode ? "Payment method attached" : "Payment verified"}
            </p>
            <p className="text-[13px] text-fg-tertiary-alt2">
              {isTrialMode ? "Your free trial is starting. Launching your workspace..." : "Launching your workspace..."}
            </p>
          </div>
        </div>
      ) : (
        <form id="ma-payment-form" onSubmit={handleProcessPayment} className="w-full space-y-5">
          {/* Order Summary Card (Single-column matching Onboarding UI) */}
          <div className="rounded-[16px] border border-line-strong-alt2 bg-surface p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-3 border-b border-line-subtle pb-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-tertiary-alt2">
                  Selected Plan
                </div>
                <div className="text-[16px] font-semibold text-fg mt-0.5">
                  {planDisplayName}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[22px] font-bold text-fg leading-tight">
                  {isTrialMode ? "Due today ₹0" : `₹${amountDue.toLocaleString("en-IN")}`}
                </div>
                <div className="text-[11px] font-medium text-fg-tertiary-alt2">
                  {isTrialMode
                    ? `${trialDays}-day free trial, then ₹${amountDue.toLocaleString("en-IN")} / ${billingCycle === "yearly" ? "year" : "month"} after the trial`
                    : billingCycle === "yearly" ? "Billed yearly (20% off)" : "Billed monthly"}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="flex items-center gap-2.5 bg-surface-subtle p-3 rounded-[12px] border border-line-strong-alt2/70">
                <Coins className="w-4 h-4 text-info-fg-600-alt shrink-0" />
                <div>
                  <span className="font-semibold text-fg">
                    {(billingCycle === "yearly"
                      ? selectedPlan?.yearlyCredits
                      : selectedPlan?.monthlyCredits || 1000
                    ).toLocaleString("en-IN")}
                  </span>
                  <span className="text-fg-tertiary-alt2 ml-1">credits / mo</span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 bg-surface-subtle p-3 rounded-[12px] border border-line-strong-alt2/70">
                <Users className="w-4 h-4 text-success-fg-600 shrink-0" />
                <div>
                  <span className="font-semibold text-fg">
                    Up to {selectedPlan?.includedSeats || 8}
                  </span>
                  <span className="text-fg-tertiary-alt2 ml-1">team members</span>
                </div>
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="ma-auth-label !mb-0">
                Payment method
              </label>
              {isTestMode && (
                <button
                  type="button"
                  onClick={handleQuickFillCard}
                  className="text-xs font-medium text-fg hover:underline cursor-pointer"
                >
                  Fill demo card details
                </button>
              )}
            </div>

            <div className="relative">
              <select
                value={paymentMethod}
                onChange={(e) => {
                  setPaymentMethod(e.target.value as "card" | "upi");
                  setPaymentError(null);
                }}
                aria-label="Payment method"
                className="ma-auth-input w-full appearance-none pr-10 font-semibold cursor-pointer"
              >
                <option value="card">Credit / Debit Card</option>
                {!isTrialMode && <option value="upi">UPI / Net Banking</option>}
              </select>
              <ChevronDown className="w-4 h-4 text-fg-tertiary-alt2 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {paymentMethod === "card" ? (
              <div className="space-y-3.5 p-5 rounded-[16px] border border-line-strong-alt2 bg-surface">
                <div>
                  <label className="ma-auth-label">Card number *</label>
                  <input
                    type="text"
                    value={cardNumber}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, "").slice(0, 16);
                      const formatted = val.replace(/(\d{4})(?=\d)/g, "$1 ");
                      setCardNumber(formatted);
                      if (fieldErrors.cardNumber) {
                        setFieldErrors((prev) => ({ ...prev, cardNumber: "" }));
                      }
                    }}
                    placeholder="1234 1234 1234 1234"
                    maxLength={19}
                    className={`ma-auth-input font-mono tabular-nums ${fieldErrors.cardNumber ? "!border-accent-rose-400" : ""}`}
                  />
                  {fieldErrors.cardNumber && (
                    <p className="ma-auth-error">{fieldErrors.cardNumber}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="ma-auth-label">Expiry *</label>
                    <input
                      type="text"
                      value={cardExpiry}
                      onChange={(e) => {
                        let val = e.target.value.replace(/\D/g, "").slice(0, 4);
                        if (val.length > 2) val = `${val.slice(0, 2)} / ${val.slice(2)}`;
                        setCardExpiry(val);
                        if (fieldErrors.cardExpiry) {
                          setFieldErrors((prev) => ({ ...prev, cardExpiry: "" }));
                        }
                      }}
                      placeholder="MM / YY"
                      maxLength={7}
                      className={`ma-auth-input font-mono tabular-nums ${fieldErrors.cardExpiry ? "!border-accent-rose-400" : ""}`}
                    />
                    {fieldErrors.cardExpiry && (
                      <p className="ma-auth-error">{fieldErrors.cardExpiry}</p>
                    )}
                  </div>
                  <div>
                    <label className="ma-auth-label">CVC *</label>
                    <input
                      type="password"
                      value={cardCvv}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "").slice(0, 4);
                        setCardCvv(val);
                        if (fieldErrors.cardCvv) {
                          setFieldErrors((prev) => ({ ...prev, cardCvv: "" }));
                        }
                      }}
                      placeholder="123"
                      maxLength={4}
                      className={`ma-auth-input font-mono tabular-nums ${fieldErrors.cardCvv ? "!border-accent-rose-400" : ""}`}
                    />
                    {fieldErrors.cardCvv && (
                      <p className="ma-auth-error">{fieldErrors.cardCvv}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="ma-auth-label">Name on card *</label>
                  <input
                    type="text"
                    value={cardName}
                    onChange={(e) => {
                      setCardName(e.target.value);
                      if (fieldErrors.cardName) {
                        setFieldErrors((prev) => ({ ...prev, cardName: "" }));
                      }
                    }}
                    placeholder="Name as shown on card"
                    className={`ma-auth-input ${fieldErrors.cardName ? "!border-accent-rose-400" : ""}`}
                  />
                  {fieldErrors.cardName && (
                    <p className="ma-auth-error">{fieldErrors.cardName}</p>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-5 rounded-[16px] border border-line-strong-alt2 bg-surface space-y-2">
                <label className="ma-auth-label">UPI ID / VPA *</label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => {
                    setUpiId(e.target.value);
                    if (fieldErrors.upiId) {
                      setFieldErrors((prev) => ({ ...prev, upiId: "" }));
                    }
                  }}
                  placeholder="yourname@okhdfcbank"
                  className={`ma-auth-input font-mono tabular-nums ${fieldErrors.upiId ? "!border-accent-rose-400" : ""}`}
                />
                {fieldErrors.upiId && (
                  <p className="ma-auth-error">{fieldErrors.upiId}</p>
                )}
              </div>
            )}

            <div className="flex items-center gap-2 text-[12px] text-fg-tertiary-alt2 px-1">
              <ShieldCheck className="w-4 h-4 text-success-fg-600 shrink-0" />
              <span>256-bit bank-grade encryption · Instant workspace activation</span>
            </div>
          </div>

          {paymentError && (
            <div className="p-3 rounded-[12px] bg-accent-rose-50 border border-accent-rose-200 text-accent-rose-fg-700 text-[13px] font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-accent-rose-fg-500" />
              <span>{paymentError}</span>
            </div>
          )}
        </form>
      )}
    </AuthShell>
  );
}
