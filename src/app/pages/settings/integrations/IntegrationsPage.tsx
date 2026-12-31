import React, { useEffect, useMemo, useRef, useState } from "react";
import { useOrganization } from "../../../context/OrganizationContext";
import { isIndia } from "../../../../lib/abdm";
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
import { useAdminIntegrations } from "../../../../lib/adminIntegrationsStore";
import IntegrationsFilterBar from "./components/IntegrationsFilterBar";
import GettingStartedHero from "./components/GettingStartedHero";
import PhoneNumbersStrip from "./components/PhoneNumbersStrip";
import TestCallDialog from "./components/TestCallDialog";
import IntegrationRequestDrawer from "./components/IntegrationRequestDrawer";
import IntegrationCard from "./components/IntegrationCard";
import CategoryTiles from "./components/CategoryTiles";
import IntegrationDetailsDrawer from "./components/IntegrationDetailsDrawer";
import CategoryDetailDrawer from "./components/CategoryDetailDrawer";
import VideoMeetingConfigDrawer from "../../../components/integrations/VideoMeetingConfigDrawer";
import AdLeadSourcesPanel from "./components/AdLeadSourcesPanel";
import AddLeadSourceDrawer from "./components/AddLeadSourceDrawer";
import ConnectAdAccountDrawer from "./components/ConnectAdAccountDrawer";
import AbdmConfigDrawer from "./components/AbdmConfigDrawer";
import LeadSourceDetailDrawer from "./components/LeadSourceDetailDrawer";
import type { AdPlatform } from "../../../../lib/adLeadSourcesStore";
import { getVideoAccounts, getVideoProvider, isVideoProviderId } from "../../../../lib/videoMeetingsStore";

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
  "telephony",
  "video-meetings",
  "ehr",
  "crm",
  "marketing",
  "ad-marketing",
  "medical-compliances",
]);

