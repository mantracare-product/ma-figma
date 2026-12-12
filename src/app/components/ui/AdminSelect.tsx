import React, { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";
import { ChevronDown, Check, Plus } from "lucide-react";
import { InfoTooltip } from "../help/InfoTooltip";

export interface AdminSelectOption {
  value: string;
  label: string;
  tooltip?: string;
  subtitle?: string; // backwards compatibility, displayed as tooltip
  badge?: string;
  disabled?: boolean;
  icon?: React.ReactNode;
}

export interface AdminSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: AdminSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  size?: "sm" | "default";
  className?: string;
  triggerClassName?: string;
  dropdownWidth?: string | number;
  emptyText?: string;
  allowSearch?: boolean;
  allowCustomOptions?: boolean;
  onAddOption?: (newVal: string) => void;
}

export function AdminSelect({
  value,
  onChange,
  options,
  placeholder = "Select an option...",
  disabled = false,
  size = "default",
  className = "",
  triggerClassName = "",
  dropdownWidth,
  emptyText = "No options available",
  allowSearch = false,
  allowCustomOptions = false,
  onAddOption,
}: AdminSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const selectedOption = options.find((opt) => opt.value === value || opt.label === value);

  const sizeClasses = size === "sm"
    ? "px-2.5 py-1.5 text-xs rounded-lg min-h-[32px]"
    : "px-3.5 py-2 text-xs font-medium rounded-lg min-h-[38px]";

  const formatLabel = (lbl: any): string => {
    if (lbl === null || lbl === undefined) return "";
    if (typeof lbl === "object") {
      return lbl.name || lbl.label || lbl.title || (Array.isArray(lbl) ? lbl.map(formatLabel).join(", ") : "");
    }
    const s = String(lbl);
    return s === "[object Object]" ? "" : s;
  };

  const hasWidth = /\bw-\S+/.test(className);

  const showSearch = allowSearch || options.length > 7;

  const filteredOptions = searchQuery.trim()
    ? options.filter((o) =>
        formatLabel(o.label).toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(o.value).toLowerCase().includes(searchQuery.toLowerCase()) ||
        (o.badge && o.badge.toLowerCase().includes(searchQuery.toLowerCase()))
      )
    : options;

  return (
    <div className={`relative ${hasWidth ? "" : "w-full"} ${className}`.trim()}>
      <Popover open={isOpen} onOpenChange={(open) => {
        setIsOpen(open);
        if (!open) setSearchQuery("");
      }}>
        <PopoverTrigger asChild>
          <button
            type="button"
            disabled={disabled}
            className={`w-full bg-surface border border-line text-fg-soft outline-none flex items-center justify-between transition-all select-none ${sizeClasses} ${
              disabled
                ? "bg-surface-subtle text-fg-subtle border-line cursor-not-allowed"
                : "hover:border-line-strong focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 cursor-pointer shadow-2xs"
            } ${triggerClassName}`}
          >
            <div className="flex items-center gap-2 min-w-0 pr-2">
              {selectedOption?.icon && (
                <span className="shrink-0 text-fg-muted">{selectedOption.icon}</span>
              )}
              <span className={`truncate text-left ${selectedOption || value ? "text-fg-soft font-medium" : "text-fg-subtle font-normal"}`}>
                {selectedOption ? formatLabel(selectedOption.label) : (formatLabel(value) || placeholder)}
              </span>
              {selectedOption?.badge && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-muted text-fg-muted font-mono shrink-0">
                  {selectedOption.badge}
                </span>
              )}
            </div>
            <ChevronDown
              className={`w-3.5 h-3.5 text-fg-subtle shrink-0 transition-transform duration-200 ${
                isOpen ? "rotate-180" : ""
              }`}
            />
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="start"
          sideOffset={4}
          style={dropdownWidth ? { width: dropdownWidth } : undefined}
          className="w-[var(--radix-popover-trigger-width)] min-w-[260px] max-w-[460px] p-1 z-[100005] bg-surface border border-line rounded-xl shadow-xl overflow-hidden"
        >
          {showSearch && (
            <div className="p-1.5 border-b border-line-subtle mb-1">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search options..."
                className="w-full px-2.5 py-1 text-xs bg-surface-subtle border border-line rounded-md outline-none focus:bg-surface focus:border-primary-500 text-fg-soft placeholder:text-fg-subtle"
                onClick={(e) => e.stopPropagation()}
                autoFocus
              />
            </div>
          )}
          <div className="max-h-60 overflow-y-auto space-y-0.5 pr-0.5">
            {filteredOptions.length === 0 && !allowCustomOptions ? (
              <div className="px-3 py-2 text-xs text-fg-subtle italic">
                {searchQuery ? "No matching options" : emptyText}
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                const tooltipText = opt.tooltip || opt.subtitle;

                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={opt.disabled}
                    onClick={() => {
                      onChange(opt.value);
                      setIsOpen(false);
                      setSearchQuery("");
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors flex items-center justify-between cursor-pointer select-none group ${
                      isSelected
                        ? "bg-primary-50/90 text-primary-fg-900 font-semibold"
                        : "text-fg-secondary hover:bg-surface-subtle hover:text-fg font-medium"
                    } ${opt.disabled ? "opacity-40 cursor-not-allowed" : ""}`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0 pr-2">
                      {opt.icon && <span className="shrink-0 text-fg-muted">{opt.icon}</span>}
                      <span className="truncate leading-normal">{formatLabel(opt.label)}</span>
                      {tooltipText && (
                        <span
                          className="inline-flex shrink-0 ml-0.5"
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                          }}
                        >
                          <InfoTooltip text={tooltipText} size="sm" placement="right" />
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      {opt.badge && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-muted text-fg-muted font-mono">
                          {opt.badge}
                        </span>
                      )}
                      {isSelected && <Check className="w-3.5 h-3.5 text-primary-fg-600 stroke-[2.5]" />}
                    </div>
                  </button>
                );
              })
            )}

            {/* Allow adding new custom option dynamically */}
            {allowCustomOptions && searchQuery.trim() && !options.some((o) => o.label.toLowerCase() === searchQuery.trim().toLowerCase() || String(o.value).toLowerCase() === searchQuery.trim().toLowerCase()) && (
              <button
                type="button"
                onClick={() => {
                  const newVal = searchQuery.trim();
                  onAddOption?.(newVal);
                  onChange(newVal);
                  setIsOpen(false);
                  setSearchQuery("");
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-xs transition-colors flex items-center gap-2 cursor-pointer select-none text-primary-fg-600 hover:bg-primary-50 font-semibold border-t border-line-subtle mt-1"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Add &ldquo;{searchQuery.trim()}&rdquo; as new option</span>
              </button>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
