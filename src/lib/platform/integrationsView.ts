import { integrationGroupKey, isTelephonyIntegration, peakConcurrency, periodStart, startedCalls } from "./metrics";
import type { IntegrationAccount, PlatformCall, PlatformNumber, PlatformSnapshot } from "./types";

const INTEGRATION_LABELS: Record<string, string> = {
  telephony: "Telephony",
  plivo: "Plivo",
  telnyx: "Telnyx",
  exotel: "Exotel",
  twilio: "Twilio",
  "whatsapp-business": "WhatsApp Business",
  gmail: "Gmail",
  hubspot: "HubSpot",
  epic: "Epic",
  outlook: "Outlook",
  phorest: "Phorest",
  "instagram-messenger": "Instagram Messenger",
  salesforce: "Salesforce",
  "facebook-leads": "Facebook Leads",
};

export { isTelephonyIntegration, integrationGroupKey };

export function integrationDisplayName(integrationId: string): string {
  return INTEGRATION_LABELS[integrationId] || integrationId;
}

export function getOrgIntegrationOptions(accounts: IntegrationAccount[], numbers: PlatformNumber[]) {
  const map = new Map<string, string>();
  for (const a of accounts) {
    const key = integrationGroupKey(a.integrationId);
    if (!map.has(key)) {
      map.set(key, key === "telephony" ? "Telephony" : integrationDisplayName(a.integrationId));
    }
  }
  if (!map.has("telephony") && numbers.length > 0) {
    map.set("telephony", "Telephony");
  }
  return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
}

export function getDefaultOrgIntegration(accounts: IntegrationAccount[], numbers: PlatformNumber[]): string {
  return getOrgIntegrationOptions(accounts, numbers).some((o) => o.id === "telephony") ? "telephony" : "all";
}

export function matchesIntegrationFilter(integrationId: string, selected: string): boolean {
  if (selected === "all") return true;
  if (selected === "telephony") return isTelephonyIntegration(integrationId);
  return integrationId === selected;
}

export type NumberDisplayStatus =
  | "Released"
  | "Flagged spam"
  | "Release requested"
  | "Rotating"
  | "Assigned"
  | "Unassigned";

/** Spec section 8 precedence: Released -> Flagged spam -> Release requested -> Rotating -> Assigned -> Unassigned. */
export function numberDisplayStatus(n: PlatformNumber): NumberDisplayStatus {
  if (n.releasedAt) return "Released";
  if (n.reputation === "Flagged") return "Flagged spam";
  if (n.releaseRequest?.status === "pending") return "Release requested";
  if (n.inRotation) return "Rotating";
  if (n.orgId !== null) return "Assigned";
  return "Unassigned";
}

export function numberRowStats(n: PlatformNumber, calls: PlatformCall[], now: number) {
  const from7d = periodStart("7d", now);
  const own = calls.filter((c) => c.numberId === n.id && c.startedAt !== null);
  const outbound7d = own.filter(
    (c) => c.direction === "Outbound" && Date.parse(c.startedAt!) >= from7d
  );
  const finishedOutbound7d = outbound7d.filter((c) => c.status !== "In progress");
  const completedOutbound7d = finishedOutbound7d.filter((c) => c.status === "Completed");
  const answerRate7d =
    finishedOutbound7d.length === 0
      ? 0
      : Math.round((completedOutbound7d.length / finishedOutbound7d.length) * 100);
  const lastUsed = own
    .map((c) => c.startedAt!)
    .sort((a, b) => b.localeCompare(a))[0] || null;

  return {
    outbound7d: outbound7d.length,
    answerRate7d,
    lastUsed,
  };
}

export function canReleaseNumberRole(role?: string): boolean {
  return role === "SystemAdmin";
}

export function canManageNumbersRole(role?: string): boolean {
  return role === "SystemAdmin" || role === "SupportSpecialist";
}

export function canEditLimitsAndRotationRole(role?: string): boolean {
  return role === "SystemAdmin";
}

export type NumberDirectionTab = "all" | "inbound" | "outbound";

export function filterNumbersByDirection(
  numbers: PlatformNumber[],
  direction: NumberDirectionTab
): PlatformNumber[] {
  if (direction === "all") return numbers;
  if (direction === "inbound") {
    return numbers.filter((n) => n.direction === "Inbound" || n.direction === "Both");
  }
  return numbers.filter((n) => n.direction === "Outbound" || n.direction === "Both");
}

export interface ProviderConcurrencyStat {
  provider: string;
  accountStatus: "Connected" | "Error" | null;
  lastSyncAt: string | null;
  numbersCount: number;
  live: number;
  queued: number;
  peakConcurrency7d: number;
  calls7d: number;
}

