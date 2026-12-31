import React, { useRef } from "react";

interface AbhaOtpStepProps {
  digits: string[];
  onChangeDigits: (digits: string[]) => void;
  cooldownSec: number;
  resendsUsed: number;
  busy: boolean;
  onResend: () => void;
}

export default function AbhaOtpStep({
  digits,
  onChangeDigits,
  cooldownSec,
  resendsUsed,
  busy,
  onResend,
}: AbhaOtpStepProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const handleChange = (idx: number, raw: string) => {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      const next = [...digits];
      next[idx] = "";
      onChangeDigits(next);
      return;
    }
    if (clean.length > 1) {
      const next = [...digits];
      for (let i = 0; i < 6; i++) {
        if (idx + i < 6 && clean[i]) next[idx + i] = clean[i];
      }
      onChangeDigits(next);
      const focusIdx = Math.min(5, idx + clean.length);
      inputRefs.current[focusIdx]?.focus();
      return;
    }
    const next = [...digits];
    next[idx] = clean;
    onChangeDigits(next);
    if (idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const canResend = cooldownSec === 0 && !busy;

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex gap-2.5">
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputRefs.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            maxLength={6}
            aria-label={`OTP digit ${idx + 1}`}
            value={digits[idx] || ""}
            onChange={(e) => handleChange(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            autoFocus={idx === 0}
            className="w-[52px] h-[58px] text-center rounded-[14px] border border-line bg-surface text-[22px] font-semibold text-fg outline-none focus:border-[#155dfc] focus:ring-2 focus:ring-[#155dfc]/15"
          />
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap text-[12.5px] leading-[1.55]">
        <p className="m-0 text-fg">
          <span className="text-fg-muted">Didn’t get it?</span>{" "}
          {cooldownSec > 0 ? (
            <b>Resend OTP in {formatTimer(cooldownSec)}</b>
          ) : (
            <button
              type="button"
              disabled={!canResend}
              onClick={onResend}
              className="font-bold text-[#155dfc] hover:text-[#1447e6] cursor-pointer disabled:opacity-50"
            >
              Resend OTP
            </button>
          )}
        </p>
        <span className="text-xs text-fg-muted">Resends used {resendsUsed} of 2</span>
      </div>
    </div>
  );
}
