import React, { useEffect, useMemo, useRef, useState } from "react";
import { AtSign, Check, CreditCard, Info, ShieldCheck, Smartphone, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { abdm, type AbdmGateway } from "../../../lib/abdm";
import { useAbdm } from "../../../lib/abdm/useAbdm";
import { getStoredClients } from "../../../lib/clientsStore";
import { AbdmError, type AbhaMethod, type AbhaProfile, type PatientPrefill, type VerifyMethod } from "../../../lib/abdm/types";
import AbhaNoticeBanner from "./modal/AbhaNoticeBanner";
import AbhaStartStep from "./modal/AbhaStartStep";
import AbhaTermsStep from "./modal/AbhaTermsStep";
import AbhaConsentStep from "./modal/AbhaConsentStep";
import AbhaAadhaarStep from "./modal/AbhaAadhaarStep";
import AbhaOtpStep from "./modal/AbhaOtpStep";
import AbhaMobileStep from "./modal/AbhaMobileStep";
import AbhaAddressStep from "./modal/AbhaAddressStep";
import AbhaCreatedStep from "./modal/AbhaCreatedStep";
import AbhaVerifyMethodStep from "./modal/AbhaVerifyMethodStep";
import AbhaVerifyDetailsStep from "./modal/AbhaVerifyDetailsStep";
import AbhaConfirmStep from "./modal/AbhaConfirmStep";
import AbhaLinkedStep from "./modal/AbhaLinkedStep";
import {
  CREATE_PROGRESS_STEPS,
  VERIFY_PROGRESS_STEPS,
  createInitialAbhaState,
  getCreateProgressIndex,
  getVerifyProgressIndex,
  isMidwayStep,
  type AbhaModalErrorState,
  type AbhaModalState,
  type AbhaStepId,
  type SlideDirection,
} from "./modal/abhaMachine";

export interface AbhaModalProps {
  open: boolean;
  onClose: () => void;
  onSkip: (patientName?: string) => void;
  onComplete: (patientPrefill: PatientPrefill) => void;
  onOpenExistingPatient?: (patientId: string) => void;
  initialPatientName?: string;
  existingRecordMobile?: string;
  orgId?: string;
  gateway?: AbdmGateway;
}

export default function AbhaModal({
  open,
  onClose,
  onSkip,
  onComplete,
  onOpenExistingPatient,
  initialPatientName = "",
  existingRecordMobile,
  orgId: orgIdProp,
  gateway = abdm,
}: AbhaModalProps) {
  const { user } = useAuth();
  const abdmState = useAbdm();
  const orgId = orgIdProp ?? abdmState.orgId;
  const staffName = user?.name || "Staff";

  const [state, setState] = useState<AbhaModalState>(() =>
    createInitialAbhaState(initialPatientName)
  );
  const [busy, setBusy] = useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);
  const [mobileUpdateDecision, setMobileUpdateDecision] = useState<"yes" | "no" | null>(null);
  const lastActionRef = useRef<(() => Promise<void>) | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Reset when opened
  useEffect(() => {
    if (!open) return;
    setState(createInitialAbhaState(initialPatientName));
    setBusy(false);
    setConfirmCloseOpen(false);
    setMobileUpdateDecision(null);
    lastActionRef.current = null;
  }, [open, initialPatientName]);

  // 60s OTP resend countdown
  const isOtpStep =
    state.step === "create_otp" ||
    state.step === "create_mobile_otp" ||
    state.step === "verify_otp";

  useEffect(() => {
    if (!open || !isOtpStep || state.cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setState((prev) =>
        prev.cooldownSec > 0 ? { ...prev, cooldownSec: prev.cooldownSec - 1 } : prev
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, isOtpStep, state.cooldownSec]);

  // Focus trap & Escape key
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (confirmCloseOpen) {
          setConfirmCloseOpen(false);
        } else {
          requestClose();
        }
        return;
      }
      if (e.key === "Tab" && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  });

  const go = (step: AbhaStepId, direction: SlideDirection = "forward", patch: Partial<AbhaModalState> = {}) => {
    setState((prev) => ({
      ...prev,
      ...patch,
      step,
      direction,
      error: null,
    }));
  };

  const requestClose = () => {
    if (isMidwayStep(state.step)) {
      setConfirmCloseOpen(true);
      return;
    }
    onClose();
  };

  const mapAbdmError = (err: unknown, context: "aadhaar" | "mobile" | "otp" | "address" | "verify_aadhaar" | "generic"): AbhaModalErrorState => {
    if (err instanceof AbdmError) {
      if (err.kind === "wrong_otp") {
        return { kind: "wrong_otp", message: err.message, requestId: err.requestId };
      }
      if (err.kind === "resend_limit") {
        return { kind: "resend_limit", message: err.message, requestId: err.requestId };
      }
      if (err.kind === "unavailable") {
        return { kind: "unavailable", message: err.message, requestId: err.requestId };
      }
      if (err.kind === "address_taken") {
        return { kind: "address_taken", message: err.message, requestId: err.requestId };
      }
      if (err.kind === "no_abha") {
        return {
          kind: context === "verify_aadhaar" ? "no_abha_aadhaar" : "no_abha_mobile",
          message: err.message,
          requestId: err.requestId,
        };
      }
      if (err.kind === "invalid_input") {
        if (context === "aadhaar" || context === "verify_aadhaar") {
          return { kind: "wrong_aadhaar", message: err.message, requestId: err.requestId };
        }
        if (context === "mobile") {
          return { kind: "wrong_mobile", message: err.message, requestId: err.requestId };
        }
      }
      return { kind: "generic", message: err.message, requestId: err.requestId };
    }
    return { kind: "generic", message: (err as Error)?.message || "Something went wrong." };
  };

  const runAction = async (
    context: "aadhaar" | "mobile" | "otp" | "address" | "verify_aadhaar" | "generic",
    fn: () => Promise<void>
  ) => {
    if (busy) return;
    lastActionRef.current = fn;
    setBusy(true);
    setState((prev) => ({ ...prev, error: null }));
    try {
      await fn();
    } catch (err) {
      setState((prev) => ({ ...prev, error: mapAbdmError(err, context) }));
    } finally {
      setBusy(false);
    }
  };

  const checkAlreadyLinked = async (profile: AbhaProfile): Promise<boolean> => {
    const existingLink = await gateway.findLinkByNumber(orgId, profile.abhaNumber);
    if (!existingLink) return false;
    const stored = getStoredClients().find((c) => c.id === existingLink.patientId);
    go("already_linked", "forward", {
      verifiedProfile: profile,
      linkedPatientRecord: {
        id: existingLink.patientId,
        name: stored?.name || existingLink.profile.name,
        dateOfBirth: (stored as any)?.dateOfBirth || existingLink.profile.dateOfBirth,
        phone: stored?.phone || existingLink.profile.mobile,
      },
    });
    return true;
  };

  const buildPrefill = (profile: AbhaProfile, method: AbhaMethod): PatientPrefill => ({
    name: profile.name,
    phone: profile.mobile ? `+91 ${profile.mobile.replace(/\D/g, "").slice(-10)}` : undefined,
    gender: profile.gender,
    dateOfBirth: profile.dateOfBirth,
    address: profile.address,
    district: profile.district,
    state: profile.state,
    pinCode: profile.pinCode,
    abhaChoice: { profile, method },
    consentId: state.consentId || undefined,
  });

  // Action handlers
  const handleConsentDecline = () =>
    runAction("generic", async () => {
      await gateway.recordConsent(orgId, {
        agreed: false,
        patientName: state.patientName.trim() || "Patient",
        staffName,
        termsAgreed: state.termsAgreed,
        otherDocument: state.consentDeclOtherDoc,
        staffConfirmed: state.consentStaffConfirmed,
        patientAgreed: state.consentPatientConfirmed,
      });
      onSkip(state.patientName.trim() || undefined);
    });

  const handleConsentAgree = () =>
    runAction("generic", async () => {
      const consent = await gateway.recordConsent(orgId, {
        agreed: true,
        patientName: state.patientName.trim() || "Patient",
        staffName,
        termsAgreed: state.termsAgreed,
        otherDocument: state.consentDeclOtherDoc,
        staffConfirmed: state.consentStaffConfirmed,
        patientAgreed: state.consentPatientConfirmed,
      });
      go("create_aadhaar", "forward", { consentId: consent.id });
    });

  const handleSendCreateAadhaarOtp = () =>
    runAction("aadhaar", async () => {
      if (!state.consentId) return;
      const challenge = await gateway.requestEnrolOtp(
        orgId,
        state.consentId,
        state.aadhaarInput
      );
      go("create_otp", "forward", {
        challenge,
        otpDigits: ["", "", "", "", "", ""],
        cooldownSec: 60,
      });
    });

  const handleVerifyCreateOtp = () =>
    runAction("otp", async () => {
      if (!state.challenge) return;
      const otp = state.otpDigits.join("");
      const { profile, isNew } = await gateway.verifyEnrolOtp(
        orgId,
        state.challenge.txnId,
        otp
      );
      const suggestions = await gateway.suggestAddresses(orgId, state.challenge.txnId);
      const linked = await checkAlreadyLinked(profile);
      if (linked) return;
      if (!isNew) {
        const card = await gateway.getCard(orgId, profile);
        setState((prev) => ({
          ...prev,
          step: "create_mobile",
          direction: "forward",
          isNewAccount: false,
          createdProfile: profile,
          commMobile: profile.mobile,
          suggestions,
          chosenAddress: suggestions[0] || "",
          cardImage: card,
          error: {
            kind: "aadhaar_exists",
            message: "This account already exist",
          },
        }));
        return;
      }
      go("create_mobile", "forward", {
        isNewAccount: true,
        createdProfile: profile,
        commMobile: profile.mobile,
        suggestions,
        chosenAddress: suggestions[0] || "",
      });
    });

  const handleContinueMobile = () =>
    runAction("mobile", async () => {
      if (!state.challenge) return;
      const clean = state.commMobile.replace(/\D/g, "");
      if (clean.length !== 10 || !/^[6-9]\d{9}$/.test(clean)) {
        setState((prev) => ({
          ...prev,
          error: { kind: "wrong_mobile", message: "Please enter a valid mobile number." },
        }));
        return;
      }
      const res = await gateway.setEnrolMobile(orgId, state.challenge.txnId, clean);
      if (res.status === "mobile_otp_required") {
        go("create_mobile_otp", "forward", {
          challenge: res.challenge,
          otpDigits: ["", "", "", "", "", ""],
          cooldownSec: 60,
        });
        return;
      }
      const suggestions = await gateway.suggestAddresses(orgId, state.challenge.txnId);
      go("create_address", "forward", {
        createdProfile: res.profile,
        suggestions,
        chosenAddress: suggestions[0] || "",
      });
    });

  const handleVerifyMobileOtp = () =>
    runAction("otp", async () => {
      if (!state.challenge) return;
      const profile = await gateway.verifyEnrolMobileOtp(
        orgId,
        state.challenge.txnId,
        state.otpDigits.join("")
      );
      const suggestions = await gateway.suggestAddresses(orgId, state.challenge.txnId);
      go("create_address", "forward", {
        createdProfile: profile,
        suggestions,
        chosenAddress: suggestions[0] || "",
      });
    });

  const handleCreateAddress = () =>
    runAction("address", async () => {
      if (!state.challenge) return;
      const profile = await gateway.createAddress(
        orgId,
        state.challenge.txnId,
        state.chosenAddress
      );
      const card = await gateway.getCard(orgId, profile);
      go("create_done", "forward", {
        createdProfile: profile,
        cardImage: card,
      });
    });

  const handleSearchAddress = () =>
    runAction("generic", async () => {
      const res = await gateway.searchByAddress(orgId, state.verifyValue);
      setState((prev) => ({
        ...prev,
        addressMethods: res.authMethods,
        verifyChannel: res.authMethods[0] || "aadhaar",
        error: null,
      }));
    });

  const handleSearchMobile = () =>
    runAction("mobile", async () => {
      const profiles = await gateway.searchByMobile(orgId, state.verifyValue);
      setState((prev) => ({
        ...prev,
        mobileProfiles: profiles,
        selectedMobileProfile: profiles[0] || null,
        error: null,
      }));
    });

  const handleSendVerifyOtp = () =>
    runAction(state.verifyMethod === "aadhaar" ? "verify_aadhaar" : state.verifyMethod === "mobile" ? "mobile" : "generic", async () => {
      if (!state.verifyMethod) return;
      let challenge;
      if (state.verifyMethod === "mobile") {
        if (!state.selectedMobileProfile) return;
        challenge = await gateway.requestMobileProfileOtp(
          orgId,
          state.selectedMobileProfile,
          state.verifyChannel
        );
      } else {
        challenge = await gateway.requestVerifyOtp(
          orgId,
          state.verifyMethod,
          state.verifyValue,
          state.verifyChannel
        );
      }
      go("verify_otp", "forward", {
        challenge,
        otpDigits: ["", "", "", "", "", ""],
        cooldownSec: 60,
      });
    });

  const handleVerifyLoginOtp = () =>
    runAction("otp", async () => {
      if (!state.challenge || !state.verifyMethod) return;
      const profiles = await gateway.verifyOtp(
        orgId,
        state.challenge.txnId,
        state.otpDigits.join("")
      );
      const profile = profiles[0];
      const linked = await checkAlreadyLinked(profile);
      if (linked) return;
      const card = await gateway.getCard(orgId, profile);
      go("verify_confirm", "forward", {
        verifiedProfile: profile,
        verifiedMethod: state.verifyMethod,
        cardImage: card,
      });
    });

  const handleResendOtp = () =>
    runAction("otp", async () => {
      if (!state.challenge) return;
      const nextChallenge = await gateway.resendOtp(orgId, state.challenge.txnId);
      setState((prev) => ({
        ...prev,
        challenge: nextChallenge,
        cooldownSec: 60,
        error: null,
      }));
    });

  const handleDownloadCard = () => {
    if (!state.cardImage) return;
    const link = document.createElement("a");
    link.href = state.cardImage.dataUrl;
    link.download = state.cardImage.fileName;
    link.click();
  };

  // Header metadata per step
  const headerMeta = useMemo(() => {
    switch (state.step) {
      case "start":
        return {
          title: "Add patient",
          subtitle: "ABHA is optional. Care is never refused without it.",
          icon: <ShieldCheck className="w-6 h-6" />,
        };
      case "create_terms":
        return {
          title: "Terms and Conditions",
          subtitle: "Read this with the patient before taking Aadhaar.",
          icon: <ShieldCheck className="w-6 h-6" />,
        };
      case "create_consent":
        return {
          title: "Patient consent",
          subtitle: "I hereby declare that:",
          icon: <ShieldCheck className="w-6 h-6" />,
        };
      case "create_aadhaar":
        return {
          title: "Enter Aadhaar number",
          subtitle: "Used only for this request. MantraAssist does not save it.",
          icon: <CreditCard className="w-6 h-6" />,
        };
      case "create_otp":
      case "create_mobile_otp":
      case "verify_otp":
        return {
          title: "Enter OTP",
          subtitle: `OTP sent to Aadhaar linked mobile number ending with ${
            state.challenge?.maskedMobile || "******1234"
          }`,
          icon: <Smartphone className="w-6 h-6" />,
        };
      case "create_mobile":
        return {
          title: "Mobile for ABHA",
          subtitle: "This number appears on the ABHA card and profile.",
          icon: <Smartphone className="w-6 h-6" />,
        };
      case "create_address":
        return {
          title: "Choose ABHA address",
          subtitle: "An easy name the patient can remember.",
          icon: <AtSign className="w-6 h-6" />,
        };
      case "create_done":
        return {
          title: "ABHA created",
          subtitle: "The details are ready to fill the patient form.",
          icon: <Check className="w-6 h-6" />,
        };
      case "verify_method":
        return {
          title: "Verify existing ABHA",
          subtitle: "How would the patient like to verify?",
          icon: <CreditCard className="w-6 h-6" />,
        };
      case "verify_number":
        return {
          title: "ABHA number",
          subtitle: "Enter the 14 digit number and choose where to send the OTP.",
          icon: <CreditCard className="w-6 h-6" />,
        };
      case "verify_address":
        return {
          title: "ABHA address",
          subtitle: "Search first. Only the methods ABDM returns are shown.",
          icon: <AtSign className="w-6 h-6" />,
        };
      case "verify_mobile":
        return {
          title: "Find ABHA by mobile",
          subtitle: "Choose the patient’s profile. No OTP is sent before this.",
          icon: <Smartphone className="w-6 h-6" />,
        };
      case "verify_aadhaar":
        return {
          title: "Aadhaar number",
          subtitle: "Used only for this request. MantraAssist does not save it.",
          icon: <ShieldCheck className="w-6 h-6" />,
        };
      case "verify_confirm":
        return {
          title: "ABHA verified",
          subtitle: "Check that this is the person at the desk.",
          icon: <Check className="w-6 h-6" />,
        };
      case "already_linked":
        return {
          title: "Patient already registered",
          subtitle: "This ABHA profile is already linked to HMIS Beneficiary ID.",
          icon: <Info className="w-6 h-6" />,
        };
    }
  }, [state.step, state.challenge?.maskedMobile]);

  if (!open) return null;

  const createIdx = getCreateProgressIndex(state.step);
  const verifyIdx = getVerifyProgressIndex(state.step);
  const progressSteps = createIdx !== null ? CREATE_PROGRESS_STEPS : verifyIdx !== null ? VERIFY_PROGRESS_STEPS : null;
  const activeProgressIdx = createIdx ?? verifyIdx;

  const canAgreeConsent =
    state.consentDeclAadhaar &&
    state.consentDeclLegacy &&
    state.consentDeclShare &&
    state.consentDeclAnon &&
    state.consentStaffConfirmed &&
    state.consentPatientConfirmed;

  const otpReady = state.otpDigits.join("").length === 6;

  return (
    <div
      className="fixed inset-0 z-[10005] bg-slate-900/55 flex items-center justify-center md:p-4"
      onClick={requestClose}
    >
      <style>{`
        @keyframes abhaSlideForward {
          from { opacity: 0; transform: translateX(28px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes abhaSlideBack {
          from { opacity: 0; transform: translateX(-28px); }
          to { opacity: 1; transform: translateX(0); }
        }
        .abha-slide-forward { animation: abhaSlideForward 320ms ease-out; }
        .abha-slide-back { animation: abhaSlideBack 320ms ease-out; }
        @media (prefers-reduced-motion: reduce) {
          .abha-slide-forward, .abha-slide-back { animation: none; }
        }
      `}</style>

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={headerMeta.title}
        onClick={(e) => e.stopPropagation()}
        className="w-full h-full md:w-[560px] md:h-auto md:max-w-[95vw] md:max-h-[85vh] flex flex-col bg-surface md:rounded-3xl shadow-2xl overflow-hidden text-fg"
        style={{ fontFamily: "'DM Sans', sans-serif" }}
      >
        {/* Fixed Header */}
        <header className="flex items-center gap-3.5 px-6 pt-5 pb-3.5 shrink-0">
          <span className="w-[46px] h-[46px] shrink-0 rounded-[15px] bg-[#eff6ff] text-[#155dfc] flex items-center justify-center">
            {headerMeta.icon}
          </span>
          <div className="flex-1 min-w-0">
            <h2
              className="m-0 text-[19px] font-semibold text-fg leading-snug"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              {headerMeta.title}
            </h2>
            <p className="m-0 text-[12.5px] leading-[1.55] text-fg-muted">
              {headerMeta.subtitle}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={requestClose}
            className="w-9 h-9 rounded-full bg-surface-muted hover:bg-surface-subtle text-fg-muted flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Progress Bar */}
        {progressSteps && activeProgressIdx !== null && (
          <div className="px-7 pb-1.5 shrink-0">
            <div className="flex gap-2">
              {progressSteps.map((label, idx) => (
                <div key={label} className="flex-1 flex flex-col gap-1.5">
                  <div
                    className={`h-1 rounded-sm ${
                      idx <= activeProgressIdx ? "bg-[#155dfc]" : "bg-slate-200"
                    }`}
                  />
                  <span
                    className={`text-[11.5px] font-semibold ${
                      idx === activeProgressIdx ? "text-fg" : "text-fg-muted"
                    }`}
                  >
                    {label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Confirm close midway */}
        {confirmCloseOpen && (
          <div className="mx-7 my-2 p-3.5 rounded-2xl border border-amber-200 bg-amber-50 text-amber-900 flex items-center justify-between gap-3 flex-wrap shrink-0">
            <span className="text-xs font-medium">
              Close ABHA verification? Unsaved progress in this popup will be lost.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmCloseOpen(false)}
                className="h-8 px-3 rounded-full bg-white border border-amber-300 text-xs font-semibold cursor-pointer"
              >
                Keep going
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmCloseOpen(false);
                  onClose();
                }}
                className="h-8 px-3 rounded-full bg-amber-900 text-white text-xs font-semibold cursor-pointer"
              >
                Discard &amp; close
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Body with directional slide */}
        <div
          key={state.step}
          className={`flex-1 min-h-0 overflow-y-auto px-7 pt-3.5 pb-5 flex flex-col gap-3.5 ${
            state.direction === "forward" ? "abha-slide-forward" : "abha-slide-back"
          }`}
        >
          <AbhaNoticeBanner
            error={state.error}
            onRetry={() => lastActionRef.current && lastActionRef.current()}
            onWithoutAbha={() => onSkip(state.patientName.trim() || undefined)}
            onCreateAbha={() => go("create_terms", "forward")}
            onUseExistingAddress={() => go("verify_method", "forward")}
            onContinueExistingAccount={() => go("create_address", "forward")}
            onClose={onClose}
          />

          {state.step === "start" && (
            <AbhaStartStep
              patientName={state.patientName}
              onPatientNameChange={(name) =>
                setState((prev) => ({ ...prev, patientName: name }))
              }
              onStartCreate={() => go("create_terms", "forward")}
              onStartVerify={() => go("verify_method", "forward")}
            />
          )}

          {state.step === "create_terms" && (
            <AbhaTermsStep
              agreed={state.termsAgreed}
              onChangeAgreed={(agreed) =>
                setState((prev) => ({ ...prev, termsAgreed: agreed }))
              }
            />
          )}

          {state.step === "create_consent" && (
            <AbhaConsentStep
              staffName={staffName}
              patientName={state.patientName}
              declAadhaar={state.consentDeclAadhaar}
              declOtherDoc={state.consentDeclOtherDoc}
              declLegacy={state.consentDeclLegacy}
              declShare={state.consentDeclShare}
              declAnon={state.consentDeclAnon}
              staffConfirmed={state.consentStaffConfirmed}
              patientConfirmed={state.consentPatientConfirmed}
              onChange={(field, value) =>
                setState((prev) => ({ ...prev, [field]: value }))
              }
            />
          )}

          {(state.step === "create_aadhaar" || state.step === "verify_aadhaar") && (
            <AbhaAadhaarStep
              value={state.step === "create_aadhaar" ? state.aadhaarInput : state.verifyValue}
              onChange={(v) =>
                setState((prev) => ({
                  ...prev,
                  ...(prev.step === "create_aadhaar"
                    ? { aadhaarInput: v }
                    : { verifyValue: v }),
                  error: prev.error?.kind === "wrong_aadhaar" ? null : prev.error,
                }))
              }
              inlineError={
                state.error?.kind === "wrong_aadhaar" ? state.error.message : null
              }
            />
          )}

          {(state.step === "create_otp" ||
            state.step === "create_mobile_otp" ||
            state.step === "verify_otp") && (
            <AbhaOtpStep
              digits={state.otpDigits}
              onChangeDigits={(otpDigits) =>
                setState((prev) => ({ ...prev, otpDigits }))
              }
              cooldownSec={state.cooldownSec}
              resendsUsed={state.challenge?.resendsUsed ?? 0}
              busy={busy}
              onResend={handleResendOtp}
            />
          )}

          {state.step === "create_mobile" && (
            <AbhaMobileStep
              mobile={state.commMobile}
              onChangeMobile={(commMobile) =>
                setState((prev) => ({
                  ...prev,
                  commMobile,
                  error: prev.error?.kind === "wrong_mobile" ? null : prev.error,
                }))
              }
              inlineError={
                state.error?.kind === "wrong_mobile" ? state.error.message : null
              }
            />
          )}

          {state.step === "create_address" && (
            <AbhaAddressStep
              suggestions={state.suggestions}
              value={state.chosenAddress}
              onChange={(chosenAddress) =>
                setState((prev) => ({ ...prev, chosenAddress }))
              }
            />
          )}

          {state.step === "create_done" && state.createdProfile && (
            <AbhaCreatedStep
              profile={state.createdProfile}
              cardImage={state.cardImage}
            />
          )}

          {state.step === "verify_method" && (
            <AbhaVerifyMethodStep
              onSelect={(method: VerifyMethod) => {
                const nextStep: AbhaStepId =
                  method === "number"
                    ? "verify_number"
                    : method === "address"
                    ? "verify_address"
                    : method === "mobile"
                    ? "verify_mobile"
                    : "verify_aadhaar";
                go(nextStep, "forward", {
                  verifyMethod: method,
                  verifyValue: "",
                  verifyChannel: "aadhaar",
                  addressMethods: null,
                  mobileProfiles: [],
                  selectedMobileProfile: null,
                });
              }}
            />
          )}

          {(state.step === "verify_number" ||
            state.step === "verify_address" ||
            state.step === "verify_mobile") && (
            <AbhaVerifyDetailsStep
              method={
                state.step === "verify_number"
                  ? "number"
                  : state.step === "verify_address"
                  ? "address"
                  : "mobile"
              }
              value={state.verifyValue}
              onChangeValue={(verifyValue) =>
                setState((prev) => ({
                  ...prev,
                  verifyValue,
                  error: prev.error?.kind === "wrong_mobile" ? null : prev.error,
                }))
              }
              channel={state.verifyChannel}
              onChangeChannel={(verifyChannel) =>
                setState((prev) => ({ ...prev, verifyChannel }))
              }
              addressMethods={state.addressMethods}
              mobileProfiles={state.mobileProfiles}
              selectedMobileProfile={state.selectedMobileProfile}
              onSelectMobileProfile={(selectedMobileProfile) =>
                setState((prev) => ({ ...prev, selectedMobileProfile }))
              }
              onSearchAddress={handleSearchAddress}
              onSearchMobile={handleSearchMobile}
              searching={busy}
              inlineError={
                state.error?.kind === "wrong_mobile" ? state.error.message : null
              }
            />
          )}

          {state.step === "verify_confirm" &&
            state.verifiedProfile &&
            state.verifiedMethod && (
              <AbhaConfirmStep
                profile={state.verifiedProfile}
                method={state.verifiedMethod}
                existingRecordMobile={existingRecordMobile}
                updateAbhaMobileDecision={mobileUpdateDecision}
                onDecideMobileUpdate={setMobileUpdateDecision}
              />
            )}

          {state.step === "already_linked" &&
            state.verifiedProfile &&
            state.linkedPatientRecord && (
              <AbhaLinkedStep
                abhaProfile={state.verifiedProfile}
                existingRecord={state.linkedPatientRecord}
              />
            )}
        </div>

        {/* Fixed Footer */}
        <footer className="flex items-center justify-between gap-3 px-7 py-4 border-t border-line bg-surface-subtle/60 shrink-0">
          {state.step === "start" && (
            <>
              <span />
              <button
                type="button"
                onClick={() => onSkip(state.patientName.trim() || undefined)}
                className="h-11 px-6 rounded-full border border-line bg-surface hover:bg-surface-subtle text-[13.5px] font-semibold text-fg cursor-pointer"
              >
                Continue without ABHA
              </button>
            </>
          )}

          {state.step === "create_terms" && (
            <>
              <button
                type="button"
                onClick={() => go("start", "back")}
                className="h-11 px-6 rounded-full text-[13.5px] font-semibold text-fg-muted hover:text-fg cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={!state.termsAgreed || busy}
                onClick={() => go("create_consent", "forward")}
                className="h-11 px-6 rounded-full bg-[#155dfc] hover:bg-[#1447e6] text-white text-[13.5px] font-semibold shadow-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </>
          )}

          {state.step === "create_consent" && (
            <>
              <button
                type="button"
                onClick={() => go("create_terms", "back")}
                className="h-11 px-6 rounded-full text-[13.5px] font-semibold text-fg-muted hover:text-fg cursor-pointer"
              >
                Back
              </button>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleConsentDecline}
                  className="h-11 px-6 rounded-full border border-line bg-surface hover:bg-surface-subtle text-[13.5px] font-semibold text-fg cursor-pointer disabled:opacity-45"
                >
                  Patient declines
                </button>
                <button
                  type="button"
                  disabled={!canAgreeConsent || busy}
                  onClick={handleConsentAgree}
                  className="h-11 px-6 rounded-full bg-[#155dfc] hover:bg-[#1447e6] text-white text-[13.5px] font-semibold shadow-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {busy ? "Saving..." : "I agree"}
                </button>
              </div>
            </>
          )}

          {state.step === "create_aadhaar" && (
            <>
              <button
                type="button"
                onClick={() => go("create_consent", "back")}
                className="h-11 px-6 rounded-full text-[13.5px] font-semibold text-fg-muted hover:text-fg cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={busy || !state.aadhaarInput.trim()}
                onClick={handleSendCreateAadhaarOtp}
                className="h-11 px-6 rounded-full bg-[#155dfc] hover:bg-[#1447e6] text-white text-[13.5px] font-semibold shadow-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {busy ? "Sending..." : "Send OTP"}
              </button>
            </>
          )}

          {state.step === "create_otp" && (
            <>
              <button
                type="button"
                onClick={() => go("create_aadhaar", "back")}
                className="h-11 px-6 rounded-full text-[13.5px] font-semibold text-fg-muted hover:text-fg cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={busy || !otpReady}
                onClick={handleVerifyCreateOtp}
                className="h-11 px-6 rounded-full bg-[#155dfc] hover:bg-[#1447e6] text-white text-[13.5px] font-semibold shadow-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {busy ? "Verifying..." : "Verify"}
              </button>
            </>
          )}

          {state.step === "create_mobile" && (
            <>
              <button
                type="button"
                onClick={() => go("create_otp", "back")}
                className="h-11 px-6 rounded-full text-[13.5px] font-semibold text-fg-muted hover:text-fg cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={busy || !state.commMobile.trim()}
                onClick={handleContinueMobile}
                className="h-11 px-6 rounded-full bg-[#155dfc] hover:bg-[#1447e6] text-white text-[13.5px] font-semibold shadow-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {busy ? "Checking..." : "Continue"}
              </button>
            </>
          )}

          {state.step === "create_mobile_otp" && (
            <>
              <button
                type="button"
                onClick={() => go("create_mobile", "back")}
                className="h-11 px-6 rounded-full text-[13.5px] font-semibold text-fg-muted hover:text-fg cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={busy || !otpReady}
                onClick={handleVerifyMobileOtp}
                className="h-11 px-6 rounded-full bg-[#155dfc] hover:bg-[#1447e6] text-white text-[13.5px] font-semibold shadow-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {busy ? "Verifying..." : "Verify"}
              </button>
            </>
          )}

          {state.step === "create_address" && (
            <>
              <button
                type="button"
                onClick={() => go("create_mobile", "back")}
                className="h-11 px-6 rounded-full text-[13.5px] font-semibold text-fg-muted hover:text-fg cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={busy || !state.chosenAddress.trim()}
                onClick={handleCreateAddress}
                className="h-11 px-6 rounded-full bg-[#155dfc] hover:bg-[#1447e6] text-white text-[13.5px] font-semibold shadow-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {busy ? "Creating..." : "Create ABHA address"}
              </button>
            </>
          )}

          {state.step === "create_done" && state.createdProfile && (
            <>
              <button
                type="button"
                disabled={!state.cardImage}
                onClick={handleDownloadCard}
                className="h-11 px-6 rounded-full border border-line bg-surface hover:bg-surface-subtle text-[13.5px] font-semibold text-fg cursor-pointer disabled:opacity-45"
              >
                Download ABHA card
              </button>
              <button
                type="button"
                onClick={() =>
                  onComplete(buildPrefill(state.createdProfile!, "aadhaar_enrolment"))
                }
                className="h-11 px-6 rounded-full bg-[#155dfc] hover:bg-[#1447e6] text-white text-[13.5px] font-semibold shadow-sm cursor-pointer"
              >
                Continue to patient form
              </button>
            </>
          )}

          {state.step === "verify_method" && (
            <>
              <button
                type="button"
                onClick={() => go("start", "back")}
                className="h-11 px-6 rounded-full text-[13.5px] font-semibold text-fg-muted hover:text-fg cursor-pointer"
              >
                Back
              </button>
              <span />
            </>
          )}

          {(state.step === "verify_number" ||
            state.step === "verify_address" ||
            state.step === "verify_mobile" ||
            state.step === "verify_aadhaar") && (
            <>
              <button
                type="button"
                onClick={() => go("verify_method", "back")}
                className="h-11 px-6 rounded-full text-[13.5px] font-semibold text-fg-muted hover:text-fg cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={
                  busy ||
                  !state.verifyValue.trim() ||
                  (state.step === "verify_address" && !state.addressMethods?.length) ||
                  (state.step === "verify_mobile" && !state.selectedMobileProfile)
                }
                onClick={handleSendVerifyOtp}
                className="h-11 px-6 rounded-full bg-[#155dfc] hover:bg-[#1447e6] text-white text-[13.5px] font-semibold shadow-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {busy ? "Sending..." : "Send OTP"}
              </button>
            </>
          )}

          {state.step === "verify_otp" && (
            <>
              <button
                type="button"
                onClick={() => go("verify_method", "back")}
                className="h-11 px-6 rounded-full text-[13.5px] font-semibold text-fg-muted hover:text-fg cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={busy || !otpReady}
                onClick={handleVerifyLoginOtp}
                className="h-11 px-6 rounded-full bg-[#155dfc] hover:bg-[#1447e6] text-white text-[13.5px] font-semibold shadow-sm cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {busy ? "Verifying..." : "Verify"}
              </button>
            </>
          )}

          {state.step === "verify_confirm" &&
            state.verifiedProfile &&
            state.verifiedMethod && (
              <>
                <button
                  type="button"
                  disabled={!state.cardImage}
                  onClick={handleDownloadCard}
                  className="h-11 px-6 rounded-full border border-line bg-surface hover:bg-surface-subtle text-[13.5px] font-semibold text-fg cursor-pointer disabled:opacity-45"
                >
                  Download ABHA card
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onComplete(buildPrefill(state.verifiedProfile!, state.verifiedMethod!))
                  }
                  className="h-11 px-6 rounded-full bg-[#155dfc] hover:bg-[#1447e6] text-white text-[13.5px] font-semibold shadow-sm cursor-pointer"
                >
                  Use these details
                </button>
              </>
            )}

          {state.step === "already_linked" && state.linkedPatientRecord && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="h-11 px-6 rounded-full text-[13.5px] font-semibold text-fg-muted hover:text-fg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const pid = state.linkedPatientRecord!.id;
                  onClose();
                  onOpenExistingPatient?.(pid);
                }}
                className="h-11 px-6 rounded-full bg-[#155dfc] hover:bg-[#1447e6] text-white text-[13.5px] font-semibold shadow-sm cursor-pointer"
              >
                Open existing patient
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