export default function IntegrationsPage({
  integrations: allIntegrations,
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

  // `category` is the public deep-link param (/integrations?category=video-meetings); `cat` is the legacy one.
  const rawCatParam = (searchParams.get("category") || searchParams.get("cat") || "telephony").toLowerCase();
  const rawCat = (rawCatParam === "mailbox" || rawCatParam === "sms" ? "marketing" : rawCatParam) as MarketplaceCategoryId;
  const searchQuery = searchParams.get("q") || "";
  const activeCat: MarketplaceCategoryId = VALID_CATS.has(rawCat) ? rawCat : "telephony";

  // ABDM is an India feature: other organizations do not see it in the list at all.
  const { activeOrganization: abdmOrg } = useOrganization();
  const integrations = useMemo(
    () => (isIndia(abdmOrg?.country) ? allIntegrations : allIntegrations.filter((item) => item.id !== "abdm")),
    [allIntegrations, abdmOrg?.country]
  );
  const { statusMap } = useIntegrationStatus(integrations);
  const { entries: cmsEntries } = useFeatureUpgradeCms();
  const { states: adminIntegrationStates } = useAdminIntegrations();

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

  // Video Meetings drawers: details (tabs) and accounts config. Deep link:
  // ?category=video-meetings&provider=zoom&drawer=config
  const [videoConfigProviderId, setVideoConfigProviderId] = useState<string | null>(null);
  const [addLeadSourceOpen, setAddLeadSourceOpen] = useState(false);
  const [addLeadSourcePlatform, setAddLeadSourcePlatform] = useState<AdPlatform | undefined>(undefined);
  const [connectAccountPlatform, setConnectAccountPlatform] = useState<AdPlatform | null>(null);
  const [abdmConfigOpen, setAbdmConfigOpen] = useState(false);
  const [selectedLeadSourceId, setSelectedLeadSourceId] = useState<string | null>(null);
  const deepLinkHandled = useRef<string>("");
  useEffect(() => {
    const provider = searchParams.get("provider");
    const drawer = searchParams.get("drawer");
    const key = `${provider}|${drawer}`;
    if (!provider || !isVideoProviderId(provider) || deepLinkHandled.current === key) return;
    deepLinkHandled.current = key;
    if (drawer === "config") setVideoConfigProviderId(provider);
    else setDetailsDrawerIntegrationId(provider);
  }, [searchParams]);

  const handleManage = (id: string) => {
    if (id === "abdm") {
      setDetailsDrawerIntegrationId(null);
      setAbdmConfigOpen(true);
      return;
    }
    if (id === "facebook-leads" || id === "instagram-leads" || id === "google-ads-leads") {
      setDetailsDrawerIntegrationId(null);
      setConnectAccountPlatform(
        id === "facebook-leads" ? "facebook" : id === "instagram-leads" ? "instagram" : "google"
      );
      return;
    }
    if (isVideoProviderId(id)) {
      setDetailsDrawerIntegrationId(null);
      setVideoConfigProviderId(id);
      return;
    }
    onOpenExistingConfig(id);
  };

  const [testCallNumber, setTestCallNumber] = useState<AccountPhoneNumber | null>(null);
  const [activeTestNumberId, setActiveTestNumberId] = useState<string | number>("test-line-1");
  const [copiedNumber, setCopiedNumber] = useState("");
  const [showRequestModal, setShowRequestModal] = useState(false);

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

  const categoryCounts = useMemo(() => {
    const counts: Record<Exclude<MarketplaceCategoryId, "all">, number> = {
      telephony: 0,
      "video-meetings": 0,
      ehr: 0,
      crm: 0,
      marketing: 0,
      "ad-marketing": 0,
      "medical-compliances": 0,
    };
    for (const item of integrations) {
      if (item.category in counts) {
        counts[item.category] += 1;
      }
    }
    return counts;
  }, [integrations]);

  const handleSelectCategory = (cat: MarketplaceCategoryId) => {
    const next = new URLSearchParams();
    if (cat !== "all") {
      next.set("cat", cat);
    }
    setSearchParams(next, { replace: false });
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
    setTestCallNumber(num);
  };

  const qNorm = searchQuery.trim().toLowerCase();
  const hasQuery = qNorm.length > 0;
  const showAll = !hasQuery && activeCat === "all";
  const showTelephony = !hasQuery && activeCat === "telephony";
  const showAdMarketing = !hasQuery && activeCat === "ad-marketing";
  const showNumbersStrip = showAll;
  const inSpecificCategory = !hasQuery && activeCat !== "all";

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

  // Video providers feed the shared details drawer with provider config only.
  const videoStaticContent = useMemo(() => {
    const id = drawerTargetIntegration?.id;
    const p = id && isVideoProviderId(id) ? getVideoProvider(id) : null;
    if (!p) return undefined;
    return {
      rating: p.rating,
      sections: [
        {
          id: `${p.id}-what`,
          heading: `What ${p.name} does in MantraAssist`,
          description: p.description,
          keyPoints: p.features.map((f, i) => ({ id: `${p.id}-f${i}`, title: f.title, description: f.description, resourceType: "none" as const })),
        },
      ],
    };
  }, [drawerTargetIntegration?.id]);


  const drawerTargetConnected = drawerTargetIntegration
    ? statusMap[drawerTargetIntegration.id]?.connected ?? drawerTargetIntegration.connected
    : false;

  return (
    <div
      ref={topAnchorRef}
      className="w-full space-y-6"
    >
      {/* 1. Header */}
      <div className="flex flex-col gap-1">
        <h1
          className="m-0 text-[28px] font-semibold text-fg-soft-alt"
          style={{ fontFamily: "Outfit, sans-serif" }}
        >
          Connect your business stack
        </h1>
        <p className="m-0 text-sm text-fg-tertiary-alt2 max-w-[680px] leading-[1.5]">
          Integrate the tools you use daily with Mantra assist
        </p>
      </div>

      {/* 2. Single Toolbar Row: Category Dropdown, Search, Request Integration */}
      <IntegrationsFilterBar
        activeCat={activeCat}
        searchQuery={searchQuery}
        categoryCounts={categoryCounts}
        onSelectCategory={handleSelectCategory}
        onSearchChange={handleSearchChange}
        onRequestIntegration={() => setShowRequestModal(true)}
      />

      {/* 3. Integrations Category Explainer Banner (All categories + no search) */}
      {showAll && (
        <GettingStartedHero
          integrations={integrations}
          onViewCategory={(cat) => handleSelectCategory(cat)}
        />
      )}

      {/* 4. Search Results Section */}
      {hasQuery && (
        <section
          aria-label="Search results"
          className="bg-surface border border-line rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-4"
        >
          <div className="flex justify-between items-center gap-3 flex-wrap">
            <h3
              className="m-0 text-[16px] font-semibold text-fg-soft-alt"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Search results
            </h3>
            <button
              type="button"
              onClick={handleClearSearch}
              className="border-0 bg-transparent text-primary-fg-700-alt text-xs font-semibold hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded"
            >
              Clear search
            </button>
          </div>

          {searchResults.length === 0 ? (
            <div className="border-[1.5px] border-dashed border-line-strong rounded-xl p-9 text-center text-fg-tertiary-alt2 flex flex-col gap-2.5 items-center bg-surface-subtle/60">
              <span
                className="text-base font-semibold text-fg-soft-alt"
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
                className="mt-1 h-[34px] px-3.5 rounded-xl border-0 bg-emphasis-soft-alt3 hover:brightness-110 text-fg-on-emphasis text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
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
                  unavailable={adminIntegrationStates[item.id]?.active === false}
                  headerTitle={cmsMetaMap[item.id]?.headerTitle}
                  headerDescription={cmsMetaMap[item.id]?.headerDescription}
                  rating={cmsMetaMap[item.id]?.rating}
                  isRecommended={cmsMetaMap[item.id]?.isRecommended}
                  includedInPlan={cmsMetaMap[item.id]?.includedInPlan}
                  onOpenDetails={handleOpenDetails}
                  onManage={handleManage}
                  accountCount={isVideoProviderId(item.id) ? getVideoAccounts(item.id).length : undefined}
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

      <TestCallDialog number={testCallNumber} onClose={() => setTestCallNumber(null)} />

      {/* Telephony Numbers & Routing Table Section */}
      {showTelephony && (
        <section
          aria-label="Phone numbers and routing"
          className="bg-surface border border-line rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-3"
        >
          {phoneNumbersTableNode}
          <p className="m-0 text-xs text-fg-muted-alt2">
            Test numbers cannot be deleted, but you can turn them off once your own number is live.
          </p>
        </section>
      )}

      {/* Marketing (Ad Lead Sources) Panel */}
      {showAdMarketing && (
        <AdLeadSourcesPanel
          onAddLeadSource={(plat) => {
            setAddLeadSourcePlatform(plat);
            setAddLeadSourceOpen(true);
          }}
          onSelectSource={(src) => setSelectedLeadSourceId(src.id)}
        />
      )}

      {/* 6. Recommended to Get Started (All + no search) */}
      {showAll && (
        <section
          aria-label="Recommended to get started"
          className="bg-surface border border-line rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-4"
        >
          <div>
            <h3
              className="m-0 text-[16px] font-semibold text-fg-soft-alt"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Recommended to get started
            </h3>
            <p className="m-0 mt-0.5 text-xs text-fg-muted-alt2">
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
                onManage={handleManage}
                  accountCount={isVideoProviderId(item.id) ? getVideoAccounts(item.id).length : undefined}
              />
            ))}
          </div>
        </section>
      )}

      {/* 6b. Included in Your Plan (All + no search) */}
      {showAll && includedInPlanItems.length > 0 && (
        <section
          aria-label="Included in your plan"
          className="bg-surface border border-line rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h3
                className="m-0 text-[16px] font-semibold text-fg-soft-alt"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Included in your plan
              </h3>
              <p className="m-0 mt-0.5 text-xs text-fg-muted-alt2">
                Ready to connect at no extra charge with your current subscription.
              </p>
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-success-50 text-success-fg-700-alt tabular-nums">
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
                onManage={handleManage}
                  accountCount={isVideoProviderId(item.id) ? getVideoAccounts(item.id).length : undefined}
              />
            ))}
          </div>
        </section>
      )}

      {/* 7. Category View Sections (Your connected integrations + Available integrations) */}
      {inSpecificCategory && activeCategoryKey && (
        <>
          {/* Connected Integrations in this category (no redundant heading/subtext) */}
          {!showTelephony && !showAdMarketing && (
            <section
              aria-label={`Your ${activeCategoryLabel} integrations`}
              className="bg-surface border border-line rounded-2xl p-5 sm:p-6 shadow-2xs"
            >
              {connectedInCategory.length === 0 ? (
                <div className="border-[1.5px] border-dashed border-line-strong rounded-xl p-6 text-center bg-surface-subtle/70 flex flex-col items-center gap-1">
                  <span className="text-sm font-semibold text-fg-soft-alt">
                    No {activeCategoryLabel} integrations connected yet
                  </span>
                  <span className="text-xs text-fg-muted-alt2">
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
                      onManage={handleManage}
                  accountCount={isVideoProviderId(item.id) ? getVideoAccounts(item.id).length : undefined}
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
            className="bg-surface border border-line rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-4"
          >
            <div>
              <h3
                className="m-0 text-[16px] font-semibold text-fg-soft-alt"
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                {showTelephony
                  ? "Connect your own telephony provider"
                  : `Available ${activeCategoryLabel} integrations`}
              </h3>
              <p className="m-0 mt-0.5 text-xs text-fg-muted-alt2">
                {showTelephony
                  ? "Bring your existing SIP trunk or cloud telephony account."
                  : "Built-in connections ready to configure in a few minutes."}
              </p>
            </div>

            <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
              {showTelephony && (
                <div className="border-[1.5px] border-dashed border-line-strong rounded-xl p-4 flex flex-col gap-3 justify-between bg-surface-subtle h-full">
                  <div className="flex flex-col gap-1">
                    <span
                      className="text-[15px] font-semibold text-fg-soft-alt"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      Don't have a number yet? Get one today.
                    </span>
                    <span className="text-xs text-fg-tertiary-alt2 leading-[1.5]">
                      Buy a new number in minutes and let your AI agents start taking and making calls right away.
                    </span>
                  </div>

                  <div className="flex gap-2 flex-wrap mt-auto">
                    <button
                      type="button"
                      onClick={onBuyNumber}
                      className="h-8 px-4 rounded-xl border-0 bg-emphasis-soft-alt3 hover:brightness-110 text-fg-on-emphasis text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                    >
                      Buy number
                    </button>
                  </div>
                </div>
              )}

              {(showTelephony || showAdMarketing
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
                  unavailable={adminIntegrationStates[item.id]?.active === false}
                  headerTitle={cmsMetaMap[item.id]?.headerTitle}
                  headerDescription={cmsMetaMap[item.id]?.headerDescription}
                  rating={cmsMetaMap[item.id]?.rating}
                  isRecommended={cmsMetaMap[item.id]?.isRecommended}
                  includedInPlan={cmsMetaMap[item.id]?.includedInPlan}
                  onOpenDetails={handleOpenDetails}
                  onManage={handleManage}
                  accountCount={isVideoProviderId(item.id) ? getVideoAccounts(item.id).length : undefined}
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
            handleSelectCategory(cat);
          }}
        />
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
      <VideoMeetingConfigDrawer
        isOpen={Boolean(videoConfigProviderId)}
        providerId={videoConfigProviderId}
        onClose={() => setVideoConfigProviderId(null)}
        onHowItWorks={(id) => {
          setDetailsSourceCategory(null);
          setDetailsDrawerIntegrationId(id);
        }}
      />

      <IntegrationDetailsDrawer
        isOpen={Boolean(drawerTargetIntegration)}
        integration={drawerTargetIntegration}
        staticContent={videoStaticContent}
        connectLabel={drawerTargetIntegration && isVideoProviderId(drawerTargetIntegration.id) ? "Connect" : undefined}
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
          if (id === "abdm") {
            setAbdmConfigOpen(true);
            return;
          }
          if (id === "facebook-leads" || id === "instagram-leads" || id === "google-ads-leads") {
            setConnectAccountPlatform(
              id === "facebook-leads" ? "facebook" : id === "instagram-leads" ? "instagram" : "google"
            );
            return;
          }
          if (isVideoProviderId(id)) {
            setVideoConfigProviderId(id);
            return;
          }
          onOpenExistingConfig(id);
        }}
      />

      <ConnectAdAccountDrawer
        isOpen={Boolean(connectAccountPlatform)}
        platform={connectAccountPlatform}
        onClose={() => setConnectAccountPlatform(null)}
      />

      <AbdmConfigDrawer
        isOpen={abdmConfigOpen}
        onClose={() => setAbdmConfigOpen(false)}
      />

      <AddLeadSourceDrawer
        isOpen={addLeadSourceOpen}
        initialPlatform={addLeadSourcePlatform}
        onClose={() => setAddLeadSourceOpen(false)}
      />

      <LeadSourceDetailDrawer
        sourceId={selectedLeadSourceId}
        onClose={() => setSelectedLeadSourceId(null)}
      />

      <IntegrationRequestDrawer isOpen={showRequestModal} onClose={() => setShowRequestModal(false)} />
    </div>
  );
}
