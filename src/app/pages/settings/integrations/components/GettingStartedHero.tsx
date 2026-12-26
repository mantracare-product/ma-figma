import React from "react";
import { CATEGORY_DEFINITIONS, type MarketplaceCategoryId } from "../integrationsMeta";
import type { IntegrationListItem } from "../useIntegrationStatus";
import IntegrationLogo from "./IntegrationLogo";

const HERO_CATEGORY_DESCRIPTIONS: Record<Exclude<MarketplaceCategoryId, "all">, string> = {
  telephony: "Numbers and providers for AI calling",
  "video-meetings": "Zoom, Meet, Teams and meeting links",
  ehr: "Records and scheduling systems",
  crm: "Leads, contacts and deals",
  marketing: "WhatsApp, Facebook, Instagram, SMS & Email",
  "ad-marketing": "Facebook, Instagram and Google Ads lead forms",
  "medical-compliances": "National health registries and ABDM",
};

interface GettingStartedHeroProps {
  integrations: IntegrationListItem[];
  onViewCategory: (cat: Exclude<MarketplaceCategoryId, "all">) => void;
}

export default function GettingStartedHero({
  integrations,
  onViewCategory,
}: GettingStartedHeroProps) {
  return (
    <section
      aria-label="Integrations overview"
      className="bg-gradient-to-br from-brand-navy to-brand-navy-2 rounded-[20px] p-7 text-fg-on-emphasis flex flex-col gap-[22px]"
    >
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-bold tracking-[0.12em] uppercase text-primary-fg-300-alt">
          INTEGRATIONS
        </span>
        <h2
          className="text-2xl font-semibold text-fg-on-emphasis m-0"
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          Your tools, working together with MantraAssist
        </h2>
        <p className="text-sm text-fg-faint m-0">
          Pick a category to see everything you can connect.
        </p>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
        {CATEGORY_DEFINITIONS.map((cat) => {
          const matching = integrations.filter((i) => i.category === cat.id);
          const count = matching.length;
          const previewStack = matching.slice(0, 3);
          const description = HERO_CATEGORY_DESCRIPTIONS[cat.id] || cat.subtitle;

          return (
            <div
              key={cat.id}
              className="rounded-[14px] p-4 flex flex-col gap-3 bg-fg-on-emphasis/[0.07] border border-line-on-emphasis/[0.14]"
            >
              <div className="flex items-center">
                {previewStack.map((item) => (
                  <div
                    key={item.id}
                    className="-ml-2 first:ml-0 rounded-[9px] border-2 border-emphasis-soft-alt9 overflow-hidden"
                  >
                    <IntegrationLogo id={item.id} name={item.name} size="xs" />
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-1 flex-1">
                <span className="text-[15px] font-semibold text-fg-on-emphasis leading-snug">
                  {cat.label}
                </span>
                <span className="text-xs text-fg-faint leading-[1.45]">
                  {description}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onViewCategory(cat.id)}
                className="self-start h-[30px] px-3 rounded-[10px] text-xs font-semibold border border-line-surface/40 bg-transparent text-fg-on-emphasis hover:bg-fg-on-emphasis/10 hover:brightness-110 transition-all cursor-pointer tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                View all {count}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
