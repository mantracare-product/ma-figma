import { useEffect, useState } from "react";
import { recordAuditLog } from "./auditLogsStore";
import {
  INTEGRATIONS_REGISTRY,
  getStoredIntegrationConfig,
} from "./integrationsRegistry";
import {
  CATEGORY_LABEL_MAP,
  INTEGRATION_META,
  type MarketplaceCategoryId,
} from "../app/pages/settings/integrations/integrationsMeta";

export interface IntegrationPlatformState {
  id: string;
  active: boolean;
  pauseExisting: boolean;
  reason?: string;
  updatedAt: string;
  updatedBy: string;
}

export interface IntegrationMetrics30d {
  connectedOrgs: number;
  successRate: number;
  errors: number;
  avgLatencyMs: number;
  totalVolume: number;
}

export interface IntegrationTimeSeriesPoint {
  date: string;
  connectedOrgs: number;
  success: number;
  failures: number;
  avgLatencyMs: number;
  volume: number;
}

export interface IntegrationOrgStatusRow {
  id: string;
  orgName: string;
  connectedOn: string;
  lastSync: string;
  status: "Healthy" | "Warning" | "Error";
  errors7d: number;
}

export interface IntegrationErrorLogRow {
  id: string;
  time: string;
  orgName: string;
  module: string;
  statusCode: number;
  message: string;
  latencyMs: number;
  status: "error" | "warning" | "resolved";
}

export interface AdminCatalogIntegrationItem {
  id: string;
  name: string;
  description: string;
  category: Exclude<MarketplaceCategoryId, "all">;
  categoryLabel: string;
  authLabel: string;
  syncLabel: string;
}

