import { beforeEach, describe, expect, it, vi } from "vitest";
import { integrationAnalytics, orgActivity } from "../platform/integrationActivity";
import {
  getDefaultOrgIntegration,
  getOrgIntegrationOptions,
  matchesIntegrationFilter,
} from "../platform/integrationsView";
import { callMetrics, integrationMetrics } from "../platform/metrics";
import * as store from "../platform/store";
import type { PlatformSnapshot } from "../platform/types";

beforeEach(() => {
  const data = new Map<string, string>();
  const ls = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, String(v)),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
  };
  vi.stubGlobal("localStorage", ls);
  vi.stubGlobal("window", { localStorage: ls, dispatchEvent: () => true, addEventListener: () => {}, removeEventListener: () => {} });
});

const ORGS = ["demo", "1", "2", "3", "4"];

const optionsFor = (snap: PlatformSnapshot, orgId: string) =>
  getOrgIntegrationOptions(
    snap.accounts.filter((a) => a.orgId === orgId),
    snap.numbers.filter((n) => n.orgId === orgId && !n.releasedAt),
  ).map((o) => o.id);

const sum = (values: Array<string | number>) => values.reduce<number>((s, v) => s + Number(v), 0);

const view = (snap: PlatformSnapshot, orgId: string, selection: string) => {
  const analytics = integrationAnalytics(snap, orgId, selection, optionsFor(snap, orgId))!;
  const logs = orgActivity(snap, orgId, selection, "7d");
  const kpi = (id: string) => analytics.kpis.find((k) => k.id === id)!.value;
  const chart = (id: string, key = "value") =>
    sum(analytics.charts.find((c) => c.id === id)!.data.map((row) => row[key]));
  const ofType = (type: string) => logs.filter((e) => e.type === type);
  const records = (type: string) => sum(ofType(type).map((e) => e.count ?? 1));
  return { analytics, logs, kpi, chart, ofType, records };
};

describe("integration dropdown", () => {
  it("lists only connected integrations and defaults to telephony, else All", () => {
    const snap = store.getSnapshot();
    expect(optionsFor(snap, "3").sort()).toEqual(["facebook-leads", "salesforce", "telephony"]);
    expect(optionsFor(snap, "4")).toEqual([]);
    expect(getDefaultOrgIntegration([], [])).toBe("all");
    const noPhone = snap.accounts.filter((a) => a.integrationId === "gmail");
    expect(getDefaultOrgIntegration(noPhone, [])).toBe("all");
    const demo = snap.accounts.filter((a) => a.orgId === "demo");
    expect(getDefaultOrgIntegration(demo, [])).toBe("telephony");
  });
});

