import React, { useMemo, useRef, useState } from "react";
import { AlertTriangle, Building2, Check, ChevronDown, Copy, Download, Eye, EyeOff, Flag, Globe, Key, Phone, PhoneIncoming, PhoneOutgoing, Plus, Radio, Settings, Sliders, Star, Trash2, X } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import PageHeader from "../../components/layout/PageHeader";
import PageTopBar from "../../components/layout/PageTopBar";
import DrawerShell from "../../components/ui/DrawerShell";
import { Modal } from "../../components/ui/Modal";
import { Switch } from "../../components/ui/switch";
import { Tooltip } from "../../components/ui/Tooltip";
import TableComponent, { TableColumn, TableRowAction } from "../../components/ui/TableComponent";
import IntegrationLogo from "../settings/integrations/components/IntegrationLogo";
import AdminNumberSettingsDrawer from "../../components/admin/AdminNumberSettingsDrawer";
import AddOrBuyNumberDrawer, {
  getStoredTelephonySips,
  saveStoredTelephonySips,
  type TelephonySipCredential,
} from "../settings/integrations/components/AddOrBuyNumberDrawer";
import {
  RECOMMENDED_INTEGRATION_IDS,
  CATEGORY_DEFINITIONS,
  type MarketplaceCategoryId,
} from "../settings/integrations/integrationsMeta";
import {
  ADMIN_INTEGRATIONS_CATALOG,
  getIntegrationAnalyticsSeries,
  getIntegrationErrorLogs,
  getIntegrationMetrics30d,
  toggleIntegrationPlatformActive,
  useAdminIntegrations,
  type AdminCatalogIntegrationItem,
  type IntegrationErrorLogRow,
} from "../../../lib/adminIntegrationsStore";
import { SCENARIO_ORGANIZATIONS } from "../../../lib/platform/organizations";
import { orgUsage } from "../../../lib/platform/metrics";
import { buildCallChartBuckets } from "../../../lib/platform/callsView";
import { filterNumbersByDirection } from "../../../lib/platform/integrationsView";
import {
  addPlatformNumber,
  assignNumber as assignPlatformNumber,
  clearFlag as clearNumberFlag,
  flagNumber,
  releaseNumber as releasePlatformNumber,
  setDefaultSettings,
  setInRotation,
  setLimits,
  updateNumberConfig,
  usePlatformSnapshot,
} from "../../../lib/platform/store";
import type { DefaultNumberSettings, NumberDirection, PlatformNumber } from "../../../lib/platform/types";
import { useOrganization } from "../../context/OrganizationContext";
import { exportToCsv } from "../../../lib/productAnalyticsStore";

type DrawerTab = "general" | "analytics" | "logs";

