import React from "react";
import { Search, X } from "lucide-react";
import { CATEGORY_DEFINITIONS, type MarketplaceCategoryId } from "../integrationsMeta";

interface IntegrationsFilterBarProps {
  activeCat: MarketplaceCategoryId;
  searchQuery: string;
  hideAll?: boolean;
  onSelectCategory: (cat: MarketplaceCategoryId) => void;
  onSearchChange: (q: string) => void;
}

export default function IntegrationsFilterBar({
  activeCat,
  searchQuery,
  hideAll = false,
  onSelectCategory,
  onSearchChange,
}: IntegrationsFilterBarProps) {
  const hasSearch = searchQuery.trim().length > 0;

  const chips: { id: MarketplaceCategoryId; label: string }[] = [
    ...(hideAll ? [] : [{ id: "all" as const, label: "All" }]),
    ...CATEGORY_DEFINITIONS.map((c) => ({
      id: c.id,
      label: c.label,
    })),
  ];

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-2xl p-3 flex items-center gap-3 flex-wrap shadow-2xs">
      <div
        className="flex gap-1.5 flex-wrap flex-[1_1_520px]"
        role="tablist"
        aria-label="Integration categories"
      >
        {chips.map((chip) => {
          const isActive = !hasSearch && activeCat === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectCategory(chip.id)}
              className={`h-[34px] px-3.5 rounded-full text-xs font-semibold border flex items-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0] ${
                isActive
                  ? "bg-[#1E293B] border-[#1E293B] text-white"
                  : "bg-white border-[#E2E8F0] text-[#475569] hover:border-[#94a3b8] hover:text-[#1E293B]"
              }`}
            >
              <span>{chip.label}</span>
            </button>
          );
        })}
      </div>

      <label className="flex items-center gap-2 border border-[#E2E8F0] rounded-xl px-3 h-[38px] flex-[1_1_280px] bg-white focus-within:border-[#1456f0] focus-within:ring-2 focus-within:ring-[#1456f0]/15 transition-all">
        <Search className="w-4 h-4 text-[#64748b] shrink-0" aria-hidden="true" />
        <span className="sr-only">Search integrations</span>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search integrations (e.g. Cliniko, Healthie, WhatsApp, Epic)"
          className="border-0 outline-none bg-transparent flex-1 text-xs text-[#1E293B] placeholder:text-[#94a3b8] min-w-0"
        />
        {hasSearch && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Clear search"
            className="w-6 h-6 rounded-md flex items-center justify-center text-[#64748b] hover:text-[#1E293B] hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </label>
    </div>
  );
}
