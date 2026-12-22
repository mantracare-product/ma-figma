import React from "react";
import { Star } from "lucide-react";
import { RECOMMENDED_INTEGRATION_IDS } from "../integrationsMeta";
import type { IntegrationListItem } from "../useIntegrationStatus";
import IntegrationLogo from "./IntegrationLogo";

interface IntegrationCardProps {
  integration: IntegrationListItem;
  connected: boolean;
  unavailable?: boolean;
  headerTitle?: string;
  headerDescription?: string;
  rating?: string;
  isRecommended?: boolean;
  includedInPlan?: boolean;
  hideRecommendedTag?: boolean;
  hideIncludedInPlanTag?: boolean;
  /** Video Meetings: number of connected accounts, shown on the card. */
  accountCount?: number;
  onOpenDetails: (id: string) => void;
  onManage: (id: string) => void;
}

function renderCardStars(ratingStr?: string) {
  const numeric = Number.parseFloat(ratingStr || "");
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  const filledCount = Math.max(1, Math.min(5, Math.round(numeric)));
  return (
    <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-warning-fg-700 tabular-nums">
      <div className="inline-flex items-center gap-0.5" aria-label={`${numeric} out of 5 stars`}>
        {Array.from({ length: 5 }).map((_, idx) => (
          <Star
            key={idx}
            className={`w-3 h-3 ${
              idx < filledCount
                ? ""
                : "text-fg-on-emphasis-muted fill-fg-on-emphasis-muted"
            }`}
            style={idx < filledCount ? { color: "#FACC15", fill: "#FACC15" } : undefined}
          />
        ))}
      </div>
      <span className="text-fg-tertiary-alt2">{ratingStr}</span>
    </div>
  );
}

export default function IntegrationCard({
  integration,
  connected,
  unavailable = false,
  headerTitle,
  headerDescription,
  rating,
  isRecommended: isRecommendedProp,
  includedInPlan = false,
  hideRecommendedTag = false,
  hideIncludedInPlanTag = false,
  accountCount,
  onOpenDetails,
  onManage,
}: IntegrationCardProps) {
  const isRecommended =
    isRecommendedProp !== undefined
      ? isRecommendedProp
      : RECOMMENDED_INTEGRATION_IDS.includes(integration.id);

  const showRecommendedTag = isRecommended && !hideRecommendedTag;
  const showIncludedTag = includedInPlan && !hideIncludedInPlanTag;

  const displayTitle = headerTitle?.trim() || integration.name;
  const displayDescription = headerDescription?.trim() || integration.description;

  return (
    <div className="bg-gradient-to-b from-surface to-surface-subtle border border-line rounded-xl flex flex-col justify-between overflow-hidden transition-all duration-150 hover:border-line-stronger-alt2 hover:shadow-[0_4px_14px_rgba(15,23,42,0.06)] h-full">
      <button
        type="button"
        onClick={() => onOpenDetails(integration.id)}
        className="border-0 bg-transparent text-left p-4 pb-2 flex flex-col gap-2.5 w-full text-inherit cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
      >
        <div className="flex items-start justify-between gap-3 w-full">
          <div className="flex items-center gap-3 min-w-0">
            <IntegrationLogo id={integration.id} name={displayTitle} size="md" />
            <span
              className="text-[15px] font-semibold text-fg-soft-alt truncate"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {displayTitle}
            </span>
          </div>

          <span
            className={`shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full ${
              unavailable && !connected
                ? "bg-warning-50 text-warning-fg-700"
                : connected
                  ? "bg-success-50 text-success-fg-700-alt"
                  : "bg-surface-muted text-fg-muted-alt2"
            }`}
          >
            {unavailable && !connected
              ? "Unavailable"
              : connected
                ? "Connected"
                : "Not connected"}
          </span>
        </div>

        <p className="m-0 text-[12.5px] text-fg-tertiary-alt2 leading-[1.45] line-clamp-2 min-h-[36px]">
          {displayDescription}
        </p>

        {renderCardStars(rating)}
      </button>

      <div className="flex justify-between items-center gap-2 px-4 pt-2 pb-4 mt-auto">
        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
          {showRecommendedTag && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary-50 text-primary-fg-700-alt">
              Recommended
            </span>
          )}
          {accountCount !== undefined && accountCount > 0 && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-surface-muted text-fg-tertiary-alt2">
              {accountCount} account{accountCount === 1 ? "" : "s"}
            </span>
          )}
          {showIncludedTag && (
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-success-50 text-success-fg-700-alt">
              Included in your plan
            </span>
          )}
        </div>

        {connected ? (
          <button
            type="button"
            onClick={() => onManage(integration.id)}
            className="h-8 px-4 rounded-lg text-xs font-semibold border border-line-strong bg-surface text-fg-soft-alt hover:bg-surface-subtle transition-all cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Manage
          </button>
        ) : (
          <button
            type="button"
            disabled={unavailable}
            title={unavailable ? "Temporarily unavailable" : undefined}
            onClick={() => !unavailable && onOpenDetails(integration.id)}
            className={`h-8 px-4 rounded-lg text-xs font-semibold border transition-all shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
              unavailable
                ? "border-line bg-surface-muted text-fg-subtle cursor-not-allowed"
                : "border-emphasis-soft-alt3 bg-emphasis-soft-alt3 text-fg-on-emphasis hover:brightness-110 cursor-pointer"
            }`}
          >
            View
          </button>
        )}
      </div>
    </div>
  );
}
