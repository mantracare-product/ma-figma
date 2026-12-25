/**
 * What the organization drawer shows for each integration. KPIs, graphs and
 * logs are all computed from orgActivity(), so they cannot disagree.
 * Event names are prototype assumptions (see IntegrationEventType).
 */

import {
  activityEvents,
  callMetrics,
  integrationGroupKey,
  periodStart,
  type ActivityEvent,
  type Period,
} from "./metrics";
import { integrationDisplayName, matchesIntegrationFilter } from "./integrationsView";
import type { IntegrationEventType, PlatformSnapshot } from "./types";

export const EVENT_LABELS: Record<IntegrationEventType, string> = {
  call_placed: "Call placed",
  call_received: "Call received",
  message_sent: "Message sent",
  message_delivered: "Message delivered",
  message_read: "Message read",
  message_replied: "Reply received",
  message_failed: "Message failed",
  email_sent: "Email sent",
  email_received: "Email received",
  email_bounced: "Email bounced",
  records_synced: "Records synced",
  contacts_created: "Contacts created",
  contacts_updated: "Contacts updated",
  sync_failed: "Sync failed",
  appointments_synced: "Appointments synced",
  session_note_pushed: "Session note pushed",
  clients_synced: "Clients synced",
  lead_processed: "Lead processed",
  lead_skipped_duplicate: "Skipped as duplicate",
  lead_failed: "Lead failed",
};

export const eventLabel = (e: ActivityEvent) =>
  e.imported ? "Lead imported" : EVENT_LABELS[e.type];

/** Newest first. */
export function orgActivity(
  snapshot: PlatformSnapshot,
  orgId: string,
  selection: string,
  period: Period,
): ActivityEvent[] {
  const from = periodStart(period, snapshot.now);
  return activityEvents(snapshot)
    .filter(
      (e) =>
        e.orgId === orgId &&
        matchesIntegrationFilter(e.integrationId, selection) &&
        Date.parse(e.at) >= from,
    )
    .sort((a, b) => b.at.localeCompare(a.at));
}

export function searchActivity(
  events: ActivityEvent[],
  snapshot: PlatformSnapshot,
  status: "all" | "Success" | "Error",
  search: string,
): ActivityEvent[] {
  const q = search.trim().toLowerCase();
  const accounts = new Map(snapshot.accounts.map((a) => [a.id, a.label]));
  return events.filter((e) => {
    if (status !== "all" && e.status !== status) return false;
    if (!q) return true;
    const text = [
      integrationDisplayName(e.integrationId),
      accounts.get(e.accountId),
      eventLabel(e),
      e.message,
      e.call?.from,
      e.call?.to,
    ];
    return text.join(" ").toLowerCase().includes(q);
  });
}

export interface Kpi {
  id: string;
  label: string;
  value: number;
  format?: "percent" | "duration";
  subLabel?: string;
}

export type Tone = "primary" | "danger" | "violet" | "success" | "warning";

export interface ChartSpec {
  id: string;
  title: string;
  data: Array<Record<string, string | number>>;
  series: Array<{ key: string; label: string; tone: Tone }>;
  stacked?: boolean;
}

export interface Analytics {
  kpis: Kpi[];
  charts: ChartSpec[];
}

type Test = (e: ActivityEvent) => boolean;
interface Measure {
  key: string;
  label: string;
  tone: Tone;
  value: (events: ActivityEvent[]) => number;
}

const count = (events: ActivityEvent[], test: Test) => events.filter(test).length;
const units = (events: ActivityEvent[], test: Test) =>
  events.filter(test).reduce((sum, e) => sum + (e.count ?? 1), 0);

/** Counts events of one type. */
const events = (type: IntegrationEventType, label: string, tone: Tone): Measure => ({
  key: type,
  label,
  tone,
  value: (list) => count(list, (e) => e.type === type),
});

/** Adds up the records covered by events of one type. */
const records = (type: IntegrationEventType, label: string, tone: Tone): Measure => ({
  key: type,
  label,
  tone,
  value: (list) => units(list, (e) => e.type === type),
});

const measure = (key: string, label: string, tone: Tone, test: Test): Measure => ({
  key,
  label,
  tone,
  value: (list) => count(list, test),
});

const isError: Test = (e) => e.status === "Error";

const DAY = 86_400_000;

function byDay(
  list: ActivityEvent[],
  now: number,
  id: string,
  title: string,
  measures: Measure[],
  stacked = false,
): ChartSpec {
  const today = periodStart("today", now);
  const data = [6, 5, 4, 3, 2, 1, 0].map((offset) => {
    const from = today - offset * DAY;
    const inDay = list.filter((e) => Date.parse(e.at) >= from && Date.parse(e.at) < from + DAY);
    return {
      name: new Date(from).toLocaleDateString([], { month: "short", day: "numeric" }),
      ...Object.fromEntries(measures.map((m) => [m.key, m.value(inDay)])),
    };
  });
  return { id, title, data, series: measures.map(({ key, label, tone }) => ({ key, label, tone })), stacked };
}

