import React from "react";
import { CATEGORY_DEFINITIONS, type MarketplaceCategoryId } from "../integrationsMeta";

interface IntegrationsFilterBarProps {
  activeCat: MarketplaceCategoryId;
  searchQuery?: string;
  hideAll?: boolean;
  onSelectCategory: (cat: MarketplaceCategoryId) => void;
  onSearchChange?: (q: string) => void;
}

export default function IntegrationsFilterBar({
  activeCat,
  searchQuery = "",
  hideAll = false,
  onSelectCategory,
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

    </div>
  );
}
