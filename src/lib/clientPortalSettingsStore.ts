import { useState, useEffect, useCallback } from "react";

export interface ClientPortalFeaturesConfig {
  checkIn: boolean;
  appointments: boolean;
  tasks: boolean;
  documents: boolean;
  forms: boolean;
  messages: boolean;
  pharmacy: boolean;
  billing: boolean;
  careBot: boolean;
  resources: boolean;
}

/** One workflow a QR enrolls a contact into, with its own initial stage and task templates. */
export interface QRWorkflowMapping {
  pipelineId: string;
  pipelineName: string;
  stageId?: string;
  stageName?: string;
  taskTemplateIds: string[];
}

export interface ClientPortalQRCode {
  id: string;
  name: string;
  /** Legacy single-workflow fields. Always mirror the FIRST mapping so older readers keep working. */
  pipelineId: string;
  pipelineName: string;
  stageId?: string;
  stageName?: string;
  /** Multi-workflow mappings. Absent on QR codes created before this feature (see getQRMappings). */
  workflows?: QRWorkflowMapping[];
  /** Standalone task templates created on registration (separate from workflows). */
  taskTemplateIds?: string[];
  createdAt: string;
  // Extended Contact Portal QR settings (safe defaults when absent)
  isActive?: boolean;
  scanCount?: number;
  landingTarget?: "home" | "intake" | "booking";
  requireOtp?: boolean;
  matchExistingContact?: boolean;
  maxScans?: number | null;
  expiresAt?: string | null;
  showLogoInCenter?: boolean;
  sourceTag?: string;
  assigneeMode?: string;
  welcomeMessage?: string;
  consentText?: string;
  defaultLoginMethod?: "phone" | "email";
}

export type QRStatus = "Active" | "Paused" | "Expired";

export function deriveQRStatus(qr: ClientPortalQRCode, now: Date = new Date()): QRStatus {
  if (qr.expiresAt) {
    const exp = new Date(qr.expiresAt);
    if (!Number.isNaN(exp.getTime())) {
      // Treat YYYY-MM-DD as valid through end of that day
      if (/^\d{4}-\d{2}-\d{2}$/.test(qr.expiresAt.trim())) {
        exp.setHours(23, 59, 59, 999);
      }
      if (exp.getTime() < now.getTime()) return "Expired";
    }
  }
  if (typeof qr.maxScans === "number" && qr.maxScans > 0 && (qr.scanCount ?? 0) >= qr.maxScans) {
    return "Expired";
  }
  if (qr.isActive === false) return "Paused";
  return "Active";
}

export function validateQRForm(input: { name: string; workflowCount: number }): {
  name?: string;
  workflows?: string;
} {
  const errors: { name?: string; workflows?: string } = {};
  if (!input.name.trim()) {
    errors.name = "QR code name is required.";
  }
  if (input.workflowCount < 1) {
    errors.workflows = "Select at least one workflow.";
  }
  return errors;
}

/** Backward compatible: a legacy QR (no `workflows`) is read as a single mapping with no templates. */
export function getQRMappings(qr: ClientPortalQRCode): QRWorkflowMapping[] {
  if (Array.isArray(qr.workflows) && qr.workflows.length > 0) {
    return qr.workflows.map((w) => ({ ...w, taskTemplateIds: w.taskTemplateIds || [] }));
  }
  if (!qr.pipelineId) return [];
  return [{ pipelineId: qr.pipelineId, pipelineName: qr.pipelineName, stageId: qr.stageId, stageName: qr.stageName, taskTemplateIds: [] }];
}

/** Returns all task template IDs configured on a QR (standalone `taskTemplateIds` or legacy per-workflow IDs). */
export function getQRTaskTemplateIds(qr: ClientPortalQRCode): string[] {
  if (Array.isArray(qr.taskTemplateIds)) {
    return Array.from(new Set(qr.taskTemplateIds));
  }
  return Array.from(new Set(getQRMappings(qr).flatMap((m) => m.taskTemplateIds || [])));
}

/** Keeps the legacy fields in sync with the first mapping. */
export function withLegacyFields<T extends { workflows?: QRWorkflowMapping[] }>(qr: T): T & Pick<ClientPortalQRCode, "pipelineId" | "pipelineName" | "stageId" | "stageName"> {
  const first = qr.workflows?.[0];
  return { ...qr, pipelineId: first?.pipelineId || "", pipelineName: first?.pipelineName || "", stageId: first?.stageId, stageName: first?.stageName };
}

