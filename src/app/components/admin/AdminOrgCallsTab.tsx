import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import {
  Activity,
  AlertTriangle,
  BarChart2,
  Clock,
  Eye,
  List,
  PhoneCall,
  PhoneOutgoing,
  Radio,
  RotateCcw,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import PageTopBar, { type FilterFieldConfig, type FilterTag } from "../layout/PageTopBar";
import MetricCapsuleRow, { type MetricCapsuleItem } from "../ui/MetricCapsuleRow";
import TableComponent, { type TableColumn } from "../ui/TableComponent";
import DrawerShell from "../ui/DrawerShell";
import { Button } from "../ui/Button";
import {
  buildCallChartBuckets,
  buildWorkflowStageBreakdown,
  callsToCsv,
  computeFilteredCallKpis,
  DEFAULT_CALLS_FILTER,
  filterOrgCalls,
  formatDurationShort,
  resolveWorkflowOrAgentName,
  type CallsFilterState,
} from "../../../lib/platform/callsView";
import { cancelCall, usePlatformSnapshot } from "../../../lib/platform/store";
import { orgUsage, type LimitKey, type Period } from "../../../lib/platform/metrics";
import type { CallStatus, PlatformCall } from "../../../lib/platform/types";

const CALL_STATUS_STYLES: Record<CallStatus, string> = {
  Completed: "bg-success-50 text-success-fg-700 border-success-200/80",
  "No answer": "bg-surface-muted text-fg-secondary border-line",
  Busy: "bg-warning-50 text-warning-fg-700 border-warning-200/80",
  Failed: "bg-danger-50 text-danger-fg-700 border-danger-200/80",
  "In progress": "bg-primary-50 text-primary-fg-700 border-primary-200/80",
  Queued: "bg-warning-50 text-warning-fg-700 border-warning-200/80",
  Scheduled: "bg-surface-muted text-fg-tertiary border-line",
};

const PERIOD_LABELS: Record<Period, string> = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
};

export interface AdminOrgCallsTabProps {
  orgId: string;
  orgName: string;
}

