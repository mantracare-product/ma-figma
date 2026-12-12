import React from "react";
import { CATEGORY_DEFINITIONS, type MarketplaceCategoryId } from "../integrationsMeta";
import type { IntegrationListItem } from "../useIntegrationStatus";
import IntegrationLogo from "./IntegrationLogo";

interface CategoryTilesProps {
  integrations: IntegrationListItem[];
  onSelectCategory: (cat: Exclude<MarketplaceCategoryId, "all">) => void;
}

export default function CategoryTiles({
  integrations,
  onSelectCategory,
}: CategoryTilesProps) {
  return (
    <section
      aria-label="Browse by category"
      className="bg-surface border border-line rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-4"
    >
      <div>
        <h3
          className="m-0 text-[16px] font-semibold text-fg-soft-alt"
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          Browse by category
        </h3>
        <p className="m-0 mt-0.5 text-xs text-fg-muted-alt2">
          Explore all available integrations grouped by workflow.
        </p>
      </div>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-3.5">
        {CATEGORY_DEFINITIONS.map((cat) => {
          const matching = integrations.filter((i) => i.category === cat.id);
          const stack = matching.slice(0, 3);

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className="bg-surface-subtle/60 border border-line rounded-xl p-4 text-left flex items-center justify-between gap-3 text-inherit transition-all duration-150 hover:bg-surface hover:border-line-stronger-alt2 hover:shadow-[0_4px_12px_rgba(15,23,42,0.06)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <div className="flex flex-col gap-1 min-w-0">
                <span
                  className="text-[15px] font-semibold text-fg-soft-alt"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {cat.label}
                  <span className="text-xs font-medium text-fg-muted-alt2 ml-1.5 tabular-nums">
                    {matching.length}
                  </span>
                </span>
                <span className="text-xs text-fg-tertiary-alt2">{cat.subtitle}</span>
              </div>

              <div className="flex items-center shrink-0">
                {stack.map((item) => (
                  <div
                    key={item.id}
                    className="-ml-2 first:ml-0 rounded-[10px] border-2 border-line-surface overflow-hidden"
                  >
                    <IntegrationLogo id={item.id} name={item.name} size="sm" />
                  </div>
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
