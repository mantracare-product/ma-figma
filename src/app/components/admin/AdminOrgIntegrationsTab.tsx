import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router";
import {
  Activity,
  AlertTriangle,
  BarChart2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flag,
  HelpCircle,
  List,
  Phone,
  PhoneIncoming,
  PhoneOutgoing,
  Plus,
  RefreshCw,
  RotateCcw,
  Sliders,
  Trash2,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import PageTopBar, { type FilterFieldConfig, type FilterTag } from "../layout/PageTopBar";
import MetricCapsuleRow, { type MetricCapsuleItem } from "../ui/MetricCapsuleRow";
import TableComponent, { type TableColumn, type TableRowAction } from "../ui/TableComponent";
import DrawerShell from "../ui/DrawerShell";
import { Modal } from "../ui/Modal";
import { Tooltip } from "../ui/Tooltip";
import { Button } from "../ui/Button";
import { Switch } from "../ui/switch";
import { useAuth } from "../../context/AuthContext";
import {
  healthFor,
  numberMetrics,
  orgUsage,
  type Health,
  type LimitKey,
  type Period,
} from "../../../lib/platform/metrics";
import { DEFAULT_LIMITS } from "../../../lib/platform/seed";
import {
  assignNumber,
  flagNumber,
  resetLimits,
  setInRotation,
  setLimits,
  setRotation,
  unassignNumber,
  updateNumberConfig,
  usePlatformSnapshot,
} from "../../../lib/platform/store";
import {
  buildTelephonyLimitCharts,
  canEditLimitsAndRotationRole,
  canManageNumbersRole,
  canReleaseNumberRole,
  filterNumbersByDirection,
  getDefaultOrgIntegration,
  getOrgIntegrationOptions,
  matchesIntegrationFilter,
  numberDisplayStatus,
  type NumberDisplayStatus,
} from "../../../lib/platform/integrationsView";
import { integrationAnalytics, orgActivity, searchActivity } from "../../../lib/platform/integrationActivity";
import { formatDurationShort } from "../../../lib/platform/callsView";
import type { NumberDirection, PlatformNumber } from "../../../lib/platform/types";
import AdminOrgEditLimitsDrawer from "./AdminOrgEditLimitsDrawer";
import AdminOrgReleaseNumberModal from "./AdminOrgReleaseNumberModal";
import AdminNumberSettingsDrawer from "./AdminNumberSettingsDrawer";
import {
  AccountCards,
  AnalyticsSkeleton,
  AnalyticsView,
  EmptyCard,
  LogsTable,
} from "./AdminOrgIntegrationActivity";

const HEALTH_BADGE: Record<Health, { label: string; cls: string }> = {
  healthy: { label: "Healthy", cls: "bg-success-50 text-success-fg-700 border-success-200/80" },
  warning: { label: "Warning", cls: "bg-warning-50 text-warning-fg-700 border-warning-200/80" },
  at_limit: { label: "At limit", cls: "bg-danger-50 text-danger-fg-700 border-danger-200/80" },
};

const DEFAULT_LOGS_FILTER = {
  period: "7d" as Period,
  status: "all" as "all" | "Success" | "Error",
  search: "",
};

const COUNTRY_FLAGS: Record<string, string> = {
  "United States": "🇺🇸",
  US: "🇺🇸",
  India: "🇮🇳",
  IN: "🇮🇳",
  "United Kingdom": "🇬🇧",
  GB: "🇬🇧",
  Canada: "🇨🇦",
  CA: "🇨🇦",
  Australia: "🇦🇺",
  AU: "🇦🇺",
  Germany: "🇩🇪",
  DE: "🇩🇪",
  France: "🇫🇷",
  FR: "🇫🇷",
  Singapore: "🇸🇬",
  SG: "🇸🇬",
};

const TARGET_COUNTRY_OPTIONS = [
  "United States",
  "India",
  "United Kingdom",
  "Canada",
  "Australia",
  "Germany",
  "France",
  "Singapore",
];

const getCountryFlag = (country: string) => COUNTRY_FLAGS[country] ?? "🌐";

export interface AdminOrgIntegrationsTabProps {
  orgId: string;
  orgName: string;
  onSwitchToCalls?: () => void;
}

export default function AdminOrgIntegrationsTab({
  orgId,
  orgName,
  onSwitchToCalls,
}: AdminOrgIntegrationsTabProps) {
  const [searchParams] = useSearchParams();
  const { role } = useAuth();
  const snapshot = usePlatformSnapshot();

  const orgAccounts = useMemo(
    () => snapshot.accounts.filter((a) => a.orgId === orgId),
    [snapshot.accounts, orgId]
  );

  const orgNumbers = useMemo(
    () => snapshot.numbers.filter((n) => n.orgId === orgId && !n.releasedAt),
    [snapshot.numbers, orgId]
  );

  const [mode, setMode] = useState<"analytics" | "logs">("analytics");
  const [numbersDirectionTab, setNumbersDirectionTab] = useState<"outbound" | "inbound">("outbound");
  const [numbersSearchQuery, setNumbersSearchQuery] = useState("");
  const [openCountriesDropdownId, setOpenCountriesDropdownId] = useState<string | null>(null);
  const [drawerCountriesOpen, setDrawerCountriesOpen] = useState(false);
  const [dropdownAnchorRect, setDropdownAnchorRect] = useState<{ top: number; left: number; width: number } | null>(null);
  const [selectedIntegration, setSelectedIntegration] = useState<string>(() =>
    getDefaultOrgIntegration(
      snapshot.accounts.filter((a) => a.orgId === orgId),
      snapshot.numbers.filter((n) => n.orgId === orgId && !n.releasedAt)
    )
  );
  const [logsFilter, setLogsFilter] = useState(DEFAULT_LOGS_FILTER);
  const [dismissedForcedError, setDismissedForcedError] = useState(false);

  useEffect(() => {
    setSelectedIntegration(getDefaultOrgIntegration(orgAccounts, orgNumbers));
    setMode("analytics");
    setNumbersDirectionTab("outbound");
    setNumbersSearchQuery("");
    setLogsFilter(DEFAULT_LOGS_FILTER);
  }, [orgId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Drawers & Modals
  const [settingsTargetId, setSettingsTargetId] = useState<string | null>(null);
  const settingsTarget = useMemo(
    () => orgNumbers.find((n) => n.id === settingsTargetId) ?? null,
    [orgNumbers, settingsTargetId]
  );
  const [editLimitsOpen, setEditLimitsOpen] = useState(false);

  const [limitConcurrent, setLimitConcurrent] = useState("10");
  const [limitPer10, setLimitPer10] = useState("60");
  const [limitPer30, setLimitPer30] = useState("150");
  const [limitPerDay, setLimitPerDay] = useState("500");
  const [limitAvgMin, setLimitAvgMin] = useState("6");
  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedSpareId, setSelectedSpareId] = useState("");
  const [confirmFlagNum, setConfirmFlagNum] = useState<PlatformNumber | null>(null);
  const [confirmUnassignNum, setConfirmUnassignNum] = useState<PlatformNumber | null>(null);
  const [releaseTarget, setReleaseTarget] = useState<PlatformNumber | null>(null);

  const urlState = searchParams.get("state");
  const isLoading = urlState === "loading";
  const isError = urlState === "error" && !dismissedForcedError;

  const canManageNumbers = canManageNumbersRole(role);
  const canRelease = canReleaseNumberRole(role);
  const canEditLimitsAndRotation = canEditLimitsAndRotationRole(role);

  const spareNumbers = useMemo(
    () => snapshot.numbers.filter((n) => n.orgId === null && !n.releasedAt),
    [snapshot.numbers]
  );

  const integrationOptions = useMemo(
    () => getOrgIntegrationOptions(orgAccounts, orgNumbers),
    [orgAccounts, orgNumbers]
  );

  // Removing the last number can take the selected integration off the list.
  const selection = integrationOptions.some((o) => o.id === selectedIntegration)
    ? selectedIntegration
    : "all";
  const isTelephonyView = selection === "telephony";
  const hasTelephony = integrationOptions.some((o) => o.id === "telephony");
  const activeMode = mode;

  const filteredNumbers = useMemo(() => {
    const byDir = filterNumbersByDirection(orgNumbers, numbersDirectionTab);
    const q = numbersSearchQuery.trim().toLowerCase();
    if (!q) return byDir;
    return byDir.filter((n) => {
      const label = n.label || n.links.map((l) => l.name).join(" ");
      return [n.number, label, n.provider, n.country, ...(n.targetCountries || [])]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [orgNumbers, numbersDirectionTab, numbersSearchQuery]);

  const analytics = useMemo(
    () => integrationAnalytics(snapshot, orgId, selection, integrationOptions.map((o) => o.id)),
    [snapshot, orgId, selection, integrationOptions]
  );
  const telephonyLimitCharts = useMemo(
    () => (isTelephonyView && snapshot.limits[orgId] ? buildTelephonyLimitCharts(snapshot, orgId) : null),
    [isTelephonyView, snapshot, orgId]
  );
  const selectedAccounts = orgAccounts.filter((a) => matchesIntegrationFilter(a.integrationId, selection));

  // Logs
  const periodLogs = useMemo(
    () => orgActivity(snapshot, orgId, selection, logsFilter.period),
    [snapshot, orgId, selection, logsFilter.period]
  );
  const filteredLogs = useMemo(
    () => searchActivity(periodLogs, snapshot, logsFilter.status, logsFilter.search),
    [periodLogs, snapshot, logsFilter.status, logsFilter.search]
  );
  const hasAnyLogs = useMemo(
    () => orgActivity(snapshot, orgId, selection, "30d").length > 0,
    [snapshot, orgId, selection]
  );

  const logsActiveFilters: FilterTag[] = useMemo(() => {
    const tags: FilterTag[] = [];
    if (logsFilter.period !== "7d") {
      tags.push({
        field: "period",
        label: "Date",
        values: [logsFilter.period === "today" ? "Today" : "Last 30 days"],
      });
    }
    if (logsFilter.status !== "all") {
      tags.push({ field: "status", label: "Result", values: [logsFilter.status] });
    }
    return tags;
  }, [logsFilter]);

  const logsFilterFields: FilterFieldConfig[] = [
    {
      id: "period",
      label: "Date",
      type: "select",
      value: logsFilter.period,
      options: [
        { label: "Today", value: "today" },
        { label: "7 days", value: "7d" },
        { label: "30 days", value: "30d" },
      ],
      onChange: (v) => setLogsFilter((p) => ({ ...p, period: (v || "7d") as Period })),
    },
    {
      id: "limitQueue",
      header: "Warning",
      minWidth: "170px",
      render: (n) => {
        const queuedForNumber = snapshot.calls.filter(
          (c) => c.numberId === n.id && c.status === "Queued"
        ).length;
        const per10Over = usageInfo.limits ? usageInfo.usage.per10Min > usageInfo.limits.per10Min : false;
        const isAtLimit = usageInfo.health === "at_limit" || per10Over || queuedForNumber > 0;
        const warningText =
          "This number is receiving more calls than its limit, making the queue hard to manage.";
        return isAtLimit ? (
          <Tooltip text={warningText}>
            <button
              type="button"
              onClick={() => setSettingsTargetId(n.id)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border bg-danger-50 border-danger-200/80 text-danger-fg-700 hover:bg-danger-100/70 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>High volume · {queuedForNumber || usageInfo.queued} queued</span>
            </button>
          </Tooltip>
        ) : (
          <button
            type="button"
            onClick={() => setSettingsTargetId(n.id)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border bg-surface-subtle border-line-alt text-fg-secondary hover:bg-surface-muted text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Normal</span>
          </button>
        );
      },
    },
    {
      id: "status",
      label: "Result",
      type: "select",
      value: logsFilter.status,
      options: [
        { label: "All results", value: "all" },
        { label: "Success", value: "Success" },
        { label: "Error", value: "Error" },
      ],
      onChange: (v) =>
        setLogsFilter((p) => ({ ...p, status: (v || "all") as "all" | "Success" | "Error" })),
    },
  ];

  // Numbers & Limits
  const numStats = useMemo(() => numberMetrics(snapshot.numbers, orgId), [snapshot.numbers, orgId]);
  const usageInfo = useMemo(() => orgUsage(snapshot, orgId), [snapshot, orgId]);
  const rotSettings = snapshot.rotation[orgId] || { enabled: false, autoReplace: false };

  useEffect(() => {
    if (!settingsTargetId || !usageInfo.limits) return;
    setLimitConcurrent(String(usageInfo.limits.concurrent));
    setLimitPer10(String(usageInfo.limits.per10Min));
    setLimitPer30(String(usageInfo.limits.per30Min));
    setLimitPerDay(String(usageInfo.limits.perDay));
    setLimitAvgMin(String(Math.max(1, Math.round(usageInfo.limits.avgCallAlertSec / 60))));
  }, [settingsTargetId, usageInfo.limits]);

  const rotationStatusText = useMemo(() => {
    if (!rotSettings.enabled) return { text: "Off", tone: "text-fg-muted" };
    if (orgNumbers.length > 0 && numStats.inRotation === 0 && orgNumbers.every((n) => n.reputation === "Flagged")) {
      return { text: "No clean number left", tone: "text-danger-fg-700" };
    }
    if (rotSettings.autoReplace) {
      const flaggedCountries = new Set(orgNumbers.filter((n) => n.reputation === "Flagged").map((n) => n.country));
      const missingSpare = Array.from(flaggedCountries).some(
        (c) => !spareNumbers.some((s) => s.country === c && s.reputation === "Clean")
      );
      if (missingSpare) return { text: "No spare number", tone: "text-warning-fg-700" };
    }
    return { text: "On", tone: "text-success-fg-700" };
  }, [rotSettings, orgNumbers, numStats.inRotation, spareNumbers]);

  const modes = [
    { id: "analytics", label: "Analytics", icon: <BarChart2 className="w-3.5 h-3.5" /> },
    { id: "logs", label: "Logs", icon: <List className="w-3.5 h-3.5" /> },
  ];

  const openAssign = () => {
    setSelectedSpareId(spareNumbers[0]?.id || "");
    setAssignOpen(true);
  };

  // With no telephony there is no Numbers tab, so these stay reachable here.
  const noTelephonyActions = !hasTelephony && (canManageNumbers || canEditLimitsAndRotation) && (
    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
      {canManageNumbers && (
        <Button variant="primary" size="sm" onClick={openAssign}>
          <Plus className="w-3.5 h-3.5" />
          Assign number
        </Button>
      )}
      {canEditLimitsAndRotation && (
        <Button variant="outline" size="sm" onClick={() => setEditLimitsOpen(true)}>
          <Sliders className="w-3.5 h-3.5" />
          Edit call limits
        </Button>
      )}
    </div>
  );

  const integrationSelect = (
    <select
      data-mtb-first
      value={selection}
      disabled={isLoading}
      onChange={(e) => {
        setSelectedIntegration(e.target.value);
        setLogsFilter(DEFAULT_LOGS_FILTER);
      }}
      aria-label="Integration"
      className="h-9 px-2.5 text-xs font-semibold rounded-xl border border-line bg-surface text-fg-secondary cursor-pointer"
    >
      <option value="all">All connected integrations</option>
      {integrationOptions.map((opt) => (
        <option key={opt.id} value={opt.id}>
          {opt.label}
        </option>
      ))}
    </select>
  );

  const noIntegrations = integrationOptions.length === 0 && !isLoading;

  const numberColumns: TableColumn<PlatformNumber>[] = [
    {
      id: "number",
      header: "Phone Number",
      minWidth: "180px",
      render: (n) => {
        const st = numberDisplayStatus(n);
        return (
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span className="text-base leading-none">{getCountryFlag(n.country)}</span>
            <span className="font-mono text-xs font-semibold text-fg tabular-nums">{n.number}</span>
            {(st === "Flagged spam" || st === "Release requested") && (
              <span
                className={`inline-flex items-center px-1.5 py-0.5 rounded-full border text-[10px] font-semibold ${
                  st === "Flagged spam"
                    ? "bg-danger-50 text-danger-fg-700 border-danger-200/80"
                    : "bg-warning-50 text-warning-fg-700 border-warning-200/80"
                }`}
              >
                {st}
              </span>
            )}
          </div>
        );
      },
    },
    {
      id: "label",
      header: "Label",
      minWidth: "140px",
      render: (n) => (
        <span className="text-xs font-medium text-fg-soft whitespace-nowrap">
          {n.label || n.links.map((l) => l.name).join(", ") || "—"}
        </span>
      ),
    },
    {
      id: "provider",
      header: "Provider",
      minWidth: "110px",
      render: (n) => (
        <span className="text-xs text-fg-secondary whitespace-nowrap">{n.provider}</span>
      ),
    },
    {
      id: "numberSource",
      header: "Type",
      minWidth: "90px",
      render: (n) => (
        <span className="text-xs font-medium text-fg-secondary whitespace-nowrap">
          {n.numberSource === "custom" ? "Custom" : "Default"}
        </span>
      ),
    },
    ...(numbersDirectionTab === "outbound"
      ? [
          {
            id: "priority",
            header: "Priority",
            minWidth: "110px",
            render: (n: PlatformNumber) => {
              const prio = n.priority ?? 1;
              return (
                <div className="inline-flex items-center border border-line rounded-md bg-surface overflow-hidden h-8">
                  <input
                    type="number"
                    value={prio}
                    disabled={!canManageNumbers}
                    onChange={(e) => {
                      const nextVal = Math.max(0, parseInt(e.target.value, 10) || 0);
                      updateNumberConfig(n.id, { priority: nextVal });
                    }}
                    className="w-11 px-2 text-xs font-semibold text-fg-soft text-center bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    min="0"
                  />
                  <div className="flex flex-col h-full">
                    <button
                      type="button"
                      disabled={!canManageNumbers}
                      onClick={() => updateNumberConfig(n.id, { priority: prio + 1 })}
                      className="flex-1 px-1.5 flex items-center justify-center hover:bg-surface-muted text-fg-muted hover:text-fg-soft transition-colors cursor-pointer disabled:opacity-50"
                      title="Increase priority"
                    >
                      <ChevronUp className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!canManageNumbers}
                      onClick={() => updateNumberConfig(n.id, { priority: Math.max(0, prio - 1) })}
                      className="flex-1 px-1.5 flex items-center justify-center hover:bg-surface-muted text-fg-muted hover:text-fg-soft transition-colors cursor-pointer disabled:opacity-50"
                      title="Decrease priority"
                    >
                      <ChevronDown className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              );
            },
          } as TableColumn<PlatformNumber>,
          {
            id: "targetCountries",
            header: "Targeted Countries",
            minWidth: "236px",
            render: (n: PlatformNumber) => {
              const isOpen = openCountriesDropdownId === n.id;
              const selectedCountries = (n.targetCountries || []).filter((c) => c !== "All");
              return (
                <div className="relative w-[220px]">
                  <button
                    type="button"
                    disabled={!canManageNumbers}
                    onClick={(e) => {
                      if (isOpen) {
                        setOpenCountriesDropdownId(null);
                        setDropdownAnchorRect(null);
                      } else {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setDropdownAnchorRect({
                          top: rect.bottom + 4,
                          left: rect.left,
                          width: 220,
                        });
                        setOpenCountriesDropdownId(n.id);
                      }
                    }}
                    className="w-[220px] min-h-[32px] px-2.5 py-1 text-xs border border-line rounded-md bg-surface hover:border-line-strong text-left flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      {selectedCountries.length > 0 ? (
                        <>
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-surface-muted text-fg-soft truncate">
                            {selectedCountries[0]}
                          </span>
                          {selectedCountries.length > 1 && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium bg-surface-strong/80 text-fg-secondary whitespace-nowrap">
                              +{selectedCountries.length - 1} more
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-[11px] text-fg-subtle">Select countries...</span>
                      )}
                    </div>
                    <ChevronDown className="w-3.5 h-3.5 text-fg-subtle flex-shrink-0" />
                  </button>
                  {isOpen &&
                    dropdownAnchorRect &&
                    createPortal(
                      <>
                        <div
                          className="fixed inset-0 z-[9998]"
                          onClick={() => {
                            setOpenCountriesDropdownId(null);
                            setDropdownAnchorRect(null);
                          }}
                        />
                        <div
                          className="fixed bg-surface border border-line rounded-md shadow-xl z-[9999] max-h-60 overflow-y-auto p-1"
                          style={{
                            top: Math.min(dropdownAnchorRect.top, window.innerHeight - 250),
                            left: dropdownAnchorRect.left,
                            width: dropdownAnchorRect.width,
                          }}
                        >
                          {TARGET_COUNTRY_OPTIONS.map((country) => (
                            <label
                              key={country}
                              className="flex items-center gap-2 px-2.5 py-1.5 rounded hover:bg-surface-subtle cursor-pointer text-xs text-fg-secondary"
                            >
                              <input
                                type="checkbox"
                                checked={selectedCountries.includes(country)}
                                onChange={(e) => {
                                  const nextCountries = e.target.checked
                                    ? [...selectedCountries, country]
                                    : selectedCountries.filter((c) => c !== country);
                                  updateNumberConfig(n.id, { targetCountries: nextCountries });
                                }}
                                className="w-3.5 h-3.5 rounded border-line-strong accent-emphasis-soft"
                              />
                              <span>{country}</span>
                            </label>
                          ))}
                        </div>
                      </>,
                      document.body
                    )}
                </div>
              );
            },
          } as TableColumn<PlatformNumber>,
        ]
      : []),
    {
      id: "limitQueue",
      header: "Warning",
      minWidth: "170px",
      render: (n) => {
        const queuedForNumber = snapshot.calls.filter(
          (c) => c.numberId === n.id && c.status === "Queued"
        ).length;
        const per10Over = usageInfo.limits ? usageInfo.usage.per10Min > usageInfo.limits.per10Min : false;
        const isAtLimit = usageInfo.health === "at_limit" || per10Over || queuedForNumber > 0;
        const warningText =
          "This number is receiving more calls than its limit, making the queue hard to manage.";
        return isAtLimit ? (
          <Tooltip text={warningText}>
            <button
              type="button"
              onClick={() => setSettingsTargetId(n.id)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border bg-danger-50 border-danger-200/80 text-danger-fg-700 hover:bg-danger-100/70 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>High volume · {queuedForNumber || usageInfo.queued} queued</span>
            </button>
          </Tooltip>
        ) : (
          <button
            type="button"
            onClick={() => setSettingsTargetId(n.id)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border bg-surface-subtle border-line-alt text-fg-secondary hover:bg-surface-muted text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Normal</span>
          </button>
        );
      },
    },
    {
      id: "status",
      header: "Status",
      minWidth: "90px",
      render: (n) => (
        <Switch
          checked={n.active !== false}
          disabled={!canManageNumbers}
          onCheckedChange={(checked) => {
            updateNumberConfig(n.id, { active: checked });
            toast.success(checked ? "Number activated" : "Number deactivated");
          }}
          className="data-[state=checked]:bg-emphasis-muted data-[state=unchecked]:bg-surface-strong"
          aria-label={`Toggle ${n.number} status`}
        />
      ),
    },
  ];

  const numberRowActions: TableRowAction<PlatformNumber>[] = [
    {
      label: "Settings",
      icon: <Sliders className="w-3.5 h-3.5" />,
      onClick: (n) => setSettingsTargetId(n.id),
    },
    {
      label: "Flag as spam",
      icon: <Flag className="w-3.5 h-3.5" />,
      hidden: (n) => !canManageNumbers || n.reputation === "Flagged",
      onClick: (n) => setConfirmFlagNum(n),
    },
    {
      label: "Unassign",
      icon: <Unlink className="w-3.5 h-3.5" />,
      hidden: () => !canManageNumbers,
      onClick: (n) => setConfirmUnassignNum(n),
    },
    {
      label: "Release",
      icon: <Trash2 className="w-3.5 h-3.5" />,
      isDanger: true,
      hidden: () => !canRelease,
      onClick: (n) => setReleaseTarget(n),
    },
  ];

  const numberKpiItems: MetricCapsuleItem[] = [
    {
      id: "assigned",
      label: "Assigned",
      value: isLoading ? "—" : numStats.assigned,
      icon: <Phone className="w-3.5 h-3.5" />,
    },
    {
      id: "in-rotation",
      label: "In rotation",
      value: isLoading ? "—" : numStats.inRotation,
      icon: <RefreshCw className="w-3.5 h-3.5" />,
    },
    {
      id: "flagged",
      label: "Flagged",
      value: isLoading ? "—" : numStats.flagged,
      icon: <Flag className="w-3.5 h-3.5 text-danger-fg-600" />,
    },
    {
      id: "concurrent",
      label: "Concurrent / limit",
      value: isLoading
        ? "—"
        : `${usageInfo.usage.concurrent} / ${usageInfo.limits?.concurrent ?? 10}`,
      icon: <Activity className="w-3.5 h-3.5" />,
    },
  ];

  const { numbers: _unused } = { numbers: null }; // removed top-level warning banners per spec

  return (
    <div className="space-y-4" data-testid="admin-org-integrations-tab">
      <PageTopBar
        leftElement={
          <div className="flex items-center gap-2 flex-wrap">
            {integrationSelect}
            {isTelephonyView && activeMode === "analytics" && (
              <div className="inline-flex items-center gap-1 p-1 rounded-full bg-surface-muted/90 border border-line/70 w-fit">
                <button
                  type="button"
                  onClick={() => setNumbersDirectionTab("outbound")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs transition-all cursor-pointer ${
                    numbersDirectionTab === "outbound"
                      ? "bg-surface text-fg font-semibold shadow-2xs ring-1 ring-emphasis/[0.04]"
                      : "bg-transparent text-fg-muted hover:text-fg-soft font-medium"
                  }`}
                >
                  <PhoneOutgoing className="w-3.5 h-3.5" />
                  Outbound
                </button>
                <button
                  type="button"
                  onClick={() => setNumbersDirectionTab("inbound")}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs transition-all cursor-pointer ${
                    numbersDirectionTab === "inbound"
                      ? "bg-surface text-fg font-semibold shadow-2xs ring-1 ring-emphasis/[0.04]"
                      : "bg-transparent text-fg-muted hover:text-fg-soft font-medium"
                  }`}
                >
                  <PhoneIncoming className="w-3.5 h-3.5" />
                  Inbound
                </button>
              </div>
            )}
          </div>
        }
        leftElementFirst
        modes={modes}
        activeMode={activeMode}
        onModeChange={(m) => setMode(m as "analytics" | "logs")}
        showSearch={activeMode === "logs" || (isTelephonyView && activeMode === "analytics")}
        searchQuery={isTelephonyView && activeMode === "analytics" ? numbersSearchQuery : logsFilter.search}
        onSearchChange={isTelephonyView && activeMode === "analytics" ? setNumbersSearchQuery : (q) => setLogsFilter((p) => ({ ...p, search: q }))}
        searchPlaceholder={isTelephonyView && activeMode === "analytics" ? "Search numbers..." : "Search account, event or details..."}
        activeFilters={activeMode === "logs" ? logsActiveFilters : []}
        onRemoveFilter={(idx) => {
          const tag = logsActiveFilters[idx];
          if (!tag) return;
          setLogsFilter((p) => ({
            ...p,
            [tag.field]: DEFAULT_LOGS_FILTER[tag.field as keyof typeof DEFAULT_LOGS_FILTER],
          }));
        }}
        onClearAllFilters={() => setLogsFilter(DEFAULT_LOGS_FILTER)}
        onRestoreDefaultFields={() => setLogsFilter(DEFAULT_LOGS_FILTER)}
        resultsCount={activeMode === "logs" ? filteredLogs.length : undefined}
        filterFields={activeMode === "logs" ? logsFilterFields : undefined}
        presetsTitle="Filters"
        secondaryActions={
          isTelephonyView && activeMode === "analytics" && canManageNumbers ? (
            <button
              type="button"
              onClick={openAssign}
              className="inline-flex items-center gap-1.5 bg-emphasis hover:bg-emphasis-soft text-fg-on-emphasis rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Number
            </button>
          ) : undefined
        }
      />

      {isError ? (
        <div className="bg-surface rounded-2xl border border-line p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-fg">Couldn&apos;t load integrations.</p>
          <Button variant="outline" size="sm" onClick={() => setDismissedForcedError(true)}>
            <RotateCcw className="w-3.5 h-3.5" />
            Retry
          </Button>
        </div>
      ) : noIntegrations ? (
        <EmptyCard
          title="No integrations connected."
          text={`Connected accounts and activity for ${orgName} will appear here.`}
        >
          {noTelephonyActions}
        </EmptyCard>
      ) : activeMode === "analytics" ? (
        isLoading ? (
          <AnalyticsSkeleton />
        ) : (
          <div className="space-y-4">
            {isTelephonyView ? (
              <>
                {/* Connected numbers table (topbar merged above) */}
                <TableComponent
                  key={`admin-numbers-table-${numbersDirectionTab}`}
                  data={filteredNumbers}
                  columns={numberColumns}
                  getRowId={(n) => n.id}
                  isLoading={isLoading}
                  rowActions={numberRowActions}
                  enableSelection={false}
                  enableColumnCustomization={true}
                  pagination={true}
                  defaultRowsPerPage={20}
                  emptyMessage={`No ${numbersDirectionTab} phone numbers found.`}
                />
              </>
            ) : (
              selection !== "all" && <AccountCards accounts={selectedAccounts} />
            )}

            {isTelephonyView && usageInfo.limits && telephonyLimitCharts ? (
              <div className="space-y-4">
                <MetricCapsuleRow
                  items={[
                    {
                      id: "limit-concurrent",
                      label: "Concurrent calls",
                      value: `${usageInfo.usage.concurrent} / ${usageInfo.limits.concurrent}`,
                      subLabel: HEALTH_BADGE[healthFor(usageInfo.usage.concurrent, usageInfo.limits.concurrent)].label,
                      icon: <Activity className="w-3.5 h-3.5" />,
                    },
                    {
                      id: "limit-10m",
                      label: "Calls per 10 min",
                      value: `${usageInfo.usage.per10Min} / ${usageInfo.limits.per10Min}`,
                      subLabel: `${Math.round((usageInfo.usage.per10Min / usageInfo.limits.per10Min) * 100)}% of limit`,
                      icon: <Clock className="w-3.5 h-3.5" />,
                    },
                    {
                      id: "limit-30m",
                      label: "Calls per 30 min",
                      value: `${usageInfo.usage.per30Min} / ${usageInfo.limits.per30Min}`,
                      subLabel: `${Math.round((usageInfo.usage.per30Min / usageInfo.limits.per30Min) * 100)}% of limit`,
                      icon: <Clock className="w-3.5 h-3.5" />,
                    },
                    {
                      id: "limit-day",
                      label: "Max calls per day",
                      value: `${usageInfo.usage.perDay} / ${usageInfo.limits.perDay}`,
                      subLabel: `${Math.round((usageInfo.usage.perDay / usageInfo.limits.perDay) * 100)}% of limit`,
                      icon: <Phone className="w-3.5 h-3.5" />,
                    },
                    {
                      id: "limit-avg-time",
                      label: "Average call time",
                      value: formatDurationShort(usageInfo.avgCallSec),
                      subLabel: `Alert ${Math.round(usageInfo.limits.avgCallAlertSec / 60)}m`,
                      icon: <Clock className="w-3.5 h-3.5" />,
                    },
                  ]}
                  gridClassName="grid-cols-2 lg:grid-cols-5"
                />

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Concurrent calls (30-min timestamps) */}
                  <div className="bg-surface rounded-xl border border-line p-4 shadow-xs space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Concurrent calls (30-min intervals)
                      </h4>
                      <span className="text-[11px] font-mono tabular-nums text-fg-muted">
                        Limit: {usageInfo.limits.concurrent}
                      </span>
                    </div>
                    <div className="h-[210px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={telephonyLimitCharts.concurrentSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--surface-muted)" />
                          <XAxis dataKey="time" tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
                          <RechartsTooltip />
                          <ReferenceLine y={usageInfo.limits.concurrent} stroke="var(--danger-fg-500)" strokeDasharray="4 4" />
                          <Line type="linear" dataKey="value" name="Concurrent calls" stroke="var(--primary-600-alt)" strokeWidth={2} dot={{ r: 2.5 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Calls per 10 min (10-min timestamps) */}
                  <div className="bg-surface rounded-xl border border-line p-4 shadow-xs space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Calls per 10 min (timestamped)
                      </h4>
                      <span className="text-[11px] font-mono tabular-nums text-fg-muted">
                        Limit: {usageInfo.limits.per10Min}
                      </span>
                    </div>
                    <div className="h-[210px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={telephonyLimitCharts.per10MinSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--surface-muted)" />
                          <XAxis dataKey="time" tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
                          <RechartsTooltip />
                          <ReferenceLine y={usageInfo.limits.per10Min} stroke="var(--danger-fg-500)" strokeDasharray="4 4" />
                          <Bar dataKey="value" name="Calls (10m)" fill="var(--primary-600-alt)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Calls per 30 min (30-min timestamps) */}
                  <div className="bg-surface rounded-xl border border-line p-4 shadow-xs space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Calls per 30 min (timestamped)
                      </h4>
                      <span className="text-[11px] font-mono tabular-nums text-fg-muted">
                        Limit: {usageInfo.limits.per30Min}
                      </span>
                    </div>
                    <div className="h-[210px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={telephonyLimitCharts.per30MinSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--surface-muted)" />
                          <XAxis dataKey="time" tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
                          <RechartsTooltip />
                          <ReferenceLine y={usageInfo.limits.per30Min} stroke="var(--danger-fg-500)" strokeDasharray="4 4" />
                          <Bar dataKey="value" name="Calls (30m)" fill="var(--accent-violet-500-alt)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Max calls per day (7d) */}
                  <div className="bg-surface rounded-xl border border-line p-4 shadow-xs space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Calls per day vs Max limit
                      </h4>
                      <span className="text-[11px] font-mono tabular-nums text-fg-muted">
                        Limit: {usageInfo.limits.perDay}
                      </span>
                    </div>
                    <div className="h-[210px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={telephonyLimitCharts.perDaySeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--surface-muted)" />
                          <XAxis dataKey="time" tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
                          <RechartsTooltip />
                          <ReferenceLine y={usageInfo.limits.perDay} stroke="var(--danger-fg-500)" strokeDasharray="4 4" />
                          <Bar dataKey="value" name="Calls / day" fill="var(--primary-600-alt)" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Average call time (30-min timestamps) */}
                  <div className="bg-surface rounded-xl border border-line p-4 shadow-xs space-y-3 lg:col-span-2">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Average call time (min, 30-min intervals)
                      </h4>
                      <span className="text-[11px] font-mono tabular-nums text-fg-muted">
                        Alert: {Math.round(usageInfo.limits.avgCallAlertSec / 60)}m
                      </span>
                    </div>
                    <div className="h-[210px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={telephonyLimitCharts.avgCallTimeSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--surface-muted)" />
                          <XAxis dataKey="time" tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
                          <RechartsTooltip />
                          <ReferenceLine y={Math.round((usageInfo.limits.avgCallAlertSec / 60) * 10) / 10} stroke="var(--warning-fg-500)" strokeDasharray="4 4" />
                          <Line type="linear" dataKey="value" name="Avg duration (min)" stroke="var(--accent-violet-500-alt)" strokeWidth={2} dot={{ r: 2.5 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </div>
            ) : analytics ? (
              <AnalyticsView analytics={analytics} />
            ) : (
              <EmptyCard title="No activity data yet" />
            )}
            {selection === "all" && noTelephonyActions && (
              <EmptyCard title="No telephony set up." text={`${orgName} has no phone number yet.`}>
                {noTelephonyActions}
              </EmptyCard>
            )}
          </div>
        )
      ) : (
        !hasAnyLogs && !isLoading ? (
          <EmptyCard title="No activity data yet" />
        ) : periodLogs.length > 0 && filteredLogs.length === 0 && !isLoading ? (
          <EmptyCard title="No results for these filters">
            <Button variant="outline" size="sm" onClick={() => setLogsFilter(DEFAULT_LOGS_FILTER)}>
              Clear filters
            </Button>
          </EmptyCard>
        ) : (
          <LogsTable
            events={filteredLogs}
            selection={selection}
            accounts={orgAccounts}
            numbers={snapshot.numbers}
            isLoading={isLoading}
          />
        )
      )}

      {/* Assign Number Drawer */}
      <DrawerShell
        isOpen={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign number"
        subtitle={orgName}
        width="max-w-md"
        zIndex={700}
        bodyClassName="p-5 space-y-4"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAssignOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!selectedSpareId}
              onClick={() => {
                if (!selectedSpareId) return;
                const res = assignNumber(selectedSpareId, orgId);
                if (!res.ok) {
                  toast.error(res.error || "Could not assign number.");
                  return;
                }
                toast.success(`Number assigned to ${orgName}`);
                setAssignOpen(false);
              }}
            >
              Assign number
            </Button>
          </div>
        }
      >
        {spareNumbers.length === 0 ? (
          <p className="text-xs text-fg-muted">
            No unassigned spare numbers available in the pool.
          </p>
        ) : (
          <div className="space-y-2">
            <label className="text-xs font-semibold text-fg block">Select unassigned number</label>
            <select
              value={selectedSpareId}
              onChange={(e) => setSelectedSpareId(e.target.value)}
              className="w-full h-9 px-3 text-xs rounded-lg border border-line bg-surface text-fg"
            >
              {spareNumbers.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.number} · {n.country} ({n.provider})
                </option>
              ))}
            </select>
          </div>
        )}
      </DrawerShell>

      {/* Number-wise Settings Drawer (shared AdminNumberSettingsDrawer component) */}
      <AdminNumberSettingsDrawer
        numberId={settingsTargetId}
        onClose={() => setSettingsTargetId(null)}
        orgName={orgName}
      />

      {/* Edit Limits Drawer */}
      <AdminOrgEditLimitsDrawer
        isOpen={editLimitsOpen}
        onClose={() => setEditLimitsOpen(false)}
        orgId={orgId}
        orgName={orgName}
        limits={usageInfo.limits}
        usage={usageInfo.usage}
      />

      {/* Flag as Spam Confirmation Modal */}
      <Modal
        isOpen={!!confirmFlagNum}
        onClose={() => setConfirmFlagNum(null)}
        title={`Flag ${confirmFlagNum?.number} as spam?`}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmFlagNum(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!confirmFlagNum) return;
                const res = flagNumber(confirmFlagNum.id);
                setConfirmFlagNum(null);
                if (!res.ok) {
                  toast.error(res.error || "Could not flag number.");
                  return;
                }
                toast.success(
                  res.replacement
                    ? `Flagged as spam and replaced with ${res.replacement}`
                    : res.notice || `Flagged ${confirmFlagNum.number} as spam`
                );
              }}
            >
              Flag as spam
            </Button>
          </div>
        }
      >
        <p className="text-sm text-fg-secondary">
          Flagging <strong className="font-mono">{confirmFlagNum?.number}</strong> removes it from outbound rotation.
          {rotSettings.enabled && rotSettings.autoReplace
            ? " A clean spare from the same country will replace it if available."
            : ""}
        </p>
      </Modal>

      {/* Unassign Confirmation Modal */}
      <Modal
        isOpen={!!confirmUnassignNum}
        onClose={() => setConfirmUnassignNum(null)}
        title={`Unassign ${confirmUnassignNum?.number}?`}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmUnassignNum(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!confirmUnassignNum) return;
                const res = unassignNumber(confirmUnassignNum.id);
                setConfirmUnassignNum(null);
                if (!res.ok) {
                  toast.error(res.error || "Could not unassign number.");
                  return;
                }
                toast.success(`Unassigned ${confirmUnassignNum.number}`);
              }}
            >
              Unassign
            </Button>
          </div>
        }
      >
        <p className="text-sm text-fg-secondary">
          Unassign <strong className="font-mono">{confirmUnassignNum?.number}</strong> from {orgName}? It will return to the unassigned pool.
        </p>
      </Modal>

      {/* Release Number Modal */}
      <AdminOrgReleaseNumberModal
        number={releaseTarget}
        onClose={() => setReleaseTarget(null)}
        onViewCalls={onSwitchToCalls}
      />
    </div>
  );
}
