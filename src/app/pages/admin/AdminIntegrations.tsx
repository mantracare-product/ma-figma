import React, { useMemo, useState } from "react";
import { Download, Eye, Search } from "lucide-react";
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
import DrawerShell from "../../components/ui/DrawerShell";
import { Modal } from "../../components/ui/Modal";
import TableComponent, { TableColumn, TableRowAction } from "../../components/ui/TableComponent";
import IntegrationLogo from "../settings/integrations/components/IntegrationLogo";
import {
  CATEGORY_DEFINITIONS,
  type MarketplaceCategoryId,
} from "../settings/integrations/integrationsMeta";
import {
  ADMIN_INTEGRATIONS_CATALOG,
  getIntegrationAnalyticsSeries,
  getIntegrationErrorLogs,
  getIntegrationMetrics30d,
  getIntegrationOrganizations,
  toggleIntegrationPlatformActive,
  useAdminIntegrations,
  type AdminCatalogIntegrationItem,
  type IntegrationErrorLogRow,
  type IntegrationOrgStatusRow,
} from "../../../lib/adminIntegrationsStore";

type DrawerTab = "overview" | "analytics" | "organizations" | "logs";

export default function AdminIntegrations() {
  const { states } = useAdminIntegrations();
  const [activeCat, setActiveCat] = useState<MarketplaceCategoryId>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Confirm Deactivation Modal
  const [confirmDeactivateItem, setConfirmDeactivateItem] =
    useState<AdminCatalogIntegrationItem | null>(null);
  const [pauseExisting, setPauseExisting] = useState(false);
  const [deactivateReason, setDeactivateReason] = useState("");

  // Admin Detail Drawer
  const [drawerItem, setDrawerItem] = useState<AdminCatalogIntegrationItem | null>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("overview");
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30);
  const [orgSearch, setOrgSearch] = useState("");
  const [logStatusFilter, setLogStatusFilter] = useState<"all" | "error" | "warning" | "resolved">("all");
  const [logOrgFilter, setLogOrgFilter] = useState<string>("all");

  const categoryCounts = useMemo(() => {
    const counts: Record<Exclude<MarketplaceCategoryId, "all">, number> = {
      telephony: 0,
      ehr: 0,
      crm: 0,
      mailbox: 0,
      sms: 0,
      marketing: 0,
    };
    for (const item of ADMIN_INTEGRATIONS_CATALOG) {
      counts[item.category] += 1;
    }
    return counts;
  }, []);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ADMIN_INTEGRATIONS_CATALOG.filter((item) => {
      if (activeCat !== "all" && item.category !== activeCat) return false;
      if (!q) return true;
      return `${item.name} ${item.description} ${item.categoryLabel}`
        .toLowerCase()
        .includes(q);
    });
  }, [activeCat, searchQuery]);

  const groupedByCategory = useMemo(() => {
    return CATEGORY_DEFINITIONS.map((cat) => ({
      ...cat,
      items: filteredCatalog.filter((i) => i.category === cat.id),
    })).filter((g) => g.items.length > 0);
  }, [filteredCatalog]);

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
    setDrawerTab("overview");
    setRangeDays(30);
    setOrgSearch("");
    setLogStatusFilter("all");
    setLogOrgFilter("all");
  };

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
  const drawerOrgs = useMemo(() => {
    if (!drawerItem) return [];
    const list = getIntegrationOrganizations(drawerItem.id);
    const q = orgSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((o) => o.orgName.toLowerCase().includes(q));
  }, [drawerItem, orgSearch]);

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

  const orgColumns: TableColumn<IntegrationOrgStatusRow>[] = [
    {
      id: "orgName",
      header: "ORGANIZATION",
      align: "left",
      render: (r) => <span className="font-semibold text-slate-900 text-xs">{r.orgName}</span>,
    },
    {
      id: "connectedOn",
      header: "CONNECTED ON",
      align: "left",
      render: (r) => <span className="text-xs font-mono text-slate-600">{r.connectedOn}</span>,
    },
    {
      id: "lastSync",
      header: "LAST SYNC",
      align: "left",
      render: (r) => <span className="text-xs text-slate-600">{r.lastSync}</span>,
    },
    {
      id: "status",
      header: "STATUS",
      align: "left",
      render: (r) => {
        const cls =
          r.status === "Healthy"
            ? "bg-emerald-50 text-emerald-700"
            : r.status === "Warning"
              ? "bg-amber-50 text-amber-700"
              : "bg-rose-50 text-rose-700";
        return (
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${cls}`}>
            {r.status}
          </span>
        );
      },
    },
    {
      id: "errors7d",
      header: "ERRORS 7D",
      align: "right",
      render: (r) => (
        <span className="text-xs font-mono tabular-nums text-slate-700">{r.errors7d}</span>
      ),
    },
  ];

  const orgRowActions: TableRowAction<IntegrationOrgStatusRow>[] = [
    {
      label: "View org logs",
      icon: <Eye className="w-3.5 h-3.5" />,
      onClick: (row) => {
        setLogOrgFilter(row.orgName);
        setDrawerTab("logs");
      },
    },
  ];

  const logColumns: TableColumn<IntegrationErrorLogRow>[] = [
    {
      id: "time",
      header: "TIME",
      align: "left",
      render: (r) => <span className="text-[11px] font-mono text-slate-500">{r.time}</span>,
    },
    {
      id: "orgName",
      header: "ORG",
      align: "left",
      render: (r) => <span className="text-xs font-medium text-slate-800">{r.orgName}</span>,
    },
    {
      id: "module",
      header: "MODULE",
      align: "left",
      render: (r) => <span className="text-xs text-slate-600">{r.module}</span>,
    },
    {
      id: "message",
      header: "STATUS / MESSAGE",
      align: "left",
      render: (r) => (
        <span className="text-xs text-slate-700">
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
        <span className="text-xs font-mono tabular-nums text-slate-600">{r.latencyMs}ms</span>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-[#fafafa] pb-16">
      <div className="w-full px-6 pt-5 space-y-6">
        <PageHeader
          title="Integrations"
          subtitle="Monitor platform-wide integration health, usage metrics, and toggle availability for client workspaces."
        />

        {/* Single-row Toolbar mirroring client Integrations */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-3 flex flex-wrap sm:flex-nowrap items-center gap-3 shadow-2xs">
          <select
            aria-label="Filter integrations by category"
            value={activeCat}
            onChange={(e) => setActiveCat(e.target.value as MarketplaceCategoryId)}
            className="w-full sm:w-[220px] h-10 px-3 bg-white border border-[#CBD5E1] rounded-xl text-xs font-semibold text-[#1E293B] outline-none focus:border-[#1456f0] cursor-pointer shrink-0"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            <option value="all">All categories</option>
            {CATEGORY_DEFINITIONS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label} ({categoryCounts[c.id] ?? 0})
              </option>
            ))}
          </select>

          <div className="w-full sm:flex-1 relative min-w-0">
            <Search className="w-4 h-4 text-[#64748b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search integrations (e.g. Cliniko, Healthie, WhatsApp, Epic)"
              className="w-full h-10 pl-10 pr-3.5 bg-white border border-[#CBD5E1] rounded-xl text-xs text-[#1E293B] placeholder:text-[#64748b] outline-none focus:border-[#1456f0]"
            />
          </div>
        </div>

        {/* Grouped Cards per Category */}
        {groupedByCategory.length === 0 ? (
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-10 text-center text-xs text-slate-500">
            No integrations match your filter.
          </div>
        ) : (
          groupedByCategory.map((group) => (
            <section
              key={group.id}
              aria-label={group.label}
              className="bg-white border border-[#E2E8F0] rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col gap-4"
            >
              <div>
                <h3
                  className="m-0 text-[16px] font-semibold text-[#1E293B]"
                  style={{ fontFamily: "Outfit, sans-serif" }}
                >
                  {group.label}
                </h3>
                <p className="m-0 mt-0.5 text-xs text-[#64748b]">{group.subtitle}</p>
              </div>

              <div className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-4">
                {group.items.map((item) => {
                  const st = states[item.id] ?? { active: true, pauseExisting: false };
                  const metrics = getIntegrationMetrics30d(item.id);
                  const statusLine = st.active
                    ? "Active · Operational"
                    : st.pauseExisting
                      ? "Deactivated · Connections paused"
                      : "Deactivated · New connections blocked";

                  return (
                    <div
                      key={item.id}
                      onClick={() => handleOpenDrawer(item)}
                      className="bg-gradient-to-b from-white to-[#f8fafc] border border-[#E2E8F0] rounded-xl p-4 flex flex-col justify-between gap-3.5 transition-all hover:border-[#94a3b8] hover:shadow-[0_4px_14px_rgba(15,23,42,0.06)] cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <IntegrationLogo id={item.id} name={item.name} size="md" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className="text-[15px] font-semibold text-[#1E293B] truncate"
                                style={{ fontFamily: "Outfit, sans-serif" }}
                              >
                                {item.name}
                              </span>
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                {item.categoryLabel}
                              </span>
                            </div>
                            <p
                              className={`m-0 text-[11px] font-medium mt-0.5 ${
                                st.active ? "text-emerald-700" : "text-rose-600"
                              }`}
                            >
                              {statusLine}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={st.active}
                          aria-label={`Toggle ${item.name} active state`}
                          onClick={(e) => handleToggleClick(e, item)}
                          className={`w-10 h-5.5 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                            st.active ? "bg-[#1E293B]" : "bg-slate-300"
                          }`}
                        >
                          <span
                            className={`block w-4.5 h-4.5 rounded-full bg-white shadow-xs transition-transform ${
                              st.active ? "translate-x-[18px]" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      {/* 3 Mini Metrics (Last 30 days) */}
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-center">
                        <div className="rounded-lg bg-white border border-slate-100 py-1.5 px-2">
                          <div className="text-xs font-semibold text-slate-900 tabular-nums">
                            {metrics.connectedOrgs}
                          </div>
                          <div className="text-[10px] text-slate-500">Orgs</div>
                        </div>
                        <div className="rounded-lg bg-white border border-slate-100 py-1.5 px-2">
                          <div className="text-xs font-semibold text-emerald-700 tabular-nums">
                            {metrics.successRate}%
                          </div>
                          <div className="text-[10px] text-slate-500">Success</div>
                        </div>
                        <div className="rounded-lg bg-white border border-slate-100 py-1.5 px-2">
                          <div
                            className={`text-xs font-semibold tabular-nums ${
                              metrics.errors > 0 ? "text-rose-600" : "text-slate-900"
                            }`}
                          >
                            {metrics.errors}
                          </div>
                          <div className="text-[10px] text-slate-500">Errors</div>
                        </div>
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
              className="h-9 px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDeactivate}
              className="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
            >
              Deactivate
            </button>
          </div>
        }
      >
        {confirmDeactivateItem && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600 leading-relaxed m-0">
              Deactivate {confirmDeactivateItem.name}? New connections will be blocked and clients will see it as temporarily unavailable.
            </p>

            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={pauseExisting}
                onChange={(e) => setPauseExisting(e.target.checked)}
                className="w-4 h-4 accent-[#1456f0] cursor-pointer"
              />
              <span className="text-xs font-medium text-slate-800">
                Also pause existing connections (
                {getIntegrationMetrics30d(confirmDeactivateItem.id).connectedOrgs} orgs)
              </span>
            </label>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Reason <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={deactivateReason}
                onChange={(e) => setDeactivateReason(e.target.value)}
                placeholder="e.g. Upstream API maintenance or webhook outage"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#1456f0]"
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
                { id: "overview", label: "Overview" },
                { id: "analytics", label: "Analytics" },
                { id: "organizations", label: "Organizations" },
                { id: "logs", label: "Errors & Logs" },
              ] as { id: DrawerTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setDrawerTab(t.id)}
                className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  drawerTab === t.id
                    ? "border-[#1E293B] text-[#1E293B]"
                    : "border-transparent text-slate-500 hover:text-slate-800"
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
            {drawerTab === "overview" && (
              <div className="space-y-4">
                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      Platform Availability
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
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
                      drawerState.active ? "bg-[#1E293B]" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                        drawerState.active ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="border border-slate-200 rounded-xl p-3 bg-white">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Category
                    </div>
                    <div className="text-xs font-semibold text-slate-900 mt-1">
                      {drawerItem.categoryLabel}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-xl p-3 bg-white">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Auth Type
                    </div>
                    <div className="text-xs font-semibold text-slate-900 mt-1">
                      {drawerItem.authLabel}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-xl p-3 bg-white">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Sync Mode
                    </div>
                    <div className="text-xs font-semibold text-slate-900 mt-1">
                      {drawerItem.syncLabel}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-xl p-3 bg-white">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      30d Volume
                    </div>
                    <div className="text-xs font-semibold text-slate-900 mt-1 tabular-nums">
                      {drawerMetrics.totalVolume.toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="border border-slate-200 rounded-xl p-4 bg-white">
                    <div className="text-[11px] text-slate-500">Connected Orgs</div>
                    <div className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">
                      {drawerMetrics.connectedOrgs}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-xl p-4 bg-white">
                    <div className="text-[11px] text-slate-500">Success Rate (30d)</div>
                    <div className="text-xl font-semibold text-emerald-700 mt-1 tabular-nums">
                      {drawerMetrics.successRate}%
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-xl p-4 bg-white">
                    <div className="text-[11px] text-slate-500">Avg Latency</div>
                    <div className="text-xl font-semibold text-slate-900 mt-1 tabular-nums">
                      {drawerMetrics.avgLatencyMs}ms
                    </div>
                  </div>
                </div>
              </div>
            )}

            {drawerTab === "analytics" && (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-700">
                    Integration Telemetry
                  </span>
                  <div className="inline-flex p-0.5 rounded-lg bg-slate-100 border border-slate-200">
                    {([7, 30, 90] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setRangeDays(d)}
                        className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                          rangeDays === d
                            ? "bg-white text-slate-900 shadow-2xs"
                            : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        {d}d
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-2">
                  <div className="text-xs font-semibold text-slate-800">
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

                <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-2">
                  <div className="text-xs font-semibold text-slate-800">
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
            )}

            {drawerTab === "organizations" && (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={orgSearch}
                    onChange={(e) => setOrgSearch(e.target.value)}
                    placeholder="Search organizations..."
                    className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 text-xs outline-none focus:border-[#1456f0]"
                  />
                </div>
                <TableComponent<IntegrationOrgStatusRow>
                  data={drawerOrgs}
                  columns={orgColumns}
                  rowActions={orgRowActions}
                  getRowId={(r) => r.id}
                  enableSelection={false}
                  defaultRowsPerPage={20}
                  emptyMessage="No organizations connected."
                />
              </div>
            )}

            {drawerTab === "logs" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <select
                      value={logStatusFilter}
                      onChange={(e) => setLogStatusFilter(e.target.value as any)}
                      className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 outline-none"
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
                        className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                      >
                        Org: {logOrgFilter} ×
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleExportLogsCsv}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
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
    </div>
  );
}