describe("KPIs, graphs and logs agree", () => {
  it("for All connected integrations", () => {
    const snap = store.getSnapshot();
    for (const orgId of ORGS) {
      const { kpi, chart, logs } = view(snap, orgId, "all");
      const errors = logs.filter((e) => e.status === "Error").length;
      expect(kpi("events"), orgId).toBe(logs.length);
      expect(chart("events")).toBe(logs.length);
      expect(chart("errors")).toBe(errors);
      expect(chart("by-day", "events")).toBe(logs.length);
      expect(chart("by-day", "errors")).toBe(errors);
      expect(chart("accounts")).toBe(kpi("accounts"));
      const shared = integrationMetrics(snap, "7d", { orgId });
      expect([shared.events, shared.errors, shared.accounts]).toEqual([logs.length, errors, kpi("accounts")]);
    }
  });

  it("for telephony, matching the Calls tab", () => {
    const snap = store.getSnapshot();
    for (const orgId of ["demo", "1", "2", "3"]) {
      const { kpi, chart, logs, ofType } = view(snap, orgId, "telephony");
      const calls = callMetrics(snap, "7d", orgId);
      expect(logs.length, orgId).toBe(calls.total);
      expect(kpi("call_placed")).toBe(ofType("call_placed").length);
      expect(kpi("call_received")).toBe(ofType("call_received").length);
      expect(kpi("failed")).toBe(logs.filter((e) => e.status === "Error").length);
      expect(kpi("answer")).toBe(calls.answerRate);
      expect(kpi("duration")).toBe(calls.avgDurationSec);
      expect(chart("traffic", "call_placed")).toBe(kpi("call_placed"));
      expect(chart("traffic", "call_received")).toBe(kpi("call_received"));
      expect(chart("failed", "failed")).toBe(kpi("failed"));
      expect(chart("by-account")).toBe(logs.length);
    }
  });

  it("splits Skyline calls between its two Twilio accounts", () => {
    const { analytics } = view(store.getSnapshot(), "3", "telephony");
    const accounts = analytics.charts.find((c) => c.id === "by-account")!.data;
    expect(accounts.map((a) => a.name)).toEqual(["Sales Twilio", "Support Twilio"]);
    expect(accounts.every((a) => Number(a.value) > 0)).toBe(true);
  });

  it.each([
    ["demo", "whatsapp-business", ["message_sent", "message_delivered", "message_read", "message_replied", "message_failed"]],
    ["demo", "gmail", ["email_sent", "email_received", "email_bounced"]],
    ["1", "outlook", ["email_sent", "email_received", "email_bounced"]],
    ["demo", "hubspot", ["records_synced", "contacts_created", "contacts_updated", "sync_failed"]],
    ["3", "salesforce", ["records_synced", "contacts_created", "contacts_updated", "sync_failed"]],
    ["1", "epic", ["appointments_synced", "session_note_pushed", "sync_failed"]],
    ["2", "phorest", ["appointments_synced", "clients_synced", "sync_failed"]],
  ])("for %s %s, with only its own events", (orgId, selection, types) => {
    const { logs, kpi, records, analytics } = view(store.getSnapshot(), orgId as string, selection as string);
    expect(logs.every((e) => (types as string[]).includes(e.type))).toBe(true);
    expect(analytics.kpis.map((k) => k.id)).toEqual(types);
    for (const type of types as string[]) expect(kpi(type), type).toBe(records(type));
    for (const chart of analytics.charts.filter((c) => c.id !== "by-account")) {
      for (const s of chart.series) expect(sum(chart.data.map((r) => r[s.key])), s.key).toBe(kpi(s.key));
    }
  });

  it("for Facebook Leads, using only processed, imported, duplicate and failed", () => {
    const { logs, kpi, chart, analytics } = view(store.getSnapshot(), "3", "facebook-leads");
    expect(new Set(logs.map((e) => e.type))).toEqual(new Set(["lead_processed", "lead_skipped_duplicate", "lead_failed"]));
    expect(analytics.kpis.map((k) => k.label)).toEqual(["Leads received", "Processed", "Imported", "Skipped as duplicate", "Failed"]);
    expect(kpi("received")).toBe(logs.length);
    expect(kpi("processed") + kpi("imported") + kpi("lead_skipped_duplicate") + kpi("lead_failed")).toBe(logs.length);
    expect(kpi("imported")).toBe(logs.filter((e) => e.imported).length);
    expect(chart("outcomes", "imported")).toBe(kpi("imported"));
    expect(chart("by-account")).toBe(logs.length);
  });

  it("shows no invented activity for Instagram Messenger", () => {
    const snap = store.getSnapshot();
    expect(snap.events.filter((e) => e.integrationId === "instagram-messenger")).toEqual([]);
    expect(integrationAnalytics(snap, "2", "instagram-messenger", optionsFor(snap, "2"))).toBeNull();
    expect(snap.accounts.some((a) => matchesIntegrationFilter(a.integrationId, "instagram-messenger"))).toBe(true);
  });
});

describe("number accounts", () => {
  it("gives every seeded assigned number an account of the same organization and provider", () => {
    const snap = store.getSnapshot();
    for (const n of snap.numbers.filter((x) => x.orgId)) {
      const account = snap.accounts.find((a) => a.id === n.accountId);
      expect([account?.orgId, account?.integrationId], n.id).toEqual([n.orgId, n.provider.toLowerCase()]);
    }
  });

  it("links an assigned number to the organization's account with that provider", () => {
    expect(store.assignNumber("num-pool-2", "3").ok).toBe(true);
    const n = store.getSnapshot().numbers.find((x) => x.id === "num-pool-2")!;
    expect(store.getSnapshot().accounts.find((a) => a.id === n.accountId)?.orgId).toBe("3");
  });
});
