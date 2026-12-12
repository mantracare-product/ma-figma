/**
 * AdminAnalyticsProcessMovement.tsx
 * Path: src/app/pages/admin/AdminAnalyticsProcessMovement.tsx
 *
 * Dedicated Admin Console for Process Movement & Funnel Bottlenecks:
 * - Patient / task journey conversion through clinical stages
 * - Stage dwell time analysis & bottleneck diagnostics
 * - Stuck task alerts & dropout analysis
 * - Global filters & CSV export
 */

import React, { useState } from "react";
import PageHeader from "../../components/layout/PageHeader";
import PageTopBar from "../../components/layout/PageTopBar";
import {
  PROCESS_MOVEMENT_DATA,
  exportToCsv,
} from "../../../lib/productAnalyticsStore";
import { useOrganization } from "../../context/OrganizationContext";
import {
  Workflow,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Download,
  Calendar,
  Layers,
  ArrowRight,
  TrendingDown,
  Activity,
  ChevronDown,
} from "lucide-react";
import { toast } from "sonner";

export default function AdminAnalyticsProcessMovement() {
  const { organizations } = useOrganization();
  const [dateRange, setDateRange] = useState("30d");
  const [selectedOrg, setSelectedOrg] = useState("all");

  const handleExportCsv = () => {
    const headers = [
      "Stage Name",
      "Tasks Entered",
      "Tasks Completed",
      "Conversion Rate (%)",
      "Avg Dwell Time (Hours)",
      "Is Bottleneck",
    ];
    const rows = PROCESS_MOVEMENT_DATA.funnelStages.map((s) => [
      s.stageName,
      s.tasksEntered,
      s.tasksCompleted,
      `${s.conversionRate}%`,
      s.avgDwellTimeHours,
      s.isBottleneck ? "Yes" : "No",
    ]);
    exportToCsv("mantra-process-movement-funnel", headers, rows);
    toast.success("Exported process movement analytics to CSV");
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-canvas">
      <PageHeader
        title="Process Movement Analytics"
        subtitle="End-to-end clinical task progression, stage conversion rates, and operational bottleneck detection"
      />

      <div className="p-6 space-y-6">
        {/* Filters Toolbar powered by PageTopBar */}
        <PageTopBar
          onExport={handleExportCsv}
          leftElement={
            <div className="flex items-center gap-2">
              <div className="relative">
                <select
                  value={selectedOrg}
                  onChange={(e) => setSelectedOrg(e.target.value)}
                  className="h-[34px] px-2.5 pr-7 bg-surface hover:bg-surface-subtle border border-line rounded-lg text-xs font-medium text-fg-secondary focus:outline-none cursor-pointer appearance-none shadow-2xs max-w-[150px] transition-colors truncate"
                >
                  <option value="all">All Organizations</option>
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name} ({org.orgCode || "ORG-0001"})
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-fg-subtle absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <div className="relative">
                <select
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value)}
                  className="h-[34px] px-2.5 pr-7 bg-surface hover:bg-surface-subtle border border-line rounded-lg text-xs font-medium text-fg-secondary focus:outline-none cursor-pointer appearance-none shadow-2xs max-w-[130px] transition-colors"
                >
                  <option value="7d">Last 7 Days</option>
                  <option value="30d">Last 30 Days</option>
                  <option value="90d">Last Quarter</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-fg-subtle absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          }
        />
        {/* KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-surface rounded-2xl border border-line-alt/90 p-4 shadow-xs">
            <div className="flex items-center justify-between text-fg-muted-alt mb-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider">Active Workflows</span>
              <Workflow className="w-4 h-4 text-primary-fg-600" />
            </div>
            <div className="text-2xl font-bold font-display text-fg-alt tabular-nums">
              {PROCESS_MOVEMENT_DATA.totalWorkflows}
            </div>
            <div className="text-[11px] text-fg-muted-alt mt-1">Cross-organization active definitions</div>
          </div>

          <div className="bg-surface rounded-2xl border border-line-alt/90 p-4 shadow-xs">
            <div className="flex items-center justify-between text-fg-muted-alt mb-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider">In-Flight Tasks</span>
              <Activity className="w-4 h-4 text-accent-indigo-fg-600" />
            </div>
            <div className="text-2xl font-bold font-display text-accent-indigo-fg-700 tabular-nums">
              {PROCESS_MOVEMENT_DATA.activeInstances.toLocaleString()}
            </div>
            <div className="text-[11px] text-fg-muted-alt mt-1">Currently progressing through stages</div>
          </div>

          <div className="bg-surface rounded-2xl border border-line-alt/90 p-4 shadow-xs">
            <div className="flex items-center justify-between text-fg-muted-alt mb-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider">Overall Completion</span>
              <CheckCircle2 className="w-4 h-4 text-success-fg-600" />
            </div>
            <div className="text-2xl font-bold font-display text-success-fg-700 tabular-nums">
              {PROCESS_MOVEMENT_DATA.completionRate}%
            </div>
            <div className="text-[11px] text-success-fg-600 font-semibold mt-1">High-reliability flow</div>
          </div>

          <div className="bg-surface rounded-2xl border border-line-alt/90 p-4 shadow-xs">
            <div className="flex items-center justify-between text-fg-muted-alt mb-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider">Identified Bottlenecks</span>
              <AlertTriangle className="w-4 h-4 text-warning-fg-500" />
            </div>
            <div className="text-2xl font-bold font-display text-warning-fg-700 tabular-nums">
              {PROCESS_MOVEMENT_DATA.bottlenecks.length} Stages
            </div>
            <div className="text-[11px] text-warning-fg-600 font-semibold mt-1">Requiring administrative focus</div>
          </div>
        </div>

        {/* Funnel Progression Stages */}
        <div className="bg-surface rounded-2xl border border-line-alt/90 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-fg-alt font-display">
                Clinical Workflow Funnel & Stage Transition
              </h3>
              <p className="text-xs text-fg-muted-alt">
                Progression volume, completion percentages, and average dwell time per pipeline stage
              </p>
            </div>
          </div>

          <div className="space-y-4 pt-2">
            {PROCESS_MOVEMENT_DATA.funnelStages.map((stage, idx) => {
              const maxEntered = 2500;
              const widthPct = (stage.tasksEntered / maxEntered) * 100;

              return (
                <div key={stage.stageId} className="bg-surface-subtle/70 p-4 rounded-xl border border-line/70 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-emphasis text-fg-on-emphasis font-mono text-xs flex items-center justify-center font-bold">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-bold text-fg">{stage.stageName}</span>
                      {stage.isBottleneck && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-accent-rose-50 text-accent-rose-fg-700 border border-accent-rose-200/60">
                          <AlertTriangle className="w-3 h-3 text-accent-rose-fg-600" />
                          Bottleneck: {stage.avgDwellTimeHours}h Dwell
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
                      <span className="text-fg-tertiary">
                        Entered: <strong className="text-fg">{stage.tasksEntered.toLocaleString()}</strong>
                      </span>
                      <span className="text-fg-tertiary">
                        Completed: <strong className="text-success-fg-700">{stage.tasksCompleted.toLocaleString()}</strong>
                      </span>
                      <span className="font-bold text-fg">
                        {stage.conversionRate}% Conv.
                      </span>
                    </div>
                  </div>

                  {/* Funnel Bar */}
                  <div className="w-full bg-surface-strong/80 h-2.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        stage.isBottleneck ? "bg-warning-500" : "bg-primary-600"
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>

                  {stage.bottleneckReason && (
                    <div className="text-[11px] text-accent-rose-fg-600 font-medium pt-1">
                      Reason: {stage.bottleneckReason}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottleneck Diagnostic Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {PROCESS_MOVEMENT_DATA.bottlenecks.map((b, idx) => (
            <div
              key={idx}
              className="bg-surface rounded-2xl border border-line-alt/90 p-4 shadow-xs space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-fg">{b.stage}</span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                    b.impact === "High"
                      ? "bg-accent-rose-50 text-accent-rose-fg-700 border border-accent-rose-200/60"
                      : b.impact === "Medium"
                      ? "bg-warning-50 text-warning-fg-700 border border-warning-200/60"
                      : "bg-primary-50 text-primary-fg-700 border border-primary-200/60"
                  }`}
                >
                  {b.impact} Impact
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 bg-surface-subtle rounded-xl border border-line-subtle">
                  <div className="text-[10px] text-fg-muted font-semibold uppercase">Avg Wait</div>
                  <div className="text-sm font-bold font-mono text-fg mt-0.5">{b.avgTime}</div>
                </div>
                <div className="p-2.5 bg-surface-subtle rounded-xl border border-line-subtle">
                  <div className="text-[10px] text-fg-muted font-semibold uppercase">Stuck Tasks</div>
                  <div className="text-sm font-bold font-mono text-accent-rose-fg-600 mt-0.5">{b.stuckCount}</div>
                </div>
              </div>

              <p className="text-[11px] text-fg-muted">
                Recommended Action: Enable automated escalation webhook to notify case managers after 24h idle time.
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

