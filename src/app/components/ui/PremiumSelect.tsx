import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search } from "lucide-react";

export interface PremiumSelectOption {
  value: string;
  label: string;
}

interface PremiumSelectProps {
  value: string;
  options: PremiumSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  menuMinWidth?: number;
  variant?: "default" | "dark";
  size?: "sm" | "md";
  searchable?: boolean;
  searchPlaceholder?: string;
}

export default function PremiumSelect({
  value,
  options,
  onChange,
  placeholder = "Select...",
  disabled = false,
  ariaLabel,
  className = "",
  menuMinWidth,
  variant = "default",
  size = "md",
  searchable = false,
  searchPlaceholder = "Search...",
}: PremiumSelectProps) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) setSearchQuery("");
  }, [open]);

  const filteredOptions = useMemo(() => {
    if (!searchable || !searchQuery.trim()) return options;
    const q = searchQuery.trim().toLowerCase();
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, searchable, searchQuery]);

  const selected = options.find((o) => o.value === value);
  const displayLabel = selected ? selected.label : placeholder;

  useEffect(() => {
    if (!open || !triggerRef.current) return;
    const updatePos = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      const estimatedHeight = searchable
        ? Math.min(options.length * 30 + 44, 196)
        : Math.min(options.length * 34 + 12, 220);
      const openUp = window.innerHeight - rect.bottom < estimatedHeight && rect.top > estimatedHeight;
      setPos({
        top: openUp ? rect.top - estimatedHeight - 4 : rect.bottom + 4,
        left: rect.left,
        width: Math.max(rect.width, menuMinWidth || 0),
      });
    };
    updatePos();
    window.addEventListener("scroll", updatePos, true);
    window.addEventListener("resize", updatePos);
    return () => {
      window.removeEventListener("scroll", updatePos, true);
      window.removeEventListener("resize", updatePos);
    };
  }, [open, options.length, menuMinWidth]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const heightClass = size === "sm" ? "h-8 text-[11px] px-2.5 rounded-md" : "h-10 text-xs px-3 rounded-lg";
  const triggerStyle =
    variant === "dark"
      ? "bg-gradient-to-r from-brand-navy to-brand-navy-2 text-fg-on-emphasis border border-transparent hover:opacity-95 shadow-xs"
      : disabled
      ? "bg-surface-muted text-fg-subtle border border-line cursor-not-allowed"
      : "bg-surface text-fg-soft border border-line hover:border-line-strong";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-brand transition-colors ${
          disabled ? "" : "cursor-pointer"
        } ${heightClass} ${triggerStyle} ${className}`}
      >
        <span className="truncate">{displayLabel}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
            variant === "dark" ? "text-fg-on-emphasis/80" : "text-fg-subtle"
          } ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open &&
        pos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              minWidth: pos.width,
              zIndex: 99999,
            }}
            className={`bg-surface border border-line rounded-xl shadow-lg p-1.5 overflow-y-auto space-y-0.5 ${
              searchable ? "max-h-[196px]" : "max-h-[220px]"
            }`}
          >
            {searchable && (
              <div className="sticky top-0 bg-surface pb-1.5 mb-1 border-b border-line-subtle z-10">
                <div className="relative">
                  <Search className="w-3 h-3 text-fg-subtle absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    placeholder={searchPlaceholder}
                    className="w-full h-7 pl-7 pr-2 rounded-lg border border-line bg-surface-subtle/70 focus:bg-surface text-[11px] text-fg-soft outline-none focus:border-brand"
                  />
                </div>
              </div>
            )}
            {filteredOptions.length === 0 ? (
              <p className="px-2.5 py-2 text-[11px] text-fg-subtle text-center">No matches</p>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-surface-muted text-fg-soft-alt font-semibold"
                        : "text-fg-tertiary hover:bg-surface-subtle hover:text-fg-soft-alt font-medium"
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-fg-soft-alt shrink-0" />}
                  </button>
                );
              })
            )}
          </div>,
          document.body
        )}
    </>
  );
}
