import React, { useRef } from "react";
import { Calendar } from "lucide-react";
import { fmtDate } from "../../../../lib/dateFmt";

interface Props {
  label: string;
  /** YYYY-MM-DD */
  value: string;
  min?: string;
  onChange: (iso: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  onBlur?: () => void;
}

/**
 * Date input that displays the app's single date format ("18 Dec 2026") instead of the
 * browser locale format (which produced "18-12-2026"). The value stays ISO (YYYY-MM-DD).
 */
export default function DateField({ label, value, min, onChange, invalid, disabled, onBlur }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const open = () => {
    const el = ref.current;
    if (!el || disabled) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
      el.click();
    }
  };
  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`${label}${value ? `: ${fmtDate(value)}` : ""}`}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={open}
        onBlur={onBlur}
        className={`w-full h-[38px] px-3 rounded-xl border text-xs flex items-center justify-between gap-2 outline-none focus-visible:ring-2 focus-visible:ring-brand ${
          disabled ? "bg-surface-muted border-line text-fg-muted-alt2 cursor-not-allowed" : invalid ? "bg-surface border-danger-400 cursor-pointer" : "bg-surface border-line hover:border-line-strong cursor-pointer"
        }`}
      >
        <span className={value ? "font-medium text-fg-soft-alt" : "text-fg-muted-alt2"}>{value ? fmtDate(value) : "Pick a date"}</span>
        <Calendar className="w-3.5 h-3.5 text-fg-muted-alt2" aria-hidden="true" />
      </button>
      <input
        ref={ref}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={value}
        min={min}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 w-full h-full opacity-0 pointer-events-none"
      />
    </div>
  );
}
