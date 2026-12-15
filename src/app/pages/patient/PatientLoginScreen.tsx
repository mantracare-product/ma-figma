import React, { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  Calendar,
  FileText,
  CreditCard,
  TrendingUp,
  ArrowRight,
  ShieldCheck,
  CheckCircle,
  Phone,
  Mail,
  User,
  Sparkles,
  HeartPulse,
  UserPlus,
  Building2,
  AlertCircle,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import {
  getStoredClients,
  saveStoredClients,
  Client,
  findClientsAcrossAllOrgs,
  type CrossOrgClientMatch,
} from "../../../lib/clientsStore";
import { useOrganization, type Organization } from "../../context/OrganizationContext";
import maLogo from "../../../imports/ma_logo-1.png";

export default function PatientLoginScreen() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const paramClientId = searchParams.get("clientId") || searchParams.get("id");
  const paramOrgId = searchParams.get("org");

  const { organizations, activeOrganization, setActiveOrganization } = useOrganization();
  const [clients, setClients] = useState<Client[]>(getStoredClients);

  // Sync clients store
  useEffect(() => {
    setClients(getStoredClients());
  }, []);

  const initialClient = paramClientId ? clients.find((c) => c.id === paramClientId) : null;

  // Step state: "identifier" | "otp" | "choose_org" | "choose_profile" | "register" | "register_otp"
  const [step, setStep] = useState<"identifier" | "otp" | "choose_org" | "choose_profile" | "register" | "register_otp">("identifier");

  // Identifier state
  const [identifier, setIdentifier] = useState(() => (initialClient?.email || initialClient?.phone || ""));
  const [matchedClient, setMatchedClient] = useState<Client | null>(initialClient || null);
  const [crossOrgMatches, setCrossOrgMatches] = useState<CrossOrgClientMatch[]>(() =>
    initialClient
      ? [{ client: initialClient, orgId: paramOrgId || activeOrganization?.id || "demo", orgName: activeOrganization?.name || "Demo Mantra Care" }]
      : []
  );
  const [selectedOrg, setSelectedOrg] = useState<Organization | null>(() => {
    if (paramOrgId) return organizations.find((o) => o.id === paramOrgId) || activeOrganization || organizations[0] || null;
    return null;
  });

  // Registration fields
  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regEmail, setRegEmail] = useState("");

  // OTP State (6 digits)
  const [otpValues, setOtpValues] = useState<string[]>(["", "", "", "", "", ""]);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Helpers
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Focus first OTP input when entering OTP steps
  useEffect(() => {
    if (step === "otp" || step === "register_otp") {
      setOtpValues(["", "", "", "", "", ""]);
      setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 100);
    }
  }, [step]);

  // Step 1: Identifier Submission (searches across ALL organizations)
  const handleIdentifierSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = identifier.trim();
    if (!trimmed) {
      setError("Please enter your phone number or email address");
      return;
    }

    setLoading(true);

    setTimeout(() => {
      setLoading(false);
      const matches = findClientsAcrossAllOrgs(organizations, trimmed);

      if (matches.length > 0) {
        setCrossOrgMatches(matches);
        setMatchedClient(matches[0].client);
        setStep("otp");
      } else {
        setCrossOrgMatches([]);
        setMatchedClient(null);
        // Pre-populate either phone or email in register screen
        if (trimmed.includes("@")) {
          setRegEmail(trimmed);
          setRegPhone("");
        } else {
          setRegPhone(trimmed);
          setRegEmail("");
        }
        setStep("register");
      }
    }, 300);
  };

  // Step 2: Register Form Submission
  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!regName.trim() || regName.trim().length < 2) {
      setError("Please enter your full legal name");
      return;
    }
    if (!regPhone.trim() || regPhone.replace(/\D/g, "").length < 7) {
      setError("Please enter a valid phone number");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!regEmail.trim() || !emailRegex.test(regEmail.trim())) {
      setError("Please enter a valid email address");
      return;
    }

    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setStep("register_otp");
    }, 250);
  };

  // Handle OTP Slot Inputs
  const handleOtpChange = (index: number, val: string) => {
    if (!/^\d*$/.test(val)) return;

    const newValues = [...otpValues];
    newValues[index] = val.slice(-1);
    setOtpValues(newValues);
    setError(null);

    if (val && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otpValues[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;

    const newValues = [...otpValues];
    for (let i = 0; i < 6; i++) {
      newValues[i] = pasted[i] || "";
    }
    setOtpValues(newValues);

    const focusIndex = Math.min(pasted.length, 5);
    otpInputRefs.current[focusIndex]?.focus();
  };

  const matchedOrgs = useMemo(() => {
    const map = new Map<string, { id: string; name: string; accounts: Client[] }>();
    for (const m of crossOrgMatches) {
      if (!map.has(m.orgId)) {
        map.set(m.orgId, { id: m.orgId, name: m.orgName, accounts: [] });
      }
      map.get(m.orgId)!.accounts.push(m.client);
    }
    return Array.from(map.values());
  }, [crossOrgMatches]);

  const accountsInSelectedOrg = useMemo(() => {
    if (!selectedOrg) return crossOrgMatches.map((m) => m.client);
    const group = matchedOrgs.find((o) => o.id === selectedOrg.id);
    return group ? group.accounts : crossOrgMatches.map((m) => m.client);
  }, [crossOrgMatches, matchedOrgs, selectedOrg]);

  // Complete Login
  const completeLogin = (client: Client, orgOverride?: Organization | { id: string; name: string } | null) => {
    const orgToUse = orgOverride || selectedOrg || activeOrganization || organizations[0];
    const fullOrg = orgToUse ? organizations.find((o) => o.id === orgToUse.id) : null;
    if (fullOrg) {
      try {
        setActiveOrganization(fullOrg);
      } catch {}
    }
    sessionStorage.setItem("patient_portal_active_client_id", client.id);
    localStorage.setItem("patient_portal_active_client_id", client.id);
    window.dispatchEvent(new CustomEvent("patient_portal_client_changed", { detail: client.id }));
    toast.success(`Welcome to ${orgToUse?.name || "MantraCare"}, ${client.name}!`);
    navigate(`/patient/${encodeURIComponent(client.id)}`);
  };

  // Handle OTP Verification Submit (Clicking verify moves forward immediately)
  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    setTimeout(() => {
      setLoading(false);

      if (step === "otp") {
        // If user came from a specific org route (?org=...), stay in that org
        if (paramOrgId) {
          const targetGroup = matchedOrgs.find((o) => o.id === paramOrgId) || matchedOrgs[0];
          const targetOrgObj = organizations.find((o) => o.id === (targetGroup?.id || paramOrgId)) || selectedOrg;
          if (targetOrgObj) setSelectedOrg(targetOrgObj);
          const list = targetGroup ? targetGroup.accounts : crossOrgMatches.map((m) => m.client);
          if (list.length > 1) {
            setStep("choose_profile");
            return;
          }
          if (list[0]) {
            completeLogin(list[0], targetOrgObj);
            return;
          }
        }

        // If user has accounts across multiple organizations, ask them to choose the organization first
        if (matchedOrgs.length > 1) {
          setStep("choose_org");
          return;
        }

        // Single organization: welcome into that org, and ask to choose account if > 1
        const singleGroup = matchedOrgs[0];
        const singleOrgObj =
          (singleGroup && organizations.find((o) => o.id === singleGroup.id)) ||
          activeOrganization ||
          organizations[0] ||
          null;
        if (singleOrgObj) setSelectedOrg(singleOrgObj);

        const accounts = singleGroup ? singleGroup.accounts : crossOrgMatches.map((m) => m.client);
        if (accounts.length > 1) {
          setStep("choose_profile");
          return;
        }
        const clientToLogin = accounts[0] || matchedClient || clients[0];
        if (clientToLogin) {
          completeLogin(clientToLogin, singleOrgObj);
        } else {
          setError("Session expired. Please start over.");
          setStep("identifier");
        }
      } else if (step === "register_otp") {
        // Create new patient record
        const newId = `CL-${String(Math.floor(100 + Math.random() * 900))}`;
        const newClient: Client = {
          id: newId,
          name: regName.trim() || "New Patient",
          email: regEmail.trim().toLowerCase() || `${(regName || "patient").toLowerCase().replace(/\s+/g, ".")}@example.com`,
          phone: regPhone.trim() || "5551234567",
          country: "US",
          countryCode: "+1",
          countryFlag: "🇺🇸",
          processes: ["Patient Care Journey", "Client Intake", "Appointment Scheduling"],
          stage: "Client Checked In",
          status: "Active",
          source: "Self Gen",
          lastContact: new Date().toISOString().split("T")[0],
          createdAt: new Date().toISOString(),
          location: "New York, NY",
        };

        const updated = [newClient, ...clients];
        saveStoredClients(updated);
        setClients(updated);

        completeLogin(newClient);
      }
    }, 300);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface relative overflow-hidden">
      {/* ── LEFT COLUMN: Companion Brand & Showcase (50% Width) ── */}
      <div
        className="hidden lg:flex w-full lg:w-1/2 relative overflow-hidden flex-col justify-between"
        style={{
          background: "linear-gradient(135deg, #0F172A 0%, #1E293B 50%, #0F172A 100%)",
        }}
      >
        {/* Subtle Ambient Glow Overlays */}
        <div className="absolute top-0 right-0 w-[450px] h-[450px] bg-primary-500-alt/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-primary-500-alt/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2 pointer-events-none" />

        <div className="relative z-10 flex flex-col justify-between p-8 xl:p-12 2xl:p-14 w-full h-full">
          {/* 1. Logo with Companion Text in Front */}
          <div className="flex items-center gap-2.5">
            <img
              src={maLogo}
              alt="MantraAssist"
              className="h-8 w-auto drop-shadow-md"
              style={{ filter: "brightness(0) invert(1)" }}
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
            <div className="h-4 w-px bg-fg-on-emphasis/25" />
            <span
              className="text-fg-on-emphasis/80 font-bold text-sm tracking-tight"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Companion
            </span>
          </div>

          {/* 2 & 3. Main Content: Headline & Subtext */}
          <div className="my-auto py-6 max-w-2xl">
            <h1
              className="font-bold text-fg-on-emphasis text-3xl sm:text-4xl xl:text-[46px] 2xl:text-[52px] leading-[1.15] tracking-tight mb-4"
              style={{ fontFamily: "Inter, sans-serif", fontWeight: 800 }}
            >
              Your AI Care{" "}
              <span className="text-primary-fg-500-alt underline decoration-2 underline-offset-8 decoration-primary-fg-500-alt">
                Companion
              </span>
              <br />
              for Better Health.
            </h1>

            <p
              className="text-fg-faint-alt3 text-sm sm:text-base leading-relaxed mb-8 max-w-xl"
              style={{ fontFamily: "Inter, sans-serif" }}
            >
              From booking appointments to reviewing lab reports and digital prescriptions, MantraAssist Companion empowers patients with a seamless, 24/7 personalized care experience.
            </p>

            {/* 4. Row of 3 Glass Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 mb-8">
              {/* Card 1 */}
              <div
                className="p-5 rounded-[22px] border border-line-on-emphasis/8 backdrop-blur-md shadow-xl flex flex-col justify-between"
                style={{
                  background: "rgba(255, 255, 255, 0.06)",
                  boxShadow: "0 10px 30px -10px rgba(0,0,0,0.3)",
                }}
              >
                <div>
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3.5 bg-primary-500-alt/15 border border-primary-500-alt/20">
                    <Calendar className="w-4.5 h-4.5 text-primary-fg-500-alt" />
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-primary-fg-500-alt mb-1">
                    APPOINTMENTS
                  </div>
                  <h3
                    className="text-sm font-bold text-fg-on-emphasis mb-1.5"
                    style={{ fontFamily: "Inter, sans-serif" }}
                  >
                    Smart Scheduling
                  </h3>
                  <p
                    className="text-xs text-fg-faint-alt3 leading-relaxed"
                    style={{ fontFamily: "Inter, sans-serif" }}
                  >
                    Book, reschedule, and check in to doctor visits dynamically in real-time.
                  </p>
                </div>
              </div>

              {/* Card 2 */}
              <div
                className="p-5 rounded-[22px] border border-line-on-emphasis/8 backdrop-blur-md shadow-xl flex flex-col justify-between"
                style={{
                  background: "rgba(255, 255, 255, 0.06)",
                  boxShadow: "0 10px 30px -10px rgba(0,0,0,0.3)",
                }}
              >
                <div>
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3.5 bg-primary-500-alt/15 border border-primary-500-alt/20">
                    <FileText className="w-4.5 h-4.5 text-primary-fg-500-alt" />
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-primary-fg-500-alt mb-1">
                    HEALTH RECORDS
                  </div>
                  <h3
                    className="text-sm font-bold text-fg-on-emphasis mb-1.5"
                    style={{ fontFamily: "Inter, sans-serif" }}
                  >
                    Records & Forms
                  </h3>
                  <p
                    className="text-xs text-fg-faint-alt3 leading-relaxed"
                    style={{ fontFamily: "Inter, sans-serif" }}
                  >
                    Access prescriptions, lab results, and pre-visit intake forms with total privacy.
                  </p>
                </div>
              </div>

              {/* Card 3 */}
              <div
                className="p-5 rounded-[22px] border border-line-on-emphasis/8 backdrop-blur-md shadow-xl flex flex-col justify-between"
                style={{
                  background: "rgba(255, 255, 255, 0.06)",
                  boxShadow: "0 10px 30px -10px rgba(0,0,0,0.3)",
                }}
              >
                <div>
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3.5 bg-primary-500-alt/15 border border-primary-500-alt/20">
                    <CreditCard className="w-4.5 h-4.5 text-primary-fg-500-alt" />
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-primary-fg-500-alt mb-1">
                    FINANCIAL
                  </div>
                  <h3
                    className="text-sm font-bold text-fg-on-emphasis mb-1.5"
                    style={{ fontFamily: "Inter, sans-serif" }}
                  >
                    Digital Billing
                  </h3>
                  <p
                    className="text-xs text-fg-faint-alt3 leading-relaxed"
                    style={{ fontFamily: "Inter, sans-serif" }}
                  >
                    View itemized clinic charges, insurance claims, and settle copays instantly.
                  </p>
                </div>
              </div>
            </div>

            {/* 5. Bottom Wide Glass Stats Bar */}
            <div
              className="p-4 px-5 rounded-[20px] border border-line-on-emphasis/8 backdrop-blur-md shadow-xl flex flex-wrap items-center justify-between gap-4"
              style={{
                background: "rgba(255, 255, 255, 0.06)",
                boxShadow: "0 10px 30px -10px rgba(0,0,0,0.3)",
              }}
            >
              <div className="flex items-center gap-4 sm:gap-6 min-w-0">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-primary-500-alt/15 border border-primary-500-alt/20 shrink-0">
                  <TrendingUp className="w-4.5 h-4.5 text-primary-fg-500-alt" />
                </div>

                <div className="flex items-center gap-4 sm:gap-6">
                  <div>
                    <div className="text-[10px] uppercase font-bold tracking-wider text-fg-subtle-alt5">
                      CARE RESPONSE
                    </div>
                    <div className="text-lg font-extrabold text-fg-on-emphasis flex items-center gap-1 leading-tight">
                      &lt; 2 min <span className="text-primary-fg-500-alt text-sm">↑</span>
                    </div>
                  </div>

                  <div className="h-7 w-px bg-fg-on-emphasis/10 shrink-0" />

                  <div>
                    <div className="text-[10px] uppercase font-bold tracking-wider text-fg-subtle-alt5">
                      CLINIC CONNECTIVITY
                    </div>
                    <div className="text-lg font-extrabold text-fg-on-emphasis leading-tight">
                      24/7 <span className="text-xs font-normal text-fg-faint-alt3">AI Assist</span>
                    </div>
                  </div>
                </div>
              </div>

              <div
                className="text-fg-on-emphasis/70 text-xs font-medium flex items-center gap-1.5"
                style={{ fontFamily: "Inter, sans-serif" }}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-success-fg-400" />
                <span>HIPAA Compliant</span>
              </div>
            </div>
          </div>

          {/* 6. Footer Links */}
          <div
            className="flex items-center gap-3 text-xs text-fg-subtle-alt5"
            style={{ fontFamily: "Inter, sans-serif" }}
          >
            <button type="button" className="hover:text-fg-on-emphasis transition-colors cursor-pointer">
              English
            </button>
            <span className="text-fg-on-emphasis/20">•</span>
            <button type="button" className="hover:text-fg-on-emphasis transition-colors cursor-pointer">
              Accessibility
            </button>
            <span className="text-fg-on-emphasis/20">•</span>
            <button type="button" className="hover:text-fg-on-emphasis transition-colors cursor-pointer">
              Privacy & Security
            </button>
          </div>
        </div>
      </div>

      {/* ── RIGHT COLUMN: Clean Authentication Flow (50% Equal Width) ── */}
      <div className="w-full lg:w-1/2 flex flex-col justify-center p-6 sm:p-10 lg:p-12 xl:p-16 bg-gradient-to-br from-surface-subtle to-surface min-h-screen overflow-y-auto">
        {/* Mobile Logo Bar - Clean without organization text */}
        <div className="lg:hidden flex items-center justify-start mb-8 pb-4 border-b border-line-subtle">
          <div className="flex items-center gap-2.5">
            <img src={maLogo} alt="MantraAssist" className="h-6 w-auto object-contain" />
            <div className="h-4 w-px bg-surface-stronger" />
            <span
              className="text-fg-tertiary font-bold text-sm tracking-tight"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Companion
            </span>
          </div>
        </div>

        {/* Center Auth Card */}
        <div className="w-full max-w-md mx-auto my-auto py-4">
          {/* Header */}
          <div className="mb-8">
            <h2
              className="text-3xl sm:text-4xl font-bold mb-2 text-fg-alt tracking-tight"
              style={{ fontFamily: "Inter, sans-serif", fontWeight: 700 }}
            >
              {step === "identifier" && (paramOrgId && selectedOrg?.name ? `Welcome to ${selectedOrg.name}` : "Welcome back")}
              {step === "otp" && "Enter verification code"}
              {step === "choose_org" && "Select your organization"}
              {step === "choose_profile" && `Welcome to ${selectedOrg?.name || "MantraCare"}`}
              {step === "register" && "Create your account"}
              {step === "register_otp" && "Verify your account"}
            </h2>

            <p
              className="text-sm sm:text-base text-fg-tertiary-alt"
              style={{ fontFamily: "Inter, sans-serif", fontWeight: 400 }}
            >
              {step === "identifier" && "Log in with your phone number or email address"}
              {step === "otp" && `We've sent a 6-digit verification code to ${identifier}`}
              {step === "choose_org" && "Your phone number is registered with multiple organizations. Choose one to continue."}
              {step === "choose_profile" && "Multiple accounts are linked to this phone number. Choose which account to sign in."}
              {step === "register" && "Looks like you're new here. Fill in your details to create your patient profile."}
              {step === "register_otp" && `We've sent a 6-digit code to ${regEmail || regPhone}`}
            </p>
          </div>

          {/* Error Notice */}
          {error && (
            <div className="mb-6 p-3.5 rounded-xl bg-danger-50 border border-danger-200 text-xs text-danger-fg-700 flex items-start gap-2.5 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-danger-fg-500 shrink-0 mt-0.5" />
              <p className="leading-relaxed font-medium">{error}</p>
            </div>
          )}

          {/* ── FLOW STEP 1: Email or Phone Number ── */}
          {step === "identifier" && (
            <form onSubmit={handleIdentifierSubmit} className="space-y-6">
              <div>
                <label
                  className="block text-sm font-bold mb-2.5 text-fg-alt"
                  style={{ fontFamily: "Inter, sans-serif", fontWeight: 600 }}
                >
                  Email or Phone Number
                </label>
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. 5551234567 or sarah.j@email.com"
                  className="w-full px-5 py-4 bg-surface border-2 border-line-alt rounded-xl text-base focus:outline-none focus:ring-4 focus:ring-primary-500/20 focus:border-primary-500 transition-all shadow-xs hover:border-line-strong-alt font-medium text-fg"
                  style={{ fontFamily: "Inter, sans-serif" }}
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis font-bold text-base rounded-xl transition-all shadow-md shadow-primary-600/20 active:scale-[0.99] cursor-pointer flex items-center justify-center gap-2 disabled:opacity-70"
                style={{ fontFamily: "Inter, sans-serif" }}
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-line-surface border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Continue</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* ── FLOW STEP 2: Clean OTP Verification (Clicking verify moves forward) ── */}
          {step === "otp" && (
            <form onSubmit={handleVerifyOtp} className="space-y-6">
              <div>
                <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                  {otpValues.map((val, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpInputRefs.current[idx] = el;
                      }}
                      type="text"
                      maxLength={1}
                      value={val}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={handleOtpPaste}
                      className="w-full h-13 sm:h-14 text-center text-xl sm:text-2xl font-bold bg-surface border-2 border-line-alt rounded-xl focus:outline-none focus:ring-4 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-mono text-fg shadow-2xs"
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis font-bold text-base rounded-xl transition-all shadow-md shadow-primary-600/20 active:scale-[0.99] cursor-pointer flex items-center justify-center gap-2 disabled:opacity-70"
                style={{ fontFamily: "Inter, sans-serif" }}
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-line-surface border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Verify & Continue</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* ── FLOW STEP 2A: Choose Organization (When user belongs to multiple orgs) ── */}
          {step === "choose_org" && (
            <div className="space-y-3">
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {matchedOrgs.map((org) => {
                  const orgAccounts = org.accounts;
                  return (
                    <button
                      key={org.id}
                      type="button"
                      onClick={() => {
                        const fullOrg = organizations.find((o) => o.id === org.id);
                        if (fullOrg) {
                          setSelectedOrg(fullOrg);
                          setActiveOrganization(fullOrg);
                        }
                        const freshOrgAccounts = findClientsAcrossAllOrgs(
                          [{ id: org.id, name: org.name }],
                          identifier.trim()
                        ).map((m) => m.client);
                        const finalAccounts =
                          freshOrgAccounts.length >= orgAccounts.length ? freshOrgAccounts : orgAccounts;
                        if (finalAccounts.length > 1) {
                          setStep("choose_profile");
                        } else if (finalAccounts[0]) {
                          completeLogin(finalAccounts[0], fullOrg || org);
                        }
                      }}
                      className="w-full p-4 rounded-xl border border-line-alt bg-surface hover:border-primary-500 hover:bg-primary-50/30 transition-all text-left flex items-center justify-between gap-3 cursor-pointer group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
                          <Building2 className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-sm font-bold text-fg block truncate">{org.name}</span>
                          <span className="text-xs text-fg-muted">
                            {orgAccounts.length} {orgAccounts.length === 1 ? "account" : "accounts"}
                          </span>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-fg-muted group-hover:text-primary-600 shrink-0 transition-transform group-hover:translate-x-0.5" />
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setStep("identifier")}
                className="w-full py-2.5 text-xs font-semibold text-fg-muted hover:text-fg cursor-pointer"
              >
                Use a different phone number
              </button>
            </div>
          )}

          {/* ── FLOW STEP 2B: Choose Profile (Multiple Contacts on Same Phone) ── */}
          {step === "choose_profile" && (
            <div className="space-y-3">
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {accountsInSelectedOrg.map((profile) => {
                  const relation = (profile as any).primaryPhoneRelation;
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      onClick={() => completeLogin(profile)}
                      className="w-full p-4 rounded-xl border border-line-alt bg-surface hover:border-primary-500 hover:bg-primary-50/30 transition-all text-left flex items-center justify-between gap-3 cursor-pointer group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-primary-50 text-primary-600 font-bold text-sm flex items-center justify-center shrink-0">
                          {profile.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-fg truncate">{profile.name}</span>
                            {relation && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/70">
                                {relation}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-fg-muted truncate mt-0.5">
                            {profile.id} {profile.email ? `· ${profile.email}` : ""}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-fg-muted group-hover:text-primary-600 shrink-0 transition-transform group-hover:translate-x-0.5" />
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setStep("identifier")}
                className="w-full py-2.5 text-xs font-semibold text-fg-muted hover:text-fg cursor-pointer"
              >
                Use a different phone number
              </button>
            </div>
          )}

          {/* ── FLOW STEP 3: Register New Patient ── */}
          {step === "register" && (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              {/* Full Name */}
              <div>
                <label
                  className="block text-sm font-bold mb-1.5 text-fg-alt"
                  style={{ fontFamily: "Inter, sans-serif", fontWeight: 600 }}
                >
                  Full Name
                </label>
                <input
                  type="text"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="e.g. Sarah Jenkins"
                  className="w-full px-5 py-3.5 bg-surface border-2 border-line-alt rounded-xl text-sm focus:outline-none focus:ring-4 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium text-fg shadow-2xs"
                  style={{ fontFamily: "Inter, sans-serif" }}
                  autoFocus
                  required
                />
              </div>

              {/* Phone Number */}
              <div>
                <label
                  className="block text-sm font-bold mb-1.5 text-fg-alt"
                  style={{ fontFamily: "Inter, sans-serif", fontWeight: 600 }}
                >
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="+1 (555) 123-4567"
                  className="w-full px-5 py-3.5 bg-surface border-2 border-line-alt rounded-xl text-sm focus:outline-none focus:ring-4 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium text-fg shadow-2xs"
                  style={{ fontFamily: "Inter, sans-serif" }}
                  required
                />
              </div>

              {/* Email Address */}
              <div>
                <label
                  className="block text-sm font-bold mb-1.5 text-fg-alt"
                  style={{ fontFamily: "Inter, sans-serif", fontWeight: 600 }}
                >
                  Email Address
                </label>
                <input
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="sarah@example.com"
                  className="w-full px-5 py-3.5 bg-surface border-2 border-line-alt rounded-xl text-sm focus:outline-none focus:ring-4 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-medium text-fg shadow-2xs"
                  style={{ fontFamily: "Inter, sans-serif" }}
                  required
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis font-bold text-base rounded-xl transition-all shadow-md shadow-primary-600/20 active:scale-[0.99] cursor-pointer flex items-center justify-center gap-2 disabled:opacity-70"
                  style={{ fontFamily: "Inter, sans-serif" }}
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-line-surface border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>Continue</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* ── FLOW STEP 4: Registration OTP Verification (Clean) ── */}
          {step === "register_otp" && (
            <form onSubmit={handleVerifyOtp} className="space-y-6">
              <div>
                <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                  {otpValues.map((val, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpInputRefs.current[idx] = el;
                      }}
                      type="text"
                      maxLength={1}
                      value={val}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={handleOtpPaste}
                      className="w-full h-13 sm:h-14 text-center text-xl sm:text-2xl font-bold bg-surface border-2 border-line-alt rounded-xl focus:outline-none focus:ring-4 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-mono text-fg shadow-2xs"
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 bg-primary-600 hover:bg-primary-700 text-fg-on-emphasis font-bold text-base rounded-xl transition-all shadow-md shadow-primary-600/20 active:scale-[0.99] cursor-pointer flex items-center justify-center gap-2 disabled:opacity-70"
                style={{ fontFamily: "Inter, sans-serif" }}
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-line-surface border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Verify & Complete Registration</span>
                    <Check className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