function byGroup(
  id: string,
  title: string,
  groups: Array<{ name: string; value: number }>,
  label: string,
  tone: Tone,
): ChartSpec {
  return { id, title, data: groups, series: [{ key: "value", label, tone }] };
}

function byAccount(list: ActivityEvent[], snapshot: PlatformSnapshot, orgId: string, selection: string, title: string) {
  const accounts = snapshot.accounts.filter(
    (a) => a.orgId === orgId && matchesIntegrationFilter(a.integrationId, selection),
  );
  const groups = accounts.map((a) => ({ name: a.label, value: count(list, (e) => e.accountId === a.id) }));
  const unmatched = count(list, (e) => !accounts.some((a) => a.id === e.accountId));
  if (unmatched) groups.push({ name: "No account", value: unmatched });
  return byGroup("by-account", title, groups, "Events", "violet");
}

const kpisFrom = (list: ActivityEvent[], measures: Measure[]): Kpi[] =>
  measures.map((m) => ({ id: m.key, label: m.label, value: m.value(list) }));

/** One measure per day chart, then one chart per account. */
interface Definition {
  kpis: Measure[];
  charts: Array<{ id: string; title: string; measures: Measure[]; stacked?: boolean }>;
}

const crm = (): Definition => {
  const synced = records("records_synced", "Records synced", "primary");
  const created = records("contacts_created", "Contacts created", "success");
  const updated = records("contacts_updated", "Contacts updated", "violet");
  const failed = events("sync_failed", "Failed syncs", "danger");
  return {
    kpis: [synced, created, updated, failed],
    charts: [
      { id: "synced", title: "Records synced by day", measures: [synced] },
      { id: "contacts", title: "Contacts created and updated by day", measures: [created, updated] },
      { id: "failed", title: "Failed syncs by day", measures: [failed] },
    ],
  };
};

const email = (): Definition => {
  const sent = events("email_sent", "Sent", "primary");
  const received = events("email_received", "Received", "violet");
  const bounced = events("email_bounced", "Bounced", "danger");
  return {
    kpis: [sent, received, bounced],
    charts: [
      { id: "traffic", title: "Sent and received by day", measures: [sent, received] },
      { id: "bounced", title: "Bounced by day", measures: [bounced] },
    ],
  };
};

const recordSync = (second: Measure): Definition => {
  const appointments = records("appointments_synced", "Appointments synced", "primary");
  const failed = events("sync_failed", "Failures", "danger");
  return {
    kpis: [appointments, second, failed],
    charts: [
      { id: "synced", title: `${appointments.label} and ${second.label.toLowerCase()} by day`, measures: [appointments, second] },
      { id: "failed", title: "Failures by day", measures: [failed] },
    ],
  };
};

const whatsapp = (): Definition => {
  const sent = events("message_sent", "Sent", "primary");
  const delivered = events("message_delivered", "Delivered", "violet");
  const read = events("message_read", "Read", "success");
  const replied = events("message_replied", "Replied", "warning");
  const failed = events("message_failed", "Failed", "danger");
  return {
    kpis: [sent, delivered, read, replied, failed],
    charts: [
      { id: "statuses", title: "Message statuses by day", measures: [sent, delivered, read, replied] },
      { id: "failed", title: "Failed messages by day", measures: [failed] },
    ],
  };
};

const leads = (): Definition => {
  const processed = measure("processed", "Processed", "primary", (e) => e.type === "lead_processed" && !e.imported);
  const imported = measure("imported", "Imported", "violet", (e) => Boolean(e.imported));
  const duplicate = events("lead_skipped_duplicate", "Skipped as duplicate", "warning");
  const failed = events("lead_failed", "Failed", "danger");
  return {
    kpis: [measure("received", "Leads received", "primary", () => true), processed, imported, duplicate, failed],
    charts: [{ id: "outcomes", title: "Lead outcomes by day", measures: [processed, imported, duplicate, failed], stacked: true }],
  };
};

/** Integrations with no entry (Instagram Messenger, for one) have no metrics. */
const DEFINITIONS: Record<string, () => Definition> = {
  "whatsapp-business": whatsapp,
  gmail: email,
  outlook: email,
  hubspot: crm,
  salesforce: crm,
  epic: () => recordSync(records("session_note_pushed", "Session notes pushed", "violet")),
  phorest: () => recordSync(records("clients_synced", "Clients synced", "violet")),
  "facebook-leads": leads,
};