export default function AdminIntegrations() {
  const { states } = useAdminIntegrations();
  const { organizations } = useOrganization();
  const platformSnapshot = usePlatformSnapshot();
  const [activeCat, setActiveCat] = useState<string>("telephony");
  const [customCategories, setCustomCategories] = useState<Array<{ id: string; label: string; subtitle: string }>>([]);
  const [categoryOverrides, setCategoryOverrides] = useState<Record<string, string>>({});
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const catDropdownRef = useRef<HTMLDivElement>(null);
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [telephonySubTab, setTelephonySubTab] = useState<"providers" | "numbers">("providers");
  const [numbersDirectionTab, setNumbersDirectionTab] = useState<"outbound" | "inbound">("outbound");
  const [searchQuery, setSearchQuery] = useState("");
  const [revealedCreds, setRevealedCreds] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [credDrafts, setCredDrafts] = useState<Record<string, { apiKey: string; secret: string; endpoint: string }>>({});

  // Add / Buy Number Drawer (reusing client AddOrBuyNumberDrawer)
  const [showAddNumberDrawer, setShowAddNumberDrawer] = useState(false);

  // Multi-SIP Credentials state (for integration detail drawer)
  const [sipList, setSipList] = useState<TelephonySipCredential[]>([]);
  const [showAddSipForm, setShowAddSipForm] = useState(true);
  const [sipLabel, setSipLabel] = useState("");
  const [sipApiKey, setSipApiKey] = useState("");
  const [sipApiSecret, setSipApiSecret] = useState("");
  const [showNewSipSecret, setShowNewSipSecret] = useState(false);

  // Product-level Number Settings Drawer
  const [numberSettingsId, setNumberSettingsId] = useState<string | null>(null);
  const numberSettingsTarget = useMemo(
    () => platformSnapshot.numbers.find((n) => n.id === numberSettingsId && !n.releasedAt) ?? null,
    [platformSnapshot.numbers, numberSettingsId]
  );
  const [numLimitConcurrent, setNumLimitConcurrent] = useState("10");
  const [numLimitPer10, setNumLimitPer10] = useState("60");
  const [numLimitPer30, setNumLimitPer30] = useState("150");
  const [numLimitPerDay, setNumLimitPerDay] = useState("500");
  const [numLimitAvgMin, setNumLimitAvgMin] = useState("6");

  React.useEffect(() => {
    if (!numberSettingsTarget?.orgId) return;
    const lim = platformSnapshot.limits[numberSettingsTarget.orgId];
    if (!lim) return;
    setNumLimitConcurrent(String(lim.concurrent));
    setNumLimitPer10(String(lim.per10Min));
    setNumLimitPer30(String(lim.per30Min));
    setNumLimitPerDay(String(lim.perDay));
    setNumLimitAvgMin(String(Math.max(1, Math.round(lim.avgCallAlertSec / 60))));
  }, [numberSettingsTarget, platformSnapshot.limits]);

  // Confirm Deactivation Modal
  const [confirmDeactivateItem, setConfirmDeactivateItem] =
    useState<AdminCatalogIntegrationItem | null>(null);
  const [pauseExisting, setPauseExisting] = useState(false);
  const [deactivateReason, setDeactivateReason] = useState("");

  // Admin Detail Drawer
  const [drawerItem, setDrawerItem] = useState<AdminCatalogIntegrationItem | null>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("general");
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30);
  const [logStatusFilter, setLogStatusFilter] = useState<"all" | "error" | "warning" | "resolved">("all");
  const [logOrgFilter, setLogOrgFilter] = useState<string>("all");

  // Telephony Numbers Tab State (synced with platformSnapshot)
  const [numbersSearchQuery, setNumbersSearchQuery] = useState("");
  const [providerFilter, setProviderFilter] = useState("all");
  const [orgFilter, setOrgFilter] = useState("all");
  const [platformNumberToAssign, setPlatformNumberToAssign] = useState<PlatformNumber | null>(null);
  const [targetOrgId, setTargetOrgId] = useState("");
  const [platformNumberForCountries, setPlatformNumberForCountries] = useState<PlatformNumber | null>(null);
  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);
  const [showDefaultSettingsDrawer, setShowDefaultSettingsDrawer] = useState(false);
  const [defaultDraft, setDefaultDraft] = useState<DefaultNumberSettings>(() => platformSnapshot.defaultSettings);
  React.useEffect(() => {
    setDefaultDraft(platformSnapshot.defaultSettings);
  }, [platformSnapshot.defaultSettings]);

  const allCategories = useMemo(
    () => [
      ...CATEGORY_DEFINITIONS.map((c) => ({ id: c.id as string, label: c.label, subtitle: c.subtitle })),
      ...customCategories,
    ],
    [customCategories]
  );

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ADMIN_INTEGRATIONS_CATALOG.filter((item) => {
      const effectiveCat = categoryOverrides[item.id] ?? item.category;
      if (effectiveCat !== activeCat) return false;
      if (!q) return true;
      return `${item.name} ${item.description} ${item.categoryLabel}`
        .toLowerCase()
        .includes(q);
    });
  }, [activeCat, searchQuery, categoryOverrides]);

  const groupedByCategory = useMemo(() => {
    return allCategories
      .filter((c) => c.id === activeCat)
      .map((cat) => ({
        ...cat,
        items: filteredCatalog,
      }));
  }, [allCategories, activeCat, filteredCatalog]);

  const handleToggleClick = (
    e: React.MouseEvent,
    item: AdminCatalogIntegrationItem
  ) => {
    e.stopPropagation();
    const currentState = states[item.id] ?? { active: true, pauseExisting: false };
    if (currentState.active) {
      setConfirmDeactivateItem(item);
      setPauseExisting(false);
      setDeactivateReason("");
    } else {
      toggleIntegrationPlatformActive(item.id, {
        active: true,
        reason: "Re-enabled by admin",
      });
      toast.success(`${item.name} re-enabled across platform`);
    }
  };

  const handleConfirmDeactivate = () => {
    if (!confirmDeactivateItem) return;
    if (!deactivateReason.trim()) {
      toast.error("Please enter a reason for deactivation");
      return;
    }
    toggleIntegrationPlatformActive(confirmDeactivateItem.id, {
      active: false,
      pauseExisting,
      reason: deactivateReason.trim(),
    });
    toast.success(`${confirmDeactivateItem.name} deactivated`);
    setConfirmDeactivateItem(null);
  };

  const handleOpenDrawer = (item: AdminCatalogIntegrationItem) => {
    setDrawerItem(item);
    setDrawerTab("general");
    setRangeDays(30);
    setLogStatusFilter("all");
    setLogOrgFilter("all");
    setSipList(getStoredTelephonySips(item.id));
    setShowAddSipForm(true);
    setSipLabel("");
    setSipApiKey("");
    setSipApiSecret("");
  };

  const getCreds = (item: AdminCatalogIntegrationItem) =>
    credDrafts[item.id] ?? {
      apiKey: `mk_live_${item.id.replace(/[^a-z0-9]/gi, "")}_9f42a8c1`,
      secret: `sk_live_${item.id.replace(/[^a-z0-9]/gi, "")}_77b1e30d9a`,
      endpoint:
        item.category === "telephony"
          ? `sip.${item.id}.mantraassist.io`
          : `https://api.mantraassist.io/webhooks/${item.id}`,
    };

  const handleCopyCred = (val: string, label: string) => {
    navigator.clipboard?.writeText(val);
    setCopiedKey(label);
    toast.success(`Copied ${label}`);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const allOrgsForLookup = useMemo(() => {
    const map = new Map<string, { id: string; name: string; orgCode: string }>();
    for (const o of SCENARIO_ORGANIZATIONS) {
      map.set(o.id, { id: o.id, name: o.name, orgCode: o.orgCode });
    }
    for (const o of organizations) {
      if (!map.has(o.id)) {
        map.set(o.id, { id: o.id, name: o.name, orgCode: o.orgCode || "ORG-0001" });
      }
    }
    return Array.from(map.values());
  }, [organizations]);

  const orgLookup = useMemo(
    () => new Map(allOrgsForLookup.map((o) => [o.id, o])),
    [allOrgsForLookup]
  );

  const filteredPlatformNumbers = useMemo(() => {
    const active = platformSnapshot.numbers.filter((n) => !n.releasedAt);
    return filterNumbersByDirection(active, numbersDirectionTab)
      .filter((item) => {
        if (providerFilter !== "all" && item.provider !== providerFilter) return false;
        if (orgFilter !== "all") {
          if (orgFilter === "unassigned" && item.orgId !== null) return false;
          if (orgFilter !== "unassigned" && item.orgId !== orgFilter) return false;
        }
        if (numbersSearchQuery.trim()) {
          const q = numbersSearchQuery.toLowerCase();
          const org = item.orgId ? orgLookup.get(item.orgId) : undefined;
          const label = item.label || item.links.map((l) => l.name).join(" ");
          return [item.number, item.provider, item.country, label, org?.name, org?.orgCode]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(q);
        }
        return true;
      });
  }, [platformSnapshot.numbers, numbersDirectionTab, providerFilter, orgFilter, numbersSearchQuery, orgLookup]);

  const platformNumberColumns: TableColumn<PlatformNumber>[] = [
    {
      id: "number",
      header: "PHONE NUMBER",
      render: (row) => (
        <span className="font-mono font-bold text-fg-alt text-xs tabular-nums whitespace-nowrap">
          {row.number}
        </span>
      ),
    },
    {
      id: "label",
      header: "LABEL",
      render: (row) => (
        <span className="text-xs font-medium text-fg-soft whitespace-nowrap">
          {row.label || row.links.map((l) => l.name).join(", ") || "—"}
        </span>
      ),
    },
    {
      id: "provider",
      header: "PROVIDER",
      render: (row) => (
        <span className="text-xs text-fg-secondary whitespace-nowrap">{row.provider}</span>
      ),
    },
    {
      id: "numberSource",
      header: "TYPE",
      render: (row) => (
        <span className="text-xs font-medium text-fg-secondary whitespace-nowrap">
          {row.numberSource === "custom" ? "Custom" : "Default"}
        </span>
      ),
    },
    {
      id: "orgCode",
      header: "ORG ID",
      render: (row) => {
        const org = row.orgId ? orgLookup.get(row.orgId) : undefined;
        return (
          <span className="font-mono text-xs font-medium text-fg-tertiary tabular-nums">
            {org?.orgCode || "—"}
          </span>
        );
      },
    },
    {
      id: "orgName",
      header: "ORGANIZATION",
      render: (row) => {
        const org = row.orgId ? orgLookup.get(row.orgId) : undefined;
        return (
          <span className="text-xs font-medium text-fg-alt truncate max-w-[160px] block">
            {org?.name || "Unassigned"}
          </span>
        );
      },
    },
    ...(numbersDirectionTab === "outbound"
      ? [
          {
            id: "priority",
            header: "PRIORITY",
            render: (row: PlatformNumber) => (
              <span className="font-mono text-xs font-semibold text-fg-secondary tabular-nums">
                {row.priority ?? 1}
              </span>
            ),
          },
          {
            id: "targetCountries",
            header: "TARGETED COUNTRIES",
            render: (row: PlatformNumber) => {
              const countries = row.targetCountries || [row.country];
              return (
                <span className="text-xs text-fg-secondary whitespace-nowrap">
                  {countries.slice(0, 2).join(", ")}
                  {countries.length > 2 ? ` +${countries.length - 2}` : ""}
                </span>
              );
            },
          },
        ]
      : []),
    {
      id: "warning",
      header: "WARNING",
      render: (row) => {
        if (!row.orgId) return <span className="text-[11px] text-fg-muted">—</span>;
        const usage = orgUsage(platformSnapshot, row.orgId);
        const queuedForNumber = platformSnapshot.calls.filter(
          (c) => c.numberId === row.id && c.status === "Queued"
        ).length;
        const isAtLimit = usage.health === "at_limit" || queuedForNumber > 0;
        return isAtLimit ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border bg-danger-50 border-danger-200/80 text-danger-fg-700 text-[11px] font-semibold whitespace-nowrap">
            <AlertTriangle className="w-3 h-3 shrink-0" />
            High volume · {queuedForNumber || usage.queued} queued
          </span>
        ) : (
          <span className="text-[11px] font-medium text-fg-muted">Normal</span>
        );
      },
    },
    {
      id: "status",
      header: "STATUS",
      render: (row) => (
        <Switch
          checked={row.active !== false}
          onCheckedChange={(checked) => {
            updateNumberConfig(row.id, { active: checked });
            toast.success(checked ? "Number activated" : "Number deactivated");
          }}
        />
      ),
    },
  ];

  const platformNumberRowActions: TableRowAction<PlatformNumber>[] = [
    {
      label: "Settings",
      icon: <Sliders className="w-3.5 h-3.5 text-fg-secondary" />,
      onClick: (item) => setNumberSettingsId(item.id),
    },
    {
      label: "Flag as spam",
      icon: <Flag className="w-3.5 h-3.5 text-accent-rose-fg-600" />,
      hidden: (item) => item.reputation === "Flagged",
      onClick: (item) => {
        const res = flagNumber(item.id);
        if (!res.ok) {
          toast.error(res.error || "Could not flag number.");
          return;
        }
        toast.success(
          res.replacement
            ? `Flagged ${item.number} as spam and replaced with ${res.replacement}`
            : `Flagged ${item.number} as spam`
        );
      },
    },
    {
      label: "Clear spam flag",
      icon: <Flag className="w-3.5 h-3.5 text-success-fg-600" />,
      hidden: (item) => item.reputation !== "Flagged",
      onClick: (item) => {
        clearNumberFlag(item.id);
        toast.success(`Cleared spam flag on ${item.number}`);
      },
    },
    {
      label: "Assign Organization",
      icon: <Building2 className="w-3.5 h-3.5 text-primary-fg-600" />,
      onClick: (item) => {
        setPlatformNumberToAssign(item);
        setTargetOrgId(item.orgId || allOrgsForLookup[0]?.id || "");
      },
    },
    {
      label: "Edit Target Countries",
      icon: <Globe className="w-3.5 h-3.5 text-accent-indigo-fg-600" />,
      onClick: (item) => {
        setPlatformNumberForCountries(item);
        setSelectedCountries(item.targetCountries || [item.country]);
      },
    },
    {
      label: "Release Number",
      icon: <X className="w-3.5 h-3.5 text-accent-rose-fg-600" />,
      onClick: (item) => {
        if (confirm(`Release ${item.number} back to carrier (${item.provider})?`)) {
          const res = releasePlatformNumber(item.id);
          if (!res.ok) {
            toast.error(res.blockers[0]?.message || "Cannot release number right now.");
            return;
          }
          toast.success(`Released ${item.number}`);
        }
      },
    },
  ];

  const drawerState = drawerItem
    ? states[drawerItem.id] ?? { id: drawerItem.id, active: true, pauseExisting: false }
    : null;
  const drawerMetrics = useMemo(
    () => (drawerItem ? getIntegrationMetrics30d(drawerItem.id) : null),
    [drawerItem]
  );
  const drawerSeries = useMemo(
    () => (drawerItem ? getIntegrationAnalyticsSeries(drawerItem.id, rangeDays) : []),
    [drawerItem, rangeDays]
  );

  const drawerLogs = useMemo(() => {
    if (!drawerItem) return [];
    return getIntegrationErrorLogs(drawerItem.id).filter((l) => {
      if (logStatusFilter !== "all" && l.status !== logStatusFilter) return false;
      if (logOrgFilter !== "all" && l.orgName !== logOrgFilter) return false;
      return true;
    });
  }, [drawerItem, logStatusFilter, logOrgFilter]);

  const handleExportLogsCsv = () => {
    if (!drawerItem) return;
    const headers = ["Time", "Organization", "Module", "Status Code", "Message", "Latency (ms)", "Status"];
    const rows = drawerLogs.map((l) => [
      l.time,
      `"${l.orgName.replace(/"/g, '""')}"`,
      l.module,
      l.statusCode,
      `"${l.message.replace(/"/g, '""')}"`,
      l.latencyMs,
      l.status,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${drawerItem.id}-integration-logs.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Exported integration logs CSV");
  };

  const logColumns: TableColumn<IntegrationErrorLogRow>[] = [
    {
      id: "time",
      header: "TIME",
      align: "left",
      render: (r) => <span className="text-[11px] font-mono text-fg-muted">{r.time}</span>,
    },
    {
      id: "orgName",
      header: "ORG",
      align: "left",
      render: (r) => <span className="text-xs font-medium text-fg-soft">{r.orgName}</span>,
    },
    {
      id: "module",
      header: "MODULE",
      align: "left",
      render: (r) => <span className="text-xs text-fg-tertiary">{r.module}</span>,
    },
    {
      id: "message",
      header: "STATUS / MESSAGE",
      align: "left",
      render: (r) => (
        <span className="text-xs text-fg-secondary">
          <span className="font-mono font-semibold mr-1.5">{r.statusCode}</span>
          {r.message}
        </span>
      ),
    },
    {
      id: "latencyMs",
      header: "LATENCY",
      align: "right",
      render: (r) => (
        <span className="text-xs font-mono tabular-nums text-fg-tertiary">{r.latencyMs}ms</span>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-canvas pb-16">
      <div className="w-full px-6 pt-5 space-y-6">
        <PageHeader
          title="Integrations"
          subtitle="Monitor platform-wide integration health, usage metrics, and toggle availability for client workspaces."
        />

        {/* Single Unified PageTopBar (Category Dropdown + Providers/Numbers + Search + Filters + Actions) */}
        <PageTopBar
          leftElementFirst
          leftElement={
            <div className="flex items-center gap-2 flex-wrap">
              {/* Custom Category Dropdown matching client IntegrationsFilterBar */}
              <div ref={catDropdownRef} className="relative">
                <button
                  type="button"
                  aria-label="Filter integrations by category"
                  aria-expanded={catDropdownOpen}
                  onClick={() => setCatDropdownOpen((v) => !v)}
                  className="h-9 px-3.5 bg-surface border border-line hover:border-line-strong rounded-xl text-xs font-semibold text-fg-soft-alt flex items-center justify-between gap-2 min-w-[165px] cursor-pointer"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  <span className="truncate">
                    {allCategories.find((c) => c.id === activeCat)?.label || "Telephony"}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-fg-muted shrink-0 transition-transform ${
                      catDropdownOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {catDropdownOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setCatDropdownOpen(false)} />
                    <div className="absolute left-0 top-full mt-1.5 w-[210px] bg-surface border border-line rounded-xl shadow-lg p-1.5 z-40 space-y-0.5">
                      {allCategories.map((opt) => {
                        const isSelected = opt.id === activeCat;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setActiveCat(opt.id);
                              setTelephonySubTab("providers");
                              setCatDropdownOpen(false);
                            }}
                            className={`w-full px-2.5 py-2 rounded-lg text-left text-xs flex items-center justify-between gap-2 cursor-pointer ${
                              isSelected
                                ? "bg-surface-muted text-fg-soft-alt font-semibold"
                                : "text-fg-tertiary hover:bg-surface-subtle font-medium"
                            }`}
                          >
                            <span className="truncate">{opt.label}</span>
                            {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                      <div className="pt-1 mt-1 border-t border-line-subtle">
                        <button
                          type="button"
                          onClick={() => {
                            setCatDropdownOpen(false);
                            setNewCategoryName("");
                            setShowAddCategoryModal(true);
                          }}
                          className="w-full px-2.5 py-2 rounded-lg text-left text-xs font-semibold text-primary-fg-700 hover:bg-primary-50 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Category
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {activeCat === "telephony" && (
                <div className="inline-flex items-center gap-1 p-1 rounded-full bg-surface-muted/90 border border-line/70 w-fit">
                  <button
                    type="button"
                    onClick={() => setTelephonySubTab("providers")}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs transition-all cursor-pointer ${
                      telephonySubTab === "providers"
                        ? "bg-surface text-fg font-semibold shadow-2xs ring-1 ring-emphasis/[0.04]"
                        : "bg-transparent text-fg-muted hover:text-fg-soft font-medium"
                    }`}
                  >
                    <Radio className="w-3.5 h-3.5" />
                    Providers
                  </button>
                  <button
                    type="button"
                    onClick={() => setTelephonySubTab("numbers")}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs transition-all cursor-pointer ${
                      telephonySubTab === "numbers"
                        ? "bg-surface text-fg font-semibold shadow-2xs ring-1 ring-emphasis/[0.04]"
                        : "bg-transparent text-fg-muted hover:text-fg-soft font-medium"
                    }`}
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Numbers
                  </button>
                </div>
              )}

              {activeCat === "telephony" && telephonySubTab === "numbers" && (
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
          searchQuery={activeCat === "telephony" && telephonySubTab === "numbers" ? numbersSearchQuery : searchQuery}
          onSearchChange={activeCat === "telephony" && telephonySubTab === "numbers" ? setNumbersSearchQuery : setSearchQuery}
          searchPlaceholder={
            activeCat === "telephony" && telephonySubTab === "numbers"
              ? "Search phone number, organization, or ORG ID..."
              : "Search integrations..."
          }
          filterFields={
            activeCat === "telephony" && telephonySubTab === "numbers"
              ? [
                  {
                    id: "provider",
                    label: "Provider",
                    type: "select",
                    value: providerFilter,
                    options: [
                      { label: "All Providers", value: "all" },
                      { label: "Twilio", value: "Twilio" },
                      { label: "Exotel", value: "Exotel" },
                      { label: "Plivo", value: "Plivo" },
                      { label: "Telnyx", value: "Telnyx" },
                    ],
                    onChange: (v) => setProviderFilter(v || "all"),
                  },
                  {
                    id: "organization",
                    label: "Organization",
                    type: "select",
                    value: orgFilter,
                    options: [
                      { label: "All Organizations", value: "all" },
                      { label: "Unassigned Only", value: "unassigned" },
                      ...allOrgsForLookup.map((o) => ({ label: o.name, value: o.id })),
                    ],
                    onChange: (v) => setOrgFilter(v || "all"),
                  },
                ]
              : undefined
          }
          onExport={
            activeCat === "telephony" && telephonySubTab === "numbers"
              ? () => {
                  const headers = ["Phone Number", "Country", "Provider", "Type", "ORG ID", "Organization", "Target Countries", "Status"];
                  const rows = filteredPlatformNumbers.map((p) => {
                    const org = p.orgId ? orgLookup.get(p.orgId) : undefined;
                    return [
                      `"${p.number}"`,
                      p.country,
                      p.provider,
                      p.numberSource === "custom" ? "Custom" : "Default",
                      org?.orgCode || "—",
                      `"${(org?.name || "—").replace(/"/g, '""')}"`,
                      `"${(p.targetCountries || [p.country]).join(", ")}"`,
                      p.active === false ? "Inactive" : "Active",
                    ];
                  });
                  exportToCsv("mantra-telephony-numbers", headers, rows);
                  toast.success(`Exported ${filteredPlatformNumbers.length} numbers to CSV`);
                }
              : undefined
          }
          secondaryActions={
            activeCat === "telephony" && telephonySubTab === "numbers" ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowDefaultSettingsDrawer(true)}
                  className="h-9 px-3 bg-surface hover:bg-surface-subtle border border-line rounded-xl text-xs font-semibold text-fg-secondary inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Settings className="w-3.5 h-3.5" />
                  Default Settings
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddNumberDrawer(true)}
                  className="h-9 px-3.5 bg-emphasis hover:bg-emphasis-soft text-fg-on-emphasis rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Number
                </button>
              </div>
            ) : undefined
          }
        />

        {/* Telephony Numbers Tab */}
        {activeCat === "telephony" && telephonySubTab === "numbers" ? (
          <TableComponent<PlatformNumber>
            data={filteredPlatformNumbers}
            columns={platformNumberColumns}
            rowActions={platformNumberRowActions}
            getRowId={(item) => item.id}
            defaultRowsPerPage={20}
            pageSizeOptions={[20, 50, 100]}
            emptyMessage="No phone numbers found."
          />
        ) : groupedByCategory.length === 0 || groupedByCategory.every((g) => g.items.length === 0) ? (
          <div className="bg-surface border border-line rounded-2xl p-10 text-center text-xs text-fg-muted">
            No integrations match your filter.
          </div>
        ) : (
          groupedByCategory.map((group) => (
            <section
              key={group.id}
              aria-label={group.label}
              className="bg-surface border border-line rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-4"
            >
              <div>
                <h3
                  className="m-0 text-[16px] font-semibold text-fg-soft-alt"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {group.label}
                </h3>
                <p className="m-0 mt-0.5 text-xs text-fg-muted-alt2">{group.subtitle}</p>
              </div>

              <div className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-4">
                {group.items.map((item) => {
                  const st = states[item.id] ?? { active: true, pauseExisting: false };
                  const isRecommended = RECOMMENDED_INTEGRATION_IDS.includes(item.id);
                  const ratingVal = item.category === "telephony" ? "4.8" : "4.7";

                  return (
                    <div
                      key={item.id}
                      className="bg-gradient-to-b from-surface to-surface-subtle border border-line rounded-xl flex flex-col justify-between overflow-hidden transition-all duration-150 hover:border-line-stronger-alt2 hover:shadow-[0_4px_14px_rgba(15,23,42,0.06)] h-full"
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenDrawer(item)}
                        className="border-0 bg-transparent text-left p-4 pb-2 flex flex-col gap-2.5 w-full text-inherit cursor-pointer focus-visible:outline-none"
                      >
                        <div className="flex items-start justify-between gap-3 w-full">
                          <div className="flex items-center gap-3 min-w-0">
                            <IntegrationLogo id={item.id} name={item.name} size="md" />
                            <span
                              className="text-[15px] font-semibold text-fg-soft-alt truncate"
                              style={{ fontFamily: "Outfit, sans-serif" }}
                            >
                              {item.name}
                            </span>
                          </div>

                          <span
                            className={`shrink-0 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                              st.active
                                ? "bg-success-50 text-success-fg-700-alt"
                                : "bg-accent-rose-50 text-accent-rose-fg-600"
                            }`}
                          >
                            {st.active ? "Active" : "Deactivated"}
                          </span>
                        </div>

                        <p className="m-0 text-[12.5px] text-fg-tertiary-alt2 leading-[1.45] line-clamp-2 min-h-[36px]">
                          {item.description}
                        </p>

                        <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-warning-fg-700 tabular-nums">
                          <div className="inline-flex items-center gap-0.5">
                            {Array.from({ length: 5 }).map((_, idx) => (
                              <Star
                                key={idx}
                                className="w-3 h-3"
                                style={{ color: "#FACC15", fill: "#FACC15" }}
                              />
                            ))}
                          </div>
                          <span className="text-fg-tertiary-alt2">{ratingVal}</span>
                        </div>
                      </button>

                      <div className="flex justify-between items-center gap-2 px-4 pt-2 pb-4 mt-auto">
                        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                          {isRecommended && (
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary-50 text-primary-fg-700-alt">
                              Recommended
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={st.active}
                          aria-label={`Toggle ${item.name} active state`}
                          onClick={(e) => handleToggleClick(e, item)}
                          className={`w-10 h-5.5 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                            st.active ? "bg-emphasis-soft-alt3" : "bg-surface-stronger"
                          }`}
                        >
                          <span
                            className={`block w-4.5 h-4.5 rounded-full bg-surface shadow-xs transition-transform ${
                              st.active ? "translate-x-[18px]" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>

      {/* Confirm Deactivation Modal */}
      <Modal
        isOpen={Boolean(confirmDeactivateItem)}
        onClose={() => setConfirmDeactivateItem(null)}
        title={
          confirmDeactivateItem
            ? `Deactivate ${confirmDeactivateItem.name}?`
            : "Deactivate integration"
        }
        maxWidth="md"
        footer={
          <div className="flex items-center justify-end gap-2.5 w-full">
            <button
              type="button"
              onClick={() => setConfirmDeactivateItem(null)}
              className="h-9 px-4 rounded-xl border border-line bg-surface text-xs font-semibold text-fg-secondary cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDeactivate}
              className="h-9 px-4 rounded-xl bg-accent-rose-600 hover:bg-accent-rose-700 text-fg-on-emphasis text-xs font-semibold cursor-pointer"
            >
              Deactivate
            </button>
          </div>
        }
      >
        {confirmDeactivateItem && (
          <div className="space-y-4">
            <p className="text-xs text-fg-tertiary leading-relaxed m-0">
              Deactivate {confirmDeactivateItem.name}? New connections will be blocked and clients will see it as temporarily unavailable.
            </p>

            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-line bg-surface-subtle cursor-pointer">
              <input
                type="checkbox"
                checked={pauseExisting}
                onChange={(e) => setPauseExisting(e.target.checked)}
                className="w-4 h-4 accent-brand cursor-pointer"
              />
              <span className="text-xs font-medium text-fg-soft">
                Also pause existing connections (
                {getIntegrationMetrics30d(confirmDeactivateItem.id).connectedOrgs} orgs)
              </span>
            </label>

            <div>
              <label className="block text-xs font-semibold text-fg-secondary mb-1.5">
                Reason <span className="text-accent-rose-fg-500">*</span>
              </label>
              <input
                type="text"
                value={deactivateReason}
                onChange={(e) => setDeactivateReason(e.target.value)}
                placeholder="e.g. Upstream API maintenance or webhook outage"
                className="w-full h-10 px-3 rounded-xl border border-line text-xs outline-none focus:border-brand"
              />
            </div>
          </div>
        )}
      </Modal>

      {/* Admin Integration Detail Drawer (520px+ with 4 tabs) */}
      <DrawerShell
        isOpen={Boolean(drawerItem)}
        onClose={() => setDrawerItem(null)}
        title={drawerItem?.name || "Integration"}
        subtitle={drawerItem?.description}
        icon={
          drawerItem ? (
            <IntegrationLogo id={drawerItem.id} name={drawerItem.name} size="sm" />
          ) : undefined
        }
        width="max-w-[680px]"
        zIndex={1040}
        tabs={
          <div className="flex gap-5 overflow-x-auto">
            {(
              [
                { id: "general", label: "General" },
                { id: "analytics", label: "Analytics" },
                { id: "logs", label: "Logs" },
              ] as { id: DrawerTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setDrawerTab(t.id)}
                className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  drawerTab === t.id
                    ? "border-emphasis-soft-alt3 text-fg-soft-alt"
                    : "border-transparent text-fg-muted hover:text-fg-soft"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        }
      >
        {drawerItem && drawerState && drawerMetrics && (
          <>
            {drawerTab === "general" && (() => {
              const creds = getCreds(drawerItem);
              const isRevealed = !!revealedCreds[drawerItem.id];
              return (
                <div className="space-y-4">
                  <div className="border border-line rounded-xl p-4 bg-surface-subtle/70 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-semibold text-fg">
                        Platform Availability
                      </div>
                      <div className="text-[11px] text-fg-muted mt-0.5">
                        {drawerState.active
                          ? "Available to all workspaces for new and active syncs."
                          : drawerState.pauseExisting
                            ? "Deactivated and existing workspace syncs are paused."
                            : "Deactivated for new connections."}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={drawerState.active}
                      onClick={(e) => handleToggleClick(e, drawerItem)}
                      className={`w-11 h-6 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                        drawerState.active ? "bg-emphasis-soft-alt3" : "bg-surface-stronger"
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full bg-surface shadow-xs transition-transform ${
                          drawerState.active ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  {/* Multi-SIP / API Credentials Section (matches client SIP Credentials UI) */}
                  <div className="border border-line rounded-xl p-4 bg-surface space-y-3">
                    <div className="flex items-center justify-between border-b border-line-subtle pb-2.5">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-fg uppercase tracking-wider">
                          <Key className="w-3.5 h-3.5 text-fg-muted" />
                          <span>
                            {drawerItem.category === "telephony"
                              ? "SIP Credentials"
                              : "API & Webhook Credentials"}
                          </span>
                        </div>
                        <p className="text-[11px] text-fg-muted mt-0.5 m-0">
                          Add one or more {drawerItem.category === "telephony" ? "SIP API & Secret credentials" : "API credentials"} for {drawerItem.name}.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowAddSipForm((v) => !v)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary-fg-700 hover:underline cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {drawerItem.category === "telephony" ? "Add SIP" : "Add Credential"}
                      </button>
                    </div>

                    {sipList.length > 0 && (
                      <div className="space-y-2">
                        {sipList.map((sip) => {
                          const revealed = !!revealedCreds[sip.id];
                          return (
                            <div key={sip.id} className="p-3 rounded-xl border border-line-alt bg-surface-subtle space-y-1.5 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-fg">{sip.name}</span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setRevealedCreds((p) => ({ ...p, [sip.id]: !revealed }))}
                                    className="p-1 text-fg-muted hover:text-fg cursor-pointer"
                                    title={revealed ? "Hide secret" : "Reveal secret"}
                                  >
                                    {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyCred(sip.apiKey, sip.name)}
                                    className="p-1 text-fg-muted hover:text-fg cursor-pointer"
                                    title="Copy API Key"
                                  >
                                    {copiedKey === sip.name ? <Check className="w-3.5 h-3.5 text-success-fg-600" /> : <Copy className="w-3.5 h-3.5" />}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = sipList.filter((s) => s.id !== sip.id);
                                      setSipList(next);
                                      saveStoredTelephonySips(drawerItem.id, next);
                                      toast.success("Removed credential");
                                    }}
                                    className="p-1 text-danger-fg-500 hover:text-danger-fg-700 cursor-pointer"
                                    title="Delete"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                              <div className="font-mono text-[11px] text-fg-secondary">
                                Key: {sip.apiKey} · Secret: {revealed ? sip.apiSecret : "••••••••••••"}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {showAddSipForm && (
                      <div className="p-3.5 rounded-xl border border-line-alt bg-surface-subtle/50 space-y-3 text-xs">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-fg-muted block">
                            {drawerItem.category === "telephony" ? "SIP Label (optional)" : "Credential Label (optional)"}
                          </label>
                          <input
                            type="text"
                            value={sipLabel}
                            onChange={(e) => setSipLabel(e.target.value)}
                            placeholder={`e.g. ${drawerItem.name} Primary SIP`}
                            className="w-full text-xs p-2.5 bg-surface border border-line-alt rounded-xl text-fg"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-fg-muted block">
                            API Key / SID <span className="text-accent-rose-fg-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={sipApiKey}
                            onChange={(e) => setSipApiKey(e.target.value)}
                            placeholder="Enter API Key or SID"
                            className="w-full text-xs p-2.5 bg-surface border border-line-alt rounded-xl font-mono text-fg"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-fg-muted block">
                            API Secret / Token <span className="text-accent-rose-fg-500">*</span>
                          </label>
                          <div className="relative">
                            <input
                              type={showNewSipSecret ? "text" : "password"}
                              value={sipApiSecret}
                              onChange={(e) => setSipApiSecret(e.target.value)}
                              placeholder="Enter API Secret or Token"
                              className="w-full text-xs p-2.5 pr-9 bg-surface border border-line-alt rounded-xl font-mono text-fg"
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewSipSecret((v) => !v)}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-fg-muted hover:text-fg cursor-pointer"
                            >
                              {showNewSipSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              if (!sipApiKey.trim() || !sipApiSecret.trim()) {
                                toast.error("API Key / SID and Secret / Token are required");
                                return;
                              }
                              const newSip: TelephonySipCredential = {
                                id: `sip-${Date.now()}`,
                                name: sipLabel.trim() || `${drawerItem.name} SIP ${sipList.length + 1}`,
                                apiKey: sipApiKey.trim(),
                                apiSecret: sipApiSecret.trim(),
                              };
                              const next = [...sipList, newSip];
                              setSipList(next);
                              saveStoredTelephonySips(drawerItem.id, next);
                              setSipLabel("");
                              setSipApiKey("");
                              setSipApiSecret("");
                              toast.success(`Saved ${newSip.name}`);
                            }}
                            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-emphasis hover:bg-scrim text-fg-on-emphasis text-xs font-semibold cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            {drawerItem.category === "telephony" ? "Save SIP" : "Save Credential"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Vertically stacked settings: Category, Auth Type, Sync Mode */}
                  <div className="border border-line rounded-xl p-4 bg-surface space-y-3">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-fg-subtle block">
                        Category
                      </label>
                      <select
                        value={categoryOverrides[drawerItem.id] ?? drawerItem.category}
                        onChange={(e) => {
                          setCategoryOverrides((prev) => ({
                            ...prev,
                            [drawerItem.id]: e.target.value,
                          }));
                          toast.success("Updated integration category");
                        }}
                        className="w-full h-9 px-3 bg-surface-subtle border border-line-alt rounded-xl text-xs font-semibold text-fg"
                      >
                        {allCategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-fg-subtle">
                        Auth Type
                      </div>
                      <div className="text-xs font-semibold text-fg p-2.5 bg-surface-subtle border border-line-alt rounded-xl">
                        {drawerItem.authLabel}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-fg-subtle">
                        Sync Mode
                      </div>
                      <div className="text-xs font-semibold text-fg p-2.5 bg-surface-subtle border border-line-alt rounded-xl">
                        {drawerItem.syncLabel}
                      </div>
                    </div>
                  </div>
              </div>
              );
            })()}

            {drawerTab === "analytics" && (
              drawerItem.category === "telephony" ? (() => {
                const provNumbers = platformSnapshot.numbers.filter(
                  (n) => !n.releasedAt && n.provider.toLowerCase() === drawerItem.name.toLowerCase()
                );
                const provNumIds = new Set(provNumbers.map((n) => n.id));
                const provCalls = platformSnapshot.calls.filter((c) => provNumIds.has(c.numberId));
                const provBuckets = buildCallChartBuckets(provCalls, "7d", platformSnapshot.now);
                const provAccounts = platformSnapshot.accounts.filter(
                  (a) => a.integrationId.toLowerCase() === drawerItem.id.toLowerCase()
                );
                const successNumbers = provNumbers.filter((n) => n.reputation === "Clean" && n.active !== false).length;
                const sipTrunkFails =
                  provNumbers.filter((n) => n.reputation === "Flagged" || n.simulateReleaseFailure).length +
                  provAccounts.filter((a) => a.status === "Error").length;
                const liveNow = provCalls.filter((c) => c.status === "In progress").length;
                const queuedNow = provCalls.filter((c) => c.status === "Queued").length;
                const trunkOutcomeData = [
                  { name: "Numbers Added", value: successNumbers },
                  { name: "SIP Trunk Fails", value: sipTrunkFails },
                ];

                return (
                  <div className="space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="border border-line rounded-xl p-3 bg-surface">
                        <div className="text-[11px] text-fg-muted">Numbers Added</div>
                        <div className="text-lg font-semibold text-success-fg-700 mt-1 tabular-nums">
                          {successNumbers}
                        </div>
                      </div>
                      <div className="border border-line rounded-xl p-3 bg-surface">
                        <div className="text-[11px] text-fg-muted">SIP Trunk Fails</div>
                        <div className="text-lg font-semibold text-accent-rose-fg-600 mt-1 tabular-nums">
                          {sipTrunkFails}
                        </div>
                      </div>
                      <div className="border border-line rounded-xl p-3 bg-surface">
                        <div className="text-[11px] text-fg-muted">Live Concurrent</div>
                        <div className="text-lg font-semibold text-fg mt-1 tabular-nums">
                          {liveNow}
                        </div>
                      </div>
                      <div className="border border-line rounded-xl p-3 bg-surface">
                        <div className="text-[11px] text-fg-muted">Queued Calls</div>
                        <div className="text-lg font-semibold text-fg mt-1 tabular-nums">
                          {queuedNow}
                        </div>
                      </div>
                    </div>

                    <div className="border border-line rounded-xl p-4 bg-surface space-y-2">
                      <div className="text-xs font-semibold text-fg-soft">
                        Calls Across {drawerItem.name} Numbers (Last 7 Days)
                      </div>
                      <div className="h-48 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={provBuckets}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                            <RechartsTooltip />
                            <Bar dataKey="outbound" name="Outbound" fill="#1456f0" radius={[4, 4, 0, 0]} />
                            <Bar dataKey="inbound" name="Inbound" fill="#6366f1" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="border border-line rounded-xl p-4 bg-surface space-y-2">
                      <div className="text-xs font-semibold text-fg-soft">
                        Peak Concurrency Across {drawerItem.name} Numbers (7d)
                      </div>
                      <div className="h-48 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={provBuckets}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                            <RechartsTooltip />
                            <Line type="linear" dataKey="peakConcurrency" name="Peak concurrency" stroke="#1456f0" strokeWidth={2} dot={{ r: 2.5 }} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    <div className="border border-line rounded-xl p-4 bg-surface space-y-2">
                      <div className="text-xs font-semibold text-fg-soft">
                        Successful Numbers Added vs SIP Trunk Fails
                      </div>
                      <div className="h-44 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={trunkOutcomeData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                            <RechartsTooltip />
                            <Bar dataKey="value" name="Count" fill="#047857" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>
                );
              })() : (
              <div className="space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="border border-line rounded-xl p-3 bg-surface">
                    <div className="text-[11px] text-fg-muted">Connected Orgs</div>
                    <div className="text-lg font-semibold text-fg mt-1 tabular-nums">
                      {drawerMetrics.connectedOrgs}
                    </div>
                  </div>
                  <div className="border border-line rounded-xl p-3 bg-surface">
                    <div className="text-[11px] text-fg-muted">Success Rate (30d)</div>
                    <div className="text-lg font-semibold text-success-fg-700 mt-1 tabular-nums">
                      {drawerMetrics.successRate}%
                    </div>
                  </div>
                  <div className="border border-line rounded-xl p-3 bg-surface">
                    <div className="text-[11px] text-fg-muted">Avg Latency</div>
                    <div className="text-lg font-semibold text-fg mt-1 tabular-nums">
                      {drawerMetrics.avgLatencyMs}ms
                    </div>
                  </div>
                  <div className="border border-line rounded-xl p-3 bg-surface">
                    <div className="text-[11px] text-fg-muted">30d Volume</div>
                    <div className="text-lg font-semibold text-fg mt-1 tabular-nums">
                      {drawerMetrics.totalVolume.toLocaleString()}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-fg-secondary">
                    Integration Telemetry
                  </span>
                  <div className="inline-flex p-0.5 rounded-lg bg-surface-muted border border-line">
                    {([7, 30, 90] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setRangeDays(d)}
                        className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                          rangeDays === d
                            ? "bg-surface text-fg shadow-2xs"
                            : "text-fg-muted hover:text-fg-soft"
                        }`}
                      >
                        {d}d
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border border-line rounded-xl p-4 bg-surface space-y-2">
                  <div className="text-xs font-semibold text-fg-soft">
                    Connected Orgs &amp; Avg Latency (ms)
                  </div>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={drawerSeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} />
                        <RechartsTooltip />
                        <Line type="monotone" dataKey="connectedOrgs" name="Connected Orgs" stroke="#1456f0" strokeWidth={2} dot={false} />
                        <Line type="monotone" dataKey="avgLatencyMs" name="Latency (ms)" stroke="#0f172a" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="border border-line rounded-xl p-4 bg-surface space-y-2">
                  <div className="text-xs font-semibold text-fg-soft">
                    Sync / API Success vs Failures
                  </div>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={drawerSeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} />
                        <RechartsTooltip />
                        <Bar dataKey="success" name="Success" fill="#047857" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="failures" name="Failures" fill="#e11d48" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
              )
            )}

            {drawerTab === "logs" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <select
                      value={logStatusFilter}
                      onChange={(e) => setLogStatusFilter(e.target.value as any)}
                      className="h-9 px-3 rounded-xl border border-line bg-surface text-xs font-semibold text-fg-secondary outline-none"
                    >
                      <option value="all">All Status</option>
                      <option value="error">Error</option>
                      <option value="warning">Warning</option>
                      <option value="resolved">Resolved</option>
                    </select>
                    {logOrgFilter !== "all" && (
                      <button
                        type="button"
                        onClick={() => setLogOrgFilter("all")}
                        className="h-9 px-3 rounded-xl border border-line bg-surface-subtle text-xs font-medium text-fg-secondary cursor-pointer"
                      >
                        Org: {logOrgFilter} ×
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleExportLogsCsv}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-line bg-surface hover:bg-surface-subtle text-xs font-semibold text-fg-soft cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                </div>

                <TableComponent<IntegrationErrorLogRow>
                  data={drawerLogs}
                  columns={logColumns}
                  getRowId={(r) => r.id}
                  enableSelection={false}
                  defaultRowsPerPage={20}
                  emptyMessage="No errors or logs matching filter."
                />
              </div>
            )}
          </>
        )}
      </DrawerShell>

      {/* Assign Number to Org Modal */}
      <Modal
        isOpen={!!platformNumberToAssign}
        onClose={() => setPlatformNumberToAssign(null)}
        title="Assign Organization"
        maxWidth="md"
      >
        <div className="space-y-4">
          <p className="text-xs text-fg-tertiary">
            Assign <span className="font-mono font-bold text-fg">{platformNumberToAssign?.number}</span> to an organization.
          </p>
          <select
            value={targetOrgId}
            onChange={(e) => setTargetOrgId(e.target.value)}
            className="w-full px-3 py-2 bg-surface border border-line rounded-xl text-xs font-medium text-fg-soft"
          >
            {allOrgsForLookup.map((o) => (
              <option key={o.id} value={o.id}>{o.name} ({o.orgCode})</option>
            ))}
          </select>
          <div className="pt-3 border-t border-line flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPlatformNumberToAssign(null)}
              className="px-3.5 py-1.5 border border-line rounded-xl text-xs font-semibold text-fg-tertiary cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (!platformNumberToAssign || !targetOrgId) return;
                const res = assignPlatformNumber(platformNumberToAssign.id, targetOrgId);
                if (!res.ok) {
                  toast.error(res.error || "Could not assign number");
                  return;
                }
                toast.success(`Assigned ${platformNumberToAssign.number}`);
                setPlatformNumberToAssign(null);
              }}
              className="px-3.5 py-1.5 bg-emphasis text-fg-on-emphasis rounded-xl text-xs font-semibold cursor-pointer"
            >
              Confirm Assignment
            </button>
          </div>
        </div>
      </Modal>

      {/* Edit Target Countries Modal */}
      <Modal
        isOpen={!!platformNumberForCountries}
        onClose={() => setPlatformNumberForCountries(null)}
        title="Edit Target Countries"
        maxWidth="md"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {["United States", "India", "United Kingdom", "Canada", "Australia", "Germany", "France", "Singapore"].map((c) => {
              const isSelected = selectedCountries.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() =>
                    setSelectedCountries((prev) =>
                      isSelected ? prev.filter((item) => item !== c) : [...prev, c]
                    )
                  }
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                    isSelected
                      ? "bg-primary-50 border-primary-300 text-primary-fg-800"
                      : "bg-surface border-line text-fg-secondary hover:bg-surface-subtle"
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
          <div className="pt-3 border-t border-line flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPlatformNumberForCountries(null)}
              className="px-3.5 py-1.5 border border-line rounded-xl text-xs font-semibold text-fg-tertiary cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (!platformNumberForCountries) return;
                updateNumberConfig(platformNumberForCountries.id, { targetCountries: selectedCountries });
                toast.success(`Updated target countries for ${platformNumberForCountries.number}`);
                setPlatformNumberForCountries(null);
              }}
              className="px-3.5 py-1.5 bg-emphasis text-fg-on-emphasis rounded-xl text-xs font-semibold cursor-pointer"
            >
              Save Countries
            </button>
          </div>
        </div>
      </Modal>

      {/* Default Settings for New Numbers Drawer */}
      <DrawerShell
        isOpen={showDefaultSettingsDrawer}
        onClose={() => setShowDefaultSettingsDrawer(false)}
        title="Default Settings for New Numbers"
        subtitle="Applied automatically whenever an organization buys or receives a new number"
        width="max-w-md"
        bodyClassName="p-5 space-y-4 bg-surface-subtle/40"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowDefaultSettingsDrawer(false)}
              className="px-4 py-2 border border-line rounded-xl text-xs font-semibold text-fg-tertiary cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const res = setDefaultSettings(defaultDraft);
                if (!res.ok) {
                  toast.error(res.error || "Could not save default settings.");
                  return;
                }
                toast.success("Default settings for new numbers saved");
                setShowDefaultSettingsDrawer(false);
              }}
              className="px-4 py-2 bg-emphasis text-fg-on-emphasis rounded-xl text-xs font-semibold cursor-pointer"
            >
              Save Defaults
            </button>
          </div>
        }
      >
        <div className="space-y-3 text-xs">
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-fg-muted block">Default priority</label>
            <input
              type="number"
              min={1}
              value={defaultDraft.priority}
              onChange={(e) => setDefaultDraft((d) => ({ ...d, priority: Math.max(1, Number(e.target.value) || 1) }))}
              className="w-full text-xs p-2.5 bg-surface border border-line-alt rounded-xl font-mono tabular-nums font-semibold"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-fg-muted block">Concurrent limit</label>
            <input
              type="number"
              min={1}
              value={defaultDraft.limits.concurrent}
              onChange={(e) =>
                setDefaultDraft((d) => ({
                  ...d,
                  limits: { ...d.limits, concurrent: Math.max(1, Number(e.target.value) || 1) },
                }))
              }
              className="w-full text-xs p-2.5 bg-surface border border-line-alt rounded-xl font-mono tabular-nums font-semibold"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-fg-muted block">Calls per 10 min</label>
            <input
              type="number"
              min={1}
              value={defaultDraft.limits.per10Min}
              onChange={(e) =>
                setDefaultDraft((d) => ({
                  ...d,
                  limits: { ...d.limits, per10Min: Math.max(1, Number(e.target.value) || 1) },
                }))
              }
              className="w-full text-xs p-2.5 bg-surface border border-line-alt rounded-xl font-mono tabular-nums font-semibold"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-fg-muted block">Calls per 30 min</label>
            <input
              type="number"
              min={1}
              value={defaultDraft.limits.per30Min}
              onChange={(e) =>
                setDefaultDraft((d) => ({
                  ...d,
                  limits: { ...d.limits, per30Min: Math.max(1, Number(e.target.value) || 1) },
                }))
              }
              className="w-full text-xs p-2.5 bg-surface border border-line-alt rounded-xl font-mono tabular-nums font-semibold"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-fg-muted block">Max calls per day</label>
            <input
              type="number"
              min={1}
              value={defaultDraft.limits.perDay}
              onChange={(e) =>
                setDefaultDraft((d) => ({
                  ...d,
                  limits: { ...d.limits, perDay: Math.max(1, Number(e.target.value) || 1) },
                }))
              }
              className="w-full text-xs p-2.5 bg-surface border border-line-alt rounded-xl font-mono tabular-nums font-semibold"
            />
          </div>
          <label className="flex items-center justify-between p-2.5 bg-surface border border-line-alt rounded-xl">
            <span className="text-fg-secondary font-medium">Add new numbers to rotation by default</span>
            <Switch
              checked={defaultDraft.inRotation}
              onCheckedChange={(checked) => setDefaultDraft((d) => ({ ...d, inRotation: checked }))}
            />
          </label>
          <label className="flex items-center justify-between p-2.5 bg-surface border border-line-alt rounded-xl">
            <span className="text-fg-secondary font-medium">Enable rotation on new organizations</span>
            <Switch
              checked={defaultDraft.rotation.enabled}
              onCheckedChange={(checked) =>
                setDefaultDraft((d) => ({ ...d, rotation: { ...d.rotation, enabled: checked } }))
              }
            />
          </label>
          <label className="flex items-center justify-between p-2.5 bg-surface border border-line-alt rounded-xl">
            <span className="text-fg-secondary font-medium">Auto-replace flagged numbers</span>
            <Switch
              checked={defaultDraft.rotation.autoReplace}
              onCheckedChange={(checked) =>
                setDefaultDraft((d) => ({ ...d, rotation: { ...d.rotation, autoReplace: checked } }))
              }
            />
          </label>
        </div>
      </DrawerShell>

      {/* Add Category Modal */}
      <Modal
        isOpen={showAddCategoryModal}
        onClose={() => setShowAddCategoryModal(false)}
        title="Add Integration Category"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-fg-secondary block">Category Name</label>
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="e.g. Patient Engagement"
              className="w-full h-9 px-3 rounded-xl border border-line text-xs"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <button
              type="button"
              onClick={() => setShowAddCategoryModal(false)}
              className="px-3.5 py-1.5 border border-line rounded-xl text-xs font-semibold text-fg-tertiary cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const trimmed = newCategoryName.trim();
                if (!trimmed) {
                  toast.error("Enter a category name");
                  return;
                }
                const id = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, "-");
                setCustomCategories((prev) => [
                  ...prev,
                  { id, label: trimmed, subtitle: `Custom category for ${trimmed}` },
                ]);
                setActiveCat(id);
                setShowAddCategoryModal(false);
                toast.success(`Added category "${trimmed}"`);
              }}
              className="px-3.5 py-1.5 bg-emphasis text-fg-on-emphasis rounded-xl text-xs font-semibold cursor-pointer"
            >
              Add Category
            </button>
          </div>
        </div>
      </Modal>

      {/* Product-level Number Settings Drawer (exact same AdminNumberSettingsDrawer component) */}
      <AdminNumberSettingsDrawer
        numberId={numberSettingsId}
        onClose={() => setNumberSettingsId(null)}
        orgName={
          numberSettingsTarget?.orgId
            ? orgLookup.get(numberSettingsTarget.orgId)?.name
            : undefined
        }
      />

      {/* Add / Buy Number Drawer (exact same client AddOrBuyNumberDrawer component) */}
      <AddOrBuyNumberDrawer
        isOpen={showAddNumberDrawer}
        initialMode="add"
        onClose={() => setShowAddNumberDrawer(false)}
        onCreateNumber={(payload) => {
          const res = addPlatformNumber({
            number: payload.phoneNumber,
            country: payload.country,
            provider: payload.provider,
            numberSource: payload.verified ? "custom" : "default",
            label: payload.label,
          });
          if (!res.ok) {
            toast.error(res.error || "Could not add number.");
            return;
          }
          toast.success(`Added ${payload.phoneNumber}`);
          setShowAddNumberDrawer(false);
        }}
      />
    </div>
  );
}
