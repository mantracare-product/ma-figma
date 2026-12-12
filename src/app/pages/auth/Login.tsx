import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router";
import { toast } from "sonner";
import { useAuth } from "../../context/AuthContext";
import { useHowItWorks } from "../../context/HowItWorksContext";
import GuestRoute from "../../components/auth/GuestRoute";
import {
  CheckCircle,
  Calendar,
  TrendingUp,
  ArrowRight,
  Zap,
  Share2,
  Eye,
  EyeOff,
} from "lucide-react";
import logo from "@/imports/ma_logo-1.png";
import AuthShell from "./AuthShell";
import { getMiraLine } from "./miraCopy";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const { triggerAutoOpen } = useHowItWorks();

  const isVerifyRoute = location.pathname === "/verify";

  const [email, setEmail] = useState(() => {
    return (
      (location.state as any)?.email ||
      localStorage.getItem("login_email") ||
      ""
    );
  });
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(60);
  const [hasResent, setHasResent] = useState(false);
  const [verifyError, setVerifyError] = useState("");
  const isVerifyingRef = useRef(false);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  // If on /verify without an email, redirect back to /login
  useEffect(() => {
    if (isVerifyRoute && !email) {
      navigate("/login", { replace: true });
    }
  }, [isVerifyRoute, email, navigate]);

  // Countdown timer for OTP resend
  useEffect(() => {
    if (isVerifyRoute && resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer((prev) => prev - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [isVerifyRoute, resendTimer]);

  // Handle direct Login with Email and Password
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      toast.error("Please enter your email address");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      toast.error("Please enter a valid email address");
      return;
    }
    if (!password) {
      toast.error("Please enter your password");
      return;
    }

    setLoading(true);

    const savedOrgs = localStorage.getItem("mantra_organizations_v1");
    if (savedOrgs) {
      try {
        const orgs = JSON.parse(savedOrgs);
        const targetEmail = cleanEmail.toLowerCase();
        const matched = orgs.find((o: any) => (o.email || "").toLowerCase() === targetEmail);
        if (matched && matched.status === "Suspended") {
          setLoading(false);
          toast.error("This organization has been suspended. Please contact support.");
          return;
        }
      } catch { }
    }

    setTimeout(() => {
      login();
      const currentEmail = cleanEmail.toLowerCase();
      const namePart = currentEmail.split("@")[0].replace(/[._-]/g, " ");
      const formattedName =
        namePart.charAt(0).toUpperCase() + namePart.slice(1);

      localStorage.setItem("login_email", currentEmail);
      localStorage.setItem(
        "user_data",
        JSON.stringify({
          name: formattedName || "Admin User",
          email: currentEmail,
          role: localStorage.getItem("user_role") || "SystemAdmin",
        })
      );

      if (localStorage.getItem("pending_onboarding_payment") === "true") {
        setLoading(false);
        navigate("/payment", { replace: true });
        return;
      }

      setLoading(false);
      toast.success("Welcome back to MantraAssist!");
      navigate("/", { replace: true });

      setTimeout(() => {
        triggerAutoOpen();
      }, 500);
    }, 400);
  };

  // Complete verification (from signup) and navigate to Onboarding
  const completeVerification = (code: string) => {
    if (isVerifyingRef.current) return;
    isVerifyingRef.current = true;
    setLoading(true);

    const currentEmail = (email || localStorage.getItem("login_email") || "user@example.com").toLowerCase();

    const savedOrgs = localStorage.getItem("mantra_organizations_v1");
    if (savedOrgs) {
      try {
        const orgs = JSON.parse(savedOrgs);
        const matched = orgs.find((o: any) => (o.email || "").toLowerCase() === currentEmail);
        if (matched && matched.status === "Suspended") {
          setLoading(false);
          isVerifyingRef.current = false;
          toast.error("This organization has been suspended. Please contact support.");
          return;
        }
      } catch { }
    }

    setTimeout(() => {
      login();
      const currentEmail = email || localStorage.getItem("login_email") || "user@example.com";
      const namePart = currentEmail.split("@")[0].replace(/[._-]/g, " ");
      const formattedName =
        namePart.charAt(0).toUpperCase() + namePart.slice(1);

      localStorage.setItem(
        "user_data",
        JSON.stringify({
          name: formattedName || "Admin User",
          email: currentEmail,
          role: localStorage.getItem("user_role") || "SystemAdmin",
        })
      );

      setLoading(false);
      toast.success("Verification successful! Welcome to MantraAssist.");

      const signupWebsite =
        (location.state as any)?.website ||
        localStorage.getItem("signup_website") ||
        "";

      navigate("/onboarding", {
        replace: true,
        state: {
          email: currentEmail,
          name: (location.state as any)?.name || formattedName,
          website: signupWebsite,
        },
      });
    }, 450);
  };

  // Handle OTP input change (manual submission only via Submit button)
  const handleOtpChange = (val: string) => {
    const numericCode = val.replace(/\D/g, "").slice(0, 6);
    setOtp(numericCode);
  };

  // Handle OTP form submission via button or Enter key
  const handleOtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length < 6) {
      setVerifyError("Please enter all six digits from your email.");
      toast.error("Please enter the complete 6-digit verification code");
      return;
    }
    setVerifyError("");
    completeVerification(otp);
  };

  // Handle Resend OTP
  const handleResendOtp = () => {
    if (resendTimer > 0 || loading) return;
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setResendTimer(60);
      setHasResent(true);
      setVerifyError("");
      setOtp("");
      isVerifyingRef.current = false;
      toast.success("A new verification code has been sent to your email");
    }, 500);
  };

  const features = [
    { text: "AI-powered patient support 24/7" },
    { text: "Automated scheduling & reminders" },
    { text: "Seamless healthcare system integration" },
    { text: "Reduce administrative workload" },
  ];

  const content = (
    <div className="min-h-screen flex">
      {/* Left Side - Brand & Features (Dark Slate/Navy Hero) */}
      <div
        className="hidden lg:flex lg:w-1/2 relative overflow-hidden flex-col justify-between p-[56px] min-h-screen"
        style={{
          background:
            "linear-gradient(135deg, #141B24 0%, #1c2736 50%, #2A3A4D 100%)",
        }}
      >
        {/* Very soft radial blue glow behind heading (low opacity, no hard edges) */}
        <div className="absolute top-1/2 -translate-y-1/2 left-8 w-[540px] h-[540px] bg-primary-500-alt/[0.06] rounded-full blur-[140px] pointer-events-none" />

        {/* Faint dot texture at 3 to 4% opacity */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.035]"
          style={{
            backgroundImage: "radial-gradient(rgba(255, 255, 255, 1) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />

        <div className="relative z-10 flex flex-col justify-between w-full h-full">
          {/* Main Content: Logo, Heading & Subtitle block */}
          <div className="my-auto max-w-[520px] w-full flex flex-col items-start">
            {/* MantraAssist Brand Anchor Logo (moved from top-left, height 40px, same white asset, 40px gap to heading) */}
            <img
              src={logo}
              alt="MantraAssist"
              className="h-10 w-auto drop-shadow-md mb-10"
              style={{ filter: "brightness(0) invert(1)" }}
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />

            {/* Heading: about 56px, line-height 1.05, bold, letter-spacing -0.02em, pure white. Keep "Workforce" in brand blue with 2px underline & 6px offset. Gap to subtitle: 24px */}
            <h1
              className="font-bold text-fg-on-emphasis text-[42px] xl:text-[56px] leading-[1.05] tracking-[-0.02em] mb-6 text-left"
              style={{ fontFamily: "Inter, sans-serif" }}
            >
              The AI{" "}
              <span className="text-primary-fg-500-alt underline decoration-2 underline-offset-[6px] decoration-primary-fg-500-alt">
                Workforce
              </span>
              <br />
              for Every Business.
            </h1>

            {/* Subtitle: 18px, line-height 1.6, slate-300 at about 75% opacity, max-width about 460px */}
            <p
              className="text-[18px] leading-[1.6] text-fg-faint/75 max-w-[460px] text-left"
              style={{ fontFamily: "Inter, sans-serif" }}
            >
              From customer conversations to daily operations, MantraAssist automates what slows you down, so you can focus on growth.
            </p>
          </div>

          {/* Footer Links: 13px, muted slate, evenly spaced with small dot separators, aligned to baseline */}
          <div
            className="flex items-center gap-3.5 text-[13px] text-fg-subtle"
            style={{ fontFamily: "Inter, sans-serif" }}
          >
            <button
              type="button"
              className="hover:text-fg-on-emphasis transition-colors cursor-pointer"
            >
              English
            </button>
            <span className="text-fg-on-emphasis/20 text-xs">•</span>
            <button
              type="button"
              className="hover:text-fg-on-emphasis transition-colors cursor-pointer"
            >
              Accessibility
            </button>
            <span className="text-fg-on-emphasis/20 text-xs">•</span>
            <button
              type="button"
              className="hover:text-fg-on-emphasis transition-colors cursor-pointer"
            >
              Privacy
            </button>
          </div>
        </div>
      </div>

      {/* Right Side - Form (Centered horizontally and vertically, max-width 420px, 24px side padding on mobile) */}
      <div className="flex-1 flex items-center justify-center px-6 py-10 lg:p-[56px] bg-gradient-to-br from-surface-subtle to-surface min-h-screen">
        <div className="w-full max-w-[420px] mx-auto">
          {/* Logo for mobile */}
          <div className="lg:hidden mb-8">
            <img
              src={logo}
              alt="MantraAssist"
              className="h-10 w-auto"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          </div>

          {/* Header: Heading about 32px bold, subtitle 15px muted slate. Heading to subtitle: 8px. Subtitle to first label: 32px */}
          <div className="mb-8 text-left">
            <h2
              className="text-[32px] font-bold text-fg-alt tracking-tight leading-tight mb-2 text-left"
              style={{ fontFamily: "Inter, sans-serif" }}
            >
              {isVerifyRoute ? "Verify your account" : "Welcome Back"}
            </h2>
            <p
              className="text-[15px] text-fg-muted leading-normal text-left"
              style={{ fontFamily: "Inter, sans-serif" }}
            >
              {isVerifyRoute ? (
                <>
                  We've sent a 6-digit verification code to{" "}
                  <span className="font-semibold text-fg-alt">
                    {email}
                  </span>
                </>
              ) : (
                "Enter your email and password to access your account"
              )}
            </p>
          </div>

          {/* Main Form */}
          {isVerifyRoute ? (
            /* ── VERIFICATION CODE VIEW (FROM SIGNUP) ── */
            <form onSubmit={handleOtpSubmit}>
              <div>
                <label
                  className="block text-[13px] font-medium text-fg-secondary mb-2 text-left"
                  style={{ fontFamily: "Inter, sans-serif" }}
                >
                  Verification Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otp}
                  onChange={(e) => handleOtpChange(e.target.value)}
                  placeholder="000000"
                  className="w-full h-[52px] border border-line rounded-[12px] text-center text-3xl font-bold font-mono tracking-[0.45em] focus:outline-none focus:ring-2 focus:ring-primary-500-alt/20 focus:border-primary-500-alt transition-all shadow-2xs text-fg-alt bg-surface hover:border-line-strong"
                  style={{ letterSpacing: "0.45em" }}
                  maxLength={6}
                  autoFocus
                />

                <div className="mt-4 flex items-center justify-between text-sm">
                  <button
                    type="button"
                    onClick={() => {
                      setOtp("");
                      isVerifyingRef.current = false;
                      navigate("/signup", {
                        state: {
                          email,
                          name: (location.state as any)?.name,
                          country: (location.state as any)?.country,
                        },
                      });
                    }}
                    className="text-sm font-semibold text-primary-fg-600 hover:text-primary-fg-700 hover:underline cursor-pointer transition-colors"
                    style={{
                      fontFamily: "Inter, sans-serif",
                    }}
                  >
                    Change email
                  </button>

                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={resendTimer > 0 || loading}
                    className={`text-sm font-medium transition-colors ${resendTimer > 0 || loading
                      ? "text-fg-subtle-alt cursor-not-allowed"
                      : "text-primary-fg-600 hover:underline cursor-pointer font-semibold"
                      }`}
                    style={{ fontFamily: "Inter, sans-serif" }}
                  >
                    {resendTimer > 0
                      ? `Resend code in ${resendTimer}s`
                      : "Resend code"}
                  </button>
                </div>
              </div>

              {/* Primary Button: Full width (52px tall, 12px radius, navy) */}
              <div className="mt-7">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-[52px] bg-emphasis-alt5 hover:bg-emphasis active:scale-[0.99] text-fg-on-emphasis text-sm font-semibold rounded-[12px] shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ fontFamily: "Inter, sans-serif" }}
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-line-on-emphasis/30 border-t-line-surface rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>Submit</span>
                      <ArrowRight className="w-4 h-4 text-fg-on-emphasis" />
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            /* ── EMAIL & PASSWORD LOGIN VIEW ── */
            <form onSubmit={handleLoginSubmit}>
              {/* 1. Email Address */}
              <div>
                <label
                  className="block text-[13px] font-medium text-fg-secondary mb-2 text-left"
                  style={{ fontFamily: "Inter, sans-serif" }}
                >
                  Email address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email here"
                  className="w-full h-[48px] px-4 bg-surface border border-line rounded-[12px] text-sm text-fg placeholder:text-fg-subtle focus:outline-none focus:border-primary-500-alt focus:ring-2 focus:ring-primary-500-alt/20 transition-all shadow-2xs hover:border-line-strong"
                  style={{ fontFamily: "Inter, sans-serif" }}
                  autoFocus
                />
              </div>

              {/* 2. Password (20px between fields) */}
              <div className="mt-5">
                <div className="flex items-center justify-between mb-2">
                  <label
                    className="block text-[13px] font-medium text-fg-secondary text-left"
                    style={{ fontFamily: "Inter, sans-serif" }}
                  >
                    Password
                  </label>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password here"
                    className="w-full h-[48px] pl-4 pr-12 bg-surface border border-line rounded-[12px] text-sm text-fg placeholder:text-fg-subtle focus:outline-none focus:border-primary-500-alt focus:ring-2 focus:ring-primary-500-alt/20 transition-all shadow-2xs hover:border-line-strong"
                    style={{ fontFamily: "Inter, sans-serif" }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-fg-subtle hover:text-fg-tertiary transition-colors p-1 cursor-pointer flex items-center justify-center"
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4.5 h-4.5" />
                    ) : (
                      <Eye className="w-4.5 h-4.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Last field to button: 28px. Button to sign-up line: 20px. Centered under button. */}
              <div className="mt-7 flex flex-col items-center">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-[52px] bg-emphasis-alt5 hover:bg-emphasis active:scale-[0.99] text-fg-on-emphasis text-sm font-semibold rounded-[12px] shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ fontFamily: "Inter, sans-serif" }}
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-line-on-emphasis/30 border-t-line-surface rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>Sign in</span>
                      <ArrowRight className="w-4 h-4 text-fg-on-emphasis" />
                    </>
                  )}
                </button>

                <p
                  className="mt-5 text-sm text-fg-muted text-center"
                  style={{ fontFamily: "Inter, sans-serif" }}
                >
                  Don't have an account?{" "}
                  <Link
                    to="/signup"
                    className="text-primary-fg-500-alt hover:text-primary-fg-700 font-semibold hover:underline transition-colors"
                  >
                    Sign up
                  </Link>
                </p>
              </div>
            </form>
          )}

          {/* Mobile Features Preview */}
          <div className="lg:hidden mt-12 pt-8 border-t border-line-alt">
            <h3
              className="text-base font-bold mb-4 text-fg-alt text-left"
              style={{ fontFamily: "Inter, sans-serif", fontWeight: 700 }}
            >
              Why join us?
            </h3>
            <div className="grid grid-cols-1 gap-3">
              {features.slice(0, 4).map((feature, index) => (
                <div key={index} className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-primary-fg-600 flex-shrink-0 mt-0.5" />
                  <span
                    className="text-sm text-fg-secondary-alt"
                    style={{ fontFamily: "Inter, sans-serif" }}
                  >
                    {feature.text}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (isVerifyRoute) {
    const otpDigits = Array.from({ length: 6 }, (_, i) => otp[i] || "");

    const goChangeEmail = () => {
      setOtp("");
      isVerifyingRef.current = false;
      navigate("/signup", {
        state: {
          email,
          name: (location.state as any)?.name,
          country: (location.state as any)?.country,
          source: (location.state as any)?.source,
        },
      });
    };

    const handleBoxChange = (idx: number, raw: string) => {
      if (verifyError) setVerifyError("");
      const cleaned = raw.replace(/\D/g, "");
      if (!cleaned) {
        const next = otpDigits.map((d, i) => (i === idx ? "" : d)).join("");
        handleOtpChange(next);
        return;
      }
      if (cleaned.length > 1) {
        handleOtpChange(cleaned.slice(0, 6));
        const focusIdx = Math.min(5, cleaned.length - 1);
        otpRefs.current[focusIdx]?.focus();
        return;
      }
      const nextArr = [...otpDigits];
      nextArr[idx] = cleaned;
      handleOtpChange(nextArr.join(""));
      if (idx < 5) {
        otpRefs.current[idx + 1]?.focus();
      }
    };

    const handleBoxKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Backspace" && !otpDigits[idx] && idx > 0) {
        otpRefs.current[idx - 1]?.focus();
      } else if (e.key === "ArrowLeft" && idx > 0) {
        otpRefs.current[idx - 1]?.focus();
      } else if (e.key === "ArrowRight" && idx < 5) {
        otpRefs.current[idx + 1]?.focus();
      }
    };

    const verifyGuideLine = getMiraLine("verify", {
      email,
      resent: hasResent,
      errorMessage: verifyError || undefined,
    });

    let isPricingFlowVerify = false;
    try {
      isPricingFlowVerify = Boolean(localStorage.getItem("pricing_flow_selection"));
    } catch { }

    const verifyFooter = (
      <button
        type="submit"
        form="ma-verify-form"
        disabled={loading}
        className="ma-auth-btn-primary"
      >
        {loading ? (
          <div className="w-5 h-5 border-2 border-line-on-emphasis/30 border-t-line-surface rounded-full animate-spin" />
        ) : (
          <span>Submit</span>
        )}
      </button>
    );

    return (
      <AuthShell
        title={verifyGuideLine}
        entrySource={(location.state as any)?.source}
        cardFooter={verifyFooter}
      >
        <form id="ma-verify-form" onSubmit={handleOtpSubmit} className="w-full space-y-5">
          {email && (
            <div>
              <label className="ma-auth-label">Email</label>
              <div className="ma-auth-locked-field">
                <span className="ma-auth-locked-value">{email}</span>
              </div>
            </div>
          )}

          <div>
            <label className="ma-auth-label" htmlFor="otp-box-0">
              Verification Code
            </label>
            <div className="ma-otp-row">
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  id={`otp-box-${idx}`}
                  ref={(el) => {
                    otpRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={idx === 0 ? "one-time-code" : "off"}
                  value={digit}
                  onChange={(e) => handleBoxChange(idx, e.target.value)}
                  onKeyDown={(e) => handleBoxKeyDown(idx, e)}
                  onPaste={(e) => {
                    e.preventDefault();
                    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
                    if (pasted) {
                      handleOtpChange(pasted);
                      otpRefs.current[Math.min(5, pasted.length - 1)]?.focus();
                    }
                  }}
                  maxLength={6}
                  autoFocus={idx === 0}
                  className="ma-otp-box"
                  aria-label={`Digit ${idx + 1}`}
                />
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[14px] text-fg-tertiary-alt2">
              <button
                type="button"
                onClick={goChangeEmail}
                className="text-[14px] text-fg-tertiary-alt2 hover:underline cursor-pointer"
              >
                Wrong email?{" "}
                <span className="font-semibold text-fg">Change email</span>
              </button>

              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resendTimer > 0 || loading}
                className={`text-[14px] ${resendTimer > 0 || loading
                  ? "text-fg-tertiary-alt2 cursor-not-allowed"
                  : "text-fg-tertiary-alt2 hover:underline cursor-pointer"
                  }`}
              >
                {resendTimer > 0 ? (
                  <>
                    Resend code in{" "}
                    <span className="font-semibold text-fg">{resendTimer}s</span>
                  </>
                ) : (
                  <span className="font-semibold text-fg">Resend code</span>
                )}
              </button>
            </div>
          </div>
        </form>
      </AuthShell>
    );
  }

  return <GuestRoute>{content}</GuestRoute>;
}