function telephonyAnalytics(list: ActivityEvent[], snapshot: PlatformSnapshot, orgId: string): Analytics {
  const m = callMetrics(snapshot, "7d", orgId);
  const placed = events("call_placed", "Calls placed", "primary");
  const received = events("call_received", "Calls received", "violet");
  const failed = measure("failed", "Failed calls", "danger", isError);
  const minutes: Measure = {
    key: "minutes",
    label: "Average duration (sec)",
    tone: "primary",
    value: (inDay) => {
      const done = inDay.filter((e) => e.call?.status === "Completed");
      const total = done.reduce((s, e) => s + (Date.parse(e.call!.endedAt!) - Date.parse(e.at)) / 1000, 0);
      return done.length ? Math.round(total / done.length) : 0;
    },
  };
  const answered: Measure = {
    key: "answer",
    label: "Answer rate (%)",
    tone: "success",
    value: (inDay) => {
      const out = inDay.filter((e) => e.type === "call_placed" && e.call?.status !== "In progress");
      return out.length ? Math.round((count(out, (e) => e.call?.status === "Completed") / out.length) * 100) : 0;
    },
  };
  return {
    kpis: [
      { id: "call_placed", label: "Calls placed", value: m.outbound },
      { id: "call_received", label: "Calls received", value: m.inbound },
      { id: "answer", label: "Answer rate", value: m.answerRate, format: "percent" },
      { id: "failed", label: "Failed calls", value: m.failed },
      { id: "duration", label: "Average duration", value: m.avgDurationSec, format: "duration" },
    ],
    charts: [
      byDay(list, snapshot.now, "traffic", "Calls placed and received by day", [placed, received], true),
      byDay(list, snapshot.now, "answer", "Answer rate by day (%)", [answered]),
      byDay(list, snapshot.now, "failed", "Failed calls by day", [failed]),
      byDay(list, snapshot.now, "duration", "Average duration by day (sec)", [minutes]),
      byAccount(list, snapshot, orgId, "telephony", "Calls by account"),
    ],
  };
}

function allAnalytics(list: ActivityEvent[], snapshot: PlatformSnapshot, orgId: string, keys: string[]): Analytics {
  const accounts = snapshot.accounts.filter((a) => a.orgId === orgId);
  const errors = count(list, isError);
  const group = (test: (key: string) => number) =>
    keys.map((key) => ({ name: integrationDisplayName(key), value: test(key) }));
  const ofKey = (key: string) => (e: ActivityEvent) => integrationGroupKey(e.integrationId) === key;
  return {
    kpis: [
      { id: "integrations", label: "Connected integrations", value: keys.length },
      { id: "accounts", label: "Connected accounts", value: accounts.length },
      { id: "events", label: "Events (7d)", value: list.length },
      {
        id: "errorRate",
        label: "Error rate",
        value: list.length ? errors / list.length : 0,
        format: "percent",
        subLabel: `${errors} errors`,
      },
    ],
    charts: [
      byGroup("events", "Events by integration", group((k) => count(list, ofKey(k))), "Events", "primary"),
      byGroup("errors", "Errors by integration", group((k) => count(list, (e) => ofKey(k)(e) && isError(e))), "Errors", "danger"),
      byGroup("accounts", "Accounts by integration", group((k) => accounts.filter((a) => integrationGroupKey(a.integrationId) === k).length), "Accounts", "violet"),
      byDay(list, snapshot.now, "by-day", "Events and errors by day", [
        measure("events", "Events", "primary", () => true),
        measure("errors", "Errors", "danger", isError),
      ]),
    ],
  };
}

/**
 * The last 7 days for the chosen integration, or null when it has no activity
 * data to show. `keys` are the organization's connected integrations.
 */
export function integrationAnalytics(
  snapshot: PlatformSnapshot,
  orgId: string,
  selection: string,
  keys: string[],
): Analytics | null {
  const list = orgActivity(snapshot, orgId, selection, "7d");
  if (selection === "all") return allAnalytics(list, snapshot, orgId, keys);
  if (!list.length) return null;
  if (selection === "telephony") return telephonyAnalytics(list, snapshot, orgId);

  const definition = DEFINITIONS[selection]?.();
  if (!definition) return null;
  return {
    kpis: kpisFrom(list, definition.kpis),
    charts: [
      ...definition.charts.map((c) => byDay(list, snapshot.now, c.id, c.title, c.measures, c.stacked)),
      byAccount(list, snapshot, orgId, selection, selection === "facebook-leads" ? "Leads by page" : "Events by account"),
    ],
  };
}
