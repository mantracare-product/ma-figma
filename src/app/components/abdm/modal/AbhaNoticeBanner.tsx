import React from "react";
import type { AbhaModalErrorState } from "./abhaMachine";

interface AbhaNoticeBannerProps {
  error: AbhaModalErrorState | null;
  onRetry?: () => void;
  onWithoutAbha?: () => void;
  onCreateAbha?: () => void;
  onUseExistingAddress?: () => void;
  onContinueExistingAccount?: () => void;
  onClose?: () => void;
}

export default function AbhaNoticeBanner({
  error,
  onRetry,
  onWithoutAbha,
  onCreateAbha,
  onUseExistingAddress,
  onContinueExistingAccount,
  onClose,
}: AbhaNoticeBannerProps) {
  if (!error) return null;

  // Inline field errors are rendered under the input directly
  if (error.kind === "wrong_aadhaar" || error.kind === "wrong_mobile") {
    return null;
  }

  const isInfo = error.kind === "aadhaar_exists";
  const isWarning =
    error.kind === "no_abha_mobile" ||
    error.kind === "no_abha_aadhaar" ||
    error.kind === "address_taken" ||
    error.kind === "unavailable";

  const toneClass = isInfo
    ? "bg-blue-50 text-blue-800 border-blue-200"
    : isWarning
    ? "bg-amber-50 text-amber-900 border-amber-200"
    : "bg-red-50 text-red-900 border-red-200";

  return (
    <div
      role={isInfo ? "status" : "alert"}
      className={`border rounded-[14px] px-4 py-3 text-[12.5px] leading-relaxed space-y-2 ${toneClass}`}
    >
      <p className="m-0 font-medium">{error.message}</p>

      {error.kind === "wrong_otp" && (
        <p className="m-0 text-xs text-slate-600">
          Same screen, same request. Patient enters OTP again.
        </p>
      )}

      {error.kind === "aadhaar_exists" && (
        <p className="m-0 text-xs text-slate-600">
          Not an error. Show the profile and card, then continue to ABHA address.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        {error.kind === "resend_limit" && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-full bg-white text-slate-900 border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50"
          >
            Close
          </button>
        )}

        {(error.kind === "no_abha_mobile" || error.kind === "no_abha_aadhaar") &&
          onCreateAbha && (
            <button
              type="button"
              onClick={onCreateAbha}
              className="h-8 px-4 rounded-full bg-[#155dfc] text-white text-xs font-semibold cursor-pointer hover:bg-[#1447e6]"
            >
              Create ABHA
            </button>
          )}

        {error.kind === "address_taken" && (
          <>
            {onUseExistingAddress && (
              <button
                type="button"
                onClick={onUseExistingAddress}
                className="h-8 px-4 rounded-full bg-white text-slate-900 border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50"
              >
                Use existing
              </button>
            )}
            {onCreateAbha && (
              <button
                type="button"
                onClick={onCreateAbha}
                className="h-8 px-4 rounded-full bg-[#155dfc] text-white text-xs font-semibold cursor-pointer hover:bg-[#1447e6]"
              >
                Create new
              </button>
            )}
          </>
        )}

        {error.kind === "aadhaar_exists" && onContinueExistingAccount && (
          <button
            type="button"
            onClick={onContinueExistingAccount}
            className="h-8 px-4 rounded-full bg-[#155dfc] text-white text-xs font-semibold cursor-pointer hover:bg-[#1447e6]"
          >
            Continue
          </button>
        )}

        {error.kind === "unavailable" && (
          <>
            {onWithoutAbha && (
              <button
                type="button"
                onClick={onWithoutAbha}
                className="h-8 px-4 rounded-full bg-white text-slate-900 border border-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-50"
              >
                Without ABHA
              </button>
            )}
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="h-8 px-4 rounded-full bg-[#155dfc] text-white text-xs font-semibold cursor-pointer hover:bg-[#1447e6]"
              >
                Retry
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
