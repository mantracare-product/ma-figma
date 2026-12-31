import React from "react";
import { Check, X } from "lucide-react";

interface AbhaAddressStepProps {
  suggestions: string[];
  value: string;
  onChange: (value: string) => void;
}

export default function AbhaAddressStep({
  suggestions,
  value,
  onChange,
}: AbhaAddressStepProps) {
  const localPart = value.trim().toLowerCase().replace(/@abdm$/, "");
  const hasDomain = value.trim().toLowerCase().endsWith("@abdm");
  const lenOk = localPart.length >= 8 && localPart.length <= 18 && hasDomain;
  const charsOk = /^[a-z0-9._]+$/.test(localPart);
  const dotCount = (localPart.match(/\./g) || []).length;
  const underCount = (localPart.match(/_/g) || []).length;
  const punctCountOk = dotCount <= 1 && underCount <= 1;
  const edgeOk =
    localPart.length > 0 &&
    !/^[._]/.test(localPart) &&
    !/[._]$/.test(localPart);

  const rules = [
    { label: "8 to 18 characters with @abdm", ok: lenOk },
    { label: "Letters and numbers", ok: charsOk },
    { label: "Up to 1 dot and 1 underscore", ok: punctCountOk },
    { label: "Not first or last", ok: edgeOk },
  ];

  return (
    <div className="flex flex-col gap-3.5">
      <p className="m-0 text-[12.5px] font-bold text-fg">Suggestions</p>

      <div className="flex gap-2 flex-wrap">
        {suggestions.map((s) => {
          const selected = value.trim().toLowerCase() === s.toLowerCase();
          return (
            <button
              key={s}
              type="button"
              onClick={() => onChange(s)}
              className={`h-[38px] px-4 rounded-full text-[13px] font-semibold border transition-colors cursor-pointer ${
                selected
                  ? "border-[#155dfc] bg-[#eff6ff] text-fg"
                  : "border-line bg-surface text-fg hover:bg-surface-subtle"
              }`}
            >
              {s}
            </button>
          );
        })}
      </div>

      <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-fg">
        <span>Or type your own</span>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="name@abdm"
          className="h-[46px] w-full rounded-[14px] border border-line bg-surface px-4 text-sm font-normal text-fg outline-none focus:border-[#155dfc] focus:ring-2 focus:ring-[#155dfc]/15"
        />
      </label>

      <div className="flex gap-3.5 flex-wrap">
        {rules.map((r) => (
          <span
            key={r.label}
            className={`text-xs flex items-center gap-1.5 ${
              r.ok ? "text-[#065f46]" : "text-[#b91c1c] font-medium"
            }`}
          >
            {r.ok ? (
              <Check className="w-3.5 h-3.5 text-[#047857]" />
            ) : (
              <X className="w-3.5 h-3.5 text-[#dc2626]" />
            )}
            {r.label}
          </span>
        ))}
      </div>
    </div>
  );
}
