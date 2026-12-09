import React from "react";
import {
  INTEGRATION_META,
  RECOMMENDED_INTEGRATION_IDS,
  getSyncLabelForIntegration,
} from "../integrationsMeta";
import type { IntegrationListItem } from "../useIntegrationStatus";
import IntegrationLogo from "./IntegrationLogo";

interface IntegrationCardProps {
  integration: IntegrationListItem;
  connected: boolean;
  onOpenDetails: (id: string) => void;
  onManage: (id: string) => void;
}

export default function IntegrationCard({
  integration,
  connected,
  onOpenDetails,
  onManage,
}: IntegrationCardProps) {
  const meta = INTEGRATION_META[integration.id];
  const setupTime = meta?.setup || "~5 min";
  const syncLabel = getSyncLabelForIntegration(integration.id);
  const isRecommended = RECOMMENDED_INTEGRATION_IDS.includes(integration.id);

  return (
    <div className="bg-white border border-[#E2E8F0] rounded-xl flex flex-col justify-between overflow-hidden transition-all duration-150 hover:border-[#94a3b8] hover:shadow-[0_4px_14px_rgba(15,23,42,0.06)] h-full">
      <button
        type="button"
        onClick={() => onOpenDetails(integration.id)}
        className="border-0 bg-transparent text-left p-4 pb-3 flex flex-col gap-2.5 w-full text-inherit cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1456f0]"
      >
        <div className="flex items-start justify-between gap-3 w-full">
          <div className="flex items-center gap-3 min-w-0">
            <IntegrationLogo id={integration.id} name={integration.name} size="md" />
            <div className="flex flex-col gap-0.5 min-w-0">
              <span
                className="text-[15px] font-semibold text-[#1E293B] truncate"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {integration.name}
              </span>
              <span className="text-[11px] font-medium text-[#64748b] truncate">
                {syncLabel} · {setupTime}
              </span>
            </div>
          </div>

          <span
            className={`shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full ${
              connected
                ? "bg-[#ecfdf5] text-[#047857]"
                : "bg-[#f1f5f9] text-[#64748b]"
            }`}
          >
            {connected ? "Connected" : "Not connected"}
          </span>
        </div>

        <p className="m-0 text-[12.5px] text-[#475569] leading-[1.45] line-clamp-2 min-h-[36px]">
          {integration.description}
        </p>
      </button>

      <div className="flex justify-between items-center px-4 py-2.5 border-t border-[#f1f5f9] bg-[#fafafa]/60 mt-auto">
        {isRecommended ? (
          <span className="text-[11px] font-semibold text-[#1d4ed8]">Recommended</span>
        ) : (
          <span className="text-[11px] text-[#64748b]">Built-in</span>
        )}

        {connected ? (
          <button
            type="button"
            onClick={() => onManage(integration.id)}
            className="h-8 px-3.5 rounded-lg text-xs font-semibold border border-[#CBD5E1] bg-white text-[#1E293B] hover:bg-slate-50 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0]"
          >
            Manage
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onOpenDetails(integration.id)}
            className="h-8 px-3.5 rounded-lg text-xs font-semibold border border-[#1E293B] bg-[#1E293B] text-white hover:brightness-110 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0]"
          >
            View details
          </button>
        )}
      </div>
    </div>
  );
}