export const ADMIN_INTEGRATIONS_CATALOG: AdminCatalogIntegrationItem[] = [
  // Telephony
  { id: "twilio", name: "Twilio", description: "Cloud communications platform", category: "telephony", categoryLabel: CATEGORY_LABEL_MAP.telephony, authLabel: INTEGRATION_META.twilio?.authLabel || "API key", syncLabel: "Live calls" },
  { id: "plivo", name: "Plivo", description: "Cloud voice & SIP trunking with number provisioning", category: "telephony", categoryLabel: CATEGORY_LABEL_MAP.telephony, authLabel: INTEGRATION_META.plivo?.authLabel || "API key", syncLabel: "Live calls" },
  { id: "voicelink", name: "VoiceLink", description: "MantraAssist managed voice & instant number provisioning", category: "telephony", categoryLabel: CATEGORY_LABEL_MAP.telephony, authLabel: INTEGRATION_META.voicelink?.authLabel || "API key", syncLabel: "Live calls" },
  { id: "tata-tele", name: "Tata Tele", description: "Enterprise telephony services", category: "telephony", categoryLabel: CATEGORY_LABEL_MAP.telephony, authLabel: "API key", syncLabel: "Live calls" },
  { id: "exotel", name: "Exotel", description: "Cloud telephony and communication API", category: "telephony", categoryLabel: CATEGORY_LABEL_MAP.telephony, authLabel: "API key", syncLabel: "Live calls" },
  { id: "zadarma", name: "Zadarma", description: "SIP trunk and VoIP provider", category: "telephony", categoryLabel: CATEGORY_LABEL_MAP.telephony, authLabel: "API key", syncLabel: "Live calls" },
  { id: "other-telephony", name: "Other Provider", description: "Custom telephony provider", category: "telephony", categoryLabel: CATEGORY_LABEL_MAP.telephony, authLabel: "API key", syncLabel: "Live calls" },
  // EHR
  { id: "cliniko", name: "Cliniko", description: "Allied health practice management for patients, appointments & billing", category: "ehr", categoryLabel: CATEGORY_LABEL_MAP.ehr, authLabel: "API key", syncLabel: "Two-way sync" },
  { id: "healthie", name: "Healthie", description: "Comprehensive EHR, telehealth, and coaching platform", category: "ehr", categoryLabel: CATEGORY_LABEL_MAP.ehr, authLabel: "API key", syncLabel: "Two-way sync" },
  { id: "mantracare", name: "MantraCare", description: "Electronic health records system", category: "ehr", categoryLabel: CATEGORY_LABEL_MAP.ehr, authLabel: "API key", syncLabel: "Two-way sync" },
  { id: "epic", name: "Epic", description: "FHIR-based enterprise healthcare EHR", category: "ehr", categoryLabel: CATEGORY_LABEL_MAP.ehr, authLabel: "OAuth / FHIR", syncLabel: "Scheduled sync" },
  { id: "athena", name: "Athena Health", description: "Cloud-based clinical & practice management", category: "ehr", categoryLabel: CATEGORY_LABEL_MAP.ehr, authLabel: "API key", syncLabel: "Two-way sync" },
  // CRM / Data Source
  { id: "phorest", name: "Phorest", description: "Salon & clinic booking, CRM, and appointment management", category: "crm", categoryLabel: CATEGORY_LABEL_MAP.crm, authLabel: "API key", syncLabel: "Two-way sync" },
  { id: "bitrix24", name: "Bitrix 24", description: "CRM, task & deal pipeline integration", category: "crm", categoryLabel: CATEGORY_LABEL_MAP.crm, authLabel: "Webhook URL", syncLabel: "Two-way sync" },
  { id: "hubspot", name: "HubSpot", description: "CRM, marketing & sales automation", category: "crm", categoryLabel: CATEGORY_LABEL_MAP.crm, authLabel: "OAuth", syncLabel: "Two-way sync" },
  { id: "salesforce", name: "Salesforce", description: "Cloud-based CRM solution", category: "crm", categoryLabel: CATEGORY_LABEL_MAP.crm, authLabel: "OAuth", syncLabel: "Two-way sync" },
  { id: "custom-api", name: "Custom API", description: "Connect any REST API endpoint", category: "crm", categoryLabel: CATEGORY_LABEL_MAP.crm, authLabel: "Custom headers", syncLabel: "Scheduled sync" },
  { id: "custom-webhook", name: "Custom Webhook", description: "Send event payloads to any webhook endpoint", category: "crm", categoryLabel: CATEGORY_LABEL_MAP.crm, authLabel: "Signing secret", syncLabel: "Real-time" },
  // Messenger (Email, SMS & Social Messaging)
  { id: "gmail", name: "Gmail", description: "Google email service for business communication", category: "marketing", categoryLabel: CATEGORY_LABEL_MAP.marketing, authLabel: "OAuth (one click)", syncLabel: "Two-way sync" },
  { id: "outlook", name: "Outlook", description: "Microsoft email and calendar integration", category: "marketing", categoryLabel: CATEGORY_LABEL_MAP.marketing, authLabel: "OAuth (one click)", syncLabel: "Two-way sync" },
  { id: "imap", name: "Other (IMAP/SMTP)", description: "Custom IMAP and SMTP corporate mailbox", category: "marketing", categoryLabel: CATEGORY_LABEL_MAP.marketing, authLabel: "SMTP / IMAP", syncLabel: "Two-way sync" },
  { id: "twilio-sms", name: "Twilio SMS", description: "Cloud communications platform for SMS", category: "marketing", categoryLabel: CATEGORY_LABEL_MAP.marketing, authLabel: "API key", syncLabel: "Real-time" },
  { id: "whatsapp-business", name: "WhatsApp Business", description: "Send and receive WhatsApp messages, templates, and automations", category: "marketing", categoryLabel: CATEGORY_LABEL_MAP.marketing, authLabel: "Meta Token", syncLabel: "Real-time" },
  { id: "facebook-messenger", name: "Facebook Messenger", description: "Connect your Facebook Page to receive and reply to Messenger conversations", category: "marketing", categoryLabel: CATEGORY_LABEL_MAP.marketing, authLabel: "OAuth (one click)", syncLabel: "Real-time" },
  { id: "instagram-messenger", name: "Instagram Messenger", description: "Connect your Instagram Business account to manage DMs and story replies", category: "marketing", categoryLabel: CATEGORY_LABEL_MAP.marketing, authLabel: "OAuth (one click)", syncLabel: "Real-time" },
  // Marketing (Ad Lead Sources)
  { id: "facebook-leads", name: "Facebook Lead Ads", description: "Sync Facebook Instant Form leads directly to Contacts", category: "ad-marketing", categoryLabel: CATEGORY_LABEL_MAP["ad-marketing"], authLabel: "OAuth (one click)", syncLabel: "Real-time" },
  { id: "instagram-leads", name: "Instagram Lead Ads", description: "Sync Instagram Instant Form leads directly to Contacts", category: "ad-marketing", categoryLabel: CATEGORY_LABEL_MAP["ad-marketing"], authLabel: "OAuth (one click)", syncLabel: "Real-time" },
  { id: "google-ads-leads", name: "Google Ads", description: "Receive Google Ads lead form submissions via webhook", category: "ad-marketing", categoryLabel: CATEGORY_LABEL_MAP["ad-marketing"], authLabel: "Webhook key", syncLabel: "Real-time" },
  // Medical Compliances
  { id: "abdm", name: "ABDM", description: "Ayushman Bharat Digital Mission — ABHA verification, HFR facilities, and Scan & Share QR", category: "medical-compliances", categoryLabel: CATEGORY_LABEL_MAP["medical-compliances"], authLabel: "HFR / Sandbox", syncLabel: "Two-way sync" },
];

