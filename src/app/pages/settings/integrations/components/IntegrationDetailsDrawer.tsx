import React, { useEffect, useMemo } from "react";
import { ArrowLeft, Check, X } from "lucide-react";
import {
  INTEGRATIONS_REGISTRY,
  getDefaultFieldMappings,
} from "../../../../../lib/integrationsRegistry";
import {
  CATEGORY_LABEL_MAP,
  CATEGORY_OVERVIEW_COPY,
  FALLBACK_CAPABILITIES_BY_CATEGORY,
  INTEGRATION_META,
  getSyncLabelForIntegration,
} from "../integrationsMeta";
import type { IntegrationListItem } from "../useIntegrationStatus";
import IntegrationLogo from "./IntegrationLogo";

interface IntegrationDetailsDrawerProps {
  isOpen: boolean;
  integration: IntegrationListItem | null;
  connected: boolean;
  onClose: () => void;
  onBackToCategory?: () => void;
  onContinueOrManage: (integrationId: string) => void;
}

const DIRECTION_STYLES: Record<string, { label: string; bg: string; fg: string }> = {
  inbound: { label: "Inbound", bg: "bg-[#eff6ff]", fg: "text-[#1d4ed8]" },
  outbound: { label: "Outbound", bg: "bg-[#fef3c7]", fg: "text-[#92400e]" },
  "two-way": { label: "Two-way", bg: "bg-[#ecfdf5]", fg: "text-[#047857]" },
};

const PATH_STEPS = [
  { n: 1, label: "Details" },
  { n: 2, label: "Sign in" },
  { n: 3, label: "Verify" },
  { n: 4, label: "Choose data" },
  { n: 5, label: "Done" },
];

