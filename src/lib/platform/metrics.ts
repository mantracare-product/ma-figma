/**
 * Every number shown in the drawer and in product analytics comes from here,
 * so organization and product totals cannot drift apart.
 * Definitions: docs/admin-number-limits-analytics.md, sections 6 and 7.
 */

import type { IntegrationEvent, PlatformCall, PlatformNumber, PlatformSnapshot } from "./types";

export type Period = "today" | "7d" | "30d";
export type Health = "healthy" | "warning" | "at_limit";
export type LimitKey = "concurrent" | "per10Min" | "per30Min" | "perDay";

export const WARNING_RATIO = 0.8;
export const INTEGRATION_ERROR_ALERT = 0.05;

const MINUTE = 60_000;

export function periodStart(period: Period, now: number): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (period === "today" ? 0 : period === "7d" ? 6 : 29));
  return d.getTime();
}

const startedMs = (c: PlatformCall) => (c.startedAt ? Date.parse(c.startedAt) : null);

/** Calls that reached the line. Queued and Scheduled calls have not. */
export function startedCalls(calls: PlatformCall[], from: number): PlatformCall[] {
  return calls.filter((c) => c.startedAt !== null && Date.parse(c.startedAt) >= from);
}

export function peakConcurrency(calls: PlatformCall[], now: number): number {
  const edges: Array<[number, number]> = [];
  for (const c of calls) {
    const start = startedMs(c);
    if (start === null) continue;
    const end = c.endedAt ? Date.parse(c.endedAt) : now;
    if (end <= start) continue;
    edges.push([start, 1], [end, -1]);
  }
  // A call ending at the same instant another starts does not overlap it.
  edges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let live = 0;
  let peak = 0;
  for (const [, delta] of edges) {
    live += delta;
    peak = Math.max(peak, live);
  }
  return peak;
}

const ratio = (part: number, whole: number) => (whole === 0 ? 0 : part / whole);
const average = (values: number[]) => ratio(values.reduce((s, v) => s + v, 0), values.length);

export function callMetrics(snapshot: PlatformSnapshot, period: Period, orgId?: string) {
  const own = snapshot.calls.filter((c) => !orgId || c.orgId === orgId);
  const calls = startedCalls(own, periodStart(period, snapshot.now));
  const count = (test: (c: PlatformCall) => boolean) => calls.filter(test).length;

  const completed = calls.filter((c) => c.status === "Completed");
  const inProgress = count((c) => c.status === "In progress");
  const outboundFinished = count((c) => c.direction === "Outbound" && c.status !== "In progress");
  const outboundCompleted = completed.filter((c) => c.direction === "Outbound").length;

  return {
    total: calls.length,
    inbound: count((c) => c.direction === "Inbound"),
    outbound: count((c) => c.direction === "Outbound"),
    completed: completed.length,
    noAnswer: count((c) => c.status === "No answer"),
    busy: count((c) => c.status === "Busy"),
    failed: count((c) => c.status === "Failed"),
    completionRate: ratio(completed.length, calls.length - inProgress),
    answerRate: ratio(outboundCompleted, outboundFinished),
    avgDurationSec: average(completed.map((c) => (Date.parse(c.endedAt!) - Date.parse(c.startedAt!)) / 1000)),
    peakConcurrency: peakConcurrency(calls, snapshot.now),
    // Current state, not limited to the period.
    live: own.filter((c) => c.status === "In progress").length,
    queued: own.filter((c) => c.status === "Queued").length,
    overLimit: count((c) => c.overLimit),
  };
}

export function healthFor(value: number, max: number): Health {
  if (value >= max) return "at_limit";
  return value >= max * WARNING_RATIO ? "warning" : "healthy";
}

const HEALTH_RANK: Record<Health, number> = { healthy: 0, warning: 1, at_limit: 2 };

