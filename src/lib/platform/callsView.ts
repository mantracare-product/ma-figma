import { peakConcurrency, periodStart, type Period } from "./metrics";
import type { CallStatus, PlatformCall, PlatformNumber, PlatformSnapshot } from "./types";

export interface CallsFilterState {
  period: Period;
  direction: "all" | "Inbound" | "Outbound";
  status: "all" | CallStatus;
  numberId: string; // "all" or number id
  flag: "all" | "over_limit";
  search: string;
}

export const DEFAULT_CALLS_FILTER: CallsFilterState = {
  period: "7d",
  direction: "all",
  status: "all",
  numberId: "all",
  flag: "all",
  search: "",
};

const WORKFLOW_NAMES: Record<string, string> = {
  "wf-intake": "Patient Intake",
  "wf-class-followup": "Class Follow-up",
  "wf-lead-callback": "Lead Callback",
};

const AGENT_NAMES: Record<string, string> = {
  "agent-front-desk": "Front Desk Agent",
  "agent-reminders": "Reminder Agent",
  "agent-cardio": "Cardiology Triage Agent",
};

export function resolveWorkflowOrAgentName(
  call: PlatformCall,
  numbers: PlatformNumber[]
): string {
  if (call.agentId) {
    for (const n of numbers) {
      const hit = n.links.find((l) => l.type === "agent" && l.id === call.agentId);
      if (hit) return hit.name;
    }
    if (AGENT_NAMES[call.agentId]) return AGENT_NAMES[call.agentId];
    return call.agentId;
  }
  if (call.workflowId) {
    for (const n of numbers) {
      const hit = n.links.find((l) => l.type === "workflow" && l.id === call.workflowId);
      if (hit) return hit.name;
    }
    if (WORKFLOW_NAMES[call.workflowId]) return WORKFLOW_NAMES[call.workflowId];
    return call.workflowId;
  }
  return "—";
}

export function callTimestampMs(call: PlatformCall): number | null {
  const iso = call.startedAt || call.queuedAt || call.scheduledAt;
  return iso ? Date.parse(iso) : null;
}