const STORAGE_KEY = "mantra_admin_integrations_status_v1";
export const ADMIN_INTEGRATIONS_EVENT = "mantra-admin-integrations-updated";

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function getStoredAdminIntegrationStates(): Record<string, IntegrationPlatformState> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveAdminIntegrationStates(map: Record<string, IntegrationPlatformState>): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent(ADMIN_INTEGRATIONS_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function getIntegrationPlatformState(id: string): IntegrationPlatformState {
  const all = getStoredAdminIntegrationStates();
  return (
    all[id] || {
      id,
      active: true,
      pauseExisting: false,
      updatedAt: "2026-03-01T00:00:00.000Z",
      updatedBy: "System",
    }
  );
}

export function isIntegrationPlatformActive(id: string): boolean {
  return getIntegrationPlatformState(id).active;
}

export function isIntegrationOrgPaused(id: string): boolean {
  const st = getIntegrationPlatformState(id);
  return !st.active && st.pauseExisting;
}

// ── Cached Aggregation Layer ──────────────────────────────────────────────────

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const ANALYTICS_CACHE_TTL_MS = 60_000;
const metricsCache = new Map<string, CacheEntry<IntegrationMetrics30d>>();
const seriesCache = new Map<string, CacheEntry<IntegrationTimeSeriesPoint[]>>();
const orgsCache = new Map<string, CacheEntry<IntegrationOrgStatusRow[]>>();
const logsCache = new Map<string, CacheEntry<IntegrationErrorLogRow[]>>();

export function invalidateAdminIntegrationsCache(): void {
  metricsCache.clear();
  seriesCache.clear();
  orgsCache.clear();
  logsCache.clear();
}

if (typeof window !== "undefined") {
  window.addEventListener("mantra:integration_updated", invalidateAdminIntegrationsCache);
  window.addEventListener(ADMIN_INTEGRATIONS_EVENT, invalidateAdminIntegrationsCache);
}

export function toggleIntegrationPlatformActive(
  integrationId: string,
  options: {
    active: boolean;
    pauseExisting?: boolean;
    reason: string;
    actorName?: string;
    actorEmail?: string;
    actorRole?: string;
  }
): IntegrationPlatformState {
  const currentMap = getStoredAdminIntegrationStates();
  const prev = getIntegrationPlatformState(integrationId);
  const meta = ADMIN_INTEGRATIONS_CATALOG.find((i) => i.id === integrationId);
  const name = meta?.name || integrationId;

  const nextState: IntegrationPlatformState = {
    id: integrationId,
    active: options.active,
    pauseExisting: options.active ? false : Boolean(options.pauseExisting),
    reason: options.reason.trim(),
    updatedAt: new Date().toISOString(),
    updatedBy: options.actorName || "SystemAdmin",
  };

  saveAdminIntegrationStates({
    ...currentMap,
    [integrationId]: nextState,
  });

  invalidateAdminIntegrationsCache();

  recordAuditLog({
    actorId: "admin-current",
    actorName: options.actorName || "SystemAdmin",
    actorEmail: options.actorEmail || "admin@mantra.care",
    actorRole: options.actorRole || "SuperAdmin",
    action: options.active ? "reactivated" : "updated",
    module: "Integrations",
    entityType: "Integration",
    entityId: integrationId,
    targetName: name,
    summary: options.active
      ? `Re-enabled ${name}${prev.pauseExisting ? " and resumed paused org connections" : ""}`
      : `Deactivated ${name}${options.pauseExisting ? " (paused existing connections)" : " (new connections blocked)"}: ${options.reason.trim()}`,
    before: { active: prev.active, pauseExisting: prev.pauseExisting },
    after: { active: nextState.active, pauseExisting: nextState.pauseExisting, reason: nextState.reason },
  });

  return nextState;
}

const SAMPLE_ORGS = [
  "Mantra Care Clinic",
  "Apex Dental Group",
  "Horizon Wellness Hub",
  "BrightPath Physio",
  "Oakridge Medical",
  "Serenity Behavioral Health",
];

export function getIntegrationOrganizations(id: string): IntegrationOrgStatusRow[] {
  const now = Date.now();
  const cached = orgsCache.get(id);
  if (cached && cached.expiresAt > now) return cached.value;

  const h = hashSeed(id);
  const count = 3 + (h % 4);
  const localCfg = getStoredIntegrationConfig(id);
  const rows: IntegrationOrgStatusRow[] = [];

  for (let i = 0; i < count; i++) {
    const orgName = SAMPLE_ORGS[(h + i) % SAMPLE_ORGS.length];
    const errCount = (h + i * 3) % 7 === 0 ? 4 : (h + i) % 5 === 0 ? 1 : 0;
    const status: IntegrationOrgStatusRow["status"] =
      errCount >= 3 ? "Error" : errCount > 0 ? "Warning" : "Healthy";
    const daysAgo = 5 + ((h + i * 11) % 75);
    const d = new Date(now - daysAgo * 86_400_000);
    rows.push({
      id: `${id}-org-${i + 1}`,
      orgName: i === 0 && localCfg.connected ? `${orgName} (Current Workspace)` : orgName,
      connectedOn: d.toISOString().slice(0, 10),
      lastSync: `${2 + ((h + i * 7) % 45)}m ago`,
      status,
      errors7d: errCount,
    });
  }

  orgsCache.set(id, { value: rows, expiresAt: now + ANALYTICS_CACHE_TTL_MS });
  return rows;
}

export function getIntegrationErrorLogs(id: string): IntegrationErrorLogRow[] {
  const now = Date.now();
  const cached = logsCache.get(id);
  if (cached && cached.expiresAt > now) return cached.value;

  const h = hashSeed(id);
  const orgs = getIntegrationOrganizations(id);
  const cfg = getStoredIntegrationConfig(id);
  const logs: IntegrationErrorLogRow[] = [];

  // Include real failed/warning logs from localStorage integration syncLogs first
  if (cfg.syncLogs && cfg.syncLogs.length > 0) {
    cfg.syncLogs.forEach((sl, idx) => {
      if (sl.status !== "success") {
        logs.push({
          id: `real-${sl.id || idx}`,
          time: sl.timestamp || new Date().toISOString().slice(0, 16).replace("T", " "),
          orgName: orgs[0]?.orgName || "Current Workspace",
          module: sl.direction === "outbound" ? "Outbound Sync" : "Inbound Sync",
          statusCode: sl.status === "error" ? 502 : 429,
          message: sl.message || "Sync warning",
          latencyMs: 320 + ((h + idx * 41) % 600),
          status: sl.status === "error" ? "error" : "warning",
        });
      }
    });
  }

  const sampleMessages = [
    { code: 429, msg: "Upstream rate limit exceeded; retry scheduled", status: "warning" as const },
    { code: 401, msg: "OAuth token expired; awaiting re-authorization", status: "error" as const },
    { code: 504, msg: "Gateway timeout while fetching updated records", status: "error" as const },
    { code: 422, msg: "Missing required patient phone field in payload", status: "warning" as const },
    { code: 200, msg: "Recovered on automatic retry #2", status: "resolved" as const },
  ];

  const extraCount = 4 + (h % 4);
  for (let i = 0; i < extraCount; i++) {
    const sample = sampleMessages[(h + i) % sampleMessages.length];
    const ts = new Date(now - (i + 1) * 3_600_000 * 5);
    logs.push({
      id: `${id}-err-${i}`,
      time: ts.toISOString().slice(0, 16).replace("T", " "),
      orgName: orgs[i % orgs.length]?.orgName || "Mantra Care Clinic",
      module: i % 2 === 0 ? "Appointments" : "Contacts",
      statusCode: sample.code,
      message: sample.msg,
      latencyMs: 140 + ((h + i * 73) % 950),
      status: sample.status,
    });
  }

  logsCache.set(id, { value: logs, expiresAt: now + ANALYTICS_CACHE_TTL_MS });
  return logs;
}

export function getIntegrationMetrics30d(id: string): IntegrationMetrics30d {
  const now = Date.now();
  const cached = metricsCache.get(id);
  if (cached && cached.expiresAt > now) return cached.value;

  const h = hashSeed(id);
  const orgs = getIntegrationOrganizations(id);
  const logs = getIntegrationErrorLogs(id);
  const errors = logs.filter((l) => l.status === "error").length + (h % 4);
  const totalVolume = 1200 + (h % 4800);
  const successRate = Number(
    Math.max(91.2, Math.min(99.9, 100 - (errors / Math.max(80, totalVolume / 25)) * 100)).toFixed(1)
  );
  const avgLatencyMs = 110 + (h % 210);

  const metrics: IntegrationMetrics30d = {
    connectedOrgs: orgs.length + (h % 14),
    successRate,
    errors,
    avgLatencyMs,
    totalVolume,
  };

  metricsCache.set(id, { value: metrics, expiresAt: now + ANALYTICS_CACHE_TTL_MS });
  return metrics;
}

export function getIntegrationAnalyticsSeries(
  id: string,
  rangeDays: 7 | 30 | 90
): IntegrationTimeSeriesPoint[] {
  const cacheKey = `${id}:${rangeDays}`;
  const now = Date.now();
  const cached = seriesCache.get(cacheKey);
  if (cached && cached.expiresAt > now) return cached.value;

  const h = hashSeed(id);
  const metrics = getIntegrationMetrics30d(id);
  const pointsCount = rangeDays === 7 ? 7 : rangeDays === 30 ? 10 : 12;
  const stepDays = rangeDays === 7 ? 1 : rangeDays === 30 ? 3 : 7;
  const series: IntegrationTimeSeriesPoint[] = [];

  for (let i = pointsCount - 1; i >= 0; i--) {
    const d = new Date(now - i * stepDays * 86_400_000);
    const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const wave = ((h + i * 17) % 25) - 10;
    const success = Math.max(40, Math.round(metrics.totalVolume / pointsCount + wave * 4));
    const failures = Math.max(0, Math.round((metrics.errors / pointsCount) + ((h + i) % 3 === 0 ? 1 : 0)));
    const orgDelta = Math.max(1, metrics.connectedOrgs - Math.floor(i / 3));
    series.push({
      date: label,
      connectedOrgs: orgDelta,
      success,
      failures,
      avgLatencyMs: Math.max(70, metrics.avgLatencyMs + wave * 2),
      volume: success + failures,
    });
  }

  seriesCache.set(cacheKey, { value: series, expiresAt: now + ANALYTICS_CACHE_TTL_MS });
  return series;
}

export function useAdminIntegrations() {
  const [states, setStates] = useState<Record<string, IntegrationPlatformState>>(() =>
    getStoredAdminIntegrationStates()
  );

  useEffect(() => {
    const refresh = () => setStates(getStoredAdminIntegrationStates());
    window.addEventListener(ADMIN_INTEGRATIONS_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(ADMIN_INTEGRATIONS_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return { states };
}