export interface TeleconsultPreferences {
  autoCreateMeetingLink: boolean;
  useWaitingRoom: boolean;
  sendJoinLink15MinBefore: boolean;
}

export const DEFAULT_TELECONSULT_PREFERENCES: TeleconsultPreferences = {
  autoCreateMeetingLink: true,
  useWaitingRoom: false,
  sendJoinLink15MinBefore: false,
};

export interface ClientPortalSettings {
  orgId: string;
  features: ClientPortalFeaturesConfig;
  starredFeatures?: Array<keyof ClientPortalFeaturesConfig>;
  qrCodes: ClientPortalQRCode[];
  defaultTeleconsultChannelId?: string;
  defaultTeleconsultAccountId?: string;
  teleconsultPreferences?: TeleconsultPreferences;
}

export const CLIENT_PORTAL_SETTINGS_KEY = "mantra_client_portal_settings_v1";
export const CLIENT_PORTAL_SETTINGS_EVENT = "mantra-client-portal-settings-updated";

export const DEFAULT_CLIENT_PORTAL_FEATURES: ClientPortalFeaturesConfig = {
  checkIn: true,
  appointments: true,
  tasks: true,
  documents: true,
  forms: true,
  messages: true,
  pharmacy: true,
  billing: true,
  careBot: true,
  resources: true,
};

function readAllSettings(): Record<string, ClientPortalSettings> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(CLIENT_PORTAL_SETTINGS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllSettings(all: Record<string, ClientPortalSettings>): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CLIENT_PORTAL_SETTINGS_KEY, JSON.stringify(all));
    window.dispatchEvent(new Event(CLIENT_PORTAL_SETTINGS_EVENT));
  } catch {
    // ignore storage errors
  }
}

export const DEFAULT_STARRED_FEATURES: Array<keyof ClientPortalFeaturesConfig> = [
  "checkIn",
  "appointments",
  "tasks",
];

export function getClientPortalSettings(orgId?: string): ClientPortalSettings {
  const key = orgId || "default";
  const all = readAllSettings();
  const existing = all[key];
  if (existing) {
    return {
      orgId: key,
      features: { ...DEFAULT_CLIENT_PORTAL_FEATURES, ...(existing.features || {}) },
      starredFeatures: Array.isArray(existing.starredFeatures)
        ? existing.starredFeatures
        : [...DEFAULT_STARRED_FEATURES],
      qrCodes: Array.isArray(existing.qrCodes) ? existing.qrCodes : [],
      defaultTeleconsultChannelId: existing.defaultTeleconsultChannelId,
      defaultTeleconsultAccountId: existing.defaultTeleconsultAccountId,
      teleconsultPreferences: {
        ...DEFAULT_TELECONSULT_PREFERENCES,
        ...(existing.teleconsultPreferences || {}),
      },
    };
  }
  return {
    orgId: key,
    features: { ...DEFAULT_CLIENT_PORTAL_FEATURES },
    starredFeatures: [...DEFAULT_STARRED_FEATURES],
    qrCodes: [],
    teleconsultPreferences: { ...DEFAULT_TELECONSULT_PREFERENCES },
  };
}

export function saveClientPortalSettings(orgId: string, settings: ClientPortalSettings): void {
  const key = orgId || "default";
  const all = readAllSettings();
  all[key] = { ...settings, orgId: key };
  writeAllSettings(all);
}

export function incrementQRScanCount(qrId: string, orgId?: string): void {
  if (!qrId) return;
  const all = readAllSettings();
  const targetKeys = orgId && all[orgId] ? [orgId] : Object.keys(all);
  for (const key of targetKeys) {
    const entry = all[key];
    if (!entry || !Array.isArray(entry.qrCodes)) continue;
    const idx = entry.qrCodes.findIndex((q) => q.id === qrId);
    if (idx >= 0) {
      const qr = entry.qrCodes[idx];
      entry.qrCodes[idx] = { ...qr, scanCount: (qr.scanCount ?? 0) + 1 };
      writeAllSettings(all);
      return;
    }
  }
}

