import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildCallChartBuckets,
  buildWorkflowStageBreakdown,
  callsToCsv,
  computeFilteredCallKpis,
  DEFAULT_CALLS_FILTER,
  filterOrgCalls,
} from "../platform/callsView";
import {
  buildTelephonyLimitCharts,
  canEditLimitsAndRotationRole,
  canManageNumbersRole,
  canReleaseNumberRole,
  filterNumbersByDirection,
  numberDisplayStatus,
  providerConcurrencyStats,
} from "../platform/integrationsView";
import { callMetrics } from "../platform/metrics";
import * as store from "../platform/store";

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  };
}

beforeEach(() => {
  const ls = memoryStorage();
  vi.stubGlobal("localStorage", ls);
  vi.stubGlobal("window", {
    localStorage: ls,
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  });
});

describe("AdminOrgCallsTab filtering & KPIs", () => {
  it("matches callMetrics under default 7d filter for all five scenario orgs", () => {
    const snap = store.getSnapshot();
    for (const orgId of ["demo", "1", "2", "3", "4"]) {
      const filtered = filterOrgCalls(snap, orgId, DEFAULT_CALLS_FILTER);
      const kpis = computeFilteredCallKpis(filtered, snap.now);
      const m = callMetrics(snap, "7d", orgId);

      expect(kpis.inbound).toBe(m.inbound);
      expect(kpis.outbound).toBe(m.outbound);
      expect(kpis.callsMade).toBe(m.outbound);
      expect(kpis.totalCalls).toBe(m.total);
      expect(kpis.liveNow).toBe(m.live);
      expect(kpis.queued).toBe(m.queued);
      expect(kpis.peakConcurrency).toBe(m.peakConcurrency);
    }
  });

  it("produces realistic past-day peak concurrency (> 1) when calls overlap", () => {
    const snap = store.getSnapshot();
    const calls = filterOrgCalls(snap, "3", DEFAULT_CALLS_FILTER);
    const buckets = buildCallChartBuckets(calls, "7d", snap.now);
    const pastPeaks = buckets.slice(0, -1).map((b) => b.peakConcurrency);
    expect(pastPeaks.every((p) => p > 1)).toBe(true);
  });

  it("excludes Queued and Scheduled calls from totalCalls and callsMade", () => {
    const snap = store.getSnapshot();
    const queuedOnly = filterOrgCalls(snap, "3", {
      ...DEFAULT_CALLS_FILTER,
      status: "Queued",
    });
    expect(queuedOnly.length).toBe(4);
    const kpis = computeFilteredCallKpis(queuedOnly, snap.now);
    expect(kpis.totalCalls).toBe(0);
    expect(kpis.callsMade).toBe(0);
    expect(kpis.queued).toBe(4);
  });

  it("builds workflow stage stacked bars and table agreeing with filtered outbound calls", () => {
    const snap = store.getSnapshot();
    const filtered = filterOrgCalls(snap, "3", DEFAULT_CALLS_FILTER);
    const breakdown = buildWorkflowStageBreakdown(filtered, "7d", "all", snap.numbers, snap.now);
    expect(breakdown.stages.length).toBeGreaterThan(0);
    const tableMadeSum = breakdown.tableRows.reduce((s, r) => s + r.made, 0);
    const kpis = computeFilteredCallKpis(filtered, snap.now);
    expect(tableMadeSum).toBe(kpis.callsMade);
  });

  it("filters by over_limit flag and direction, and builds hourly buckets for Today", () => {
    const snap = store.getSnapshot();
    const flagged = filterOrgCalls(snap, "3", {
      ...DEFAULT_CALLS_FILTER,
      flag: "over_limit",
    });
    expect(flagged.length).toBe(1);
    expect(flagged[0].direction).toBe("Inbound");

    const todayCalls = filterOrgCalls(snap, "1", {
      ...DEFAULT_CALLS_FILTER,
      period: "today",
    });
    const buckets = buildCallChartBuckets(todayCalls, "today", snap.now);
    expect(buckets.length).toBe(new Date(snap.now).getHours() + 1);
    expect(buckets[0].label).toBe("00:00");
  });

  it("exports filtered calls as CSV with header and matching row count", () => {
    const snap = store.getSnapshot();
    const filtered = filterOrgCalls(snap, "demo", {
      ...DEFAULT_CALLS_FILTER,
      period: "today",
    });
    const csv = callsToCsv(filtered, snap.numbers);
    const lines = csv.split("\n");
    expect(lines[0]).toContain('"Call ID"');
    expect(lines.length).toBe(filtered.length + 1);
  });
});

