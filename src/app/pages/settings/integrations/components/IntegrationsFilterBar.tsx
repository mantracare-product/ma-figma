import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Plus, Search } from "lucide-react";
import { CATEGORY_DEFINITIONS, type MarketplaceCategoryId } from "../integrationsMeta";

interface IntegrationsFilterBarProps {
  activeCat: MarketplaceCategoryId;
  searchQuery: string;
  categoryCounts: Record<Exclude<MarketplaceCategoryId, "all">, number>;
  onSelectCategory: (cat: MarketplaceCategoryId) => void;
  onSearchChange: (q: string) => void;
  onRequestIntegration: () => void;
}

export default function IntegrationsFilterBar({
  activeCat,
  searchQuery,
  onSelectCategory,
  onSearchChange,
  onRequestIntegration,
}: IntegrationsFilterBarProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchUnlocked, setSearchUnlocked] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [dropdownOpen]);

  const selectedLabel =
    CATEGORY_DEFINITIONS.find((c) => c.id === activeCat)?.label || "Telephony";

  const options: Array<{ id: MarketplaceCategoryId; label: string }> =
    CATEGORY_DEFINITIONS.map((c) => ({ id: c.id as MarketplaceCategoryId, label: c.label }));

  return (
    <form
      autoComplete="off"
      role="search"
      onSubmit={(e) => e.preventDefault()}
      className="bg-surface border border-line rounded-2xl p-3 flex flex-wrap sm:flex-nowrap items-center gap-3 shadow-2xs"
    >
      {/* Category Dropdown + Mobile Request Button row */}
      <div className="w-full sm:w-[178px] shrink-0 order-1 flex items-center gap-2">
        <div ref={dropdownRef} className="relative flex-1 sm:w-[178px]">
          <button
            type="button"
            aria-label="Filter integrations by category"
            aria-expanded={dropdownOpen}
            aria-haspopup="listbox"
            onClick={() => setDropdownOpen((v) => !v)}
            className="w-full h-10 px-3.5 bg-surface border border-line hover:border-line-strong rounded-xl text-xs font-semibold text-fg-soft-alt flex items-center justify-between gap-2 outline-none focus-visible:ring-2 focus-visible:ring-brand transition-colors cursor-pointer"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <span className="truncate">{selectedLabel}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-fg-muted-alt2 shrink-0 transition-transform duration-150 ${
                dropdownOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {dropdownOpen && (
            <div
              role="listbox"
              aria-label="Integration categories"
              className="absolute left-0 top-full mt-1.5 w-full min-w-[196px] bg-surface border border-line rounded-xl shadow-lg p-1.5 z-40 space-y-0.5"
            >
              {options.map((opt) => {
                const isSelected = opt.id === activeCat;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSelectCategory(opt.id);
                      setDropdownOpen(false);
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-surface-muted text-fg-soft-alt font-semibold"
                        : "text-fg-tertiary-alt2 hover:bg-surface-subtle hover:text-fg-soft-alt font-medium"
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-fg-soft-alt shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onRequestIntegration}
          className="sm:hidden inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-gradient-to-r from-brand-navy to-brand-navy-2 hover:opacity-95 text-fg-on-emphasis text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <Plus className="w-4 h-4" />
          Request integration
        </button>
      </div>

      {/* Search Input */}
      <div className="w-full sm:flex-1 order-3 sm:order-2 relative min-w-0">
        <Search className="w-4 h-4 text-fg-muted-alt2 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id="integration-marketplace-search"
          name="integration-marketplace-search"
          type="search"
          autoComplete="new-password"
          readOnly={!searchUnlocked}
          onFocus={() => setSearchUnlocked(true)}
          onPointerDown={() => setSearchUnlocked(true)}
          data-lpignore="true"
          data-form-type="other"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search integrations (e.g. Cliniko, Healthie, WhatsApp, Epic)"
          aria-label="Search integrations"
          className="w-full h-10 pl-10 pr-3.5 bg-surface border border-line rounded-xl text-xs text-fg-soft-alt placeholder:text-fg-muted-alt2 outline-none focus:border-brand"
        />
      </div>

      {/* Desktop Request Integration Button */}
      <button
        type="button"
        onClick={onRequestIntegration}
        className="hidden sm:inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-gradient-to-r from-brand-navy to-brand-navy-2 hover:opacity-95 text-fg-on-emphasis text-xs font-semibold whitespace-nowrap shrink-0 order-3 cursor-pointer shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      >
        <Plus className="w-4 h-4" />
        Request integration
      </button>
    </form>
  );
}
