import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import {
  CATEGORY_LABEL_MAP,
  RECOMMENDED_INTEGRATION_IDS,
  getAccountPhoneNumbers,
  getFreeTestMinuteUsage,
  type AccountPhoneNumber,
  type MarketplaceCategoryId,
} from "./integrationsMeta";
import { useIntegrationStatus, type IntegrationListItem } from "./useIntegrationStatus";
import { useFeatureUpgradeCms } from "../../../../lib/featureUpgradeCmsStore";
import IntegrationsFilterBar from "./components/IntegrationsFilterBar";
import GettingStartedHero from "./components/GettingStartedHero";
import PhoneNumbersStrip from "./components/PhoneNumbersStrip";
import TestCallPanel, { type TestCallPhase } from "./components/TestCallPanel";
import IntegrationCard from "./components/IntegrationCard";
import CategoryTiles from "./components/CategoryTiles";
import IntegrationDetailsDrawer from "./components/IntegrationDetailsDrawer";
import CategoryDetailDrawer from "./components/CategoryDetailDrawer";

export interface ExistingPhoneRow {
  id: number | string;
  label?: string;
  phoneNumber: string;
  country: string;
  priority: number;
  countriesServed: string[];
  processes: string[];
  provider: string;
  inboundOutbound?: string;
  status: boolean;
  isTest?: boolean;
}

interface IntegrationsPageProps {
  integrations: IntegrationListItem[];
  selectedIntegrationId?: string;
  phoneRows: ExistingPhoneRow[];
  phoneNumbersTableNode: React.ReactNode;
  onOpenExistingConfig: (integrationId: string) => void;
  onBuyNumber: () => void;
  onAddNumber: () => void;
  openDetailsRequest?: { id: string; n: number };
}

const VALID_CATS = new Set<MarketplaceCategoryId>([
  "all",
  "telephony",
  "ehr",
  "crm",
  "mailbox",
  "sms",
  "marketing",
]);

