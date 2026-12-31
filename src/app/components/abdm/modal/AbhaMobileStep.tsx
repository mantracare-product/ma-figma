import React from "react";

interface AbhaMobileStepProps {
  mobile: string;
  onChangeMobile: (value: string) => void;
  inlineError?: string | null;
}

export default function AbhaMobileStep({
  mobile,
  onChangeMobile,
  inlineError,
}: AbhaMobileStepProps) {
  return (
    <div className="flex flex-col gap-3.5">
      <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-fg">
        <span>Communication mobile number</span>
        <input
          type="tel"
          inputMode="numeric"
          value={mobile}
          onChange={(e) => onChangeMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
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

      <div className="bg-[#eff6ff] text-[#1e40af] border border-[#bfdbfe] rounded-[14px] px-4 py-3 text-[12.5px] leading-[1.5]">
        If this is not the Aadhaar linked number, we will send one more OTP to verify it.
      </div>
    </div>
  );
}