describe("AdminOrgIntegrationsTab filtering, roles, and release checks", () => {
  it("computes number display badge precedence and enforces role permissions", () => {
    const snap = store.getSnapshot();
    const flagged = snap.numbers.find((n) => n.id === "num-demo-3")!;
    expect(numberDisplayStatus(flagged)).toBe("Flagged spam");

    const req = snap.numbers.find((n) => n.id === "num-demo-5")!;
    expect(numberDisplayStatus(req)).toBe("Release requested");

    expect(canReleaseNumberRole("SystemAdmin")).toBe(true);
    expect(canReleaseNumberRole("SupportSpecialist")).toBe(false);

    expect(canManageNumbersRole("SystemAdmin")).toBe(true);
    expect(canManageNumbersRole("SupportSpecialist")).toBe(true);

    expect(canEditLimitsAndRotationRole("SystemAdmin")).toBe(true);
    expect(canEditLimitsAndRotationRole("SupportSpecialist")).toBe(false);
  });

  it("returns REL-1, REL-2, REL-3 together and REL-4 on provider failure", () => {
    const blockers = store.releaseBlockers("num-demo-1");
    expect(blockers.map((b) => b.code)).toEqual(["REL-1", "REL-2", "REL-3"]);

    const rel4 = store.releaseNumber("num-demo-4");
    expect(rel4.ok).toBe(false);
    expect(rel4.blockers.map((b) => b.code)).toEqual(["REL-4"]);
  });

  it("filters numbers by Inbound/Outbound direction and computes provider concurrency & queue stats", () => {
    const snap = store.getSnapshot();
    const demoNumbers = snap.numbers.filter((n) => n.orgId === "demo" && !n.releasedAt);
    expect(filterNumbersByDirection(demoNumbers, "all").length).toBe(demoNumbers.length);
    expect(filterNumbersByDirection(demoNumbers, "inbound").length).toBe(demoNumbers.length);
    expect(filterNumbersByDirection(demoNumbers, "outbound").length).toBe(demoNumbers.length);

    const skylineProviders = providerConcurrencyStats(snap, "3");
    expect(skylineProviders.length).toBe(1);
    expect(skylineProviders[0].provider).toBe("Twilio");
    expect(skylineProviders[0].live).toBe(11);
    expect(skylineProviders[0].queued).toBe(4);
    expect(skylineProviders[0].numbersCount).toBe(2);
  });

  it("applies default settings when assigning a new number and allows per-number config overrides", () => {
    store.setDefaultSettings({
      limits: { concurrent: 25, per10Min: 90, per30Min: 200, perDay: 800, avgCallAlertSec: 300 },
      rotation: { enabled: true, autoReplace: true },
      priority: 5,
      inRotation: true,
    });
    const assignRes = store.assignNumber("num-pool-2", "4");
    expect(assignRes.ok).toBe(true);

    let snap = store.getSnapshot();
    const assigned = snap.numbers.find((n) => n.id === "num-pool-2")!;
    expect(assigned.priority).toBe(5);
    expect(assigned.inRotation).toBe(true);
    expect(snap.limits["4"].concurrent).toBe(25);
    expect(snap.rotation["4"].autoReplace).toBe(true);

    store.updateNumberConfig("num-pool-2", { priority: 2, active: false, targetCountries: ["United States", "Canada"] });
    snap = store.getSnapshot();
    const updated = snap.numbers.find((n) => n.id === "num-pool-2")!;
    expect(updated.priority).toBe(2);
    expect(updated.active).toBe(false);
    expect(updated.targetCountries).toEqual(["United States", "Canada"]);
  });

  it("builds timestamped telephony limit charts matching org limits", () => {
    const snap = store.getSnapshot();
    const charts = buildTelephonyLimitCharts(snap, "3");
    expect(charts.concurrentSeries.length).toBe(12);
    expect(charts.per10MinSeries.length).toBe(12);
    expect(charts.per30MinSeries.length).toBe(12);
    expect(charts.perDaySeries.length).toBe(7);
    expect(charts.avgCallTimeSeries.length).toBe(12);
    expect(charts.concurrentSeries[0].limit).toBe(snap.limits["3"].concurrent);
    expect(charts.perDaySeries[0].limit).toBe(snap.limits["3"].perDay);
  });

  it("caps client limits at admin upper limit and moves excess outbound calls to queue", () => {
    const tooHigh = store.setClientLimits("3", {
      concurrent: 15,
      per10Min: 60,
      per30Min: 150,
      perDay: 500,
      avgCallAlertSec: 360,
    });
    expect(tooHigh.ok).toBe(false);

    const lower = store.setClientLimits("3", {
      concurrent: 5,
      per10Min: 60,
      per30Min: 150,
      perDay: 500,
      avgCallAlertSec: 360,
    });
    expect(lower.ok).toBe(true);

    const snap = store.getSnapshot();
    expect(snap.limits["3"].concurrent).toBe(5);
    expect(snap.adminLimits["3"].concurrent).toBe(10);
    const activeOutbound = snap.calls.filter(
      (c) => c.orgId === "3" && c.status === "In progress" && c.direction === "Outbound"
    );
    expect(activeOutbound.length).toBeLessThanOrEqual(5);
  });
});
