/**
 * AdminAnalyticsRevenueInvoices.tsx
 * Path: src/app/pages/admin/AdminAnalyticsRevenueInvoices.tsx
 *
 * Dedicated Admin Console for Revenue & Invoices Telemetry:
 * - MRR / ARR tracking and recurring revenue expansion
 * - Invoices issued vs paid vs overdue analysis (NOTE: strictly no standalone invoices page or route)
 * - Revenue contribution by plan tier and top billing organizations
 * - Global filters & CSV export
 */

import React, { useState } from "react";
import PageHeader from "../../components/layout/PageHeader";
import PageTopBar from "../../components/layout/PageTopBar";
import {
  REVENUE_ANALYTICS_DATA,
  exportToCsv,
} from "../../../lib/productAnalyticsStore";
import { useAdminInvoicesData, AdminInvoiceItem } from "../../../lib/ordersBillingStore";
import {
  DollarSign,
  TrendingUp,
  Download,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Receipt,
  FileText,
  CreditCard,
  Building2,
  ChevronDown,
} from "lucide-react";
import { toast } from "sonner";

export default function AdminAnalyticsRevenueInvoices() {
  const { invoices } = useAdminInvoicesData();
  const [dateRange, setDateRange] = useState("30d");

  const handleExportCsv = () => {
    const headers = [
      "Invoice ID",
      "Organization",
      "Org ID",
      "Plan Name",
      "Amount ($)",
      "Status",
      "Issued Date",
      "Due Date",
    ];
    const rows = invoices.map((inv) => [
      inv.id,
      inv.orgName,
      inv.orgCode,
      inv.planName,
      `$${inv.amount.toFixed(2)}`,
      inv.status,
      new Date(inv.issuedDate).toLocaleDateString(),
      new Date(inv.dueDate).toLocaleDateString(),
    ]);
    exportToCsv("mantra-revenue-invoices-report", headers, rows);
    toast.success("Exported revenue & invoices telemetry to CSV");
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-canvas">
      <PageHeader
        title="Revenue & Invoices Analytics"
        subtitle="Consolidated recurring MRR/ARR performance, subscription expansion, and invoice settlement metrics"
      />

      <div className="p-6 space-y-6">
        {/* Filters Toolbar powered by PageTopBar */}
        <PageTopBar
          onExport={handleExportCsv}
          leftElement={
            <div className="flex items-center gap-2">
              <div className="relative">
                <select
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value)}
                  className="h-[34px] px-2.5 pr-7 bg-surface hover:bg-surface-subtle border border-line rounded-lg text-xs font-medium text-fg-secondary focus:outline-none cursor-pointer appearance-none shadow-2xs max-w-[140px] transition-colors"
                >
                  <option value="7d">Last 7 Days</option>
                  <option value="30d">Last 30 Days</option>
                  <option value="90d">Last Quarter</option>
                  <option value="1y">Last 12 Months</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-fg-subtle absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          }
        />
        {/* Top KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-surface rounded-2xl border border-line-alt/90 p-4 shadow-xs">
            <div className="flex items-center justify-between text-fg-muted-alt mb-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider">Net Monthly MRR</span>
              <DollarSign className="w-4 h-4 text-success-fg-600" />
            </div>
            <div className="text-2xl font-bold font-display text-success-fg-700 tabular-nums">
              ${REVENUE_ANALYTICS_DATA.mrr.toLocaleString()}
            </div>
            <div className="text-[11px] text-success-fg-600 font-semibold mt-1">
              Projected ARR: ${REVENUE_ANALYTICS_DATA.projectedArr.toLocaleString()}
            </div>
          </div>

          <div className="bg-surface rounded-2xl border border-line-alt/90 p-4 shadow-xs">
            <div className="flex items-center justify-between text-fg-muted-alt mb-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider">Settled Invoiced (30d)</span>
              <CheckCircle2 className="w-4 h-4 text-primary-fg-600" />
            </div>
            <div className="text-2xl font-bold font-display text-primary-fg-700 tabular-nums">
              ${REVENUE_ANALYTICS_DATA.paidAmount.toLocaleString()}
            </div>
            <div className="text-[11px] text-fg-muted mt-1">
              Collection rate: {REVENUE_ANALYTICS_DATA.collectionRate}%
            </div>
          </div>

          <div className="bg-surface rounded-2xl border border-line-alt/90 p-4 shadow-xs">
            <div className="flex items-center justify-between text-fg-muted-alt mb-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider">Open Invoices</span>
              <Clock className="w-4 h-4 text-warning-fg-500" />
            </div>
            <div className="text-2xl font-bold font-display text-warning-fg-700 tabular-nums">
              ${REVENUE_ANALYTICS_DATA.openAmount.toLocaleString()}
            </div>
            <div className="text-[11px] text-warning-fg-600 font-semibold mt-1">Within standard payment terms</div>
          </div>

          <div className="bg-surface rounded-2xl border border-line-alt/90 p-4 shadow-xs">
            <div className="flex items-center justify-between text-fg-muted-alt mb-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider">Overdue Balance</span>
              <AlertTriangle className="w-4 h-4 text-accent-rose-fg-500" />
            </div>
            <div className="text-2xl font-bold font-display text-accent-rose-fg-700 tabular-nums">
              ${REVENUE_ANALYTICS_DATA.overdueAmount.toLocaleString()}
            </div>
            <div className="text-[11px] text-accent-rose-fg-600 font-semibold mt-1">1 organization past due</div>
          </div>
        </div>

        {/* Plan Breakdown & Monthly Growth Trend */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Revenue by Plan Tier */}
          <div className="bg-surface rounded-2xl border border-line-alt/90 p-5 shadow-xs space-y-4">
            <div>
              <h3 className="text-sm font-bold text-fg-alt font-display">
                Revenue by Subscription Tier
              </h3>
              <p className="text-xs text-fg-muted-alt">
                Monthly recurring revenue distribution across subscription tiers
              </p>
            </div>

            <div className="space-y-3">
              {REVENUE_ANALYTICS_DATA.planBreakdown.map((plan, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-fg-soft">{plan.planName}</span>
                    <span className="font-mono text-fg-secondary font-bold tabular-nums">
                      ${plan.mrr.toLocaleString()} ({plan.percentage}%)
                    </span>
                  </div>
                  <div className="w-full bg-surface-muted h-2 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary-600 rounded-full"
                      style={{ width: `${plan.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Monthly MRR Expansion Trend */}
          <div className="bg-surface rounded-2xl border border-line-alt/90 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-fg-alt font-display">
                  Monthly MRR Growth Trajectory
                </h3>
                <p className="text-xs text-fg-muted-alt">
                  Net recurring expansion over the last 6 months
                </p>
              </div>
              <span className="text-xs font-semibold text-success-fg-600 bg-success-50 px-2 py-0.5 rounded-full border border-success-200/60">
                +41.1% 6-Mo Gain
              </span>
            </div>

            <div className="h-44 flex items-end gap-3 pt-6 pb-2 border-b border-line-subtle">
              {REVENUE_ANALYTICS_DATA.revenueTrend.map((item, idx) => {
                const max = 14000;
                const pct = (item.mrr / max) * 100;

                return (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group">
                    <div
                      style={{ height: `${pct}%` }}
                      className="w-full bg-success-500 rounded-t group-hover:bg-success-600 transition-all"
                      title={`${item.month}: $${item.mrr.toLocaleString()}`}
                    />
                    <span className="text-[10px] text-fg-subtle font-mono">{item.month}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Invoices Status & Reconciled Entries Table */}
        <div className="bg-surface rounded-2xl border border-line-alt/90 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-fg-alt font-display">
                Recent Issued Invoices & Settlement Records
              </h3>
              <p className="text-xs text-fg-muted-alt">
                Cross-workspace billing runs and automated charge settlement status
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-line-subtle text-[11px] font-bold uppercase text-fg-muted">
                  <th className="py-2 px-3">Invoice ID</th>
                  <th className="py-2 px-3">ORG ID</th>
                  <th className="py-2 px-3">Organization</th>
                  <th className="py-2 px-3">Plan / Item</th>
                  <th className="py-2 px-3 text-right">Amount</th>
                  <th className="py-2 px-3">Due Date</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle font-sans">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-surface-subtle transition-colors">
                    <td className="py-2.5 px-3 font-mono font-bold text-fg tabular-nums">
                      {inv.id}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs font-medium text-fg-tertiary tabular-nums">
                      {inv.orgCode}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-semibold text-fg">{inv.orgName}</span>
                    </td>
                    <td className="py-2.5 px-3 text-fg-secondary">{inv.planName}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-fg tabular-nums">
                      ${inv.amount.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-fg-tertiary font-mono tabular-nums">
                      {new Date(inv.dueDate).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 px-3">
                      {inv.status === "Paid" && (
                        <span className="inline-flex items-center text-[11px] font-semibold text-success-fg-700 bg-success-50 px-2 py-0.5 rounded-full border border-success-200/60">
                          Paid
                        </span>
                      )}
                      {inv.status === "Open" && (
                        <span className="inline-flex items-center text-[11px] font-semibold text-warning-fg-700 bg-warning-50 px-2 py-0.5 rounded-full border border-warning-200/60">
                          Open
                        </span>
                      )}
                      {inv.status === "Overdue" && (
                        <span className="inline-flex items-center text-[11px] font-semibold text-accent-rose-fg-700 bg-accent-rose-50 px-2 py-0.5 rounded-full border border-accent-rose-200/60">
                          Overdue
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

