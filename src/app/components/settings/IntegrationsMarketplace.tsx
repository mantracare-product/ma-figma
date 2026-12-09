import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Search,
  Star,
} from "lucide-react";
import {
  CATEGORY_LABEL_MAP,
  MARKETPLACE_CATALOG,
  MARKETPLACE_CATEGORIES,
  type InstalledIntegrationRecord,
  type MarketplaceCategoryId,
  type MarketplaceIntegration,
} from "../../../lib/marketplaceCatalog";

interface IntegrationsMarketplaceProps {
  installedRecords: InstalledIntegrationRecord[];
  onOpenDetails: (integration: MarketplaceIntegration) => void;
  onStartInstall: (integration: MarketplaceIntegration) => void;
  onOpenMyIntegrations: (integrationId?: string) => void;
}

export default function IntegrationsMarketplace({
  installedRecords,
  onOpenDetails,
  onStartInstall,
  onOpenMyIntegrations,
}: IntegrationsMarketplaceProps) {
  const [selectedCategory, setSelectedCategory] = useState<"all" | MarketplaceCategoryId>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const installedIds = useMemo(
    () => new Set(installedRecords.map((r) => r.integrationId)),
    [installedRecords]
  );

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return MARKETPLACE_CATALOG.filter((item) => {
      if (selectedCategory !== "all" && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.shortDescription.toLowerCase().includes(q) ||
        item.longDescription.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, searchQuery]);

  const isHomeView = selectedCategory === "all" && searchQuery.trim() === "";

  const renderIntegrationCard = (item: MarketplaceIntegration) => {
    const isInstalled = installedIds.has(item.id);
    return (
      <div
        key={item.id}
        onClick={() => onOpenDetails(item)}
        className="bg-white rounded-2xl border border-[#E2E8F0] hover:border-slate-300 shadow-2xs hover:shadow-xs transition-all p-4 flex flex-col justify-between gap-3.5 cursor-pointer"
      >
        <div className="space-y-3">
          {/* Top Logo Area */}
          <div className="flex items-start justify-between gap-2">
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center text-xs font-bold border border-slate-200/70 shrink-0"
              style={{ backgroundColor: item.accentBg, color: item.brandColor }}
            >
              {item.logoText}
            </div>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200/70 shrink-0">
              {item.categoryLabel}
            </span>
          </div>

          {/* Name & Description */}
          <div>
            <h4
              className="text-sm font-bold text-slate-900 truncate"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {item.name}
            </h4>
            <p className="text-xs text-slate-500 mt-1 line-clamp-1">
              {item.shortDescription}
            </p>
          </div>

          {/* Rating & Installations */}
          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-700 tabular-nums">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              {item.rating.toFixed(1)}
            </span>
            <span className="tabular-nums">{item.installations} installs</span>
          </div>
        </div>

        {/* Actions */}
        <div
          className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100"
          onClick={(e) => e.stopPropagation()}
        >
          {isInstalled ? (
            <>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-semibold">
                <Check className="w-3 h-3" />
                Installed
              </span>
              <button
                type="button"
                onClick={() => onOpenMyIntegrations(item.id)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
              >
                Open
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onOpenDetails(item)}
                className="flex-1 py-1.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Details
              </button>
              <button
                type="button"
                onClick={() => onStartInstall(item)}
                className="flex-1 py-1.5 px-3 rounded-xl bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                Install
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* 2.1 Top Bar */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-3.5 shadow-2xs flex flex-wrap items-center gap-3">
        <div className="relative">
          <select
            value={selectedCategory}
            onChange={(e) =>
              setSelectedCategory(e.target.value as "all" | MarketplaceCategoryId)
            }
            aria-label="Marketplace Category"
            className="h-9 pl-3 pr-8 rounded-full border border-slate-200 bg-slate-50 hover:bg-white text-xs font-semibold text-slate-800 outline-none focus:border-[#1456f0] appearance-none cursor-pointer transition-colors"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <option value="all">All</option>
            <option value="telephony">Telephony</option>
            <option value="ehr">EHR</option>
            <option value="crm">CRM / Data Source</option>
            <option value="mailbox">Mailbox</option>
            <option value="sms">SMS</option>
            <option value="marketing">Marketing</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Marketplace (e.g. Cliniko, Twilio, Gmail)…"
            className="w-full h-9 pl-9 pr-3.5 rounded-full border border-slate-200 bg-slate-50/70 focus:bg-white text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#1456f0]"
          />
        </div>

        <span className="inline-flex items-center px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold tabular-nums shrink-0">
          {filteredCatalog.length} {filteredCatalog.length === 1 ? "result" : "results"}
        </span>
      </div>

      {/* 2.2 Home View vs 2.3 Category / Search View */}
      {isHomeView ? (
        <div className="space-y-7">
          {/* Two Banner Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setSelectedCategory("ehr")}
              className="text-left rounded-2xl border border-blue-200/80 bg-gradient-to-r from-[#181e25] to-[#2c3e50] text-white p-5 flex items-center justify-between gap-4 hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="space-y-1">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold uppercase tracking-wider text-slate-200">
                  EHR Integrations
                </span>
                <h3
                  className="text-base font-bold text-white"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Connect your EHR
                </h3>
                <p className="text-xs text-slate-300">
                  Sync Cliniko, Healthie, MantraCare, Epic, and Athena Health automatically.
                </p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-white/10 group-hover:bg-white/20 flex items-center justify-center shrink-0 transition-colors">
                <ArrowRight className="w-4 h-4 text-white" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedCategory("telephony")}
              className="text-left rounded-2xl border border-[#E2E8F0] bg-white p-5 flex items-center justify-between gap-4 hover:border-slate-300 hover:shadow-xs transition-all cursor-pointer group"
            >
              <div className="space-y-1">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-50 border border-blue-100 text-[10px] font-bold uppercase tracking-wider text-[#1456f0]">
                  Telephony
                </span>
                <h3
                  className="text-base font-bold text-slate-900"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  Voice and telephony
                </h3>
                <p className="text-xs text-slate-500">
                  Connect Twilio, Tata Tele, Exotel, Zadarma, or custom SIP providers.
                </p>
              </div>
              <span className="w-9 h-9 rounded-xl bg-slate-100 group-hover:bg-slate-200 flex items-center justify-center shrink-0 transition-colors">
                <ArrowRight className="w-4 h-4 text-slate-700" />
              </span>
            </button>
          </div>

          {/* All Categories Tiles */}
          <div className="space-y-3">
            <h3
              className="text-sm font-bold text-slate-900"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              All categories
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {MARKETPLACE_CATEGORIES.map((cat) => {
                const items = MARKETPLACE_CATALOG.filter((i) => i.category === cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`text-left rounded-2xl border p-3.5 transition-all cursor-pointer space-y-3 ${cat.tileBg} ${cat.tileBorder}`}
                  >
                    <div>
                      <p className={`text-xs font-bold truncate ${cat.tileText}`}>
                        {cat.label}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        {items.length} {items.length === 1 ? "app" : "apps"}
                      </p>
                    </div>
                    <div className="flex items-center -space-x-1.5">
                      {items.slice(0, 3).map((app) => (
                        <span
                          key={app.id}
                          className="w-6 h-6 rounded-lg border border-white flex items-center justify-center text-[9px] font-bold shadow-2xs"
                          style={{ backgroundColor: app.accentBg, color: app.brandColor }}
                        >
                          {app.logoText.slice(0, 2)}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category Rows (up to 4 cards + "All >") */}
          <div className="space-y-6">
            {MARKETPLACE_CATEGORIES.map((cat) => {
              const items = MARKETPLACE_CATALOG.filter((i) => i.category === cat.id);
              if (items.length === 0) return null;
              return (
                <div key={cat.id} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3
                      className="text-sm font-bold text-slate-900"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      {cat.label}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#1456f0] hover:underline cursor-pointer"
                    >
                      <span>All</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {items.slice(0, 4).map(renderIntegrationCard)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Category / Search View */
        <div className="space-y-4">
          {/* Breadcrumb */}
          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("all");
                setSearchQuery("");
              }}
              className="font-semibold text-[#1456f0] hover:underline cursor-pointer"
            >
              Marketplace
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-semibold text-slate-700">
              {selectedCategory !== "all"
                ? CATEGORY_LABEL_MAP[selectedCategory]
                : "Search results"}
            </span>
          </div>

          {filteredCatalog.length === 0 ? (
            <div className="p-12 text-center border border-dashed border-slate-200 rounded-2xl bg-white space-y-2">
              <p className="text-xs font-semibold text-slate-700">
                No integrations match your filter
              </p>
              <p className="text-xs text-slate-400">
                Try clearing your search or choosing another category.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("all");
                  setSearchQuery("");
                }}
                className="mt-2 px-3.5 py-1.5 rounded-xl bg-[#1E293B] text-white text-xs font-semibold cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredCatalog.map(renderIntegrationCard)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
