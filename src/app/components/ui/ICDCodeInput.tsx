import React, { useState, useRef, useEffect } from "react";
import { Activity, X, Sparkles } from "lucide-react";
import { searchICDCodes, ICDCodeItem, ICD_SYSTEM_LABEL, type IcdRegion } from "../../../lib/icdCodes";

interface ICDCodeInputProps {
  value: string;
  onChange: (code: string, selectedOption?: ICDCodeItem) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  /** IN: WHO ICD-10. US: ICD-10-CM. Decides which list is searched. */
  region?: IcdRegion;
}

export default function ICDCodeInput({
  value,
  onChange,
  placeholder = "e.g. F41.1, H25.11, J20.9",
  className = "",
  disabled = false,
  region = "US",
}: ICDCodeInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const effectiveQuery = searchQuery || value || "";
  const suggestions = searchICDCodes(effectiveQuery, 25, region);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVal = e.target.value.toUpperCase();
    setSearchQuery(nextVal);
    onChange(nextVal);
    if (!isOpen) setIsOpen(true);
  };

  const handleSelect = (option: ICDCodeItem) => {
    onChange(option.code, option);
    setSearchQuery("");
    setIsOpen(false);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange("");
    setSearchQuery("");
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <Activity className="absolute left-3 w-3.5 h-3.5 text-success-fg-500 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={handleInputChange}
          onFocus={() => setIsOpen(true)}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="off"
          spellCheck={false}
          className={`w-full pl-9 pr-8 py-2 border border-line-alt rounded-lg text-xs font-mono tracking-wide bg-surface focus:outline-none focus:border-success-500 focus:ring-2 focus:ring-success-100 transition-all ${className}`}
          style={{ fontFamily: "DM Sans, monospace" }}
        />
        {value && !disabled && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-2.5 p-1 text-fg-subtle-alt hover:text-fg-tertiary-alt rounded-md hover:bg-surface-muted-alt transition-colors cursor-pointer"
            title="Clear ICD code"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-[999] bg-surface border border-line rounded-xl shadow-xl overflow-hidden animate-in fade-in-50 zoom-in-95 duration-100">
          <div className="px-3 py-2 bg-surface-subtle border-b border-line-subtle flex items-center justify-between text-xs">
            <span className="font-semibold text-fg-secondary flex items-center gap-1.5" style={{ fontFamily: "Outfit, sans-serif" }}>
              <Sparkles className="w-3 h-3 text-success-fg-600" />
              {ICD_SYSTEM_LABEL[region]} diagnosis codes
            </span>
            <span className="text-[10px] text-fg-subtle font-sans">
              {suggestions.length} matched
            </span>
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-line-faint p-1">
            {suggestions.length > 0 ? (
              suggestions.map((item) => {
                const isSelected = value.trim().toUpperCase() === item.code.toUpperCase();
                return (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => handleSelect(item)}
                    className={`w-full text-left px-3 py-2 rounded-lg transition-colors cursor-pointer flex items-start gap-3 group ${
                      isSelected ? "bg-success-50 text-success-fg-900" : "hover:bg-surface-subtle text-fg-soft"
                    }`}
                  >
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono font-bold shrink-0 mt-0.5 ${
                        isSelected
                          ? "bg-success-600 text-fg-on-emphasis"
                          : "bg-success-50 text-success-fg-800 border border-success-200/80 group-hover:bg-success-100"
                      }`}
                    >
                      {item.code}
                    </span>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold truncate" style={{ fontFamily: "DM Sans, sans-serif" }}>
                          {item.shortDescription}
                        </p>
                        <span className="text-[10px] px-1.5 py-0.2 bg-surface-muted text-fg-muted rounded">
                          {item.category.split(" ")[0]}
                        </span>
                      </div>
                      {item.longDescription && (
                        <p className="text-[11px] text-fg-subtle truncate mt-0.5">
                          {item.longDescription}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })
            ) : (
              <div className="p-4 text-center text-xs text-fg-subtle">
                No match for &ldquo;{effectiveQuery}&rdquo;. You can type any {ICD_SYSTEM_LABEL[region]} code.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