export default function IntegrationsPage({
  integrations,
  selectedIntegrationId,
  phoneRows,
  phoneNumbersTableNode,
  onOpenExistingConfig,
  onBuyNumber,
  onAddNumber,
  openDetailsRequest,
}: IntegrationsPageProps) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const topAnchorRef = useRef<HTMLDivElement>(null);

  const rawCat = (searchParams.get("cat") || "all").toLowerCase() as MarketplaceCategoryId;
  const searchQuery = searchParams.get("q") || "";
  const isMyMode =
    searchParams.get("view") === "my" ||
    searchQuery.trim().length > 0 ||
    (rawCat !== "all" && VALID_CATS.has(rawCat));

  const activeCat: MarketplaceCategoryId = isMyMode
    ? rawCat !== "all" && VALID_CATS.has(rawCat)
      ? rawCat
      : "telephony"
    : "all";

  const { statusMap } = useIntegrationStatus(integrations);
  const { entries: cmsEntries } = useFeatureUpgradeCms();

  const cmsMetaMap = useMemo(() => {
    const map: Record<
      string,
      {
        headerTitle?: string;
        headerDescription?: string;
        rating?: string;
        isRecommended: boolean;
        includedInPlan: boolean;
      }
    > = {};
    for (const entry of cmsEntries) {
      if (!entry.isActive) continue;
      map[entry.moduleId] = {
        headerTitle: entry.headerTitle,
        headerDescription: entry.headerDescription,
        rating: entry.rating,
        isRecommended: Boolean(entry.isRecommended),
        includedInPlan: Boolean(entry.includedInPlan),
      };
    }
    return map;
  }, [cmsEntries]);

  const [detailsDrawerIntegrationId, setDetailsDrawerIntegrationId] = useState<string | null>(
    selectedIntegrationId || null
  );
  const [detailsSourceCategory, setDetailsSourceCategory] = useState<
    Exclude<MarketplaceCategoryId, "all"> | null
  >(null);
  const [categoryDrawerId, setCategoryDrawerId] = useState<
    Exclude<MarketplaceCategoryId, "all"> | null
  >(null);

  useEffect(() => {
    if (selectedIntegrationId) {
      setDetailsDrawerIntegrationId(selectedIntegrationId);
    }
  }, [selectedIntegrationId]);

  useEffect(() => {
    if (openDetailsRequest) {
      setDetailsSourceCategory(null);
      setDetailsDrawerIntegrationId(openDetailsRequest.id);
    }
  }, [openDetailsRequest]);

  const [testCallPanelOpen, setTestCallPanelOpen] = useState(false);
  const [testCallPhase, setTestCallPhase] = useState<TestCallPhase>("idle");
  const [activeTestNumberId, setActiveTestNumberId] = useState<string | number>("test-line-1");
  const [copiedNumber, setCopiedNumber] = useState("");
  const [requestSent, setRequestSent] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [requestToolName, setRequestToolName] = useState("");
  const [requestNotes, setRequestNotes] = useState("");

  const scrollToTop = () => {
    try {
      topAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      // ignore
    }
  };

  const accountNumbers = useMemo(() => getAccountPhoneNumbers(phoneRows), [phoneRows]);
  const testNumbers = useMemo(
    () => accountNumbers.filter((n) => n.isTest),
    [accountNumbers]
  );
  const freeMinutesUsage = useMemo(() => getFreeTestMinuteUsage(), []);

  const connectedTotalCount = useMemo(
    () =>
      integrations.filter((item) => statusMap[item.id]?.connected ?? item.connected).length,
    [integrations, statusMap]
  );

  const handleSwitchMode = (mode: "all" | "my") => {
    if (mode === "all") {
      setTestCallPanelOpen(false);
      setSearchParams({}, { replace: false });
    } else {
      const next = new URLSearchParams();
      next.set("view", "my");
      next.set("cat", rawCat !== "all" && VALID_CATS.has(rawCat) ? rawCat : "telephony");
      setSearchParams(next, { replace: false });
    }
  };

  const handleSelectCategory = (cat: MarketplaceCategoryId) => {
    if (cat === "all") {
      handleSwitchMode("all");
      return;
    }
    const next = new URLSearchParams();
    next.set("view", "my");
    next.set("cat", cat);
    setSearchParams(next, { replace: false });
    if (cat !== "telephony") {
      setTestCallPanelOpen(false);
    }
  };

  const handleSearchChange = (q: string) => {
    const next = new URLSearchParams(searchParams);
    if (q) {
      next.set("q", q);
    } else {
      next.delete("q");
    }
    setSearchParams(next, { replace: true });
  };

  const handleClearSearch = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("q");
    setSearchParams(next, { replace: true });
  };

  const handleOpenDetails = (
    integrationId: string,
    fromCategory: Exclude<MarketplaceCategoryId, "all"> | null = null
  ) => {
    setDetailsSourceCategory(fromCategory);
    setDetailsDrawerIntegrationId(integrationId);
  };

  const handleCloseDetails = () => {
    setDetailsDrawerIntegrationId(null);
    setDetailsSourceCategory(null);
    if (selectedIntegrationId) {
      const qs = searchParams.toString();
      navigate(`/settings/integrations${qs ? `?${qs}` : ""}`, { replace: true });
    }
  };

  const handleCopyNumber = async (num: string) => {
    try {
      await navigator.clipboard.writeText(num);
    } catch {
      // clipboard fallback ignored
    }
    setCopiedNumber(num);
    setTimeout(() => {
      setCopiedNumber((prev) => (prev === num ? "" : prev));
    }, 1500);
  };

  const handleStartTestCall = (num: AccountPhoneNumber) => {
    setActiveTestNumberId(num.id);
    setTestCallPhase("idle");
    setTestCallPanelOpen(true);
    if (activeCat !== "telephony") {
      handleSelectCategory("telephony");
    }
    scrollToTop();
  };

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestToolName.trim()) {
      toast.error("Please enter the tool or EHR name");
      return;
    }
    setRequestSent(true);
    setShowRequestModal(false);
    setRequestToolName("");
    setRequestNotes("");
    toast.success("Request noted. Thank you — our integrations team will review it.");
  };

  const qNorm = searchQuery.trim().toLowerCase();
  const hasQuery = isMyMode && qNorm.length > 0;
  const showAll = !isMyMode;
  const showTelephony = isMyMode && !hasQuery && activeCat === "telephony";
  const showNumbersStrip = showAll;
  const inSpecificCategory = isMyMode && !hasQuery && activeCat !== "all";

  const activeCategoryKey = inSpecificCategory
    ? (activeCat as Exclude<MarketplaceCategoryId, "all">)
    : null;
  const activeCategoryLabel = activeCategoryKey ? CATEGORY_LABEL_MAP[activeCategoryKey] : "";

  const searchResults = useMemo(() => {
    if (!hasQuery) return [];
    return integrations.filter((item) => {
      const catLabel = CATEGORY_LABEL_MAP[item.category];
      return `${item.name} ${item.description} ${catLabel}`
        .toLowerCase()
        .includes(qNorm);
    });
  }, [hasQuery, integrations, qNorm]);

  const recommendedItems = useMemo(() => {
    const cmsRecommended = integrations.filter(
      (item) => cmsMetaMap[item.id]?.isRecommended
    );
    if (cmsRecommended.length > 0) return cmsRecommended;
    return integrations.filter((item) => RECOMMENDED_INTEGRATION_IDS.includes(item.id));
  }, [integrations, cmsMetaMap]);

  const includedInPlanItems = useMemo(
    () => integrations.filter((item) => cmsMetaMap[item.id]?.includedInPlan),
    [integrations, cmsMetaMap]
  );

  const categoryItems = useMemo(() => {
    if (!activeCategoryKey) return [];
    return integrations.filter((item) => item.category === activeCategoryKey);
  }, [activeCategoryKey, integrations]);

  const connectedInCategory = useMemo(
    () =>
      categoryItems.filter(
        (item) => statusMap[item.id]?.connected ?? item.connected
      ),
    [categoryItems, statusMap]
  );

  const drawerTargetIntegration = useMemo(() => {
    if (!detailsDrawerIntegrationId) return null;
    return integrations.find((i) => i.id === detailsDrawerIntegrationId) || null;
  }, [detailsDrawerIntegrationId, integrations]);

  const drawerTargetConnected = drawerTargetIntegration
    ? statusMap[drawerTargetIntegration.id]?.connected ?? drawerTargetIntegration.connected
    : false;

  return (
    <div
      ref={topAnchorRef}
      className="w-full space-y-6"
    >
      {/* 1. Header + All / My Integrations Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1
            className="m-0 text-[28px] font-semibold text-[#1E293B]"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            Connect your business stack
          </h1>
          <p className="m-0 text-sm text-[#475569] max-w-[680px] leading-[1.5]">
            Integrate the tools you use daily with Mantra assist
          </p>
        </div>

        <div
          className="inline-flex p-1 bg-slate-100/90 rounded-full border border-slate-200/70 self-start sm:self-auto shrink-0 gap-1"
          role="tablist"
          aria-label="Integrations view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isMyMode}
            onClick={() => handleSwitchMode("all")}
            className={`px-4 py-1.5 rounded-full text-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0] ${
              !isMyMode
                ? "bg-white text-slate-900 font-semibold shadow-[0_1px_3px_rgba(15,23,42,0.08),0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-slate-900/[0.04]"
                : "bg-transparent text-slate-500 hover:text-slate-800 hover:bg-white/60 font-medium"
            }`}
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            All integrations
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isMyMode}
            onClick={() => handleSwitchMode("my")}
            className={`px-4 py-1.5 rounded-full text-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0] ${
              isMyMode
                ? "bg-white text-slate-900 font-semibold shadow-[0_1px_3px_rgba(15,23,42,0.08),0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-slate-900/[0.04]"
                : "bg-transparent text-slate-500 hover:text-slate-800 hover:bg-white/60 font-medium"
            }`}
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {connectedTotalCount > 0 ? `My integrations (${connectedTotalCount})` : "My integrations"}
          </button>
        </div>
      </div>

      {/* 2. Filter Bar Card (only in My integrations mode, without All chip) */}
      {isMyMode && (
        <IntegrationsFilterBar
          activeCat={activeCat}
          searchQuery={searchQuery}
          hideAll={true}
          onSelectCategory={handleSelectCategory}
          onSearchChange={handleSearchChange}
        />
      )}

      {/* 3. Integrations Category Explainer Banner (Explore + no search) */}
      {showAll && (
        <GettingStartedHero
          integrations={integrations}
          onViewCategory={(cat) => setCategoryDrawerId(cat)}
        />
      )}

      {/* 4. Search Results Section */}
      {hasQuery && (
        <section
          aria-label="Search results"
          className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-4"
        >
          <div className="flex justify-between items-center gap-3 flex-wrap">
            <h3
              className="m-0 text-[16px] font-semibold text-[#1E293B]"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Search results
            </h3>
            <button
              type="button"
              onClick={handleClearSearch}
              className="border-0 bg-transparent text-[#1d4ed8] text-xs font-semibold hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0] rounded"
            >
              Clear search
            </button>
          </div>

          {searchResults.length === 0 ? (
            <div className="border-[1.5px] border-dashed border-[#CBD5E1] rounded-xl p-9 text-center text-[#475569] flex flex-col gap-2.5 items-center bg-[#f8fafc]/60">
              <span
                className="text-base font-semibold text-[#1E293B]"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Nothing matches your search
              </span>
              <span className="text-xs">
                Try a tool name or a category, or ask us to build it.
              </span>
              <button
                type="button"
                onClick={() => setShowRequestModal(true)}
                className="mt-1 h-[34px] px-3.5 rounded-xl border-0 bg-[#1E293B] hover:brightness-110 text-white text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0]"
              >
                Request an integration
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
              {searchResults.map((item) => (
                <IntegrationCard
                  key={item.id}
                  integration={item}
                  connected={statusMap[item.id]?.connected ?? item.connected}
                  headerTitle={cmsMetaMap[item.id]?.headerTitle}
                  headerDescription={cmsMetaMap[item.id]?.headerDescription}
                  rating={cmsMetaMap[item.id]?.rating}
                  isRecommended={cmsMetaMap[item.id]?.isRecommended}
                  includedInPlan={cmsMetaMap[item.id]?.includedInPlan}
                  onOpenDetails={handleOpenDetails}
                  onManage={onOpenExistingConfig}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* 5. Your Phone Numbers Strip (All + Telephony) */}
      {showNumbersStrip && (
        <PhoneNumbersStrip
          testNumbers={testNumbers}
          freeMinutesUsage={freeMinutesUsage}
          copiedNumber={copiedNumber}
          onCopyNumber={handleCopyNumber}
          onPlaceTestCall={handleStartTestCall}
          onBuyNumber={onBuyNumber}
          onAddNumber={onAddNumber}
        />
      )}

      {/* Test Call Panel (Telephony + open) */}
      {showTelephony && testCallPanelOpen && (
        <TestCallPanel
          fromTestNumberId={activeTestNumberId}
          phase={testCallPhase}
          onPhaseChange={setTestCallPhase}
          onTestCallComplete={() => {}}
          onClose={() => {
            setTestCallPanelOpen(false);
            setTestCallPhase("idle");
          }}
        />
      )}

      {/* Telephony Numbers & Routing Table Section */}
      {showTelephony && (
        <section
          aria-label="Phone numbers and routing"
          className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-3"
        >
          {phoneNumbersTableNode}
          <p className="m-0 text-xs text-[#64748b]">
            Test numbers cannot be deleted, but you can turn them off once your own number is live.
          </p>
        </section>
      )}

      {/* 6. Recommended to Get Started (All + no search) */}
      {showAll && (
        <section
          aria-label="Recommended to get started"
          className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-4"
        >
          <div>
            <h3
              className="m-0 text-[16px] font-semibold text-[#1E293B]"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Recommended to get started
            </h3>
            <p className="m-0 mt-0.5 text-xs text-[#64748b]">
              Most clinics connect one of these first to unlock scheduling and patient follow-ups.
            </p>
          </div>

          <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
            {recommendedItems.map((item) => (
              <IntegrationCard
                key={item.id}
                integration={item}
                connected={statusMap[item.id]?.connected ?? item.connected}
                headerTitle={cmsMetaMap[item.id]?.headerTitle}
                headerDescription={cmsMetaMap[item.id]?.headerDescription}
                rating={cmsMetaMap[item.id]?.rating}
                isRecommended={cmsMetaMap[item.id]?.isRecommended}
                includedInPlan={cmsMetaMap[item.id]?.includedInPlan}
                hideRecommendedTag={true}
                onOpenDetails={handleOpenDetails}
                onManage={onOpenExistingConfig}
              />
            ))}
          </div>
        </section>
      )}

      {/* 6b. Included in Your Plan (All + no search) */}
      {showAll && includedInPlanItems.length > 0 && (
        <section
          aria-label="Included in your plan"
          className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h3
                className="m-0 text-[16px] font-semibold text-[#1E293B]"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Included in your plan
              </h3>
              <p className="m-0 mt-0.5 text-xs text-[#64748b]">
                Ready to connect at no extra charge with your current subscription.
              </p>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#ecfdf5] text-[#047857] tabular-nums">
              {includedInPlanItems.length} included
            </span>
          </div>

          <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
            {includedInPlanItems.map((item) => (
              <IntegrationCard
                key={item.id}
                integration={item}
                connected={statusMap[item.id]?.connected ?? item.connected}
                headerTitle={cmsMetaMap[item.id]?.headerTitle}
                headerDescription={cmsMetaMap[item.id]?.headerDescription}
                rating={cmsMetaMap[item.id]?.rating}
                isRecommended={cmsMetaMap[item.id]?.isRecommended}
                includedInPlan={true}
                hideIncludedInPlanTag={true}
                onOpenDetails={handleOpenDetails}
                onManage={onOpenExistingConfig}
              />
            ))}
          </div>
        </section>
      )}

      {/* 7. Category View Sections (Your connected integrations + Available integrations) */}
      {inSpecificCategory && activeCategoryKey && (
        <>
          {/* Connected Integrations in this category (no redundant heading/subtext) */}
          {!showTelephony && (
            <section
              aria-label={`Your ${activeCategoryLabel} integrations`}
              className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-2xs"
            >
              {connectedInCategory.length === 0 ? (
                <div className="border-[1.5px] border-dashed border-[#CBD5E1] rounded-xl p-6 text-center bg-[#f8fafc]/70 flex flex-col items-center gap-1">
                  <span className="text-sm font-semibold text-[#1E293B]">
                    No {activeCategoryLabel} integrations connected yet
                  </span>
                  <span className="text-xs text-[#64748b]">
                    Select any integration below to review details and connect your account.
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
                  {connectedInCategory.map((item) => (
                    <IntegrationCard
                      key={item.id}
                      integration={item}
                      connected={true}
                      headerTitle={cmsMetaMap[item.id]?.headerTitle}
                      headerDescription={cmsMetaMap[item.id]?.headerDescription}
                      rating={cmsMetaMap[item.id]?.rating}
                      isRecommended={cmsMetaMap[item.id]?.isRecommended}
                      includedInPlan={cmsMetaMap[item.id]?.includedInPlan}
                      onOpenDetails={handleOpenDetails}
                      onManage={onOpenExistingConfig}
                    />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Available Integrations in this category */}
          <section
            aria-label={
              showTelephony
                ? "Connect your own telephony provider"
                : `Available ${activeCategoryLabel} integrations`
            }
            className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-4"
          >
            <div>
              <h3
                className="m-0 text-[16px] font-semibold text-[#1E293B]"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {showTelephony
                  ? "Connect your own telephony provider"
                  : `Available ${activeCategoryLabel} integrations`}
              </h3>
              <p className="m-0 mt-0.5 text-xs text-[#64748b]">
                {showTelephony
                  ? "Bring your existing SIP trunk or cloud telephony account."
                  : "Built-in connections ready to configure in a few minutes."}
              </p>
            </div>

            <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
              {showTelephony && (
                <div className="border-[1.5px] border-dashed border-[#CBD5E1] rounded-xl p-4 flex flex-col gap-3 justify-between bg-[#f8fafc] h-full">
                  <div className="flex flex-col gap-1">
                    <span
                      className="text-[15px] font-semibold text-[#1E293B]"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      Don't have a number yet? Get one today.
                    </span>
                    <span className="text-xs text-[#475569] leading-[1.5]">
                      Buy a new number in minutes and let your AI agents start taking and making calls right away.
                    </span>
                  </div>

                  <div className="flex gap-2 flex-wrap mt-auto">
                    <button
                      type="button"
                      onClick={onBuyNumber}
                      className="h-8 px-4 rounded-xl border-0 bg-[#1E293B] hover:brightness-110 text-white text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0]"
                    >
                      Buy number
                    </button>
                  </div>
                </div>
              )}

              {(showTelephony
                ? [
                    ...connectedInCategory,
                    ...categoryItems.filter((item) => !connectedInCategory.some((c) => c.id === item.id)),
                  ]
                : categoryItems.filter((item) => !connectedInCategory.some((c) => c.id === item.id))
              ).map((item) => (
                <IntegrationCard
                  key={item.id}
                  integration={item}
                  connected={statusMap[item.id]?.connected ?? item.connected}
                  headerTitle={cmsMetaMap[item.id]?.headerTitle}
                  headerDescription={cmsMetaMap[item.id]?.headerDescription}
                  rating={cmsMetaMap[item.id]?.rating}
                  isRecommended={cmsMetaMap[item.id]?.isRecommended}
                  includedInPlan={cmsMetaMap[item.id]?.includedInPlan}
                  onOpenDetails={handleOpenDetails}
                  onManage={onOpenExistingConfig}
                />
              ))}
            </div>
          </section>
        </>
      )}

      {/* 8. Browse by Category Tiles (All + no search) */}
      {showAll && (
        <CategoryTiles
          integrations={integrations}
          onSelectCategory={(cat) => {
            setCategoryDrawerId(cat);
          }}
        />
      )}

      {/* 9. Can't find your tool? CTA */}
      {showAll && (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-2xs flex justify-between items-center gap-4 flex-wrap">
          <div className="flex flex-col gap-1">
            <span
              className="text-base font-semibold text-[#1E293B]"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Can&apos;t find your tool?
            </span>
            <span className="text-xs text-[#475569]">
              Tell us what you use. We prioritise requests that come from live clinics, or you can connect any system with a Custom API or Webhook.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowRequestModal(true)}
            className="h-9 px-4 rounded-xl border-0 bg-[#1E293B] hover:brightness-110 text-white text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0]"
          >
            {requestSent ? "Request noted. Thank you" : "Request an integration"}
          </button>
        </div>
      )}

      {/* Category Detail Slide-Over Drawer (vertical list with connected first) */}
      <CategoryDetailDrawer
        categoryId={categoryDrawerId}
        integrations={integrations}
        statusMap={statusMap}
        onClose={() => setCategoryDrawerId(null)}
        onSelectIntegration={(integrationId) => {
          const sourceCat = categoryDrawerId;
          setCategoryDrawerId(null);
          handleOpenDetails(integrationId, sourceCat);
        }}
      />

      {/* Integration Details Slide-Over Drawer */}
      <IntegrationDetailsDrawer
        isOpen={Boolean(drawerTargetIntegration)}
        integration={drawerTargetIntegration}
        connected={drawerTargetConnected}
        onClose={handleCloseDetails}
        onBackToCategory={
          detailsSourceCategory
            ? () => {
                const targetCat = detailsSourceCategory;
                setDetailsDrawerIntegrationId(null);
                setDetailsSourceCategory(null);
                setCategoryDrawerId(targetCat);
              }
            : undefined
        }
        onContinueOrManage={(id) => {
          // Close the details drawer first so the config drawer isn't hidden behind it
          setDetailsDrawerIntegrationId(null);
          setDetailsSourceCategory(null);
          onOpenExistingConfig(id);
        }}
      />

      {/* Request Integration Modal */}
      {showRequestModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
          onClick={() => setShowRequestModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Request an integration"
            className="bg-white border border-[#E2E8F0] rounded-2xl w-full max-w-md p-6 shadow-xl flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3
                className="m-0 text-base font-semibold text-[#1E293B]"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Request an integration
              </h3>
              <p className="m-0 mt-1 text-xs text-[#475569]">
                Tell us which EHR, CRM, or messaging tool your clinic uses.
              </p>
            </div>

            <form onSubmit={handleSubmitRequest} className="flex flex-col gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                  Tool or platform name
                </span>
                <input
                  type="text"
                  value={requestToolName}
                  onChange={(e) => setRequestToolName(e.target.value)}
                  placeholder="e.g. Jane App, SimplePractice, Kareo"
                  className="h-[38px] px-3 rounded-xl border border-[#E2E8F0] text-xs text-[#1E293B] outline-none focus:border-[#1456f0] focus:ring-2 focus:ring-[#1456f0]/15"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                  What should it sync? (optional)
                </span>
                <textarea
                  value={requestNotes}
                  onChange={(e) => setRequestNotes(e.target.value)}
                  rows={3}
                  placeholder="Appointments, patient records, billing..."
                  className="p-3 rounded-xl border border-[#E2E8F0] text-xs text-[#1E293B] outline-none focus:border-[#1456f0] focus:ring-2 focus:ring-[#1456f0]/15 resize-none"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRequestModal(false)}
                  className="h-9 px-4 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#1E293B] hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-xl border-0 bg-[#1E293B] text-white text-xs font-semibold hover:brightness-110 cursor-pointer"
                >
                  Submit request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