export function filterOrgCalls(
  snapshot: PlatformSnapshot,
  orgId: string,
  filter: CallsFilterState
): PlatformCall[] {
  const from = periodStart(filter.period, snapshot.now);
  const q = filter.search.trim().toLowerCase();

  return snapshot.calls
    .filter((c) => c.orgId === orgId)
    .filter((c) => {
      // Queued & In progress calls are live/current; Scheduled are upcoming; started calls must be inside period
      if (c.startedAt !== null) {
        if (Date.parse(c.startedAt) < from) return false;
      } else if (c.status !== "Queued" && c.status !== "Scheduled") {
        return false;
      }
      if (filter.direction !== "all" && c.direction !== filter.direction) return false;
      if (filter.status !== "all" && c.status !== filter.status) return false;
      if (filter.numberId !== "all" && c.numberId !== filter.numberId) return false;
      if (filter.flag === "over_limit" && !c.overLimit) return false;
      if (q) {
        const num = snapshot.numbers.find((n) => n.id === c.numberId)?.number || "";
        const wf = resolveWorkflowOrAgentName(c, snapshot.numbers);
        const hay = `${c.id} ${c.from} ${c.to} ${num} ${wf}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => (callTimestampMs(b) ?? 0) - (callTimestampMs(a) ?? 0));
}

export function computeFilteredCallKpis(calls: PlatformCall[], now: number) {
  // Queued and Scheduled are not counted as calls that reached the line
  const reached = calls.filter((c) => c.startedAt !== null);
  const completed = reached.filter((c) => c.status === "Completed");
  const avgDurationSec =
    completed.length === 0
      ? 0
      : completed.reduce((sum, c) => sum + (Date.parse(c.endedAt!) - Date.parse(c.startedAt!)) / 1000, 0) /
        completed.length;

  return {
    totalCalls: reached.length,
    inbound: reached.filter((c) => c.direction === "Inbound").length,
    outbound: reached.filter((c) => c.direction === "Outbound").length,
    callsMade: reached.filter((c) => c.direction === "Outbound").length,
    liveNow: calls.filter((c) => c.status === "In progress").length,
    peakConcurrency: peakConcurrency(reached, now),
    avgDurationSec,
    queued: calls.filter((c) => c.status === "Queued").length,
  };
}

export interface CallChartBucket {
  label: string;
  inbound: number;
  outbound: number;
  peakConcurrency: number;
}

export function buildCallChartBuckets(
  calls: PlatformCall[],
  period: Period,
  now: number
): CallChartBucket[] {
  const reached = calls.filter((c) => c.startedAt !== null);

  if (period === "today") {
    const start = periodStart("today", now);
    const currentHour = new Date(now).getHours();
    const buckets: CallChartBucket[] = [];
    for (let h = 0; h <= currentHour; h++) {
      const bStart = start + h * 3_600_000;
      const bEnd = bStart + 3_600_000;
      const inBucket = reached.filter((c) => {
        const ms = Date.parse(c.startedAt!);
        return ms >= bStart && ms < bEnd;
      });
      buckets.push({
        label: `${String(h).padStart(2, "0")}:00`,
        inbound: inBucket.filter((c) => c.direction === "Inbound").length,
        outbound: inBucket.filter((c) => c.direction === "Outbound").length,
        peakConcurrency: peakConcurrency(inBucket, Math.min(now, bEnd)),
      });
    }
    return buckets;
  }

  const days = period === "7d" ? 7 : 30;
  const todayStart = periodStart("today", now);
  const buckets: CallChartBucket[] = [];
  for (let offset = days - 1; offset >= 0; offset--) {
    const bStart = todayStart - offset * 86_400_000;
    const bEnd = bStart + 86_400_000;
    const d = new Date(bStart);
    const inBucket = reached.filter((c) => {
      const ms = Date.parse(c.startedAt!);
      return ms >= bStart && ms < bEnd;
    });
    buckets.push({
      label: d.toLocaleDateString([], { month: "short", day: "numeric" }),
      inbound: inBucket.filter((c) => c.direction === "Inbound").length,
      outbound: inBucket.filter((c) => c.direction === "Outbound").length,
      peakConcurrency: peakConcurrency(inBucket, Math.min(now, bEnd)),
    });
  }
  return buckets;
}

export function formatDurationShort(sec: number): string {
  if (!sec || sec <= 0) return "0s";
  const rounded = Math.round(sec);
  const m = Math.floor(rounded / 60);
  const s = rounded % 60;
  if (m === 0) return `${s}s`;
  return `${m}m ${s}s`;
}

export function callsToCsv(calls: PlatformCall[], numbers: PlatformNumber[]): string {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = [
    "Call ID",
    "Date and time",
    "Direction",
    "From",
    "To",
    "Number used",
    "Workflow or agent",
    "Status",
    "Duration (s)",
    "Flag",
  ];
  const rows = calls.map((c) => {
    const num = numbers.find((n) => n.id === c.numberId)?.number || "";
    const ts = c.startedAt || c.queuedAt || c.scheduledAt || "";
    const dur =
      c.startedAt && c.endedAt
        ? Math.max(0, Math.round((Date.parse(c.endedAt) - Date.parse(c.startedAt)) / 1000))
        : "";
    return [
      c.id,
      ts,
      c.direction,
      c.from,
      c.to,
      num,
      resolveWorkflowOrAgentName(c, numbers),
      c.status,
      dur,
      c.overLimit ? "Over limit" : "",
    ].map(esc).join(",");
  });
  return [header.map(esc).join(","), ...rows].join("\n");
}

export interface WorkflowStageSummaryRow {
  stageName: string;
  made: number;
  dailyAverage: number;
  madeToday: number;
  inQueueNow: number;
}

export function buildWorkflowStageBreakdown(
  calls: PlatformCall[],
  period: Period,
  workflowFilter: string, // "all" or workflowId/agentId
  numbers: PlatformNumber[],
  now: number
) {
  // Collect distinct workflow/agent options from the filtered calls
  const wfMap = new Map<string, string>();
  for (const c of calls) {
    const wfKey = c.workflowId || c.agentId || "general";
    if (!wfMap.has(wfKey)) {
      const name = resolveWorkflowOrAgentName(c, numbers);
      wfMap.set(wfKey, name === "—" ? "General" : name);
    }
  }
  const workflows = Array.from(wfMap.entries()).map(([id, name]) => ({ id, name }));

  const scoped =
    workflowFilter === "all"
      ? calls
      : calls.filter((c) => (c.workflowId || c.agentId || "general") === workflowFilter);

  const outboundCalls = scoped.filter((c) => c.direction === "Outbound");
  const stageSet = new Set<string>();
  for (const c of outboundCalls) {
    stageSet.add(c.workflowStageName || "Unassigned");
  }
  const stages = Array.from(stageSet);

  const todayStart = periodStart("today", now);
  const daysCount = period === "today" ? 1 : period === "7d" ? 7 : 30;

  // Stacked chart buckets (outbound reached calls by day or by hour for Today)
  const chartRows: Array<Record<string, string | number>> = [];
  if (period === "today") {
    const currentHour = new Date(now).getHours();
    for (let h = 0; h <= currentHour; h++) {
      const bStart = todayStart + h * 3_600_000;
      const bEnd = bStart + 3_600_000;
      const row: Record<string, string | number> = { label: `${String(h).padStart(2, "0")}:00` };
      for (const stg of stages) row[stg] = 0;
      for (const c of outboundCalls) {
        if (!c.startedAt) continue;
        const ms = Date.parse(c.startedAt);
        if (ms >= bStart && ms < bEnd) {
          const stg = c.workflowStageName || "Unassigned";
          row[stg] = Number(row[stg] || 0) + 1;
        }
      }
      chartRows.push(row);
    }
  } else {
    for (let offset = daysCount - 1; offset >= 0; offset--) {
      const bStart = todayStart - offset * 86_400_000;
      const bEnd = bStart + 86_400_000;
      const d = new Date(bStart);
      const row: Record<string, string | number> = {
        label: d.toLocaleDateString([], { month: "short", day: "numeric" }),
      };
      for (const stg of stages) row[stg] = 0;
      for (const c of outboundCalls) {
        if (!c.startedAt) continue;
        const ms = Date.parse(c.startedAt);
        if (ms >= bStart && ms < bEnd) {
          const stg = c.workflowStageName || "Unassigned";
          row[stg] = Number(row[stg] || 0) + 1;
        }
      }
      chartRows.push(row);
    }
  }

  // Table rows per stage
  const tableRows: WorkflowStageSummaryRow[] = stages.map((stageName) => {
    const stageCalls = outboundCalls.filter((c) => (c.workflowStageName || "Unassigned") === stageName);
    const made = stageCalls.filter((c) => c.startedAt !== null).length;
    const madeToday = stageCalls.filter((c) => c.startedAt !== null && Date.parse(c.startedAt) >= todayStart).length;
    const inQueueNow = stageCalls.filter((c) => c.status === "Queued").length;
    return {
      stageName,
      made,
      dailyAverage: Number((made / daysCount).toFixed(1)),
      madeToday,
      inQueueNow,
    };
  });

  return { workflows, stages, chartRows, tableRows };
}
