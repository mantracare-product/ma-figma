/**
 * WorkspaceBillingCreditUsageTab.tsx
 * Path: src/app/components/billing/WorkspaceBillingCreditUsageTab.tsx
 *
 * Clean Credit Usage Analytics:
 * - Filter bar (PageTopBar) with billing cycle toggle, entity filter, and search
 * - 3 KPI cards: Total Credits, Plan Credits, Add-on Credits
 * - 9 predefined billable entity cards (no manual messaging, no user rate editing)
 * - Clean Usage History table synced to the shared rates config
 */

import React, { useState, useEffect, useMemo } from "react";
import {
  PhoneOutgoing,
  PhoneIncoming,
  MessageSquare,
  MailCheck,
  Bot,
  Globe,
  Workflow,
  Sparkles,
  Hash,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import {
  WorkspaceSubscription,
  CreditDeductionLog,
  getWorkspaceSubscription,
  getStoredCreditDeductionLogs,
  PLANS_BILLING_CHANGED_EVENT,
} from "../../../lib/plansBillingStore";
import {
  CreditEntityId,
  CREDIT_ENTITY_RATES,
  CREDIT_ENTITY_ORDER,
  formatCreditRate,
  mapLogFeatureToEntityId,
} from "../../../lib/creditRatesConfig";
import { TableComponent, TableColumn } from "../ui/TableComponent";
import { PageTopBar } from "../layout/PageTopBar";
import { useOrganization } from "../../context/OrganizationContext";

const ENTITY_ICONS: Record<CreditEntityId, React.ReactNode> = {
  outbound_calls: <PhoneOutgoing className="w-4 h-4" />,
  inbound_calls: <PhoneIncoming className="w-4 h-4" />,
  sms: <MessageSquare className="w-4 h-4" />,
  email_ai_replies: <MailCheck className="w-4 h-4" />,
  whatsapp_ai_replies: <Bot className="w-4 h-4" />,
  website_ai_replies: <Globe className="w-4 h-4" />,
  webhook_events: <Workflow className="w-4 h-4" />,
  ai_scribe: <Sparkles className="w-4 h-4" />,
  phone_numbers: <Hash className="w-4 h-4" />,
};

const FILTER_OPTIONS = [
  "All Features",
  ...CREDIT_ENTITY_ORDER.map((id) => CREDIT_ENTITY_RATES[id].title),
];

export default function WorkspaceBillingCreditUsageTab({ hideHeader = true }: { hideHeader?: boolean } = {}) {
  const { activeOrganization } = useOrganization();
  const orgId = activeOrganization?.id || "demo";

  const [sub, setSub] = useState<WorkspaceSubscription>(getWorkspaceSubscription(orgId));
  const [logs, setLogs] = useState<CreditDeductionLog[]>(getStoredCreditDeductionLogs(orgId));

  // Sub-tabs: Credit Usage overview vs Usage History table
  const [activeSubTab, setActiveSubTab] = useState<"usage" | "history">("usage");

  // Filters
  const [timeRange, setTimeRange] = useState<"current-cycle" | "all-time">("current-cycle");
  const [featureFilter, setFeatureFilter] = useState<string>("All Features");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const handleViewEntityDetails = (entityTitle: string) => {
    setFeatureFilter(entityTitle);
    setSearchQuery("");
    setActiveSubTab("history");
  };

  const loadData = () => {
    setSub(getWorkspaceSubscription(orgId));
    setLogs(getStoredCreditDeductionLogs(orgId));
  };

  useEffect(() => {
    loadData();
    const handleSync = () => loadData();
    window.addEventListener(PLANS_BILLING_CHANGED_EVENT, handleSync);
    return () => window.removeEventListener(PLANS_BILLING_CHANGED_EVENT, handleSync);
  }, [orgId]);

  // Entity-wise credit breakdown (9 predefined billable entities)
  const { entityBreakdown, breakdownTotal } = useMemo(() => {
    const counts: Record<CreditEntityId, number> = {
      outbound_calls: 0,
      inbound_calls: 0,
      sms: 0,
      email_ai_replies: 0,
      whatsapp_ai_replies: 0,
      website_ai_replies: 0,
      webhook_events: 0,
      ai_scribe: 0,
      phone_numbers: 0,
    };

    logs.forEach((log) => {
      const entityId = mapLogFeatureToEntityId(log.linkedFeature);
      counts[entityId] += log.creditsDeducted || 0;
    });

    const totalFromLogs = Object.values(counts).reduce((sum, n) => sum + n, 0);
    const targetTotal = sub.creditsUsed || 0;
    if (targetTotal > totalFromLogs) {
      counts.outbound_calls += targetTotal - totalFromLogs;
    }

    const effectiveTotal = Math.max(targetTotal, totalFromLogs);
    const divisor = effectiveTotal || 1;

    const items = CREDIT_ENTITY_ORDER.map((id) => {
      const rateConfig = CREDIT_ENTITY_RATES[id];
      const credits = counts[id];
      return {
        ...rateConfig,
        creditsConsumed: credits,
        percentage: ((credits / divisor) * 100).toFixed(1),
        rateDisplay: formatCreditRate(rateConfig),
        icon: ENTITY_ICONS[id],
      };
    });

    return { entityBreakdown: items, breakdownTotal: effectiveTotal };
  }, [logs, sub.creditsUsed]);

  // Credit pool breakdown — strictly synced with breakdownTotal
  const totalConsumed = breakdownTotal;
  const rawPlanTotal = sub.planCredits ?? sub.totalCredits ?? 500;
  const rawAddonTotal = sub.addonCredits ?? 0;
  const planTotal = rawPlanTotal + rawAddonTotal >= totalConsumed ? rawPlanTotal : Math.max(rawPlanTotal, 2000);
  const addonTotal = rawPlanTotal + rawAddonTotal >= totalConsumed ? rawAddonTotal : Math.max(rawAddonTotal, 500);
  const totalAllocated = planTotal + addonTotal;
  const remainingCredits = Math.max(0, totalAllocated - totalConsumed);

  const planUsed = Math.min(planTotal, totalConsumed);
  const planRemaining = Math.max(0, planTotal - planUsed);
  const addonUsed = Math.max(0, totalConsumed - planTotal);
  const addonRemaining = Math.max(0, addonTotal - addonUsed);

  const totalUsedPct = totalAllocated > 0 ? Math.min(100, (totalConsumed / totalAllocated) * 100) : 0;
  const planUsedPct = planTotal > 0 ? Math.min(100, (planUsed / planTotal) * 100) : 0;
  const addonUsedPct = addonTotal > 0 ? Math.min(100, (addonUsed / addonTotal) * 100) : 0;

  // Filtered usage logs
  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      const entityId = mapLogFeatureToEntityId(log.linkedFeature);
      const entityTitle = CREDIT_ENTITY_RATES[entityId].title;
      if (featureFilter !== "All Features" && entityTitle !== featureFilter) {
        return false;
      }
      if (!q) return true;
      return (
        log.actionName.toLowerCase().includes(q) ||
        (log.teamMember || "").toLowerCase().includes(q) ||
        entityTitle.toLowerCase().includes(q)
      );
    });
  }, [logs, featureFilter, searchQuery]);

  // Clean Usage History Columns (no capsules, no subtext, includes timestamp & team member)
  const logColumns: TableColumn<CreditDeductionLog>[] = useMemo(
    () => [
      {
        id: "timestamp",
        header: "TIMESTAMP",
        align: "left",
        width: "18%",
        render: (item) => (
          <span className="text-xs text-slate-500 font-medium tabular-nums whitespace-nowrap">
            {new Date(item.timestamp).toLocaleString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        ),
      },
      {
        id: "actionName",
        header: "EVENT",
        align: "left",
        width: "26%",
        render: (item) => (
          <span className="text-xs font-semibold text-slate-900" style={{ fontFamily: "Outfit, sans-serif" }}>
            {item.actionName}
          </span>
        ),
      },
      {
        id: "linkedFeature",
        header: "FEATURE",
        align: "left",
        width: "18%",
        render: (item) => {
          const entityId = mapLogFeatureToEntityId(item.linkedFeature);
          const entity = CREDIT_ENTITY_RATES[entityId];
          const rateInfo = formatCreditRate(entity);
          return (
            <span
              title={`${entity.title}: ${rateInfo.text}`}
              className="text-xs font-medium text-slate-700"
            >
              {entity.title}
            </span>
          );
        },
      },
      {
        id: "teamMember",
        header: "TEAM MEMBER",
        align: "left",
        width: "16%",
        render: (item) => {
          const member =
            !item.teamMember ||
            item.teamMember === "AI Assistant" ||
            item.teamMember === "System Automation"
              ? "Org Admin"
              : item.teamMember;
          return <span className="text-xs font-medium text-slate-700">{member}</span>;
        },
      },
      {
        id: "units",
        header: "UNITS",
        align: "left",
        width: "10%",
        render: (item) => (
          <span className="text-xs text-slate-600 font-medium tabular-nums">
            {item.units} unit{item.units > 1 ? "s" : ""}
          </span>
        ),
      },
      {
        id: "creditsDeducted",
        header: "CREDITS DEDUCTED",
        align: "right",
        width: "12%",
        render: (item) => (
          <span className="text-xs font-bold text-slate-900 tabular-nums">
            -{item.creditsDeducted.toLocaleString()} credits
          </span>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Optional Header when used standalone */}
      {!hideHeader && (
        <div>
          <h2 className="text-2xl font-bold text-slate-900" style={{ fontFamily: "Outfit, sans-serif" }}>
            Credit Usage
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5" style={{ fontFamily: "DM Sans, sans-serif" }}>
            Track credit balance, per-entity usage, and deduction history.
          </p>
        </div>
      )}

      {/* ── Unified Top Bar: Tabs on Left, Filters on Right ── */}
      <PageTopBar
        modes={[
          { id: "usage", label: "Credit Usage" },
          { id: "history", label: "Usage History" },
        ]}
        activeMode={activeSubTab}
        onModeChange={(modeId) => setActiveSubTab(modeId as "usage" | "history")}
        showSearch={activeSubTab === "history"}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search usage history..."
        secondaryActions={
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Feature Filter Pill */}
            <div className="relative">
              <select
                value={featureFilter}
                onChange={(e) => {
                  const val = e.target.value;
                  setFeatureFilter(val);
                  if (activeSubTab !== "history" && val !== "All Features") {
                    setActiveSubTab("history");
                  }
                }}
                className="appearance-none h-8 pl-3.5 pr-8 rounded-full border border-slate-200/80 bg-white hover:border-slate-300 text-xs font-semibold text-slate-700 outline-none cursor-pointer transition-colors"
                style={{ fontFamily: "Outfit, sans-serif" }}
                aria-label="Filter by feature"
              >
                {FILTER_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {activeSubTab === "history" && featureFilter !== "All Features" && (
              <button
                type="button"
                onClick={() => setFeatureFilter("All Features")}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 hover:underline cursor-pointer transition-colors"
              >
                Clear
              </button>
            )}

            {/* Billing Cycle Toggle */}
            <div className="inline-flex items-center gap-1 p-1 rounded-full bg-slate-100/90 border border-slate-200/70">
              <button
                type="button"
                onClick={() => setTimeRange("current-cycle")}
                className={`px-3.5 py-1.5 rounded-full text-xs transition-all cursor-pointer ${
                  timeRange === "current-cycle"
                    ? "bg-white text-slate-900 font-semibold shadow-[0_1px_3px_rgba(15,23,42,0.08),0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-slate-900/[0.04]"
                    : "bg-transparent text-slate-500 hover:text-slate-800 hover:bg-white/60 font-medium"
                }`}
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                Current Billing Cycle
              </button>
              <button
                type="button"
                onClick={() => setTimeRange("all-time")}
                className={`px-3.5 py-1.5 rounded-full text-xs transition-all cursor-pointer ${
                  timeRange === "all-time"
                    ? "bg-white text-slate-900 font-semibold shadow-[0_1px_3px_rgba(15,23,42,0.08),0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-slate-900/[0.04]"
                    : "bg-transparent text-slate-500 hover:text-slate-800 hover:bg-white/60 font-medium"
                }`}
                style={{ fontFamily: "Outfit, sans-serif" }}
              >
                All Time
              </button>
            </div>
          </div>
        }
      />

      {activeSubTab === "usage" ? (
        <>

      {/* ── KPIs: Total Credits, Plan Credits, Add-on Credits ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* KPI 1: Total Credits */}
        <div className="bg-white border border-[#E8ECF1] rounded-2xl p-5 shadow-2xs flex flex-col justify-between space-y-3">
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              TOTAL CREDITS
            </span>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums" style={{ fontFamily: "Outfit, sans-serif" }}>
                {remainingCredits.toLocaleString()}
              </p>
              <span className="text-xs text-slate-500 font-medium">remaining</span>
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-teal-500 rounded-full transition-all duration-300"
                style={{ width: `${totalUsedPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium">
              <span>{totalConsumed.toLocaleString()} of {totalAllocated.toLocaleString()} used</span>
              <span>Resets {sub.nextRenewalDate || "Monthly"}</span>
            </div>
          </div>
        </div>

        {/* KPI 2: Plan / Trial Credits */}
        <div className="bg-white border border-[#E8ECF1] rounded-2xl p-5 shadow-2xs flex flex-col justify-between space-y-3">
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              {sub.trial?.status === "active" || sub.isFreeTrial ? "TRIAL CREDITS" : "PLAN CREDITS"}
            </span>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums" style={{ fontFamily: "Outfit, sans-serif" }}>
                {planRemaining.toLocaleString()}
              </p>
              <span className="text-xs text-slate-500 font-medium">remaining</span>
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#1456f0] rounded-full transition-all duration-300"
                style={{ width: `${planUsedPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium">
              <span>{planUsed.toLocaleString()} of {planTotal.toLocaleString()} used</span>
              <span className="capitalize">{sub.billingCycle || "monthly"} plan</span>
            </div>
          </div>
        </div>

        {/* KPI 3: Add-on Credits */}
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-2xs flex flex-col justify-between space-y-3">
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              ADD-ON CREDITS
            </span>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums" style={{ fontFamily: "Outfit, sans-serif" }}>
                {addonRemaining.toLocaleString()}
              </p>
              <span className="text-xs text-slate-500 font-medium">remaining</span>
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                style={{ width: `${addonUsedPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium">
              <span>{addonUsed.toLocaleString()} of {addonTotal.toLocaleString()} used</span>
              <span>Never expires</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Credit Usage Breakdown (9 Predefined Billable Entities) ── */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5">
        <div>
          <h3 className="text-base font-bold text-slate-900" style={{ fontFamily: "Outfit, sans-serif" }}>
            Credit usage breakdown
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Credits consumed per billable AI, telephony, and automation entity across your workspace.
          </p>
        </div>

        {/* Premium Multi-segmented Progress Bar + Legend */}
        <div className="space-y-2.5">
          <div className="w-full h-3 bg-slate-100/90 rounded-full p-0.5 border border-slate-200/60 overflow-hidden flex gap-0.5">
            {entityBreakdown.map((item) => {
              const width = Math.max(0, parseFloat(item.percentage));
              if (width <= 0) return null;
              return (
                <div
                  key={item.id}
                  className={`h-full ${item.barColor} first:rounded-l-full last:rounded-r-full rounded-[3px] transition-all duration-500`}
                  style={{ width: `${width}%` }}
                  title={`${item.title}: ${item.creditsConsumed.toLocaleString()} credits (${item.percentage}%)`}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {entityBreakdown
              .filter((item) => item.creditsConsumed > 0)
              .map((item) => (
                <div key={item.id} className="inline-flex items-center gap-1.5 text-[11px]">
                  <span className={`w-2 h-2 rounded-full ${item.barColor}`} />
                  <span className="font-medium text-slate-600">{item.title}</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{item.percentage}%</span>
                </div>
              ))}
          </div>
        </div>

        {/* 9 Entity Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {entityBreakdown.map((item) => {
            const hasUsage = item.creditsConsumed > 0;
            return (
              <div
                key={item.id}
                className="group rounded-2xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/40 p-4.5 hover:border-slate-300/90 hover:shadow-[0_6px_20px_rgba(15,23,42,0.05)] transition-all duration-200 flex flex-col justify-between gap-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ring-1 ring-inset ring-black/[0.04] ${item.iconBg}`}>
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate" style={{ fontFamily: "Outfit, sans-serif" }}>
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">{item.subtitle}</p>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-slate-600 tabular-nums">
                    {item.percentage}%
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums" style={{ fontFamily: "Outfit, sans-serif" }}>
                      {item.creditsConsumed.toLocaleString()}
                    </span>
                    <span className="text-xs text-slate-500 font-medium">credits</span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100/80 text-[11px] font-medium text-slate-500 truncate max-w-[70%]">
                      {item.rateDisplay.text}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleViewEntityDetails(item.title)}
                      className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#1456f0] hover:text-[#1d4ed8] cursor-pointer transition-colors shrink-0"
                    >
                      <span>Details</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${item.barColor} rounded-full transition-all duration-300`}
                    style={{ width: `${Math.min(100, Number(item.percentage))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

        </>
      ) : (
        /* ── Tab 2: Usage History Table ── */
        <TableComponent<CreditDeductionLog>
          data={filteredLogs}
          columns={logColumns}
          getRowId={(l) => l.id}
          enableSelection={false}
          defaultRowsPerPage={10}
          pageSizeOptions={[10, 25, 50]}
          emptyMessage="No credit usage events found."
          tableId="workspace-credit-deduction-logs-table"
        />
      )}
    </div>
  );
}
