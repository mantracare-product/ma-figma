import React from "react";
import { maskAbhaNumber } from "../../../../lib/abdm/compare";
import type { AbhaProfile, OtpChannel, VerifyMethod } from "../../../../lib/abdm/types";

interface AbhaVerifyDetailsStepProps {
  method: Exclude<VerifyMethod, "aadhaar">;
  value: string;
  onChangeValue: (val: string) => void;
  channel: OtpChannel;
  onChangeChannel: (ch: OtpChannel) => void;
  addressMethods: OtpChannel[] | null;
  mobileProfiles: AbhaProfile[];
  selectedMobileProfile: AbhaProfile | null;
  onSelectMobileProfile: (profile: AbhaProfile) => void;
  onSearchAddress: () => void;
  onSearchMobile: () => void;
  searching: boolean;
  inlineError?: string | null;
}

export default function AbhaVerifyDetailsStep({
  method,
  value,
  onChangeValue,
  channel,
  onChangeChannel,
  addressMethods,
  mobileProfiles,
  selectedMobileProfile,
  onSelectMobileProfile,
  onSearchAddress,
  onSearchMobile,
  searching,
  inlineError,
}: AbhaVerifyDetailsStepProps) {
  if (method === "number") {
    return (
      <div className="flex flex-col gap-3.5">
        <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-fg">
          <span>ABHA number</span>
          <input
            type="text"
            value={value}
            onChange={(e) => onChangeValue(e.target.value)}
            placeholder="XX-XXXX-XXXX-XXXX"
            autoFocus
            className="h-[46px] w-full rounded-[14px] border border-line bg-surface px-4 text-sm font-normal text-fg outline-none focus:border-[#155dfc] focus:ring-2 focus:ring-[#155dfc]/15"
          />
        </label>

        <div className="flex flex-col gap-2.5">
          {(
            [
              { id: "aadhaar", label: "OTP to Aadhaar linked mobile" },
              { id: "abha", label: "OTP to ABHA linked mobile" },
            ] as const
          ).map((opt) => (
            <label
              key={opt.id}
              className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl border text-[13px] font-semibold cursor-pointer ${
                channel === opt.id
                  ? "border-[#155dfc] bg-[#eff6ff]/50 text-fg"
                  : "border-line bg-surface text-fg"
              }`}
            >
              <input
                type="radio"
                name="abha-number-channel"
                checked={channel === opt.id}
                onChange={() => onChangeChannel(opt.id)}
                className="accent-[#155dfc]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>
    );
  }

  if (method === "address") {
    const methods = addressMethods ?? [];
    return (
      <div className="flex flex-col gap-3.5">
        <div className="flex gap-2.5 items-end">
          <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-fg flex-1 min-w-0">
            <span>ABHA address</span>
            <input
              type="text"
              value={value}
              onChange={(e) => onChangeValue(e.target.value)}
              placeholder="name@abdm"
              autoFocus
              className="h-[46px] w-full rounded-[14px] border border-line bg-surface px-4 text-sm font-normal text-fg outline-none focus:border-[#155dfc] focus:ring-2 focus:ring-[#155dfc]/15"
            />
          </label>
          <button
            type="button"
            disabled={searching || !value.trim()}
            onClick={onSearchAddress}
            className="h-11 px-6 rounded-full border border-line bg-surface hover:bg-surface-subtle text-[13.5px] font-semibold text-fg cursor-pointer disabled:opacity-50"
          >
            {searching ? "Searching..." : "Search"}
          </button>
        </div>

        {methods.length > 0 && (
          <div className="flex flex-col gap-2.5">
            {methods.map((ch) => (
              <label
                key={ch}
                className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl border text-[13px] font-semibold cursor-pointer ${
                  channel === ch
                    ? "border-[#155dfc] bg-[#eff6ff]/50 text-fg"
                    : "border-line bg-surface text-fg"
                }`}
              >
                <input
                  type="radio"
                  name="abha-address-channel"
                  checked={channel === ch}
                  onChange={() => onChangeChannel(ch)}
                  className="accent-[#155dfc]"
                />
                <span>
                  {ch === "aadhaar"
                    ? "OTP to Aadhaar linked mobile"
                    : "OTP to ABHA linked mobile"}
                </span>
              </label>
            ))}
          </div>
        )}
      </div>
    );
  }

  // method === "mobile"
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex gap-2.5 items-end">
        <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-fg flex-1 min-w-0">
          <span>Mobile number</span>
          <input
            type="tel"
            inputMode="numeric"
            value={value}
            onChange={(e) => onChangeValue(e.target.value.replace(/\D/g, "").slice(0, 10))}
            placeholder="10 digit mobile number"
            autoFocus
            className={`h-[46px] w-full rounded-[14px] border bg-surface px-4 text-sm font-normal text-fg outline-none focus:ring-2 ${
              inlineError
                ? "border-[#dc2626] focus:border-[#dc2626] focus:ring-red-500/15"
                : "border-line focus:border-[#155dfc] focus:ring-[#155dfc]/15"
            }`}
          />
          {inlineError && (
            <span className="text-xs font-medium text-[#b91c1c]">{inlineError}</span>
          )}
        </label>
        <button
          type="button"
          disabled={searching}
          onClick={onSearchMobile}
          className="h-11 px-6 rounded-full border border-line bg-surface hover:bg-surface-subtle text-[13.5px] font-semibold text-fg cursor-pointer disabled:opacity-50"
        >
          {searching ? "Searching..." : "Search"}
        </button>
      </div>

      {mobileProfiles.length > 0 && (
        <div className="flex flex-col gap-2.5">
          {mobileProfiles.map((p) => {
            const selected = selectedMobileProfile?.abhaNumber === p.abhaNumber;
            return (
              <label
                key={p.abhaNumber}
                className={`flex items-center gap-3 px-4 py-3 rounded-2xl border cursor-pointer ${
                  selected
                    ? "border-[#155dfc] bg-[#eff6ff]"
                    : "border-line bg-surface"
                }`}
              >
                <input
                  type="radio"
                  name="abha-mobile-profile"
                  checked={selected}
                  onChange={() => onSelectMobileProfile(p)}
                  className="accent-[#155dfc]"
                />
                <span className="flex flex-col gap-0.5">
                  <b className="text-[13.5px] text-fg">{p.name}</b>
                  <span className="text-[12.5px] text-fg-muted">
                    {maskAbhaNumber(p.abhaNumber)} · {p.abhaAddress}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
