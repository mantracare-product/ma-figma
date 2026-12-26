import React, { useState } from "react";

interface AbhaAadhaarStepProps {
  value: string;
  onChange: (value: string) => void;
  inlineError?: string | null;
}

export default function AbhaAadhaarStep({
  value,
  onChange,
  inlineError,
}: AbhaAadhaarStepProps) {
  const [focused, setFocused] = useState(false);

  const digits = value.replace(/\D/g, "").slice(0, 12);
  const maskedDisplay =
    digits.length > 4 && !focused
      ? `XXXX XXXX ${digits.slice(-4)}`
      : digits.replace(/(\d{4})(?=\d)/g, "$1 ");

  return (
    <div className="flex flex-col gap-3.5">
      <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-fg">
        <span>Aadhaar number</span>
        <input
          type="text"
          inputMode="numeric"
          value={maskedDisplay}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 12))}
          placeholder="XXXX XXXX XXXX"
          autoComplete="off"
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

      <p className="m-0 text-xs leading-[1.55] text-fg-muted">
        12 digits. The number is masked after entry.
      </p>
    </div>
  );
}