export default function AdminOrgCallsTab({ orgId, orgName }: AdminOrgCallsTabProps) {
  const [searchParams] = useSearchParams();
  const snapshot = usePlatformSnapshot();

  const [mode, setMode] = useState<"analytics" | "logs">("analytics");
  const [filter, setFilter] = useState<CallsFilterState>(DEFAULT_CALLS_FILTER);
  const [stageWorkflowFilter, setStageWorkflowFilter] = useState<string>("all");
  const [selectedCall, setSelectedCall] = useState<PlatformCall | null>(null);
  const [dismissedForcedError, setDismissedForcedError] = useState(false);

  const urlState = searchParams.get("state");
  const isLoading = urlState === "loading";
  const isError = urlState === "error" && !dismissedForcedError;

  const orgNumbers = useMemo(
    () => snapshot.numbers.filter((n) => n.orgId === orgId && !n.releasedAt),
    [snapshot.numbers, orgId]
  );

  const allOrgCalls = useMemo(
    () => snapshot.calls.filter((c) => c.orgId === orgId),
    [snapshot.calls, orgId]
  );

  const filteredCalls = useMemo(
    () => filterOrgCalls(snapshot, orgId, filter),
    [snapshot, orgId, filter]
  );

  const kpis = useMemo(
    () => computeFilteredCallKpis(filteredCalls, snapshot.now),
    [filteredCalls, snapshot.now]
  );

  const chartBuckets = useMemo(
    () => buildCallChartBuckets(filteredCalls, filter.period, snapshot.now),
    [filteredCalls, filter.period, snapshot.now]
  );

  const stageBreakdown = useMemo(
    () =>
      buildWorkflowStageBreakdown(
        filteredCalls,
        filter.period,
        stageWorkflowFilter,
        snapshot.numbers,
        snapshot.now
      ),
    [filteredCalls, filter.period, stageWorkflowFilter, snapshot.numbers, snapshot.now]
  );

  const usageInfo = useMemo(() => orgUsage(snapshot, orgId), [snapshot, orgId]);
  const concurrentLimit = usageInfo.limits?.concurrent ?? 10;

  const activeFilters: FilterTag[] = useMemo(() => {
    const tags: FilterTag[] = [];
    if (filter.period !== DEFAULT_CALLS_FILTER.period) {
      tags.push({ field: "period", label: "Date", values: [PERIOD_LABELS[filter.period]] });
    }
    if (filter.direction !== "all") {
      tags.push({ field: "direction", label: "Direction", values: [filter.direction] });
    }
    if (filter.status !== "all") {
      tags.push({ field: "status", label: "Status", values: [filter.status] });
    }
    if (filter.numberId !== "all") {
      const numLabel = snapshot.numbers.find((n) => n.id === filter.numberId)?.number || filter.numberId;
      tags.push({ field: "numberId", label: "Number", values: [numLabel] });
    }
    if (filter.flag !== "all") {
      tags.push({ field: "flag", label: "Flag", values: ["Over limit"] });
    }
    return tags;
  }, [filter, snapshot.numbers]);

  const filterFields: FilterFieldConfig[] = [
    {
      id: "period",
      label: "Date",
      type: "select",
      value: filter.period,
      options: [
        { label: "Today", value: "today" },
        { label: "7 days", value: "7d" },
        { label: "30 days", value: "30d" },
      ],
      onChange: (v) => setFilter((p) => ({ ...p, period: (v || "7d") as Period })),
    },
    {
      id: "direction",
      label: "Direction",
      type: "select",
      value: filter.direction,
      options: [
        { label: "All directions", value: "all" },
        { label: "Inbound", value: "Inbound" },
        { label: "Outbound", value: "Outbound" },
      ],
      onChange: (v) => setFilter((p) => ({ ...p, direction: (v || "all") as CallsFilterState["direction"] })),
    },
    {
      id: "status",
      label: "Status",
      type: "select",
      value: filter.status,
      options: [
        { label: "All statuses", value: "all" },
        ...(
          [
            "Completed",
            "No answer",
            "Busy",
            "Failed",
            "In progress",
            "Queued",
            "Scheduled",
          ] as CallStatus[]
        ).map((s) => ({ label: s, value: s })),
      ],
      onChange: (v) => setFilter((p) => ({ ...p, status: (v || "all") as CallsFilterState["status"] })),
    },
    {
      id: "numberId",
      label: "Number",
      type: "select",
      value: filter.numberId,
      options: [
        { label: "All numbers", value: "all" },
        ...orgNumbers.map((n) => ({ label: n.number, value: n.id })),
      ],
      onChange: (v) => setFilter((p) => ({ ...p, numberId: v || "all" })),
    },
    {
      id: "flag",
      label: "Flag",
      type: "select",
      value: filter.flag,
      options: [
        { label: "All calls", value: "all" },
        { label: "Over limit", value: "over_limit" },
      ],
      onChange: (v) => setFilter((p) => ({ ...p, flag: (v || "all") as CallsFilterState["flag"] })),
    },
  ];

  const handleRemoveFilter = (idx: number) => {
    const tag = activeFilters[idx];
    if (!tag) return;
    setFilter((prev) => ({
      ...prev,
      [tag.field]: DEFAULT_CALLS_FILTER[tag.field as keyof CallsFilterState],
    }));
  };

  const handleClearFilters = () => {
    setFilter(DEFAULT_CALLS_FILTER);
  };

  const handleExportCsv = () => {
    const csv = callsToCsv(filteredCalls, snapshot.numbers);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${orgName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-calls-${filter.period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredCalls.length} call(s)`);
  };

  const kpiItems: MetricCapsuleItem[] = [
    {
      id: "calls-made",
      label: "Calls made",
      value: isLoading ? "—" : kpis.callsMade,
      subLabel: "outbound",
      icon: <PhoneOutgoing className="w-3.5 h-3.5" />,
    },
    {
      id: "total-calls",
      label: "Total calls",
      value: isLoading ? "—" : kpis.totalCalls,
      subLabel: `${isLoading ? "—" : kpis.inbound} inbound`,
      icon: <PhoneCall className="w-3.5 h-3.5" />,
    },
    {
      id: "live-now",
      label: "Live now",
      value: isLoading ? "—" : kpis.liveNow,
      subLabel: "in progress",
      icon: <Radio className="w-3.5 h-3.5 text-success-fg-600" />,
    },
    {
      id: "peak-concurrency",
      label: "Peak concurrency",
      value: isLoading ? "—" : kpis.peakConcurrency,
      subLabel: `limit ${concurrentLimit}`,
      icon: <Activity className="w-3.5 h-3.5" />,
    },
    {
      id: "avg-call-time",
      label: "Avg call time",
      value: isLoading ? "—" : formatDurationShort(kpis.avgDurationSec),
      subLabel: "completed",
      icon: <Clock className="w-3.5 h-3.5" />,
    },
    {
      id: "queued",
      label: "Queued",
      value: isLoading ? "—" : kpis.queued,
      subLabel: "waiting",
      icon: <AlertTriangle className="w-3.5 h-3.5 text-warning-fg-600" />,
    },
  ];

  const callColumns: TableColumn<PlatformCall>[] = [
    {
      id: "id",
      header: "Call ID",
      render: (c) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedCall(c);
          }}
          className="font-mono text-xs font-semibold text-brand-fg hover:underline cursor-pointer tabular-nums"
        >
          {c.id}
        </button>
      ),
    },
    {
      id: "dateTime",
      header: "Date and time",
      render: (c) => {
        const ts = c.startedAt || c.queuedAt || c.scheduledAt;
        return (
          <span className="font-mono text-xs text-fg-secondary tabular-nums">
            {ts ? new Date(ts).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"}
          </span>
        );
      },
    },
    {
      id: "direction",
      header: "Direction",
      render: (c) => <span className="text-xs text-fg-secondary">{c.direction}</span>,
    },
    {
      id: "from",
      header: "From",
      render: (c) => <span className="font-mono text-xs text-fg tabular-nums">{c.from}</span>,
    },
    {
      id: "to",
      header: "To",
      render: (c) => <span className="font-mono text-xs text-fg tabular-nums">{c.to}</span>,
    },
    {
      id: "numberUsed",
      header: "Number used",
      render: (c) => {
        const num = snapshot.numbers.find((n) => n.id === c.numberId)?.number || "—";
        return <span className="font-mono text-xs text-fg-secondary tabular-nums">{num}</span>;
      },
    },
    {
      id: "workflow",
      header: "Workflow or agent",
      render: (c) => (
        <span className="text-xs text-fg-secondary">{resolveWorkflowOrAgentName(c, snapshot.numbers)}</span>
      ),
    },
    {
      id: "status",
      header: "Status",
      render: (c) => (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
            CALL_STATUS_STYLES[c.status]
          }`}
        >
          {c.status}
        </span>
      ),
    },
    {
      id: "duration",
      header: "Duration",
      align: "right",
      render: (c) => {
        const sec =
          c.startedAt && c.endedAt
            ? Math.max(0, (Date.parse(c.endedAt) - Date.parse(c.startedAt)) / 1000)
            : 0;
        return (
          <span className="font-mono text-xs text-fg-secondary tabular-nums">
            {sec > 0 ? formatDurationShort(sec) : "—"}
          </span>
        );
      },
    },
    {
      id: "flag",
      header: "Flag",
      render: (c) =>
        c.overLimit ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-warning-200 bg-warning-50 text-warning-fg-700 text-[11px] font-semibold">
            Over limit
          </span>
        ) : (
          <span className="text-xs text-fg-subtle">—</span>
        ),
    },
  ];

  const hasFiltersActive = activeFilters.length > 0 || filter.search.trim().length > 0;
  const isOrgEmpty = !isLoading && !isError && allOrgCalls.length === 0;
  const isFilteredEmpty = !isLoading && !isError && allOrgCalls.length > 0 && filteredCalls.length === 0;

  return (
    <div className="space-y-4" data-testid="admin-org-calls-tab">
      <PageTopBar
        modes={[
          { id: "analytics", label: "Analytics", icon: <BarChart2 className="w-3.5 h-3.5" /> },
          { id: "logs", label: "Logs", icon: <List className="w-3.5 h-3.5" /> },
        ]}
        activeMode={mode}
        onModeChange={(m) => setMode(m as "analytics" | "logs")}
        searchQuery={filter.search}
        onSearchChange={(q) => setFilter((p) => ({ ...p, search: q }))}
        searchPlaceholder="Search Call ID, From, To, or workflow..."
        activeFilters={activeFilters}
        onRemoveFilter={handleRemoveFilter}
        onClearAllFilters={handleClearFilters}
        onRestoreDefaultFields={handleClearFilters}
        resultsCount={filteredCalls.length}
        filterFields={filterFields}
        presetsTitle="Filters"
        onExport={handleExportCsv}
      />

      {!isLoading && !isError && usageInfo.limits && (() => {
        const limitNames: Record<LimitKey, string> = {
          concurrent: "concurrent calls",
          per10Min: "10-minute calls",
          per30Min: "30-minute calls",
          perDay: "daily calls",
        };
        const keys: LimitKey[] = ["concurrent", "per10Min", "per30Min", "perDay"];
        const worstKey = keys.reduce((a, b) =>
          usageInfo.usage[b] / usageInfo.limits[b] > usageInfo.usage[a] / usageInfo.limits[a] ? b : a
        );
        const pct = Math.round((usageInfo.usage[worstKey] / usageInfo.limits[worstKey]) * 100);
        const showLimit = usageInfo.health === "at_limit" || usageInfo.health === "warning";
        if (!showLimit && !usageInfo.avgCallAlert) return null;
        return (
          <div className="space-y-2">
            {showLimit && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium ${
                  usageInfo.health === "at_limit"
                    ? "bg-danger-50 border-danger-200 text-danger-fg-700"
                    : "bg-warning-50 border-warning-200 text-warning-fg-700"
                }`}
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  {usageInfo.health === "at_limit"
                    ? `${orgName} reached ${limitNames[worstKey]}. ${usageInfo.queued} calls queued.`
                    : `${orgName} is at ${pct}% of ${limitNames[worstKey]}.`}
                </span>
              </div>
            )}
            {usageInfo.avgCallAlert && (
              <div className="rounded-xl border border-warning-200 bg-warning-50 px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium text-warning-fg-700">
                <Clock className="w-4 h-4 shrink-0" />
                <span>
                  {orgName} average call time is {formatDurationShort(usageInfo.avgCallSec)} (alert{" "}
                  {Math.round(usageInfo.limits.avgCallAlertSec / 60)}m).
                </span>
              </div>
            )}
          </div>
        );
      })()}

      {isError ? (
        <div className="bg-surface rounded-2xl border border-line p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-fg">Couldn&apos;t load calls.</p>
          <Button variant="outline" size="sm" onClick={() => setDismissedForcedError(true)}>
            <RotateCcw className="w-3.5 h-3.5" />
            Retry
          </Button>
        </div>
      ) : isOrgEmpty ? (
        <div className="bg-surface rounded-2xl border border-line p-10 text-center space-y-1.5">
          <p className="text-sm font-semibold text-fg">No calls yet for this organization.</p>
          <p className="text-xs text-fg-muted">
            Inbound and outbound calls placed on assigned numbers will appear here.
          </p>
        </div>
      ) : (
        <>
          <MetricCapsuleRow
            items={kpiItems}
            gridClassName="grid-cols-1 sm:grid-cols-3"
          />

          {isFilteredEmpty ? (
            <div className="bg-surface rounded-2xl border border-line p-10 text-center space-y-3">
              <p className="text-sm font-semibold text-fg">No results for these filters</p>
              {hasFiltersActive && (
                <Button variant="outline" size="sm" onClick={handleClearFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          ) : mode === "analytics" ? (
            isLoading ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="h-[280px] rounded-2xl border border-line bg-surface animate-pulse" />
                <div className="h-[280px] rounded-2xl border border-line bg-surface animate-pulse" />
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-surface rounded-2xl border border-line p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                      {filter.period === "today" ? "Calls by hour" : "Calls by day"}
                    </h4>
                    <span className="text-[11px] text-fg-muted">Inbound vs Outbound</span>
                  </div>
                  <div className="h-[240px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartBuckets} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--surface-muted)" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
                        <RechartsTooltip />
                        <Legend wrapperStyle={{ fontSize: "11px" }} />
                        <Bar dataKey="inbound" name="Inbound" fill="var(--primary-600-alt)" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="outbound" name="Outbound" fill="var(--accent-violet-500-alt)" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-surface rounded-2xl border border-line p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                      Peak concurrency
                    </h4>
                    <span className="text-[11px] text-fg-muted">Limit: {concurrentLimit}</span>
                  </div>
                  <div className="h-[240px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartBuckets} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--surface-muted)" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
                        <RechartsTooltip />
                        <ReferenceLine
                          y={concurrentLimit}
                          stroke="var(--danger-fg-500)"
                          strokeDasharray="4 4"
                          label={{ value: `Limit (${concurrentLimit})`, position: "insideTopRight", fontSize: 10, fill: "var(--danger-fg-600)" }}
                        />
                        <Line
                          type="linear"
                          dataKey="peakConcurrency"
                          name="Peak concurrency"
                          stroke="var(--primary-600-alt)"
                          strokeWidth={2}
                          dot={{ r: 3 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Full-width: Calls made by workflow stage */}
                <div className="lg:col-span-2 bg-surface rounded-2xl border border-line p-4 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-fg-secondary" style={{ fontFamily: "Outfit, sans-serif" }}>
                        Calls made by workflow stage
                      </h4>
                      <p className="text-[11px] text-fg-muted">
                        Outbound calls split by process stage under active filters
                      </p>
                    </div>
                    <select
                      value={stageWorkflowFilter}
                      onChange={(e) => setStageWorkflowFilter(e.target.value)}
                      aria-label="Filter workflow"
                      className="h-8 px-2.5 text-xs rounded-lg border border-line bg-surface text-fg-secondary cursor-pointer"
                    >
                      <option value="all">All workflows</option>
                      {stageBreakdown.workflows.map((wf) => (
                        <option key={wf.id} value={wf.id}>
                          {wf.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {stageBreakdown.stages.length === 0 ? (
                    <p className="text-xs text-fg-muted py-6 text-center">
                      No outbound calls for this workflow under the current filters.
                    </p>
                  ) : (
                    <div className="h-[220px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stageBreakdown.chartRows} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--surface-muted)" />
                          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--fg-muted)" }} axisLine={false} tickLine={false} />
                          <RechartsTooltip />
                          <Legend wrapperStyle={{ fontSize: "11px" }} />
                          {stageBreakdown.stages.map((stg, idx) => {
                            const palette = [
                              "var(--primary-600-alt)",
                              "var(--accent-violet-500-alt)",
                              "var(--success-600)",
                              "var(--warning-fg-500)",
                            ];
                            return (
                              <Bar
                                key={stg}
                                dataKey={stg}
                                name={stg}
                                stackId="stage"
                                fill={palette[idx % palette.length]}
                              />
                            );
                          })}
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>
            )
          ) : (
            <TableComponent
              data={filteredCalls}
              columns={callColumns}
              getRowId={(c) => c.id}
              isLoading={isLoading}
              onRowClick={(c) => setSelectedCall(c)}
              rowActions={[
                {
                  label: "View details",
                  icon: <Eye className="w-3.5 h-3.5" />,
                  onClick: (c) => setSelectedCall(c),
                },
                {
                  label: "Cancel queued call",
                  icon: <XCircle className="w-3.5 h-3.5" />,
                  isDanger: true,
                  hidden: (c) => c.status !== "Queued",
                  onClick: (c) => {
                    cancelCall(c.id);
                    toast.success(`Cancelled queued call ${c.id}`);
                  },
                },
              ]}
              emptyMessage="No results for these filters"
            />
          )}
        </>
      )}

      {/* Read-only Call Detail Drawer */}
      <DrawerShell
        isOpen={!!selectedCall}
        onClose={() => setSelectedCall(null)}
        title={selectedCall ? selectedCall.id : "Call Details"}
        subtitle={selectedCall ? `${selectedCall.direction} · ${selectedCall.status}` : undefined}
        width="max-w-lg"
        zIndex={700}
        bodyClassName="p-5 space-y-4"
        footer={
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => setSelectedCall(null)}>
              Close
            </Button>
          </div>
        }
      >
        {selectedCall && (
          <div className="bg-surface rounded-xl border border-line p-4 space-y-3 text-xs">
            {[
              ["Call ID", selectedCall.id],
              ["Direction", selectedCall.direction],
              ["Status", selectedCall.status],
              ["From", selectedCall.from],
              ["To", selectedCall.to],
              [
                "Number used",
                snapshot.numbers.find((n) => n.id === selectedCall.numberId)?.number || "—",
              ],
              ["Workflow or agent", resolveWorkflowOrAgentName(selectedCall, snapshot.numbers)],
              [
                "Started / Queued / Scheduled",
                (selectedCall.startedAt || selectedCall.queuedAt || selectedCall.scheduledAt)
                  ? new Date(
                      (selectedCall.startedAt || selectedCall.queuedAt || selectedCall.scheduledAt)!
                    ).toLocaleString()
                  : "—",
              ],
              [
                "Duration",
                selectedCall.startedAt && selectedCall.endedAt
                  ? formatDurationShort(
                      (Date.parse(selectedCall.endedAt) - Date.parse(selectedCall.startedAt)) / 1000
                    )
                  : "—",
              ],
              ["Flag", selectedCall.overLimit ? "Over limit" : "None"],
            ].map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-4 py-1 border-b border-line-subtle last:border-b-0">
                <span className="text-fg-muted">{k}</span>
                <span className="font-mono font-semibold text-fg tabular-nums">{v}</span>
              </div>
            ))}
          </div>
        )}
      </DrawerShell>
    </div>
  );
}
