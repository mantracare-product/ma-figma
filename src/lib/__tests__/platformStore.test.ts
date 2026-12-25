import { beforeEach, describe, expect, it, vi } from "vitest";
import { SCENARIO_ORGANIZATIONS, withScenarioOrganizations } from "../platform/organizations";
import { callMetrics, integrationMetrics, numberMetrics, orgUsage, type Period } from "../platform/metrics";
import * as store from "../platform/store";

const ORG_IDS = SCENARIO_ORGANIZATIONS.map((o) => o.id);
const PERIODS: Period[] = ["today", "7d", "30d"];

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
  vi.stubGlobal("window", { localStorage: ls, dispatchEvent: () => true, addEventListener: () => {}, removeEventListener: () => {} });
});

const sum = (values: number[]) => values.reduce((s, v) => s + v, 0);

describe("totals", () => {
  it("organization counts add up to product counts for every period", () => {
    const snap = store.getSnapshot();
    for (const period of PERIODS) {
      const product = callMetrics(snap, period);
      const orgs = ORG_IDS.map((id) => callMetrics(snap, period, id));
      for (const key of ["total", "inbound", "outbound", "completed", "noAnswer", "busy", "failed", "live", "queued", "overLimit"] as const) {
        expect(sum(orgs.map((o) => o[key])), `${period} ${key}`).toBe(product[key]);
      }
      const integrations = integrationMetrics(snap, period);
      const perOrg = ORG_IDS.map((orgId) => integrationMetrics(snap, period, { orgId }));
      for (const key of ["accounts", "events", "errors"] as const) {
        expect(sum(perOrg.map((o) => o[key])), `${period} ${key}`).toBe(integrations[key]);
      }
    }
    const numbers = numberMetrics(snap.numbers);
    for (const key of ["assigned", "inRotation", "flagged", "openReleaseRequests"] as const) {
      expect(sum(ORG_IDS.map((id) => numberMetrics(snap.numbers, id)[key])), key).toBe(numbers[key]);
    }
  });
});

describe("scenarios hold at any time of day", () => {
  const times = [[0, 0, 30], [0, 25, 0], [9, 0, 0], [15, 30, 0], [23, 59, 0]];
  it.each(times)("at %i:%i:%i", (h, m, s) => {
    const snap = store.getSnapshot(new Date(2026, 11, 25, h, m, s).getTime());
    expect(orgUsage(snap, "demo").health).toBe("healthy");
    expect(orgUsage(snap, "1").health).toBe("healthy");
    expect(orgUsage(snap, "2")).toMatchObject({ health: "warning", usage: { concurrent: 8 } });
    expect(orgUsage(snap, "3")).toMatchObject({ health: "at_limit", usage: { concurrent: 11 }, queued: 4, overLimitToday: 1 });
    expect(callMetrics(snap, "30d", "4").total).toBe(0);
    expect(numberMetrics(snap.numbers, "4").assigned).toBe(0);
    expect(integrationMetrics(snap, "30d", { orgId: "4" }).accounts).toBe(0);
  });

  it("raises the average-time alert without changing the badge", () => {
    const usage = orgUsage(store.getSnapshot(new Date(2026, 11, 25, 15, 0).getTime()), "demo");
    expect(usage).toMatchObject({ avgCallAlert: true, health: "healthy" });
  });
});

describe("release", () => {
  it("lists every blocker and changes nothing", () => {
    const result = store.releaseNumber("num-demo-1");
    expect(result.blockers.map((b) => b.code)).toEqual(["REL-1", "REL-2", "REL-3"]);
    expect(store.getSnapshot().numbers.find((n) => n.id === "num-demo-1")?.orgId).toBe("demo");
  });

  it("keeps the number when the provider fails", () => {
    expect(store.releaseNumber("num-demo-4").blockers.map((b) => b.code)).toEqual(["REL-4"]);
    expect(store.getSnapshot().numbers.find((n) => n.id === "num-demo-4")?.releasedAt).toBeNull();
  });

  it("releases a clean number and closes its request", () => {
    expect(store.releaseNumber("num-demo-5").ok).toBe(true);
    const snap = store.getSnapshot();
    expect(numberMetrics(snap.numbers, "demo")).toMatchObject({ assigned: 4, openReleaseRequests: 0 });
    expect(store.releaseNumber("num-demo-5").ok).toBe(false);
  });
});

describe("admin changes", () => {
  it("shows an assigned number for that organization", () => {
    store.assignNumber("num-pool-2", "4");
    expect(numberMetrics(store.getSnapshot().numbers, "4").assigned).toBe(1);
  });

  it("sends queued calls when the limit is raised", () => {
    const limits = store.getSnapshot().limits["3"];
    store.setLimits("3", { ...limits, concurrent: 20 });
    expect(orgUsage(store.getSnapshot(), "3")).toMatchObject({ queued: 0, health: "healthy", usage: { concurrent: 15 } });
  });

  it("sends only as many queued calls as fit", () => {
    const limits = store.getSnapshot().limits["3"];
    store.setLimits("3", { ...limits, concurrent: 13 });
    expect(orgUsage(store.getSnapshot(), "3")).toMatchObject({ queued: 2, usage: { concurrent: 13 } });
  });

  it("rejects limits below 1", () => {
    const limits = store.getSnapshot().limits["3"];
    expect(store.setLimits("3", { ...limits, perDay: 0 }).ok).toBe(false);
  });

  it("swaps in a same-country spare when a pool number is flagged", () => {
    const result = store.flagNumber("num-demo-1");
    expect(result.replacement).toBe("+91 80 5550 0190");
    const spare = store.getSnapshot().numbers.find((n) => n.id === "num-pool-1");
    expect(spare).toMatchObject({ orgId: "demo", inRotation: true });
    expect(spare?.links).toHaveLength(2);
    expect(store.flagNumber("num-demo-2").notice).toContain("No spare number in India");
  });

  it("keeps tool settings separate per workflow", () => {
    store.setWorkflowTool("wf-intake", "check-availability", true);
    const { workflowTools } = store.getSnapshot();
    expect(workflowTools["wf-intake"]).toEqual(["check-availability"]);
    expect(workflowTools["wf-lead-callback"]).toBeUndefined();
  });
});

describe("organizations", () => {
  it("adds only the scenario organizations that are missing", () => {
    const list = withScenarioOrganizations([{ id: "demo", name: "Renamed" }, { id: "1" }, { id: "2" }]);
    expect(list.map((o) => o.id)).toEqual(["demo", "1", "2", "3", "4"]);
    expect(list[0]).toEqual({ id: "demo", name: "Renamed" });
  });
});