export default function IntegrationDetailsDrawer({
  isOpen,
  integration,
  connected,
  onClose,
  onBackToCategory,
  onContinueOrManage,
}: IntegrationDetailsDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const registryDef = useMemo(() => {
    if (!integration) return null;
    return INTEGRATIONS_REGISTRY.find((d) => d.id === integration.id) || null;
  }, [integration]);

  const mappingRows = useMemo(() => {
    if (!integration) return [];
    const mappings = getDefaultFieldMappings(integration.id);
    return Object.values(mappings).slice(0, 6);
  }, [integration]);

  if (!isOpen || !integration) return null;

  const meta = INTEGRATION_META[integration.id];
  const catLabel = CATEGORY_LABEL_MAP[integration.category];
  const syncLabel = getSyncLabelForIntegration(integration.id);
  const authLabel = meta?.authLabel || "API key";
  const setupTime = meta?.setup || "~5 min";
  const overviewCopy = CATEGORY_OVERVIEW_COPY[integration.category];

  const capabilities = registryDef?.capabilities?.length
    ? registryDef.capabilities
    : FALLBACK_CAPABILITIES_BY_CATEGORY[integration.category];

  const showMappingTable =
    (integration.category === "ehr" || integration.category === "crm") &&
    mappingRows.length > 0;

  const howSteps = [
    {
      n: 1,
      title: "Connect",
      desc: `Sign in or paste your credentials. Takes ${setupTime.replace("~", "about ")}.`,
    },
    {
      n: 2,
      title: "Choose what syncs",
      desc: "Pick the data and its direction. Change it any time.",
    },
    {
      n: 3,
      title: "Your agent uses it live",
      desc: "Bookings, leads and notes flow in on every call.",
    },
  ];

  const needsList: string[] = (() => {
    const auth = meta?.auth || "key";
    const fieldLabels = registryDef?.fields?.map((f) => f.label).filter(Boolean) || [];
    const cleanSetup = setupTime.replace("~", "");
    if (auth === "oauth") {
      return [
        `An admin login for ${integration.name}`,
        "Permission to approve access (revocable any time)",
        `About ${cleanSetup} to finish setup`,
      ];
    }
    if (auth === "login") {
      return [
        `Your ${integration.name} API username and password`,
        fieldLabels.length > 0
          ? `Required account fields: ${fieldLabels.slice(0, 3).join(", ")}`
          : "Business and branch IDs",
        `About ${cleanSetup} to finish setup`,
      ];
    }
    if (auth === "smtp") {
      return [
        "Server host and port details",
        "A mailbox login or app password",
        `About ${cleanSetup} to finish setup`,
      ];
    }
    return [
      fieldLabels.length > 0
        ? `Credentials from ${integration.name}: ${fieldLabels.join(", ")}`
        : `An API key from your ${integration.name} account settings`,
      `Admin access to ${integration.name}`,
      `About ${cleanSetup} to finish setup`,
    ];
  })();

  const handleContinue = () => {
    onClose();
    onContinueOrManage(integration.id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${integration.name} details`}
        className="w-full max-w-[660px] h-full bg-[#fafafa] shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-white border-b border-[#E2E8F0] px-6 py-4 flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3.5 min-w-0">
            {onBackToCategory && (
              <button
                type="button"
                onClick={onBackToCategory}
                aria-label="Back to category"
                className="w-8 h-8 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 text-[#475569] flex items-center justify-center shrink-0 mt-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0]"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <IntegrationLogo id={integration.id} name={integration.name} size="md" className="mt-0.5" />
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  className="m-0 text-lg font-semibold text-[#1E293B]"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {integration.name}
                </h2>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    connected
                      ? "bg-[#ecfdf5] text-[#047857]"
                      : "bg-[#f1f5f9] text-[#64748b]"
                  }`}
                >
                  {connected ? "Connected" : "Not connected"}
                </span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#ecfdf5] text-[#047857]">
                  Built in · No install needed
                </span>
              </div>
              <p className="m-0 text-xs text-[#475569] leading-[1.45]">
                {integration.description}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close details drawer"
            className="w-8 h-8 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 text-[#475569] flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
          {/* Path Indicator */}
          <div
            aria-label="Setup path"
            className="flex items-center gap-2 flex-wrap text-xs text-[#64748b] px-1"
          >
            {PATH_STEPS.map((st, idx) => (
              <React.Fragment key={st.n}>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center tabular-nums ${
                      st.n === 1
                        ? "bg-[#1E293B] text-white"
                        : "bg-[#E2E8F0] text-[#475569]"
                    }`}
                  >
                    {st.n}
                  </span>
                  <span className={st.n === 1 ? "font-semibold text-[#1E293B]" : "font-medium"}>
                    {st.label}
                  </span>
                </div>
                {idx < PATH_STEPS.length - 1 && (
                  <span className="w-3.5 h-px bg-[#CBD5E1]" aria-hidden="true" />
                )}
              </React.Fragment>
            ))}
          </div>

          {/* Stat Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 bg-white border border-[#E2E8F0] rounded-2xl divide-y sm:divide-y-0 sm:divide-x divide-[#f1f5f9]">
            <div className="px-4 py-3 flex flex-col gap-0.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748b]">
                CATEGORY
              </span>
              <span className="text-xs font-semibold text-[#1E293B]">{catLabel}</span>
            </div>
            <div className="px-4 py-3 flex flex-col gap-0.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748b]">
                SYNC
              </span>
              <span className="text-xs font-semibold text-[#1E293B]">{syncLabel}</span>
            </div>
            <div className="px-4 py-3 flex flex-col gap-0.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748b]">
                SIGN-IN
              </span>
              <span className="text-xs font-semibold text-[#1E293B]">{authLabel}</span>
            </div>
            <div className="px-4 py-3 flex flex-col gap-0.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748b]">
                SETUP TIME
              </span>
              <span className="text-xs font-semibold text-[#1E293B] tabular-nums">{setupTime}</span>
            </div>
          </div>

          {/* Overview */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 flex flex-col gap-2">
            <h3 className="m-0 text-[11px] font-bold uppercase tracking-[0.08em] text-[#1E293B]">
              OVERVIEW
            </h3>
            <p className="m-0 text-[13px] text-[#475569] leading-[1.6]">{overviewCopy}</p>
          </div>

          {/* What You Can Do */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 flex flex-col gap-3">
            <h3 className="m-0 text-[11px] font-bold uppercase tracking-[0.08em] text-[#1E293B]">
              WHAT YOU CAN DO
            </h3>
            <div className="flex flex-col gap-2.5">
              {capabilities.map((cap, idx) => {
                const dir = DIRECTION_STYLES[cap.direction] || DIRECTION_STYLES["two-way"];
                const isLast = idx === capabilities.length - 1;
                return (
                  <div
                    key={cap.id}
                    className={`flex justify-between items-center gap-3 ${
                      isLast ? "" : "pb-2.5 border-b border-[#f1f5f9]"
                    }`}
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-[13px] font-medium text-[#1E293B]">
                        {cap.label}
                      </span>
                      {cap.description && (
                        <span className="text-xs text-[#64748b]">{cap.description}</span>
                      )}
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${dir.bg} ${dir.fg}`}
                    >
                      {dir.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* How It Works */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 flex flex-col gap-3">
            <h3 className="m-0 text-[11px] font-bold uppercase tracking-[0.08em] text-[#1E293B]">
              HOW IT WORKS
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {howSteps.map((step) => (
                <div
                  key={step.n}
                  className="border border-[#E2E8F0] rounded-xl p-3 flex flex-col gap-1.5 bg-[#f8fafc]"
                >
                  <span className="w-6 h-6 rounded-full bg-[#1E293B] text-white text-xs font-bold flex items-center justify-center tabular-nums">
                    {step.n}
                  </span>
                  <span className="text-xs font-semibold text-[#1E293B]">
                    {step.title}
                  </span>
                  <span className="text-[11.5px] text-[#475569] leading-[1.45]">{step.desc}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Data We Map For You (EHR & CRM only) */}
          {showMappingTable && (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden">
              <div className="px-5 pt-4 pb-2.5">
                <h3 className="m-0 text-[11px] font-bold uppercase tracking-[0.08em] text-[#1E293B]">
                  DATA WE MAP FOR YOU
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="bg-gradient-to-r from-[#181e25] to-[#2c3e50] text-white uppercase tracking-[0.06em] text-left">
                      <th
                        className="px-4 py-2 font-semibold"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        {integration.name} field
                      </th>
                      <th
                        className="px-4 py-2 font-semibold"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        MantraAssist field
                      </th>
                      <th
                        className="px-4 py-2 font-semibold"
                        style={{ fontFamily: "Outfit, sans-serif" }}
                      >
                        Token
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {mappingRows.map((row) => (
                      <tr key={row.id} className="h-[32px] border-b border-[#E2E8F0] last:border-b-0">
                        <td
                          className="px-4 py-1 text-[#1E293B] whitespace-nowrap"
                          style={{ fontFamily: "'JetBrains Mono', monospace" }}
                        >
                          {row.incomingVariable}
                        </td>
                        <td className="px-4 py-1 text-[#475569] whitespace-nowrap">
                          {row.targetFieldLabel}
                        </td>
                        <td
                          className="px-4 py-1 text-[#1d4ed8] whitespace-nowrap"
                          style={{ fontFamily: "'JetBrains Mono', monospace" }}
                        >
                          {row.placeholderToken}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* What You'll Need & Security */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 flex flex-col gap-3">
            <h3 className="m-0 text-[11px] font-bold uppercase tracking-[0.08em] text-[#1E293B]">
              WHAT YOU&apos;LL NEED
            </h3>
            <div className="flex flex-col gap-2">
              {needsList.map((item) => (
                <div
                  key={item}
                  className="flex gap-2.5 items-start text-xs text-[#475569] leading-[1.5]"
                >
                  <Check
                    className="w-4 h-4 text-[#047857] shrink-0 mt-0.5 stroke-[2.5]"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 flex flex-col gap-1">
            <span className="text-xs font-semibold text-[#1E293B]">
              Your data stays yours
            </span>
            <span className="text-xs text-[#475569] leading-[1.5]">
              Credentials are encrypted and visible to admins only. You can disconnect at any time and sync stops immediately.
            </span>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="bg-white border-t border-[#E2E8F0] px-6 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl border border-[#CBD5E1] bg-white hover:bg-slate-50 text-xs font-semibold text-[#1E293B] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0]"
          >
            Close
          </button>

          <button
            type="button"
            onClick={handleContinue}
            className={`h-9 px-5 rounded-xl text-xs font-semibold border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1456f0] ${
              connected
                ? "bg-white border-[#CBD5E1] text-[#1E293B] hover:bg-slate-50"
                : "bg-[#1E293B] border-[#1E293B] text-white hover:brightness-110"
            }`}
          >
            {connected ? "Manage" : "Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
