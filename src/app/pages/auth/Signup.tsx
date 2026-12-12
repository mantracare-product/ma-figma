import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation, useSearchParams } from "react-router";
import { toast } from "sonner";
import GuestRoute from "../../components/auth/GuestRoute";
import { Eye, EyeOff } from "lucide-react";
import AuthShell from "./AuthShell";
import { getMiraLine } from "./miraCopy";
import { getStoredPlans, type PlanTier } from "../../../lib/plansBillingStore";

export default function Signup() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const prefill = (location.state as any) || {};
  const savedPrefill = (() => {
    try {
      return JSON.parse(localStorage.getItem("signup_prefill_data") || "{}");
    } catch {
      return {};
    }
  })();

  const entrySource =
    searchParams.get("source") ||
    prefill.source ||
    localStorage.getItem("signup_entry_source") ||
    "mantra_assist";

  useEffect(() => {
    if (searchParams.get("source") || prefill.source) {
      localStorage.setItem("signup_entry_source", entrySource);
    }
  }, [searchParams, prefill.source, entrySource]);

  const initialPrefilledEmail =
    searchParams.get("email") || prefill.email || savedPrefill.email || "";

  const [email, setEmail] = useState(initialPrefilledEmail);
  const [isEmailLocked, setIsEmailLocked] = useState(Boolean(initialPrefilledEmail));
  const [website, setWebsite] = useState(prefill.website || savedPrefill.website || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [guideError, setGuideError] = useState("");

  // Handle plan selection from /pricing (Item 7)
  useEffect(() => {
    const categoryParam = searchParams.get("category");
    const tierParam = searchParams.get("tier");
    const cycleParam = searchParams.get("cycle") || "monthly";
    const planIdParam = searchParams.get("planId");
    const industryParam = searchParams.get("industry");

    if (!categoryParam || !tierParam) {
      // If user navigated directly to /signup without pricing params, do not enforce pricing flow
      return;
    }

    const catLower = categoryParam.toLowerCase().trim();
    let normalizedCategory = categoryParam.trim();
    if (catLower.includes("scribe")) normalizedCategory = "AI Scribe";
    else if (catLower.includes("ehr")) normalizedCategory = "EHR";
    else if (catLower.includes("rcm")) normalizedCategory = "RCM";
    else if (catLower === "crm" || catLower.includes("crm")) normalizedCategory = "CRM";
    else if (catLower.includes("reception")) normalizedCategory = "AI Receptionist";

    // Clear stale invite session when entering through public pricing flow
    localStorage.removeItem("active_invite_session");

    const tierLower = tierParam.toLowerCase().trim();
    let normalizedTier: PlanTier = "Starter";
    if (tierLower === "growth") normalizedTier = "Growth";
    else if (tierLower === "scale" || tierLower === "pro" || tierLower === "professional") normalizedTier = "Professional";
    else if (tierLower === "custom" || tierLower === "enterprise") normalizedTier = "Enterprise";
    else if (tierLower === "free") normalizedTier = "Free";
    else if (tierLower === "starter") normalizedTier = "Starter";

    // Validate plan against active plans from admin
    const plans = getStoredPlans();
    const normInd = (industryParam || "").toLowerCase().trim();
    const normCatLower = normalizedCategory.toLowerCase();

    const matchesCategory = (pCatRaw: string) => {
      const pCat = (pCatRaw || "").toLowerCase().trim();
      return (
        pCat === normCatLower ||
        pCat.includes(catLower) ||
        catLower.includes(pCat) ||
        (normCatLower === "ehr" && pCat.includes("ehr")) ||
        (normCatLower === "rcm" && pCat.includes("rcm")) ||
        (normCatLower === "crm" && pCat.includes("crm"))
      );
    };

    const matchesTier = (pTierRaw: string) => {
      const pTier = (pTierRaw || "").toLowerCase().trim();
      return (
        pTier === normalizedTier.toLowerCase() ||
        (normalizedTier === "Professional" && (pTier === "professional" || pTier === "scale")) ||
        (normalizedTier === "Enterprise" && (pTier === "enterprise" || pTier === "custom")) ||
        (normalizedTier === "Growth" && pTier === "growth")
      );
    };

    const matchedById = planIdParam
      ? plans.find((p) => p.id === planIdParam && p.isActive !== false)
      : undefined;

    const matchedByIndustry = normInd
      ? plans.find(
          (p) =>
            p.isActive !== false &&
            (p.industryCategory || p.targetCategory || "").toLowerCase().trim() === normInd &&
            matchesCategory(p.category) &&
            matchesTier(p.tier)
        )
      : undefined;

    const matchedPlan =
      matchedById ||
      matchedByIndustry ||
      plans.find((p) => p.isActive !== false && matchesCategory(p.category) && matchesTier(p.tier));

    const finalPlan =
      matchedPlan ||
      plans.find((p) => p.isActive !== false && matchesCategory(p.category)) ||
      plans[0];

    if (finalPlan) {
      const selection = {
        category: finalPlan.category || normalizedCategory,
        tier: finalPlan.tier,
        cycle: cycleParam === "yearly" ? "yearly" : "monthly",
        planId: finalPlan.id,
        planName: finalPlan.name,
        industryCategory: industryParam || finalPlan.industryCategory || finalPlan.targetCategory || "Healthcare",
        trial: searchParams.get("trial") === "1" && Boolean(finalPlan.trial?.enabled),
      };
      localStorage.setItem("pricing_flow_selection", JSON.stringify(selection));
    } else {
      localStorage.removeItem("pricing_flow_selection");
    }
  }, [searchParams]);

  // Handle organization invite link (?invite=token) -> redirect to dedicated /invite screen
  useEffect(() => {
    const inviteParam = searchParams.get("invite") || searchParams.get("token");
    if (!inviteParam) return;
    navigate(`/invite?token=${inviteParam}`, { replace: true });
  }, [searchParams, navigate]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim() || !emailRegex.test(email.trim())) {
      setGuideError("Please enter a valid organization email address.");
      toast.error("Please enter a valid organization email address");
      return;
    }

    if (!website.trim()) {
      setGuideError("Please enter your organization website.");
      toast.error("Please enter your organization website");
      return;
    }

    if (!password || password.length < 6) {
      setGuideError("Password must be at least 6 characters.");
      toast.error("Password must be at least 6 characters");
      return;
    }

    setGuideError("");
    setLoading(true);

    setTimeout(() => {
      setLoading(false);
      const cleanEmail = email.trim().toLowerCase();

      const cleanWebsite = website.trim();

      // If invited organization, move status to "Onboarding" (Part 2, Item 4)
      const activeInviteRaw = localStorage.getItem("active_invite_session");
      if (activeInviteRaw) {
        try {
          const invite = JSON.parse(activeInviteRaw);
          const rawOrgs = localStorage.getItem("mantra_organizations_v1");
          if (rawOrgs) {
            const orgs = JSON.parse(rawOrgs);
            const updated = orgs.map((o: any) =>
              o.id === invite.orgId || o.inviteToken === invite.token || (o.email && o.email.toLowerCase() === cleanEmail)
                ? { ...o, status: "Onboarding" }
                : o
            );
            localStorage.setItem("mantra_organizations_v1", JSON.stringify(updated));
            window.dispatchEvent(new CustomEvent("mantra_organization_changed"));
          }
        } catch { }
      }

      localStorage.setItem("verify_origin", "signup");
      localStorage.removeItem("onboarding_complete");
      localStorage.removeItem("user_organization");
      sessionStorage.setItem("mantra_just_signed_up", "1");
      Object.keys(sessionStorage).forEach((k) => {
        if (k.startsWith("mantra_nurture_session_")) {
          sessionStorage.removeItem(k);
        }
      });
      localStorage.setItem("login_email", cleanEmail);
      if (cleanWebsite) {
        localStorage.setItem("signup_website", cleanWebsite);
      }
      localStorage.setItem(
        "user_data",
        JSON.stringify({
          email: cleanEmail,
          website: cleanWebsite,
          role: "SystemAdmin",
        })
      );

      toast.success("Verification code sent to your email");
      navigate("/verify", {
        state: {
          email: cleanEmail,
          website: cleanWebsite,
          orgName: prefill.orgName || savedPrefill.orgName,
          name: prefill.name || savedPrefill.name,
          industry: prefill.industry || savedPrefill.industry,
          source: entrySource,
          from: "signup",
        },
      });
    }, 350);
  };

  const guideLine = getMiraLine("signup", {
    entrySource,
    errorMessage: guideError || undefined,
  });

  const isPricingFlowSignup = Boolean(searchParams.get("category") && searchParams.get("tier"));

  const signupFooter = (
    <>
      <button
        type="submit"
        form="ma-signup-form"
        disabled={loading}
        className="ma-auth-btn-primary"
      >
        {loading ? (
          <div className="w-5 h-5 border-2 border-line-on-emphasis/30 border-t-line-surface rounded-full animate-spin" />
        ) : (
          <span>Continue</span>
        )}
      </button>

      <p className="mt-4 text-sm text-fg-tertiary-alt2 text-center">
        Already have an account?{" "}
        <Link
          to="/login"
          className="text-fg font-semibold hover:underline"
        >
          Sign in
        </Link>
      </p>
    </>
  );

  return (
    <GuestRoute>
      <AuthShell
        title={guideLine}
        entrySource={entrySource}
        cardFooter={signupFooter}
      >
        <form id="ma-signup-form" onSubmit={handleSubmit} className="w-full space-y-5">
          <div>
            <label className="ma-auth-label" htmlFor="signup-email">
              Organization email
            </label>
            {isEmailLocked ? (
              <div className="ma-auth-locked-field" aria-label="Organization email">
                <span className="ma-auth-locked-value">{email}</span>
                <button
                  type="button"
                  className="ma-auth-change-btn"
                  onClick={() => setIsEmailLocked(false)}
                >
                  Change
                </button>
              </div>
            ) : (
              <input
                id="signup-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (guideError) setGuideError("");
                }}
                placeholder="e.g. contact@eyemantra.com"
                className="ma-auth-input"
                autoFocus
              />
            )}
          </div>

          <div>
            <label className="ma-auth-label" htmlFor="signup-website">
              Organization website
            </label>
            <input
              id="signup-website"
              type="text"
              value={website}
              onChange={(e) => {
                setWebsite(e.target.value);
                if (guideError) setGuideError("");
              }}
              placeholder="e.g. https://www.eyemantra.com"
              className="ma-auth-input"
            />
          </div>

          <div>
            <label className="ma-auth-label" htmlFor="signup-password">
              Password
            </label>
            <div className="relative">
              <input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (guideError) setGuideError("");
                }}
                placeholder="Enter your password here"
                className="ma-auth-input pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-fg-tertiary-alt2 hover:text-fg transition-colors p-1 cursor-pointer flex items-center justify-center"
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="w-4.5 h-4.5" />
                ) : (
                  <Eye className="w-4.5 h-4.5" />
                )}
              </button>
            </div>
            <p className="ma-auth-helper">Must be at least 6 characters.</p>
          </div>
        </form>
      </AuthShell>
    </GuestRoute>
  );
}