export function orgUsage(snapshot: PlatformSnapshot, orgId: string) {
  const limits = snapshot.limits[orgId];
  const own = snapshot.calls.filter((c) => c.orgId === orgId);
  const outboundSince = (minutes: number) =>
    startedCalls(own, snapshot.now - minutes * MINUTE).filter((c) => c.direction === "Outbound").length;
  const today = callMetrics(snapshot, "today", orgId);

  const usage: Record<LimitKey, number> = {
    concurrent: today.live,
    per10Min: outboundSince(10),
    per30Min: outboundSince(30),
    perDay: today.total,
  };
  const health = (Object.keys(usage) as LimitKey[])
    .map((key) => healthFor(usage[key], limits[key]))
    .reduce<Health>((worst, h) => (HEALTH_RANK[h] > HEALTH_RANK[worst] ? h : worst), "healthy");

  return {
    usage,
    limits,
    health,
    avgCallSec: today.avgDurationSec,
    // An alert only: it never changes the health badge.
    avgCallAlert: today.avgDurationSec > limits.avgCallAlertSec,
    queued: today.queued,
    overLimitToday: today.overLimit,
  };
}

export function numberMetrics(numbers: PlatformNumber[], orgId?: string) {
  const held = numbers.filter((n) => !n.releasedAt && n.orgId !== null && (!orgId || n.orgId === orgId));
  const flagged = held.filter((n) => n.reputation === "Flagged").length;
  return {
    assigned: held.length,
    inRotation: held.filter((n) => n.inRotation && n.reputation === "Clean").length,
    flagged,
    spamRate: ratio(flagged, held.length),
    openReleaseRequests: held.filter((n) => n.releaseRequest?.status === "pending").length,
  };
}

const TELEPHONY_IDS = new Set([
  "telephony", "exotel", "twilio", "plivo", "telnyx", "voicelink", "tata-tele", "zadarma", "other-telephony",
]);

export const isTelephonyIntegration = (integrationId: string) => TELEPHONY_IDS.has(integrationId);

/** All telephony providers count as one integration, "telephony". */
export const integrationGroupKey = (integrationId: string) =>
  isTelephonyIntegration(integrationId) ? "telephony" : integrationId;

/** A stored integration event, or a call seen as a telephony event. */
export type ActivityEvent = IntegrationEvent & { call?: PlatformCall };

/** Stored events plus one telephony event per call that reached the line. */
export function activityEvents(snapshot: PlatformSnapshot): ActivityEvent[] {
  const numbers = new Map(snapshot.numbers.map((n) => [n.id, n]));
  const calls = snapshot.calls
    .filter((c) => c.startedAt !== null)
    .map((c): ActivityEvent => {
      const number = numbers.get(c.numberId);
      const provider = (number?.provider ?? "telephony").toLowerCase();
      const own = snapshot.accounts.filter((a) => a.orgId === c.orgId);
      const account =
        own.find((a) => a.id === number?.accountId) ?? own.find((a) => a.integrationId === provider);
      return {
        id: `evt-${c.id}`,
        orgId: c.orgId,
        integrationId: provider,
        accountId: account?.id ?? "",
        at: c.startedAt!,
        type: c.direction === "Inbound" ? "call_received" : "call_placed",
        status: c.status === "Failed" ? "Error" : "Success",
        message: c.status,
        call: c,
      };
    });
  return [...snapshot.events, ...calls];
}

export function integrationMetrics(
  snapshot: PlatformSnapshot,
  period: Period,
  filter: { orgId?: string; integrationId?: string } = {},
) {
  const matches = (r: { orgId: string; integrationId: string }) =>
    (!filter.orgId || r.orgId === filter.orgId) &&
    (!filter.integrationId || r.integrationId === filter.integrationId);
  const from = periodStart(period, snapshot.now);
  const accounts = snapshot.accounts.filter(matches);
  const events = activityEvents(snapshot).filter((e) => matches(e) && Date.parse(e.at) >= from);
  const errors = events.filter((e) => e.status === "Error").length;
  const errorRate = ratio(errors, events.length);
  return {
    integrations: new Set(accounts.map((a) => integrationGroupKey(a.integrationId))).size,
    organizations: new Set(accounts.map((a) => a.orgId)).size,
    accounts: accounts.length,
    events: events.length,
    errors,
    errorRate,
    errorAlert: errorRate >= INTEGRATION_ERROR_ALERT,
    avgLatencyMs: average(events.flatMap((e) => (e.latencyMs === undefined ? [] : [e.latencyMs]))),
  };
}
