import React, { useEffect, useMemo } from "react";
import { ChevronRight, X } from "lucide-react";
import {
  CATEGORY_DEFINITIONS,
  type MarketplaceCategoryId,
} from "../integrationsMeta";
import type { IntegrationListItem } from "../useIntegrationStatus";
import IntegrationLogo from "./IntegrationLogo";

interface CategoryDetailDrawerProps {
  categoryId: Exclude<MarketplaceCategoryId, "all"> | null;
  integrations: IntegrationListItem[];
  statusMap: Record<string, { connected: boolean }>;
  onClose: () => void;
  onSelectIntegration: (integrationId: string) => void;
}

export default function CategoryDetailDrawer({
  categoryId,
  integrations,
  statusMap,
  onClose,
  onSelectIntegration,
}: CategoryDetailDrawerProps) {
  useEffect(() => {
    if (!categoryId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [categoryId, onClose]);

  const sortedItems = useMemo(() => {
    if (!categoryId) return [];
    const list = integrations.filter((i) => i.category === categoryId);
    return [...list].sort((a, b) => {
      const aConn = statusMap[a.id]?.connected ?? a.connected ? 1 : 0;
      const bConn = statusMap[b.id]?.connected ?? b.connected ? 1 : 0;
      return bConn - aConn;
    });
  }, [categoryId, integrations, statusMap]);

  if (!categoryId) return null;

  const catDef = CATEGORY_DEFINITIONS.find((c) => c.id === categoryId);

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-900/45 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${catDef?.label || categoryId} integrations`}
        className="w-full max-w-[520px] h-full bg-[#fafafa] shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-white border-b border-[#E2E8F0] px-6 py-4 flex items-start justify-between gap-4 shrink-0">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2
                className="m-0 text-lg font-semibold text-[#1E293B]"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {catDef?.label || categoryId}
              </h2>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#f1f5f9] text-[#475569] tabular-nums">
                {sortedItems.length} {sortedItems.length === 1 ? "integration" : "integrations"}
              </span>
            </div>
            {catDef?.subtitle && (
              <p className="m-0 text-xs text-[#475569]">{catDef.subtitle}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close category drawer"
            className="w-8 h-8 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 text-[#475569] flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Vertical List of Integrations (Connected sorted first) */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-2.5">
          {sortedItems.map((item) => {
            const isConnected = statusMap[item.id]?.connected ?? item.connected;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectIntegration(item.id)}
                className="w-full text-left bg-white border border-[#E2E8F0] rounded-xl p-3.5 flex items-center justify-between gap-3.5 transition-all hover:border-[#94a3b8] hover:shadow-[0_2px_10px_rgba(15,23,42,0.06)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0]"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <IntegrationLogo id={item.id} name={item.name} size="md" />
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span
                      className="text-[15px] font-semibold text-[#1E293B] truncate"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      {item.name}
                    </span>
                    {isConnected ? (
                      <span className="text-xs font-semibold text-[#047857]">
                        Connected
                      </span>
                    ) : (
                      <span className="text-xs text-[#475569] line-clamp-1">
                        {item.description}
                      </span>
                    )}
                  </div>
                </div>

                <ChevronRight className="w-4 h-4 text-[#64748b] shrink-0" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