export function providerConcurrencyStats(
  snapshot: PlatformSnapshot,
  orgId: string
): ProviderConcurrencyStat[] {
  const orgNumbers = snapshot.numbers.filter((n) => n.orgId === orgId && !n.releasedAt);
  const telAccounts = snapshot.accounts.filter(
    (a) => a.orgId === orgId && isTelephonyIntegration(a.integrationId)
  );
  const from7d = periodStart("7d", snapshot.now);
  const orgCalls = snapshot.calls.filter((c) => c.orgId === orgId);

  const providers = new Set<string>();
  const numberProvider = new Map<string, string>();
  for (const n of orgNumbers) {
    providers.add(n.provider);
    numberProvider.set(n.id, n.provider);
  }
  for (const a of telAccounts) {
    providers.add(integrationDisplayName(a.integrationId));
  }

  return Array.from(providers).map((provider) => {
    const provNumbers = orgNumbers.filter((n) => n.provider === provider);
    const provNumberIds = new Set(provNumbers.map((n) => n.id));
    const provCalls = orgCalls.filter((c) => provNumberIds.has(c.numberId));
    const started7d = provCalls.filter(
      (c) => c.startedAt !== null && Date.parse(c.startedAt) >= from7d
    );
    const account = telAccounts.find(
      (a) => integrationDisplayName(a.integrationId).toLowerCase() === provider.toLowerCase()
    );

    return {
      provider,
      accountStatus: account ? account.status : null,
      lastSyncAt: account ? account.lastSyncAt : null,
      numbersCount: provNumbers.length,
      live: provCalls.filter((c) => c.status === "In progress").length,
      queued: provCalls.filter((c) => c.status === "Queued").length,
      peakConcurrency7d: peakConcurrency(started7d, snapshot.now),
      calls7d: started7d.length,
    };
  });
}

const MINUTE = 60_000;
const DAY_MS = 86_400_000;

const fmtTime = (ms: number) =>
  new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });

export interface TelephonyLimitCharts {
  concurrentSeries: Array<{ time: string; value: number; limit: number }>;
  per10MinSeries: Array<{ time: string; value: number; limit: number }>;
  per30MinSeries: Array<{ time: string; value: number; limit: number }>;
  perDaySeries: Array<{ time: string; value: number; limit: number }>;
  avgCallTimeSeries: Array<{ time: string; value: number; limit: number }>;
}

export function buildTelephonyLimitCharts(
  snapshot: PlatformSnapshot,
  orgId: string
): TelephonyLimitCharts {
  const limits = snapshot.limits[orgId];
  const now = snapshot.now;
  const orgCalls = snapshot.calls.filter((c) => c.orgId === orgId);
  const started7d = startedCalls(orgCalls, periodStart("7d", now));

  // Align 30-min and 10-min buckets to clean clock boundaries ending at `now`.
  const bucket30End = Math.floor(now / (30 * MINUTE)) * (30 * MINUTE);
  const concurrentSeries: Array<{ time: string; value: number; limit: number }> = [];
  const per30MinSeries: Array<{ time: string; value: number; limit: number }> = [];
  const avgCallTimeSeries: Array<{ time: string; value: number; limit: number }> = [];
  const alertMin = Math.round((limits.avgCallAlertSec / 60) * 10) / 10;

  for (let i = 11; i >= 0; i--) {
    const start = bucket30End - i * 30 * MINUTE;
    const end = i === 0 ? now : start + 30 * MINUTE;
    const label = fmtTime(start);

    const overlapping = orgCalls.filter((c) => {
      if (!c.startedAt) return false;
      const cs = Date.parse(c.startedAt);
      const ce = c.endedAt ? Date.parse(c.endedAt) : now;
      return ce > start && cs < end;
    });
    concurrentSeries.push({
      time: label,
      value: peakConcurrency(overlapping, end),
      limit: limits.concurrent,
    });

    const outboundInBucket = orgCalls.filter((c) => {
      if (!c.startedAt || c.direction !== "Outbound") return false;
      const cs = Date.parse(c.startedAt);
      return cs >= start && cs < end;
    });
    per30MinSeries.push({
      time: label,
      value: outboundInBucket.length,
      limit: limits.per30Min,
    });

    const completedInBucket = orgCalls.filter((c) => {
      if (!c.startedAt || !c.endedAt || c.status !== "Completed") return false;
      const cs = Date.parse(c.startedAt);
      return cs >= start && cs < end;
    });
    const avgMin =
      completedInBucket.length === 0
        ? 0
        : Math.round(
            (completedInBucket.reduce(
              (s, c) => s + (Date.parse(c.endedAt!) - Date.parse(c.startedAt!)) / 60_000,
              0
            ) /
              completedInBucket.length) *
              10
          ) / 10;
    avgCallTimeSeries.push({
      time: label,
      value: avgMin,
      limit: alertMin,
    });
  }

  // Last 2 hours in 10-minute intervals.
  const bucket10End = Math.floor(now / (10 * MINUTE)) * (10 * MINUTE);
  const per10MinSeries: Array<{ time: string; value: number; limit: number }> = [];
  for (let i = 11; i >= 0; i--) {
    const start = bucket10End - i * 10 * MINUTE;
    const end = i === 0 ? now : start + 10 * MINUTE;
    const outboundIn10 = orgCalls.filter((c) => {
      if (!c.startedAt || c.direction !== "Outbound") return false;
      const cs = Date.parse(c.startedAt);
      return cs >= start && cs < end;
    });
    per10MinSeries.push({
      time: fmtTime(start),
      value: outboundIn10.length,
      limit: limits.per10Min,
    });
  }

  // Last 7 days vs Max calls per day.
  const perDaySeries: Array<{ time: string; value: number; limit: number }> = [];
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  for (let d = 6; d >= 0; d--) {
    const dayStart = todayStart.getTime() - d * DAY_MS;
    const dayEnd = dayStart + DAY_MS;
    const dayCount = started7d.filter((c) => {
      const cs = Date.parse(c.startedAt!);
      return cs >= dayStart && cs < dayEnd;
    }).length;
    perDaySeries.push({
      time: new Date(dayStart).toLocaleDateString([], { month: "short", day: "numeric" }),
      value: dayCount,
      limit: limits.perDay,
    });
  }

  return {
    concurrentSeries,
    per10MinSeries,
    per30MinSeries,
    perDaySeries,
    avgCallTimeSeries,
  };
}