export function findClientPortalQRCode(
  qrId?: string | null,
  orgId?: string | null
): { qr: ClientPortalQRCode; orgId: string } | null {
  if (!qrId) return null;
  const all = readAllSettings();
  if (orgId && all[orgId]) {
    const match = (all[orgId].qrCodes || []).find((q) => q.id === qrId);
    if (match) return { qr: match, orgId };
  }
  for (const [key, val] of Object.entries(all)) {
    const match = (val?.qrCodes || []).find((q) => q.id === qrId);
    if (match) return { qr: match, orgId: key };
  }
  return null;
}

export function useClientPortalSettings(orgId?: string) {
  const effectiveOrgId = orgId || "default";
  const [settings, setSettings] = useState<ClientPortalSettings>(() =>
    getClientPortalSettings(effectiveOrgId)
  );

  useEffect(() => {
    setSettings(getClientPortalSettings(effectiveOrgId));
    const handleUpdate = () => {
      setSettings(getClientPortalSettings(effectiveOrgId));
    };
    window.addEventListener(CLIENT_PORTAL_SETTINGS_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener(CLIENT_PORTAL_SETTINGS_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, [effectiveOrgId]);

  const updateFeatures = useCallback(
    (patch: Partial<ClientPortalFeaturesConfig>) => {
      const current = getClientPortalSettings(effectiveOrgId);
      const updated: ClientPortalSettings = {
        ...current,
        features: { ...current.features, ...patch },
      };
      saveClientPortalSettings(effectiveOrgId, updated);
      setSettings(updated);
    },
    [effectiveOrgId]
  );

  const updateStarredFeatures = useCallback(
    (starredFeatures: Array<keyof ClientPortalFeaturesConfig>) => {
      const current = getClientPortalSettings(effectiveOrgId);
      const updated: ClientPortalSettings = {
        ...current,
        starredFeatures,
      };
      saveClientPortalSettings(effectiveOrgId, updated);
      setSettings(updated);
    },
    [effectiveOrgId]
  );

  const addQRCode = useCallback(
    (qr: Omit<ClientPortalQRCode, "id" | "createdAt">) => {
      const current = getClientPortalSettings(effectiveOrgId);
      const newQR: ClientPortalQRCode = {
        ...qr,
        id: `qr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toLocaleDateString(),
      };
      const updated: ClientPortalSettings = {
        ...current,
        qrCodes: [newQR, ...current.qrCodes],
      };
      saveClientPortalSettings(effectiveOrgId, updated);
      setSettings(updated);
      return newQR;
    },
    [effectiveOrgId]
  );

  const updateQRCode = useCallback(
    (qrId: string, patch: Partial<Omit<ClientPortalQRCode, "id" | "createdAt">>) => {
      const current = getClientPortalSettings(effectiveOrgId);
      const updated: ClientPortalSettings = {
        ...current,
        qrCodes: current.qrCodes.map((q) => (q.id === qrId ? { ...q, ...patch } : q)),
      };
      saveClientPortalSettings(effectiveOrgId, updated);
      setSettings(updated);
    },
    [effectiveOrgId]
  );

  const removeQRCode = useCallback(
    (qrId: string) => {
      const current = getClientPortalSettings(effectiveOrgId);
      const updated: ClientPortalSettings = {
        ...current,
        qrCodes: current.qrCodes.filter((q) => q.id !== qrId),
      };
      saveClientPortalSettings(effectiveOrgId, updated);
      setSettings(updated);
    },
    [effectiveOrgId]
  );

  const updateTeleconsultDefaults = useCallback(
    (channelId?: string, accountId?: string, preferences?: TeleconsultPreferences) => {
      const current = getClientPortalSettings(effectiveOrgId);
      const updated: ClientPortalSettings = {
        ...current,
        defaultTeleconsultChannelId: channelId || undefined,
        defaultTeleconsultAccountId: accountId || undefined,
        ...(preferences ? { teleconsultPreferences: preferences } : {}),
      };
      saveClientPortalSettings(effectiveOrgId, updated);
      setSettings(updated);
    },
    [effectiveOrgId]
  );

  return {
    settings,
    updateFeatures,
    updateStarredFeatures,
    updateTeleconsultDefaults,
    addQRCode,
    updateQRCode,
    removeQRCode,
  };
}
