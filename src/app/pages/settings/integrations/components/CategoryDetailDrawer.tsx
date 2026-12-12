import React, { useMemo } from "react";
import { ChevronRight } from "lucide-react";
import DrawerShell from "../../../../components/ui/DrawerShell";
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

  const customHeader = (
    <div className="bg-surface border-b border-line px-6 py-4 flex flex-col gap-1 shrink-0">
      <div className="flex items-center gap-2.5 flex-wrap">
        <h2
          className="m-0 text-lg font-semibold text-fg-soft-alt"
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          {catDef?.label || categoryId}
        </h2>
        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-surface-muted text-fg-tertiary-alt2 tabular-nums">
          {sortedItems.length} {sortedItems.length === 1 ? "integration" : "integrations"}
        </span>
      </div>
      {catDef?.subtitle && (
        <p className="m-0 text-xs text-fg-tertiary-alt2">{catDef.subtitle}</p>
      )}
    </div>
  );

  return (
    <DrawerShell
      isOpen={Boolean(categoryId)}
      onClose={onClose}
      title={catDef?.label || categoryId}
      width="max-w-[520px]"
      zIndex={1040}
      customHeader={customHeader}
      bodyClassName="p-5 flex flex-col gap-2.5 bg-canvas"
    >
      {sortedItems.map((item) => {
        const isConnected = statusMap[item.id]?.connected ?? item.connected;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectIntegration(item.id)}
            className="w-full text-left bg-surface border border-line rounded-xl p-3.5 flex items-center justify-between gap-3.5 transition-all hover:border-line-stronger-alt2 hover:shadow-[0_2px_10px_rgba(15,23,42,0.06)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <IntegrationLogo id={item.id} name={item.name} size="md" />
              <div className="flex flex-col gap-0.5 min-w-0">
                <span
                  className="text-[15px] font-semibold text-fg-soft-alt truncate"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {item.name}
                </span>
                {isConnected ? (
                  <span className="text-xs font-semibold text-success-fg-700-alt">
                    Connected
                  </span>
                ) : (
                  <span className="text-xs text-fg-tertiary-alt2 line-clamp-1">
                    {item.description}
                  </span>
                )}
              </div>
            </div>

            <ChevronRight className="w-4 h-4 text-fg-muted-alt2 shrink-0" aria-hidden="true" />
          </button>
        );
      })}
    </DrawerShell>
  );
}
