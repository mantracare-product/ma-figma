import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity } from "lucide-react";
import MetricCapsuleRow from "../ui/MetricCapsuleRow";
import TableComponent, { type TableColumn } from "../ui/TableComponent";
import { formatDurationShort } from "../../../lib/platform/callsView";
import { eventLabel, type Analytics, type Kpi, type Tone } from "../../../lib/platform/integrationActivity";
import { integrationDisplayName } from "../../../lib/platform/integrationsView";
import type { ActivityEvent } from "../../../lib/platform/metrics";
import type { IntegrationAccount, PlatformNumber } from "../../../lib/platform/types";

const TONES: Record<Tone, string> = {
  primary: "var(--primary-600-alt)",
  danger: "var(--danger-fg-500)",
  violet: "var(--accent-violet-500-alt)",
  success: "var(--success-fg-500)",
  warning: "var(--warning-fg-500)",
};

const TICK = { fontSize: 11, fill: "var(--fg-muted)" };

export const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

const badge = (bad: boolean, text: string) => (
  <span
    className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
      bad
        ? "bg-danger-50 text-danger-fg-700 border-danger-200/80"
        : "bg-success-50 text-success-fg-700 border-success-200/80"
    }`}
  >
    {text}
  </span>
);

export function EmptyCard({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="bg-surface rounded-2xl border border-line p-10 text-center space-y-2">
      <p className="text-sm font-semibold text-fg">{title}</p>
      {text && <p className="text-xs text-fg-muted">{text}</p>}
      {children}
    </div>
  );
}

/** Connected accounts of one integration, with status and last sync. */
export function AccountCards({ accounts }: { accounts: IntegrationAccount[] }) {
  if (!accounts.length) {
    return <EmptyCard title="No account connected." text="Numbers are assigned without a provider account." />;
  }
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {accounts.map((a) => (
        <div key={a.id} className="bg-surface rounded-2xl border border-line p-3.5 shadow-xs space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-fg truncate">{a.label}</span>
            {badge(a.status === "Error", a.status)}
          </div>
          <p className="text-[11px] text-fg-muted">
            {integrationDisplayName(a.integrationId)} · Last sync{" "}
            <span className="font-mono tabular-nums text-fg-secondary">{formatWhen(a.lastSyncAt)}</span>
          </p>
        </div>
      ))}
    </div>
  );
}

const formatKpi = (k: Kpi) =>
  k.format === "percent"
    ? `${(k.value * 100).toFixed(1)}%`
    : k.format === "duration"
      ? formatDurationShort(k.value)
      : k.value;

const KPI_GRID: Record<number, string> = {
  3: "grid-cols-1 sm:grid-cols-3",
  4: "grid-cols-2 lg:grid-cols-4",
  5: "grid-cols-2 lg:grid-cols-3",
};

export function AnalyticsSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="h-[88px] rounded-2xl border border-line bg-surface animate-pulse" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[240px] rounded-2xl border border-line bg-surface animate-pulse" />
        ))}
      </div>
    </div>
  );
}

/** KPIs and graphs only. */
export function AnalyticsView({ analytics }: { analytics: Analytics }) {
  return (
    <div className="space-y-4">
      <MetricCapsuleRow
        items={analytics.kpis.map((k) => ({
          id: k.id,
          label: k.label,
          value: formatKpi(k),
          subLabel: k.subLabel,
          icon: <Activity className="w-3.5 h-3.5" />,
          dataTestId: `kpi-${k.id}`,
        }))}
        gridClassName={KPI_GRID[analytics.kpis.length] ?? "grid-cols-2 lg:grid-cols-4"}
      />
      <p className="text-[11px] text-fg-muted px-1">Last 7 days.</p>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {analytics.charts.map((chart) => (
          <div key={chart.id} className="bg-surface rounded-2xl border border-line p-4 shadow-xs space-y-3">
            <h4
              className="text-xs font-bold uppercase tracking-wider text-fg-secondary"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              {chart.title}
            </h4>
            <div className="h-[210px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart.data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--surface-muted)" />
                  <XAxis dataKey="name" tick={TICK} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={TICK} axisLine={false} tickLine={false} />
                  <RechartsTooltip />
                  {chart.series.length > 1 && <Legend wrapperStyle={{ fontSize: "11px" }} />}
                  {chart.series.map((s) => (
                    <Bar
                      key={s.key}
                      dataKey={s.key}
                      name={s.label}
                      fill={TONES[s.tone]}
                      stackId={chart.stacked ? "stack" : undefined}
                      radius={chart.stacked ? 0 : [4, 4, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

type Column = TableColumn<ActivityEvent>;

const text = (id: string, header: string, value: (e: ActivityEvent) => React.ReactNode): Column => ({
  id,
  header,
  render: (e) => <span className="text-xs text-fg-secondary">{value(e)}</span>,
});

const mono = (id: string, header: string, value: (e: ActivityEvent) => React.ReactNode): Column => ({
  id,
  header,
  render: (e) => <span className="font-mono text-xs tabular-nums text-fg-secondary">{value(e)}</span>,
});

function logColumns(
  selection: string,
  accountLabel: (id: string) => string,
  numberOf: (id: string) => string,
): Column[] {
  const time = mono("time", "Time", (e) => formatWhen(e.at));
  const account = (header = "Account") => text("account", header, (e) => accountLabel(e.accountId));
  const event = text("event", "Event", eventLabel);
  const details = text("details", "Details", (e) => e.message);
  const result: Column = { id: "result", header: "Result", render: (e) => badge(e.status === "Error", e.status) };
  const recordCount = mono("records", "Records", (e) => e.count ?? "—");

  switch (selection) {
    case "all":
      return [
        time,
        text("integration", "Integration", (e) => integrationDisplayName(e.integrationId)),
        account(),
        event,
        details,
        result,
      ];
    case "telephony":
      return [
        time,
        account(),
        event,
        mono("number", "Number", (e) => numberOf(e.call!.numberId)),
        mono("party", "Other party", (e) => (e.type === "call_placed" ? e.call!.to : e.call!.from)),
        { id: "status", header: "Status", render: (e) => badge(e.status === "Error", e.message) },
        mono("duration", "Duration", (e) =>
          e.call!.endedAt
            ? formatDurationShort((Date.parse(e.call!.endedAt) - Date.parse(e.at)) / 1000)
            : "—",
        ),
      ];
    case "whatsapp-business":
      return [time, account(), event, details, result];
    case "gmail":
    case "outlook":
      return [time, account("Mailbox"), event, text("subject", "Subject", (e) => e.message), result];
    case "facebook-leads":
      return [time, account("Page"), event, details, result];
    default:
      return [time, account(), event, recordCount, details, result];
  }
}

export function LogsTable({
  events,
  selection,
  accounts,
  numbers,
  isLoading,
}: {
  events: ActivityEvent[];
  selection: string;
  accounts: IntegrationAccount[];
  numbers: PlatformNumber[];
  isLoading: boolean;
}) {
  const labels = new Map(accounts.map((a) => [a.id, a.label]));
  const digits = new Map(numbers.map((n) => [n.id, n.number]));
  return (
    <TableComponent
      data={events}
      columns={logColumns(
        selection,
        (id) => labels.get(id) ?? "No account",
        (id) => digits.get(id) ?? "—",
      )}
      getRowId={(e) => e.id}
      isLoading={isLoading}
      emptyMessage="No logs in this period."
    />
  );
}
